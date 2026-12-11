// Testes da lógica pura: plano de 7 dias e regras da página de oferta.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Plano = require('../assets/plano.js');
const Oferta = require('../assets/oferta.js');
const configOficial = require('./config-oficial.js');

const RESPOSTAS = {
  agenda: 'aprovar orçamento e responder a equipe no WhatsApp',
  decisao: 'dar desconto para cliente antigo',
  pessoa: 'a gerente da loja',
  regra: 'até 10% ela aprova sozinha; acima disso, me chama',
  sinal: 'dois dias sem ninguém me chamar para aprovar desconto'
};

test('validar: aceita as cinco respostas e limpa espaços', () => {
  const v = Plano.validar({ ...RESPOSTAS, agenda: '  aprovar   orçamento\n no WhatsApp  ' });
  assert.equal(v.ok, true);
  assert.equal(v.respostas.agenda, 'aprovar orçamento no WhatsApp');
});

test('validar: aponta cada resposta vazia ou curta', () => {
  const v = Plano.validar({ agenda: '', decisao: 'ab', pessoa: '   ', regra: 'ok!', sinal: undefined });
  assert.equal(v.ok, false);
  assert.deepEqual(Object.keys(v.erros).sort(), ['agenda', 'decisao', 'pessoa', 'sinal']);
  assert.match(v.erros.agenda, /Responda esta pergunta/);
  assert.match(v.erros.decisao, /pelo menos 3 letras/);
});

test('validar: o modelo de regra só passa quando o ___ vira um limite', () => {
  const v = Plano.validar({ ...RESPOSTAS, regra: 'Até ___, pode decidir sem me chamar; acima disso, me chama' });
  assert.equal(v.ok, false);
  assert.deepEqual(Object.keys(v.erros), ['regra']);
  assert.match(v.erros.regra, /Troque o ___ pelo seu limite/);
  assert.equal(Plano.validar({ ...RESPOSTAS, regra: 'Até R$ 500, pode decidir sem me chamar; acima disso, me chama' }).ok, true);
});

test('validar: corta respostas acima do limite', () => {
  const v = Plano.validar({ ...RESPOSTAS, pessoa: 'x'.repeat(500) });
  assert.equal(v.respostas.pessoa.length, Plano.MAXIMO);
});

test('montar: os quatro movimentos do Método RODA, na ordem e nos dias', () => {
  const plano = Plano.montar(RESPOSTAS);
  assert.deepEqual(
    plano.etapas.map((e) => [e.dias, e.nome]),
    [['Dias 1 e 2', 'Reconhecer'], ['Dias 3 e 4', 'Organizar'], ['Dias 5 e 6', 'Delegar'], ['Dia 7', 'Acompanhar']]
  );
});

test('montar: o plano usa as respostas da pessoa', () => {
  const plano = Plano.montar(RESPOSTAS);
  const tudo = JSON.stringify(plano);
  Object.values(RESPOSTAS).forEach((r) => assert.ok(tudo.includes(r), `faltou a resposta: ${r}`));
  const por = (id) => plano.etapas.find((e) => e.id === id);
  assert.equal(por('reconhecer').base.valor, RESPOSTAS.agenda);
  assert.equal(por('organizar').base.valor, RESPOSTAS.decisao);
  assert.equal(por('delegar').base.valor, RESPOSTAS.pessoa);
  const acompanhar = por('acompanhar');
  assert.equal(acompanhar.base.valor, RESPOSTAS.sinal);
  assert.ok(acompanhar.itens.some((i) => i.startsWith('Manter')));
  assert.ok(acompanhar.itens.some((i) => i.startsWith('Ajustar')));
  assert.ok(acompanhar.itens.some((i) => i.startsWith('Trocar')));
});

test('texto: legível fora da landing, sem HTML e com as respostas', () => {
  const t = Plano.texto(Plano.montar(RESPOSTAS), 'https://andreaarrais.grupoverticee.com.br/metodo-roda/');
  assert.ok(t.startsWith('MEU PLANO DE 7 DIAS\n'));
  ['DIAS 1 E 2 · RECONHECER', 'DIAS 3 E 4 · ORGANIZAR', 'DIAS 5 E 6 · DELEGAR', 'DIA 7 · ACOMPANHAR'].forEach((c) =>
    assert.ok(t.includes(c), `faltou o cabeçalho ${c}`)
  );
  Object.values(RESPOSTAS).forEach((r) => assert.ok(t.includes(r)));
  assert.ok(!/[<>]/.test(t), 'o texto copiado não pode ter HTML');
  assert.ok(!t.includes('—'), 'sem travessão no texto');
  assert.ok(t.trimEnd().endsWith('Plano montado em https://andreaarrais.grupoverticee.com.br/metodo-roda/'));
});

test('texto: resposta com sinais de HTML sai como texto puro', () => {
  const v = Plano.validar({ ...RESPOSTAS, agenda: '<b>reunião</b> & aprovação' });
  const t = Plano.texto(Plano.montar(v.respostas), '');
  assert.ok(t.includes('Toma sua agenda: <b>reunião</b> & aprovação'));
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
