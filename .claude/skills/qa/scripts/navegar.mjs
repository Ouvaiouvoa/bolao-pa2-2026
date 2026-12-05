#!/usr/bin/env node
// navegar.mjs: navegador headless grátis para a skill `qa` (réplica do binário `browse` do gstack).
// Usa o Playwright + Chromium já instalados (ou instalados por `bash .claude/squad/instalar.sh navegador`).
//
// Uso:
//   node .claude/skills/qa/scripts/navegar.mjs <url|arquivo.html> [opções]
// Opções:
//   --shot <arquivo.png>   salva screenshot (página inteira com --full)
//   --full                 screenshot da página inteira
//   --mobile               viewport de celular (390x844, touch)
//   --wait <ms>            espera extra depois de carregar (padrão 500)
//   --passos <arq.json>    lista de passos: [{"acao":"click","seletor":"text=Entrar"},
//                          {"acao":"fill","seletor":"#email","valor":"a@b.c"},{"acao":"press","tecla":"Enter"},
//                          {"acao":"wait","ms":800},{"acao":"goto","url":"/outra"},{"acao":"shot","arquivo":"x.png"},
//                          {"acao":"eval","js":"document.title"}]
//   --texto                inclui até 3000 caracteres do texto visível no relatório
// Saída: JSON com status HTTP, título, erros de console, erros de página, requisições que falharam,
// checagens simples de acessibilidade e o resultado de cada passo. Código de saída 1 se a página não abrir.
import { execSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync("/opt/pw-browsers")) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = "/opt/pw-browsers";
}

async function carregarPlaywright() {
  try {
    return await import("playwright");
  } catch {
    const raiz = execSync("npm root -g", { encoding: "utf8" }).trim();
    const req = createRequire(path.join(raiz, "noop.js"));
    return req("playwright");
  }
}

function args(argv) {
  const o = { alvo: null, wait: 500, full: false, mobile: false, texto: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--shot") o.shot = argv[++i];
    else if (a === "--full") o.full = true;
    else if (a === "--mobile") o.mobile = true;
    else if (a === "--wait") o.wait = Number(argv[++i]);
    else if (a === "--passos") o.passos = argv[++i];
    else if (a === "--texto") o.texto = true;
    else if (a === "-h" || a === "--help") o.ajuda = true;
    else if (!o.alvo) o.alvo = a;
  }
  return o;
}

const o = args(process.argv.slice(2));
if (o.ajuda || !o.alvo) {
  console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("//")).map((l) => l.slice(3)).join("\n"));
  process.exit(o.ajuda ? 0 : 2);
}
const url = existsSync(o.alvo) ? pathToFileURL(path.resolve(o.alvo)).href : o.alvo;

const { chromium, devices } = await carregarPlaywright();
const browser = await chromium.launch({ headless: true });
const contexto = await browser.newContext(o.mobile ? { ...devices["iPhone 13"] } : { viewport: { width: 1280, height: 800 } });
const page = await contexto.newPage();
const rel = { url, console: [], erros_pagina: [], requisicoes_falhas: [], passos: [] };
page.on("console", (m) => { if (["error", "warning"].includes(m.type())) rel.console.push(`${m.type()}: ${m.text()}`.slice(0, 500)); });
page.on("pageerror", (e) => rel.erros_pagina.push(String(e).slice(0, 500)));
page.on("requestfailed", (r) => rel.requisicoes_falhas.push(`${r.method()} ${r.url()} (${r.failure()?.errorText})`));
page.on("response", (r) => { if (r.status() >= 400) rel.requisicoes_falhas.push(`${r.status()} ${r.url()}`); });

let codigo = 0;
try {
  const resp = await page.goto(url, { waitUntil: "load", timeout: 30000 });
  rel.status = resp ? resp.status() : null;
  await page.waitForTimeout(o.wait);
  if (o.passos) {
    for (const p of JSON.parse(readFileSync(o.passos, "utf8"))) {
      const r = { ...p };
      try {
        if (p.acao === "click") await page.click(p.seletor, { timeout: 10000 });
        else if (p.acao === "fill") await page.fill(p.seletor, String(p.valor ?? ""));
        else if (p.acao === "press") await page.keyboard.press(p.tecla);
        else if (p.acao === "wait") await page.waitForTimeout(p.ms ?? 500);
        else if (p.acao === "goto") await page.goto(new URL(p.url, page.url()).href, { waitUntil: "load" });
        else if (p.acao === "shot") await page.screenshot({ path: p.arquivo, fullPage: !!p.full });
        else if (p.acao === "eval") r.resultado = await page.evaluate(p.js);
        else throw new Error(`acao desconhecida: ${p.acao}`);
        r.ok = true;
      } catch (e) {
        r.ok = false; r.erro = String(e).slice(0, 300);
      }
      rel.passos.push(r);
    }
  }
  rel.url_final = page.url();
  rel.titulo = await page.title();
  rel.acessibilidade = await page.evaluate(() => ({
    imagens_sem_alt: [...document.images].filter((i) => !i.hasAttribute("alt")).length,
    botoes_sem_nome: [...document.querySelectorAll("button,[role=button]")].filter((b) => !(b.innerText || b.getAttribute("aria-label") || b.title || "").trim()).length,
    inputs_sem_label: [...document.querySelectorAll("input:not([type=hidden]),select,textarea")].filter((el) => !(el.labels && el.labels.length) && !el.getAttribute("aria-label") && !el.getAttribute("placeholder")).length,
    lang: document.documentElement.lang || null,
    largura_rolagem_horizontal: document.documentElement.scrollWidth > window.innerWidth,
  }));
  if (o.texto) rel.texto = (await page.innerText("body")).slice(0, 3000);
  if (o.shot) { await page.screenshot({ path: o.shot, fullPage: o.full }); rel.screenshot = o.shot; }
} catch (e) {
  rel.erro = String(e).slice(0, 500);
  codigo = 1;
} finally {
  await browser.close();
}
console.log(JSON.stringify(rel, null, 2));
process.exit(codigo);
