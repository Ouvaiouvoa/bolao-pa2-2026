/*
 * Entradas em cena: cada elemento com [data-revelar] aparece quando chega na tela.
 * Sem JavaScript, sem IntersectionObserver ou com "reduzir movimento" ligado,
 * tudo fica visível desde o início.
 */
(function (raiz) {
  'use strict';

  var doc = raiz.document;
  var alvos = Array.prototype.slice.call(doc.querySelectorAll('[data-revelar]'));
  var reduzir = raiz.matchMedia && raiz.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function revelar(el) {
    el.classList.add('revelado');
  }

  if (reduzir || !('IntersectionObserver' in raiz)) {
    alvos.forEach(revelar);
    return;
  }

  var observador = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (entrada) {
      if (entrada.isIntersecting) {
        revelar(entrada.target);
        observador.unobserve(entrada.target);
      }
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.12 });

  alvos.forEach(function (el) {
    observador.observe(el);
  });

  // Quem chega por um link com âncora (ou foca um campo) não pode ver bloco vazio.
  doc.addEventListener('focusin', function (ev) {
    var bloco = ev.target.closest && ev.target.closest('[data-revelar]');
    if (bloco) revelar(bloco);
  });
})(window);
