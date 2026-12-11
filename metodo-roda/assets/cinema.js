/*
 * Movimento da página. Só visual: nada aqui muda texto lido, foco ou dados.
 * - Entradas em cena: cada [data-revelar] aparece quando chega na tela.
 * - Números que contam ([data-contar]) quando o bloco deles entra.
 * - Rolagem: linha do tempo no topo, parallax do retrato e da roda (--p no .hero),
 *   faixa de frases que corre com a rolagem ([data-faixa], --f) e frase que
 *   acende palavra por palavra ([data-palavras]).
 * - Luz que segue o mouse no topo (só com mouse).
 * Sem JavaScript, sem IntersectionObserver ou com "reduzir movimento" ligado,
 * tudo fica visível e parado desde o início.
 */
(function (raiz) {
  'use strict';

  var doc = raiz.document;
  var alvos = Array.prototype.slice.call(doc.querySelectorAll('[data-revelar]'));
  var reduzir = raiz.matchMedia && raiz.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var quadroSeguinte = raiz.requestAnimationFrame
    ? raiz.requestAnimationFrame.bind(raiz)
    : function (f) { return setTimeout(f, 16); };

  function limitar(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  // Frase palavra por palavra: cada palavra ganha um span; o texto lido continua o mesmo.
  var frases = Array.prototype.slice.call(doc.querySelectorAll('[data-palavras]'))
    .filter(function (el) { return !el.children.length; })
    .map(function (el) {
      var partes = el.textContent.trim().split(/\s+/);
      el.textContent = '';
      var palavras = partes.map(function (texto, i) {
        if (i) el.appendChild(doc.createTextNode(' '));
        var s = doc.createElement('span');
        s.className = 'palavra-luz';
        s.textContent = texto;
        el.appendChild(s);
        return s;
      });
      return { el: el, palavras: palavras };
    });

  // Conta de 0 até o número, desacelerando no fim.
  function contar(el) {
    var alvo = Number(el.getAttribute('data-contar'));
    if (reduzir || !alvo) return;
    var inicio = null;
    var duracao = 1100;
    el.textContent = '0';
    quadroSeguinte(function passo(t) {
      if (inicio === null) inicio = t;
      var k = limitar((t - inicio) / duracao);
      el.textContent = String(Math.round(alvo * (1 - Math.pow(1 - k, 3))));
      if (k < 1) quadroSeguinte(passo);
    });
  }

  function revelar(el) {
    if (el.classList.contains('revelado')) return;
    el.classList.add('revelado');
    Array.prototype.forEach.call(el.querySelectorAll('[data-contar]'), contar);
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

  // ---------- Rolagem ----------

  var linha = doc.createElement('div');
  linha.className = 'linha-tempo';
  linha.setAttribute('aria-hidden', 'true');
  doc.body.appendChild(linha);

  var hero = doc.querySelector('.hero');
  var faixas = Array.prototype.slice.call(doc.querySelectorAll('[data-faixa]'));
  var pendente = false;

  function quadro() {
    pendente = false;
    var tela = raiz.innerHeight;
    var topo = raiz.pageYOffset || doc.documentElement.scrollTop;
    var total = doc.documentElement.scrollHeight - tela;
    linha.style.transform = 'scaleX(' + (total > 0 ? limitar(topo / total) : 0).toFixed(4) + ')';

    if (hero) {
      var altura = hero.offsetHeight || 1;
      if (topo < altura * 1.2) hero.style.setProperty('--p', limitar(topo / altura).toFixed(4));
    }

    faixas.forEach(function (f) {
      var r = f.getBoundingClientRect();
      if (r.bottom < -80 || r.top > tela + 80) return;
      f.style.setProperty('--f', limitar((tela - r.top) / (tela + r.height)).toFixed(4));
    });

    // Acende do momento em que o meio da frase passa 90% da tela até ele chegar a 52%.
    frases.forEach(function (fr) {
      var r = fr.el.getBoundingClientRect();
      var centro = r.top + r.height / 2;
      var p = limitar((tela * 0.9 - centro) / (tela * 0.38));
      var acesas = Math.round(p * fr.palavras.length);
      fr.palavras.forEach(function (w, i) {
        w.classList.toggle('acesa', i < acesas);
      });
    });
  }

  function agendar() {
    if (pendente) return;
    pendente = true;
    quadroSeguinte(quadro);
  }

  raiz.addEventListener('scroll', agendar, { passive: true });
  raiz.addEventListener('resize', agendar);
  quadro();

  // ---------- Luz que segue o mouse no topo ----------

  if (hero && raiz.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var luz = doc.createElement('div');
    luz.className = 'luz';
    luz.setAttribute('aria-hidden', 'true');
    hero.appendChild(luz);
    var mx = 0;
    var my = 0;
    var luzPendente = false;
    hero.addEventListener('pointermove', function (ev) {
      var r = hero.getBoundingClientRect();
      mx = ev.clientX - r.left;
      my = ev.clientY - r.top;
      if (luzPendente) return;
      luzPendente = true;
      quadroSeguinte(function () {
        luzPendente = false;
        hero.style.setProperty('--mx', mx + 'px');
        hero.style.setProperty('--my', my + 'px');
        hero.classList.add('com-luz');
      });
    });
    hero.addEventListener('pointerleave', function () {
      hero.classList.remove('com-luz');
    });
  }
})(window);
