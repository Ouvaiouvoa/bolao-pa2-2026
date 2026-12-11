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

// ---------- Padrões trazidos dos sistemas da HAXIS (Zaxi e Cérebro Vértice) ----------

const DIA = 24 * 60 * 60 * 1000;
const antes = (dias) => new Date(AGORA.getTime() - dias * DIA).toISOString();

// Monta uma memória com notas já existentes, sem passar pela conversa.
function memoriaCom({ notas = [], turnos = [], fechamentos = [], novatos = [], equipe = [], visitas = 1 } = {}) {
  const m = RC.memoriaVazia();
  m.visitas = visitas;
  m.notas = notas.map((n, i) => ({ id: 'n' + i, feita: false, feitaEm: null, quem: null, criada: AGORA.toISOString(), ...n }));
  m.turnos = turnos;
  m.fechamentos = fechamentos;
  m.novatos = novatos;
  m.equipe = equipe.map((p, i) => ({ id: 'p' + i, whats: null, criada: AGORA.toISOString(), ...p }));
  return m;
}

test('texto limpo: caracteres invisíveis e de controle viram espaço', () => {
  const inverte = String.fromCharCode(0x202e);
  const zeroLargura = String.fromCharCode(0x200b);
  const quebra = String.fromCharCode(0x2028);
  assert.equal(RC.limpar('repor' + zeroLargura + 'provador' + inverte + ' agora' + quebra + 'já'), 'repor provador agora já');
  // O emoji composto (com U+200D) continua inteiro.
  const familia = String.fromCodePoint(0x1f469, 0x200d, 0x1f467);
  assert.equal(RC.limpar('equipe ' + familia), 'equipe ' + familia);
});

test('WhatsApp: aceita celular com DDD e internacional, recusa o resto', () => {
  assert.deepEqual(RC.validarWhats('(91) 98888-7777'), { valor: '+5591988887777', mostrar: '(91) 98888-7777' });
  assert.equal(RC.validarWhats('+55 91 98888-7777').valor, '+5591988887777');
  assert.equal(RC.validarWhats('5591988887777').valor, '+5591988887777');
  assert.equal(RC.validarWhats('091 98888-7777').valor, '+5591988887777');
  assert.equal(RC.validarWhats('(11) 3333-4444').mostrar, '(11) 3333-4444');
  assert.equal(RC.validarWhats('+1 415 555 0100').valor, '+14155550100');
  for (const ruim of ['', 'Ana', '(20) 98888-7777', '(91) 8888-7777', '(91) 88888-7777', '(91) 99999-9999', '12345']) {
    assert.equal(RC.validarWhats(ruim), null, ruim);
  }
});

test('passar pra alguém: a pessoa entra na equipe e o WhatsApp salvo vai no link', () => {
  let r = conversar(null, ['repor o provador', { op: 'quando:equipe' }, 'Ana']);
  assert.deepEqual(r.m.equipe.map((p) => [p.nome, p.whats]), [['Ana', null]]);
  const ana = r.m.equipe[0];
  assert.ok(opcoes(r.todas).includes('whatsde:' + ana.id), 'oferece salvar o WhatsApp');
  assert.match(r.todas.find((x) => x.link).link.url, /^https:\/\/wa\.me\/\?text=/);

  r = conversar(r.m, [{ op: 'whatsde:' + ana.id }, '91 9888-7777'], r.s);
  assert.match(textos(r.todas), /não parece um WhatsApp com DDD/);
  r = conversar(r.m, ['(91) 98888-7777'], r.s);
  assert.match(textos(r.todas), /Salvei o WhatsApp de Ana: \(91\) 98888-7777\./);
  assert.equal(r.m.equipe[0].whats, '+5591988887777');

  r = conversar(r.m, ['trocar etiqueta', { op: 'quando:equipe' }]);
  assert.deepEqual(opcoes(r.todas), ['quem:' + ana.id]);
  r = conversar(r.m, [{ op: 'quem:' + ana.id }], r.s);
  const url = new URL(r.todas.find((x) => x.link).link.url);
  assert.equal(url.pathname, '/5591988887777');
  assert.equal(url.searchParams.get('text'), 'Oi, Ana! Fica com você: trocar etiqueta. Me avisa quando resolver?');
  assert.equal(r.m.equipe.length, 1, 'mesmo nome não duplica');
});

test('quem está com menos coisa aparece primeiro, com a dica', () => {
  const m = memoriaCom({
    equipe: [{ nome: 'Ana' }, { nome: 'Bia' }, { nome: 'Caio' }],
    notas: [
      { texto: 'a1', tipo: 'equipe', quem: 'Ana' },
      { texto: 'a2', tipo: 'equipe', quem: 'ana' },
      { texto: 'c1', tipo: 'equipe', quem: 'Caio' }
    ]
  });
  const r = conversar(m, ['inventário', { op: 'quando:equipe' }]);
  assert.deepEqual(opcoes(r.todas), ['quem:p1', 'quem:p2', 'quem:p0']);
  assert.match(textos(r.todas), /Quem está com menos coisa agora: Bia, com nada aberto\./);
});

test('minha equipe: mostra a carga, salva número, pula e tira da lista', () => {
  const m = memoriaCom({
    equipe: [{ nome: 'Ana', whats: '+5591988887777' }, { nome: 'Bia' }],
    notas: [1, 2, 3, 4].map((i) => ({ texto: 'tarefa ' + i, tipo: 'equipe', quem: 'Ana', criada: antes(i === 1 ? 3 : 0) }))
  });
  let r = conversar(m, [{ op: 'equipe' }]);
  const cartao = r.todas.find((x) => x.cartao).cartao;
  assert.equal(cartao.titulo, 'Minha equipe');
  assert.deepEqual(cartao.linhas, [
    { rotulo: 'Bia', valor: 'Nada aberto' },
    { rotulo: 'Ana · WhatsApp salvo', valor: '4 abertas · 1 sem retorno · sobrecarregada' }
  ]);
  assert.deepEqual(opcoes(r.todas), ['pessoa:nova', 'pessoa:whats', 'pessoa:tirar', 'inicio']);

  r = conversar(r.m, [{ op: 'pessoa:nova' }, 'eu'], r.s);
  assert.match(textos(r.todas), /Você já está aqui/);
  r = conversar(r.m, ['Caio', { op: 'pular' }], r.s);
  assert.deepEqual(r.m.equipe.map((p) => p.nome), ['Ana', 'Bia', 'Caio']);

  r = conversar(r.m, [{ op: 'pessoa:tirar' }, { op: 'tirar:p1' }], r.s);
  assert.match(textos(r.todas), /Tirei Bia da lista\./);
  assert.deepEqual(r.m.equipe.map((p) => p.nome), ['Ana', 'Caio']);
});

test('equipe vazia convida a adicionar alguém', () => {
  const r = conversar(null, [{ op: 'equipe' }]);
  assert.match(textos(r.todas), /Sua equipe ainda está vazia/);
  assert.deepEqual(opcoes(r.todas), ['pessoa:nova', 'inicio']);
});

test('onde agir agora: atrasadas, sem retorno, sobrecarga, semana velha e turno sem abrir', () => {
  const m = memoriaCom({
    equipe: [{ nome: 'Bia' }],
    turnos: [{ criado: antes(1), prioridade: 'x', com: '', conferir: '14h' }],
    notas: [
      { texto: 'conferir a sangria', tipo: 'hoje', criada: antes(2) },
      { texto: 'pedido do fornecedor', tipo: 'equipe', quem: 'Ana', criada: antes(5) },
      { texto: 'etiquetas', tipo: 'equipe', quem: 'Ana', criada: antes(3) },
      { texto: 'b1', tipo: 'equipe', quem: 'Bia' },
      { texto: 'b2', tipo: 'equipe', quem: 'Bia' },
      { texto: 'b3', tipo: 'equipe', quem: 'Bia' },
      { texto: 'b4', tipo: 'equipe', quem: 'Bia' },
      { texto: 'vitrine nova', tipo: 'semana', criada: antes(8) },
      { texto: 'hoje mesmo', tipo: 'hoje' }
    ]
  });
  const a = RC.atencao(m, AGORA);
  assert.deepEqual(a.map((x) => x.nivel), ['alta', 'alta', 'media', 'media', 'media']);
  assert.equal(a[0].texto, '1 coisa de hoje vem de dias anteriores (a mais antiga, há 2 dias).');
  assert.equal(a[1].texto, 'Ana tem 2 tarefas sem retorno; a mais antiga, “pedido do fornecedor”, há 5 dias.');
  assert.deepEqual(a[1].acao, { id: 'cobrar:n1', rotulo: 'Cobrar Ana' });
  assert.equal(a[2].texto, 'Bia está com 4 coisas abertas. A próxima, passe pra quem está com menos.');
  assert.equal(a[3].texto, '1 coisa da semana está na lista há 7 dias ou mais.');
  assert.equal(a[4].texto, 'O turno de hoje ainda não foi aberto.');

  const r = RC.saudacao(m, AGORA);
  assert.match(r.saidas[0].texto, /^Oi de novo! Você tem 2 coisas pra hoje na lista\. Antes de tudo, isto aqui pede atenção:$/);
  assert.equal(r.saidas[0].cartao.titulo, 'Pede atenção');
  assert.deepEqual(r.saidas[0].cartao.alertas.map((x) => x.rotulo), ['Urgente', 'Urgente', 'Atenção', 'Atenção', 'Atenção']);
  assert.deepEqual(opcoes(r.saidas), ['marcar', 'cobrar:n1', 'equipe', 'inicio']);
});

test('sem nada atrasado, a volta é só o oi e o menu', () => {
  const m = memoriaCom({ notas: [{ texto: 'hoje mesmo', tipo: 'hoje' }] });
  const r = RC.saudacao(m, AGORA);
  assert.equal(r.saidas[0].texto, 'Oi de novo! Você tem 1 coisa pra hoje na lista.');
  assert.deepEqual(opcoes(r.saidas), RC.MENU.map((o) => o.id));
});

test('cobrar: uma mensagem com tudo o que está com a pessoa e marca o que voltou', () => {
  const m = memoriaCom({
    equipe: [{ nome: 'Ana', whats: '+5591988887777' }],
    notas: [
      { texto: 'pedido do fornecedor', tipo: 'equipe', quem: 'Ana', criada: antes(5) },
      { texto: 'etiquetas', tipo: 'equipe', quem: 'Ana', criada: antes(3) }
    ]
  });
  let r = conversar(m, [{ op: 'cobrar:n0' }]);
  const url = new URL(r.todas[0].link.url);
  assert.equal(url.pathname, '/5591988887777');
  assert.equal(url.searchParams.get('text'), 'Oi, Ana! Como ficaram estas: pedido do fornecedor; etiquetas? Se travou em alguma coisa, me fala que eu ajudo.');
  assert.deepEqual(opcoes(r.todas), ['feito:n0', 'feito:n1', 'inicio']);
  r = conversar(r.m, [{ op: 'feito:n0' }], r.s);
  assert.match(textos(r.todas), /Feito: pedido do fornecedor\. Mais alguma com Ana\?/);
  assert.deepEqual(opcoes(r.todas), ['feito:n1', 'inicio']);
  r = conversar(r.m, [{ op: 'feito:n1' }], r.s);
  assert.deepEqual(opcoes(r.todas), RC.MENU.map((o) => o.id));
  assert.equal(RC.pendentes(r.m).length, 0);
});

test('o que fica pra amanhã no fechamento não vira atraso no dia seguinte', () => {
  let r = conversar(null, [{ op: 'fechar' }, 'abrir mais cedo', { op: 'nada' }, { op: 'nada' }]);
  const nota = r.m.notas[0];
  assert.equal(nota.para, '2026-12-12');
  assert.equal(RC.paraHoje(r.m, AGORA).length, 0);
  r = conversar(r.m, [{ op: 'lista' }]);
  assert.deepEqual(r.todas[0].cartao.grupos.map((g) => g.titulo), ['Pra amanhã']);

  const amanha = new Date(AGORA.getTime() + DIA);
  assert.equal(RC.paraHoje(r.m, amanha).length, 1);
  assert.deepEqual(RC.atencao(r.m, amanha), []);
  const depois = new Date(AGORA.getTime() + 2 * DIA);
  assert.equal(RC.atencao(r.m, depois)[0].texto, '1 coisa de hoje vem de dias anteriores (a mais antiga, desde ontem).');
});

test('fechamento: o resumo sai pronto pra mandar no WhatsApp', () => {
  const m = memoriaCom({ notas: [{ texto: 'sangria', tipo: 'hoje' }] });
  const r = conversar(m, [{ op: 'fechar' }, { op: 'feito:n0' }, { op: 'nada' }, 'A Bia segurou a loja cheia']);
  const fechamento = r.todas.find((x) => x.cartao && x.cartao.titulo === 'Fechamento de hoje');
  assert.equal(fechamento.link.rotulo, 'Mandar o resumo no WhatsApp');
  const texto = new URL(fechamento.link.url).searchParams.get('text');
  assert.equal(texto, 'Fechamento do turno (11/12)\nResolvido: 1 item da lista\nFica pra amanhã: 0 itens\nFez diferença: A Bia segurou a loja cheia');
});

test('a lista diz há quanto tempo cada coisa espera', () => {
  const m = memoriaCom({
    notas: [
      { texto: 'sangria', tipo: 'hoje', criada: antes(1) },
      { texto: 'pedido', tipo: 'equipe', quem: 'Ana', criada: antes(3) },
      { texto: 'vitrine', tipo: 'semana' }
    ]
  });
  const r = conversar(m, [{ op: 'lista' }]);
  assert.deepEqual(r.todas[0].cartao.grupos, [
    { titulo: 'Pra hoje', itens: ['sangria · desde ontem'] },
    { titulo: 'Essa semana', itens: ['vitrine'] },
    { titulo: 'Com a equipe', itens: ['pedido · Ana · há 3 dias'] }
  ]);
  assert.ok(opcoes(r.todas).includes('cobrar:n1'), 'oferece cobrar quem está sem retorno');
});

test('minha semana compara com a anterior quando já há histórico', () => {
  const m = memoriaCom({
    notas: [
      { texto: 'a', tipo: 'hoje', feita: true, criada: antes(10), feitaEm: antes(10) },
      { texto: 'b', tipo: 'hoje', feita: true, criada: antes(9), feitaEm: antes(9) },
      { texto: 'c', tipo: 'hoje', feita: true, criada: antes(2), feitaEm: antes(2) },
      { texto: 'd', tipo: 'equipe', quem: 'Ana', criada: antes(1) }
    ],
    turnos: [{ criado: antes(8) }, { criado: antes(1) }]
  });
  const r = conversar(m, [{ op: 'semana' }], null);
  const linhas = r.todas[0].cartao.linhas;
  const por = Object.fromEntries(linhas.map((l) => [l.rotulo, l]));
  assert.deepEqual(por['Coisas resolvidas'].contexto, { texto: '1 a menos que na semana anterior', tom: 'ruim', seta: '↓' });
  assert.deepEqual(por['Passadas pra equipe'].contexto, { texto: '1 a mais que na semana anterior', tom: 'bom', seta: '↑' });
  assert.deepEqual(por['Turnos abertos'].contexto, { texto: 'igual à semana anterior', tom: 'neutro', seta: '=' });
  assert.equal(por['Gente nova'].contexto.tom, 'neutro');
  assert.deepEqual(por['Abertas agora'], { rotulo: 'Abertas agora', valor: '1' });

  const nova = conversar(memoriaCom({ notas: [{ texto: 'c', tipo: 'hoje', feita: true, feitaEm: antes(1) }] }), [{ op: 'semana' }]);
  assert.ok(nova.todas[0].cartao.linhas.every((l) => !l.contexto), 'sem semana anterior, sem comparação');
});

test('gente nova entra na equipe, e a dupla também', () => {
  const r = conversar(memoriaCom({ equipe: [{ nome: 'Bia' }] }), [{ op: 'novato' }, 'Duda']);
  assert.deepEqual(opcoes(r.todas), ['quem:p0']);
  const fim = conversar(r.m, [{ op: 'quem:p0' }, 'organizar o estoque'], r.s);
  assert.deepEqual(fim.m.equipe.map((p) => p.nome), ['Bia', 'Duda']);
  assert.match(textos(fim.todas), /dupla de Duda|Chegada de Duda|primeiro dia/);
});

test('memória antiga, sem equipe, continua abrindo; número inválido é descartado', () => {
  const m = RC.carregar({ versao: 1, visitas: 2, notas: [], turnos: [], fechamentos: [], novatos: [] });
  assert.deepEqual(m.equipe, []);
  const com = RC.carregar({
    versao: 1,
    equipe: [{ id: 'a', nome: 'Ana', whats: '91988887777' }, { id: 'b', nome: 'Bia', whats: 'xyz' }, { nome: 'sem id' }, null]
  });
  assert.deepEqual(com.equipe.map((p) => [p.nome, p.whats]), [['Ana', '+5591988887777'], ['Bia', null]]);
});

test('a IA recebe os nomes da equipe e quem recebe tarefa dela entra na equipe', () => {
  const m = memoriaCom({ equipe: [{ nome: 'Ana' }] });
  assert.match(RC.instrucoesIA(m, [], 'oi', AGORA), /Equipe do gerente \(primeiros nomes, JSON\): \["Ana"\]/);
  const lida = RC.lerRespostaIA({ resposta: 'ok', anotar: [{ texto: 'inventário', quando: 'equipe', quem: 'Bia' }] });
  assert.deepEqual(RC.aplicarIA(m, lida, AGORA).memoria.equipe.map((p) => p.nome), ['Ana', 'Bia']);
});
