// Testes no navegador (Chromium do Playwright) da landing e da página de oferta.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');
const { iniciar } = require('./servidor.js');
const Plano = require('../assets/plano.js');
const configOficial = require('./config-oficial.js');

const RESPOSTAS = {
  agenda: 'SENTINELA-AGENDA aprovar orçamento no WhatsApp',
  decisao: 'SENTINELA-DECISAO troca de produto sem nota',
  pessoa: 'SENTINELA-PESSOA a gerente da loja',
  regra: 'SENTINELA-REGRA até 30 dias ela troca sozinha',
  sinal: 'SENTINELA-SINAL dois dias sem me chamarem para troca'
};
const SENTINELA = 'SENTINELA';

const MENSAGEM = fs.readFileSync(path.join(__dirname, '..', 'mensagem-direct.txt'), 'utf8');
const LINK_DIRECT = new URL(MENSAGEM.match(/https:\/\/\S+/)[0]);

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
  delete d.defaultBrowserType; // só temos Chromium aqui
  return d;
}

// Abre um contexto com ferramentas de métrica falsas que registram tudo o que recebem.
async function abrir({ dispositivo, config } = {}) {
  const contexto = await navegador.newContext(dispositivo ? aparelho(dispositivo) : { viewport: { width: 1280, height: 900 } });
  await contexto.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: servidor.url });
  const registro = { metricas: [], requisicoes: [], erros: [] };

  await contexto.exposeFunction('__registrar', (item) => registro.metricas.push(item));
  await contexto.addInitScript(() => {
    const reg = (ferramenta, args) => window.__registrar({ ferramenta, args: JSON.parse(JSON.stringify(args)) });
    window.gtag = (...a) => reg('gtag', a);
    window.fbq = (...a) => reg('fbq', a);
    window.plausible = (...a) => reg('plausible', a);
    window.umami = { track: (...a) => reg('umami', a) };
    document.addEventListener('roda:metrica', (e) => reg('evento-dom', [e.detail]));
  });

  if (config) {
    await contexto.route('**/config.js', (rota) =>
      rota.fulfill({ contentType: 'text/javascript', body: `window.RODA_CONFIG = ${JSON.stringify(config)};` })
    );
  }

  contexto.on('request', (req) => registro.requisicoes.push(req.url() + ' ' + (req.postData() || '')));
  const pagina = await contexto.newPage();
  pagina.on('pageerror', (e) => registro.erros.push('pageerror: ' + e.message));
  pagina.on('console', (m) => {
    if (m.type() === 'error') registro.erros.push('console: ' + m.text());
  });
  return { contexto, pagina, registro };
}

function eventos(registro) {
  return registro.metricas.filter((m) => m.ferramenta === 'evento-dom').map((m) => m.args[0].evento);
}

async function preencher(pagina, respostas = RESPOSTAS) {
  for (const [id, valor] of Object.entries(respostas)) await pagina.fill(`#q-${id}`, valor);
}

async function focado(pagina) {
  return pagina.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.textContent.trim()));
}

// ---------- Celular: do link do direct até o resultado e a oferta ----------

for (const dispositivo of ['iPhone 13', 'Pixel 7']) {
  test(`celular (${dispositivo}): link do direct → plano → cópia → oferta → volta`, { timeout: 60000 }, async () => {
    assert.equal(LINK_DIRECT.hostname, 'rodasemvoce.haxiscore.com.br');
    assert.equal(LINK_DIRECT.searchParams.get('utm_source'), 'instagram');
    assert.equal(LINK_DIRECT.searchParams.get('utm_medium'), 'direct');
    assert.equal(LINK_DIRECT.searchParams.get('utm_campaign'), 'plano');

    const { contexto, pagina, registro } = await abrir({ dispositivo });
    await pagina.goto(`${servidor.url}/${LINK_DIRECT.search}`);

    assert.equal(await pagina.textContent('h1'), 'Sua agenda é o gargalo da sua empresa?');
    assert.equal((await pagina.textContent('#botao-comecar')).trim(), 'Montar meu plano gratuito');
    const largura = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    assert.ok(largura[0] <= largura[1], `rolagem lateral no celular: ${largura}`);

    await pagina.tap('#botao-comecar');
    assert.equal(await focado(pagina), 'q-agenda');

    await preencher(pagina);
    await pagina.tap('button[type=submit]');
    await pagina.waitForSelector('#resultado:not([hidden])');
    assert.equal(await focado(pagina), 'resultado-titulo');

    const etapas = await pagina.$$eval('.etapa-titulo', (els) => els.map((e) => e.textContent.trim()));
    assert.deepEqual(etapas, ['Dias 1 e 2Reconhecer', 'Dias 3 e 4Organizar', 'Dias 5 e 6Delegar', 'Dia 7Acompanhar']);
    const textoResultado = await pagina.textContent('#resultado');
    Object.values(RESPOSTAS).forEach((r) => assert.ok(textoResultado.includes(r), `resposta fora do plano: ${r}`));

    // Copiar meu plano
    await pagina.tap('#botao-copiar');
    await pagina.waitForSelector('#copia-status:has-text("Plano copiado")');
    const copiado = await pagina.evaluate(() => navigator.clipboard.readText());
    const esperado = Plano.texto(Plano.montar(Plano.validar(RESPOSTAS).respostas), 'https://rodasemvoce.haxiscore.com.br/');
    assert.equal(copiado, esperado);

    // Ponte e CTA
    assert.equal(
      (await pagina.textContent('#ponte-frase')).trim(),
      'Você tirou uma decisão da sua agenda. Agora, como fazer a operação inteira rodar sem depender de você pra tudo?'
    );
    assert.equal((await pagina.textContent('#cta-oferta')).trim(), 'Quero conhecer o Método RODA');
    const destino = new URL(await pagina.getAttribute('#cta-oferta', 'href'));
    assert.equal(destino.pathname, '/oferta.html');
    assert.equal(destino.searchParams.get('utm_campaign'), 'plano');

    await Promise.all([pagina.waitForURL(/oferta\.html/), pagina.tap('#cta-oferta')]);
    await pagina.waitForSelector('#bloco-fechado:not([hidden])');
    assert.deepEqual(eventos(registro), ['visita_campanha', 'plano_gerado', 'clique_oferta']);

    // Volta para o plano: ele continua na tela
    await Promise.all([pagina.waitForURL((u) => !u.pathname.endsWith('oferta.html')), pagina.tap('[data-voltar-plano] >> nth=1')]);
    await pagina.waitForSelector('#resultado:not([hidden])');
    assert.ok((await pagina.textContent('#resultado')).includes(RESPOSTAS.sinal));
    assert.equal(eventos(registro).filter((e) => e === 'plano_gerado').length, 1, 'plano_gerado contado duas vezes');

    assert.deepEqual(registro.erros, []);
    await contexto.close();
  });
}

// ---------- Validação ----------

test('validação: campos obrigatórios, mensagens e foco', { timeout: 30000 }, async () => {
  const { contexto, pagina, registro } = await abrir();
  await pagina.goto(`${servidor.url}/`);

  await pagina.click('button[type=submit]');
  assert.equal(await pagina.textContent('#form-status'), 'Faltam 5 respostas para montar o plano.');
  for (const p of Plano.PERGUNTAS) {
    assert.equal(await pagina.getAttribute(`#q-${p.id}`, 'aria-invalid'), 'true');
    assert.equal(await pagina.textContent(`#erro-${p.id}`), 'Responda esta pergunta para montar o plano.');
    assert.ok(await pagina.isVisible(`#erro-${p.id}`));
  }
  assert.equal(await focado(pagina), 'q-agenda');
  assert.ok(await pagina.isHidden('#resultado'));

  await preencher(pagina, { agenda: 'reuniões', decisao: 'desconto', pessoa: 'Jo', regra: '', sinal: 'ninguém me chamar' });
  await pagina.click('button[type=submit]');
  assert.equal(await pagina.textContent('#form-status'), 'Faltam 2 respostas para montar o plano.');
  assert.equal(await pagina.textContent('#erro-pessoa'), 'Escreva um pouco mais (pelo menos 3 letras).');
  assert.equal(await focado(pagina), 'q-pessoa');
  assert.ok(await pagina.isHidden('#erro-agenda'));

  await pagina.fill('#q-pessoa', 'a gerente da loja');
  assert.ok(await pagina.isHidden('#erro-pessoa'), 'o erro deveria sumir ao corrigir');
  assert.equal(await pagina.getAttribute('#q-pessoa', 'aria-invalid'), null);

  // aria-describedby liga dica e erro ao campo
  assert.equal(await pagina.getAttribute('#q-regra', 'aria-describedby'), 'dica-regra erro-regra');

  assert.ok(!eventos(registro).includes('plano_gerado'));
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

// ---------- Teclado ----------

test('teclado: fluxo completo sem mouse e foco sempre visível', { timeout: 30000 }, async () => {
  const { contexto, pagina, registro } = await abrir();
  await pagina.goto(`${servidor.url}/?utm_source=instagram&utm_medium=direct&utm_campaign=plano`);

  async function confirmaFocoVisivel() {
    const estilo = await pagina.evaluate(() => {
      const s = getComputedStyle(document.activeElement);
      return { tipo: s.outlineStyle, largura: s.outlineWidth, id: document.activeElement.id };
    });
    assert.ok(estilo.tipo !== 'none' && estilo.largura !== '0px', `foco invisível em ${estilo.id}`);
  }

  await pagina.keyboard.press('Tab');
  assert.equal(await focado(pagina), 'Pular para as perguntas');
  await confirmaFocoVisivel();
  await pagina.keyboard.press('Tab');
  assert.equal(await focado(pagina), 'botao-comecar');
  await confirmaFocoVisivel();
  await pagina.keyboard.press('Enter');
  assert.equal(await focado(pagina), 'q-agenda');

  for (const p of Plano.PERGUNTAS) {
    assert.equal(await focado(pagina), `q-${p.id}`);
    await confirmaFocoVisivel();
    await pagina.keyboard.type(RESPOSTAS[p.id]);
    await pagina.keyboard.press('Tab');
  }
  assert.equal(await focado(pagina), 'Ver meu plano de 7 dias');
  await confirmaFocoVisivel();
  await pagina.keyboard.press('Enter');
  await pagina.waitForSelector('#resultado:not([hidden])');
  assert.equal(await focado(pagina), 'resultado-titulo');

  await pagina.keyboard.press('Tab');
  assert.equal(await focado(pagina), 'botao-copiar');
  await confirmaFocoVisivel();
  await pagina.keyboard.press('Enter');
  await pagina.waitForSelector('#copia-status:has-text("Plano copiado")');

  await pagina.keyboard.press('Tab');
  assert.equal(await focado(pagina), 'botao-editar');
  await pagina.keyboard.press('Tab');
  assert.equal(await focado(pagina), 'cta-oferta');
  await confirmaFocoVisivel();
  await Promise.all([pagina.waitForURL(/oferta\.html/), pagina.keyboard.press('Enter')]);

  // Na oferta: pular link, voltar, links do bloco fechado
  await pagina.keyboard.press('Tab');
  assert.equal(await focado(pagina), 'Pular para as inscrições');
  await pagina.keyboard.press('Tab');
  assert.equal(await focado(pagina), '← Voltar ao meu plano');
  await confirmaFocoVisivel();
  await pagina.keyboard.press('Tab');
  assert.equal(await focado(pagina), 'Voltar ao meu plano');
  await pagina.keyboard.press('Tab');
  assert.equal(await focado(pagina), 'Acompanhar @rodasemvoce no Instagram');
  await confirmaFocoVisivel();

  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

// ---------- Cópia sem permissão de área de transferência ----------

test('copiar: quando o aparelho bloqueia a cópia, o plano aparece numa caixa para copiar à mão', { timeout: 30000 }, async () => {
  const { contexto, pagina, registro } = await abrir();
  await contexto.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('bloqueado')) } });
    document.execCommand = () => false;
  });
  await pagina.goto(`${servidor.url}/`);
  await preencher(pagina);
  await pagina.click('button[type=submit]');
  await pagina.click('#botao-copiar');
  await pagina.waitForSelector('#copia-manual:not([hidden])');
  assert.match(await pagina.textContent('#copia-status'), /Não deu para copiar sozinho/);
  const manual = await pagina.inputValue('#copia-manual');
  assert.ok(manual.startsWith('MEU PLANO DE 7 DIAS'));
  assert.ok(manual.includes(RESPOSTAS.regra));
  assert.equal(await focado(pagina), 'copia-manual');
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

// ---------- Privacidade das métricas ----------

test('métricas: eventos certos nas ferramentas e nenhuma resposta enviada', { timeout: 30000 }, async () => {
  const { contexto, pagina, registro } = await abrir({ dispositivo: 'Pixel 7' });
  await pagina.goto(`${servidor.url}/${LINK_DIRECT.search}`);
  await preencher(pagina);
  await pagina.tap('button[type=submit]');
  await pagina.tap('#botao-copiar');
  await pagina.waitForSelector('#copia-status:has-text("Plano copiado")');
  await Promise.all([pagina.waitForURL(/oferta\.html/), pagina.tap('#cta-oferta')]);
  await pagina.waitForSelector('#bloco-fechado:not([hidden])');

  const gtag = registro.metricas.filter((m) => m.ferramenta === 'gtag').map((m) => m.args[1]);
  assert.deepEqual(gtag, ['visita_campanha', 'plano_gerado', 'clique_oferta']);
  const fbq = registro.metricas.filter((m) => m.ferramenta === 'fbq').map((m) => m.args[1]);
  assert.deepEqual(fbq, ['VisitaCampanha', 'PlanoGerado', 'CliqueOferta']);
  const visita = registro.metricas.find((m) => m.ferramenta === 'gtag' && m.args[1] === 'visita_campanha').args[2];
  assert.deepEqual(visita, { utm_source: 'instagram', utm_medium: 'direct', utm_campaign: 'plano', pagina: 'plano' });

  const tudo = JSON.stringify(registro.metricas);
  assert.ok(!tudo.includes(SENTINELA), 'uma resposta do diagnóstico foi para as métricas');
  assert.ok(!registro.requisicoes.some((r) => r.includes(SENTINELA)), 'uma resposta do diagnóstico saiu pela rede');
  assert.ok(!/purchase|compra_confirmada|"Purchase"/.test(tudo), 'compra não pode ser disparada pelo navegador');
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

// ---------- Contraste e alvos de toque ----------

async function auditarContraste(pagina) {
  return pagina.evaluate(() => {
    function rgba(c) {
      const n = c.match(/[\d.]+/g).map(Number);
      return { r: n[0], g: n[1], b: n[2], a: n.length > 3 ? n[3] : 1 };
    }
    function lum({ r, g, b }) {
      const f = (v) => {
        v /= 255;
        return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    }
    function fundo(el) {
      for (let e = el; e; e = e.parentElement) {
        const c = rgba(getComputedStyle(e).backgroundColor);
        if (c.a > 0) return c;
      }
      return rgba(getComputedStyle(document.documentElement).backgroundColor);
    }
    const falhas = [];
    let conferidos = 0;
    for (const el of document.querySelectorAll('body *')) {
      const temTexto = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!temTexto || !el.getClientRects().length) continue;
      const s = getComputedStyle(el);
      if (s.visibility === 'hidden') continue;
      const l1 = lum(rgba(s.color));
      const l2 = lum(fundo(el));
      const razao = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      const tamanho = parseFloat(s.fontSize);
      const grande = tamanho >= 24 || (tamanho >= 18.66 && Number(s.fontWeight) >= 700);
      const minimo = grande ? 3 : 4.5;
      conferidos++;
      if (razao < minimo) falhas.push(`${el.tagName}#${el.id}.${el.className} "${el.textContent.trim().slice(0, 30)}" ${razao.toFixed(2)}`);
    }
    const pequenos = [...document.querySelectorAll('a.botao, button, input[type=text], input[type=email]')]
      .filter((e) => e.getClientRects().length)
      .map((e) => [e.id || e.textContent.trim(), e.getBoundingClientRect().height])
      .filter(([, h]) => h < 44);
    return { falhas, conferidos, pequenos };
  });
}

test('contraste (WCAG AA) e alvos de toque nas duas páginas', { timeout: 60000 }, async () => {
  const { contexto, pagina, registro } = await abrir({ dispositivo: 'iPhone 13' });
  await pagina.goto(`${servidor.url}/`);
  await pagina.tap('button[type=submit]'); // mostra as mensagens de erro
  let r = await auditarContraste(pagina);
  assert.deepEqual(r.falhas, []);
  await preencher(pagina);
  await pagina.tap('button[type=submit]');
  await pagina.tap('#botao-copiar');
  r = await auditarContraste(pagina);
  assert.ok(r.conferidos > 40, `poucos textos conferidos: ${r.conferidos}`);
  assert.deepEqual(r.falhas, []);
  assert.deepEqual(r.pequenos, []);

  await pagina.goto(`${servidor.url}/oferta.html`);
  r = await auditarContraste(pagina);
  assert.deepEqual(r.falhas, []);
  assert.deepEqual(r.pequenos, []);
  await contexto.close();

  const venda = await abrir({ dispositivo: 'iPhone 13', config: configOficial() });
  await venda.pagina.goto(`${servidor.url}/oferta.html`);
  r = await auditarContraste(venda.pagina);
  assert.deepEqual(r.falhas, []);
  assert.deepEqual(r.pequenos, []);
  await venda.contexto.close();
  assert.deepEqual(registro.erros, []);
});

// ---------- Oferta ----------

test('oferta com o config atual: sem preço, sem checkout, sem lista, sem promessa inventada', { timeout: 30000 }, async () => {
  const { contexto, pagina, registro } = await abrir();
  await pagina.goto(`${servidor.url}/oferta.html?utm_source=instagram&utm_medium=direct&utm_campaign=plano`);
  assert.equal(await pagina.getAttribute('body', 'data-modo'), 'fechado');
  assert.ok(await pagina.isVisible('text=As inscrições do Método RODA ainda não estão abertas.'));
  assert.equal(await pagina.$('#botao-checkout'), null);
  assert.equal(await pagina.$('#form-interesse'), null);

  const texto = await pagina.textContent('body');
  assert.ok(!/R\$|garantia|vagas?\b|depoimento|desconto|b[oô]nus|m[oó]dulo/i.test(texto), 'texto de venda sem base oficial');
  assert.equal(
    (await pagina.textContent('#para-quem-texto')).trim(),
    'Para você que é dono ou gestor, virou o gargalo da própria operação e quer que ela rode sem depender de você pra tudo.'
  );
  assert.equal(await pagina.getAttribute('[data-instagram]', 'href'), 'https://www.instagram.com/rodasemvoce/');
  const voltar = new URL(await pagina.getAttribute('a[data-voltar-plano] >> nth=0', 'href'));
  assert.equal(voltar.pathname, '/index.html');
  assert.equal(voltar.searchParams.get('utm_source'), 'instagram');
  assert.equal(voltar.hash, '#resultado');
  assert.ok(!eventos(registro).includes('visita_campanha'), 'a visita da campanha conta só na landing');
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('oferta em modo venda (config fictícia): mostra só o que está no config e leva ao checkout com a origem', { timeout: 30000 }, async () => {
  const cfg = configOficial();
  const { contexto, pagina, registro } = await abrir({ config: cfg });
  await contexto.route('https://pagamento.exemplo.test/**', (rota) =>
    rota.fulfill({ contentType: 'text/html', body: '<title>checkout de teste</title>checkout de teste' })
  );
  await pagina.goto(`${servidor.url}/oferta.html?utm_source=instagram&utm_medium=direct&utm_campaign=plano`);
  assert.equal(await pagina.getAttribute('body', 'data-modo'), 'venda');
  assert.deepEqual(await pagina.$$eval('#venda-recebe li', (l) => l.map((e) => e.textContent)), cfg.oferta.oQueRecebe);
  assert.equal(await pagina.textContent('#venda-acesso'), cfg.oferta.comoAcessa);
  assert.equal(await pagina.textContent('#venda-preco'), cfg.oferta.preco);
  assert.equal(await pagina.textContent('#venda-condicoes'), cfg.oferta.condicoes);
  assert.equal(await pagina.textContent('#venda-pos'), cfg.oferta.posCompra);
  assert.equal(await pagina.$('#bloco-fechado'), null);

  const href = await pagina.getAttribute('#botao-checkout', 'href');
  assert.equal(href, 'https://pagamento.exemplo.test/produto-teste?ref=abc&utm_source=instagram&utm_medium=direct&utm_campaign=plano');
  await Promise.all([pagina.waitForURL(/pagamento\.exemplo\.test/), pagina.click('#botao-checkout')]);
  assert.deepEqual(eventos(registro), ['inicio_checkout']);
  const gtag = registro.metricas.find((m) => m.ferramenta === 'gtag');
  assert.equal(gtag.args[1], 'begin_checkout');
  const fbq = registro.metricas.find((m) => m.ferramenta === 'fbq');
  assert.deepEqual(fbq.args.slice(0, 2), ['track', 'InitiateCheckout']);
  assert.deepEqual(registro.erros, []);
  await contexto.close();

  // Faltando um campo oficial, não há botão de pagamento.
  const parcial = configOficial();
  parcial.oferta.posCompra = null;
  const p2 = await abrir({ config: parcial });
  await p2.pagina.goto(`${servidor.url}/oferta.html`);
  assert.equal(await p2.pagina.getAttribute('body', 'data-modo'), 'fechado');
  assert.equal(await p2.pagina.$('#botao-checkout'), null);
  assert.ok(!(await p2.pagina.textContent('body')).includes('PRECO DE TESTE'));
  await p2.contexto.close();
});

// ---------- Lista de interesse ----------

function configLista(testada) {
  const cfg = configOficial();
  Object.assign(cfg.oferta, { oQueRecebe: null, comoAcessa: null, preco: null, posCompra: null, checkoutUrl: null });
  cfg.captura = { endpoint: 'https://captura.exemplo.test/lista', cabecalhos: { apikey: 'chave-publica-de-teste' }, testada };
  return cfg;
}

test('lista de interesse: só com captura testada; confirma só quando o destino aceita', { timeout: 60000 }, async () => {
  // Não testada: nada de formulário.
  const naoTestada = await abrir({ config: configLista(false) });
  await naoTestada.pagina.goto(`${servidor.url}/oferta.html`);
  assert.equal(await naoTestada.pagina.$('#form-interesse'), null);
  await naoTestada.contexto.close();

  const casos = [
    { nome: 'aceito', resposta: (r) => r.fulfill({ status: 201, body: '' }), ok: true },
    { nome: 'erro do servidor', resposta: (r) => r.fulfill({ status: 500, body: 'erro' }), ok: false },
    { nome: 'sem rede', resposta: (r) => r.abort('failed'), ok: false }
  ];
  for (const caso of casos) {
    const { contexto, pagina, registro } = await abrir({ config: configLista(true) });
    const enviados = [];
    await contexto.route('https://captura.exemplo.test/**', (rota) => {
      enviados.push({ corpo: rota.request().postDataJSON(), cabecalhos: rota.request().headers() });
      return caso.resposta(rota);
    });
    await pagina.goto(`${servidor.url}/oferta.html?utm_source=instagram&utm_medium=direct&utm_campaign=plano`);
    assert.equal(await pagina.getAttribute('body', 'data-modo'), 'interesse');

    // validação antes de enviar
    await pagina.click('#botao-interesse');
    assert.equal(await pagina.textContent('#interesse-email-erro'), 'Escreva um e-mail válido, como nome@exemplo.com.');
    assert.equal(await focado(pagina), 'interesse-email');
    await pagina.fill('#interesse-email', 'pessoa@exemplo.com');
    await pagina.click('#botao-interesse');
    assert.equal(await pagina.textContent('#interesse-aceite-erro'), 'Marque a caixa para receber o aviso.');
    assert.equal(enviados.length, 0, 'enviou sem validar');

    await pagina.check('#interesse-aceite');
    await pagina.click('#botao-interesse');
    await pagina.waitForFunction(() => document.querySelector('#interesse-status').textContent.length > 0);
    const status = await pagina.textContent('#interesse-status');
    if (caso.ok) {
      assert.equal(status, 'Pronto. Seu e-mail entrou na lista de interesse do Método RODA.', caso.nome);
    } else {
      assert.match(status, /Não deu para registrar agora\. Seu e-mail não foi salvo\./, caso.nome);
      assert.ok(!status.includes('Pronto'), `${caso.nome}: confirmação falsa`);
    }
    assert.equal(enviados.length, 1);
    assert.deepEqual(enviados[0].corpo, {
      email: 'pessoa@exemplo.com',
      origem: { utm_source: 'instagram', utm_medium: 'direct', utm_campaign: 'plano' },
      pagina: 'oferta'
    });
    assert.equal(enviados[0].cabecalhos.apikey, 'chave-publica-de-teste');
    const errosEsperados = caso.ok ? [] : registro.erros.filter((e) => !/Failed to load resource|ERR_FAILED/.test(e));
    assert.deepEqual(errosEsperados, []);
    await contexto.close();
  }
});

// ---------- Perguntas frequentes ----------

test('dúvidas: abrem pelo teclado e o link do Método RODA leva a origem da visita', { timeout: 30000 }, async () => {
  const { contexto, pagina, registro } = await abrir({ dispositivo: 'iPhone 13' });
  await pagina.goto(`${servidor.url}/${LINK_DIRECT.search}`);
  const itens = pagina.locator('.faq-item');
  assert.equal(await itens.count(), 5);
  for (let i = 0; i < 5; i++) assert.equal(await itens.nth(i).getAttribute('open'), null, 'pergunta já aberta');

  const pergunta = pagina.locator('.faq-item summary', { hasText: 'Para onde vão as minhas respostas?' });
  await pergunta.focus();
  await pagina.keyboard.press('Enter');
  assert.ok(await pagina.isVisible('text=As respostas não são enviadas para a Roda Sem Você nem para ferramentas de métricas.'));

  await pagina.locator('.faq-item summary', { hasText: 'O que é o Método RODA?' }).tap();
  const destino = new URL(await pagina.getAttribute('#faq-oferta', 'href'));
  assert.equal(destino.pathname, '/oferta.html');
  assert.equal(destino.searchParams.get('utm_campaign'), 'plano');
  await Promise.all([pagina.waitForURL(/oferta\.html/), pagina.tap('#faq-oferta')]);
  assert.deepEqual(eventos(registro), ['visita_campanha', 'clique_oferta']);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

// ---------- Links ----------

test('links: todos os links internos e âncoras levam a algum lugar', { timeout: 30000 }, async () => {
  const { contexto, pagina } = await abrir();
  const conferir = async () => {
    const links = await pagina.$$eval('a[href]', (as) => as.map((a) => a.href));
    for (const href of links) {
      const u = new URL(href);
      if (u.origin === servidor.url) {
        const resp = await contexto.request.get(u.origin + u.pathname);
        assert.equal(resp.status(), 200, `link quebrado: ${href}`);
        if (u.hash && u.pathname === new URL(pagina.url()).pathname) {
          assert.ok(await pagina.$(u.hash), `âncora sem destino: ${href}`);
        }
      } else {
        assert.equal(u.href, 'https://www.instagram.com/rodasemvoce/', `link externo inesperado: ${href}`);
      }
    }
    return links.length;
  };
  await pagina.goto(`${servidor.url}/`);
  await preencher(pagina);
  await pagina.click('button[type=submit]');
  assert.ok((await conferir()) >= 3);
  await pagina.goto(`${servidor.url}/oferta.html`);
  assert.ok((await conferir()) >= 4);
  await contexto.close();
});
