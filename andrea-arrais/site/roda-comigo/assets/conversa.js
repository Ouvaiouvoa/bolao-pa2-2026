/*
 * Roda Comigo: a lógica da conversa, sem tela.
 * Recebe a memória (o que fica salvo no aparelho), a sessão (em que passo a conversa
 * está) e o que a pessoa mandou; devolve a memória e a sessão novas e as mensagens
 * do assistente. Não toca em DOM, rede nem relógio: o "agora" vem de fora.
 * Funciona no navegador (window.RodaComigo) e no Node (require), para os testes.
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.RodaComigo = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MENU = [
    { id: 'abrir', rotulo: 'Abrir o turno' },
    { id: 'anotar', rotulo: 'Anota e solta' },
    { id: 'fechar', rotulo: 'Fechar o turno' },
    { id: 'equipe', rotulo: 'Minha equipe' },
    { id: 'novato', rotulo: 'Chegou gente nova' },
    { id: 'lista', rotulo: 'Minha lista' },
    { id: 'semana', rotulo: 'Minha semana' }
  ];
  var IDS_MENU = MENU.map(function (m) { return m.id; });
  var LIMITE_TEXTO = 280;
  var LIMITE_NOTAS = 300;
  var LIMITE_EQUIPE = 40;
  var LIMITE_CARGA = 3; // mais do que isso aberto com uma pessoa só: sobrecarga
  var DIAS_SEM_RETORNO = 2; // tarefa passada há 2 dias ou mais, sem retorno, pede uma cobrança
  var DIAS_SEMANA = 7;
  var DIA = 24 * 60 * 60 * 1000;

  // ---------- Utilidades ----------

  // Controle e caracteres invisíveis (inclusive os que invertem o sentido do texto) viram espaço.
  // O U+200D fica: ele junta os emojis compostos.
  // eslint-disable-next-line no-control-regex
  var INVISIVEIS = /[\u0000-\u001f\u007f\u200b\u200c\u200e\u200f\u2028\u2029\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;

  function limpar(texto) {
    var t = String(texto == null ? '' : texto).replace(INVISIVEIS, ' ').replace(/\s+/g, ' ').trim();
    return t.length > LIMITE_TEXTO ? t.slice(0, LIMITE_TEXTO - 1).trimEnd() + '…' : t;
  }

  // ---------- Datas (o dia é o do aparelho) ----------

  function inicioDoDia(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function isoDia(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function lerDia(s) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    return p ? new Date(Number(p[1]), Number(p[2]) - 1, Number(p[3])) : null;
  }

  // Quantos dias do calendário separam a data de hoje (0 = hoje, 1 = ontem).
  function diasDesde(data, agora) {
    var d = data instanceof Date ? data : new Date(data);
    if (isNaN(d)) return 0;
    return Math.round((inicioDoDia(agora) - inicioDoDia(d)) / DIA);
  }

  function idade(dias) {
    return dias <= 0 ? 'hoje' : dias === 1 ? 'desde ontem' : 'há ' + dias + ' dias';
  }

  function diaCurto(d) {
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  }

  // O dia em que a nota vale: o campo "para" (anotada no fechamento, vale amanhã) ou o dia em que foi criada.
  function diaDaNota(n) {
    return lerDia(n.para) || inicioDoDia(new Date(n.criada));
  }

  // ---------- WhatsApp (mesma regra do chat Zaxi, da HAXIS) ----------

  var DDD = [11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48, 49,
    51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92,
    93, 94, 95, 96, 97, 98, 99];

  function formatarFone(nacional) {
    var ddd = nacional.slice(0, 2);
    var resto = nacional.slice(2);
    return resto.length === 9
      ? '(' + ddd + ') ' + resto.slice(0, 5) + '-' + resto.slice(5)
      : '(' + ddd + ') ' + resto.slice(0, 4) + '-' + resto.slice(4);
  }

  // Brasil (DDD válido, celular com 9), com ou sem +55, ou internacional com "+".
  // Devolve { valor: '+5591…', mostrar: '(91) 9…' } ou null.
  function validarWhats(bruto) {
    var t = limpar(bruto);
    if (!t) return null;
    var d = t.replace(/\D/g, '');
    if (t.charAt(0) === '+' && d.indexOf('55') !== 0) {
      return d.length >= 8 && d.length <= 15 && d.charAt(0) !== '0' ? { valor: '+' + d, mostrar: '+' + d } : null;
    }
    if (d.indexOf('55') === 0 && (d.length === 12 || d.length === 13)) d = d.slice(2);
    d = d.replace(/^0+/, '');
    if (d.length !== 10 && d.length !== 11) return null;
    if (DDD.indexOf(Number(d.slice(0, 2))) < 0) return null;
    if (d.length === 11 && d.charAt(2) !== '9') return null;
    if (d.length === 10 && !/[2-5]/.test(d.charAt(2))) return null;
    if (/^(\d)\1+$/.test(d.slice(2))) return null;
    return { valor: '+55' + d, mostrar: formatarFone(d) };
  }

  function curto(texto, max) {
    max = max || 38;
    return texto.length > max ? texto.slice(0, max - 1).trimEnd() + '…' : texto;
  }

  function plural(n, um, varios) {
    return n + ' ' + (n === 1 ? um : varios);
  }

  function copiar(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function memoriaVazia() {
    return { versao: 1, visitas: 0, notas: [], turnos: [], fechamentos: [], novatos: [], equipe: [] };
  }

  // Aceita o que veio do armazenamento e descarta o que não tem o formato certo.
  function carregar(bruto) {
    var m = memoriaVazia();
    if (!bruto || typeof bruto !== 'object' || bruto.versao !== 1) return m;
    m.visitas = Number(bruto.visitas) > 0 ? Math.floor(Number(bruto.visitas)) : 0;
    ['notas', 'turnos', 'fechamentos', 'novatos', 'equipe'].forEach(function (k) {
      if (Array.isArray(bruto[k])) m[k] = bruto[k].filter(function (x) { return x && typeof x === 'object'; });
    });
    m.notas = m.notas.filter(function (n) {
      return typeof n.id === 'string' && typeof n.texto === 'string' && /^(hoje|semana|equipe)$/.test(n.tipo);
    });
    m.equipe = m.equipe.filter(function (p) {
      return typeof p.id === 'string' && typeof p.nome === 'string' && limpar(p.nome);
    }).slice(0, LIMITE_EQUIPE).map(function (p) {
      var w = p.whats ? validarWhats(p.whats) : null;
      return { id: p.id, nome: limpar(p.nome), whats: w ? w.valor : null, criada: String(p.criada || '') };
    });
    return m;
  }

  function sessaoVazia() {
    return { fluxo: null, passo: null, rascunho: {} };
  }

  function novoId(lista, agora) {
    var base = agora.getTime().toString(36);
    var n = 0;
    var existe = function (id) { return lista.some(function (x) { return x.id === id; }); };
    while (existe(base + '-' + n)) n++;
    return base + '-' + n;
  }

  function pendentes(memoria, tipo) {
    return memoria.notas.filter(function (n) { return !n.feita && (!tipo || n.tipo === tipo); });
  }

  // O que é pra hoje de verdade: as notas "hoje" que já valem (as anotadas pra amanhã esperam).
  function paraHoje(memoria, agora) {
    var hoje = inicioDoDia(agora);
    return pendentes(memoria, 'hoje').filter(function (n) { return diaDaNota(n) <= hoje; });
  }

  // opcoes.para: 'AAAA-MM-DD', o dia em que a nota passa a valer (padrão: hoje).
  function anotar(memoria, agora, texto, tipo, quem, opcoes) {
    var nota = {
      id: novoId(memoria.notas, agora),
      texto: limpar(texto),
      tipo: tipo,
      quem: tipo === 'equipe' && quem ? limpar(quem) : null,
      feita: false,
      criada: agora.toISOString(),
      feitaEm: null
    };
    if (opcoes && opcoes.para) nota.para = opcoes.para;
    if (nota.quem) garantirPessoa(memoria, nota.quem, agora);
    memoria.notas.push(nota);
    // Lista longa demais: some primeiro o que já foi feito há mais tempo.
    while (memoria.notas.length > LIMITE_NOTAS) {
      var i = memoria.notas.findIndex(function (n) { return n.feita; });
      memoria.notas.splice(i >= 0 ? i : 0, 1);
    }
    return nota;
  }

  // Com o número, o link abre direto na conversa com a pessoa; sem ele, o WhatsApp pede pra escolher o contato.
  function linkWhats(texto, numero) {
    var digitos = numero ? String(numero).replace(/\D/g, '') : '';
    return 'https://wa.me/' + digitos + '?text=' + encodeURIComponent(texto);
  }

  // ---------- Equipe (carga por pessoa, como no Cérebro Vértice) ----------

  function chaveNome(nome) {
    return limpar(nome).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function acharPessoa(memoria, nome) {
    var k = chaveNome(nome);
    return k ? memoria.equipe.find(function (p) { return chaveNome(p.nome) === k; }) || null : null;
  }

  function pessoaPorId(memoria, id) {
    return memoria.equipe.find(function (p) { return p.id === id; }) || null;
  }

  // Quem recebe uma tarefa entra na equipe sozinho, sem número; o WhatsApp a pessoa salva se quiser.
  function garantirPessoa(memoria, nome, agora) {
    var n = curto(limpar(nome), 40);
    if (!n || ehVoce(n)) return null;
    var p = acharPessoa(memoria, n);
    if (p) return p;
    if (memoria.equipe.length >= LIMITE_EQUIPE) return null;
    p = { id: novoId(memoria.equipe, agora), nome: n, whats: null, criada: agora.toISOString() };
    memoria.equipe.push(p);
    return p;
  }

  function cargaEquipe(memoria, agora) {
    var abertas = pendentes(memoria, 'equipe');
    return memoria.equipe.map(function (p) {
      var k = chaveNome(p.nome);
      var minhas = abertas.filter(function (n) { return n.quem && chaveNome(n.quem) === k; });
      return {
        pessoa: p,
        abertas: minhas.length,
        semRetorno: minhas.filter(function (n) { return diasDesde(n.criada, agora) >= DIAS_SEM_RETORNO; }).length,
        sobrecarga: minhas.length > LIMITE_CARGA
      };
    });
  }

  // Quem está com menos coisa aberta vem primeiro.
  function maisLivres(memoria, agora) {
    return cargaEquipe(memoria, agora).sort(function (a, b) {
      return a.abertas - b.abertas || a.pessoa.nome.localeCompare(b.pessoa.nome, 'pt-BR');
    });
  }

  function opcoesDeQuem(memoria, agora, max) {
    return maisLivres(memoria, agora).slice(0, max || 4).map(function (c) {
      return { id: 'quem:' + c.pessoa.id, rotulo: c.pessoa.nome };
    });
  }

  function dicaDeQuem(memoria, agora) {
    var livres = maisLivres(memoria, agora);
    if (livres.length < 2) return '';
    var primeiro = livres[0];
    return ' Quem está com menos coisa agora: ' + primeiro.pessoa.nome +
      (primeiro.abertas ? ' (' + plural(primeiro.abertas, 'aberta', 'abertas') + ').' : ', com nada aberto.');
  }

  function linhaCarga(c) {
    if (!c.abertas) return 'Nada aberto';
    var partes = [plural(c.abertas, 'aberta', 'abertas')];
    if (c.semRetorno) partes.push(plural(c.semRetorno, 'sem retorno', 'sem retorno'));
    if (c.sobrecarga) partes.push('sobrecarregada');
    return partes.join(' · ');
  }

  // ---------- Onde agir agora (o radar de riscos do Cérebro Vértice, pro turno) ----------

  function atencao(memoria, agora) {
    var out = [];
    var hoje = inicioDoDia(agora);

    var atrasadas = pendentes(memoria, 'hoje').filter(function (n) { return diaDaNota(n) < hoje; });
    if (atrasadas.length) {
      var maisVelha = Math.max.apply(null, atrasadas.map(function (n) { return diasDesde(diaDaNota(n), agora); }));
      out.push({
        nivel: 'alta',
        texto: (atrasadas.length === 1 ? '1 coisa de hoje vem' : atrasadas.length + ' coisas de hoje vêm') +
          ' de dias anteriores (a mais antiga, ' + idade(maisVelha) + ').',
        acao: { id: 'marcar', rotulo: 'Marcar o que já foi' }
      });
    }

    // Uma linha por pessoa, com a tarefa mais antiga que está sem retorno.
    var porPessoa = {};
    pendentes(memoria, 'equipe').filter(function (n) {
      return n.quem && diasDesde(n.criada, agora) >= DIAS_SEM_RETORNO;
    }).sort(function (a, b) { return Date.parse(a.criada) - Date.parse(b.criada); }).forEach(function (n) {
      var k = chaveNome(n.quem);
      (porPessoa[k] = porPessoa[k] || []).push(n);
    });
    Object.keys(porPessoa).map(function (k) { return porPessoa[k]; }).slice(0, 3).forEach(function (notas) {
      var n = notas[0];
      var dias = diasDesde(n.criada, agora);
      out.push({
        nivel: dias >= 4 ? 'alta' : 'media',
        texto: notas.length === 1
          ? '“' + curto(n.texto, 48) + '” está com ' + n.quem + ' há ' + dias + ' dias, sem retorno.'
          : n.quem + ' tem ' + notas.length + ' tarefas sem retorno; a mais antiga, “' + curto(n.texto, 40) + '”, há ' + dias + ' dias.',
        acao: { id: 'cobrar:' + n.id, rotulo: 'Cobrar ' + curto(n.quem, 16) }
      });
    });

    cargaEquipe(memoria, agora).filter(function (c) { return c.sobrecarga; }).forEach(function (c) {
      out.push({
        nivel: 'media',
        texto: c.pessoa.nome + ' está com ' + c.abertas + ' coisas abertas. A próxima, passe pra quem está com menos.',
        acao: { id: 'equipe', rotulo: 'Ver a equipe' }
      });
    });

    var velhas = pendentes(memoria, 'semana').filter(function (n) { return diasDesde(n.criada, agora) >= DIAS_SEMANA; });
    if (velhas.length) {
      out.push({
        nivel: 'media',
        texto: (velhas.length === 1 ? '1 coisa da semana está' : velhas.length + ' coisas da semana estão') + ' na lista há 7 dias ou mais.',
        acao: { id: 'marcar', rotulo: 'Marcar o que já foi' }
      });
    }

    var abriuAlgumDia = memoria.turnos.length > 0;
    var abriuHoje = memoria.turnos.some(function (t) { return diasDesde(t.criado, agora) === 0; });
    if (abriuAlgumDia && !abriuHoje && agora.getHours() < 20) {
      out.push({ nivel: 'media', texto: 'O turno de hoje ainda não foi aberto.', acao: { id: 'abrir', rotulo: 'Abrir o turno' } });
    }

    return out.sort(function (a, b) { return (a.nivel === 'alta' ? 0 : 1) - (b.nivel === 'alta' ? 0 : 1); });
  }

  function cartaoAtencao(alertas) {
    return {
      titulo: 'Pede atenção',
      alertas: alertas.map(function (a) {
        return { nivel: a.nivel, rotulo: a.nivel === 'alta' ? 'Urgente' : 'Atenção', texto: a.texto };
      })
    };
  }

  // Os atalhos das ações, sem repetir.
  function opcoesDaAtencao(alertas, max) {
    var vistos = {};
    return alertas.map(function (a) { return a.acao; }).filter(function (o) {
      if (vistos[o.id]) return false;
      vistos[o.id] = true;
      return true;
    }).slice(0, max || 3);
  }

  // "15h" vira "às 15h"; "no fim do turno" fica como está.
  function quandoConferir(hora) {
    return /^\d/.test(hora) ? 'às ' + hora : hora.charAt(0).toLowerCase() + hora.slice(1);
  }

  function ehVoce(nome) {
    return /^(eu|eu mesm[oa]|comigo|fica comigo|você)$/i.test(nome.trim());
  }

  function opcoesDasNotas(notas, prefixo, max) {
    return notas.slice(0, max || 6).map(function (n) {
      return { id: prefixo + n.id, rotulo: curto(n.texto) };
    });
  }

  // Texto da nota na lista; com o "agora", diz também há quanto tempo ela espera.
  function linhaNota(n, agora) {
    var t = n.tipo === 'equipe' && n.quem ? n.texto + ' · ' + n.quem : n.texto;
    if (!(agora instanceof Date)) return t;
    var dias = diasDesde(n.tipo === 'hoje' ? diaDaNota(n) : new Date(n.criada), agora);
    return dias >= 1 ? t + ' · ' + idade(dias) : t;
  }

  function linhas(notas, agora) {
    return notas.map(function (n) { return linhaNota(n, agora); });
  }

  // Lê "hoje", "semana" ou "passar pra alguém" quando a pessoa escreve em vez de tocar.
  function lerQuando(texto) {
    var t = texto.toLowerCase();
    if (/\b(passa|passar|delega|delegar|equipe|algu[eé]m)\b/.test(t)) return 'equipe';
    if (/semana/.test(t)) return 'semana';
    if (/\bhoje\b|agora|j[aá]/.test(t)) return 'hoje';
    return null;
  }

  // ---------- Mensagens ----------

  function msg(texto, extra) {
    var m = { texto: texto };
    if (extra) Object.keys(extra).forEach(function (k) { m[k] = extra[k]; });
    return m;
  }

  function menu(texto) {
    return msg(texto || 'O que vamos fazer agora?', { opcoes: MENU.slice() });
  }

  function cartaoLista(memoria, agora) {
    var hoje = paraHoje(memoria, agora);
    var amanha = pendentes(memoria, 'hoje').filter(function (n) { return hoje.indexOf(n) < 0; });
    var grupos = [
      { titulo: 'Pra hoje', itens: linhas(hoje, agora) },
      { titulo: 'Pra amanhã', itens: linhas(amanha, agora) },
      { titulo: 'Essa semana', itens: linhas(pendentes(memoria, 'semana'), agora) },
      { titulo: 'Com a equipe', itens: linhas(pendentes(memoria, 'equipe'), agora) }
    ].filter(function (g) { return g.itens.length; });
    return { titulo: 'Minha lista', grupos: grupos };
  }

  // agora: a hora do aparelho (sem ela, a saudação não olha o que está atrasado).
  function saudacao(memoria, agora) {
    var m = copiar(memoria);
    agora = agora instanceof Date ? agora : null;
    var saidas;
    if (!m.visitas) {
      saidas = [
        msg('Oi! Aqui é o Roda Comigo, um assistente de IA feito com o método da Andréa Arrais para quem gerencia loja.'),
        msg('Me manda o que está na sua cabeça que eu organizo com você: o que é pra hoje, o que fica pra semana e o que dá pra passar pra alguém da equipe.'),
        msg('Isto é um protótipo: tudo fica salvo só neste aparelho, e eu ainda não mando lembretes na hora marcada.'),
        menu('Por onde a gente começa?')
      ];
    } else {
      var hoje = agora ? paraHoje(m, agora).length : pendentes(m, 'hoje').length;
      var alertas = agora ? atencao(m, agora) : [];
      var oi = hoje ? 'Oi de novo! Você tem ' + plural(hoje, 'coisa', 'coisas') + ' pra hoje na lista.' : 'Oi de novo!';
      if (alertas.length) {
        saidas = [
          msg(oi + ' Antes de tudo, ' + (alertas.length === 1 ? 'isto pede' : 'isto aqui pede') + ' atenção:', { cartao: cartaoAtencao(alertas) }),
          msg('Por onde quer começar?', { opcoes: opcoesDaAtencao(alertas, 3).concat([{ id: 'inicio', rotulo: 'Outra coisa' }]) })
        ];
      } else {
        saidas = [msg(oi), menu()];
      }
    }
    m.visitas += 1;
    return { memoria: m, sessao: sessaoVazia(), saidas: saidas };
  }

  // ---------- Fluxos ----------

  function iniciarFluxo(id, m, agora, ctx) {
    var s = { fluxo: id, passo: null, rascunho: {} };
    var saidas = [];

    if (id === 'abrir') {
      var hoje = paraHoje(m, agora);
      s.passo = 'prioridade';
      if (hoje.length) {
        saidas.push(msg('Bora abrir o turno. Da sua lista, isto está pra hoje:', {
          cartao: { titulo: 'Pra hoje', grupos: [{ titulo: '', itens: linhas(hoje, agora) }] }
        }));
        saidas.push(msg('O que não pode falhar hoje? Escolha uma coisa só: pode ser uma dessas ou outra.', {
          opcoes: opcoesDasNotas(hoje, 'nota:', 4)
        }));
      } else {
        saidas.push(msg('Bora abrir o turno. O que não pode falhar hoje? Escolha uma coisa só.'));
      }
    } else if (id === 'anotar') {
      s.passo = 'texto';
      saidas.push(msg('Pode mandar. Escreva do jeito que vier, uma coisa por mensagem.'));
    } else if (id === 'fechar') {
      var abertas = paraHoje(m, agora);
      if (abertas.length) {
        s.passo = 'resolvidos';
        s.rascunho.feitas = 0;
        saidas.push(msg('Vamos fechar o turno. Toque no que ficou resolvido hoje.', {
          opcoes: opcoesDasNotas(abertas, 'feito:', 6).concat([{ id: 'continuar', rotulo: 'Pronto' }])
        }));
      } else {
        s.passo = 'amanha';
        s.rascunho.feitas = 0;
        saidas.push(msg('Vamos fechar o turno.'));
        saidas.push(perguntaAmanha());
      }
    } else if (id === 'novato') {
      s.passo = 'nome';
      saidas.push(msg('Gente nova na equipe! Qual o nome de quem chegou?'));
    } else if (id === 'lista') {
      return mostrarLista(m, agora);
    } else if (id === 'equipe') {
      return mostrarEquipe(m, agora);
    } else if (id === 'semana') {
      return resumoSemana(m, agora, ctx);
    }
    return { memoria: m, sessao: s, saidas: saidas };
  }

  function perguntaAmanha() {
    return msg('O que precisa ficar pra amanhã? Uma coisa por mensagem, ou toque em "Nada novo".', {
      opcoes: [{ id: 'nada', rotulo: 'Nada novo' }]
    });
  }

  function mostrarLista(m, agora) {
    var c = cartaoLista(m, agora);
    if (!c.grupos.length) {
      return {
        memoria: m,
        sessao: sessaoVazia(),
        saidas: [msg('Sua lista está vazia. Me manda o que estiver na cabeça que eu anoto.', {
          opcoes: [{ id: 'anotar', rotulo: 'Anota e solta' }, { id: 'inicio', rotulo: 'Início' }]
        })]
      };
    }
    var cobrancas = atencao(m, agora).filter(function (a) { return /^cobrar:/.test(a.acao.id); });
    return {
      memoria: m,
      sessao: { fluxo: 'lista', passo: 'ver', rascunho: {} },
      saidas: [
        msg('', { cartao: c }),
        msg(cobrancas.length ? 'Tem tarefa com a equipe esperando retorno. Quer cobrar ou marcar o que já foi feito?' : 'Quer marcar alguma coisa como feita?', {
          opcoes: [{ id: 'marcar', rotulo: 'Marcar como feito' }]
            .concat(cobrancas.slice(0, 2).map(function (a) { return a.acao; }))
            .concat([{ id: 'anotar', rotulo: 'Anota e solta' }, { id: 'inicio', rotulo: 'Início' }])
        })
      ]
    };
  }

  // ---------- Minha equipe ----------

  function mostrarEquipe(m, agora, antes) {
    var saidas = antes ? [msg(antes)] : [];
    if (!m.equipe.length) {
      saidas.push(msg('Sua equipe ainda está vazia. Quando você passa uma tarefa pra alguém, eu coloco a pessoa aqui. Quer adicionar alguém agora?', {
        opcoes: [{ id: 'pessoa:nova', rotulo: 'Adicionar pessoa' }, { id: 'inicio', rotulo: 'Início' }]
      }));
      return { memoria: m, sessao: { fluxo: 'equipe', passo: 'ver', rascunho: {} }, saidas: saidas };
    }
    var cargas = maisLivres(m, agora);
    saidas.push(msg('', {
      cartao: {
        titulo: 'Minha equipe',
        linhas: cargas.map(function (c) {
          return { rotulo: c.pessoa.nome + (c.pessoa.whats ? ' · WhatsApp salvo' : ''), valor: linhaCarga(c) };
        })
      }
    }));
    var opcoes = [{ id: 'pessoa:nova', rotulo: 'Adicionar pessoa' }];
    if (m.equipe.some(function (p) { return !p.whats; })) opcoes.push({ id: 'pessoa:whats', rotulo: 'Salvar um WhatsApp' });
    opcoes.push({ id: 'pessoa:tirar', rotulo: 'Tirar da lista' }, { id: 'inicio', rotulo: 'Início' });
    var dica = dicaDeQuem(m, agora).trim();
    saidas.push(msg(dica ? dica + ' A próxima tarefa pode ir pra essa pessoa.' : 'Quer mexer em alguém?', { opcoes: opcoes }));
    return { memoria: m, sessao: { fluxo: 'equipe', passo: 'ver', rascunho: {} }, saidas: saidas };
  }

  function perguntarWhats(m, s, p) {
    s.passo = 'whats';
    s.rascunho = { id: p.id };
    return {
      memoria: m,
      sessao: s,
      saidas: [msg('Qual o WhatsApp de ' + p.nome + ', com DDD? Assim o link já abre na conversa com a pessoa. O número fica só neste aparelho.', {
        opcoes: [{ id: 'pular', rotulo: 'Pular' }]
      })]
    };
  }

  function passoEquipe(m, s, e, agora) {
    if (e.tipo === 'opcao') {
      if (e.id === 'pessoa:nova') {
        s.passo = 'nome';
        s.rascunho = {};
        return { memoria: m, sessao: s, saidas: [msg('Qual o nome? Pode ser só o primeiro nome.')] };
      }
      if (e.id === 'pessoa:whats') {
        var semNumero = m.equipe.filter(function (p) { return !p.whats; });
        if (!semNumero.length) return mostrarEquipe(m, agora);
        s.passo = 'escolher';
        return {
          memoria: m,
          sessao: s,
          saidas: [msg('De quem é o WhatsApp?', {
            opcoes: semNumero.slice(0, 8).map(function (p) { return { id: 'whatsde:' + p.id, rotulo: p.nome }; })
          })]
        };
      }
      if (e.id === 'pessoa:tirar') {
        s.passo = 'tirar';
        return {
          memoria: m,
          sessao: s,
          saidas: [msg('Quem sai da lista? As tarefas com a pessoa continuam na sua lista.', {
            opcoes: m.equipe.slice(0, 8).map(function (p) { return { id: 'tirar:' + p.id, rotulo: p.nome }; })
              .concat([{ id: 'continuar', rotulo: 'Ninguém' }])
          })]
        };
      }
      if (/^tirar:/.test(e.id)) {
        var sai = pessoaPorId(m, e.id.slice(6));
        if (!sai) return null;
        m.equipe = m.equipe.filter(function (p) { return p !== sai; });
        return mostrarEquipe(m, agora, 'Tirei ' + sai.nome + ' da lista.');
      }
      if (e.id === 'continuar' || (e.id === 'pular' && s.passo === 'whats')) return mostrarEquipe(m, agora);
      return null;
    }
    if (!e.texto) return null;
    if (s.passo === 'nome') {
      if (ehVoce(e.texto)) {
        return { memoria: m, sessao: s, saidas: [msg('Você já está aqui, como quem gerencia. Me diz o nome de alguém da equipe.')] };
      }
      var ja = acharPessoa(m, e.texto);
      var p = ja || garantirPessoa(m, e.texto, agora);
      if (!p) return mostrarEquipe(m, agora, 'A lista chegou a ' + LIMITE_EQUIPE + ' pessoas. Tire alguém antes de adicionar.');
      if (ja && ja.whats) return mostrarEquipe(m, agora, ja.nome + ' já está na equipe, com WhatsApp salvo.');
      var r = perguntarWhats(m, s, p);
      if (ja) r.saidas.unshift(msg(ja.nome + ' já está na equipe.'));
      return r;
    }
    if (s.passo === 'whats') {
      var dono = pessoaPorId(m, s.rascunho.id);
      if (!dono) return mostrarEquipe(m, agora);
      var w = validarWhats(e.texto);
      if (!w) {
        return {
          memoria: m,
          sessao: s,
          saidas: [msg('Esse número não parece um WhatsApp com DDD. Escreva assim: (91) 99999-9999. Ou toque em Pular.', {
            opcoes: [{ id: 'pular', rotulo: 'Pular' }]
          })]
        };
      }
      dono.whats = w.valor;
      return mostrarEquipe(m, agora, 'Salvei o WhatsApp de ' + dono.nome + ': ' + w.mostrar + '.');
    }
    return null;
  }

  // ---------- Acompanhar: cobrar o retorno de quem ficou com a tarefa ----------

  // Uma mensagem só pra pessoa, com tudo o que está aberto com ela.
  function cobrar(m, id) {
    var n = m.notas.find(function (x) { return x.id === id && !x.feita && x.tipo === 'equipe' && x.quem; });
    if (!n) return null;
    var k = chaveNome(n.quem);
    var abertas = pendentes(m, 'equipe').filter(function (x) { return x.quem && chaveNome(x.quem) === k; });
    var p = acharPessoa(m, n.quem);
    var texto = abertas.length === 1
      ? 'Oi, ' + n.quem + '! Como ficou: ' + n.texto + '? Se travou em alguma coisa, me fala que eu ajudo.'
      : 'Oi, ' + n.quem + '! Como ficaram estas: ' + abertas.map(function (x) { return x.texto; }).join('; ') + '? Se travou em alguma coisa, me fala que eu ajudo.';
    return {
      memoria: m,
      sessao: sessaoVazia(),
      saidas: [
        msg('Deixei pronta uma mensagem curta pra ' + n.quem + ', perguntando como ' + (abertas.length === 1 ? 'ficou.' : 'ficaram as ' + abertas.length + '.'), {
          link: { rotulo: 'Cobrar ' + curto(n.quem, 24) + ' no WhatsApp', url: linkWhats(texto, p && p.whats) }
        }),
        msg(abertas.length === 1 ? 'Quando tiver o retorno, me conta.' : 'Quando tiver o retorno, toque no que já foi resolvido.', {
          opcoes: (abertas.length === 1
            ? [{ id: 'feito:' + n.id, rotulo: 'Já resolveu' }]
            : opcoesDasNotas(abertas, 'feito:', 4)
          ).concat([{ id: 'inicio', rotulo: 'Início' }])
        })
      ]
    };
  }

  // Atalhos que valem fora de um fluxo (vêm da saudação, da lista ou de uma mensagem anterior).
  function opcaoGeral(m, e, agora) {
    if (e.id === 'marcar') return passoLista(m, { fluxo: 'lista', passo: 'ver', rascunho: {} }, e, agora);
    if (/^cobrar:/.test(e.id)) return cobrar(m, e.id.slice(7));
    if (/^whatsde:/.test(e.id)) {
      var p = pessoaPorId(m, e.id.slice(8));
      return p ? perguntarWhats(m, { fluxo: 'equipe', passo: 'whats', rascunho: {} }, p) : null;
    }
    if (/^feito:/.test(e.id)) {
      var nota = m.notas.find(function (n) { return n.id === e.id.slice(6) && !n.feita; });
      if (!nota) return null;
      nota.feita = true;
      nota.feitaEm = agora.toISOString();
      if (nota.tipo === 'equipe' && nota.quem) {
        var k = chaveNome(nota.quem);
        var resto = pendentes(m, 'equipe').filter(function (x) { return x.quem && chaveNome(x.quem) === k; });
        if (resto.length) {
          return {
            memoria: m,
            sessao: sessaoVazia(),
            saidas: [msg('Feito: ' + nota.texto + '. Mais alguma com ' + nota.quem + '?', {
              opcoes: opcoesDasNotas(resto, 'feito:', 4).concat([{ id: 'inicio', rotulo: 'Início' }])
            })]
          };
        }
      }
      return { memoria: m, sessao: sessaoVazia(), saidas: [menu('Feito: ' + nota.texto + '. O que mais?')] };
    }
    return null;
  }

  // Conta o que aconteceu entre "de" e "ate" (em milissegundos).
  function contarPeriodo(m, de, ate) {
    var dentro = function (iso) { var t = Date.parse(iso); return !isNaN(t) && t >= de && t < ate; };
    return {
      turnos: m.turnos.filter(function (t) { return dentro(t.criado); }).length,
      feitas: m.notas.filter(function (n) { return n.feita && dentro(n.feitaEm); }).length,
      equipe: m.notas.filter(function (n) { return n.tipo === 'equipe' && dentro(n.criada); }).length,
      reconhecidos: m.fechamentos.filter(function (f) { return dentro(f.criado) && f.reconhecer; }).length,
      novatos: m.novatos.filter(function (n) { return dentro(n.criado); }).length
    };
  }

  // Número com contexto: quanto mudou e se isso é bom. Em "gente nova", mais não é melhor nem pior.
  function comparar(atual, anterior, maiorEhMelhor) {
    var delta = atual - anterior;
    if (!delta) return { texto: 'igual à semana anterior', tom: 'neutro', seta: '=' };
    var tom = maiorEhMelhor == null ? 'neutro' : (delta > 0) === maiorEhMelhor ? 'bom' : 'ruim';
    return {
      texto: Math.abs(delta) + (delta > 0 ? ' a mais' : ' a menos') + ' que na semana anterior',
      tom: tom,
      seta: delta > 0 ? '↑' : '↓'
    };
  }

  function resumoSemana(m, agora, ctx) {
    var fim = agora.getTime() + 1;
    var desde = agora.getTime() - 7 * DIA;
    var atual = contarPeriodo(m, desde, fim);
    var anterior = contarPeriodo(m, desde - 7 * DIA, desde);
    // Só compara quando já existe algo de antes desta semana: sem isso, tudo pareceria "a mais".
    var temAntes = [m.turnos.map(function (t) { return t.criado; }), m.notas.map(function (n) { return n.criada; }),
      m.fechamentos.map(function (f) { return f.criado; }), m.novatos.map(function (n) { return n.criado; })]
      .some(function (datas) { return datas.some(function (iso) { var t = Date.parse(iso); return !isNaN(t) && t < desde; }); });
    var turnos = atual.turnos;
    var feitas = atual.feitas;
    var equipe = atual.equipe;
    var reconhecidos = atual.reconhecidos;
    var novatos = atual.novatos;
    var saidas = [];
    if (!turnos && !feitas && !equipe && !reconhecidos && !novatos) {
      saidas.push(msg('Ainda não tenho nada dos últimos 7 dias. Que tal começar abrindo o turno?', {
        opcoes: [{ id: 'abrir', rotulo: 'Abrir o turno' }, { id: 'inicio', rotulo: 'Início' }]
      }));
      return { memoria: m, sessao: sessaoVazia(), saidas: saidas };
    }
    saidas.push(msg('Seus últimos 7 dias comigo:', {
      cartao: {
        titulo: 'Minha semana',
        linhas: [
          { chave: 'turnos', rotulo: 'Turnos abertos', valor: String(turnos), maior: true },
          { chave: 'feitas', rotulo: 'Coisas resolvidas', valor: String(feitas), maior: true },
          { chave: 'equipe', rotulo: 'Passadas pra equipe', valor: String(equipe), maior: true },
          { chave: 'reconhecidos', rotulo: 'Reconhecimentos', valor: String(reconhecidos), maior: true },
          { chave: 'novatos', rotulo: 'Gente nova', valor: String(novatos), maior: null }
        ].map(function (l) {
          var linha = { rotulo: l.rotulo, valor: l.valor };
          if (temAntes) linha.contexto = comparar(atual[l.chave], anterior[l.chave], l.maior);
          return linha;
        }).concat([{ rotulo: 'Abertas agora', valor: String(pendentes(m).length) }])
      }
    }));
    var extra = { opcoes: [{ id: 'inicio', rotulo: 'Início' }] };
    if (ctx && ctx.urlPlano) extra.link = { rotulo: 'Montar o plano de 7 dias', url: ctx.urlPlano };
    saidas.push(msg('Tem alguma decisão que sempre espera por você? O plano gratuito do Método RODA, da Andréa Arrais, ajuda a tirar essa decisão da sua agenda em 7 dias.', extra));
    return { memoria: m, sessao: sessaoVazia(), saidas: saidas };
  }

  function depoisDeAnotar() {
    return msg('Mais alguma coisa? É só mandar.', {
      opcoes: [{ id: 'lista', rotulo: 'Minha lista' }, { id: 'inicio', rotulo: 'Início' }]
    });
  }

  function perguntarQuando(texto) {
    return msg('Anotei: “' + texto + '”. É pra quando?', {
      opcoes: [
        { id: 'quando:hoje', rotulo: 'Hoje' },
        { id: 'quando:semana', rotulo: 'Essa semana' },
        { id: 'quando:equipe', rotulo: 'Passar pra alguém' }
      ]
    });
  }

  // O nome que veio de um atalho "quem:<id>" ou escrito. null quando a entrada não é um nome.
  function lerQuem(m, e) {
    if (e.tipo === 'opcao' && /^quem:/.test(e.id)) {
      var p = pessoaPorId(m, e.id.slice(5));
      return p ? p.nome : null;
    }
    return e.tipo === 'texto' && e.texto ? e.texto : null;
  }

  function perguntarQuem(m, agora, pergunta, extras) {
    return msg(pergunta + dicaDeQuem(m, agora), {
      opcoes: (extras || []).concat(opcoesDeQuem(m, agora, extras && extras.length ? 3 : 4))
    });
  }

  function guardarQuando(m, s, agora, quando) {
    var texto = s.rascunho.texto;
    if (quando === 'equipe') {
      s.passo = 'quem';
      return { memoria: m, sessao: s, saidas: [perguntarQuem(m, agora, 'Pra quem da equipe?')] };
    }
    anotar(m, agora, texto, quando);
    return {
      memoria: m,
      sessao: { fluxo: 'anotar', passo: 'texto', rascunho: {} },
      saidas: [msg(quando === 'hoje' ? 'Está na lista de hoje.' : 'Ficou pra essa semana.'), depoisDeAnotar()]
    };
  }

  function passoAnotar(m, s, e, agora) {
    if (s.passo === 'texto') {
      if (e.tipo !== 'texto' || !e.texto) return null;
      s.rascunho = { texto: e.texto };
      s.passo = 'quando';
      return { memoria: m, sessao: s, saidas: [perguntarQuando(e.texto)] };
    }
    if (s.passo === 'quando') {
      var quando = e.tipo === 'opcao' && /^quando:/.test(e.id) ? e.id.slice(7) : e.tipo === 'texto' ? lerQuando(e.texto) : null;
      if (!quando) {
        return {
          memoria: m,
          sessao: s,
          saidas: [msg('Me diz só quando: hoje, essa semana ou passar pra alguém?', { opcoes: perguntarQuando(s.rascunho.texto).opcoes })]
        };
      }
      return guardarQuando(m, s, agora, quando);
    }
    if (s.passo === 'quem') {
      var quem = lerQuem(m, e);
      if (!quem) return null;
      var texto = s.rascunho.texto;
      if (ehVoce(quem)) {
        anotar(m, agora, texto, 'hoje');
        return {
          memoria: m,
          sessao: { fluxo: 'anotar', passo: 'texto', rascunho: {} },
          saidas: [msg('Então fica com você: coloquei na lista de hoje.'), depoisDeAnotar()]
        };
      }
      var nota = anotar(m, agora, texto, 'equipe', quem);
      var pessoa = acharPessoa(m, nota.quem);
      var depois = depoisDeAnotar();
      if (pessoa && !pessoa.whats) depois.opcoes = [{ id: 'whatsde:' + pessoa.id, rotulo: 'Salvar WhatsApp de ' + curto(pessoa.nome, 16) }].concat(depois.opcoes);
      return {
        memoria: m,
        sessao: { fluxo: 'anotar', passo: 'texto', rascunho: {} },
        saidas: [
          msg('Combinado: “' + texto + '” fica com ' + nota.quem + '.', {
            link: {
              rotulo: 'Avisar ' + curto(nota.quem, 24) + ' no WhatsApp',
              url: linkWhats('Oi, ' + nota.quem + '! Fica com você: ' + texto + '. Me avisa quando resolver?', pessoa && pessoa.whats)
            }
          }),
          depois
        ]
      };
    }
    return null;
  }

  function passoAbrir(m, s, e, agora) {
    var r = s.rascunho;
    if (s.passo === 'prioridade') {
      if (e.tipo === 'opcao' && /^nota:/.test(e.id)) {
        var nota = m.notas.find(function (n) { return n.id === e.id.slice(5); });
        if (!nota) return null;
        r.prioridade = nota.texto;
      } else if (e.tipo === 'texto' && e.texto) {
        r.prioridade = e.texto;
      } else {
        return null;
      }
      s.passo = 'com';
      return {
        memoria: m,
        sessao: s,
        saidas: [perguntarQuem(m, agora, 'Quem da equipe pode cuidar disso com você?', [{ id: 'comigo', rotulo: 'Fica comigo' }])]
      };
    }
    if (s.passo === 'com') {
      var com = e.tipo === 'opcao' && e.id === 'comigo' ? '' : lerQuem(m, e);
      if (com === null) return null;
      r.com = com && !ehVoce(com) ? com : '';
      if (r.com) garantirPessoa(m, r.com, agora);
      s.passo = 'hora';
      return {
        memoria: m,
        sessao: s,
        saidas: [msg('Que horas você confere se deu certo?', {
          opcoes: [
            { id: 'hora:11h', rotulo: '11h' },
            { id: 'hora:14h', rotulo: '14h' },
            { id: 'hora:17h', rotulo: '17h' },
            { id: 'hora:fim', rotulo: 'No fim do turno' }
          ]
        })]
      };
    }
    if (s.passo === 'hora') {
      if (e.tipo === 'opcao' && /^hora:/.test(e.id)) r.hora = e.id === 'hora:fim' ? 'No fim do turno' : e.id.slice(5);
      else if (e.tipo === 'texto' && e.texto) r.hora = e.texto;
      else return null;
      m.turnos.push({ criado: agora.toISOString(), prioridade: r.prioridade, com: r.com, conferir: r.hora });
      var quando = quandoConferir(r.hora);
      var final = msg('Pronto. O que aparecer no meio do caminho, me manda que eu anoto.', {
        opcoes: [{ id: 'anotar', rotulo: 'Anota e solta' }, { id: 'lista', rotulo: 'Minha lista' }, { id: 'inicio', rotulo: 'Início' }]
      });
      if (r.com) {
        var parceiro = acharPessoa(m, r.com);
        final.link = {
          rotulo: 'Mandar pra ' + curto(r.com, 24) + ' no WhatsApp',
          url: linkWhats('Oi, ' + r.com + '! Hoje o que não pode falhar é: ' + r.prioridade + '. A gente confere ' + quando + '.', parceiro && parceiro.whats)
        };
      }
      return {
        memoria: m,
        sessao: sessaoVazia(),
        saidas: [
          msg('', {
            cartao: {
              titulo: 'Turno de hoje',
              linhas: [
                { rotulo: 'Não pode falhar', valor: r.prioridade },
                { rotulo: 'Quem cuida', valor: r.com ? r.com + ' e você' : 'Você' },
                { rotulo: 'Conferir', valor: r.hora }
              ]
            }
          }),
          final
        ]
      };
    }
    return null;
  }

  function passoFechar(m, s, e, agora) {
    var r = s.rascunho;
    if (s.passo === 'resolvidos') {
      if (e.tipo === 'opcao' && /^feito:/.test(e.id)) {
        var nota = m.notas.find(function (n) { return n.id === e.id.slice(6) && !n.feita; });
        if (!nota) return null;
        nota.feita = true;
        nota.feitaEm = agora.toISOString();
        r.feitas = (r.feitas || 0) + 1;
        var resto = paraHoje(m, agora);
        if (resto.length) {
          return {
            memoria: m,
            sessao: s,
            saidas: [msg('Feito: ' + nota.texto + '. Mais alguma?', {
              opcoes: opcoesDasNotas(resto, 'feito:', 6).concat([{ id: 'continuar', rotulo: 'Pronto' }])
            })]
          };
        }
        s.passo = 'amanha';
        return { memoria: m, sessao: s, saidas: [msg('Feito: ' + nota.texto + '. A lista de hoje zerou!'), perguntaAmanha()] };
      }
      if (e.tipo === 'opcao' && e.id === 'continuar') {
        s.passo = 'amanha';
        return { memoria: m, sessao: s, saidas: [perguntaAmanha()] };
      }
      if (e.tipo === 'texto' && e.texto) {
        r.resolvidoTexto = e.texto;
        s.passo = 'amanha';
        return { memoria: m, sessao: s, saidas: [msg('Anotado.'), perguntaAmanha()] };
      }
      return null;
    }
    if (s.passo === 'amanha') {
      if (e.tipo === 'texto' && e.texto) {
        var amanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
        anotar(m, agora, e.texto, 'hoje', null, { para: isoDia(amanha) });
        r.novasAmanha = (r.novasAmanha || 0) + 1;
        return {
          memoria: m,
          sessao: s,
          saidas: [msg('Fica pra amanhã: ' + e.texto + '. Mais alguma?', { opcoes: [{ id: 'nada', rotulo: 'Só isso' }] })]
        };
      }
      if (e.tipo === 'opcao' && e.id === 'nada') {
        s.passo = 'reconhecer';
        return {
          memoria: m,
          sessao: s,
          saidas: [msg('Quem da equipe fez diferença hoje? Conte em uma frase.', { opcoes: [{ id: 'nada', rotulo: 'Hoje não' }] })]
        };
      }
      return null;
    }
    if (s.passo === 'reconhecer') {
      var reconhecer = '';
      if (e.tipo === 'texto' && e.texto) reconhecer = e.texto;
      else if (!(e.tipo === 'opcao' && e.id === 'nada')) return null;
      var ficam = pendentes(m, 'hoje').length;
      m.fechamentos.push({
        criado: agora.toISOString(),
        feitas: r.feitas || 0,
        resolvidoTexto: r.resolvidoTexto || '',
        ficam: ficam,
        reconhecer: reconhecer
      });
      var linhas = [{ rotulo: 'Resolvido', valor: plural(r.feitas || 0, 'item da lista', 'itens da lista') }];
      if (r.resolvidoTexto) linhas.push({ rotulo: 'Também', valor: r.resolvidoTexto });
      linhas.push({ rotulo: 'Fica pra amanhã', valor: plural(ficam, 'item', 'itens') });
      if (reconhecer) linhas.push({ rotulo: 'Fez diferença', valor: reconhecer });
      // O resumo pronto pra mandar a quem acompanha a loja (como o resumo que o Zaxi entrega ao comercial).
      var resumo = ['Fechamento do turno (' + diaCurto(agora) + ')'].concat(linhas.map(function (l) {
        return l.rotulo + ': ' + l.valor;
      })).join('\n');
      var saidas = [msg('', {
        cartao: { titulo: 'Fechamento de hoje', linhas: linhas },
        link: { rotulo: 'Mandar o resumo no WhatsApp', url: linkWhats(resumo) }
      })];
      if (reconhecer) saidas.push(msg('Vale falar isso pra pessoa amanhã cedo.'));
      saidas.push(msg('Turno fechado. Amanhã, quando você abrir o turno, eu te mostro o que ficou.', {
        opcoes: [{ id: 'semana', rotulo: 'Minha semana' }, { id: 'inicio', rotulo: 'Início' }]
      }));
      return { memoria: m, sessao: sessaoVazia(), saidas: saidas };
    }
    return null;
  }

  function passoNovato(m, s, e, agora) {
    var r = s.rascunho;
    if (s.passo === 'conversa') {
      if (e.tipo !== 'opcao' || !/^(sim|nao)$/.test(e.id)) return null;
      if (e.id === 'sim') anotar(m, agora, 'Conversar com ' + r.nome + ' sobre a primeira semana', 'semana');
      return {
        memoria: m,
        sessao: sessaoVazia(),
        saidas: [menu(e.id === 'sim' ? 'Anotei pra essa semana. O que mais?' : 'Tudo bem. O que mais?')]
      };
    }
    if (s.passo === 'dupla') {
      var dupla = lerQuem(m, e);
      if (!dupla) return null;
      r.dupla = dupla;
      s.passo = 'tarefa';
      return { memoria: m, sessao: s, saidas: [msg('Qual tarefa ' + r.nome + ' já pode fazer sem ajuda desde o primeiro dia?')] };
    }
    if (e.tipo !== 'texto' || !e.texto) return null;
    if (s.passo === 'nome') {
      r.nome = e.texto;
      s.passo = 'dupla';
      return { memoria: m, sessao: s, saidas: [perguntarQuem(m, agora, 'Quem vai ser a dupla de ' + r.nome + ' nos primeiros dias?')] };
    }
    if (s.passo === 'tarefa') {
      r.tarefa = e.texto;
      m.novatos.push({ criado: agora.toISOString(), nome: r.nome, dupla: r.dupla, tarefa: r.tarefa });
      garantirPessoa(m, r.nome, agora);
      var duplaPessoa = garantirPessoa(m, r.dupla, agora);
      s.passo = 'conversa';
      return {
        memoria: m,
        sessao: s,
        saidas: [
          msg('', {
            cartao: {
              titulo: 'Chegada de ' + r.nome,
              linhas: [{ rotulo: 'Dupla', valor: r.dupla }, { rotulo: 'Primeira tarefa', valor: r.tarefa }]
            },
            link: {
              rotulo: 'Avisar ' + curto(r.dupla, 24) + ' no WhatsApp',
              url: linkWhats('Oi, ' + r.dupla + '! ' + r.nome + ' chegou e vai ficar com você nos primeiros dias. A primeira tarefa é: ' + r.tarefa + '.', duplaPessoa && duplaPessoa.whats)
            }
          }),
          msg('Quer que eu anote uma conversa com ' + r.nome + ' no fim da semana?', {
            opcoes: [{ id: 'sim', rotulo: 'Sim, anota' }, { id: 'nao', rotulo: 'Agora não' }]
          })
        ]
      };
    }
    return null;
  }

  function passoLista(m, s, e, agora) {
    if (e.tipo === 'opcao' && e.id === 'marcar') {
      var todas = pendentes(m);
      s.passo = 'marcar';
      return {
        memoria: m,
        sessao: s,
        saidas: [msg('Toque no que já foi feito.', { opcoes: opcoesDasNotas(todas, 'feito:', 8).concat([{ id: 'continuar', rotulo: 'Pronto' }]) })]
      };
    }
    if (s.passo === 'marcar' && e.tipo === 'opcao') {
      if (e.id === 'continuar') return mostrarLista(m, agora);
      if (/^feito:/.test(e.id)) {
        var nota = m.notas.find(function (n) { return n.id === e.id.slice(6) && !n.feita; });
        if (!nota) return null;
        nota.feita = true;
        nota.feitaEm = agora.toISOString();
        var resto = pendentes(m);
        if (!resto.length) return { memoria: m, sessao: sessaoVazia(), saidas: [menu('Feito: ' + nota.texto + '. Lista zerada!')] };
        return {
          memoria: m,
          sessao: s,
          saidas: [msg('Feito: ' + nota.texto + '.', { opcoes: opcoesDasNotas(resto, 'feito:', 8).concat([{ id: 'continuar', rotulo: 'Pronto' }]) })]
        };
      }
    }
    return null;
  }

  var PASSOS = { anotar: passoAnotar, abrir: passoAbrir, fechar: passoFechar, novato: passoNovato, lista: passoLista, equipe: passoEquipe };

  /*
   * Um passo da conversa.
   * entrada: { tipo: 'texto', texto } ou { tipo: 'opcao', id }.
   * ctx: { urlPlano } (link do plano gratuito do Método RODA).
   * Devolve { memoria, sessao, saidas, livre }. livre: true quando o texto não
   * pertence a nenhum passo; quem chama decide (com IA, ela responde; sem IA, vira anotação).
   */
  function responder(memoria, sessao, entrada, agora, ctx) {
    var m = copiar(memoria);
    var s = copiar(sessao || sessaoVazia());
    var e = { tipo: entrada.tipo };
    if (entrada.tipo === 'texto') e.texto = limpar(entrada.texto);
    else e.id = String(entrada.id);

    if (e.tipo === 'texto' && !e.texto) return { memoria: m, sessao: s, saidas: [] };

    if (e.tipo === 'opcao' && e.id === 'inicio') return { memoria: m, sessao: sessaoVazia(), saidas: [menu()] };
    if (e.tipo === 'opcao' && IDS_MENU.indexOf(e.id) >= 0) return iniciarFluxo(e.id, m, agora, ctx);

    if (s.fluxo && PASSOS[s.fluxo]) {
      var r = PASSOS[s.fluxo](m, s, e, agora);
      if (r) return r;
    }

    if (e.tipo === 'opcao') {
      var g = opcaoGeral(m, e, agora);
      if (g) return g;
    }

    if (e.tipo === 'texto') {
      // Texto solto, fora de um passo: vira anotação.
      var livre = passoAnotar(m, { fluxo: 'anotar', passo: 'texto', rascunho: {} }, e, agora);
      livre.livre = true;
      return livre;
    }
    // Opção antiga (de uma mensagem que já passou): volta ao início.
    return { memoria: m, sessao: sessaoVazia(), saidas: [menu('Essa opção já passou. O que vamos fazer agora?')] };
  }

  // ---------- IA (quando a página roda dentro do Claude) ----------

  var QUANDOS = ['hoje', 'semana', 'equipe'];

  function instrucoesIA(memoria, historico, texto, agora) {
    var lista = pendentes(memoria).slice(-30).map(function (n) {
      return { texto: n.texto, quando: n.tipo, quem: n.quem || undefined };
    });
    var conversa = (historico || []).slice(-8).map(function (h) {
      return (h.de === 'voce' ? 'Gerente: ' : 'Roda Comigo: ') + h.texto;
    }).join('\n');
    return [
      'Você é o Roda Comigo, um assistente de IA para quem gerencia loja, feito com o método da Andréa Arrais ("Gestão sem achismo").',
      'Você não é a Andréa e não fala em nome dela.',
      'O método tem quatro movimentos: Reconhecer (anotar tudo o que chega e ver o que trava quando o gerente não responde), Organizar (transformar o jeito de decidir numa regra simples), Delegar (passar a decisão para uma pessoa, com a regra e o limite combinados) e Acompanhar (revisar o que a pessoa decidiu e ajustar a regra).',
      '',
      'Regras da resposta:',
      '- Português do Brasil, tom de conversa no WhatsApp, frases curtas, no máximo 3 frases. Sem markdown, sem listas, sem emojis em excesso.',
      '- Não invente fatos, números, leis, políticas da empresa nem promessas. Se não souber, diga e sugira confirmar com quem decide.',
      '- Não dê orientação jurídica, médica ou financeira; nesses casos, recomende procurar quem é responsável.',
      '- Não peça dados pessoais de ninguém além do primeiro nome.',
      '- Se a mensagem trouxer tarefas ou coisas a fazer, coloque cada uma em "anotar", com "quando" igual a "hoje", "semana" ou "equipe" (equipe = vai ficar com outra pessoa; diga quem em "quem"). Se não trouxer, deixe "anotar" vazio.',
      '',
      'Hoje é ' + agora.toISOString().slice(0, 10) + '.',
      'Lista atual do gerente (JSON): ' + JSON.stringify(lista),
      'Equipe do gerente (primeiros nomes, JSON): ' + JSON.stringify(memoria.equipe.slice(0, 20).map(function (p) { return p.nome; })),
      conversa ? 'Conversa recente:\n' + conversa : 'Conversa recente: nenhuma.',
      '',
      'Mensagem nova do gerente: ' + JSON.stringify(texto),
      '',
      'Responda só com um JSON neste formato, sem nada antes ou depois:',
      '{"resposta": "texto curto para o gerente", "anotar": [{"texto": "o que fazer", "quando": "hoje", "quem": null}]}'
    ].join('\n');
  }

  // Confere a resposta da IA antes de usar: nada fora do formato entra na lista.
  function lerRespostaIA(valor) {
    var obj = valor;
    if (typeof valor === 'string') {
      var ini = valor.indexOf('{');
      var fim = valor.lastIndexOf('}');
      if (ini < 0 || fim <= ini) return null;
      try { obj = JSON.parse(valor.slice(ini, fim + 1)); } catch (err) { return null; }
    }
    if (!obj || typeof obj !== 'object' || typeof obj.resposta !== 'string') return null;
    var resposta = obj.resposta.replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!resposta) return null;
    var anotar = Array.isArray(obj.anotar) ? obj.anotar : [];
    anotar = anotar.filter(function (a) {
      return a && typeof a.texto === 'string' && a.texto.trim() && QUANDOS.indexOf(a.quando) >= 0;
    }).slice(0, 5).map(function (a) {
      var quem = a.quando === 'equipe' && typeof a.quem === 'string' ? limpar(a.quem) : '';
      return { texto: limpar(a.texto), quando: quem || a.quando !== 'equipe' ? a.quando : 'hoje', quem: quem || null };
    });
    return { resposta: resposta, anotar: anotar };
  }

  function aplicarIA(memoria, lida, agora) {
    var m = copiar(memoria);
    var saidas = [msg(lida.resposta)];
    if (lida.anotar.length) {
      lida.anotar.forEach(function (a) { anotar(m, agora, a.texto, a.quando, a.quem); });
      var nomes = { hoje: 'hoje', semana: 'essa semana', equipe: 'equipe' };
      saidas.push(msg('Coloquei na lista: ' + lida.anotar.map(function (a) {
        return a.texto + ' (' + (a.quando === 'equipe' ? a.quem : nomes[a.quando]) + ')';
      }).join('; ') + '.', { opcoes: [{ id: 'lista', rotulo: 'Minha lista' }, { id: 'inicio', rotulo: 'Início' }], nota: true }));
    }
    return { memoria: m, sessao: sessaoVazia(), saidas: saidas };
  }

  return {
    MENU: MENU,
    LIMITE_CARGA: LIMITE_CARGA,
    memoriaVazia: memoriaVazia,
    sessaoVazia: sessaoVazia,
    carregar: carregar,
    saudacao: saudacao,
    responder: responder,
    pendentes: pendentes,
    paraHoje: paraHoje,
    atencao: atencao,
    cargaEquipe: cargaEquipe,
    validarWhats: validarWhats,
    limpar: limpar,
    instrucoesIA: instrucoesIA,
    lerRespostaIA: lerRespostaIA,
    aplicarIA: aplicarIA,
    linkWhats: linkWhats
  };
});
