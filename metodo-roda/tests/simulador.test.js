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

test('crescimento: R$ 100 mil por mês a 13,8% ao ano', () => {
  const r = Sim.calcular({ faturamentoMes: 100000, crescimento: '13.8' });
  assert.equal(Math.round(r.faturamentoAnoHoje), 1200000);
  assert.equal(Math.round(r.faturamentoAnoNovo), 1365600);
  assert.equal(Math.round(r.faturamentoAMais), 165600);
  assert.equal(r.temFaturamento, true);
  assert.equal(Sim.formatar(r.crescimento, 'porcento'), '13,8%');
  assert.equal(Sim.formatar(12, 'porcento'), '12%');
  assert.equal(Sim.calcular({ faturamentoMes: 100000, crescimento: '13,8' }).faturamentoAMais.toFixed(2), '165600.00');
});

test('crescimento: sem faturamento ou sem percentual, a conta não aparece', () => {
  assert.equal(Sim.calcular({ faturamentoMes: 0, crescimento: 13.8 }).temFaturamento, false);
  assert.equal(Sim.calcular({ faturamentoMes: 100000, crescimento: '' }).temFaturamento, false);
  assert.equal(Sim.calcular({ faturamentoMes: 'abc', crescimento: 10 }).faturamentoAMais, 0);
});

test('lê números digitados do jeito brasileiro', () => {
  assert.equal(Sim.lerTexto('100.000', 'moeda'), 100000);
  assert.equal(Sim.lerTexto('R$ 1.250,50', 'moeda'), 1250.5);
  assert.equal(Sim.lerTexto('60', 'moeda'), 60);
  assert.equal(Sim.lerTexto('13,8', 'porcento'), 13.8);
  assert.equal(Sim.lerTexto('13.8%', 'porcento'), 13.8);
  assert.equal(Sim.lerTexto('', 'moeda'), 0);
  assert.equal(Sim.lerTexto('abc', 'porcento'), 0);
});

test('salão: as horas que voltam, atendendo cliente', () => {
  // 2 h por dia, 6 dias, metade passada para a equipe: 26 horas por mês.
  const r = Sim.calcular({ minutosDia: 120, diasSemana: 6, meta: 50, atendimentosHora: 6, conversao: '12', ticket: 80 });
  assert.equal(Math.round(r.clientesSalaoMes), 156);
  assert.ok(Math.abs(r.vendasSalaoMes - 18.72) < 1e-9);
  assert.equal(Math.round(r.vendaSalaoMes), 1498);
  assert.equal(Math.round(r.vendaSalaoAno), 17971);
  assert.equal(r.temSalao, true);
  assert.equal(Sim.calcular({ minutosDia: 120, diasSemana: 6, meta: 50, atendimentosHora: 6, conversao: '', ticket: 80 }).temSalao, false);
  assert.equal(Sim.calcular({ minutosDia: 120, diasSemana: 6, meta: 50, atendimentosHora: 6, conversao: 300, ticket: 80 }).vendasSalaoMes, 26 * 6);
});
