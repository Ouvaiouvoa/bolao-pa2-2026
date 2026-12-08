// Testes da lógica pura: plano de 7 dias e regras da página de oferta.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Plano = require('../assets/plano.js');
const Oferta = require('../assets/oferta.js');
const configOficial = require('./config-oficial.js');

const RESPOSTAS = {
  oferta: 'marmita fit pelo WhatsApp, no meu bairro',
  cliente: 'quem trabalha no centro, de segunda a sexta',
  hoje: 'pede delivery de restaurante',
  teste: '10 marmitas por encomenda na quinta',
  criterio: '7 marmitas pagas antes de quinta'
};

test('validar: aceita as cinco respostas e limpa espaços', () => {
  const v = Plano.validar({ ...RESPOSTAS, oferta: '  marmita   fit\n pelo WhatsApp  ' });
  assert.equal(v.ok, true);
  assert.equal(v.respostas.oferta, 'marmita fit pelo WhatsApp');
});

test('validar: aponta cada resposta vazia ou curta', () => {
  const v = Plano.validar({ oferta: '', cliente: 'ab', hoje: '   ', teste: 'ok!', criterio: undefined });
  assert.equal(v.ok, false);
  assert.deepEqual(Object.keys(v.erros).sort(), ['cliente', 'criterio', 'hoje', 'oferta']);
  assert.match(v.erros.oferta, /Responda esta pergunta/);
  assert.match(v.erros.cliente, /pelo menos 3 letras/);
});

test('validar: corta respostas acima do limite', () => {
  const v = Plano.validar({ ...RESPOSTAS, hoje: 'x'.repeat(500) });
  assert.equal(v.respostas.hoje.length, Plano.MAXIMO);
});

test('montar: quatro etapas na ordem e nos dias pedidos', () => {
  const plano = Plano.montar(RESPOSTAS);
  assert.deepEqual(
    plano.etapas.map((e) => [e.dias, e.nome]),
    [['Dias 1 e 2', 'Observar'], ['Dias 3 e 4', 'Conversar'], ['Dias 5 e 6', 'Testar'], ['Dia 7', 'Decidir']]
  );
});

test('montar: o plano usa as respostas da pessoa', () => {
  const plano = Plano.montar(RESPOSTAS);
  const tudo = JSON.stringify(plano);
  Object.values(RESPOSTAS).forEach((r) => assert.ok(tudo.includes(r), `faltou a resposta: ${r}`));
  const decidir = plano.etapas.find((e) => e.id === 'decidir');
  assert.equal(decidir.base.valor, RESPOSTAS.criterio);
  assert.ok(decidir.itens.some((i) => i.startsWith('Avançar')));
  assert.ok(decidir.itens.some((i) => i.startsWith('Ajustar')));
  assert.ok(decidir.itens.some((i) => i.startsWith('Ficar pra depois')));
});

test('texto: legível fora da landing, sem HTML e com as respostas', () => {
  const t = Plano.texto(Plano.montar(RESPOSTAS), 'https://rodasemvoce.haxiscore.com.br/');
  assert.ok(t.startsWith('MEU PLANO DE 7 DIAS\n'));
  ['DIAS 1 E 2 · OBSERVAR', 'DIAS 3 E 4 · CONVERSAR', 'DIAS 5 E 6 · TESTAR', 'DIA 7 · DECIDIR'].forEach((c) =>
    assert.ok(t.includes(c), `faltou o cabeçalho ${c}`)
  );
  Object.values(RESPOSTAS).forEach((r) => assert.ok(t.includes(r)));
  assert.ok(!/[<>]/.test(t), 'o texto copiado não pode ter HTML');
  assert.ok(!t.includes('—'), 'sem travessão no texto');
  assert.ok(t.trimEnd().endsWith('Plano montado em https://rodasemvoce.haxiscore.com.br/'));
});

test('texto: resposta com sinais de HTML sai como texto puro', () => {
  const v = Plano.validar({ ...RESPOSTAS, oferta: '<b>bolo</b> & café' });
  const t = Plano.texto(Plano.montar(v.respostas), '');
  assert.ok(t.includes('Ideia: <b>bolo</b> & café'));
});

// ---------- Regras da oferta ----------

const CFG_ATUAL = { oferta: { paraQuem: 'x', oQueRecebe: null, comoAcessa: null, preco: null, posCompra: null, checkoutUrl: null }, captura: { endpoint: null, testada: false } };

test('oferta: sem dados oficiais, a página fica fechada', () => {
  assert.equal(Oferta.modo(CFG_ATUAL), 'fechado');
  assert.deepEqual(Oferta.faltaParaVender(CFG_ATUAL), ['oQueRecebe', 'comoAcessa', 'preco', 'posCompra', 'checkoutUrl']);
});

test('oferta: o config.js atual não libera venda nem lista', () => {
  global.window = {};
  delete require.cache[require.resolve('../config.js')];
  require('../config.js');
  const cfg = global.window.RODA_CONFIG;
  delete global.window;
  assert.equal(Oferta.modo(cfg), 'fechado');
});

test('oferta: venda só com todos os campos oficiais e checkout https', () => {
  assert.equal(Oferta.modo(configOficial()), 'venda');
  for (const campo of ['oQueRecebe', 'comoAcessa', 'preco', 'posCompra', 'checkoutUrl']) {
    const cfg = configOficial();
    cfg.oferta[campo] = campo === 'oQueRecebe' ? [] : '';
    assert.notEqual(Oferta.modo(cfg), 'venda', `vendeu sem ${campo}`);
  }
  const http = configOficial();
  http.oferta.checkoutUrl = 'http://pagamento.exemplo.test/produto';
  assert.notEqual(Oferta.modo(http), 'venda', 'vendeu com checkout sem https');
});

test('oferta: lista de interesse só com captura conectada E testada', () => {
  const semTeste = { ...CFG_ATUAL, captura: { endpoint: 'https://captura.exemplo.test/lista', testada: false } };
  assert.equal(Oferta.modo(semTeste), 'fechado');
  const testada = { ...CFG_ATUAL, captura: { endpoint: 'https://captura.exemplo.test/lista', testada: true } };
  assert.equal(Oferta.modo(testada), 'interesse');
});
