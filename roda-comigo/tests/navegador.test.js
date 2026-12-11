// Testes no navegador (Chromium do Playwright) da tela do Roda Comigo.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const { iniciar } = require('./servidor.js');

// RODA_PREFIXO: caminho do protótipo no servidor (o site montado serve em /roda-comigo/).
const PREFIXO = process.env.RODA_PREFIXO || '/';

let servidor;
let navegador;

test.before(async () => {
  servidor = await iniciar();
  navegador = await chromium.launch();
});

test.after(async () => {
  await navegador.close();
  await servidor.fechar();
});

function aparelho(nome) {
  const d = { ...devices[nome] };
  delete d.defaultBrowserType;
  return d;
}

// ia: imita o recurso "sample" do Claude. Recebe o texto da instrução e devolve { text } ou lança { code }.
async function abrir({ dispositivo = 'iPhone 13', ia } = {}) {
  const contexto = await navegador.newContext(dispositivo ? aparelho(dispositivo) : { viewport: { width: 1280, height: 900 } });
  const registro = { erros: [], requisicoes: [], perguntas: [] };
  if (ia) {
    await contexto.exposeFunction('__ia', async (texto) => {
      registro.perguntas.push(texto);
      return ia(texto);
    });
    await contexto.addInitScript(() => {
      const sample = async (texto) => {
        const r = await window.__ia(texto);
        if (r && r.code) throw r;
        return r;
      };
      window.claude = { use: async (nome) => (nome === 'sample' ? sample : null) };
    });
  }
  contexto.on('request', (req) => registro.requisicoes.push(req.url()));
  const pagina = await contexto.newPage();
  pagina.on('pageerror', (e) => registro.erros.push('pageerror: ' + e.message));
  pagina.on('console', (m) => {
    if (m.type() === 'error') registro.erros.push('console: ' + m.text());
  });
  pagina.on('dialog', (d) => d.accept());
  await pagina.goto(servidor.url + PREFIXO);
  await pagina.getByRole('button', { name: 'Abrir o turno' }).waitFor();
  return { contexto, pagina, registro };
}

async function escrever(pagina, texto) {
  await pagina.fill('#campo', texto);
  await pagina.click('#enviar');
  await pagina.waitForFunction(() => !document.getElementById('digitando'));
}

async function tocar(pagina, nome) {
  await pagina.locator('#atalhos').getByRole('button', { name: nome, exact: true }).click();
  await pagina.waitForFunction(() => !document.getElementById('digitando'));
}

const ultimaBolha = (pagina) => pagina.locator('.linha-rc .bolha').last();

test('abre no celular sem erro, se apresenta como IA e não cria rolagem lateral', async () => {
  const { contexto, pagina, registro } = await abrir();
  const conversa = await pagina.locator('#conversa').innerText();
  assert.match(conversa, /assistente de IA feito com o método da Andréa Arrais/);
  assert.match(conversa, /Isto é um protótipo/);
  assert.equal(await pagina.locator('#status').innerText(), 'assistente de IA · protótipo');
  assert.equal(await pagina.locator('#atalhos button').count(), 6);
  assert.ok(await pagina.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  assert.equal(await pagina.locator('#microfone').isVisible(), false, 'sem ditado fora do Claude');
  // Sozinho (prévia), não há para onde voltar; no site montado, volta para a página principal.
  if (PREFIXO === '/') assert.equal(await pagina.locator('#voltar').isVisible(), false);
  else assert.equal(await pagina.locator('#voltar').getAttribute('href'), '../');
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('anota e solta, passa pra equipe e a lista continua depois de recarregar', async () => {
  const { contexto, pagina, registro } = await abrir();
  await escrever(pagina, 'conferir a sangria do caixa');
  await tocar(pagina, 'Hoje');
  await escrever(pagina, 'cobrar o fornecedor');
  await tocar(pagina, 'Passar pra alguém');
  await escrever(pagina, 'Carlos');
  const link = pagina.locator('.bolha-link').last();
  assert.equal(await link.innerText(), 'Avisar Carlos no WhatsApp');
  const href = new URL(await link.getAttribute('href'));
  assert.equal(href.searchParams.get('text'), 'Oi, Carlos! Fica com você: cobrar o fornecedor. Me avisa quando resolver?');

  await pagina.reload();
  await pagina.getByRole('button', { name: 'Abrir o turno' }).waitFor();
  assert.match(await ultimaBolha(pagina).innerText(), /O que vamos fazer agora\?/);
  assert.match(await pagina.locator('#conversa').innerText(), /Oi de novo! Você tem 1 coisa pra hoje na lista\./);
  await tocar(pagina, 'Minha lista');
  const cartao = await pagina.locator('.cartao').last().innerText();
  assert.match(cartao, /conferir a sangria do caixa/);
  assert.match(cartao, /cobrar o fornecedor · Carlos/);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('abrir e fechar o turno pelos atalhos', async () => {
  const { contexto, pagina, registro } = await abrir();
  await tocar(pagina, 'Abrir o turno');
  await escrever(pagina, 'inventário dos calçados');
  await escrever(pagina, 'Bia');
  await tocar(pagina, '14h');
  const turno = await pagina.locator('.cartao').last().innerText();
  assert.match(turno, /TURNO DE HOJE/i);
  assert.match(turno, /inventário dos calçados/);
  assert.match(turno, /Bia e você/);

  await escrever(pagina, 'repor etiquetas');
  await tocar(pagina, 'Hoje');
  await tocar(pagina, 'Início');
  await tocar(pagina, 'Fechar o turno');
  await tocar(pagina, 'repor etiquetas');
  await tocar(pagina, 'Nada novo');
  await escrever(pagina, 'A Joana segurou a fila');
  const fechamento = await pagina.locator('.cartao').last().innerText();
  assert.match(fechamento, /1 item da lista/);
  assert.match(fechamento, /A Joana segurou a fila/);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('o que a pessoa escreve aparece como texto, nunca como HTML', async () => {
  const { contexto, pagina, registro } = await abrir();
  await escrever(pagina, '<img src=x onerror="window.__xss=1"><b>negrito</b>');
  assert.equal(await pagina.locator('#conversa img, #conversa b').count(), 0);
  assert.equal(await pagina.evaluate(() => window.__xss), undefined);
  assert.match(await pagina.locator('.linha-voce').last().innerText(), /<img src=x/);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('sem IA, nada sai do aparelho: só carrega os arquivos da própria página', async () => {
  const { contexto, pagina, registro } = await abrir();
  await escrever(pagina, 'pedido de sacolas');
  await tocar(pagina, 'Essa semana');
  const fora = registro.requisicoes.filter((u) => !u.startsWith(servidor.url));
  assert.deepEqual(fora, []);
  await contexto.close();
});

test('apagar conversa limpa a lista e começa de novo', async () => {
  const { contexto, pagina } = await abrir();
  await escrever(pagina, 'algo pra apagar');
  await tocar(pagina, 'Hoje');
  await pagina.getByRole('button', { name: 'Apagar conversa' }).click();
  await pagina.getByRole('button', { name: 'Abrir o turno' }).waitFor();
  const texto = await pagina.locator('#conversa').innerText();
  assert.doesNotMatch(texto, /algo pra apagar/);
  assert.match(texto, /Isto é um protótipo/);
  await contexto.close();
});

test('com a IA do Claude: responde, anota o que veio na mensagem e marca on-line', async () => {
  const { contexto, pagina, registro } = await abrir({
    ia: () => ({ text: '{"resposta":"Chama a Bia pro caixa e confere às 14h.","anotar":[{"texto":"falar com a Bia sobre o caixa","quando":"hoje","quem":null}]}' })
  });
  await pagina.waitForFunction(() => document.getElementById('status').textContent.includes('on-line'));
  await escrever(pagina, 'a Bia chegou atrasada de novo, e agora?');
  assert.equal(registro.perguntas.length, 1);
  assert.match(registro.perguntas[0], /"a Bia chegou atrasada de novo, e agora\?"/);
  const bolhas = await pagina.locator('.linha-rc .bolha').allInnerTexts();
  assert.ok(bolhas.some((b) => b.includes('Chama a Bia pro caixa e confere às 14h.')));
  assert.match(bolhas[bolhas.length - 1], /Coloquei na lista: falar com a Bia sobre o caixa \(hoje\)\./);
  await tocar(pagina, 'Minha lista');
  assert.match(await pagina.locator('.cartao').last().innerText(), /falar com a Bia sobre o caixa/);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('com a IA recusada pela pessoa: volta ao modo protótipo e anota', async () => {
  const { contexto, pagina, registro } = await abrir({ ia: () => ({ code: 'not_granted', message: 'não' }) });
  await pagina.waitForFunction(() => document.getElementById('status').textContent.includes('on-line'));
  await escrever(pagina, 'trocar a lâmpada');
  assert.equal(await pagina.locator('#status').innerText(), 'assistente de IA · protótipo');
  assert.match(await ultimaBolha(pagina).innerText(), /Anotei: “trocar a lâmpada”\. É pra quando\?/);
  await escrever(pagina, 'outra coisa');
  assert.equal(registro.perguntas.length, 1, 'depois da recusa, não pergunta de novo');
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('com a IA respondendo fora do formato: o texto vira anotação', async () => {
  const { contexto, pagina, registro } = await abrir({ ia: () => ({ text: 'Desculpe, não entendi.' }) });
  await pagina.waitForFunction(() => document.getElementById('status').textContent.includes('on-line'));
  await escrever(pagina, 'ligar pro técnico');
  assert.match(await ultimaBolha(pagina).innerText(), /Anotei: “ligar pro técnico”/);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('no computador: coluna central, Enter envia', async () => {
  const { contexto, pagina, registro } = await abrir({ dispositivo: null });
  const largura = await pagina.locator('.app').evaluate((e) => e.getBoundingClientRect().width);
  assert.ok(largura <= 545, `coluna larga demais: ${largura}`);
  await pagina.fill('#campo', 'recado pelo Enter');
  await pagina.press('#campo', 'Enter');
  await pagina.waitForFunction(() => !document.getElementById('digitando'));
  assert.match(await ultimaBolha(pagina).innerText(), /“recado pelo Enter”/);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('contraste: textos principais passam de 4,5:1', async () => {
  const { contexto, pagina } = await abrir();
  await escrever(pagina, 'teste de contraste');
  const falhas = await pagina.evaluate(() => {
    const rgb = (c) => c.match(/[\d.]+/g).slice(0, 4).map(Number);
    const lum = ([r, g, b]) => {
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    // Cor de fundo efetiva: sobe até achar um fundo opaco, misturando os translúcidos.
    const fundo = (el) => {
      const camadas = [];
      for (let e = el; e; e = e.parentElement) {
        const c = rgb(getComputedStyle(e).backgroundColor);
        const a = c.length > 3 ? c[3] : 1;
        if (a > 0) camadas.push([c[0], c[1], c[2], a]);
        if (a >= 1) break;
      }
      let base = [5, 6, 5];
      for (const [r, g, b, a] of camadas.reverse()) base = [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a)];
      return base;
    };
    const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const alvos = ['.bolha-texto', '.bolha-hora', '.linha-voce .bolha-texto', '.linha-voce .bolha-hora', '.atalho', '.status', '.privacidade', '.quem h1'];
    const ruins = [];
    for (const sel of alvos) {
      for (const el of document.querySelectorAll(sel)) {
        const c = rgb(getComputedStyle(el).color);
        const cor = c.length > 3 && c[3] < 1 ? (() => { const f = fundo(el); return [c[0] * c[3] + f[0] * (1 - c[3]), c[1] * c[3] + f[1] * (1 - c[3]), c[2] * c[3] + f[2] * (1 - c[3])]; })() : c;
        const r = razao(cor, fundo(el));
        if (r < 4.5) ruins.push(`${sel}: ${r.toFixed(2)}`);
      }
    }
    return ruins;
  });
  assert.deepEqual(falhas, []);
  await contexto.close();
});

test('campo de mensagem: sem barra de rolagem com uma linha, cresce com o texto', async () => {
  const { contexto, pagina } = await abrir({ dispositivo: null });
  const medir = () => pagina.locator('#campo').evaluate((c) => ({ h: c.offsetHeight, sobra: c.scrollHeight > c.clientHeight && getComputedStyle(c).overflowY !== 'hidden' }));
  await pagina.fill('#campo', 'uma linha');
  await pagina.locator('#campo').dispatchEvent('input');
  const uma = await medir();
  assert.equal(uma.sobra, false);
  await pagina.fill('#campo', 'linha\nlinha\nlinha');
  await pagina.locator('#campo').dispatchEvent('input');
  const tres = await medir();
  assert.ok(tres.h > uma.h, 'não cresceu');
  assert.equal(tres.sobra, false);
  await contexto.close();
});
