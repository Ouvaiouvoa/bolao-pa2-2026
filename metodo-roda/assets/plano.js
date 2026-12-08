/*
 * Plano de 7 dias: lógica pura (sem DOM).
 * Recebe as cinco respostas do diagnóstico e devolve o plano em quatro etapas
 * e o texto para copiar. Nada aqui envia dados para fora do aparelho.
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

  var PERGUNTAS = [
    { id: 'oferta', rotulo: 'O que você quer vender e onde?', resumo: 'Ideia' },
    { id: 'cliente', rotulo: 'Quem precisa disso e quando?', resumo: 'Para quem' },
    { id: 'hoje', rotulo: 'Como essa pessoa resolve isso hoje?', resumo: 'Como resolve hoje' },
    { id: 'teste', rotulo: 'Qual é o menor teste possível?', resumo: 'Menor teste' },
    { id: 'criterio', rotulo: 'Que resultado justificaria avançar?', resumo: 'Avanço se' }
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
        id: 'observar',
        dias: 'Dias 1 e 2',
        nome: 'Observar',
        objetivo: 'Veja o problema acontecendo antes de oferecer qualquer coisa.',
        base: { rotulo: 'Quem você vai observar', valor: r.cliente },
        itens: [
          'Vá aonde essas pessoas já estão (grupo, rua, loja, perfil) no momento em que precisam disso.',
          'Anote 5 situações reais em que o problema aparece.',
          'Veja quanto custa a solução de hoje, ' + aspas(r.hoje) + ', em dinheiro, tempo ou incômodo.',
          'Feche a etapa respondendo: o problema aparece toda semana ou é raro?'
        ]
      },
      {
        id: 'conversar',
        dias: 'Dias 3 e 4',
        nome: 'Conversar',
        objetivo: 'Ouça como as pessoas resolvem hoje, sem vender a ideia.',
        base: { rotulo: 'Com quem conversar', valor: r.cliente },
        itens: [
          'Converse com 5 pessoas desse perfil. Pergunte sobre o que já aconteceu, não se elas gostariam da ideia.',
          'Use três perguntas: ' + aspas('Qual foi a última vez que você precisou disso?') + ', ' +
            aspas('Como resolveu?') + ' e ' + aspas('O que incomodou?'),
          'Confira se elas resolvem mesmo assim: ' + aspas(r.hoje) + '. Anote o que for diferente.',
          'Guarde as frases exatas. Elas viram o texto da sua oferta.',
          'No fim, pergunte: ' + aspas('Posso te avisar quando eu testar?') + ' Quem disser sim entra no teste.'
        ]
      },
      {
        id: 'testar',
        dias: 'Dias 5 e 6',
        nome: 'Testar',
        objetivo: 'Faça a menor versão da oferta e peça um sinal concreto.',
        base: { rotulo: 'Seu teste', valor: r.teste },
        itens: [
          'Faça o teste do jeito mais simples, sem investir em estrutura, marca ou estoque.',
          'Ofereça para quem disse sim nos dias 3 e 4 e no lugar onde você quer vender: ' + aspas(r.oferta) + '.',
          'Peça um sinal concreto: pagamento, encomenda ou horário marcado. Curtida e elogio não contam.',
          'Registre quantas pessoas viram, quantas perguntaram e quantas pagaram ou se comprometeram.'
        ]
      },
      {
        id: 'decidir',
        dias: 'Dia 7',
        nome: 'Decidir',
        objetivo: 'Compare o resultado com o critério que você definiu antes de começar.',
        base: { rotulo: 'Seu critério para avançar', valor: r.criterio },
        itens: [
          'Não mude o critério agora. Compare o que aconteceu com o que você escreveu no início.',
          'Avançar: você atingiu o critério. Planeje o próximo teste, um pouco maior.',
          'Ajustar: houve interesse, mas abaixo do critério. Mude uma coisa só (público, oferta, preço ou canal) e repita o teste.',
          'Ficar pra depois: ninguém pediu, pagou ou perguntou. Guarde o que aprendeu e escolha outra ideia.'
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
    limpar: limpar,
    validar: validar,
    montar: montar,
    texto: texto
  };
});
