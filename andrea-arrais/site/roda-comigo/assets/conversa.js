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
    { id: 'novato', rotulo: 'Chegou gente nova' },
    { id: 'lista', rotulo: 'Minha lista' },
    { id: 'semana', rotulo: 'Minha semana' }
  ];
  var IDS_MENU = MENU.map(function (m) { return m.id; });
  var LIMITE_TEXTO = 280;
  var LIMITE_NOTAS = 300;
  var DIA = 24 * 60 * 60 * 1000;

  // ---------- Utilidades ----------

  function limpar(texto) {
    var t = String(texto == null ? '' : texto).replace(/\s+/g, ' ').trim();
    return t.length > LIMITE_TEXTO ? t.slice(0, LIMITE_TEXTO - 1).trimEnd() + '…' : t;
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
    return { versao: 1, visitas: 0, notas: [], turnos: [], fechamentos: [], novatos: [] };
  }

  // Aceita o que veio do armazenamento e descarta o que não tem o formato certo.
  function carregar(bruto) {
    var m = memoriaVazia();
    if (!bruto || typeof bruto !== 'object' || bruto.versao !== 1) return m;
    m.visitas = Number(bruto.visitas) > 0 ? Math.floor(Number(bruto.visitas)) : 0;
    ['notas', 'turnos', 'fechamentos', 'novatos'].forEach(function (k) {
      if (Array.isArray(bruto[k])) m[k] = bruto[k].filter(function (x) { return x && typeof x === 'object'; });
    });
    m.notas = m.notas.filter(function (n) {
      return typeof n.id === 'string' && typeof n.texto === 'string' && /^(hoje|semana|equipe)$/.test(n.tipo);
    });
    return m;
  }

  function sessaoVazia() {
    return { fluxo: null, passo: null, rascunho: {} };
  }

  function novoId(memoria, agora) {
    var base = agora.getTime().toString(36);
    var n = 0;
    var existe = function (id) { return memoria.notas.some(function (x) { return x.id === id; }); };
    while (existe(base + '-' + n)) n++;
    return base + '-' + n;
  }

  function pendentes(memoria, tipo) {
    return memoria.notas.filter(function (n) { return !n.feita && (!tipo || n.tipo === tipo); });
  }

  function anotar(memoria, agora, texto, tipo, quem) {
    var nota = {
      id: novoId(memoria, agora),
      texto: limpar(texto),
      tipo: tipo,
      quem: tipo === 'equipe' && quem ? limpar(quem) : null,
      feita: false,
      criada: agora.toISOString(),
      feitaEm: null
    };
    memoria.notas.push(nota);
    // Lista longa demais: some primeiro o que já foi feito há mais tempo.
    while (memoria.notas.length > LIMITE_NOTAS) {
      var i = memoria.notas.findIndex(function (n) { return n.feita; });
      memoria.notas.splice(i >= 0 ? i : 0, 1);
    }
    return nota;
  }

  function linkWhats(texto) {
    return 'https://wa.me/?text=' + encodeURIComponent(texto);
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

  function linhaNota(n) {
    return n.tipo === 'equipe' && n.quem ? n.texto + ' · ' + n.quem : n.texto;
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

  function cartaoLista(memoria) {
    var grupos = [
      { titulo: 'Pra hoje', itens: pendentes(memoria, 'hoje').map(linhaNota) },
      { titulo: 'Essa semana', itens: pendentes(memoria, 'semana').map(linhaNota) },
      { titulo: 'Com a equipe', itens: pendentes(memoria, 'equipe').map(linhaNota) }
    ].filter(function (g) { return g.itens.length; });
    return { titulo: 'Minha lista', grupos: grupos };
  }

  function saudacao(memoria) {
    var m = copiar(memoria);
    var saidas;
    if (!m.visitas) {
      saidas = [
        msg('Oi! Aqui é o Roda Comigo, um assistente de IA feito com o método da Andréa Arrais para quem gerencia loja.'),
        msg('Me manda o que está na sua cabeça que eu organizo com você: o que é pra hoje, o que fica pra semana e o que dá pra passar pra alguém da equipe.'),
        msg('Isto é um protótipo: tudo fica salvo só neste aparelho, e eu ainda não mando lembretes na hora marcada.'),
        menu('Por onde a gente começa?')
      ];
    } else {
      var hoje = pendentes(m, 'hoje').length;
      saidas = [
        msg(hoje ? 'Oi de novo! Você tem ' + plural(hoje, 'coisa', 'coisas') + ' pra hoje na lista.' : 'Oi de novo!'),
        menu()
      ];
    }
    m.visitas += 1;
    return { memoria: m, sessao: sessaoVazia(), saidas: saidas };
  }

  // ---------- Fluxos ----------

  function iniciarFluxo(id, m, agora, ctx) {
    var s = { fluxo: id, passo: null, rascunho: {} };
    var saidas = [];

    if (id === 'abrir') {
      var hoje = pendentes(m, 'hoje');
      s.passo = 'prioridade';
      if (hoje.length) {
        saidas.push(msg('Bora abrir o turno. Da sua lista, isto está pra hoje:', {
          cartao: { titulo: 'Pra hoje', grupos: [{ titulo: '', itens: hoje.map(linhaNota) }] }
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
      var abertas = pendentes(m, 'hoje');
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
      return mostrarLista(m);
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

  function mostrarLista(m) {
    var c = cartaoLista(m);
    if (!c.grupos.length) {
      return {
        memoria: m,
        sessao: sessaoVazia(),
        saidas: [msg('Sua lista está vazia. Me manda o que estiver na cabeça que eu anoto.', {
          opcoes: [{ id: 'anotar', rotulo: 'Anota e solta' }, { id: 'inicio', rotulo: 'Início' }]
        })]
      };
    }
    return {
      memoria: m,
      sessao: { fluxo: 'lista', passo: 'ver', rascunho: {} },
      saidas: [
        msg('', { cartao: c }),
        msg('Quer marcar alguma coisa como feita?', {
          opcoes: [{ id: 'marcar', rotulo: 'Marcar como feito' }, { id: 'anotar', rotulo: 'Anota e solta' }, { id: 'inicio', rotulo: 'Início' }]
        })
      ]
    };
  }

  function resumoSemana(m, agora, ctx) {
    var desde = agora.getTime() - 7 * DIA;
    var naSemana = function (iso) { var t = Date.parse(iso); return !isNaN(t) && t >= desde; };
    var turnos = m.turnos.filter(function (t) { return naSemana(t.criado); }).length;
    var feitas = m.notas.filter(function (n) { return n.feita && naSemana(n.feitaEm); }).length;
    var equipe = m.notas.filter(function (n) { return n.tipo === 'equipe' && naSemana(n.criada); }).length;
    var reconhecidos = m.fechamentos.filter(function (f) { return naSemana(f.criado) && f.reconhecer; }).length;
    var novatos = m.novatos.filter(function (n) { return naSemana(n.criado); }).length;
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
          { rotulo: 'Turnos abertos', valor: String(turnos) },
          { rotulo: 'Coisas resolvidas', valor: String(feitas) },
          { rotulo: 'Passadas pra equipe', valor: String(equipe) },
          { rotulo: 'Reconhecimentos', valor: String(reconhecidos) },
          { rotulo: 'Gente nova', valor: String(novatos) }
        ]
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

  function guardarQuando(m, s, agora, quando) {
    var texto = s.rascunho.texto;
    if (quando === 'equipe') {
      s.passo = 'quem';
      return { memoria: m, sessao: s, saidas: [msg('Pra quem da equipe?')] };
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
      if (e.tipo !== 'texto' || !e.texto) return null;
      var quem = e.texto;
      var texto = s.rascunho.texto;
      if (ehVoce(quem)) {
        anotar(m, agora, texto, 'hoje');
        return {
          memoria: m,
          sessao: { fluxo: 'anotar', passo: 'texto', rascunho: {} },
          saidas: [msg('Então fica com você: coloquei na lista de hoje.'), depoisDeAnotar()]
        };
      }
      anotar(m, agora, texto, 'equipe', quem);
      return {
        memoria: m,
        sessao: { fluxo: 'anotar', passo: 'texto', rascunho: {} },
        saidas: [
          msg('Combinado: “' + texto + '” fica com ' + quem + '.', {
            link: { rotulo: 'Avisar ' + curto(quem, 24) + ' no WhatsApp', url: linkWhats('Oi, ' + quem + '! Fica com você: ' + texto + '. Me avisa quando resolver?') }
          }),
          depoisDeAnotar()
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
      return { memoria: m, sessao: s, saidas: [msg('Quem da equipe pode cuidar disso com você?', { opcoes: [{ id: 'comigo', rotulo: 'Fica comigo' }] })] };
    }
    if (s.passo === 'com') {
      if (e.tipo === 'opcao' && e.id === 'comigo') r.com = '';
      else if (e.tipo === 'texto' && e.texto) r.com = ehVoce(e.texto) ? '' : e.texto;
      else return null;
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
        final.link = {
          rotulo: 'Mandar pra ' + curto(r.com, 24) + ' no WhatsApp',
          url: linkWhats('Oi, ' + r.com + '! Hoje o que não pode falhar é: ' + r.prioridade + '. A gente confere ' + quando + '.')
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
        var resto = pendentes(m, 'hoje');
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
        anotar(m, agora, e.texto, 'hoje');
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
      var saidas = [msg('', { cartao: { titulo: 'Fechamento de hoje', linhas: linhas } })];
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
    if (e.tipo !== 'texto' || !e.texto) return null;
    if (s.passo === 'nome') {
      r.nome = e.texto;
      s.passo = 'dupla';
      return { memoria: m, sessao: s, saidas: [msg('Quem vai ser a dupla de ' + r.nome + ' nos primeiros dias?')] };
    }
    if (s.passo === 'dupla') {
      r.dupla = e.texto;
      s.passo = 'tarefa';
      return { memoria: m, sessao: s, saidas: [msg('Qual tarefa ' + r.nome + ' já pode fazer sem ajuda desde o primeiro dia?')] };
    }
    if (s.passo === 'tarefa') {
      r.tarefa = e.texto;
      m.novatos.push({ criado: agora.toISOString(), nome: r.nome, dupla: r.dupla, tarefa: r.tarefa });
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
              url: linkWhats('Oi, ' + r.dupla + '! ' + r.nome + ' chegou e vai ficar com você nos primeiros dias. A primeira tarefa é: ' + r.tarefa + '.')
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
      if (e.id === 'continuar') return mostrarLista(m);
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

  var PASSOS = { anotar: passoAnotar, abrir: passoAbrir, fechar: passoFechar, novato: passoNovato, lista: passoLista };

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
    memoriaVazia: memoriaVazia,
    sessaoVazia: sessaoVazia,
    carregar: carregar,
    saudacao: saudacao,
    responder: responder,
    pendentes: pendentes,
    instrucoesIA: instrucoesIA,
    lerRespostaIA: lerRespostaIA,
    aplicarIA: aplicarIA,
    linkWhats: linkWhats
  };
});
