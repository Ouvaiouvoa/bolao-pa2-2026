/*
 * Plano de 7 dias: lógica pura (sem DOM).
 * Recebe as cinco respostas do diagnóstico da agenda e devolve o plano nos
 * quatro movimentos do Método RODA e o texto para copiar. Nada aqui envia dados para fora do aparelho.
 * Funciona no navegador (window.RodaPlano) e no Node (require) para os testes.
 */
(function (raiz, fabrica) {
  var api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.RodaPlano = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MINIMO = 3;
  var MAXIMO = 160;
  // Espaço em branco dos modelos de regra, que a pessoa troca pelo próprio limite.
  var LACUNA = '___';

  var PERGUNTAS = [
    { id: 'agenda', rotulo: 'O que mais toma a sua agenda hoje?', resumo: 'Toma sua agenda' },
    { id: 'decisao', rotulo: 'Que decisão a equipe sempre espera você tomar?', resumo: 'Decisão que espera por você' },
    { id: 'pessoa', rotulo: 'Quem poderia tomar essa decisão no seu lugar?', resumo: 'Quem assume' },
    { id: 'regra', rotulo: 'Que regra deixaria essa pessoa decidir sem te chamar?', resumo: 'Regra' },
    { id: 'sinal', rotulo: 'Como você vai saber que funcionou?', resumo: 'Funcionou se' }
  ];

  // Junta espaços e quebras de linha: a resposta vira uma linha só.
  function limpar(valor) {
    return String(valor == null ? '' : valor).replace(/\s+/g, ' ').trim().slice(0, MAXIMO);
  }

  // Devolve { ok, respostas, erros } com erros por campo.
  function validar(entrada) {
    var respostas = {};
    var erros = {};
    PERGUNTAS.forEach(function (p) {
      var v = limpar(entrada && entrada[p.id]);
      respostas[p.id] = v;
      if (!v) erros[p.id] = 'Responda esta pergunta para montar o plano.';
      else if (v.length < MINIMO) erros[p.id] = 'Escreva um pouco mais (pelo menos ' + MINIMO + ' letras).';
      else if (v.indexOf(LACUNA) !== -1) erros[p.id] = 'Troque o ' + LACUNA + ' pelo seu limite. Ex.: 10% de desconto.';
    });
    return { ok: Object.keys(erros).length === 0, respostas: respostas, erros: erros };
  }

  function aspas(t) {
    return '“' + t + '”';
  }

  // Monta o plano a partir de respostas já validadas.
  function montar(r) {
    var etapas = [
      {
        id: 'reconhecer',
        dias: 'Dias 1 e 2',
        nome: 'Reconhecer',
        objetivo: 'Veja o tamanho do gargalo antes de mudar qualquer coisa.',
        base: { rotulo: 'O que toma sua agenda', valor: r.agenda },
        itens: [
          'Durante dois dias, anote cada vez que alguém te procurar: quem foi, o que pediu e quanto tempo levou.',
          'Marque o que só você pode decidir. O resto você decide por costume.',
          'Conte quantas vezes apareceu a decisão que você escolheu: ' + aspas(r.decisao) + '.',
          'Não mude nada ainda. Nesta etapa você só observa e anota.'
        ]
      },
      {
        id: 'organizar',
        dias: 'Dias 3 e 4',
        nome: 'Organizar',
        objetivo: 'Tire a decisão da sua cabeça e coloque no papel.',
        base: { rotulo: 'A decisão', valor: r.decisao },
        itens: [
          'Escreva, em até cinco linhas, como você decide isso hoje: o que olha, qual é o limite e quando diz não.',
          'Transforme em regra: ' + aspas(r.regra) + '.',
          'Escreva também o que fica fora da regra e continua com você.',
          'Deixe a regra onde a equipe consulta: grupo, mural ou documento fixado.'
        ]
      },
      {
        id: 'delegar',
        dias: 'Dias 5 e 6',
        nome: 'Delegar',
        objetivo: 'Passe a decisão para uma pessoa, com a regra e o limite combinados.',
        base: { rotulo: 'Quem assume', valor: r.pessoa },
        itens: [
          'Converse com essa pessoa: mostre a regra, explique o porquê e o que ela decide sozinha.',
          'Combine em que casos ela ainda te chama e por qual canal.',
          'Quando alguém te procurar por essa decisão, encaminhe para ela em vez de responder.',
          'Anote cada caso que ela resolveu sem você e cada vez que precisou te chamar.'
        ]
      },
      {
        id: 'acompanhar',
        dias: 'Dia 7',
        nome: 'Acompanhar',
        objetivo: 'Compare o que aconteceu com o sinal que você definiu no começo.',
        base: { rotulo: 'Funcionou se', valor: r.sinal },
        itens: [
          'Revise com essa pessoa os dias 5 e 6: o que ela decidiu sozinha e onde travou.',
          'Manter: o sinal apareceu. A decisão fica com ela; marque uma revisão daqui a um mês.',
          'Ajustar: ela ainda te chamou em casos que a regra deveria cobrir. Reescreva a regra onde travou e teste de novo.',
          'Trocar: a pessoa não tinha como decidir. Escolha outra pessoa ou outra decisão e comece de novo.',
          'Depois, volte à lista dos dias 1 e 2 e escolha a próxima decisão para tirar da sua agenda.'
        ]
      }
    ];

    var resumo = PERGUNTAS.map(function (p) {
      return { rotulo: p.resumo, valor: r[p.id] };
    });

    return { titulo: 'Seu plano de 7 dias', resumo: resumo, etapas: etapas };
  }

  // Texto puro para colar no WhatsApp ou nas Notas (sem HTML nem marcação).
  function texto(plano, url) {
    var linhas = ['MEU PLANO DE 7 DIAS', ''];
    plano.resumo.forEach(function (item) {
      linhas.push(item.rotulo + ': ' + item.valor);
    });
    plano.etapas.forEach(function (e) {
      linhas.push('');
      linhas.push((e.dias + ' · ' + e.nome).toUpperCase());
      linhas.push(e.objetivo);
      e.itens.forEach(function (i) {
        linhas.push('- ' + i);
      });
    });
    if (url) {
      linhas.push('');
      linhas.push('Plano montado em ' + url);
    }
    return linhas.join('\n');
  }

  return {
    PERGUNTAS: PERGUNTAS,
    MINIMO: MINIMO,
    MAXIMO: MAXIMO,
    LACUNA: LACUNA,
    limpar: limpar,
    validar: validar,
    montar: montar,
    texto: texto
  };
});
