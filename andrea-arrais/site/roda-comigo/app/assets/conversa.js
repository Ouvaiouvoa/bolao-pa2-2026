/*
 * Roda Comigo: a lógica da conversa, sem tela.
 * Recebe a memória (o que fica salvo no aparelho), a sessão (em que passo a conversa
 * está) e o que a pessoa mandou; devolve a memória e a sessão novas e as mensagens
 * do assistente. Não toca em DOM, rede nem relógio: o "agora" vem de fora.
 * Funciona no navegador (window.RodaComigo) e no Node (require), para os testes.
 * Não depende de tela: o mesmo motor serve para outro canal (um número de WhatsApp,
 * por exemplo), que só precisa guardar a memória e chamar lembrar() de tempos em tempos.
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
    { id: 'planilha', rotulo: 'Ler planilha' },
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
  var LIMITE_AGENDA = 200;
  var LIMITE_LEITURAS = 20; // resumos de planilha guardados para comparar com a próxima leitura
  var LIMITE_LINHAS_PLANILHA = 2000;
  var DIA = 24 * 60 * 60 * 1000;
  var MINUTO = 60 * 1000;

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

  var NOMES_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  var CURTOS_DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

  function somarDias(d, n) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  }

  function comHora(dia, minutos) {
    return new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), Math.floor(minutos / 60), minutos % 60);
  }

  // 15h, 15h30
  function horaCurta(d) {
    return d.getHours() + 'h' + (d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : '');
  }

  // hoje, amanhã (sáb, 12/12), segunda, 14/12
  function nomeDoDia(dia, agora) {
    var dif = Math.round((inicioDoDia(dia) - inicioDoDia(agora)) / DIA);
    if (dif === 0) return 'hoje';
    if (dif === 1) return 'amanhã (' + CURTOS_DIA[dia.getDay()] + ', ' + diaCurto(dia) + ')';
    if (dif === -1) return 'ontem';
    return NOMES_DIA[dia.getDay()] + ' (' + diaCurto(dia) + ')';
  }

  // Para títulos e listas: Hoje, sex 11/12 · Amanhã, sáb 12/12 · seg 14/12
  function tituloDoDia(dia, agora) {
    var dif = Math.round((inicioDoDia(dia) - inicioDoDia(agora)) / DIA);
    var curto = CURTOS_DIA[dia.getDay()] + ' ' + diaCurto(dia);
    if (dif === 0) return 'Hoje, ' + curto;
    if (dif === 1) return 'Amanhã, ' + curto;
    if (dif === -1) return 'Ontem, ' + curto;
    return curto;
  }

  function quandoPorExtenso(d, agora) {
    return nomeDoDia(d, agora) + ' às ' + horaCurta(d);
  }

  function maiuscula(t) {
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  }

  // ---------- Entender o que a pessoa escreve (datas, horas e pedidos) ----------

  // Minúsculas e sem acento, letra por letra: o texto "dobrado" tem o mesmo tamanho do
  // original, então o que se acha num serve de posição no outro.
  function dobrar(t) {
    var out = '';
    for (var i = 0; i < t.length; i++) {
      var c = t.charAt(i);
      out += c.toLowerCase().normalize('NFD').charAt(0) || c;
    }
    return out;
  }

  var DIAS_SEM_ACENTO = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
  var MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, meia: 0.5 };
  var PERIODO_PADRAO = { cedo: 8 * 60, manha: 9 * 60, tarde: 14 * 60, noite: 19 * 60 };

  // Tira espaços e palavras de ligação que sobraram nas pontas:
  // "reunião com o fornecedor às" vira "reunião com o fornecedor".
  function aparar(t) {
    var s = String(t).replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/([,;:])[,;:]+/g, '$1').trim();
    var antes;
    do {
      antes = s;
      var m = /^(?:[,.;:!-]+|(?:e|de|pra|para|pro|no|na|as|em|que|ate|dia)\s)\s*/.exec(dobrar(s));
      if (m) s = s.slice(m[0].length);
      m = /\s*(?:[,;:.!-]+|\s(?:e|de|da|do|pra|pras|pro|pros|para|no|na|nos|nas|as|a|o|em|que|pelas|ate|dia|com))$/.exec(dobrar(s));
      if (m) s = s.slice(0, s.length - m[0].length);
      s = s.trim();
    } while (s !== antes);
    return s;
  }

  function semTrechos(texto, cortes) {
    var partes = [];
    var pos = 0;
    cortes.slice().sort(function (a, b) { return a[0] - b[0]; }).forEach(function (c) {
      partes.push(texto.slice(pos, c[0]));
      pos = c[1];
    });
    partes.push(texto.slice(pos));
    return aparar(partes.join(' '));
  }

  /*
   * Acha dia e hora num texto em português, do jeito que se fala:
   * "amanhã às 15h", "sexta", "na próxima segunda às 10", "dia 15", "15/12", "15 de dezembro",
   * "daqui a 2 horas", "em 30 minutos", "daqui meia hora", "às 3 da tarde", "meio-dia",
   * "de manhã", "à noite", "semana que vem".
   * Devolve { dia, quando, temDia, minutos, resto } ou null. "quando" só vem quando há hora;
   * "resto" é o texto sem o pedaço da data.
   */
  function lerData(texto, agora) {
    var f = dobrar(texto);
    var cortes = [];
    var hoje = inicioDoDia(agora);
    var dia = null;
    var minutos = null;
    var exato = null;
    var mesmoDia = false;
    var temDia = false;

    var livre = function (ini, fim) {
      return cortes.every(function (c) { return fim <= c[0] || ini >= c[1]; });
    };
    // Procura o padrão; "cada" confere o achado e devolve false para recusar.
    var achar = function (re, cada) {
      re.lastIndex = 0;
      var m;
      while ((m = re.exec(f))) {
        var fim = m.index + m[0].length;
        if (livre(m.index, fim) && cada(m, fim) !== false) {
          cortes.push([m.index, fim]);
          return true;
        }
        re.lastIndex = m.index + 1; // recusado: tenta de novo a partir da letra seguinte
      }
      return false;
    };

    // Daqui a N minutos, horas, dias ou semanas.
    achar(/\b(?:daqui(?:\s+a)?|em|dentro\s+de)\s+(\d{1,3}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|quinze|vinte|trinta|quarenta|meia)\s*(minutos?|mins?|horas?|hrs?|h|dias?|semanas?)\b/g, function (m) {
      var n = /^\d/.test(m[1]) ? Number(m[1]) : NUMEROS[m[1]];
      if (!n) return false;
      if (/^[mh]/.test(m[2])) {
        exato = new Date(agora.getTime() + n * (/^m/.test(m[2]) ? MINUTO : 60 * MINUTO));
        exato.setSeconds(0, 0);
        return true;
      }
      if (n !== Math.floor(n)) return false;
      dia = somarDias(hoje, n * (/^s/.test(m[2]) ? 7 : 1));
      temDia = true;
      return true;
    }) || achar(/\bdaqui\s+a\s+pouc(?:o|quinho)\b/g, function () {
      exato = new Date(agora.getTime() + 30 * MINUTO);
      exato.setSeconds(0, 0);
    });

    if (!exato && !temDia) {
      achar(/\b(depois\s+de\s+amanha|amanha|hoje)\b/g, function (m) {
        dia = somarDias(hoje, m[1] === 'hoje' ? 0 : m[1] === 'amanha' ? 1 : 2);
        temDia = true;
      });
    }

    if (!exato && !temDia) {
      achar(/\b(?:(?:na|pra|para)\s+)?(?:semana\s+que\s+vem|proxima\s+semana)\b/g, function () {
        var ate = (8 - agora.getDay()) % 7 || 7; // a segunda-feira seguinte
        dia = somarDias(hoje, ate);
        temDia = true;
      });
    }

    if (!exato && !temDia) {
      // "na sexta", "próxima segunda", "sábado que vem"; "a segunda via" e "quinta vez" não são dias.
      achar(/\b(?:(?:n[ao]s?|nest[ae]|ness[ae]|est[ae]|ess[ae]|ate|pra|para)\s+)?(?:(proxim[ao])\s+)?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:[- ]feira)?(\s+que\s+vem)?\b/g, function (m, fim) {
        var antes = f.slice(0, m.index);
        var depois = f.slice(fim);
        if (/^\s+(?:via|vez|vezes|parte|opcao|mao|chamada|colocad|lugar|serie|ano|etapa|fase|prateleira|gaveta|fileira|caixa|unidade|edicao|turma|pessoa|cliente|loja)/.test(depois)) return false;
        if (/^(?:proxim|domingo|segunda|terca|quarta|quinta|sexta|sabado)/.test(m[0]) && /(?:^|\s)(?:a|da|uma|duas|pela)\s+$/.test(antes)) return false;
        var delta = (DIAS_SEM_ACENTO.indexOf(m[2]) - agora.getDay() + 7) % 7;
        if (delta === 0) {
          if (m[1] || m[3]) delta = 7;
          else mesmoDia = true;
        }
        dia = somarDias(hoje, delta);
        temDia = true;
      });
    }

    var fixar = function (d, mes, ano) {
      if (mes < 0 || mes > 11 || d < 1) return false;
      var y = ano || agora.getFullYear();
      var data = new Date(y, mes, d);
      if (!ano && data < hoje) data = new Date(y + 1, mes, d);
      if (data.getMonth() !== mes || data.getDate() !== d) return false;
      dia = data;
      temDia = true;
      return true;
    };

    if (!exato && !temDia) {
      achar(/\b(?:(?:n?o\s+)?dia\s+)?(\d{1,2})\s+de\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/g, function (m) {
        return fixar(Number(m[1]), MESES.indexOf(m[2]), null);
      }) || achar(/\b(?:(?:n?o\s+)?dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/g, function (m) {
        var ano = m[3] ? Number(m[3].length === 2 ? '20' + m[3] : m[3]) : null;
        return fixar(Number(m[1]), Number(m[2]) - 1, ano);
      }) || achar(/\b(?:n?o\s+)?dia\s+(\d{1,2})\b/g, function (m) {
        var n = Number(m[1]);
        var data = new Date(hoje.getFullYear(), hoje.getMonth() + (n < hoje.getDate() ? 1 : 0), n);
        if (n < 1 || data.getDate() !== n) return false;
        dia = data;
        temDia = true;
      });
    }

    // Hora. "às 3" sem "da manhã" vira 15h: numa loja, 3 da manhã é raro.
    var ajustarHora = function (h, mi, fim) {
      var p = /^\s+(?:da|de)\s+(manha|tarde|noite|madrugada)\b/.exec(f.slice(fim));
      var per = p ? p[1] : null;
      if ((per === 'tarde' || per === 'noite') && h < 12) h += 12;
      else if (!per && h >= 1 && h <= 6) h += 12;
      if (h > 23 || mi > 59) return null;
      return { minutos: h * 60 + mi, extra: p ? p[0].length : 0 };
    };
    var PREFIXO = '(?:(?:(?:la\\s+)?pelas|ate\\s+as|antes\\s+das|depois\\s+das|a\\s+partir\\s+das|as|pras)\\s+)';
    var porHora = function (re, h, mi) {
      return achar(re, function (m, fim) {
        if (/(?:^|\s)(?:de|por|durante|umas|uns|mais|menos)\s+$/.test(f.slice(0, m.index))) return false; // "reunião de 2 horas" é duração
        var r = ajustarHora(h(m), mi(m), fim);
        if (!r) return false;
        minutos = r.minutos;
        if (r.extra) cortes.push([fim, fim + r.extra]);
      });
    };
    var meia = function (v) { return v === 'meia' ? 30 : v ? Number(v) : 0; };

    if (!exato) {
      achar(/\b(?:ao\s+|(?:la\s+)?pelo\s+|ate\s+o\s+)?meio[\s-]?dia\b/g, function () { minutos = 12 * 60; })
        || porHora(new RegExp('\\b' + PREFIXO + '?(\\d{1,2})(?::|h)(\\d{2})(?:\\s*(?:h|hs|hrs|horas))?\\b', 'g'),
          function (m) { return Number(m[1]); }, function (m) { return Number(m[2]); })
        || porHora(new RegExp('\\b' + PREFIXO + '?(\\d{1,2})\\s*(?:h|hs|hrs|horas?)(?:\\s+e\\s+(meia|\\d{1,2}))?\\b', 'g'),
          function (m) { return Number(m[1]); }, function (m) { return meia(m[2]); })
        || porHora(new RegExp('\\b' + PREFIXO + '(\\d{1,2})(?:\\s+e\\s+(meia|\\d{1,2}))?(?=\\s*$|\\s*[,.;:!?)]|\\s+(?:da|de|com|pra|para|na|no|em|e|que|pro|pros|pras|reuniao|ligar|falar|conferir|pagar|entregar|buscar|abrir|fechar)\\b)', 'g'),
          function (m) { return Number(m[1]); }, function (m) { return meia(m[2]); });
    }

    if (!exato && minutos === null) {
      achar(/\b(?:no\s+|ao\s+)?(?:fim|final)\s+(?:da\s+tarde|do\s+dia|do\s+expediente)\b/g, function (m) {
        minutos = /tarde/.test(m[0]) ? 17 * 60 : 18 * 60;
      }) || achar(/\b(?:de|pela|na|a|logo|bem|hoje\s+a)\s+(manha|tarde|noite|cedo)\b/g, function (m) {
        minutos = PERIODO_PADRAO[m[1]];
      }) || (temDia && achar(/\bcedo\b/g, function () { minutos = PERIODO_PADRAO.cedo; }));
    }

    var quando = null;
    if (exato) {
      quando = exato;
      dia = inicioDoDia(exato);
    } else if (minutos !== null) {
      if (mesmoDia) {
        quando = comHora(hoje, minutos);
        if (quando <= agora) quando = comHora(somarDias(hoje, 7), minutos);
      } else if (temDia) {
        quando = comHora(dia, minutos);
      } else {
        quando = comHora(hoje, minutos);
        if (quando <= agora) quando = comHora(somarDias(hoje, 1), minutos);
      }
      dia = inicioDoDia(quando);
    } else if (mesmoDia) {
      dia = somarDias(hoje, 7);
    }
    if (!dia) return null;
    return { dia: dia, quando: quando, temDia: temDia || !!exato, minutos: quando ? quando.getHours() * 60 + quando.getMinutes() : null, resto: semTrechos(texto, cortes) };
  }

  // Tira o pedido da frente: "me lembra de", "anota aí:", "marca uma", "tenho que", "preciso".
  function semPedido(texto) {
    var m = /^(?:(?:por\s+favor|pfv|pf)[\s,]+)?(?:(?:me\s+)?(?:lembrete|lembr[ae]r?|avis[ae]r?)(?:\s+(?:de\s+novo|outra\s+vez))?(?:\s+(?:de|que|pra|para|do|da))?|(?:marc|agend)(?:a|ar|e)(?:\s+(?:uma|um|a|o))?|anot(?:a|ar|e)(?:\s+ai)?(?:\s+(?:que|pra|para))?|coloc(?:a|ar|e)\s+na\s+(?:agenda|lista)(?:\s+(?:que|pra|para))?|(?:eu\s+)?tenho\s+(?:que|de)|(?:eu\s+)?tenho\s+(?:uma\s+|um\s+)?(?=reuniao|visita|entrevista|consulta|compromisso|treinamento|encontro)|(?:eu\s+)?preciso(?:\s+de)?|nao\s+(?:posso\s+)?(?:me\s+)?esquecer\s+(?:de|que))\b(?:\s*[:,-])?\s*/.exec(dobrar(texto));
    if (!m || !m[0].length) return texto;
    return aparar(texto.slice(m[0].length));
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
    return { versao: 1, visitas: 0, notas: [], turnos: [], fechamentos: [], novatos: [], equipe: [], agenda: [], leituras: [], ultimaVisita: null, dicas: {} };
  }

  // Aceita o que veio do armazenamento e descarta o que não tem o formato certo.
  function carregar(bruto) {
    var m = memoriaVazia();
    if (!bruto || typeof bruto !== 'object' || bruto.versao !== 1) return m;
    m.visitas = Number(bruto.visitas) > 0 ? Math.floor(Number(bruto.visitas)) : 0;
    ['notas', 'turnos', 'fechamentos', 'novatos', 'equipe', 'agenda'].forEach(function (k) {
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
    m.agenda = m.agenda.filter(function (a) {
      return typeof a.id === 'string' && typeof a.texto === 'string' && limpar(a.texto) && !isNaN(Date.parse(a.quando));
    }).slice(-LIMITE_AGENDA).map(function (a) {
      return {
        id: a.id,
        texto: limpar(a.texto),
        quando: new Date(a.quando).toISOString(),
        avisado: a.avisado === true,
        feito: a.feito === true,
        feitoEm: a.feito === true ? String(a.feitoEm || '') : null,
        criado: String(a.criado || '')
      };
    });
    // Das planilhas lidas fica só o resumo (nome e número de cada linha), para a próxima leitura comparar.
    if (Array.isArray(bruto.leituras)) {
      m.leituras = bruto.leituras.filter(function (l) {
        return l && typeof l === 'object' && typeof l.id === 'string' && typeof l.kpi === 'string' && typeof l.dim === 'string' &&
          isFinite(l.media) && !isNaN(Date.parse(l.quando)) && Array.isArray(l.itens);
      }).slice(-LIMITE_LEITURAS).map(function (l) {
        return {
          id: l.id,
          kpi: limpar(l.kpi),
          dim: limpar(l.dim),
          quando: new Date(l.quando).toISOString(),
          media: Number(l.media),
          pct: l.pct === true,
          moeda: l.moeda === true,
          inv: l.inv === true,
          itens: l.itens.filter(function (x) { return x && typeof x.nome === 'string' && isFinite(x.valor); }).slice(0, 60)
            .map(function (x) { return { nome: limpar(x.nome), valor: Number(x.valor) }; })
        };
      });
    }
    if (typeof bruto.ultimaVisita === 'string' && !isNaN(Date.parse(bruto.ultimaVisita))) m.ultimaVisita = bruto.ultimaVisita;
    if (bruto.dicas && typeof bruto.dicas === 'object') m.dicas = { agenda: bruto.dicas.agenda === true };
    return m;
  }

  function sessaoVazia() {
    return { fluxo: null, passo: null, rascunho: {} };
  }

  function novoId(lista, agora, prefixo) {
    var base = (prefixo || '') + agora.getTime().toString(36);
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

  // ---------- Agenda: o que tem hora marcada e pede lembrete ----------

  function marcar(memoria, agora, texto, quando) {
    var a = {
      id: novoId(memoria.agenda, agora, 'a'),
      texto: maiuscula(limpar(texto)),
      quando: quando.toISOString(),
      avisado: quando.getTime() <= agora.getTime(), // horário que já passou não toca
      feito: false,
      feitoEm: null,
      criado: agora.toISOString()
    };
    memoria.agenda.push(a);
    while (memoria.agenda.length > LIMITE_AGENDA) {
      var i = memoria.agenda.findIndex(function (x) { return x.feito; });
      memoria.agenda.splice(i >= 0 ? i : 0, 1);
    }
    return a;
  }

  // O que ainda não foi feito na agenda de um dia, por ordem de hora.
  function agendaDoDia(memoria, dia) {
    var d = inicioDoDia(dia).getTime();
    return memoria.agenda.filter(function (a) {
      return !a.feito && inicioDoDia(new Date(a.quando)).getTime() === d;
    }).sort(function (a, b) { return Date.parse(a.quando) - Date.parse(b.quando); });
  }

  function itemAgenda(a, agora, comDia) {
    var q = new Date(a.quando);
    return (comDia ? tituloDoDia(q, agora) + ', ' : '') + horaCurta(q) + ' · ' + a.texto +
      (!a.feito && q.getTime() < agora.getTime() ? ' · passou' : '');
  }

  // Link do Google Agenda já preenchido: com ele, o celular avisa mesmo com esta página fechada.
  function linkAgenda(a) {
    var dois = function (n) { return String(n).padStart(2, '0'); };
    var fmt = function (d) {
      return d.getFullYear() + dois(d.getMonth() + 1) + dois(d.getDate()) + 'T' + dois(d.getHours()) + dois(d.getMinutes()) + '00';
    };
    var ini = new Date(a.quando);
    var fim = new Date(ini.getTime() + 30 * MINUTO);
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(a.texto) +
      '&dates=' + fmt(ini) + '/' + fmt(fim) + '&details=' + encodeURIComponent('Anotado no Roda Comigo.');
  }

  // Uma nota ou um compromisso, pelo id.
  function acharItem(memoria, id) {
    var n = memoria.notas.find(function (x) { return x.id === id; });
    if (n) return { lista: 'notas', item: n };
    var a = memoria.agenda.find(function (x) { return x.id === id; });
    return a ? { lista: 'agenda', item: a } : null;
  }

  function aberto(ref) {
    return ref && (ref.lista === 'notas' ? !ref.item.feita : !ref.item.feito);
  }

  function concluir(ref, agora) {
    if (ref.lista === 'notas') {
      ref.item.feita = true;
      ref.item.feitaEm = agora.toISOString();
    } else {
      ref.item.feito = true;
      ref.item.feitoEm = agora.toISOString();
    }
  }

  function tirar(memoria, ref) {
    memoria[ref.lista] = memoria[ref.lista].filter(function (x) { return x !== ref.item; });
  }

  // Tudo o que está aberto, nota ou compromisso.
  function abertos(memoria) {
    return pendentes(memoria).map(function (n) { return { lista: 'notas', item: n }; })
      .concat(memoria.agenda.filter(function (a) { return !a.feito; }).map(function (a) { return { lista: 'agenda', item: a }; }));
  }

  // O que já dá pra marcar como feito hoje: a lista de hoje e a agenda até o fim do dia.
  function abertosAteHoje(memoria, agora) {
    var fim = somarDias(inicioDoDia(agora), 1).getTime();
    return paraHoje(memoria, agora).map(function (n) { return { lista: 'notas', item: n }; })
      .concat(memoria.agenda.filter(function (a) { return !a.feito && Date.parse(a.quando) < fim; })
        .sort(function (a, b) { return Date.parse(a.quando) - Date.parse(b.quando); })
        .map(function (a) { return { lista: 'agenda', item: a }; }));
  }

  // O que dá pra marcar na lista: todas as notas abertas e a agenda até o fim de hoje.
  function marcaveis(memoria, agora) {
    var fim = somarDias(inicioDoDia(agora), 1).getTime();
    return pendentes(memoria).concat(memoria.agenda.filter(function (a) { return !a.feito && Date.parse(a.quando) < fim; }));
  }

  // O item de que a conversa está falando: o da sessão ou o último lembrete que tocou (até 3 horas atrás).
  function recente(memoria, sessao, agora) {
    var id = sessao && sessao.rascunho && sessao.rascunho.id;
    var r = id ? acharItem(memoria, id) : null;
    if (aberto(r)) return r;
    var tocados = memoria.agenda.filter(function (a) {
      var t = Date.parse(a.quando);
      return !a.feito && a.avisado && t <= agora.getTime() && agora.getTime() - t < 3 * 60 * MINUTO;
    }).sort(function (a, b) { return Date.parse(b.quando) - Date.parse(a.quando); });
    return tocados.length ? { lista: 'agenda', item: tocados[0] } : null;
  }

  // Acha, pelas palavras, de qual item a pessoa está falando ("liguei pro João" acha "ligar pro João").
  var VAZIAS = ['o', 'a', 'os', 'as', 'um', 'uma', 'de', 'do', 'da', 'dos', 'das', 'pro', 'pra', 'pros', 'pras', 'para', 'com',
    'no', 'na', 'nos', 'nas', 'e', 'que', 'ja', 'me', 'meu', 'minha', 'ele', 'ela', 'hoje', 'amanha', 'foi', 'ta', 'esta',
    'isso', 'esse', 'essa', 'tudo', 'agora', 'em', 'ao', 'aos', 'por', 'se', 'eu', 'voce', 'la', 'aqui'];
  var SUFIXOS = ['ando', 'endo', 'indo', 'uei', 'ado', 'ada', 'ido', 'ida', 'ei', 'ou', 'ar', 'er', 'ir', 'os', 'as', 's', 'i'];

  function raizDe(p) {
    for (var i = 0; i < SUFIXOS.length; i++) {
      var suf = SUFIXOS[i];
      if (p.length - suf.length >= 3 && p.slice(-suf.length) === suf) return p.slice(0, -suf.length);
    }
    return p;
  }

  function palavrasDe(texto) {
    return dobrar(String(texto)).split(/[^a-z0-9]+/).filter(function (p) {
      return p.length >= 2 && VAZIAS.indexOf(p) < 0;
    }).map(raizDe);
  }

  function casar(texto, refs) {
    var alvo = palavrasDe(texto);
    if (!alvo.length) return [];
    var notas = refs.map(function (r) {
      var ps = palavrasDe(r.item.texto);
      var n = ps.filter(function (p) { return alvo.indexOf(p) >= 0; }).length;
      return { ref: r, n: n, fracao: ps.length ? n / ps.length : 0 };
    }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n || b.fracao - a.fracao; });
    if (!notas.length) return [];
    return notas.filter(function (x) { return x.n === notas[0].n && x.fracao === notas[0].fracao; }).map(function (x) { return x.ref; });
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
    var amanha = isoDia(somarDias(agora, 1));
    var depois = pendentes(memoria, 'hoje').filter(function (n) { return hoje.indexOf(n) < 0; });
    var agenda = memoria.agenda.filter(function (a) { return !a.feito; })
      .sort(function (a, b) { return Date.parse(a.quando) - Date.parse(b.quando); });
    var grupos = [
      { titulo: 'Agenda', itens: agenda.slice(0, 12).map(function (a) { return itemAgenda(a, agora, true); }) },
      { titulo: 'Pra hoje', itens: linhas(hoje, agora) },
      { titulo: 'Pra amanhã', itens: linhas(depois.filter(function (n) { return n.para === amanha; }), agora) },
      {
        titulo: 'Próximos dias',
        itens: depois.filter(function (n) { return n.para !== amanha; }).map(function (n) {
          return n.texto + ' · ' + tituloDoDia(diaDaNota(n), agora);
        })
      },
      { titulo: 'Essa semana', itens: linhas(pendentes(memoria, 'semana'), agora) },
      { titulo: 'Com a equipe', itens: linhas(pendentes(memoria, 'equipe'), agora) }
    ].filter(function (g) { return g.itens.length; });
    return { titulo: 'Minha lista', grupos: grupos };
  }

  // O resumo de um dia: a agenda, o que é pra esse dia e, se for hoje, o que está com a equipe.
  function cartaoDia(memoria, agora, dia) {
    var ehHoje = diasDesde(dia, agora) === 0;
    var notas = ehHoje ? paraHoje(memoria, agora) : pendentes(memoria, 'hoje').filter(function (n) { return n.para === isoDia(dia); });
    var grupos = [
      { titulo: 'Agenda', itens: agendaDoDia(memoria, dia).map(function (a) { return itemAgenda(a, agora, false); }) },
      { titulo: ehHoje ? 'Pra hoje' : 'Pra esse dia', itens: linhas(notas, agora) }
    ];
    if (ehHoje) grupos.push({ titulo: 'Com a equipe', itens: linhas(pendentes(memoria, 'equipe'), agora) });
    return { titulo: maiuscula(ehHoje || diasDesde(dia, agora) === -1 ? tituloDoDia(dia, agora) : NOMES_DIA[dia.getDay()] + ', ' + diaCurto(dia)), grupos: grupos.filter(function (g) { return g.itens.length; }) };
  }

  function mostrarDia(memoria, agora, dia, comProximos) {
    var c = cartaoDia(memoria, agora, dia);
    var ehHoje = diasDesde(dia, agora) === 0;
    if (comProximos) {
      var fim = somarDias(inicioDoDia(agora), 8).getTime();
      var amanha = somarDias(inicioDoDia(agora), 1).getTime();
      var prox = memoria.agenda.filter(function (a) {
        var t = Date.parse(a.quando);
        return !a.feito && t >= amanha && t < fim;
      }).sort(function (a, b) { return Date.parse(a.quando) - Date.parse(b.quando); });
      if (prox.length) c.grupos.push({ titulo: 'Próximos dias', itens: prox.map(function (a) { return itemAgenda(a, agora, true); }) });
    }
    if (!c.grupos.length) {
      return {
        memoria: memoria,
        sessao: sessaoVazia(),
        saidas: [msg(ehHoje ? 'Nada marcado pra hoje ainda. Me manda o que aparecer, do seu jeito, que eu organizo.' : 'Nada marcado pra ' + nomeDoDia(dia, agora) + '.')]
      };
    }
    var extra = { cartao: c };
    if (ehHoje && abertosAteHoje(memoria, agora).length) extra.opcoes = [{ id: 'marcar', rotulo: 'Marcar o que foi feito' }];
    return { memoria: memoria, sessao: sessaoVazia(), saidas: [msg('', extra)] };
  }

  // ---------- Lembretes: chamado de tempos em tempos por quem mostra a conversa ----------

  function opcoesDoLembrete(a) {
    return [
      { id: 'feito:' + a.id, rotulo: 'Feito' },
      { id: 'soneca:15:' + a.id, rotulo: 'Daqui 15 min' },
      { id: 'soneca:60:' + a.id, rotulo: 'Daqui 1 hora' },
      { id: 'soneca:amanha:' + a.id, rotulo: 'Amanhã' }
    ];
  }

  /*
   * Os compromissos cuja hora chegou e que ainda não tocaram. Devolve { memoria, saidas, sessao }:
   * saidas vazia quando não há nada; sessao, quando é um só, para "feito" ou "adia" valerem pra ele.
   */
  function lembrar(memoria, agora) {
    var m = copiar(memoria);
    var t = agora.getTime();
    var vencidos = m.agenda.filter(function (a) { return !a.feito && !a.avisado && Date.parse(a.quando) <= t; })
      .sort(function (a, b) { return Date.parse(a.quando) - Date.parse(b.quando); });
    if (!vencidos.length) return { memoria: m, saidas: [], sessao: null };
    vencidos.forEach(function (a) { a.avisado = true; });
    if (vencidos.length === 1) {
      var a = vencidos[0];
      var q = new Date(a.quando);
      var texto = t - q.getTime() <= 10 * MINUTO
        ? '⏰ Agora, ' + horaCurta(q) + ': ' + a.texto + '.'
        : '⏰ Passou da hora (' + quandoPorExtenso(q, agora) + '): ' + a.texto + '. Já foi?';
      return {
        memoria: m,
        saidas: [msg(texto, { lembrete: true, opcoes: opcoesDoLembrete(a) })],
        sessao: { fluxo: 'anotar', passo: 'ajustar', rascunho: { id: a.id } }
      };
    }
    return {
      memoria: m,
      saidas: [
        msg('⏰ Chegou a hora destes:', {
          lembrete: true,
          cartao: { titulo: 'Lembretes', grupos: [{ titulo: '', itens: vencidos.map(function (x) { return itemAgenda(x, agora, true); }) }] }
        }),
        msg('Toque no que já foi feito.', {
          opcoes: vencidos.slice(0, 5).map(function (x) { return { id: 'feito:' + x.id, rotulo: curto(x.texto) }; })
            .concat([{ id: 'continuar', rotulo: 'Depois eu vejo' }])
        })
      ],
      sessao: null
    };
  }

  function cumprimento(agora) {
    var h = agora.getHours();
    return h < 12 ? 'Bom dia!' : h < 18 ? 'Boa tarde!' : 'Boa noite!';
  }

  function oiDeNovo(m, agora) {
    var hoje = agora ? paraHoje(m, agora).length : pendentes(m, 'hoje').length;
    var t = hoje ? 'Oi de novo! Você tem ' + plural(hoje, 'coisa', 'coisas') + ' pra hoje na lista.' : 'Oi de novo!';
    if (agora) {
      var prox = agendaDoDia(m, agora).filter(function (a) { return Date.parse(a.quando) > agora.getTime(); })[0];
      if (prox) t += ' Próximo na agenda: ' + horaCurta(new Date(prox.quando)) + ', ' + prox.texto + '.';
    }
    return t;
  }

  // agora: a hora do aparelho (sem ela, a saudação não olha agenda nem atrasos).
  // No primeiro acesso do dia, mostra o dia; nos outros, só o oi e o que pede atenção.
  function saudacao(memoria, agora) {
    var m = copiar(memoria);
    agora = agora instanceof Date ? agora : null;
    var saidas;
    if (!m.visitas) {
      saidas = [
        msg('Oi! Aqui é o Roda Comigo, um assistente de IA feito com o método da Andréa Arrais para quem gerencia loja.'),
        msg('Fala comigo como numa conversa de WhatsApp: escreva do seu jeito, que eu entendo e organizo. Por exemplo: “reunião com o fornecedor amanhã às 15h”, “pede pra Ana conferir o estoque”, “fiz a vitrine” ou “o que tenho hoje?”.'),
        msg('Na hora marcada, eu te aviso aqui. Isto é um protótipo: tudo fica salvo só neste aparelho, e o aviso só aparece com esta página aberta.'),
        msg('Quer começar abrindo o turno de hoje?', {
          opcoes: [{ id: 'abrir', rotulo: 'Abrir o turno' }, { id: 'dia', rotulo: 'O que tenho hoje?' }, { id: 'ajuda', rotulo: 'Ver exemplos' }]
        })
      ];
    } else if (!agora) {
      saidas = [msg(oiDeNovo(m, null))];
    } else {
      var novoDia = !m.ultimaVisita || diasDesde(m.ultimaVisita, agora) >= 1;
      var alertas = atencao(m, agora);
      saidas = [];
      if (novoDia) {
        var c = cartaoDia(m, agora, agora);
        saidas.push(c.grupos.length
          ? msg(cumprimento(agora) + ' Seu dia:', { cartao: c })
          : msg(cumprimento(agora) + ' Nada marcado pra hoje ainda. É só me mandar o que aparecer.'));
      }
      var oi = novoDia ? '' : oiDeNovo(m, agora) + ' ';
      if (alertas.length) {
        saidas.push(msg(oi + (alertas.length === 1 ? 'Isto pede' : 'Isto aqui pede') + ' atenção:', { cartao: cartaoAtencao(alertas) }));
        saidas.push(msg('Por onde quer começar?', { opcoes: opcoesDaAtencao(alertas, 3).concat([{ id: 'inicio', rotulo: 'Outra coisa' }]) }));
      } else if (!novoDia) {
        saidas.push(msg(oi.trim()));
      }
    }
    m.visitas += 1;
    if (agora) m.ultimaVisita = agora.toISOString();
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
      saidas.push(msg('Pode mandar. Escreva do jeito que vier, uma coisa por mensagem. Se tiver dia ou hora, eu já marco.'));
    } else if (id === 'fechar') {
      var abertas = abertosAteHoje(m, agora).map(function (x) { return x.item; });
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
    } else if (id === 'planilha') {
      return pedirPlanilha(m);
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
  function opcaoGeral(m, s, e, agora) {
    if (e.id === 'marcar') return passoLista(m, { fluxo: 'lista', passo: 'ver', rascunho: {} }, e, agora);
    if (e.id === 'continuar') return { memoria: m, sessao: sessaoVazia(), saidas: [msg('Tudo bem. É só me chamar.')] };
    var ref;
    if (/^soneca:/.test(e.id)) {
      var partes = e.id.split(':');
      ref = acharItem(m, partes.slice(2).join(':'));
      if (!aberto(ref) || ref.lista !== 'agenda') return null;
      var quando;
      if (partes[1] === 'amanha') {
        var q = new Date(ref.item.quando);
        quando = comHora(somarDias(inicioDoDia(agora), 1), q.getHours() * 60 + q.getMinutes());
      } else {
        quando = new Date(agora.getTime() + Number(partes[1]) * MINUTO);
        quando.setSeconds(0, 0);
      }
      ref.item.quando = quando.toISOString();
      ref.item.avisado = false;
      return { memoria: m, sessao: sessaoDoItem(ref.item.id), saidas: [msg('Combinado: te lembro de novo ' + quandoPorExtenso(quando, agora) + '.')] };
    }
    if (/^mudar:/.test(e.id)) {
      ref = acharItem(m, e.id.slice(6));
      return aberto(ref) ? pedirQuando(m, ref.item.id) : null;
    }
    if (/^desmarcar:/.test(e.id)) {
      ref = acharItem(m, e.id.slice(10));
      return aberto(ref) ? desmarcar(m, ref) : null;
    }
    if (/^cobrar:/.test(e.id)) return cobrar(m, e.id.slice(7));
    if (/^whatsde:/.test(e.id)) {
      var p = pessoaPorId(m, e.id.slice(8));
      return p ? perguntarWhats(m, { fluxo: 'equipe', passo: 'whats', rascunho: {} }, p) : null;
    }
    if (/^feito:/.test(e.id)) {
      ref = acharItem(m, e.id.slice(6));
      if (!aberto(ref)) return null;
      concluir(ref, agora);
      var nota = ref.item;
      if (ref.lista === 'notas' && nota.tipo === 'equipe' && nota.quem) {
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
      return { memoria: m, sessao: sessaoVazia(), saidas: [msg('Feito: ' + nota.texto + '. Boa!')] };
    }
    return null;
  }

  // Conta o que aconteceu entre "de" e "ate" (em milissegundos).
  function contarPeriodo(m, de, ate) {
    var dentro = function (iso) { var t = Date.parse(iso); return !isNaN(t) && t >= de && t < ate; };
    return {
      turnos: m.turnos.filter(function (t) { return dentro(t.criado); }).length,
      feitas: m.notas.filter(function (n) { return n.feita && dentro(n.feitaEm); }).length +
        m.agenda.filter(function (a) { return a.feito && dentro(a.feitoEm); }).length,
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

  // ---------- Planilha: a leitura do HAXIS Grid, virando tarefa ----------
  // O gerente manda a planilha que já acompanha (venda, conversão, ruptura...). O motor acha a coluna de nomes
  // e a de números, monta o painel (média, ranking) e diz quem é referência, quem puxa o resultado para baixo
  // e qual é o ganho mais rápido, com as regras do HAXIS Grid. Cada sugestão vira tarefa com um toque e pode ir
  // para alguém da equipe. Da planilha fica guardado só o resumo, para a próxima leitura mostrar se o número mexeu.

  var LIMITE_BARRAS = 12;
  var NOME_PCT = /%|percent|taxa|conv|ating|particip|identif|margem|share|cobertura|ades|aderen|eficien|indice/;
  var NOME_MOEDA = /r\$|reais|venda|fatur|receita|valor|ticket|lucro|custo|despesa|tkm/;
  var NOME_INVERTIDO = /ruptura|atraso|perda|quebra|falta|custo|despesa|devoluc|cancel|reclama|absente|turnover|rotatividade|erro|desvio|vencid|espera|fila|estorno/;
  var NOME_CODIGO = /^(?:n[oº°.]?\s*|num(?:ero)?\s*(?:d[ae]\s*)?)?(?:loja|filial|unidade|cod(?:igo)?|id|matricula|cpf|cnpj|telefone|celular|cep|ano|mes|dia|data|semana|ordem|posicao|rank(?:ing)?)\b/;
  var NOME_DIMENSAO = /loja|filial|gerente|vendedor|colaborador|atendente|nome|setor|equipe|unidade|regiao|regional|time|pessoa|funcionario|consultor|balconista|farmaceutic|caixa|categoria|produto|turno|praca|cidade/;
  var LINHA_TOTAL = /^(?:total|totais|soma|geral|media|subtotal|consolidado)\b/;

  // "R$ 1.234,56", "12,5%", "1.200", "0.125" ou número: devolve { n, pct } ou null.
  function lerNumero(v) {
    if (typeof v === 'number') return isFinite(v) ? { n: v, pct: false } : null;
    var t = String(v == null ? '' : v).trim();
    if (!t) return null;
    var pct = /%$/.test(t);
    var negativo = /^\(.*\)$/.test(t);
    t = t.replace(/^\((.*)\)$/, '$1').replace(/r\$|%|\s/gi, '');
    if (/^-/.test(t)) { negativo = !negativo; t = t.slice(1); }
    if (!/^[\d.,]+$/.test(t) || !/\d/.test(t)) return null;
    var ponto = t.lastIndexOf('.');
    var virgula = t.lastIndexOf(',');
    if (ponto >= 0 && virgula >= 0) {
      t = ponto > virgula ? t.replace(/,/g, '') : t.replace(/\./g, '').replace(',', '.');
    } else if (virgula >= 0) {
      t = /^[1-9]\d{0,2}(?:,\d{3}){2,}$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.');
    } else if (ponto >= 0 && /^[1-9]\d{0,2}(?:\.\d{3})+$/.test(t)) {
      t = t.replace(/\./g, '');
    }
    if ((t.match(/\./g) || []).length > 1) return null;
    var n = Number(t);
    if (!isFinite(n)) return null;
    return { n: negativo ? -n : n, pct: pct };
  }

  function numeroBR(n, casas) {
    var p = Math.abs(n).toFixed(casas).split('.');
    var inteiro = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    var zero = Number(Math.abs(n).toFixed(casas)) === 0;
    return (n < 0 && !zero ? '-' : '') + inteiro + (p[1] ? ',' + p[1] : '');
  }

  function formatarValor(a, n) {
    if (a.pct) return numeroBR(n, 1) + '%';
    var abs = Math.abs(n);
    if (a.moeda) return 'R$ ' + numeroBR(n, abs < 100 && abs !== Math.round(abs) ? 2 : 0);
    return numeroBR(n, abs >= 100 || abs === Math.round(abs) ? 0 : abs >= 10 ? 1 : 2);
  }

  // Quanto falta (ou sobra) até a média: em pontos, para porcentagem; em %, para o resto.
  function distancia(a, valor) {
    var d = valor - a.media;
    if (Math.abs(d) < 1e-9) return 'na média';
    var lado = d > 0 ? 'acima da média' : 'abaixo da média';
    if (a.pct) return numeroBR(Math.abs(d), 1) + ' pp ' + lado;
    var rel = a.media ? Math.abs(d / a.media) * 100 : 0;
    return numeroBR(rel, rel >= 1 ? 0 : 1) + '% ' + lado;
  }

  function quantoFalta(a, valor) {
    var d = Math.abs(valor - a.media);
    return a.pct ? numeroBR(d, 1) + ' pp' : formatarValor(a, d);
  }

  function letraColuna(i) {
    return i < 26 ? String.fromCharCode(65 + i) : String(i + 1);
  }

  // Acha a linha de títulos e descreve cada coluna: número ou texto, porcentagem, dinheiro, "menor é melhor".
  function montarTabela(linhas) {
    var cab = -1;
    for (var i = 0; i < Math.min(linhas.length, 20); i++) {
      var cheias = linhas[i].filter(function (c) { return c !== '' && c != null; });
      var textos = cheias.filter(function (c) { return lerNumero(c) === null; }).length;
      if (cheias.length >= 2 && textos >= Math.ceil(cheias.length / 2)) { cab = i; break; }
    }
    if (cab < 0) return null;
    var titulos = linhas[cab];
    var dados = linhas.slice(cab + 1, cab + 1 + LIMITE_LINHAS_PLANILHA);
    var largura = dados.reduce(function (w, l) { return Math.max(w, l.length); }, titulos.length);
    var colunas = [];
    for (var c = 0; c < largura; c++) {
      var nome = limpar(titulos[c] == null ? '' : String(titulos[c])) || 'Coluna ' + letraColuna(c);
      var f = dobrar(nome);
      var cheios = 0;
      var nums = [];
      var comPct = false;
      var comReal = false;
      var distintos = {};
      for (var k = 0; k < dados.length; k++) {
        var v = dados[k][c];
        if (v === '' || v == null) continue;
        cheios++;
        var x = lerNumero(v);
        if (x) {
          nums.push(x.n);
          if (x.pct) comPct = true;
        }
        if (typeof v === 'string' && /r\$/i.test(v)) comReal = true;
        distintos[String(v)] = true;
      }
      if (!cheios) continue;
      var numerica = nums.length >= Math.ceil(cheios * 0.7);
      var maior = nums.reduce(function (m, n) { return Math.max(m, Math.abs(n)); }, 0);
      var pct = false;
      var escala = 1;
      if (numerica && comPct) pct = true;
      else if (numerica && NOME_PCT.test(f) && !/r\$/.test(f) && !comReal) {
        if (maior <= 1.5) { pct = true; escala = 100; } else if (maior <= 100) pct = true;
      }
      colunas.push({
        i: c,
        nome: curto(nome, 40),
        numerica: numerica,
        pct: pct,
        escala: escala,
        moeda: numerica && !pct && (comReal || NOME_MOEDA.test(f)),
        invertida: NOME_INVERTIDO.test(f),
        codigo: numerica && NOME_CODIGO.test(f),
        distintos: Object.keys(distintos).length
      });
    }
    return { colunas: colunas, dados: dados };
  }

  function colunaPorIndice(tab, i) {
    return tab.colunas.filter(function (c) { return c.i === i; })[0] || null;
  }

  // A coluna de nomes: loja, pessoa, setor. Na falta de texto, o código da loja serve.
  function escolherDimensao(tab) {
    var boa = function (c) { return c.distintos >= 2 && c.distintos <= 80; };
    var textos = tab.colunas.filter(function (c) { return !c.numerica && boa(c); });
    var preferidas = textos.filter(function (c) { return NOME_DIMENSAO.test(dobrar(c.nome)); });
    // Com um nome só, a coluna ainda serve: a análise pede pelo menos dois e diz isso.
    return preferidas[0] || textos[0] || tab.colunas.filter(function (c) { return c.codigo && boa(c); })[0] ||
      tab.colunas.filter(function (c) { return !c.numerica; })[0] || null;
  }

  function metricas(tab, dim) {
    return tab.colunas.filter(function (c) { return c.numerica && !c.codigo && (!dim || c.i !== dim.i); });
  }

  // As regras do HAXIS Grid: média do grupo, quem é referência, quem puxa para baixo, o ganho mais rápido
  // (o mais perto da média entre os que estão abaixo dela) e, em porcentagem, até onde a média sobe se
  // todo mundo abaixo chegar nela. Porcentagem compara pela média de cada nome; o resto, pela soma.
  function analisarPlanilha(tab, dimI, metI, inv) {
    var col = colunaPorIndice(tab, metI);
    var dim = colunaPorIndice(tab, dimI);
    if (!col || !dim) return null;
    var grupos = {};
    var ordem = [];
    var usadas = 0;
    tab.dados.forEach(function (l) {
      var nome = limpar(l[dimI] == null ? '' : String(l[dimI]));
      if (!nome || LINHA_TOTAL.test(dobrar(nome))) return;
      var x = lerNumero(l[metI]);
      if (!x) return;
      usadas++;
      if (!grupos[nome]) { grupos[nome] = []; ordem.push(nome); }
      grupos[nome].push(x.n * col.escala);
    });
    if (ordem.length < 2) return null;
    var itens = ordem.map(function (nome) {
      var v = grupos[nome];
      var soma = v.reduce(function (s, n) { return s + n; }, 0);
      return { nome: curto(nome, 60), valor: col.pct ? soma / v.length : soma };
    });
    itens.sort(function (x, y) { return inv ? x.valor - y.valor : y.valor - x.valor; });
    var total = itens.reduce(function (s, x) { return s + x.valor; }, 0);
    var media = total / itens.length;
    var melhorQue = function (v) { return inv ? v < media - 1e-9 : v > media + 1e-9; };
    var piorQue = function (v) { return inv ? v > media + 1e-9 : v < media - 1e-9; };
    var abaixo = itens.filter(function (x) { return piorQue(x.valor); });
    var alvo = abaixo.slice().sort(function (x, y) { return Math.abs(x.valor - media) - Math.abs(y.valor - media); })[0] || null;
    var desvio = Math.sqrt(itens.reduce(function (s, x) { return s + Math.pow(x.valor - media, 2); }, 0) / itens.length);
    var cv = media ? desvio / Math.abs(media) : 0;
    var a = {
      kpi: col.nome,
      dim: dim.nome,
      pct: col.pct,
      moeda: col.moeda,
      inv: !!inv,
      linhas: usadas,
      itens: itens,
      media: media,
      melhor: itens[0],
      pior: itens[itens.length - 1],
      alvo: alvo,
      melhores: itens.filter(function (x) { return melhorQue(x.valor); }).length,
      abaixo: abaixo.length,
      amplitude: Math.abs(itens[0].valor - itens[itens.length - 1].valor),
      consistencia: cv < 0.10 ? 'resultado parelho' : cv < 0.25 ? 'diferença moderada' : 'diferença grande',
      novaMedia: null,
      topo: null
    };
    a.tomDe = function (v) { return melhorQue(v) ? 'bom' : piorQue(v) ? 'ruim' : 'neutro'; };
    if (col.pct && abaixo.length) {
      a.novaMedia = itens.reduce(function (s, x) {
        return s + (inv ? Math.min(x.valor, media) : Math.max(x.valor, media));
      }, 0) / itens.length;
    }
    if (!col.pct && !inv && itens.every(function (x) { return x.valor >= 0; }) && total > 0 && itens.length >= 5) {
      var n = Math.max(1, Math.ceil(itens.length * 0.2));
      var parte = itens.slice(0, n).reduce(function (s, x) { return s + x.valor; }, 0);
      a.topo = { n: n, parte: parte / total * 100 };
    }
    return a;
  }

  function chaveLeitura(l) {
    return chaveNome(l.kpi) + '|' + chaveNome(l.dim);
  }

  function leituraAnterior(m, a, id) {
    var k = chaveLeitura(a);
    var antes = m.leituras.filter(function (l) { return l.id !== id && chaveLeitura(l) === k; });
    return antes.length ? antes[antes.length - 1] : null;
  }

  function guardarLeitura(m, a, id, agora) {
    var k = chaveLeitura(a);
    m.leituras = m.leituras.filter(function (l) { return !(l.id === id && chaveLeitura(l) === k); });
    m.leituras.push({
      id: id, kpi: a.kpi, dim: a.dim, quando: agora.toISOString(), media: a.media, pct: a.pct, moeda: a.moeda, inv: a.inv,
      itens: a.itens.slice(0, 60).map(function (x) { return { nome: x.nome, valor: x.valor }; })
    });
    while (m.leituras.length > LIMITE_LEITURAS) m.leituras.shift();
  }

  function desdeAnterior(a, ant) {
    var d = a.media - ant.media;
    var dia = diaCurto(new Date(ant.quando));
    if (Math.abs(d) < 1e-9) return { texto: 'igual à leitura de ' + dia, tom: 'neutro', seta: '=' };
    var melhorou = a.inv ? d < 0 : d > 0;
    var quanto = a.pct ? numeroBR(Math.abs(d), 1) + ' pp' : formatarValor(a, Math.abs(d));
    return { texto: quanto + (d > 0 ? ' a mais' : ' a menos') + ' que na leitura de ' + dia, tom: melhorou ? 'bom' : 'ruim', seta: d > 0 ? '↑' : '↓' };
  }

  function cartaoPainel(a, ant) {
    var maior = a.itens.reduce(function (mx, x) { return Math.max(mx, Math.abs(x.valor)); }, 0) || 1;
    var mostrar = a.itens;
    var meio = 0;
    if (mostrar.length > LIMITE_BARRAS) {
      meio = mostrar.length - LIMITE_BARRAS;
      mostrar = mostrar.slice(0, LIMITE_BARRAS / 2).concat(mostrar.slice(-LIMITE_BARRAS / 2));
    }
    var leitor = { bom: 'melhor que a média', ruim: 'pior que a média', neutro: 'na média' };
    var barras = mostrar.map(function (x) {
      var tom = a.tomDe(x.valor);
      return { rotulo: curto(x.nome, 26), valor: formatarValor(a, x.valor), fracao: Math.round(Math.abs(x.valor) / maior * 1000) / 1000, tom: tom, leitor: leitor[tom] };
    });
    if (meio) barras.splice(LIMITE_BARRAS / 2, 0, { meio: true, rotulo: 'mais ' + meio + ' no meio da lista' });
    var media = { rotulo: 'Média', valor: formatarValor(a, a.media) };
    if (ant) media.contexto = desdeAnterior(a, ant);
    return {
      titulo: a.kpi + ' por ' + a.dim,
      linhas: [
        media,
        { rotulo: 'Melhores que a média', valor: a.melhores + ' de ' + a.itens.length },
        { rotulo: 'Do 1º ao último', valor: (a.pct ? numeroBR(a.amplitude, 1) + ' pp' : formatarValor(a, a.amplitude)) + ', ' + a.consistencia }
      ],
      barras: barras
    };
  }

  function leituraPlanilha(a, ant) {
    var itens = [];
    itens.push(a.melhor.nome + ' é a referência: ' + formatarValor(a, a.melhor.valor) + ', ' + distancia(a, a.melhor.valor) + '.');
    itens.push(a.pior.nome + ' puxa o resultado para baixo: ' + formatarValor(a, a.pior.valor) + ', ' + distancia(a, a.pior.valor) + '.');
    if (a.alvo && a.alvo.nome !== a.pior.nome) {
      itens.push(a.alvo.nome + ' está a ' + quantoFalta(a, a.alvo.valor) + ' da média: é o ganho mais rápido.');
    }
    if (a.novaMedia != null) itens.push('Se quem está pior que a média chegar nela, a média geral vai para ' + formatarValor(a, a.novaMedia) + '.');
    if (a.topo) {
      itens.push((a.topo.n === 1 ? 'O primeiro faz ' : 'Os ' + a.topo.n + ' primeiros fazem ') + numeroBR(a.topo.parte, 0) + '% do total' +
        (a.topo.parte >= 70 ? ': se um deles cair, o total sente.' : '.'));
    }
    if (ant) {
      var antes = {};
      ant.itens.forEach(function (x) { antes[chaveNome(x.nome)] = x.valor; });
      var juntos = 0;
      var melhoraram = 0;
      a.itens.forEach(function (x) {
        var k = chaveNome(x.nome);
        if (!Object.prototype.hasOwnProperty.call(antes, k)) return;
        juntos++;
        var d = x.valor - antes[k];
        if (a.inv ? d < -1e-9 : d > 1e-9) melhoraram++;
      });
      if (juntos) {
        itens.push('Desde a leitura de ' + diaCurto(new Date(ant.quando)) + ', ' + melhoraram + ' de ' + juntos + ' ' +
          (melhoraram === 1 ? 'melhorou' : 'melhoraram') + '.');
      }
    }
    return itens;
  }

  // As tarefas que a leitura sugere. Cada uma vira nota com um toque.
  function textoAcao(a, acao) {
    if (acao === 'trava') {
      return { tipo: 'hoje', texto: 'Entender o que trava ' + a.pior.nome + ' em ' + a.kpi + ' (' + formatarValor(a, a.pior.valor) + ', ' + distancia(a, a.pior.valor) + ')' };
    }
    if (acao === 'foco') {
      return { tipo: 'semana', texto: 'Acompanhar ' + a.alvo.nome + ' em ' + a.kpi + ': está a ' + quantoFalta(a, a.alvo.valor) + ' da média' };
    }
    return { tipo: 'semana', texto: 'Ver com ' + a.melhor.nome + ' o que faz diferente em ' + a.kpi + ' e levar para o resto' };
  }

  function acoesPlanilha(a, feitas) {
    var o = [];
    if (feitas.indexOf('trava') < 0) o.push({ id: 'pl:trava', rotulo: 'Entender o que trava ' + curto(a.pior.nome, 18) });
    if (a.alvo && a.alvo.nome !== a.pior.nome && feitas.indexOf('foco') < 0) o.push({ id: 'pl:foco', rotulo: 'Acompanhar ' + curto(a.alvo.nome, 18) });
    if (feitas.indexOf('pratica') < 0) o.push({ id: 'pl:pratica', rotulo: 'Levar a prática de ' + curto(a.melhor.nome, 18) });
    return o;
  }

  function opcoesPlanilha(a, r) {
    var outras = metricas(r.tabela, colunaPorIndice(r.tabela, r.dim)).filter(function (c) { return c.i !== r.met; }).slice(0, 2);
    return acoesPlanilha(a, r.feitas || [])
      .concat([{ id: 'pl:whats', rotulo: 'Resumo pro WhatsApp' }])
      .concat(outras.map(function (c) { return { id: 'pl:col:' + c.i, rotulo: 'Ver ' + curto(c.nome, 22) }; }))
      .concat([{ id: 'pl:inverter', rotulo: a.inv ? 'Aqui maior é melhor' : 'Aqui menor é melhor' }]);
  }

  function resumoPlanilha(a, agora) {
    var l = [
      'Leitura de ' + a.kpi + ' por ' + a.dim + ' (' + diaCurto(agora) + ')',
      'Média: ' + formatarValor(a, a.media),
      'Referência: ' + a.melhor.nome + ' (' + formatarValor(a, a.melhor.valor) + ')',
      'Puxa para baixo: ' + a.pior.nome + ' (' + formatarValor(a, a.pior.valor) + ')'
    ];
    if (a.alvo && a.alvo.nome !== a.pior.nome) l.push('Ganho mais rápido: ' + a.alvo.nome + ', a ' + quantoFalta(a, a.alvo.valor) + ' da média');
    l.push('Esta semana: entender o que trava ' + a.pior.nome + ' e levar a prática de ' + a.melhor.nome + ' para o resto.');
    return l.join('\n');
  }

  function pedirPlanilha(m, aviso) {
    return {
      memoria: m,
      sessao: { fluxo: 'planilha', passo: 'arquivo', rascunho: {} },
      saidas: [msg(aviso || 'Manda a planilha que você já acompanha: venda, conversão, ruptura, por loja, por pessoa ou por setor. Pode ser .xlsx ou .csv. Eu leio aqui no aparelho, monto o painel e digo por onde começar.', {
        opcoes: [{ id: 'arquivo', rotulo: 'Escolher a planilha', arquivo: true }, { id: 'inicio', rotulo: 'Início' }]
      })]
    };
  }

  function mostrarPainel(m, s, agora, primeira) {
    var r = s.rascunho;
    var a = analisarPlanilha(r.tabela, r.dim, r.met, r.inv);
    if (!a) {
      var col = colunaPorIndice(r.tabela, r.met);
      return pedirPlanilha(m, 'Preciso de pelo menos dois nomes com número em “' + (col ? col.nome : 'uma coluna') + '” para comparar. Confere a planilha e mande de novo.');
    }
    var ant = leituraAnterior(m, a, r.leitura);
    guardarLeitura(m, a, r.leitura, agora);
    return {
      memoria: m,
      sessao: s,
      saidas: [
        msg((primeira ? 'Li “' + r.nome + '” aqui no aparelho, ela não sai dele. ' : '') + 'Este é o painel de ' + a.kpi + ' por ' + a.dim + ':', { cartao: cartaoPainel(a, ant) }),
        msg('', { cartao: { titulo: 'O que a planilha diz', grupos: [{ titulo: '', itens: leituraPlanilha(a, ant) }] } }),
        msg('Quer virar tarefa? Toque numa ação. Depois dá pra passar pra alguém da equipe.', { opcoes: opcoesPlanilha(a, r) })
      ]
    };
  }

  var ERROS_PLANILHA = {
    xls: 'Esse arquivo é .xls, o formato antigo do Excel. Abra no Excel, salve como .xlsx ou .csv e mande de novo.',
    grande: 'A planilha passa de 8 MB. Salve só a aba que importa, em .xlsx ou .csv, e mande de novo.',
    vazia: 'A planilha veio vazia. Confere se a aba com os números é a primeira e mande de novo.',
    formato: 'Não consegui ler esse arquivo. Mande em .xlsx ou .csv.'
  };

  // entrada: { tipo: 'planilha', nome, linhas } (lida pela tela) ou { tipo: 'planilha', erro }.
  function receberPlanilha(m, entrada, agora) {
    if (entrada.erro || !Array.isArray(entrada.linhas)) return pedirPlanilha(m, ERROS_PLANILHA[entrada.erro] || ERROS_PLANILHA.formato);
    var linhas = entrada.linhas.filter(Array.isArray).slice(0, LIMITE_LINHAS_PLANILHA + 20).map(function (l) {
      return l.slice(0, 40).map(function (c) {
        return typeof c === 'number' ? (isFinite(c) ? c : '') : limpar(c == null ? '' : String(c)).slice(0, 120);
      });
    });
    var tab = montarTabela(linhas);
    if (!tab) return pedirPlanilha(m, 'Não achei a linha de títulos. A primeira linha com texto precisa ter o nome de cada coluna, por exemplo: Loja, Venda, Conversão.');
    var dim = escolherDimensao(tab);
    if (!dim) return pedirPlanilha(m, 'Não achei uma coluna de nomes para comparar: loja, pessoa ou setor. Confere a planilha e mande de novo.');
    var mets = metricas(tab, dim);
    if (!mets.length) return pedirPlanilha(m, 'Não achei uma coluna de números para comparar. Confere a planilha e mande de novo.');
    var s = {
      fluxo: 'planilha',
      passo: 'ver',
      rascunho: {
        nome: curto(limpar(entrada.nome || 'planilha'), 60),
        tabela: tab,
        dim: dim.i,
        met: mets[0].i,
        inv: mets[0].invertida,
        leitura: novoId(m.leituras, agora, 'l'),
        feitas: [],
        ultima: null
      }
    };
    return mostrarPainel(m, s, agora, true);
  }

  function passoPlanilha(m, s, e, agora) {
    var r = s.rascunho || {};
    if (e.tipo !== 'opcao') return null;
    if (e.id === 'arquivo') return pedirPlanilha(m);
    if (!r.tabela) return null;
    if (/^quando:/.test(e.id) && r.ultima) return passoAnotar(m, sessaoDoItem(r.ultima), e, agora);
    if (/^pl:col:\d+$/.test(e.id)) {
      var col = colunaPorIndice(r.tabela, Number(e.id.slice(7)));
      if (!col || !col.numerica || col.i === r.dim) return null;
      r.met = col.i;
      r.inv = col.invertida;
      r.feitas = [];
      r.ultima = null;
      return mostrarPainel(m, s, agora, false);
    }
    if (e.id === 'pl:inverter') {
      r.inv = !r.inv;
      r.feitas = [];
      r.ultima = null;
      return mostrarPainel(m, s, agora, false);
    }
    var a = analisarPlanilha(r.tabela, r.dim, r.met, r.inv);
    if (!a) return null;
    if (e.id === 'pl:whats') {
      return {
        memoria: m,
        sessao: s,
        saidas: [msg('Pronto pra mandar pra equipe ou pra quem acompanha a loja:', {
          link: { rotulo: 'Mandar o resumo no WhatsApp', url: linkWhats(resumoPlanilha(a, agora)) },
          opcoes: acoesPlanilha(a, r.feitas).concat([{ id: 'inicio', rotulo: 'Início' }])
        })]
      };
    }
    var acao = { 'pl:trava': 'trava', 'pl:foco': 'foco', 'pl:pratica': 'pratica' }[e.id];
    if (!acao || (acao === 'foco' && !a.alvo)) return null;
    var t = textoAcao(a, acao);
    var nota = anotar(m, agora, t.texto, t.tipo, null);
    if (r.feitas.indexOf(acao) < 0) r.feitas.push(acao);
    r.ultima = nota.id;
    return {
      memoria: m,
      sessao: s,
      saidas: [msg('Anotei ' + ondeFicou(nota, agora) + ': ' + nota.texto + '.', {
        nota: true,
        opcoes: [{ id: 'quando:equipe', rotulo: 'Passar pra alguém' }].concat(acoesPlanilha(a, r.feitas)).concat([{ id: 'lista', rotulo: 'Minha lista' }])
      })]
    };
  }

  // ---------- Anotar, marcar e ajustar ----------

  function sessaoDoItem(id) {
    return { fluxo: 'anotar', passo: 'ajustar', rascunho: { id: id } };
  }

  function ondeFicou(nota, agora) {
    if (nota.tipo === 'semana') return 'pra essa semana';
    var d = lerDia(nota.para);
    return d && d > inicioDoDia(agora) ? 'pra ' + nomeDoDia(d, agora) : 'pra hoje';
  }

  function opcoesDeAjuste(nota, agora) {
    var amanha = isoDia(somarDias(agora, 1));
    var o = [];
    if (nota.tipo !== 'hoje' || (nota.para && lerDia(nota.para) > inicioDoDia(agora))) o.push({ id: 'quando:hoje', rotulo: 'Hoje' });
    if (!(nota.tipo === 'hoje' && nota.para === amanha)) o.push({ id: 'quando:amanha', rotulo: 'Amanhã' });
    if (nota.tipo !== 'semana') o.push({ id: 'quando:semana', rotulo: 'Essa semana' });
    o.push({ id: 'quando:hora', rotulo: 'Pôr horário' });
    o.push({ id: 'quando:equipe', rotulo: 'Passar pra alguém' });
    return o;
  }

  function respostaNota(m, nota, agora, inicio) {
    return {
      memoria: m,
      sessao: sessaoDoItem(nota.id),
      saidas: [msg((inicio || 'Anotei') + ' ' + ondeFicou(nota, agora) + ': ' + nota.texto + '.', { opcoes: opcoesDeAjuste(nota, agora) })]
    };
  }

  function respostaAgenda(m, a, agora, inicio) {
    var q = new Date(a.quando);
    var passou = q.getTime() <= agora.getTime();
    var saidas = [msg((inicio || 'Marquei') + ': ' + a.texto + ', ' + quandoPorExtenso(q, agora) + '.' +
      (passou ? ' Esse horário já passou, então não vou avisar.' : ' Te aviso aqui na hora.'), {
      link: { rotulo: 'Pôr na Agenda Google', url: linkAgenda(a) },
      opcoes: [{ id: 'mudar:' + a.id, rotulo: 'Mudar o horário' }, { id: 'desmarcar:' + a.id, rotulo: 'Desmarcar' }]
    })];
    if (!passou && !m.dicas.agenda) {
      m.dicas.agenda = true;
      saidas.push(msg('Neste protótipo eu só consigo avisar com esta página aberta. Pra garantir o lembrete com o celular bloqueado, toque em “Pôr na Agenda Google”.', { nota: true }));
    }
    return { memoria: m, sessao: sessaoDoItem(a.id), saidas: saidas };
  }

  function respostaEquipe(m, nota) {
    var pessoa = acharPessoa(m, nota.quem);
    var extra = {
      link: {
        rotulo: 'Avisar ' + curto(nota.quem, 24) + ' no WhatsApp',
        url: linkWhats('Oi, ' + nota.quem + '! Fica com você: ' + nota.texto + '. Me avisa quando resolver?', pessoa && pessoa.whats)
      }
    };
    if (pessoa && !pessoa.whats) extra.opcoes = [{ id: 'whatsde:' + pessoa.id, rotulo: 'Salvar WhatsApp de ' + curto(pessoa.nome, 16) }];
    return { memoria: m, sessao: sessaoVazia(), saidas: [msg('Combinado: “' + nota.texto + '” fica com ' + nota.quem + '.', extra)] };
  }

  // Um item (nota ou compromisso) muda de dia, de hora, vai pra semana ou pra alguém.
  function paraNota(m, ref, agora, tipo, para) {
    var nota;
    if (ref.lista === 'notas') {
      nota = ref.item;
      nota.tipo = tipo;
      nota.quem = null;
      if (para && para !== isoDia(agora)) nota.para = para;
      else delete nota.para;
    } else {
      tirar(m, ref);
      nota = anotar(m, agora, ref.item.texto, tipo, null, para && para !== isoDia(agora) ? { para: para } : null);
    }
    return respostaNota(m, nota, agora, 'Combinado, fica');
  }

  function paraAgenda(m, ref, agora, quando) {
    if (ref.lista === 'agenda') {
      ref.item.quando = quando.toISOString();
      ref.item.avisado = quando.getTime() <= agora.getTime();
      return respostaAgenda(m, ref.item, agora, 'Mudei');
    }
    tirar(m, ref);
    return respostaAgenda(m, marcar(m, agora, ref.item.texto, quando), agora, 'Marquei');
  }

  function passarPara(m, ref, agora, quem) {
    if (ehVoce(quem)) {
      if (ref.lista === 'notas') {
        ref.item.tipo = 'hoje';
        ref.item.quem = null;
      }
      return { memoria: m, sessao: sessaoVazia(), saidas: [msg('Então fica com você: ' + (ref.lista === 'notas' ? 'coloquei na lista de hoje.' : 'continua na sua agenda.'))] };
    }
    var texto = ref.lista === 'agenda' ? ref.item.texto + ' (' + quandoPorExtenso(new Date(ref.item.quando), agora) + ')' : ref.item.texto;
    var nota;
    if (ref.lista === 'notas') {
      nota = ref.item;
      nota.tipo = 'equipe';
      nota.quem = limpar(quem);
      delete nota.para;
      garantirPessoa(m, nota.quem, agora);
    } else {
      tirar(m, ref);
      nota = anotar(m, agora, texto, 'equipe', quem);
    }
    return respostaEquipe(m, nota);
  }

  // Aplica uma data lida a um item: com hora vira compromisso; só o dia, a nota passa pra esse dia
  // (o compromisso muda de dia e fica na mesma hora).
  function aplicarData(m, ref, agora, d) {
    if (d.quando) {
      var quando = d.quando;
      // "às 16h" para uma nota de outro dia: a hora vale no dia da nota.
      if (!d.temDia && ref.lista === 'notas' && ref.item.para && lerDia(ref.item.para) > inicioDoDia(agora)) {
        quando = comHora(lerDia(ref.item.para), d.minutos);
      }
      return paraAgenda(m, ref, agora, quando);
    }
    if (ref.lista === 'agenda') {
      var q = new Date(ref.item.quando);
      return paraAgenda(m, ref, agora, comHora(d.dia, q.getHours() * 60 + q.getMinutes()));
    }
    return paraNota(m, ref, agora, 'hoje', isoDia(d.dia));
  }

  // Palavras que só ajustam o último item: "deixa pra essa semana", "passa pra alguém", "pra Ana".
  var AJUSTE = ['deixa', 'deixar', 'fica', 'ficar', 'pode', 'pra', 'para', 'pro', 'e', 'isso', 'essa', 'esta', 'nessa', 'nesta',
    'semana', 'hoje', 'agora', 'ja', 'melhor', 'passa', 'passar', 'delega', 'delegar', 'equipe', 'alguem', 'na', 'no', 'o', 'a',
    'bota', 'coloca', 'poe', 'muda', 'mudar', 'joga', 'entao', 'com', 'ai', 'mesmo', 'mesma'];

  function lerAjuste(m, texto, agora) {
    var d = lerData(texto, agora);
    var resto = d ? d.resto : texto;
    var palavras = dobrar(resto).split(/[^a-z0-9]+/).filter(Boolean);
    var sobra = palavras.filter(function (p) { return AJUSTE.indexOf(p) < 0; });
    if (!sobra.length) {
      if (d) return { data: d };
      if (palavras.indexOf('semana') >= 0) return { semana: true };
      if (palavras.some(function (p) { return /^(equipe|alguem|passa|passar|delega|delegar)$/.test(p); })) return { equipe: true };
      if (palavras.some(function (p) { return /^(hoje|agora|ja)$/.test(p); })) return { hoje: true };
      return null;
    }
    if (!d && sobra.length === 1 && palavras.some(function (p) { return /^(passa|passar|delega|delegar|pra|para|pro|com)$/.test(p); })) {
      var nome = resto.split(/\s+/).find(function (p) { return dobrar(p).replace(/[^a-z0-9]/g, '') === sobra[0]; });
      if (nome && !NAO_NOMES.test(sobra[0])) return { quem: maiuscula(nome.replace(/[^\p{L}]/gu, '')) };
    }
    return null;
  }

  function aplicarAjuste(m, ref, agora, aj) {
    if (aj.data) return aplicarData(m, ref, agora, aj.data);
    if (aj.semana) return paraNota(m, ref, agora, 'semana');
    if (aj.hoje) return paraNota(m, ref, agora, 'hoje');
    if (aj.quem) return passarPara(m, ref, agora, aj.quem);
    return {
      memoria: m,
      sessao: { fluxo: 'anotar', passo: 'quem', rascunho: { id: ref.item.id } },
      saidas: [perguntarQuem(m, agora, 'Pra quem da equipe?')]
    };
  }

  function pedirQuando(m, id, pergunta) {
    return {
      memoria: m,
      sessao: { fluxo: 'anotar', passo: 'quando', rascunho: { id: id } },
      saidas: [msg(pergunta || 'Pra quando? Pode escrever “16h”, “amanhã às 10h”, “sexta” ou “daqui 1 hora”.')]
    };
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

  // Depois de anotar ou marcar, a conversa ainda fala daquele item: dá pra mudar o dia, pôr hora ou passar pra alguém.
  function passoAnotar(m, s, e, agora) {
    var ref = s.rascunho && s.rascunho.id ? acharItem(m, s.rascunho.id) : null;
    if (s.passo === 'texto') {
      if (e.tipo === 'texto' && e.texto) {
        var r = interpretar(m, sessaoVazia(), e.texto, agora);
        if (!r.sessao.fluxo) r.sessao = { fluxo: 'anotar', passo: 'texto', rascunho: {} };
        return r;
      }
      return null;
    }
    if (!aberto(ref)) return null;
    if (s.passo === 'quem') {
      var quem = lerQuem(m, e);
      return quem ? passarPara(m, ref, agora, quem) : null;
    }
    if (s.passo === 'quando') {
      if (e.tipo !== 'texto') return null;
      var d = lerData(e.texto, agora);
      if (!d) return pedirQuando(m, ref.item.id, 'Não achei o dia nem a hora. Escreva assim: “16h”, “amanhã às 10h” ou “daqui 30 minutos”.');
      return aplicarData(m, ref, agora, d);
    }
    if (s.passo !== 'ajustar') return null;
    if (e.tipo === 'opcao' && /^quando:/.test(e.id)) {
      var q = e.id.slice(7);
      if (q === 'hoje') return paraNota(m, ref, agora, 'hoje');
      if (q === 'amanha') return aplicarData(m, ref, agora, { dia: somarDias(inicioDoDia(agora), 1), quando: null });
      if (q === 'semana') return paraNota(m, ref, agora, 'semana');
      if (q === 'hora') return pedirQuando(m, ref.item.id, 'Que horas? Pode escrever “15h”, “amanhã às 10h” ou “daqui 1 hora”.');
      if (q === 'equipe') return aplicarAjuste(m, ref, agora, { equipe: true });
      return null;
    }
    if (e.tipo === 'texto') {
      var aj = lerAjuste(m, e.texto, agora);
      if (aj) return aplicarAjuste(m, ref, agora, aj);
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
      // A hora de conferir vira lembrete, se for hoje e ainda não passou.
      var lida = /^no fim/i.test(r.hora) ? null : lerData(/^\d/.test(r.hora) ? 'às ' + r.hora : r.hora, agora);
      var lembra = lida && lida.quando && diasDesde(lida.quando, agora) === 0 && lida.quando > agora
        ? marcar(m, agora, 'Conferir: ' + r.prioridade, lida.quando) : null;
      var final = msg((lembra ? 'Pronto. Às ' + horaCurta(lida.quando) + ' eu te lembro de conferir. ' : 'Pronto. ') +
        'O que aparecer no meio do caminho, me manda que eu anoto.', {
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
        var ref = acharItem(m, e.id.slice(6));
        if (!aberto(ref)) return null;
        concluir(ref, agora);
        var nota = ref.item;
        r.feitas = (r.feitas || 0) + 1;
        var resto = abertosAteHoje(m, agora).map(function (x) { return x.item; });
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
      var resp = e.tipo === 'opcao' ? e.id : /^(?:sim|s|pode|claro|anota|quero)\b/.test(dobrar(e.texto || '')) ? 'sim'
        : /^(?:nao|n|agora\s+nao|depois)\b/.test(dobrar(e.texto || '')) ? 'nao' : null;
      if (resp !== 'sim' && resp !== 'nao') return null;
      if (resp === 'sim') anotar(m, agora, 'Conversar com ' + r.nome + ' sobre a primeira semana', 'semana');
      return {
        memoria: m,
        sessao: sessaoVazia(),
        saidas: [msg(resp === 'sim' ? 'Anotei pra essa semana.' : 'Tudo bem.')]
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
      var todas = marcaveis(m, agora);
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
        var ref = acharItem(m, e.id.slice(6));
        if (!aberto(ref)) return null;
        concluir(ref, agora);
        var nota = ref.item;
        var resto = marcaveis(m, agora);
        if (!resto.length) return { memoria: m, sessao: sessaoVazia(), saidas: [msg('Feito: ' + nota.texto + '. Lista zerada!')] };
        return {
          memoria: m,
          sessao: s,
          saidas: [msg('Feito: ' + nota.texto + '.', { opcoes: opcoesDasNotas(resto, 'feito:', 8).concat([{ id: 'continuar', rotulo: 'Pronto' }]) })]
        };
      }
    }
    return null;
  }

  function passoLembrar(m, s, e, agora) {
    var texto = s.rascunho.texto;
    if (e.tipo === 'opcao') {
      if (e.id === 'lembrar:60') {
        var daqui = new Date(agora.getTime() + 60 * MINUTO);
        daqui.setSeconds(0, 0);
        return respostaAgenda(m, marcar(m, agora, texto, daqui), agora);
      }
      if (e.id === 'lembrar:amanha') return respostaAgenda(m, marcar(m, agora, texto, comHora(somarDias(inicioDoDia(agora), 1), 9 * 60)), agora);
      if (e.id === 'lembrar:nao') return respostaNota(m, anotar(m, agora, texto, 'hoje'), agora);
      return null;
    }
    var d = lerData(e.texto, agora);
    if (!d || palavrasDe(d.resto).length) return null; // escreveu outra coisa: é mensagem nova
    if (d.quando) return respostaAgenda(m, marcar(m, agora, texto, d.quando), agora);
    return respostaNota(m, anotar(m, agora, texto, 'hoje', null, diasDesde(d.dia, agora) < 0 ? { para: isoDia(d.dia) } : null), agora);
  }

  function passoPergunta(m, s, e, agora) {
    if (e.tipo !== 'opcao') return null;
    if (e.id === 'pergunta:anotar') return respostaNota(m, anotar(m, agora, s.rascunho.texto, 'semana'), agora);
    if (e.id === 'pergunta:nao') return { memoria: m, sessao: sessaoVazia(), saidas: [msg('Tudo bem. É só mandar quando precisar.')] };
    return null;
  }

  function passoDesfazer(m, s, e) {
    if (e.tipo !== 'opcao' || e.id !== 'desfazer' || !s.rascunho.volta) return null;
    m[s.rascunho.lista].push(s.rascunho.volta);
    return { memoria: m, sessao: sessaoDoItem(s.rascunho.volta.id), saidas: [msg('Pronto, voltou: ' + s.rascunho.volta.texto + '.')] };
  }

  function desmarcar(m, ref) {
    tirar(m, ref);
    return {
      memoria: m,
      sessao: { fluxo: 'desfazer', passo: null, rascunho: { volta: copiar(ref.item), lista: ref.lista } },
      saidas: [msg((ref.lista === 'agenda' ? 'Desmarquei' : 'Tirei da lista') + ': ' + ref.item.texto + '.', { opcoes: [{ id: 'desfazer', rotulo: 'Desfazer' }] })]
    };
  }

  var PASSOS = {
    anotar: passoAnotar, abrir: passoAbrir, fechar: passoFechar, novato: passoNovato, lista: passoLista, equipe: passoEquipe,
    lembrar: passoLembrar, pergunta: passoPergunta, desfazer: passoDesfazer, planilha: passoPlanilha
  };

  // ---------- Entender a mensagem solta ----------

  // Palavras que parecem nome depois de "passa pra", mas não são gente.
  var NAO_NOMES = /^(?:equipe|alguem|ele|ela|eles|elas|mim|eu|voce|vc|todos|todo|toda|todas|outro|outra|loja|caixa|estoque|banco|cliente|clientes|fornecedor|financeiro|rh|gerente|dono|dona|chefe|regional|supervisor|supervisora|escritorio|deposito|setor|pessoal|time|amanha|hoje|semana|depois|mes|ano|domingo|segunda|terca|quarta|quinta|sexta|sabado|whatsapp|grupo|email|ti|contador|contadora|sistema|lista|agenda|frente|tras|cima|baixo)$/;

  var SAUDACAO = /^(?:oi+|ola|opa|e\s*ai|bom\s+dia|boa\s+tarde|boa\s+noite|hey|salve)\b[\s,!.]*/;
  var CONFIRMA = /^(?:obrigad[oa]|valeu|vlw|obg|brigad[oa]|show|beleza|blz|ok|okay|certo|combinado|perfeito|otimo|massa|top|ta\s+bom|ta|tudo\s+bem|entendi|legal|sim|nao|isso|joia|fechado|boa)(?:\s+(?:demais|mesmo|viu|entao))?$/;

  function comando(f) {
    if (/^(?:ajuda|socorro|menu|comandos|exemplos|o\s+que\s+(?:voce|vc)\s+(?:faz|entende|sabe\s+fazer)|como\s+(?:funciona|te\s+uso|usar|voce\s+funciona))$/.test(f)) return 'ajuda';
    if (/^(?:inicio|voltar|cancela|cancelar|deixa\s+pra\s+la|esquece)$/.test(f)) return 'inicio';
    if (/^anota\s+e\s+solta$/.test(f)) return 'anotar';
    if (/^(?:(?:vamos|bora|quero|vou)\s+)?(?:abrir|abre|comecar|comeca|iniciar)\s+(?:o\s+)?(?:turno|dia)(?:\s+de\s+hoje)?$/.test(f)) return 'abrir';
    if (/^(?:(?:vamos|bora|quero|vou)\s+)?(?:fechar|fecha|encerrar|encerra|terminar)\s+(?:o\s+)?(?:turno|dia)(?:\s+de\s+hoje)?$/.test(f)) return 'fechar';
    if (/^(?:chegou|entrou|comecou)\s+(?:gente\s+nova|alguem(?:\s+nov[oa])?|uma\s+pessoa\s+nova|(?:um|uma)\s+(?:funcionari[oa]|vendedora?)\s+nov[oa]|funcionari[oa]\s+nov[oa])(?:\s+na\s+(?:equipe|loja))?$|^(?:gente\s+nova|novat[oa])$/.test(f)) return 'novato';
    if (/^(?:(?:minha|ver\s+(?:a|minha)|mostra\s+(?:a|minha))\s+)?equipe$|^como\s+(?:esta|ta)\s+(?:a|minha)\s+equipe$/.test(f)) return 'equipe';
    if (/^(?:minha\s+semana|resumo\s+da\s+semana|como\s+foi\s+(?:a|minha)\s+semana)$/.test(f)) return 'semana';
    if (/^(?:(?:quero\s+|vou\s+|vamos\s+)?(?:ler|le|abrir|abre|mandar|manda|enviar|envia|subir|sobe|analisar|analisa)\s+(?:a\s+|uma\s+|minha\s+)?)?planilha(?:\s+da\s+loja)?$/.test(f)) return 'planilha';
    if (/^(?:(?:minha|ver\s+(?:a|minha)|mostra\s+(?:a|minha))\s+)?lista$|^(?:minhas\s+)?pendencias$|^o\s+que\s+(?:esta|ta)\s+pendente$/.test(f)) return 'lista';
    return null;
  }

  function executar(cmd, m, agora, ctx) {
    if (cmd === 'ajuda') return ajuda(m);
    if (cmd === 'inicio') return { memoria: m, sessao: sessaoVazia(), saidas: [menu()] };
    return iniciarFluxo(cmd, m, agora, ctx);
  }

  function ajuda(m) {
    return {
      memoria: m,
      sessao: sessaoVazia(),
      saidas: [
        msg('Pode falar comigo do seu jeito, como no WhatsApp. Alguns exemplos do que eu entendo:', {
          cartao: {
            titulo: 'Exemplos',
            grupos: [{
              titulo: '',
              itens: [
                '“Reunião com o fornecedor amanhã às 15h”: marco e te aviso na hora',
                '“Me lembra de ligar pro banco daqui 2 horas”',
                '“Pede pra Ana conferir o estoque”: passo pra equipe',
                '“Fiz a vitrine”: marco como feito',
                '“Adia a reunião pra sexta” ou “desmarca a reunião”',
                '“O que tenho amanhã?”',
                '“Ler planilha”: monto o painel e digo por onde começar',
                '“Abrir o turno”, “fechar o turno” ou “minha semana”'
              ]
            }]
          }
        }),
        menu('Ou toque num atalho:')
      ]
    };
  }

  // "o que tenho hoje?", "minha agenda", "agenda de amanhã", "tenho algo sexta?"
  function lerConsulta(tl, f, agora, perguntou) {
    var m = /^(?:e\s+)?(?:o\s+que|oq|que|qual)\s+(?:eu\s+)?(?:tenho|tem|falta|ficou|rola)\b/.exec(f) ||
      /^(?:(?:minha|meu|meus|ver|mostra|mostrar|qual|como\s+(?:esta|ta))\s+)?(?:a\s+|minha\s+|meu\s+|o\s+)?(?:agenda|compromissos|programacao|dia)\b/.exec(f) ||
      (perguntou ? /^(?:eu\s+)?tenho\s+(?:algo|alguma\s+coisa|algum\s+compromisso|compromisso|reuniao)\b/.exec(f) : null);
    if (!m) return null;
    var resto = tl.slice(m[0].length);
    var d = lerData(resto, agora);
    var sobra = dobrar(d ? d.resto : resto).split(/[^a-z0-9]+/).filter(function (p) {
      return p && !/^(?:pra|para|de|da|do|hoje|fazer|feito|agora|ai|ainda|na|no|em|marcado|marcada|aberto|aberta|pendente|essa|esta|nessa|nesta|semana|e|o|a|minha|meu|agenda|lista|dia|que|tem|tenho|algo|alguma|coisa|compromisso|compromissos|reuniao|algum)$/.test(p);
    });
    if (sobra.length) return null;
    return { dia: d ? d.dia : inicioDoDia(agora), proximos: !d };
  }

  var VERBOS_FEITO = 'fiz|feito|feita|pronto|pronta|resolvi|resolvido|resolvida|terminei|terminado|conclui|concluido|concluida|finalizei|acabei|liguei|paguei|mandei|enviei|entreguei|conferi|cobrei|troquei|repus|organizei|arrumei|limpei|comprei|falei|conversei|fui|busquei|retirei|separei|montei|recebi|deu\\s+certo';

  // "fiz a vitrine", "liguei pro João", "feito", "a Ana já fez o pedido"
  function lerFeito(m, s, tl, f, agora) {
    var r = new RegExp('^(?:ja\\s+)?(?:' + VERBOS_FEITO + ')\\b\\s*(.*)$').exec(f);
    var pessoa = null;
    var resto;
    if (r) {
      resto = tl.slice(tl.length - r[1].length);
    } else {
      r = /^(?:a\s+|o\s+)?([a-z]+)\s+(?:ja\s+)?(?:fez|resolveu|terminou|entregou|mandou|conferiu|trouxe|respondeu|deu\s+retorno|concluiu|ligou|pagou)\b\s*(.*)$/.exec(f);
      pessoa = r ? acharPessoa(m, r[1]) : null;
      if (!pessoa) return null;
      resto = tl.slice(tl.length - r[2].length);
    }
    var refs = abertos(m);
    if (pessoa) {
      var k = chaveNome(pessoa.nome);
      refs = refs.filter(function (x) { return x.lista === 'notas' && x.item.quem && chaveNome(x.item.quem) === k; });
    }
    var alvos = [];
    if (palavrasDe(resto).length) {
      alvos = casar(tl, refs);
    } else {
      var rec = recente(m, s, agora);
      if (rec && refs.indexOf(rec) < 0) rec = refs.find(function (x) { return x.item === rec.item; }) || null;
      if (rec) alvos = [rec];
      else if (pessoa && refs.length === 1) alvos = refs;
    }
    if (alvos.length === 1) {
      concluir(alvos[0], agora);
      return { memoria: m, sessao: sessaoVazia(), saidas: [msg('Feito: ' + alvos[0].item.texto + '. Boa!')] };
    }
    if (alvos.length > 1 || !palavrasDe(resto).length) {
      var opcoes = (alvos.length > 1 ? alvos : pessoa ? refs : abertosAteHoje(m, agora)).slice(0, 6);
      if (!opcoes.length) return { memoria: m, sessao: sessaoVazia(), saidas: [msg('Não tem nada aberto pra hoje. Boa!')] };
      return {
        memoria: m,
        sessao: sessaoVazia(),
        saidas: [msg('Qual foi?', {
          opcoes: opcoes.map(function (x) { return { id: 'feito:' + x.item.id, rotulo: curto(x.item.texto) }; }).concat([{ id: 'continuar', rotulo: 'Nenhuma' }])
        })]
      };
    }
    // Não estava na lista: fica registrado como feito (conta na semana).
    var nota = anotar(m, agora, tl, 'hoje');
    nota.feita = true;
    nota.feitaEm = agora.toISOString();
    return { memoria: m, sessao: sessaoVazia(), saidas: [msg('Boa! Isso não estava na lista, mas ficou registrado como feito.')] };
  }

  // "desmarca a reunião", "tira o pedido de sacolas da lista"
  function lerCancelar(m, s, tl, f, agora) {
    var r = /^(?:pode\s+)?(?:desmarca|desmarcar|desmarque|cancela|cancelar|cancele|apaga|apagar|apague|exclui|excluir|exclua|remove|remover|tira|tirar|risca|riscar)\b\s*(.+)$/.exec(f);
    if (!r) return null;
    var resto = tl.slice(tl.length - r[1].length).replace(/\s+da\s+(?:lista|agenda)$/i, '');
    var alvos;
    if (/^(?:isso|esse|essa|ele|ela|o\s+ultimo|a\s+ultima|esse\s+lembrete)$/.test(dobrar(resto)) || !palavrasDe(resto).length) {
      var rec = recente(m, s, agora);
      alvos = rec ? [rec] : [];
    } else {
      alvos = casar(resto, abertos(m));
    }
    if (alvos.length === 1) return desmarcar(m, alvos[0]);
    if (alvos.length > 1) {
      return {
        memoria: m,
        sessao: sessaoVazia(),
        saidas: [msg('Qual delas?', {
          opcoes: alvos.slice(0, 6).map(function (x) { return { id: 'desmarcar:' + x.item.id, rotulo: curto(x.item.texto) }; }).concat([{ id: 'continuar', rotulo: 'Nenhuma' }])
        })]
      };
    }
    return { memoria: m, sessao: sessaoVazia(), saidas: [msg('Não achei isso na sua agenda nem na lista.', { opcoes: [{ id: 'lista', rotulo: 'Minha lista' }] })] };
  }

  // "adia a reunião pra sexta", "muda pras 16h", "deixa pra amanhã"
  function lerAdiar(m, s, tl, f, agora) {
    var r = /^(?:pode\s+)?(?:adia|adiar|adie|remarca|remarcar|remarque|muda|mudar|mude|passa|passar|joga|jogar|transfere|transferir|empurra|empurrar|troca|trocar|deixa|deixar)\b\s*(.*)$/.exec(f);
    if (!r) return null;
    var d = lerData(tl.slice(tl.length - r[1].length), agora);
    if (!d) return null;
    var oque = d.resto.replace(/^(?:o|a|os|as|isso|esse|essa)\s+/i, '');
    var alvos;
    if (palavrasDe(oque).length) {
      alvos = casar(oque, abertos(m));
    } else {
      var rec = recente(m, s, agora);
      alvos = rec ? [rec] : [];
    }
    if (alvos.length === 1) return aplicarData(m, alvos[0], agora, d);
    if (alvos.length > 1) {
      return {
        memoria: m,
        sessao: sessaoVazia(),
        saidas: [msg('Qual delas eu mudo?', {
          opcoes: alvos.slice(0, 6).map(function (x) { return { id: 'mudar:' + x.item.id, rotulo: curto(x.item.texto) }; })
        })]
      };
    }
    return { memoria: m, sessao: sessaoVazia(), saidas: [msg('Não achei o que mudar. Me diz junto, assim: “adia a reunião pra sexta”.')] };
  }

  // "pede pra Ana conferir o estoque", "manda o João ligar pro cliente", "a Bia fica com a vitrine"
  function lerDelegar(m, tl, f, agora) {
    var r = /^(?:pede|pedir|peca|pedi|manda|mandar|passa|passar|delega|delegar|deixa|deixar)\s+(?:pr[oa]|para(?:\s+[oa])?|com(?:\s+[oa])?|[oa])\s+([a-z]+)\s*[,:]?\s+(?:(?:pra|para|que|de)\s+)?(.+)$/.exec(f);
    var ini;
    if (r) {
      ini = f.indexOf(r[1], f.search(/\s/) + 1);
    } else {
      r = /^(?:a\s+|o\s+)?([a-z]+)\s+(?:fica\s+com|vai\s+fazer|vai\s+cuidar\s+d[aeo]s?|cuida\s+d[aeo]s?|vai\s+resolver|resolve)\s+(.+)$/.exec(f);
      if (!r || !acharPessoa(m, r[1])) return null;
      ini = f.indexOf(r[1]);
    }
    var pessoa = acharPessoa(m, r[1]);
    if (!pessoa && NAO_NOMES.test(r[1])) return null;
    var tarefa = aparar(tl.slice(tl.length - r[2].length));
    if (!palavrasDe(tarefa).length) return null;
    var nome = pessoa ? pessoa.nome : maiuscula(tl.substr(ini, r[1].length));
    return respostaEquipe(m, anotar(m, agora, tarefa, 'equipe', nome));
  }

  // Tem dia ou hora: vira compromisso (com hora) ou nota daquele dia. "Me lembra de…" sem dia: pergunta quando.
  function lerAgenda(m, s, tl, agora) {
    var limpo = semPedido(tl);
    var pediu = limpo !== tl && /^(?:(?:por\s+favor|pfv|pf)[\s,]+)?(?:me\s+)?(?:lembr|avis)/.test(dobrar(tl));
    var d = lerData(limpo, agora);
    if (d) {
      var oque = semPedido(d.resto);
      if (!palavrasDe(oque).length) {
        var rec = recente(m, s, agora);
        if (rec) return aplicarData(m, rec, agora, d);
        return { memoria: m, sessao: sessaoVazia(), saidas: [msg('Entendi o horário, mas de quê? Me manda junto, assim: “reunião com o fornecedor amanhã às 15h”.')] };
      }
      if (d.quando) return respostaAgenda(m, marcar(m, agora, oque, d.quando), agora);
      return respostaNota(m, anotar(m, agora, oque, 'hoje', null, diasDesde(d.dia, agora) < 0 ? { para: isoDia(d.dia) } : null), agora);
    }
    if (pediu && palavrasDe(limpo).length) {
      return {
        memoria: m,
        sessao: { fluxo: 'lembrar', passo: 'quando', rascunho: { texto: limpo } },
        saidas: [msg('Quando te lembro de ' + limpo + '?', {
          opcoes: [
            { id: 'lembrar:60', rotulo: 'Daqui 1 hora' },
            { id: 'lembrar:amanha', rotulo: 'Amanhã às 9h' },
            { id: 'lembrar:nao', rotulo: 'Sem hora, só anota' }
          ]
        })]
      };
    }
    return null;
  }

  // "… essa semana", "até o fim da semana"
  function lerSemana(m, tl, f, agora) {
    var r = /(?:^|\s)(?:(?:pra|para|ate)\s+)?(?:essa|esta|nessa|nesta)\s+semana\b|(?:^|\s)ate\s+o\s+(?:fim|final)\s+da\s+semana\b|(?:^|\s)durante\s+a\s+semana\b/.exec(f);
    if (!r) return null;
    var oque = semPedido(aparar(tl.slice(0, r.index) + ' ' + tl.slice(r.index + r[0].length)));
    if (!palavrasDe(oque).length) return null;
    return respostaNota(m, anotar(m, agora, oque, 'semana'), agora);
  }

  function ehPergunta(texto, f) {
    return /\?\s*$/.test(texto) || /^(?:como|por\s*que|porque|qual|quais|quem|onde|quanto|quantos|quantas|devo|posso|vale\s+a\s+pena|e\s+se|sera\s+que|tem\s+como|da\s+pra|voce\s+acha|vc\s+acha|o\s+que\s+(?:eu\s+)?(?:faco|fazer|devo|acha))\b/.test(f);
  }

  /*
   * A mensagem escrita, fora de um passo: entende o pedido e faz.
   * livre: true quando é conversa ou uma anotação sem dia; com IA, quem chama deixa a IA responder.
   */
  function interpretar(m, s, texto, agora, ctx) {
    var tl = texto.replace(/[\s.!?]+$/, '');
    var f = dobrar(tl);
    var oi = SAUDACAO.exec(f);
    if (oi) {
      tl = tl.slice(oi[0].length);
      f = f.slice(oi[0].length);
      if (!tl) {
        var dia = mostrarDia(m, agora, agora, true);
        dia.saidas.unshift(msg(/^b[oa]/.test(oi[0]) ? cumprimento(agora) : 'Oi! Tô aqui.'));
        return dia;
      }
    }
    var cmd = comando(f);
    if (cmd) return executar(cmd, m, agora, ctx);
    if (CONFIRMA.test(f)) {
      return { memoria: m, sessao: sessaoVazia(), saidas: [msg(/^(?:obrigad|valeu|vlw|obg|brigad)/.test(f) ? 'Por nada! Tô aqui.' : /^nao/.test(f) ? 'Tudo bem.' : 'Combinado.')] };
    }
    var c = lerConsulta(tl, f, agora, /\?\s*$/.test(texto));
    if (c) return mostrarDia(m, agora, c.dia, c.proximos);
    var r = lerFeito(m, s, tl, f, agora) || lerCancelar(m, s, tl, f, agora) || lerAdiar(m, s, tl, f, agora) ||
      lerDelegar(m, tl, f, agora) || lerAgenda(m, s, tl, agora) || lerSemana(m, tl, f, agora);
    if (r) return r;
    if (ehPergunta(texto, f)) {
      return {
        memoria: m,
        sessao: { fluxo: 'pergunta', passo: null, rascunho: { texto: tl } },
        saidas: [msg('Boa pergunta. Neste protótipo, sem a IA ligada, eu ainda não respondo perguntas abertas. Quer que eu anote pra você pensar nisso com calma?', {
          opcoes: [{ id: 'pergunta:anotar', rotulo: 'Anotar' }, { id: 'pergunta:nao', rotulo: 'Não precisa' }]
        })],
        livre: true
      };
    }
    var nota = anotar(m, agora, semPedido(tl) || tl, 'hoje');
    var out = respostaNota(m, nota, agora);
    out.livre = true;
    return out;
  }

  /*
   * Um passo da conversa.
   * entrada: { tipo: 'texto', texto } ou { tipo: 'opcao', id }.
   * ctx: { urlPlano } (link do plano gratuito do Método RODA).
   * Devolve { memoria, sessao, saidas, livre }. livre: true quando o texto é conversa ou
   * anotação sem dia; quem chama decide (com IA, ela responde; sem IA, fica a resposta daqui).
   */
  function responder(memoria, sessao, entrada, agora, ctx) {
    var m = copiar(memoria);
    if (!Array.isArray(m.agenda)) m.agenda = [];
    if (!m.dicas || typeof m.dicas !== 'object') m.dicas = {};
    if (!Array.isArray(m.leituras)) m.leituras = [];
    if (entrada && entrada.tipo === 'planilha') return receberPlanilha(m, entrada, agora);
    var s = copiar(sessao || sessaoVazia());
    var e = { tipo: entrada.tipo };
    if (entrada.tipo === 'texto') e.texto = limpar(entrada.texto);
    else e.id = String(entrada.id);

    if (e.tipo === 'texto' && !e.texto) return { memoria: m, sessao: s, saidas: [] };

    if (e.tipo === 'opcao' && e.id === 'inicio') return { memoria: m, sessao: sessaoVazia(), saidas: [menu()] };
    if (e.tipo === 'opcao' && IDS_MENU.indexOf(e.id) >= 0) return iniciarFluxo(e.id, m, agora, ctx);
    if (e.tipo === 'opcao' && e.id === 'ajuda') return ajuda(m);
    if (e.tipo === 'opcao' && e.id === 'dia') return mostrarDia(m, agora, agora, true);

    // Um pedido claro ("fechar o turno", "minha lista") vale mesmo no meio de outro assunto.
    if (e.tipo === 'texto') {
      var cmd = comando(dobrar(e.texto.replace(/[\s.!?]+$/, '')).replace(SAUDACAO, ''));
      if (cmd) return executar(cmd, m, agora, ctx);
    }

    if (s.fluxo && PASSOS[s.fluxo]) {
      var r = PASSOS[s.fluxo](m, s, e, agora);
      if (r) return r;
    }

    if (e.tipo === 'opcao') {
      var g = opcaoGeral(m, s, e, agora);
      if (g) return g;
    }

    if (e.tipo === 'texto') return interpretar(m, s, e.texto, agora, ctx);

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
      '- Se a pessoa disser o dia, ponha em "data" (AAAA-MM-DD); se disser a hora, ponha em "hora" (HH:MM, 24 horas). Nunca invente dia ou hora que a pessoa não disse: nesse caso, deixe null.',
      '',
      'Agora é ' + NOMES_DIA[agora.getDay()] + ', ' + isoDia(agora) + ', ' + String(agora.getHours()).padStart(2, '0') + ':' + String(agora.getMinutes()).padStart(2, '0') + ' (hora do aparelho).',
      'Lista atual do gerente (JSON): ' + JSON.stringify(lista),
      'Agenda dos próximos dias (JSON): ' + JSON.stringify(memoria.agenda.filter(function (a) {
        return !a.feito && Date.parse(a.quando) >= inicioDoDia(agora).getTime();
      }).slice(0, 20).map(function (a) {
        var q = new Date(a.quando);
        return { texto: a.texto, data: isoDia(q), hora: String(q.getHours()).padStart(2, '0') + ':' + String(q.getMinutes()).padStart(2, '0') };
      })),
      'Equipe do gerente (primeiros nomes, JSON): ' + JSON.stringify(memoria.equipe.slice(0, 20).map(function (p) { return p.nome; })),
      conversa ? 'Conversa recente:\n' + conversa : 'Conversa recente: nenhuma.',
      '',
      'Mensagem nova do gerente: ' + JSON.stringify(texto),
      '',
      'Responda só com um JSON neste formato, sem nada antes ou depois:',
      '{"resposta": "texto curto para o gerente", "anotar": [{"texto": "o que fazer", "quando": "hoje", "quem": null, "data": null, "hora": null}]}'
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
      var item = { texto: limpar(a.texto), quando: quem || a.quando !== 'equipe' ? a.quando : 'hoje', quem: quem || null };
      // Dia e hora só entram se forem datas de verdade.
      var dia = typeof a.data === 'string' ? lerDia(a.data) : null;
      if (dia && isoDia(dia) === a.data) {
        item.data = a.data;
        if (typeof a.hora === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(a.hora)) item.hora = a.hora;
      }
      return item;
    });
    return { resposta: resposta, anotar: anotar };
  }

  function aplicarIA(memoria, lida, agora) {
    var m = copiar(memoria);
    var saidas = [msg(lida.resposta)];
    if (!Array.isArray(m.agenda)) m.agenda = [];
    if (lida.anotar.length) {
      var nomes = { hoje: 'hoje', semana: 'essa semana', equipe: 'equipe' };
      var feitos = lida.anotar.map(function (a) {
        var dia = a.data && a.quando !== 'equipe' ? lerDia(a.data) : null;
        if (dia && a.hora) {
          var p = a.hora.split(':');
          var item = marcar(m, agora, a.texto, comHora(dia, Number(p[0]) * 60 + Number(p[1])));
          return item.texto + ' (' + quandoPorExtenso(new Date(item.quando), agora) + ')';
        }
        if (dia && dia > inicioDoDia(agora)) {
          anotar(m, agora, a.texto, 'hoje', null, { para: a.data });
          return a.texto + ' (' + nomeDoDia(dia, agora) + ')';
        }
        anotar(m, agora, a.texto, a.quando, a.quem);
        return a.texto + ' (' + (a.quando === 'equipe' ? a.quem : nomes[a.quando]) + ')';
      });
      saidas.push(msg('Coloquei na lista: ' + feitos.join('; ') + '.', { opcoes: [{ id: 'lista', rotulo: 'Minha lista' }], nota: true }));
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
    lerData: lerData,
    lembrar: lembrar,
    instrucoesIA: instrucoesIA,
    lerRespostaIA: lerRespostaIA,
    aplicarIA: aplicarIA,
    lerNumero: lerNumero,
    linkWhats: linkWhats
  };
});
