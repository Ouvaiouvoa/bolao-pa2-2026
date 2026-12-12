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

// Responde pergunta por pergunta, como a pessoa: escreve e passa para a próxima.
// Para na última, com o botão "Ver meu plano de 7 dias" na tela.
async function preencher(pagina, respostas = RESPOSTAS) {
  const ids = Plano.PERGUNTAS.map((p) => p.id);
  for (const [n, id] of ids.entries()) {
    await pagina.fill(`#q-${id}`, respostas[id]);
    if (n < ids.length - 1) {
      await pagina.click('#botao-proxima');
      await pagina.waitForSelector(`.passo.ativo[data-pergunta="${ids[n + 1]}"]`);
    }
  }
}

async function passoAtivo(pagina) {
  return pagina.getAttribute('.passo.ativo', 'data-pergunta');
}

const FUNIL = ['diagnostico_iniciado', 'diagnostico_pergunta_2', 'diagnostico_pergunta_3', 'diagnostico_pergunta_4', 'diagnostico_pergunta_5'];

async function focado(pagina) {
  return pagina.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.textContent.trim()));
}

// ---------- Celular: do link do direct até o resultado e a oferta ----------

for (const dispositivo of ['iPhone 13', 'Pixel 7']) {
  test(`celular (${dispositivo}): link do direct → plano → cópia → oferta → volta`, { timeout: 60000 }, async () => {
    assert.equal(LINK_DIRECT.hostname, 'andreaarrais.grupoverticee.com.br');
    assert.equal(LINK_DIRECT.pathname, '/metodo-roda/');
    assert.equal(LINK_DIRECT.searchParams.get('utm_source'), 'instagram');
    assert.equal(LINK_DIRECT.searchParams.get('utm_medium'), 'direct');
    assert.equal(LINK_DIRECT.searchParams.get('utm_campaign'), 'plano');

    const { contexto, pagina, registro } = await abrir({ dispositivo });
    await pagina.goto(`${servidor.url}/${LINK_DIRECT.search}`);

    assert.equal(await pagina.textContent('h1'), 'Sua agenda virou o gargalo da operação?');
    assert.equal((await pagina.textContent('#botao-comecar')).trim(), 'Quero meu plano');
    const largura = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    assert.ok(largura[0] <= largura[1], `rolagem lateral no celular: ${largura}`);

    await pagina.tap('#botao-comecar');
    assert.equal(await focado(pagina), 'titulo-agenda');
    assert.equal(await pagina.textContent('#progresso-texto'), 'Pergunta 1 de 5');
    assert.ok(await pagina.isHidden('#botao-gerar'), 'o botão do plano só aparece na última pergunta');

    await preencher(pagina);
    assert.equal(await pagina.textContent('#progresso-texto'), 'Pergunta 5 de 5');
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
    const esperado = Plano.texto(Plano.montar(Plano.validar(RESPOSTAS).respostas), 'https://andreaarrais.grupoverticee.com.br/metodo-roda/');
    assert.equal(copiado, esperado);

    // Mandar pelo WhatsApp: abre o WhatsApp com o mesmo texto, sem número (a pessoa escolhe a conversa)
    const whats = new URL(await pagina.getAttribute('#botao-whatsapp', 'href'));
    assert.equal(whats.origin + whats.pathname, 'https://wa.me/');
    assert.equal(whats.searchParams.get('text'), esperado);
    await contexto.route('https://wa.me/**', (r) => r.fulfill({ contentType: 'text/html', body: 'whatsapp de teste' }));
    const [aba] = await Promise.all([contexto.waitForEvent('page'), pagina.tap('#botao-whatsapp')]);
    assert.equal(new URL(aba.url()).searchParams.get('text'), esperado);
    await aba.close();

    // Ponte e CTA
    assert.equal(
      (await pagina.textContent('#ponte-frase')).trim(),
      'Você tirou uma decisão da sua agenda. Agora, como fazer a operação inteira rodar sem depender de você pra tudo? É isso que eu mostro no Método RODA.'
    );
    assert.equal((await pagina.textContent('#cta-oferta')).trim(), 'Quero conhecer o Método RODA');
    const destino = new URL(await pagina.getAttribute('#cta-oferta', 'href'));
    assert.equal(destino.pathname, '/oferta.html');
    assert.equal(destino.searchParams.get('utm_campaign'), 'plano');

    await Promise.all([pagina.waitForURL(/oferta\.html/), pagina.tap('#cta-oferta')]);
    await pagina.waitForSelector('#bloco-fechado:not([hidden])');
    assert.deepEqual(eventos(registro), ['visita_campanha', ...FUNIL, 'plano_gerado', 'plano_whatsapp', 'clique_oferta']);

    // Volta para o plano: ele continua na tela
    await Promise.all([pagina.waitForURL((u) => !u.pathname.endsWith('oferta.html')), pagina.tap('[data-voltar-plano] >> nth=1')]);
    await pagina.waitForSelector('#resultado:not([hidden])');
    assert.ok((await pagina.textContent('#resultado')).includes(RESPOSTAS.sinal));
    assert.equal(eventos(registro).filter((e) => e === 'plano_gerado').length, 1, 'plano_gerado contado duas vezes');
    assert.equal(eventos(registro).filter((e) => e === 'diagnostico_iniciado').length, 1, 'início contado duas vezes');
    assert.equal(await pagina.getAttribute('#botao-whatsapp', 'href'), whats.href, 'o WhatsApp perdeu o plano na volta');

    assert.deepEqual(registro.erros, []);
    await contexto.close();
  });
}

// ---------- Validação ----------

test('validação: uma pergunta por vez, mensagens, foco e voltar', { timeout: 30000 }, async () => {
  const { contexto, pagina, registro } = await abrir();
  await pagina.goto(`${servidor.url}/`);

  // Só a primeira pergunta aparece; sem resposta, não avança
  assert.equal(await pagina.locator('.passo:visible').count(), 1);
  await pagina.click('#botao-proxima');
  assert.equal(await passoAtivo(pagina), 'agenda');
  assert.equal(await pagina.getAttribute('#q-agenda', 'aria-invalid'), 'true');
  assert.equal(await pagina.textContent('#erro-agenda'), 'Responda esta pergunta para montar o plano.');
  assert.equal(await focado(pagina), 'q-agenda');

  await pagina.fill('#q-agenda', 'ab');
  await pagina.click('#botao-proxima');
  assert.equal(await pagina.textContent('#erro-agenda'), 'Escreva um pouco mais (pelo menos 3 letras).');
  await pagina.fill('#q-agenda', 'reuniões');
  assert.ok(await pagina.isHidden('#erro-agenda'), 'o erro deveria sumir ao corrigir');
  assert.equal(await pagina.getAttribute('#q-agenda', 'aria-invalid'), null);

  // Enter no campo também avança; o foco vai para a pergunta seguinte
  await pagina.press('#q-agenda', 'Enter');
  assert.equal(await passoAtivo(pagina), 'decisao');
  assert.equal(await focado(pagina), 'titulo-decisao');
  assert.equal(await pagina.textContent('#progresso-texto'), 'Pergunta 2 de 5');

  // Voltar mantém o que já foi respondido
  await pagina.click('#botao-voltar');
  assert.equal(await passoAtivo(pagina), 'agenda');
  assert.equal(await focado(pagina), 'titulo-agenda');
  assert.equal(await pagina.inputValue('#q-agenda'), 'reuniões');
  assert.ok(await pagina.isHidden('#botao-voltar'), 'não há para onde voltar na primeira pergunta');

  // Modelo de regra: o ___ precisa virar um limite
  await pagina.click('#botao-proxima');
  await pagina.fill('#q-decisao', 'desconto');
  await pagina.click('#botao-proxima');
  await pagina.fill('#q-pessoa', 'a gerente da loja');
  await pagina.click('#botao-proxima');
  await pagina.click('.passo.ativo .sugestao >> nth=0');
  await pagina.click('#botao-proxima');
  assert.equal(await passoAtivo(pagina), 'regra');
  assert.equal(await pagina.textContent('#erro-regra'), 'Troque o ___ pelo seu limite. Ex.: 10% de desconto.');
  assert.equal(await pagina.getAttribute('#q-regra', 'aria-describedby'), 'dica-regra erro-regra');

  await pagina.fill('#q-regra', 'Até 10% de desconto, pode decidir sem me chamar; acima disso, me chama');
  await pagina.click('#botao-proxima');
  await pagina.fill('#q-sinal', 'ninguém me chamar');

  // Se uma resposta anterior sumiu, o plano leva de volta até ela
  await pagina.evaluate(() => { document.getElementById('q-pessoa').value = ''; });
  await pagina.click('#botao-gerar');
  assert.equal(await passoAtivo(pagina), 'pessoa');
  assert.equal(await pagina.textContent('#form-status'), 'Falta 1 resposta para montar o plano.');
  assert.equal(await focado(pagina), 'q-pessoa');
  assert.ok(await pagina.isHidden('#resultado'));

  assert.ok(!eventos(registro).includes('plano_gerado'));
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

// ---------- Opções de toque ----------

test('toque: as opções preenchem as respostas, o modelo pede o limite e nada vai para as métricas', { timeout: 30000 }, async () => {
  const { contexto, pagina, registro } = await abrir({ dispositivo: 'iPhone 13' });
  await pagina.goto(`${servidor.url}/${LINK_DIRECT.search}`);

  const opcao = (texto) => pagina.locator('.passo.ativo .sugestao', { hasText: texto });
  const tocarETrocar = async () => {
    await pagina.tap('#botao-proxima');
  };

  await opcao('Responder dúvidas da equipe').tap();
  assert.equal(await pagina.inputValue('#q-agenda'), 'Responder dúvidas da equipe');
  assert.equal(await opcao('Responder dúvidas da equipe').getAttribute('aria-pressed'), 'true');
  // Escrever outra coisa desmarca a opção
  await pagina.fill('#q-agenda', 'Responder dúvidas da equipe no WhatsApp');
  assert.equal(await pagina.locator('.passo.ativo .sugestao[aria-pressed="true"]').count(), 0);
  await opcao('Responder dúvidas da equipe').tap();
  await tocarETrocar();

  await pagina.fill('#q-decisao', 'dar desconto para cliente antigo');
  await tocarETrocar();

  await opcao('Meu braço direito').tap();
  await tocarETrocar();

  await opcao('Até ___').tap();
  const selecao = await pagina.evaluate(() => {
    const c = document.getElementById('q-regra');
    return [document.activeElement.id, c.value.slice(c.selectionStart, c.selectionEnd)];
  });
  assert.deepEqual(selecao, ['q-regra', '___'], 'o cursor deveria cair no ___');
  await pagina.keyboard.type('10% de desconto');
  assert.equal(await pagina.inputValue('#q-regra'), 'Até 10% de desconto, pode decidir sem me chamar; acima disso, me chama');
  await tocarETrocar();

  await opcao('Dois dias sem me chamarem').tap();
  await pagina.tap('#botao-gerar');
  await pagina.waitForSelector('#resultado:not([hidden])');

  const resumo = await pagina.$$eval('#resultado-resumo dd', (els) => els.map((e) => e.textContent));
  assert.deepEqual(resumo, [
    'Responder dúvidas da equipe',
    'dar desconto para cliente antigo',
    'Meu braço direito',
    'Até 10% de desconto, pode decidir sem me chamar; acima disso, me chama',
    'Dois dias sem me chamarem para essa decisão'
  ]);
  assert.ok((await pagina.textContent('#resultado')).includes('Transforme em regra: “Até 10% de desconto, pode decidir sem me chamar; acima disso, me chama”.'));

  const tudo = JSON.stringify(registro.metricas);
  for (const r of resumo) assert.ok(!tudo.includes(r), `resposta nas métricas: ${r}`);
  assert.ok(!tudo.includes('10%'));
  assert.deepEqual(eventos(registro), ['visita_campanha', ...FUNIL, 'plano_gerado']);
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
      const a = document.activeElement;
      return { tipo: s.outlineStyle, largura: s.outlineWidth, id: a.id || a.tagName + ' ' + a.textContent.trim().slice(0, 30) };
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
  assert.equal(await focado(pagina), 'titulo-agenda');

  // Anda com Tab até o alvo, conferindo o foco visível em cada parada.
  async function tabAte(alvo) {
    for (let i = 0; i < 12; i++) {
      await pagina.keyboard.press('Tab');
      await confirmaFocoVisivel();
      if ((await focado(pagina)) === alvo) return;
    }
    assert.fail(`o Tab não chegou em ${alvo}`);
  }

  for (const p of Plano.PERGUNTAS) {
    assert.equal(await focado(pagina), `titulo-${p.id}`, 'a pergunta nova deveria receber o foco');
    if (p.id === 'pessoa') {
      // Uma opção escolhida só pelo teclado
      await pagina.keyboard.press('Tab');
      assert.equal(await focado(pagina), 'Quem gerencia a equipe');
      await confirmaFocoVisivel();
      await pagina.keyboard.press('Space');
      assert.equal(await pagina.inputValue('#q-pessoa'), 'Quem gerencia a equipe');
      await tabAte('botao-proxima');
      await pagina.keyboard.press('Enter');
      continue;
    }
    await tabAte(`q-${p.id}`);
    await pagina.keyboard.type(RESPOSTAS[p.id]);
    await pagina.keyboard.press('Enter');
  }
  await pagina.waitForSelector('#resultado:not([hidden])');
  assert.equal(await focado(pagina), 'resultado-titulo');

  await pagina.keyboard.press('Tab');
  assert.equal(await focado(pagina), 'botao-whatsapp');
  await confirmaFocoVisivel();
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
  assert.deepEqual(gtag, ['visita_campanha', ...FUNIL, 'plano_gerado', 'clique_oferta']);
  const fbq = registro.metricas.filter((m) => m.ferramenta === 'fbq').map((m) => m.args[1]);
  assert.deepEqual(fbq, [
    'VisitaCampanha', 'DiagnosticoIniciado', 'DiagnosticoPergunta2', 'DiagnosticoPergunta3', 'DiagnosticoPergunta4',
    'DiagnosticoPergunta5', 'PlanoGerado', 'CliqueOferta'
  ]);
  // Todo evento leva só a origem da visita e o nome da página
  const permitidos = new Set(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'pagina']);
  for (const m of registro.metricas.filter((x) => x.ferramenta === 'gtag')) {
    for (const k of Object.keys(m.args[2])) assert.ok(permitidos.has(k), `parâmetro inesperado em ${m.args[1]}: ${k}`);
  }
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
  // Espera as entradas em cena e as transições de cor terminarem: no meio delas, a cor
  // e o tamanho lidos ainda não são os finais (com a máquina ocupada, isso dava falha à toa).
  // A roda gira sem parar e fica de fora.
  await pagina.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getComputedTiming().iterations === Infinity)
  );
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
    const pequenos = [...document.querySelectorAll('a.botao, button, input[type=text], input[type=email], textarea.campo')]
      .filter((e) => e.getClientRects().length)
      .map((e) => [e.id || e.textContent.trim(), e.getBoundingClientRect().height])
      .filter(([, h]) => h < 44);
    return { falhas, conferidos, pequenos };
  });
}

test('contraste (WCAG AA) e alvos de toque nas duas páginas', { timeout: 60000 }, async () => {
  const { contexto, pagina, registro } = await abrir({ dispositivo: 'iPhone 13' });
  await pagina.goto(`${servidor.url}/`);
  await pagina.tap('#botao-proxima'); // mostra a mensagem de erro
  let r = await auditarContraste(pagina);
  assert.deepEqual(r.falhas, []);
  await pagina.tap('.passo.ativo .sugestao >> nth=1'); // opção marcada
  r = await auditarContraste(pagina);
  assert.deepEqual(r.falhas, []);
  assert.deepEqual(r.pequenos, []);
  await preencher(pagina);
  r = await auditarContraste(pagina); // última pergunta, com Voltar e o botão do plano
  assert.deepEqual(r.falhas, []);
  assert.deepEqual(r.pequenos, []);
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
  assert.ok(await pagina.isVisible('text=Eu não recebo as suas respostas, e elas não vão para ferramentas de métricas.'));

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
      // O botão para o protótipo do Roda Comigo sai deste módulo: quem confere é o teste do site montado.
      if (u.origin === servidor.url && u.pathname.startsWith('/roda-comigo/')) continue;
      if (u.origin === servidor.url) {
        const resp = await contexto.request.get(u.origin + u.pathname);
        assert.equal(resp.status(), 200, `link quebrado: ${href}`);
        if (u.hash && u.pathname === new URL(pagina.url()).pathname) {
          assert.ok(await pagina.$(u.hash), `âncora sem destino: ${href}`);
        }
      } else if (u.origin === 'https://wa.me') {
        assert.ok(u.pathname === '/' && u.searchParams.get('text').startsWith('MEU PLANO DE 7 DIAS'), `WhatsApp sem o plano: ${href}`);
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

// ---------- Sem JavaScript ----------

test('sem JavaScript: as cinco perguntas aparecem e nada é enviado', { timeout: 30000 }, async () => {
  const contexto = await navegador.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const requisicoes = [];
  contexto.on('request', (req) => requisicoes.push(req.url()));
  const pagina = await contexto.newPage();
  await pagina.goto(`${servidor.url}/`);
  assert.equal(await pagina.locator('.passo:visible').count(), 5);
  assert.ok(await pagina.isVisible('text=ative o JavaScript'));
  await pagina.fill('#q-agenda', RESPOSTAS.agenda);
  const antes = requisicoes.length;
  // force: sem JavaScript na página, a checagem de estabilidade do Playwright não termina.
  await pagina.click('#botao-gerar', { force: true });
  await pagina.waitForTimeout(300);
  assert.equal(requisicoes.length, antes, 'o formulário fez uma requisição sem JavaScript');
  assert.ok(!requisicoes.some((r) => r.includes(SENTINELA)), 'uma resposta saiu no endereço');
  await contexto.close();
});

// ---------- Movimento ----------

test('movimento: a frase acende inteira, os números terminam certos e a faixa não cria rolagem lateral', { timeout: 30000 }, async () => {
  const { contexto, pagina, registro } = await abrir({ dispositivo: 'iPhone 13' });
  await pagina.goto(`${servidor.url}/`);
  assert.equal(await pagina.locator('.linha-tempo').count(), 1);

  // A faixa corre com a rolagem: --f muda e a página não ganha rolagem lateral.
  await pagina.evaluate(() => window.scrollTo(0, document.querySelector('.faixa-frase').offsetTop - innerHeight * 0.8));
  await pagina.waitForTimeout(200);
  const f1 = await pagina.evaluate(() => document.querySelector('.faixa-frase').style.getPropertyValue('--f'));
  await pagina.evaluate(() => window.scrollBy(0, 300));
  await pagina.waitForTimeout(200);
  const f2 = await pagina.evaluate(() => document.querySelector('.faixa-frase').style.getPropertyValue('--f'));
  assert.ok(Number(f2) > Number(f1), `a faixa não andou: ${f1} → ${f2}`);
  const largura = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  assert.ok(largura[0] <= largura[1], `rolagem lateral: ${largura}`);

  // Números contam até o valor certo.
  await pagina.locator('#saida .numeros').scrollIntoViewIfNeeded();
  await pagina.waitForTimeout(1800);
  assert.deepEqual(await pagina.$$eval('#saida .numero-card strong', (els) => els.map((e) => e.textContent)), ['5', '7', '0']);

  // Frase: o texto lido não muda e, com a frase no meio da tela, todas as palavras acendem.
  const frase = pagina.locator('[data-palavras]');
  assert.equal(await frase.textContent(), 'A operação roda sem você. Você volta a liderar.');
  await pagina.evaluate(() => {
    const r = document.querySelector('[data-palavras]').getBoundingClientRect();
    window.scrollBy(0, r.top + r.height / 2 - innerHeight * 0.45);
  });
  // A rolagem da página é suave: espera todas acenderem e a transição de cada uma terminar.
  await pagina.waitForFunction(() => !document.querySelector('.palavra-luz:not(.acesa)'), null, { timeout: 5000 });
  await pagina.waitForTimeout(600);
  const opacidade = await pagina.$$eval('.palavra-luz', (els) => els.map((e) => getComputedStyle(e).opacity));
  assert.ok(opacidade.every((o) => o === '1'), `palavra apagada no meio da tela: ${opacidade}`);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('movimento: com "reduzir movimento" ligado, tudo aparece parado desde o início', { timeout: 30000 }, async () => {
  const contexto = await navegador.newContext({ ...aparelho('iPhone 13'), reducedMotion: 'reduce' });
  const pagina = await contexto.newPage();
  const erros = [];
  pagina.on('pageerror', (e) => erros.push(e.message));
  await pagina.goto(`${servidor.url}/`);
  await pagina.waitForTimeout(300);
  const estado = await pagina.evaluate(() => {
    const visiveis = [...document.querySelectorAll('[data-revelar]')].map((el) => getComputedStyle(el).opacity);
    const titulos = [...document.querySelectorAll('.cabeca h2')].map((el) => getComputedStyle(el).clipPath);
    const palavras = [...document.querySelectorAll('.palavra-luz')].map((el) => getComputedStyle(el).opacity);
    // Só animações CSS: a transição curta da barra de progresso do diagnóstico não conta.
    const animados = document.getAnimations().filter((a) => a instanceof CSSAnimation).length;
    return { visiveis, titulos, palavras, animados, linha: document.querySelectorAll('.linha-tempo').length };
  });
  assert.ok(estado.visiveis.every((o) => o === '1'), 'bloco escondido com movimento reduzido');
  assert.ok(estado.titulos.every((c) => c === 'none'), 'título recortado com movimento reduzido');
  assert.ok(estado.palavras.every((o) => o === '1'), 'palavra apagada com movimento reduzido');
  assert.equal(estado.animados, 0, 'animação rodando com movimento reduzido');
  assert.equal(estado.linha, 0);
  assert.deepEqual(erros, []);
  await contexto.close();
});
