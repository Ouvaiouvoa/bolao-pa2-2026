// Testes da lógica da conversa (sem navegador).
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const RC = require('../assets/conversa.js');

const AGORA = new Date('2026-12-11T09:00:00-03:00');
const CTX = { urlPlano: '../metodo-roda/' };

// Manda uma sequência de entradas e devolve o estado final e todas as saídas.
function conversar(memoria, entradas, sessao) {
  let m = memoria || RC.memoriaVazia();
  let s = sessao || RC.sessaoVazia();
  const todas = [];
  let ultima;
  for (const e of entradas) {
    const entrada = typeof e === 'string' ? { tipo: 'texto', texto: e } : { tipo: 'opcao', id: e.op };
    ultima = RC.responder(m, s, entrada, AGORA, CTX);
    m = ultima.memoria;
    s = ultima.sessao;
    todas.push(...ultima.saidas);
  }
  return { m, s, todas, ultima };
}

const textos = (saidas) => saidas.map((x) => x.texto).join('\n');
const opcoes = (saidas) => saidas.filter((x) => x.opcoes).pop().opcoes.map((o) => o.id);

test('primeira visita: diz que é IA, que é protótipo e onde ficam os dados', () => {
  const r = RC.saudacao(RC.memoriaVazia());
  const t = textos(r.saidas);
  assert.match(t, /assistente de IA/);
  assert.match(t, /protótipo/);
  assert.match(t, /só neste aparelho/);
  assert.match(t, /não mando lembretes/);
  assert.deepEqual(opcoes(r.saidas), RC.MENU.map((o) => o.id));
  assert.equal(r.memoria.visitas, 1);
});

test('volta: cumprimenta e conta o que está pra hoje', () => {
  let { m } = conversar(null, ['repor etiquetas', { op: 'quando:hoje' }, 'ligar pro técnico do ar', { op: 'quando:hoje' }]);
  m.visitas = 1;
  const r = RC.saudacao(m);
  assert.match(r.saidas[0].texto, /^Oi de novo! Você tem 2 coisas pra hoje na lista\.$/);
});

test('texto solto vira anotação e pergunta quando', () => {
  const r = RC.responder(RC.memoriaVazia(), RC.sessaoVazia(), { tipo: 'texto', texto: '  conferir   o caixa 2 ' }, AGORA, CTX);
  assert.equal(r.livre, true);
  assert.match(r.saidas[0].texto, /“conferir o caixa 2”/);
  assert.deepEqual(opcoes(r.saidas), ['quando:hoje', 'quando:semana', 'quando:equipe']);
  assert.equal(r.memoria.notas.length, 0, 'só guarda depois de saber quando');
});

test('anota e solta: hoje, semana e quando a pessoa escreve em vez de tocar', () => {
  const { m, s } = conversar(null, [
    { op: 'anotar' },
    'trocar a lâmpada do provador', { op: 'quando:hoje' },
    'escala do fim de semana', 'deixa pra essa semana',
    'pedido de sacolas', 'sei lá'
  ]);
  assert.deepEqual(m.notas.map((n) => [n.texto, n.tipo]), [
    ['trocar a lâmpada do provador', 'hoje'],
    ['escala do fim de semana', 'semana']
  ]);
  assert.equal(s.passo, 'quando', '"sei lá" não decide: pergunta de novo');
});

test('passar pra alguém: guarda com o nome e prepara a mensagem do WhatsApp', () => {
  const { m, ultima } = conversar(null, ['cobrar o fornecedor', { op: 'quando:equipe' }, 'Carlos']);
  assert.deepEqual(m.notas.map((n) => [n.texto, n.tipo, n.quem]), [['cobrar o fornecedor', 'equipe', 'Carlos']]);
  const link = ultima.saidas[0].link;
  assert.equal(link.rotulo, 'Avisar Carlos no WhatsApp');
  const u = new URL(link.url);
  assert.equal(u.origin + u.pathname, 'https://wa.me/');
  assert.equal(u.searchParams.get('text'), 'Oi, Carlos! Fica com você: cobrar o fornecedor. Me avisa quando resolver?');
});

test('passar pra alguém e responder "eu": fica na lista de hoje', () => {
  const { m } = conversar(null, ['abrir o cofre', { op: 'quando:equipe' }, 'eu mesma']);
  assert.deepEqual(m.notas.map((n) => [n.tipo, n.quem]), [['hoje', null]]);
});

test('abrir o turno: oferece o que está pra hoje e monta o cartão', () => {
  let { m } = conversar(null, ['inventário dos calçados', { op: 'quando:hoje' }]);
  const id = m.notas[0].id;
  const r1 = RC.responder(m, RC.sessaoVazia(), { tipo: 'opcao', id: 'abrir' }, AGORA, CTX);
  assert.ok(r1.saidas[0].cartao, 'mostra a lista de hoje');
  assert.deepEqual(opcoes(r1.saidas), ['nota:' + id]);
  const { m: m2, ultima } = conversar(r1.memoria, [{ op: 'nota:' + id }, 'Bia', { op: 'hora:14h' }], r1.sessao);
  const cartao = ultima.saidas[0].cartao;
  assert.equal(cartao.titulo, 'Turno de hoje');
  assert.deepEqual(cartao.linhas.map((l) => l.valor), ['inventário dos calçados', 'Bia e você', '14h']);
  assert.equal(new URL(ultima.saidas[1].link.url).searchParams.get('text'),
    'Oi, Bia! Hoje o que não pode falhar é: inventário dos calçados. A gente confere às 14h.');
  assert.equal(m2.turnos.length, 1);
  assert.deepEqual(ultima.sessao, RC.sessaoVazia());
});

test('abrir o turno sozinho e no fim do turno: sem link de WhatsApp', () => {
  const { ultima } = conversar(null, [{ op: 'abrir' }, 'vitrine nova', { op: 'comigo' }, { op: 'hora:fim' }]);
  assert.deepEqual(ultima.saidas[0].cartao.linhas.map((l) => l.valor), ['vitrine nova', 'Você', 'No fim do turno']);
  assert.equal(ultima.saidas[1].link, undefined);
});

test('fechar o turno: marca o que foi feito, guarda o de amanhã e o reconhecimento', () => {
  let { m } = conversar(null, ['A', { op: 'quando:hoje' }, 'B', { op: 'quando:hoje' }]);
  const [a] = m.notas;
  const r = conversar(m, [
    { op: 'fechar' }, { op: 'feito:' + a.id }, { op: 'continuar' },
    'C', { op: 'nada' }, 'Joana segurou a fila do caixa'
  ]);
  assert.deepEqual(r.m.notas.map((n) => [n.texto, n.feita]), [['A', true], ['B', false], ['C', false]]);
  const cartao = r.ultima.saidas[0].cartao;
  assert.equal(cartao.titulo, 'Fechamento de hoje');
  assert.deepEqual(cartao.linhas.map((l) => l.rotulo + ': ' + l.valor), [
    'Resolvido: 1 item da lista',
    'Fica pra amanhã: 2 itens',
    'Fez diferença: Joana segurou a fila do caixa'
  ]);
  assert.equal(r.m.fechamentos.length, 1);
});

test('fechar o turno com a lista vazia vai direto para amanhã', () => {
  const r = RC.responder(RC.memoriaVazia(), RC.sessaoVazia(), { tipo: 'opcao', id: 'fechar' }, AGORA, CTX);
  assert.equal(r.sessao.passo, 'amanha');
  assert.match(textos(r.saidas), /O que precisa ficar pra amanhã\?/);
});

test('gente nova: dupla, primeira tarefa e conversa no fim da semana', () => {
  const { m, todas } = conversar(null, [{ op: 'novato' }, 'Lia', 'Rafa', 'repor a arara da entrada', { op: 'sim' }]);
  const cartao = todas.find((x) => x.cartao).cartao;
  assert.equal(cartao.titulo, 'Chegada de Lia');
  assert.deepEqual(cartao.linhas.map((l) => l.valor), ['Rafa', 'repor a arara da entrada']);
  assert.deepEqual(m.notas.map((n) => [n.texto, n.tipo]), [['Conversar com Lia sobre a primeira semana', 'semana']]);
  assert.equal(m.novatos.length, 1);
});

test('minha lista: agrupa e marca como feito', () => {
  let { m } = conversar(null, ['X', { op: 'quando:hoje' }, 'Y', { op: 'quando:semana' }, 'Z', { op: 'quando:equipe' }, 'Ana']);
  const r = RC.responder(m, RC.sessaoVazia(), { tipo: 'opcao', id: 'lista' }, AGORA, CTX);
  assert.deepEqual(r.saidas[0].cartao.grupos, [
    { titulo: 'Pra hoje', itens: ['X'] },
    { titulo: 'Essa semana', itens: ['Y'] },
    { titulo: 'Com a equipe', itens: ['Z · Ana'] }
  ]);
  const y = m.notas.find((n) => n.texto === 'Y');
  const fim = conversar(r.memoria, [{ op: 'marcar' }, { op: 'feito:' + y.id }], r.sessao);
  assert.equal(fim.m.notas.find((n) => n.texto === 'Y').feita, true);
});

test('lista vazia avisa e oferece anotar', () => {
  const r = RC.responder(RC.memoriaVazia(), RC.sessaoVazia(), { tipo: 'opcao', id: 'lista' }, AGORA, CTX);
  assert.match(r.saidas[0].texto, /lista está vazia/);
});

test('minha semana: conta os últimos 7 dias e leva ao plano do Método RODA', () => {
  const vazia = RC.responder(RC.memoriaVazia(), RC.sessaoVazia(), { tipo: 'opcao', id: 'semana' }, AGORA, CTX);
  assert.match(vazia.saidas[0].texto, /Ainda não tenho nada/);

  let { m } = conversar(null, [{ op: 'abrir' }, 'vitrine', { op: 'comigo' }, { op: 'hora:11h' }, 'Z', { op: 'quando:equipe' }, 'Ana']);
  m.turnos.push({ criado: '2026-11-01T10:00:00Z', prioridade: 'velho', com: '', conferir: '11h' });
  const r = RC.responder(m, RC.sessaoVazia(), { tipo: 'opcao', id: 'semana' }, AGORA, CTX);
  const linhas = Object.fromEntries(r.saidas[0].cartao.linhas.map((l) => [l.rotulo, l.valor]));
  assert.equal(linhas['Turnos abertos'], '1', 'o turno de novembro não conta');
  assert.equal(linhas['Passadas pra equipe'], '1');
  assert.deepEqual(r.saidas[1].link, { rotulo: 'Montar o plano de 7 dias', url: '../metodo-roda/' });
});

test('opção de uma mensagem antiga não quebra: volta ao início', () => {
  const r = RC.responder(RC.memoriaVazia(), RC.sessaoVazia(), { tipo: 'opcao', id: 'feito:nao-existe' }, AGORA, CTX);
  assert.match(r.saidas[0].texto, /já passou/);
  assert.deepEqual(opcoes(r.saidas), RC.MENU.map((o) => o.id));
});

test('responder não altera a memória recebida', () => {
  const m = RC.memoriaVazia();
  const antes = JSON.stringify(m);
  conversar(m, ['algo', { op: 'quando:hoje' }]);
  assert.equal(JSON.stringify(m), antes);
});

test('carregar descarta o que não tem o formato certo', () => {
  assert.deepEqual(RC.carregar(null), RC.memoriaVazia());
  assert.deepEqual(RC.carregar({ versao: 2, notas: [{}] }), RC.memoriaVazia());
  const m = RC.carregar({ versao: 1, visitas: '3', notas: [{ id: 'a', texto: 'ok', tipo: 'hoje' }, { id: 'b', texto: 'x', tipo: 'outro' }, 'lixo'] });
  assert.equal(m.visitas, 3);
  assert.deepEqual(m.notas.map((n) => n.id), ['a']);
});

test('textos longos são cortados', () => {
  const longo = 'a'.repeat(1000);
  const { m } = conversar(null, [longo, { op: 'quando:hoje' }]);
  assert.ok(m.notas[0].texto.length <= 280);
});

// ---------- IA ----------

test('instruções da IA: dizem quem é, as regras e levam a lista e a mensagem', () => {
  const { m } = conversar(null, ['repor etiquetas', { op: 'quando:hoje' }]);
  const t = RC.instrucoesIA(m, [{ de: 'voce', texto: 'oi' }, { de: 'rc', texto: 'Oi!' }], 'a Bia faltou, e agora?', AGORA);
  assert.match(t, /Você não é a Andréa/);
  assert.match(t, /Reconhecer .*Organizar .*Delegar .*Acompanhar/);
  assert.match(t, /Não invente/);
  assert.match(t, /"repor etiquetas"/);
  assert.match(t, /Gerente: oi\nRoda Comigo: Oi!/);
  assert.match(t, /"a Bia faltou, e agora\?"/);
});

test('resposta da IA: só entra o que está no formato', () => {
  assert.equal(RC.lerRespostaIA('não é json'), null);
  assert.equal(RC.lerRespostaIA('{"resposta": ""}'), null);
  assert.equal(RC.lerRespostaIA({ anotar: [] }), null);

  const lida = RC.lerRespostaIA('Claro! {"resposta":"Anotei tudo.","anotar":[' +
    '{"texto":"cobrar fornecedor","quando":"hoje"},' +
    '{"texto":"inventário","quando":"equipe","quem":"Bia"},' +
    '{"texto":"sem dono","quando":"equipe"},' +
    '{"texto":"x","quando":"amanhã"},' +
    '{"quando":"hoje"}' +
    ']} fim');
  assert.equal(lida.resposta, 'Anotei tudo.');
  assert.deepEqual(lida.anotar, [
    { texto: 'cobrar fornecedor', quando: 'hoje', quem: null },
    { texto: 'inventário', quando: 'equipe', quem: 'Bia' },
    { texto: 'sem dono', quando: 'hoje', quem: null }
  ]);

  const muitas = RC.lerRespostaIA({ resposta: 'ok', anotar: Array.from({ length: 9 }, (_, i) => ({ texto: 't' + i, quando: 'hoje' })) });
  assert.equal(muitas.anotar.length, 5);
});

test('aplicar a resposta da IA: responde e guarda na lista', () => {
  const lida = RC.lerRespostaIA({ resposta: 'Combinado.', anotar: [{ texto: 'inventário', quando: 'equipe', quem: 'Bia' }] });
  const r = RC.aplicarIA(RC.memoriaVazia(), lida, AGORA);
  assert.equal(r.saidas[0].texto, 'Combinado.');
  assert.equal(r.saidas[1].texto, 'Coloquei na lista: inventário (Bia).');
  assert.deepEqual(r.memoria.notas.map((n) => [n.texto, n.tipo, n.quem]), [['inventário', 'equipe', 'Bia']]);
});
