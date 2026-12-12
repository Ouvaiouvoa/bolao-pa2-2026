/*
 * Simulador de ganho: quanto tempo (e quanto ele vale) volta para a pessoa.
 * A conta usa só os números que a pessoa põe na tela. Não é promessa de
 * resultado, e nada aqui sai do aparelho: sem rede, sem métricas, sem armazenamento.
 * Funciona no navegador (window.RodaSimulador) e no Node (require) para os testes.
 */
(function (raiz, fabrica) {
  var api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.RodaSimulador = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SEMANAS_POR_MES = 52 / 12;
  var HORAS_POR_DIA_DE_TRABALHO = 8;

  // Número dentro do limite; o que não é número vira 0.
  function numero(valor, minimo, maximo) {
    var n = typeof valor === 'number' ? valor : parseFloat(String(valor == null ? '' : valor).replace(',', '.'));
    if (!isFinite(n)) return 0;
    return Math.min(maximo, Math.max(minimo, n));
  }

  // entrada: { minutosDia, diasSemana, valorHora, meta (0 a 100) }
  function calcular(entrada) {
    var e = entrada || {};
    var minutosDia = numero(e.minutosDia, 0, 24 * 60);
    var diasSemana = numero(e.diasSemana, 0, 7);
    var valorHora = numero(e.valorHora, 0, 100000);
    var meta = numero(e.meta, 0, 100) / 100;

    var horasMesHoje = (minutosDia / 60) * diasSemana * SEMANAS_POR_MES;
    var horasMesLivres = horasMesHoje * meta;
    var horasAnoLivres = horasMesLivres * 12;

    return {
      horasMesHoje: horasMesHoje,
      custoMesHoje: horasMesHoje * valorHora,
      horasMesLivres: horasMesLivres,
      horasAnoLivres: horasAnoLivres,
      diasAnoLivres: horasAnoLivres / HORAS_POR_DIA_DE_TRABALHO,
      valorMesLivre: horasMesLivres * valorHora,
      valorAnoLivre: horasAnoLivres * valorHora,
      meta: Math.round(meta * 100),
      temValor: valorHora > 0
    };
  }

  function milhar(inteiro) {
    return String(inteiro).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function formatar(valor, formato) {
    var n = Math.round(valor);
    if (formato === 'moeda') return 'R$ ' + milhar(n);
    if (formato === 'horas') return milhar(n) + (n === 1 ? ' hora' : ' horas');
    if (formato === 'dias') return milhar(n) + (n === 1 ? ' dia' : ' dias');
    return milhar(n);
  }

  // Valor que aparece ao lado de cada controle deslizante.
  function rotuloControle(valor, unidade) {
    var n = numero(valor, 0, 100000);
    var texto = String(n).replace('.', ',');
    if (unidade === 'h') return texto + ' h';
    if (unidade === 'min') return texto + ' min';
    if (unidade === 'dias') return texto + (n === 1 ? ' dia' : ' dias');
    return texto;
  }

  function ligar(form) {
    var avisoTimer = null;

    function ler() {
      var minutos = 0;
      form.querySelectorAll('[data-minutos]').forEach(function (campo) {
        minutos += numero(campo.value, 0, 24 * 60) * numero(campo.getAttribute('data-minutos') || 1, 0, 60);
      });
      var dias = form.querySelector('[name="dias"]');
      var valor = form.querySelector('[name="valor"]');
      var meta = form.querySelector('[name="meta"]:checked');
      return {
        minutosDia: minutos,
        diasSemana: dias ? dias.value : 0,
        valorHora: valor ? valor.value : 0,
        meta: meta ? meta.value : 0
      };
    }

    function atualizar() {
      form.querySelectorAll('input[type="range"]').forEach(function (campo) {
        var saida = form.querySelector('output[for="' + campo.id + '"]');
        if (saida) saida.textContent = rotuloControle(campo.value, campo.getAttribute('data-unidade'));
        var min = parseFloat(campo.min) || 0;
        var max = parseFloat(campo.max) || 100;
        campo.style.setProperty('--preenchido', ((parseFloat(campo.value) - min) / (max - min || 1)) * 100 + '%');
      });

      var r = calcular(ler());
      form.querySelectorAll('[data-saida]').forEach(function (el) {
        el.textContent = formatar(r[el.getAttribute('data-saida')], el.getAttribute('data-formato'));
      });
      form.querySelectorAll('[data-meta]').forEach(function (el) {
        el.textContent = r.meta + '%';
      });
      form.querySelectorAll('[data-com-valor]').forEach(function (el) {
        el.hidden = !r.temValor;
      });
      form.querySelectorAll('[data-sem-valor]').forEach(function (el) {
        el.hidden = r.temValor;
      });

      // Leitor de tela: uma frase só, quando a pessoa para de mexer.
      var aviso = form.querySelector('[data-aviso]');
      if (aviso) {
        clearTimeout(avisoTimer);
        avisoTimer = setTimeout(function () {
          aviso.textContent = 'Voltam ' + formatar(r.horasMesLivres, 'horas') + ' por mês' +
            (r.temValor ? ', ' + formatar(r.valorAnoLivre, 'moeda') + ' por ano do seu tempo.' : '.');
        }, 600);
      }
    }

    form.addEventListener('input', atualizar);
    form.addEventListener('change', atualizar);
    form.addEventListener('submit', function (evento) { evento.preventDefault(); });
    form.setAttribute('data-pronto', '');
    atualizar();
  }

  if (typeof document !== 'undefined') {
    var iniciar = function () {
      document.querySelectorAll('form[data-simulador]').forEach(ligar);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
    else iniciar();
  }

  return {
    calcular: calcular,
    formatar: formatar,
    rotuloControle: rotuloControle,
    SEMANAS_POR_MES: SEMANAS_POR_MES,
    HORAS_POR_DIA_DE_TRABALHO: HORAS_POR_DIA_DE_TRABALHO
  };
});
