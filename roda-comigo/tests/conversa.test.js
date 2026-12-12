// Testes da lógica da conversa (sem navegador).
'use strict';

// O relógio dos testes é o de Belém/São Paulo (UTC-3, sem horário de verão): AGORA é sexta, 9h.
process.env.TZ = 'America/Sao_Paulo';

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
  assert.match(t, /o aviso só aparece com esta página aberta/);
  assert.match(t, /“reunião com o fornecedor amanhã às 15h”/);
  assert.deepEqual(opcoes(r.saidas), ['abrir', 'dia', 'ajuda']);
  assert.equal(r.memoria.visitas, 1);
});

test('volta: cumprimenta e conta o que está pra hoje', () => {
  let { m } = conversar(null, ['repor etiquetas', 'ligar pro técnico do ar']);
  m.visitas = 1;
  const r = RC.saudacao(m);
  assert.match(r.saidas[0].texto, /^Oi de novo! Você tem 2 coisas pra hoje na lista\.$/);
});

test('texto solto vira anotação de hoje na hora, com atalhos pra ajustar', () => {
  const r = RC.responder(RC.memoriaVazia(), RC.sessaoVazia(), { tipo: 'texto', texto: '  conferir   o caixa 2 ' }, AGORA, CTX);
  assert.equal(r.livre, true);
  assert.equal(r.saidas[0].texto, 'Anotei pra hoje: conferir o caixa 2.');
  assert.deepEqual(opcoes(r.saidas), ['quando:amanha', 'quando:semana', 'quando:hora', 'quando:equipe']);
  assert.deepEqual(r.memoria.notas.map((n) => [n.texto, n.tipo]), [['conferir o caixa 2', 'hoje']]);
});

test('anota e solta: anota na hora e o que vem depois ajusta o último item', () => {
  const { m, s } = conversar(null, [
    { op: 'anotar' },
    'trocar a lâmpada do provador',
    'escala do fim de semana', 'deixa pra essa semana',
    'pedido de sacolas', 'amanhã',
    'repor a vitrine'
  ]);
  assert.deepEqual(m.notas.map((n) => [n.texto, n.tipo, n.para || null]), [
    ['trocar a lâmpada do provador', 'hoje', null],
    ['escala do fim de semana', 'semana', null],
    ['pedido de sacolas', 'hoje', '2026-12-12'],
    ['repor a vitrine', 'hoje', null]
  ]);
  assert.equal(s.passo, 'ajustar');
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
  // A hora de conferir vira lembrete.
  assert.match(ultima.saidas[1].texto, /^Pronto\. Às 14h eu te lembro de conferir\./);
  assert.deepEqual(m2.agenda.map((a) => [a.texto, new Date(a.quando).getHours()]), [['Conferir: inventário dos calçados', 14]]);
});

test('abrir o turno sozinho e no fim do turno: sem link de WhatsApp', () => {
  const { ultima } = conversar(null, [{ op: 'abrir' }, 'vitrine nova', { op: 'comigo' }, { op: 'hora:fim' }]);
  assert.deepEqual(ultima.saidas[0].cartao.linhas.map((l) => l.valor), ['vitrine nova', 'Você', 'No fim do turno']);
  assert.equal(ultima.saidas[1].link, undefined);
});

test('fechar o turno: marca o que foi feito, guarda o de amanhã e o reconhecimento', () => {
  let { m } = conversar(null, ['A', 'B']);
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
  conversar(m, ['algo', { op: 'quando:semana' }, 'reunião amanhã às 10h']);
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
  const { m } = conversar(null, [longo]);
  assert.ok(m.notas[0].texto.length <= 280);
});

// ---------- IA ----------

test('instruções da IA: dizem quem é, as regras e levam a lista e a mensagem', () => {
  const { m } = conversar(null, ['repor etiquetas']);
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

  // Primeira vez no dia: o resumo do dia e, em seguida, o que pede atenção.
  const r = RC.saudacao(m, AGORA);
  assert.equal(r.saidas[0].texto, 'Bom dia! Seu dia:');
  assert.equal(r.saidas[0].cartao.titulo, 'Hoje, sex 11/12');
  assert.equal(r.saidas[1].texto, 'Isto aqui pede atenção:');
  assert.equal(r.saidas[1].cartao.titulo, 'Pede atenção');
  assert.deepEqual(r.saidas[1].cartao.alertas.map((x) => x.rotulo), ['Urgente', 'Urgente', 'Atenção', 'Atenção', 'Atenção']);
  assert.deepEqual(opcoes(r.saidas), ['marcar', 'cobrar:n1', 'equipe', 'inicio']);

  // Voltando no mesmo dia: o oi e os avisos, sem repetir o resumo.
  const volta = RC.saudacao(r.memoria, new Date(AGORA.getTime() + 60 * 60 * 1000));
  assert.match(volta.saidas[0].texto, /^Oi de novo! Você tem 2 coisas pra hoje na lista\. Isto aqui pede atenção:$/);
});

test('sem nada atrasado: no primeiro acesso do dia, o resumo; depois, só o oi, sem botões', () => {
  const m = memoriaCom({ notas: [{ texto: 'hoje mesmo', tipo: 'hoje' }] });
  const r = RC.saudacao(m, AGORA);
  assert.equal(r.saidas.length, 1);
  assert.deepEqual(r.saidas[0].cartao.grupos, [{ titulo: 'Pra hoje', itens: ['hoje mesmo'] }]);
  const volta = RC.saudacao(r.memoria, new Date(AGORA.getTime() + 2 * 60 * 60 * 1000));
  assert.deepEqual(volta.saidas, [{ texto: 'Oi de novo! Você tem 1 coisa pra hoje na lista.' }]);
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
  assert.equal(textos(r.todas), 'Feito: etiquetas. Boa!');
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

// ---------- Conversa livre: agenda, lembretes e pedidos escritos do jeito que se fala ----------

const H = 60 * 60 * 1000;
const hora = (d) => new Date(d).getHours() * 60 + new Date(d).getMinutes();
const dia = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };

test('datas e horas do jeito que se fala', () => {
  // AGORA: sexta, 11/12/2026, 9h.
  const casos = [
    ['reunião com o fornecedor amanhã às 15h', '2026-12-12', 15 * 60, 'reunião com o fornecedor'],
    ['amanhã às 10 reunião com fornecedor', '2026-12-12', 10 * 60, 'reunião com fornecedor'],
    ['ligar pro banco daqui 2 horas', '2026-12-11', 11 * 60, 'ligar pro banco'],
    ['daqui meia hora conferir a vitrine', '2026-12-11', 9 * 60 + 30, 'conferir a vitrine'],
    ['às 3 da tarde reunião', '2026-12-11', 15 * 60, 'reunião'],
    ['reunião às 3', '2026-12-11', 15 * 60, 'reunião'],
    ['reunião às 8', '2026-12-12', 8 * 60, 'reunião'],
    ['na segunda às 9h30 treinamento', '2026-12-14', 9 * 60 + 30, 'treinamento'],
    ['visita do supervisor 15/12 às 14:30', '2026-12-15', 14 * 60 + 30, 'visita do supervisor'],
    ['inventário 20 de dezembro de manhã', '2026-12-20', 9 * 60, 'inventário'],
    ['hoje à noite fechar o caixa', '2026-12-11', 19 * 60, 'fechar o caixa'],
    ['sexta às 18h confraternização', '2026-12-11', 18 * 60, 'confraternização'],
    ['almoço meio-dia com a Bia', '2026-12-11', 12 * 60, 'almoço com a Bia'],
    ['entrega amanhã cedo', '2026-12-12', 8 * 60, 'entrega'],
    ['no fim da tarde ligar pro cliente', '2026-12-11', 17 * 60, 'ligar pro cliente'],
    ['às 10 e meia ligar pro técnico', '2026-12-11', 10 * 60 + 30, 'ligar pro técnico'],
    ['ligar pro João na sexta', '2026-12-18', null, 'ligar pro João'],
    ['pagar o aluguel dia 10', '2027-01-10', null, 'pagar o aluguel'],
    ['semana que vem trocar a vitrine', '2026-12-14', null, 'trocar a vitrine'],
    ['em 3 dias cobrar o pedido', '2026-12-14', null, 'cobrar o pedido'],
    ['reunião de 2 horas amanhã', '2026-12-12', null, 'reunião de 2 horas']
  ];
  for (const [texto, d, min, resto] of casos) {
    const r = RC.lerData(texto, AGORA);
    assert.ok(r, texto);
    assert.equal(dia(r.dia), d, texto);
    assert.equal(r.quando ? hora(r.quando) : null, min, texto);
    assert.equal(r.resto, resto, texto);
  }
  // Não é data: "as 3 caixas", "a segunda via", "quinta vez", "chegou tarde".
  for (const texto of ['conferir as 3 caixas', 'pedir a segunda via do boleto', 'é a quinta vez que pedem isso', 'a Bia chegou tarde', 'conferir o caixa 2']) {
    assert.equal(RC.lerData(texto, AGORA), null, texto);
  }
});

test('com dia e hora, vira compromisso, com link pra agenda do celular e o aviso honesto uma vez só', () => {
  let r = conversar(null, ['reunião com o fornecedor amanhã às 15h']);
  assert.equal(r.todas[0].texto, 'Marquei: Reunião com o fornecedor, amanhã (sáb, 12/12) às 15h. Te aviso aqui na hora.');
  const link = new URL(r.todas[0].link.url);
  assert.equal(link.origin + link.pathname, 'https://calendar.google.com/calendar/render');
  assert.equal(link.searchParams.get('text'), 'Reunião com o fornecedor');
  assert.equal(link.searchParams.get('dates'), '20261212T150000/20261212T153000');
  assert.match(r.todas[1].texto, /só consigo avisar com esta página aberta/);
  assert.deepEqual(opcoes(r.todas).map((o) => o.split(':')[0]), ['mudar', 'desmarcar']);
  assert.equal(r.ultima.livre, undefined, 'entendido aqui, sem precisar da IA');

  r = conversar(r.m, ['me lembra de ligar pro banco daqui 2 horas']);
  assert.equal(r.todas.length, 1, 'o aviso não se repete');
  assert.equal(r.todas[0].texto, 'Marquei: Ligar pro banco, hoje às 11h. Te aviso aqui na hora.');
  assert.deepEqual(r.m.agenda.map((a) => a.texto), ['Reunião com o fornecedor', 'Ligar pro banco']);
});

test('só com o dia, vira nota daquele dia; "me lembra" sem dia pergunta quando', () => {
  let r = conversar(null, ['conferir o estoque amanhã']);
  assert.equal(r.todas[0].texto, 'Anotei pra amanhã (sáb, 12/12): conferir o estoque.');
  assert.equal(r.m.notas[0].para, '2026-12-12');

  r = conversar(null, ['me lembra de pagar o boleto']);
  assert.equal(r.todas[0].texto, 'Quando te lembro de pagar o boleto?');
  assert.deepEqual(opcoes(r.todas), ['lembrar:60', 'lembrar:amanha', 'lembrar:nao']);
  const escrito = conversar(r.m, ['às 16h'], r.s);
  assert.deepEqual(escrito.m.agenda.map((a) => [a.texto, hora(a.quando)]), [['Pagar o boleto', 16 * 60]]);
  const tocado = conversar(r.m, [{ op: 'lembrar:amanha' }], r.s);
  assert.equal(dia(tocado.m.agenda[0].quando), '2026-12-12');
  assert.equal(hora(tocado.m.agenda[0].quando), 9 * 60);
});

test('lembrete toca uma vez na hora; atrasado, pergunta se já foi; dá pra adiar', () => {
  let { m } = conversar(null, ['reunião às 10h', 'ligar pro técnico às 11h']);
  assert.deepEqual(RC.lembrar(m, new Date(AGORA.getTime() + 0.5 * H)).saidas, [], 'antes da hora, nada');

  const as10 = new Date(AGORA.getTime() + H + 2 * 60 * 1000);
  let r = RC.lembrar(m, as10);
  assert.equal(r.saidas.length, 1);
  assert.equal(r.saidas[0].texto, '⏰ Agora, 10h: Reunião.');
  assert.equal(r.saidas[0].lembrete, true);
  assert.deepEqual(r.saidas[0].opcoes.map((o) => o.rotulo), ['Feito', 'Daqui 15 min', 'Daqui 1 hora', 'Amanhã']);
  assert.deepEqual(RC.lembrar(r.memoria, as10).saidas, [], 'não toca duas vezes');

  // "adia 15 min" pelo atalho: toca de novo depois.
  const id = r.memoria.agenda[0].id;
  const adiado = RC.responder(r.memoria, r.sessao, { tipo: 'opcao', id: 'soneca:15:' + id }, as10, CTX);
  assert.equal(adiado.saidas[0].texto, 'Combinado: te lembro de novo hoje às 10h17.');
  const deNovo = RC.lembrar(adiado.memoria, new Date(as10.getTime() + 16 * 60 * 1000));
  assert.equal(deNovo.saidas.length, 1);

  // Duas horas depois, o das 11h vem como atrasado.
  r = RC.lembrar(deNovo.memoria, new Date(AGORA.getTime() + 4 * H));
  assert.match(r.saidas[0].texto, /^⏰ Passou da hora \(hoje às 11h\): Ligar pro técnico\. Já foi\?$/);

  // Vários de uma vez: um cartão só, com o que marcar.
  const varios = conversar(null, ['abrir o caixa às 10h', 'buscar o malote às 10h30', 'conferir o cofre às 11h']).m;
  const junto = RC.lembrar(varios, new Date(AGORA.getTime() + 3 * H));
  assert.equal(junto.saidas[0].cartao.titulo, 'Lembretes');
  assert.equal(junto.saidas[0].cartao.grupos[0].itens.length, 3);
});

test('"feito" e "fiz": acha o item pelas palavras, ou o lembrete que acabou de tocar', () => {
  let r = conversar(null, ['ligar pro João às 10h', 'repor etiquetas', 'conferir a sangria']);
  r = conversar(r.m, ['liguei pro joão']);
  assert.equal(r.todas[0].texto, 'Feito: Ligar pro João. Boa!');
  assert.equal(r.m.agenda[0].feito, true);

  r = conversar(r.m, ['repus as etiquetas']);
  assert.equal(r.todas[0].texto, 'Feito: repor etiquetas. Boa!');

  // O que não estava na lista fica registrado como feito (conta na semana).
  r = conversar(r.m, ['fiz a vitrine nova']);
  assert.match(r.todas[0].texto, /não estava na lista, mas ficou registrado como feito/);
  assert.equal(r.m.notas.filter((n) => n.feita).length, 2);

  // "feito" sozinho depois de um lembrete: vale pra ele.
  let { m } = conversar(null, ['reunião às 10h']);
  const toque = RC.lembrar(m, new Date(AGORA.getTime() + H));
  const fim = RC.responder(toque.memoria, toque.sessao, { tipo: 'texto', texto: 'pronto!' }, new Date(AGORA.getTime() + H), CTX);
  assert.equal(fim.saidas[0].texto, 'Feito: Reunião. Boa!');

  // "feito" sem saber de qual: pergunta com atalhos.
  const qual = conversar(memoriaCom({ notas: [{ texto: 'a1', tipo: 'hoje' }, { texto: 'b2', tipo: 'hoje' }] }), ['feito']);
  assert.equal(qual.todas[0].texto, 'Qual foi?');
  assert.deepEqual(opcoes(qual.todas), ['feito:n0', 'feito:n1', 'continuar']);
});

test('"a Ana já fez": marca o que estava com ela', () => {
  const m = memoriaCom({
    equipe: [{ nome: 'Ana' }],
    notas: [{ texto: 'pedido do fornecedor', tipo: 'equipe', quem: 'Ana' }, { texto: 'vitrine', tipo: 'hoje' }]
  });
  const r = conversar(m, ['a Ana já fez']);
  assert.equal(r.todas[0].texto, 'Feito: pedido do fornecedor. Boa!');
  assert.equal(r.m.notas[1].feita, false);
});

test('desmarcar e desfazer; adiar pelo nome ou o último', () => {
  let r = conversar(null, ['reunião com o fornecedor amanhã às 15h', 'pagar o boleto às 16h']);
  r = conversar(r.m, ['desmarca a reunião']);
  assert.equal(r.todas[0].texto, 'Desmarquei: Reunião com o fornecedor.');
  assert.deepEqual(r.m.agenda.map((a) => a.texto), ['Pagar o boleto']);
  r = conversar(r.m, [{ op: 'desfazer' }], r.s);
  assert.deepEqual(r.m.agenda.map((a) => a.texto).sort(), ['Pagar o boleto', 'Reunião com o fornecedor']);

  r = conversar(r.m, ['adia a reunião pra segunda às 10h']);
  assert.equal(r.todas[0].texto, 'Mudei: Reunião com o fornecedor, segunda (14/12) às 10h. Te aviso aqui na hora.');

  // Logo depois de marcar, "às 17h" ou "pra amanhã" valem pro item da conversa.
  r = conversar(r.m, ['ligar pro contador às 11h', 'às 17h']);
  assert.equal(r.todas[1].texto, 'Mudei: Ligar pro contador, hoje às 17h. Te aviso aqui na hora.');
  r = conversar(r.m, ['deixa pra amanhã'], r.s);
  assert.match(r.todas[0].texto, /^Mudei: Ligar pro contador, amanhã \(sáb, 12\/12\) às 17h\./);

  r = conversar(r.m, ['desmarca a festa']);
  assert.equal(r.todas[0].texto, 'Não achei isso na sua agenda nem na lista.');
});

test('passar pra equipe escrevendo: "pede pra Ana…", "pra Bia", "a Bia fica com…"', () => {
  let r = conversar(null, ['pede pra ana conferir o estoque']);
  assert.equal(r.todas[0].texto, 'Combinado: “conferir o estoque” fica com Ana.');
  assert.equal(new URL(r.todas[0].link.url).searchParams.get('text'), 'Oi, Ana! Fica com você: conferir o estoque. Me avisa quando resolver?');
  assert.deepEqual(r.m.equipe.map((p) => p.nome), ['Ana']);

  r = conversar(r.m, ['trocar a lâmpada do provador', 'pra Bia']);
  assert.equal(r.todas[1].texto, 'Combinado: “trocar a lâmpada do provador” fica com Bia.');

  r = conversar(r.m, ['a Bia fica com a vitrine']);
  assert.equal(r.todas[0].texto, 'Combinado: “a vitrine” fica com Bia.');

  r = conversar(r.m, ['manda o João ligar pro cliente']);
  assert.deepEqual(r.m.notas.at(-1), { ...r.m.notas.at(-1), texto: 'ligar pro cliente', tipo: 'equipe', quem: 'João' });

  // "caixa", "fornecedor" e afins não viram gente da equipe.
  r = conversar(r.m, ['passa pro caixa o troco']);
  assert.ok(!r.m.equipe.some((p) => /caixa/i.test(p.nome)));
});

test('perguntar o dia: "o que tenho hoje?", "e amanhã?", "minha agenda"', () => {
  const base = conversar(null, ['reunião às 15h', 'repor etiquetas', 'inventário amanhã às 8h', 'pede pra Ana conferir o estoque']).m;
  let r = conversar(base, ['o que tenho hoje?']);
  assert.deepEqual(r.todas[0].cartao, {
    titulo: 'Hoje, sex 11/12',
    grupos: [
      { titulo: 'Agenda', itens: ['15h · Reunião'] },
      { titulo: 'Pra hoje', itens: ['repor etiquetas'] },
      { titulo: 'Com a equipe', itens: ['conferir o estoque · Ana'] }
    ]
  });
  assert.deepEqual(opcoes(r.todas), ['marcar']);
  // Sem dia ("minha agenda", "o que tenho?"): hoje e os próximos 7 dias.
  r = conversar(base, ['minha agenda']);
  assert.deepEqual(r.todas[0].cartao.grupos.at(-1), { titulo: 'Próximos dias', itens: ['Amanhã, sáb 12/12, 8h · Inventário'] });
  r = conversar(base, ['o que tenho amanhã?']);
  assert.deepEqual(r.todas[0].cartao, { titulo: 'Amanhã, sáb 12/12', grupos: [{ titulo: 'Agenda', itens: ['8h · Inventário'] }] });
  r = conversar(base, ['bom dia']);
  assert.equal(r.todas[0].texto, 'Bom dia!');
  assert.equal(r.todas[1].cartao.titulo, 'Hoje, sex 11/12');
  r = conversar(null, ['o que tenho?']);
  assert.match(r.todas[0].texto, /^Nada marcado pra hoje ainda\./);
});

test('conversa que não é tarefa: agradecimento não vira nota; pergunta, sem IA, diz que não responde', () => {
  let r = conversar(null, ['valeu!', 'ok', 'beleza']);
  assert.equal(r.m.notas.length, 0);
  assert.equal(r.todas[0].texto, 'Por nada! Tô aqui.');

  r = conversar(null, ['como faço pra motivar a equipe?']);
  assert.equal(r.ultima.livre, true, 'com IA, a IA responde');
  assert.match(r.todas[0].texto, /sem a IA ligada, eu ainda não respondo perguntas abertas/);
  assert.equal(r.m.notas.length, 0);
  r = conversar(r.m, [{ op: 'pergunta:anotar' }], r.s);
  assert.deepEqual(r.m.notas.map((n) => [n.texto, n.tipo]), [['como faço pra motivar a equipe', 'semana']]);
});

test('pedidos claros valem no meio de outro assunto; "ajuda" mostra exemplos', () => {
  let r = conversar(null, [{ op: 'novato' }, 'fechar o turno']);
  assert.equal(r.s.fluxo, 'fechar');
  r = conversar(null, ['ajuda']);
  assert.equal(r.todas[0].cartao.titulo, 'Exemplos');
  assert.deepEqual(opcoes(r.todas), RC.MENU.map((o) => o.id));
});

test('fechar o turno oferece também o que estava na agenda de hoje', () => {
  const { m } = conversar(null, ['reunião às 10h', 'repor etiquetas']);
  const r = conversar(m, [{ op: 'fechar' }]);
  assert.deepEqual(r.todas[0].opcoes.map((o) => o.rotulo), ['repor etiquetas', 'Reunião', 'Pronto']);
  const fim = conversar(r.m, [{ op: r.todas[0].opcoes[1].id }], r.s);
  assert.equal(fim.m.agenda[0].feito, true);
});

test('a IA pode marcar dia e hora, e só entra data de verdade', () => {
  const lida = RC.lerRespostaIA({
    resposta: 'Marcado.',
    anotar: [
      { texto: 'reunião com o fornecedor', quando: 'hoje', data: '2026-12-12', hora: '15:00' },
      { texto: 'conferir estoque', quando: 'hoje', data: '2026-12-14' },
      { texto: 'data ruim', quando: 'hoje', data: '2026-02-31', hora: '25:00' }
    ]
  });
  assert.deepEqual(lida.anotar.map((a) => [a.data || null, a.hora || null]), [['2026-12-12', '15:00'], ['2026-12-14', null], [null, null]]);
  const r = RC.aplicarIA(RC.memoriaVazia(), lida, AGORA);
  assert.deepEqual(r.memoria.agenda.map((a) => [a.texto, dia(a.quando), hora(a.quando)]), [['Reunião com o fornecedor', '2026-12-12', 15 * 60]]);
  assert.deepEqual(r.memoria.notas.map((n) => [n.texto, n.para || null]), [['conferir estoque', '2026-12-14'], ['data ruim', null]]);
  assert.match(r.saidas[1].texto, /Reunião com o fornecedor \(amanhã \(sáb, 12\/12\) às 15h\)/);
  assert.match(RC.instrucoesIA(r.memoria, [], 'oi', AGORA), /Agora é sexta, 2026-12-11, 09:00/);
});

test('carregar a agenda: descarta o que não tem formato e mantém o resto', () => {
  const m = RC.carregar({
    versao: 1,
    agenda: [
      { id: 'a1', texto: 'Reunião', quando: '2026-12-12T18:00:00.000Z', avisado: false, feito: false },
      { id: 'a2', texto: 'sem data', quando: 'ontem' },
      { texto: 'sem id', quando: '2026-12-12T18:00:00.000Z' }
    ],
    ultimaVisita: 'lixo',
    dicas: { agenda: true, outra: 1 }
  });
  assert.deepEqual(m.agenda.map((a) => a.id), ['a1']);
  assert.equal(m.ultimaVisita, null);
  assert.deepEqual(m.dicas, { agenda: true });
});

// ---------- Planilha (a leitura do HAXIS Grid, virando tarefa) ----------

const LOJAS = [
  ['Painel de dezembro'],
  ['Loja', 'Gerente', 'Conversão %', 'Venda (R$)', 'Ruptura %'],
  ['Loja 101', 'Ana', 0.142, 182000.5, 0.021],
  ['Loja 102', 'Bruno', 0.118, 151230, 0.035],
  ['Loja 103', 'Carla', 0.097, 120400, 0.05],
  ['Loja 104', 'Davi', 0.131, 170900, 0.028],
  ['Loja 105', 'Elisa', 0.109, 133700, 0.041],
  ['Total', '', 0.119, 758230.5, 0.035]
];

function lerPlanilha(memoria, linhas, nome, agora) {
  return RC.responder(memoria || RC.memoriaVazia(), RC.sessaoVazia(), { tipo: 'planilha', nome: nome || 'lojas.xlsx', linhas }, agora || AGORA, CTX);
}

test('lerNumero entende número do jeito brasileiro', () => {
  assert.deepEqual(RC.lerNumero('R$ 1.234,56'), { n: 1234.56, pct: false });
  assert.deepEqual(RC.lerNumero('12,5%'), { n: 12.5, pct: true });
  assert.deepEqual(RC.lerNumero('1.200'), { n: 1200, pct: false });
  assert.deepEqual(RC.lerNumero('0.125'), { n: 0.125, pct: false });
  assert.deepEqual(RC.lerNumero('0,125'), { n: 0.125, pct: false });
  assert.deepEqual(RC.lerNumero('1,234.5'), { n: 1234.5, pct: false });
  assert.deepEqual(RC.lerNumero('(3,5)'), { n: -3.5, pct: false });
  assert.deepEqual(RC.lerNumero(-2), { n: -2, pct: false });
  assert.equal(RC.lerNumero('Loja 12'), null);
  assert.equal(RC.lerNumero(''), null);
  assert.equal(RC.lerNumero('1.2.3,4.5'), null);
});

test('planilha: pede o arquivo pelo menu ou por texto', () => {
  for (const entrada of [{ op: 'planilha' }, 'ler planilha', 'manda a planilha', 'planilha']) {
    const { todas, s } = conversar(null, [entrada]);
    assert.match(todas[0].texto, /\.xlsx ou \.csv\. Eu leio aqui no aparelho/);
    assert.deepEqual(todas[0].opcoes[0], { id: 'arquivo', rotulo: 'Escolher a planilha', arquivo: true });
    assert.equal(s.fluxo, 'planilha');
  }
});

test('planilha: monta o painel e diz quem é referência, quem puxa pra baixo e o ganho mais rápido', () => {
  const r = lerPlanilha(null, LOJAS);
  assert.equal(r.saidas[0].texto, 'Li “lojas.xlsx” aqui no aparelho, ela não sai dele. Este é o painel de Conversão % por Loja:');
  const painel = r.saidas[0].cartao;
  assert.equal(painel.titulo, 'Conversão % por Loja');
  assert.deepEqual(painel.linhas.map((l) => l.rotulo + ': ' + l.valor), [
    'Média: 11,9%',
    'Melhores que a média: 2 de 5',
    'Do 1º ao último: 4,5 pp, diferença moderada'
  ]);
  // A linha "Total" não entra; a ordem é do melhor para o pior.
  assert.deepEqual(painel.barras.map((b) => b.rotulo + ' ' + b.valor + ' ' + b.tom), [
    'Loja 101 14,2% bom', 'Loja 104 13,1% bom', 'Loja 102 11,8% ruim', 'Loja 105 10,9% ruim', 'Loja 103 9,7% ruim'
  ]);
  assert.equal(painel.barras[0].fracao, 1);
  assert.equal(painel.barras[0].leitor, 'melhor que a média');
  assert.deepEqual(r.saidas[1].cartao.grupos[0].itens, [
    'Loja 101 é a referência: 14,2%, 2,3 pp acima da média.',
    'Loja 103 puxa o resultado para baixo: 9,7%, 2,2 pp abaixo da média.',
    'Loja 102 está a 0,1 pp da média: é o ganho mais rápido.',
    'Se quem está pior que a média chegar nela, a média geral vai para 12,6%.'
  ]);
  assert.deepEqual(opcoes(r.saidas), ['pl:trava', 'pl:foco', 'pl:pratica', 'pl:whats', 'pl:col:3', 'pl:col:4', 'pl:inverter']);
  // Da planilha, a memória guarda só o resumo.
  assert.equal(r.memoria.leituras.length, 1);
  assert.deepEqual(Object.keys(r.memoria.leituras[0]).sort(), ['dim', 'id', 'inv', 'itens', 'kpi', 'media', 'moeda', 'pct', 'quando']);
});

test('planilha: cada ação vira tarefa, e a tarefa pode ir pra alguém da equipe', () => {
  const r = lerPlanilha(null, LOJAS);
  const { todas, m } = conversar(r.memoria, [{ op: 'pl:foco' }, { op: 'pl:trava' }, { op: 'quando:equipe' }, 'Bruno'], r.sessao);
  assert.equal(todas[0].texto, 'Anotei pra essa semana: Acompanhar Loja 102 em Conversão %: está a 0,1 pp da média.');
  assert.deepEqual(todas[0].opcoes.map((o) => o.id), ['quando:equipe', 'pl:trava', 'pl:pratica', 'lista']);
  assert.equal(todas[1].texto, 'Anotei pra hoje: Entender o que trava Loja 103 em Conversão % (9,7%, 2,2 pp abaixo da média).');
  assert.deepEqual(todas[1].opcoes.map((o) => o.id), ['quando:equipe', 'pl:pratica', 'lista']);
  assert.match(textos(todas), /fica com Bruno/);
  const comBruno = m.notas.find((n) => n.quem === 'Bruno');
  assert.equal(comBruno.texto, 'Entender o que trava Loja 103 em Conversão % (9,7%, 2,2 pp abaixo da média)');
  assert.equal(m.notas.find((n) => n.tipo === 'semana').texto, 'Acompanhar Loja 102 em Conversão %: está a 0,1 pp da média');
});

test('planilha: outra coluna, dinheiro e concentração no topo', () => {
  const r = lerPlanilha(null, LOJAS);
  const { todas } = conversar(r.memoria, [{ op: 'pl:col:3' }], r.sessao);
  assert.equal(todas[0].texto, 'Este é o painel de Venda (R$) por Loja:');
  assert.equal(todas[0].cartao.linhas[0].valor, 'R$ 151.646');
  assert.deepEqual(todas[1].cartao.grupos[0].itens, [
    'Loja 101 é a referência: R$ 182.001, 20% acima da média.',
    'Loja 103 puxa o resultado para baixo: R$ 120.400, 21% abaixo da média.',
    'Loja 102 está a R$ 416 da média: é o ganho mais rápido.',
    'O primeiro faz 24% do total.'
  ]);
});

test('planilha: ruptura é "menor é melhor", e a próxima leitura mostra se mexeu', () => {
  const r = lerPlanilha(null, LOJAS);
  const { todas, m } = conversar(r.memoria, [{ op: 'pl:col:4' }], r.sessao);
  assert.deepEqual(todas[1].cartao.grupos[0].itens.slice(0, 2), [
    'Loja 101 é a referência: 2,1%, 1,4 pp abaixo da média.',
    'Loja 103 puxa o resultado para baixo: 5,0%, 1,5 pp acima da média.'
  ]);
  assert.equal(opcoes(todas).pop(), 'pl:inverter');
  assert.equal(todas[2].opcoes.pop().rotulo, 'Aqui maior é melhor');

  // Uma semana depois, a Loja 103 baixou a ruptura.
  const depois = LOJAS.map((l) => l.slice());
  depois[4][4] = 0.03;
  const semana = new Date('2026-12-18T09:00:00-03:00');
  const r2 = lerPlanilha(m, depois, 'lojas-semana2.xlsx', semana);
  const r3 = RC.responder(r2.memoria, r2.sessao, { tipo: 'opcao', id: 'pl:col:4' }, semana, CTX);
  assert.deepEqual(r3.saidas[0].cartao.linhas[0].contexto, { texto: '0,4 pp a menos que na leitura de 11/12', tom: 'bom', seta: '↓' });
  assert.equal(r3.saidas[1].cartao.grupos[0].itens.pop(), 'Desde a leitura de 11/12, 1 de 5 melhorou.');
  // A conversão não mudou: a média fica igual à leitura anterior.
  assert.deepEqual(r2.saidas[0].cartao.linhas[0].contexto, { texto: 'igual à leitura de 11/12', tom: 'neutro', seta: '=' });
});

test('planilha: resumo pronto pro WhatsApp', () => {
  const r = lerPlanilha(null, LOJAS);
  const { todas } = conversar(r.memoria, [{ op: 'pl:whats' }], r.sessao);
  const url = new URL(todas[0].link.url);
  assert.equal(url.origin + url.pathname, 'https://wa.me/');
  assert.equal(url.searchParams.get('text'), [
    'Leitura de Conversão % por Loja (11/12)',
    'Média: 11,9%',
    'Referência: Loja 101 (14,2%)',
    'Puxa para baixo: Loja 103 (9,7%)',
    'Ganho mais rápido: Loja 102, a 0,1 pp da média',
    'Esta semana: entender o que trava Loja 103 e levar a prática de Loja 101 para o resto.'
  ].join('\n'));
});

test('planilha: o que não dá pra ler vira um pedido claro', () => {
  const pede = (r) => { assert.equal(r.sessao.fluxo, 'planilha'); assert.ok(r.saidas[0].opcoes[0].arquivo); return r.saidas[0].texto; };
  const erro = (codigo) => pede(RC.responder(RC.memoriaVazia(), RC.sessaoVazia(), { tipo: 'planilha', erro: codigo }, AGORA, CTX));
  assert.match(erro('xls'), /salve como \.xlsx ou \.csv/);
  assert.match(erro('grande'), /passa de 8 MB/);
  assert.match(erro('vazia'), /veio vazia/);
  assert.match(erro('qualquer'), /Não consegui ler esse arquivo/);
  assert.match(pede(lerPlanilha(null, [['só um título'], [1, 2], [3, 4]])), /Não achei a linha de títulos/);
  assert.match(pede(lerPlanilha(null, [['Loja', 'Obs'], ['A', 'ok'], ['B', 'falta']])), /Não achei uma coluna de números/);
  assert.match(pede(lerPlanilha(null, [['Loja', 'Venda'], ['A', '10']])), /pelo menos dois nomes com número em “Venda”/);
  assert.equal(lerPlanilha(null, [['Loja', 'Venda'], ['A', '10']]).memoria.leituras.length, 0);
});

test('planilha: código da loja serve de nome quando não há coluna de texto', () => {
  const r = lerPlanilha(null, [['Nº Loja', 'Venda'], [101, 'R$ 1.000'], [102, 'R$ 1.500'], [103, 'R$ 800']]);
  assert.equal(r.saidas[0].cartao.titulo, 'Venda por Nº Loja');
  assert.deepEqual(r.saidas[0].cartao.barras.map((b) => b.rotulo + ' ' + b.valor), ['102 R$ 1.500', '101 R$ 1.000', '103 R$ 800']);
});

test('planilha: lista longa mostra o topo e a base do ranking', () => {
  const linhas = [['Vendedor', 'Vendas']];
  for (let i = 1; i <= 20; i++) linhas.push(['Pessoa ' + i, i * 10]);
  const barras = lerPlanilha(null, linhas).saidas[0].cartao.barras;
  assert.equal(barras.length, 13);
  assert.deepEqual(barras[6], { meio: true, rotulo: 'mais 8 no meio da lista' });
  assert.equal(barras[0].rotulo, 'Pessoa 20');
  assert.equal(barras[12].rotulo, 'Pessoa 1');
});

test('carregar descarta leituras de planilha fora do formato', () => {
  const m = RC.carregar({
    versao: 1,
    leituras: [
      { id: 'l1', kpi: 'Venda', dim: 'Loja', quando: '2026-12-10T12:00:00.000Z', media: 10, itens: [{ nome: 'A', valor: 5 }, { nome: 'B', valor: 'x' }] },
      { id: 'l2', kpi: 'Venda', dim: 'Loja', quando: 'ontem', media: 10, itens: [] },
      { id: 3, kpi: 'Venda', dim: 'Loja', quando: '2026-12-10T12:00:00.000Z', media: 10, itens: [] },
      'lixo'
    ]
  });
  assert.equal(m.leituras.length, 1);
  assert.deepEqual(m.leituras[0].itens, [{ nome: 'A', valor: 5 }]);
  assert.equal(m.leituras[0].pct, false);
});
