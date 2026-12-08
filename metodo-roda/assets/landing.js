/*
 * Landing de entrada: diagnóstico de cinco perguntas, plano de 7 dias na tela,
 * "Copiar meu plano" e ponte para o Método RODA.
 * As respostas ficam só no aparelho (sessionStorage desta aba, para o plano
 * continuar na tela quando a pessoa volta da página de oferta).
 */
(function (raiz) {
  'use strict';

  var doc = raiz.document;
  var Plano = raiz.RodaPlano;
  var Metricas = raiz.RodaMetricas;
  var cfg = raiz.RODA_CONFIG || {};
  var CHAVE = 'roda-plano-respostas';

  var form = doc.getElementById('form-diagnostico');
  var statusForm = doc.getElementById('form-status');
  var secaoResultado = doc.getElementById('resultado');
  var secaoPonte = doc.getElementById('ponte');
  var tituloResultado = doc.getElementById('resultado-titulo');
  var listaResumo = doc.getElementById('resultado-resumo');
  var listaEtapas = doc.getElementById('resultado-etapas');
  var botaoCopiar = doc.getElementById('botao-copiar');
  var statusCopia = doc.getElementById('copia-status');
  var areaManual = doc.getElementById('copia-manual');
  var ctaOferta = doc.getElementById('cta-oferta');

  var textoAtual = '';
  var planoJaContado = false;
  var tentouEnviar = false;

  function campo(id) {
    return doc.getElementById('q-' + id);
  }

  function rolarPara(el) {
    var suave = !raiz.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' });
  }

  function focarPrimeiraPergunta() {
    var primeiro = campo(Plano.PERGUNTAS[0].id);
    rolarPara(doc.getElementById('diagnostico'));
    primeiro.focus({ preventScroll: true });
  }

  function lerRespostas() {
    var r = {};
    Plano.PERGUNTAS.forEach(function (p) {
      r[p.id] = campo(p.id).value;
    });
    return r;
  }

  function mostrarErros(erros) {
    Plano.PERGUNTAS.forEach(function (p) {
      var input = campo(p.id);
      var erroEl = doc.getElementById('erro-' + p.id);
      var msg = erros[p.id];
      if (msg) {
        input.setAttribute('aria-invalid', 'true');
        erroEl.textContent = msg;
        erroEl.hidden = false;
      } else {
        input.removeAttribute('aria-invalid');
        erroEl.textContent = '';
        erroEl.hidden = true;
      }
    });
  }

  function el(tag, classe, texto) {
    var e = doc.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    return e;
  }

  function desenhar(plano) {
    listaResumo.textContent = '';
    plano.resumo.forEach(function (item) {
      var linha = el('div', 'resumo-item');
      linha.appendChild(el('dt', null, item.rotulo));
      linha.appendChild(el('dd', null, item.valor));
      listaResumo.appendChild(linha);
    });

    listaEtapas.textContent = '';
    plano.etapas.forEach(function (e) {
      var li = el('li', 'etapa');
      li.setAttribute('data-etapa', e.id);
      var cab = el('h3', 'etapa-titulo');
      cab.appendChild(el('span', 'etapa-dias', e.dias));
      cab.appendChild(el('span', 'etapa-nome', e.nome));
      li.appendChild(cab);
      li.appendChild(el('p', 'etapa-objetivo', e.objetivo));
      var base = el('p', 'etapa-base');
      base.appendChild(el('span', 'etapa-base-rotulo', e.base.rotulo + ': '));
      base.appendChild(el('span', 'etapa-base-valor', e.base.valor));
      li.appendChild(base);
      var ul = el('ul', 'etapa-itens');
      e.itens.forEach(function (i) {
        ul.appendChild(el('li', null, i));
      });
      li.appendChild(ul);
      listaEtapas.appendChild(li);
    });
  }

  function gerar(respostas, opcoes) {
    var plano = Plano.montar(respostas);
    textoAtual = Plano.texto(plano, cfg.urlLanding || (raiz.location.origin + raiz.location.pathname));
    desenhar(plano);
    secaoResultado.hidden = false;
    secaoPonte.hidden = false;
    areaManual.hidden = true;
    statusCopia.textContent = '';

    try {
      raiz.sessionStorage.setItem(CHAVE, JSON.stringify(respostas));
    } catch (e) { /* modo privado sem storage: o plano só não sobrevive ao recarregar */ }

    if (!opcoes.restaurado) {
      if (!planoJaContado) {
        Metricas.enviar('plano_gerado');
        planoJaContado = true;
      }
      rolarPara(secaoResultado);
      tituloResultado.focus({ preventScroll: true });
    }
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    tentouEnviar = true;
    var v = Plano.validar(lerRespostas());
    mostrarErros(v.erros);
    var faltam = Object.keys(v.erros);
    if (!v.ok) {
      statusForm.textContent = faltam.length === 1
        ? 'Falta 1 resposta para montar o plano.'
        : 'Faltam ' + faltam.length + ' respostas para montar o plano.';
      campo(faltam[0]).focus();
      return;
    }
    statusForm.textContent = '';
    gerar(v.respostas, { restaurado: false });
  });

  // Depois da primeira tentativa, o erro some assim que a pessoa corrige.
  Plano.PERGUNTAS.forEach(function (p) {
    campo(p.id).addEventListener('input', function () {
      if (!tentouEnviar) return;
      var v = Plano.validar(lerRespostas());
      var so = {};
      Object.keys(v.erros).forEach(function (k) {
        var erroVisivel = !doc.getElementById('erro-' + k).hidden;
        if (erroVisivel) so[k] = v.erros[k];
      });
      mostrarErros(so);
      if (v.ok) statusForm.textContent = '';
    });
  });

  // ---------- Copiar ----------

  function copiarPorComando(texto) {
    var t = doc.createElement('textarea');
    t.value = texto;
    t.setAttribute('readonly', '');
    t.style.position = 'fixed';
    t.style.top = '-1000px';
    doc.body.appendChild(t);
    t.select();
    t.setSelectionRange(0, texto.length);
    var ok = false;
    try {
      ok = doc.execCommand('copy');
    } catch (e) {
      ok = false;
    }
    doc.body.removeChild(t);
    return ok;
  }

  function copiou() {
    areaManual.hidden = true;
    statusCopia.className = 'status status-ok';
    statusCopia.textContent = 'Plano copiado. Cole no WhatsApp ou nas Notas.';
  }

  function naoCopiou() {
    areaManual.value = textoAtual;
    areaManual.hidden = false;
    statusCopia.className = 'status status-erro';
    statusCopia.textContent = 'Não deu para copiar sozinho. O plano está na caixa abaixo: toque nela, selecione tudo e copie.';
    areaManual.focus();
    areaManual.select();
  }

  botaoCopiar.addEventListener('click', function () {
    if (!textoAtual) return;
    statusCopia.textContent = '';
    var api = raiz.navigator.clipboard;
    if (api && typeof api.writeText === 'function' && raiz.isSecureContext) {
      api.writeText(textoAtual).then(copiou, function () {
        if (copiarPorComando(textoAtual)) copiou();
        else naoCopiou();
      });
    } else if (copiarPorComando(textoAtual)) {
      copiou();
    } else {
      naoCopiou();
    }
  });

  doc.getElementById('botao-editar').addEventListener('click', focarPrimeiraPergunta);

  // ---------- Entrada e ponte ----------

  var botaoComecar = doc.getElementById('botao-comecar');
  botaoComecar.addEventListener('click', function (ev) {
    ev.preventDefault();
    focarPrimeiraPergunta();
  });

  ctaOferta.href = Metricas.linkComOrigem('oferta.html');
  ctaOferta.addEventListener('click', function () {
    Metricas.enviar('clique_oferta');
  });

  // Avatar aprovado (só se estiver configurado).
  if (cfg.avatar && cfg.avatar.src) {
    var slot = doc.getElementById('avatar');
    var img = doc.createElement('img');
    img.src = cfg.avatar.src;
    img.alt = cfg.avatar.alt || '';
    img.width = 96;
    img.height = 96;
    slot.appendChild(img);
    slot.hidden = false;
  }

  if (Metricas.temCampanha()) Metricas.enviar('visita_campanha');

  // Volta da página de oferta: o plano continua na tela.
  try {
    var salvo = JSON.parse(raiz.sessionStorage.getItem(CHAVE) || 'null');
    if (salvo) {
      var v = Plano.validar(salvo);
      if (v.ok) {
        Plano.PERGUNTAS.forEach(function (p) {
          campo(p.id).value = v.respostas[p.id];
        });
        gerar(v.respostas, { restaurado: true });
        if (raiz.location.hash === '#resultado') rolarPara(secaoResultado);
      }
    }
  } catch (e) { /* storage indisponível ou corrompido: começa do zero */ }
})(window);
