// Testes no navegador (Chromium do Playwright) da página principal, com o site montado
// como vai para o ar: / (esta página), /metodo-roda/, /roda-comigo/ (página do produto) e /roda-comigo/app/ (protótipo).
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium, devices } = require('playwright');
const { montar } = require('../montar.js');

// O npm run montar já montou o site e passa a pasta; rodando sozinho, monta numa pasta temporária.
let SITE = process.env.RODA_SITE_PRONTO;
let temporaria = null;
if (!SITE) {
  temporaria = fs.mkdtempSync(path.join(os.tmpdir(), 'andrea-site-'));
  SITE = path.join(temporaria, 'site');
  montar(SITE);
}
process.env.RODA_RAIZ = SITE;
const { iniciar } = require('../../metodo-roda/tests/servidor.js');

let servidor;
let navegador;

test.before(async () => {
  servidor = await iniciar();
  navegador = await chromium.launch();
});

test.after(async () => {
  await navegador.close();
  await servidor.fechar();
  if (temporaria) fs.rmSync(temporaria, { recursive: true, force: true });
});

function aparelho(nome) {
  const d = { ...devices[nome] };
  delete d.defaultBrowserType;
  return d;
}

async function abrir({ dispositivo, reduzir } = {}) {
  const opcoes = dispositivo ? aparelho(dispositivo) : { viewport: { width: 1280, height: 900 } };
  if (reduzir) opcoes.reducedMotion = 'reduce';
  const contexto = await navegador.newContext(opcoes);
  const registro = { erros: [], requisicoes: [] };
  contexto.on('request', (req) => registro.requisicoes.push(req.url()));
  const pagina = await contexto.newPage();
  pagina.on('pageerror', (e) => registro.erros.push('pageerror: ' + e.message));
  pagina.on('console', (m) => {
    if (m.type() === 'error') registro.erros.push('console: ' + m.text());
  });
  pagina.on('response', (r) => {
    if (r.status() >= 400) registro.erros.push(`HTTP ${r.status()}: ${r.url()}`);
  });
  await pagina.goto(servidor.url + '/');
  return { contexto, pagina, registro };
}

for (const dispositivo of ['iPhone 13', 'Pixel 7', null]) {
  const nome = dispositivo || 'computador';
  test(`${nome}: abre sem erro, com retrato, fontes e as duas frentes`, async () => {
    const { contexto, pagina, registro } = await abrir({ dispositivo });
    assert.equal(await pagina.locator('h1').innerText().then((t) => t.replace(/\s+/g, ' ').toLowerCase()), 'sua empresa só cresce quando para de depender 100% de você');
    assert.equal(await pagina.locator('.chapeu-assinatura').textContent(), 'Andréa Arrais, Gestão sem achismo');
    assert.ok(await pagina.locator('.retrato img').evaluate((img) => img.complete && img.naturalWidth > 0), 'retrato não carregou');
    await pagina.evaluate(() => document.fonts.ready);
    assert.ok(await pagina.evaluate(() => document.fonts.check('1em Anton')), 'fonte Anton não carregou');

    const nomes = await pagina.locator('.trabalho-nome').allInnerTexts();
    assert.deepEqual(nomes.map((n) => n.toLowerCase()), ['método roda sem você', 'roda comigo']);
    assert.deepEqual(await pagina.locator('.trabalho-tag-novo').allInnerTexts().then((t) => t.map((x) => x.toLowerCase())), ['protótipo']);
    assert.match(await pagina.locator('#trabalhos').innerText(), /Ainda não está no WhatsApp/);
    // Sem número inventado, sem vaga, sem promessa de faturamento e sem sessão que não existe.
    const texto = await pagina.locator('body').innerText();
    for (const proibido of [/70\s*%/, /dezenas/i, /vagas?\b/i, /milh(ão|ões)/i, /faturamento/i, /sess(ão|ões) de diagn/i, /garantia/i, /\u2014/]) {
      assert.doesNotMatch(texto, proibido);
    }
    // O "sobre" fecha a página, com a foto carregada e o Instagram @rodasemvoce.
    assert.equal(await pagina.locator('main > section').last().getAttribute('id'), 'sobre');
    assert.match(await pagina.locator('#sobre').innerText(), /lidera uma operação de 256 colaboradores/);
    // O número é o do Instagram (256); a quantidade de lojas não aparece.
    assert.doesNotMatch(texto, /\blojas?\b.*\d|\d+\s*lojas|252/i);
    await pagina.locator('#sobre').scrollIntoViewIfNeeded();
    await pagina.waitForFunction(() => { const i = document.querySelector('.sobre-foto img'); return i.complete && i.naturalWidth > 0; });
    assert.equal(await pagina.locator('#sobre .botao-instagram').getAttribute('href'), 'https://www.instagram.com/rodasemvoce/');
    // Os quatro movimentos oficiais aparecem na frente do método.
    assert.deepEqual(await pagina.locator('.trabalho-lista-roda strong').allInnerTexts(), ['Reconhecer:', 'Organizar:', 'Delegar:', 'Acompanhar:']);

    await pagina.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await pagina.waitForTimeout(300);
    assert.ok(await pagina.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'rolagem lateral');
    assert.deepEqual(registro.erros, []);
    await contexto.close();
  });
}

test('links: tudo responde, âncoras existem e o Instagram é o certo', async () => {
  const { contexto, pagina } = await abrir();
  const links = await pagina.$$eval('a[href]', (as) => as.map((a) => a.href));
  for (const href of links) {
    const u = new URL(href);
    if (u.origin === servidor.url) {
      const resp = await contexto.request.get(u.origin + u.pathname);
      assert.equal(resp.status(), 200, `link quebrado: ${href}`);
      if (u.hash && u.pathname === '/') assert.ok(await pagina.$(u.hash), `âncora sem destino: ${href}`);
      else if (u.hash) assert.ok((await resp.text()).includes(`id="${u.hash.slice(1)}"`), `âncora sem destino: ${href}`);
    } else {
      assert.equal(href, 'https://www.instagram.com/rodasemvoce/');
    }
  }
  await contexto.close();
});

test('caminho: página principal → página do Roda Comigo → protótipo → volta → Método → diagnóstico', async () => {
  const { contexto, pagina, registro } = await abrir({ dispositivo: 'iPhone 13' });
  await pagina.getByRole('link', { name: 'Conhecer o Roda Comigo' }).first().click();
  await pagina.waitForURL(servidor.url + '/roda-comigo/');
  assert.match(await pagina.locator('h1').innerText(), /escreva do seu jeito/i);
  await pagina.getByRole('link', { name: 'Experimentar o protótipo' }).first().click();
  await pagina.waitForURL(servidor.url + '/roda-comigo/app/');
  await pagina.getByRole('button', { name: 'Abrir o turno' }).waitFor();
  // O link do plano, dentro do protótipo, aponta para o Método no site.
  await pagina.getByRole('link', { name: 'Voltar para a página do Roda Comigo' }).click();
  await pagina.waitForURL(servidor.url + '/roda-comigo/');
  await pagina.locator('.topo .marca').click();
  await pagina.waitForURL(servidor.url + '/');
  await pagina.getByRole('link', { name: 'Conhecer o Método' }).click();
  await pagina.waitForURL(servidor.url + '/metodo-roda/');
  assert.match(await pagina.locator('h1').innerText(), /gargalo/i);
  // O mockup do plano carrega na página do Método.
  await pagina.locator('.mockup img').scrollIntoViewIfNeeded();
  await pagina.waitForFunction(() => { const i = document.querySelector('.mockup img'); return i.complete && i.naturalWidth === 780; });
  // O botão do diagnóstico, no fim da página principal, cai direto na primeira pergunta.
  await pagina.goBack();
  await pagina.waitForURL(servidor.url + '/');
  await pagina.locator('#comecar').scrollIntoViewIfNeeded();
  await pagina.locator('#comecar').getByRole('link', { name: 'Fazer meu diagnóstico grátis' }).click();
  await pagina.waitForURL(servidor.url + '/metodo-roda/#diagnostico');
  await pagina.locator('#titulo-agenda').waitFor({ state: 'visible' });
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

for (const dispositivo of ['iPhone 13', null]) {
  test(`página do Roda Comigo (${dispositivo || 'computador'}): abre sem erro, com os dois celulares e sem promessa`, async () => {
    const { contexto, pagina, registro } = await abrir({ dispositivo });
    await pagina.goto(servidor.url + '/roda-comigo/');
    await pagina.evaluate(() => document.fonts.ready);
    const imgs = pagina.locator('.mockup img');
    assert.equal(await imgs.count(), 2);
    for (let n = 0; n < 2; n++) {
      await imgs.nth(n).scrollIntoViewIfNeeded();
      await pagina.waitForFunction((k) => { const i = document.querySelectorAll('.mockup img')[k]; return i.complete && i.naturalWidth === 780; }, n);
      assert.ok((await imgs.nth(n).getAttribute('alt')).length > 40, 'o mockup precisa descrever a tela');
    }
    const texto = await pagina.locator('body').innerText();
    assert.match(texto, /ainda não está no WhatsApp/i);
    for (const proibido of [/vagas?\b/i, /garantia/i, /depoimento/i, /\u2014/]) assert.doesNotMatch(texto, proibido);
    // Reais só aparecem no simulador, com os números da pessoa: nenhum preço na página.
    const foraDoSimulador = await pagina.evaluate(() => {
      const copia = document.body.cloneNode(true);
      copia.querySelectorAll('.simulador').forEach((el) => el.remove());
      return copia.textContent;
    });
    assert.doesNotMatch(foraDoSimulador, /R\$|pre[çc]o|desconto/i);
    // Todo link interno responde.
    for (const href of await pagina.$$eval('a[href]', (as) => as.map((a) => a.href))) {
      const u = new URL(href);
      assert.equal(u.origin, servidor.url, `link externo inesperado: ${href}`);
      assert.equal((await contexto.request.get(u.origin + u.pathname)).status(), 200, `link quebrado: ${href}`);
    }
    await pagina.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await pagina.waitForTimeout(300);
    assert.ok(await pagina.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'rolagem lateral');
    assert.deepEqual(registro.requisicoes.filter((u) => !u.startsWith(servidor.url)), []);
    assert.deepEqual(registro.erros, []);
    await contexto.close();
  });
}

const SIMULADORES = [
  {
    pagina: '/metodo-roda/', inicial: ['52 horas', 'R$ 3.120', '26 horas', '39 dias', 'R$ 18.720'], controle: '#sim-m-horas', novo: '4', depois: ['104 horas', 'R$ 6.240', '52 horas', '78 dias', 'R$ 37.440'], valor: '#sim-m-valor',
    // Meta de 12,5% como exemplo; dados gerais de negócios (Gallup, Wharton, Bloom).
    crescimento: ['R$ 150.000', 'R$ 1.200.000', 'R$ 1.350.000'], com50mil: ['R$ 75.000', 'R$ 600.000', 'R$ 675.000'], fatos: /33%[\s\S]*Fonte: Gallup[\s\S]*4,5%[\s\S]*168 lojas[\s\S]*17%/,
    salao: ['R$ 1.498', 'R$ 17.971', '156', '19']
  },
  {
    pagina: '/roda-comigo/', inicial: ['26 horas', 'R$ 1.040', '13 horas', '20 dias', 'R$ 6.240'], controle: '#sim-r-equipe', novo: '100', depois: ['52 horas', 'R$ 2.080', '26 horas', '39 dias', 'R$ 12.480'], valor: '#sim-r-valor',
    // Ritmo das grandes redes de farmácia (Abrafarma).
    crescimento: ['R$ 165.600', 'R$ 1.200.000', 'R$ 1.365.600'], com50mil: ['R$ 82.800', 'R$ 600.000', 'R$ 682.800'], fatos: /13,8%[\s\S]*Fonte: Abrafarma/,
    salao: ['R$ 749', 'R$ 8.986', '78', '9']
  }
];

for (const s of SIMULADORES) {
  test(`simulador de ganho em ${s.pagina}: conta com os números da pessoa, sem promessa e sem nada sair do aparelho`, async () => {
    const { contexto, pagina, registro } = await abrir({ dispositivo: 'iPhone 13' });
    await pagina.goto(servidor.url + s.pagina);
    const form = pagina.locator('form[data-simulador]');
    await form.scrollIntoViewIfNeeded();
    await pagina.waitForSelector('form[data-simulador][data-pronto]', { state: 'attached' });
    const saidas = ['horasMesHoje', 'custoMesHoje', 'horasMesLivres', 'diasAnoLivres', 'valorAnoLivre'];
    const ler = () => pagina.evaluate((nomes) => nomes.map((n) => document.querySelector('form[data-simulador] [data-saida="' + n + '"]').textContent), saidas);
    assert.deepEqual(await ler(), s.inicial, 'o HTML já vem com a conta certa dos valores de exemplo');

    // Salão: as horas que voltam, atendendo cliente, com a conversão de exemplo (12%).
    const lerSalao = () => pagina.evaluate(() => ['vendaSalaoMes', 'vendaSalaoAno', 'clientesSalaoMes', 'vendasSalaoMes'].map((n) => document.querySelector('form[data-simulador] .simulador-resultado-salao [data-saida="' + n + '"]').textContent));
    assert.deepEqual(await lerSalao(), s.salao);
    assert.match(await pagina.locator('form[data-simulador]').innerText(), /12% é só um exemplo/);
    await pagina.locator('form[data-simulador] [name="conversao"]').fill('');
    assert.equal(await pagina.locator('.simulador-resultado-salao .simulador-destaque').isHidden(), true);
    assert.equal(await pagina.locator('.simulador-resultado-salao [data-sem-salao]').isVisible(), true);
    await pagina.locator('form[data-simulador] [name="conversao"]').fill('12');
    assert.deepEqual(await lerSalao(), s.salao);

    // Crescimento, com a fonte dos dados na tela.
    const lerCrescimento = () => pagina.evaluate(() => ['faturamentoAMais', 'faturamentoAnoHoje', 'faturamentoAnoNovo'].map((n) => document.querySelector('form[data-simulador] [data-saida="' + n + '"]').textContent));
    assert.deepEqual(await lerCrescimento(), s.crescimento);
    assert.match(await pagina.locator('#a-conta .fatos').innerText(), s.fatos);
    await pagina.locator('form[data-simulador] [name="faturamento"]').fill('50000');
    assert.deepEqual(await lerCrescimento(), s.com50mil);
    // Ao sair do campo, ganha os pontos de milhar; com ponto digitado, a conta continua certa.
    await pagina.locator('form[data-simulador] [name="faturamento"]').blur();
    assert.equal(await pagina.locator('form[data-simulador] [name="faturamento"]').inputValue(), '50.000');
    await pagina.locator('form[data-simulador] [name="faturamento"]').fill('50.000');
    assert.deepEqual(await lerCrescimento(), s.com50mil);
    await pagina.locator('form[data-simulador] [name="crescimento"]').fill('13,8');
    assert.deepEqual(await lerCrescimento(), ['R$ 82.800', 'R$ 600.000', 'R$ 682.800']);
    await pagina.locator('form[data-simulador] [name="crescimento"]').fill('');
    assert.equal(await pagina.locator('.simulador-resultado-crescimento .simulador-destaque').isHidden(), true);
    assert.equal(await pagina.locator('.simulador-resultado-crescimento [data-sem-faturamento]').isVisible(), true);
    await pagina.locator('form[data-simulador] [name="crescimento"]').fill('10');
    assert.deepEqual(await lerCrescimento(), ['R$ 60.000', 'R$ 600.000', 'R$ 660.000']);

    await pagina.locator(s.controle).fill(s.novo);
    assert.deepEqual(await ler(), s.depois);
    assert.equal(await pagina.locator('output[for="' + s.controle.slice(1) + '"]').textContent(), s.controle === '#sim-m-horas' ? '4 h' : '100 min');

    // Meta de 75%: três quartos das horas de hoje.
    await pagina.locator('.simulador-opcoes label', { hasText: '75%' }).click();
    assert.equal(await pagina.locator('[data-meta]').textContent(), '75%');
    const [hoje, , livres] = await ler();
    assert.equal(parseInt(livres, 10), Math.round(parseInt(hoje, 10) * 0.75));

    // Sem o valor da hora, os reais somem e aparece o pedido.
    await pagina.locator(s.valor).fill('');
    assert.equal(await pagina.locator('.simulador-numeros li[data-com-valor]').isHidden(), true);
    assert.equal(await pagina.locator('.simulador-resultado [data-sem-valor]').isVisible(), true);
    await pagina.locator(s.valor).fill('80');
    assert.equal(await pagina.locator('.simulador-numeros li[data-com-valor]').isVisible(), true);

    // Enter no campo não recarrega a página.
    await pagina.locator(s.valor).press('Enter');
    assert.equal(new URL(pagina.url()).pathname, s.pagina);

    await pagina.waitForFunction(() => /^Voltam \d+ horas? por mês.*No ritmo de 10% ao ano, R\$ 60\.000 a mais/.test(document.querySelector('[data-aviso]').textContent));
    const texto = await form.innerText();
    assert.match(texto, /não uma promessa de resultado/);
    assert.match(texto, /Valores de exemplo/);
    assert.doesNotMatch(texto, /\u2014|garantid|vamos crescer|você vai crescer/i);
    assert.ok(await pagina.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'rolagem lateral');
    assert.deepEqual(registro.requisicoes.filter((u) => !u.startsWith(servidor.url)), []);
    assert.equal(await pagina.evaluate(() => localStorage.length), 0, 'o simulador não guarda nada');
    assert.deepEqual(registro.erros, []);
    await contexto.close();
  });
}

test('ferramentas do Método: Grid e Roda Comigo interligados, cada movimento com o sistema e a situação de cada um', async () => {
  const { contexto, pagina, registro } = await abrir({ dispositivo: 'iPhone 13' });
  await pagina.goto(servidor.url + '/metodo-roda/#ferramentas');
  const secao = pagina.locator('#ferramentas');
  assert.deepEqual(await secao.locator('.grade-nome').allInnerTexts(), ['RECONHECER', 'ORGANIZAR', 'DELEGAR', 'ACOMPANHAR']);
  for (const linha of await secao.locator('.grade-linha').all()) {
    const t = await linha.innerText();
    assert.match(t, /SISTEMA[\s\S]*MEDE/i);
  }
  assert.deepEqual(await secao.locator('.destino-nome').allInnerTexts(), ['NO SALÃO', 'FECHANDO PARCERIAS']);
  const sistemas = await secao.locator('.sistema').allInnerTexts();
  assert.match(sistemas[0], /HAXIS Grid[\s\S]*Em uso[\s\S]*painel em segundos/);
  assert.doesNotMatch(await secao.innerText(), /Cérebro Vértice/);
  // A ligação entre os dois: planilha, painel no Grid, ação no Roda Comigo.
  assert.deepEqual(await secao.locator('.elo-passo strong').allInnerTexts(), ['VOCÊ MANDA A PLANILHA', 'O GRID MONTA O PAINEL', 'O RODA COMIGO VIRA AÇÃO']);
  assert.equal(await secao.locator('.elo-cta a').getAttribute('href'), '../roda-comigo/app/#planilha');
  const prototipo = await contexto.request.get(servidor.url + '/roda-comigo/app/');
  assert.equal(prototipo.status(), 200);
  assert.match(await prototipo.text(), /assets\/planilha\.js/);
  assert.match(sistemas[1], /Zaxi[\s\S]*Em construção[\s\S]*Ainda não está no ar/);
  assert.match(sistemas[2], /Roda Comigo[\s\S]*Protótipo grátis[\s\S]*lê a planilha[\s\S]*ainda não está no WhatsApp/);
  // Nada de contato, domínio ou preço dos sistemas na página.
  const texto = await secao.innerText();
  assert.doesNotMatch(texto, /@|haxiscore|https?:|R\$|\u2014/i);
  await secao.locator('.destino-link').click();
  await pagina.waitForFunction(() => location.hash === '#a-conta');
  assert.ok(await pagina.locator('#a-conta').isVisible());
  assert.ok(await pagina.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'rolagem lateral');
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('nenhuma ferramenta de métrica nem pedido para fora do site', async () => {
  const { contexto, pagina, registro } = await abrir();
  await pagina.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await pagina.waitForTimeout(300);
  assert.deepEqual(registro.requisicoes.filter((u) => !u.startsWith(servidor.url)), []);
  await contexto.close();
});

test('com "reduzir movimento", tudo aparece parado desde o início', async () => {
  const { contexto, pagina, registro } = await abrir({ dispositivo: 'iPhone 13', reduzir: true });
  const opacidades = await pagina.$$eval('[data-revelar], .entra, .palavra', (els) => els.map((e) => getComputedStyle(e).opacity));
  assert.ok(opacidades.every((o) => o === '1'), `algo começa invisível: ${opacidades.join(',')}`);
  assert.equal(await pagina.locator('.linha-tempo').count(), 0);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('contraste: textos passam de 4,5:1 sobre o fundo', async () => {
  const { contexto, pagina } = await abrir({ dispositivo: 'iPhone 13', reduzir: true });
  const falhas = await pagina.evaluate(() => {
    const rgb = (c) => c.match(/[\d.]+/g).slice(0, 4).map(Number);
    const lum = ([r, g, b]) => {
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const fundo = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.backgroundImage !== 'none' && e.classList.contains('trabalho')) return [16, 18, 17];
        const c = rgb(cs.backgroundColor);
        if ((c.length > 3 ? c[3] : 1) >= 1) return c.slice(0, 3);
      }
      return [3, 4, 3];
    };
    const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const ruins = [];
    for (const el of document.querySelectorAll('main p:not(.faixa-linha), main h2, main h3, main li, #trabalhos .trabalho-tag, .rodape p')) {
      if (!el.innerText.trim()) continue;
      const r = razao(rgb(getComputedStyle(el).color).slice(0, 3), fundo(el));
      if (r < 4.5) ruins.push(`${el.className || el.tagName}: ${r.toFixed(2)}`);
    }
    return ruins;
  });
  assert.deepEqual(falhas, []);
  await contexto.close();
});
