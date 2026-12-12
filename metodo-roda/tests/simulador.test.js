// Testes da conta do simulador de ganho (lógica pura, sem tela).
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Sim = require('../assets/simulador.js');

test('2 horas por dia, 6 dias, R$ 60 a hora, metade para a equipe', () => {
  const r = Sim.calcular({ minutosDia: 120, diasSemana: 6, valorHora: 60, meta: 50 });
  assert.equal(Math.round(r.horasMesHoje), 52);
  assert.equal(Math.round(r.custoMesHoje), 3120);
  assert.equal(Math.round(r.horasMesLivres), 26);
  assert.equal(Math.round(r.diasAnoLivres), 39);
  assert.equal(Math.round(r.valorAnoLivre), 18720);
  assert.equal(r.meta, 50);
  assert.equal(r.temValor, true);
});

test('a conta usa 52 semanas por ano e dia de trabalho de 8 horas', () => {
  const r = Sim.calcular({ minutosDia: 60, diasSemana: 5, valorHora: 0, meta: 100 });
  assert.ok(Math.abs(r.horasAnoLivres - 5 * 52) < 1e-9);
  assert.ok(Math.abs(r.diasAnoLivres - (5 * 52) / 8) < 1e-9);
});

test('sem valor da hora, não mostra reais', () => {
  for (const valorHora of [0, '', null, undefined, 'abc', -10]) {
    const r = Sim.calcular({ minutosDia: 60, diasSemana: 6, valorHora, meta: 50 });
    assert.equal(r.temValor, false, String(valorHora));
    assert.equal(r.valorAnoLivre, 0);
  }
});

test('números fora do limite ficam dentro do limite', () => {
  const r = Sim.calcular({ minutosDia: 99999, diasSemana: 12, valorHora: '50,5', meta: 300 });
  assert.equal(r.meta, 100);
  assert.ok(Math.abs(r.horasMesHoje - 24 * 7 * (52 / 12)) < 1e-9);
  assert.ok(Math.abs(r.valorMesLivre - r.horasMesLivres * 50.5) < 1e-6);
  const vazio = Sim.calcular();
  assert.equal(vazio.horasMesHoje, 0);
  assert.equal(vazio.temValor, false);
});

test('formato em português: reais, horas e dias', () => {
  assert.equal(Sim.formatar(18720, 'moeda'), 'R$ 18.720');
  assert.equal(Sim.formatar(1248000.4, 'moeda'), 'R$ 1.248.000');
  assert.equal(Sim.formatar(1, 'horas'), '1 hora');
  assert.equal(Sim.formatar(26.4, 'horas'), '26 horas');
  assert.equal(Sim.formatar(1, 'dias'), '1 dia');
  assert.equal(Sim.formatar(39, 'dias'), '39 dias');
  assert.equal(Sim.rotuloControle('2.5', 'h'), '2,5 h');
  assert.equal(Sim.rotuloControle('40', 'min'), '40 min');
  assert.equal(Sim.rotuloControle('1', 'dias'), '1 dia');
});
