/*
 * Landing de entrada: diagnóstico da agenda em cinco perguntas (uma por tela, com
 * opções de toque), plano de 7 dias na tela, "Mandar pelo WhatsApp", "Copiar meu plano"
 * e ponte para o Método RODA.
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
  var progressoTexto = doc.getElementById('progresso-texto');
  var progressoBarra = doc.getElementById('progresso-barra');

  var botaoWhats = doc.getElementById('botao-whatsapp');
  var botaoVoltar = doc.getElementById('botao-voltar');
  var botaoProxima = doc.getElementById('botao-proxima');
  var botaoGerar = doc.getElementById('botao-gerar');

  // Um passo por pergunta, na ordem de Plano.PERGUNTAS.
  var passos = Plano.PERGUNTAS.map(function (p) {
    return form.querySelector('.passo[data-pergunta="' + p.id + '"]');
  });
  var ULTIMO = passos.length - 1;

  var textoAtual = '';
  var planoJaContado = false;
  var tentouEnviar = false;
  var atual = 0;
  var alcancou = 0; // maior pergunta já mostrada: cada uma é contada uma vez
  var iniciou = false;

  function campo(id) {
    return doc.getElementById('q-' + id);
  }

  function rolarPara(el) {
    var suave = !raiz.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' });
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

  // ---------- Uma pergunta por tela ----------

  function mostrarPasso(n, opcoes) {
    opcoes = opcoes || {};
    atual = n;
    passos.forEach(function (p, i) {
      p.classList.toggle('ativo', i === n);
    });
    progressoTexto.textContent = 'Pergunta ' + (n + 1) + ' de ' + passos.length;
    progressoBarra.style.setProperty('--p', String((n + 1) / passos.length));
    botaoVoltar.hidden = n === 0;
    botaoProxima.hidden = n === ULTIMO;
    botaoGerar.hidden = n !== ULTIMO;
    statusForm.textContent = '';

    if (n > alcancou) {
      alcancou = n;
      Metricas.enviar('diagnostico_pergunta_' + (n + 1));
    }
    if (opcoes.focar) {
      if (form.getBoundingClientRect().top < 0) rolarPara(form);
      doc.getElementById('titulo-' + Plano.PERGUNTAS[n].id).focus({ preventScroll: true });
    }
  }

  // Valida só a pergunta da vez; o erro aparece embaixo do campo.
  function passoValido(n) {
    var id = Plano.PERGUNTAS[n].id;
    var v = Plano.validar(lerRespostas());
    var so = {};
    if (v.erros[id]) so[id] = v.erros[id];
    mostrarErros(so);
    if (so[id]) {
      tentouEnviar = true;
      campo(id).focus();
      return false;
    }
    return true;
  }

  function avancar() {
    if (!passoValido(atual)) return;
    if (atual < ULTIMO) mostrarPasso(atual + 1, { focar: true });
    else concluir();
  }

  function concluir() {
    tentouEnviar = true;
    var v = Plano.validar(lerRespostas());
    var faltam = Object.keys(v.erros);
    if (!v.ok) {
      // Leva à primeira pergunta que falta (a pessoa pode ter voltado e apagado uma resposta).
      var primeira = Plano.PERGUNTAS.map(function (p) { return p.id; }).indexOf(faltam[0]);
      mostrarPasso(primeira);
      mostrarErros(v.erros);
      statusForm.textContent = faltam.length === 1
        ? 'Falta 1 resposta para montar o plano.'
        : 'Faltam ' + faltam.length + ' respostas para montar o plano.';
      campo(faltam[0]).focus();
      return;
    }
    statusForm.textContent = '';
    gerar(v.respostas, { restaurado: false });
  }

  // Marca a opção que corresponde ao que está escrito no campo.
  function marcarSugestoes(passo, valor) {
    Array.prototype.forEach.call(passo.querySelectorAll('.sugestao'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-valor') === valor));
    });
  }

  Array.prototype.forEach.call(form.querySelectorAll('.sugestao'), function (botao) {
    botao.addEventListener('click', function () {
      var passo = botao.closest('.passo');
      var input = campo(passo.getAttribute('data-pergunta'));
      var valor = botao.getAttribute('data-valor');
      input.value = valor;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      // Modelo de regra: o cursor já cai no ___ para a pessoa digitar o limite.
      var lacuna = valor.indexOf(Plano.LACUNA);
      if (lacuna !== -1) {
        input.focus();
        input.setSelectionRange(lacuna, lacuna + Plano.LACUNA.length);
      }
    });
  });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (atual < ULTIMO) avancar();
    else concluir();
  });

  botaoProxima.addEventListener('click', avancar);
  botaoVoltar.addEventListener('click', function () {
    mostrarPasso(atual - 1, { focar: true });
  });

  // Enter no campo passa para a próxima pergunta (ou monta o plano na última).
  passos.forEach(function (passo) {
    passo.querySelector('.campo').addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' || ev.isComposing) return;
      ev.preventDefault();
      avancar();
    });
  });

  // Primeira resposta (toque ou digitação) conta como diagnóstico iniciado.
  form.addEventListener('input', function () {
    if (iniciou) return;
    iniciou = true;
    Metricas.enviar('diagnostico_iniciado');
  });

  // Depois da primeira tentativa, o erro some assim que a pessoa corrige.
  Plano.PERGUNTAS.forEach(function (p, n) {
    campo(p.id).addEventListener('input', function () {
      marcarSugestoes(passos[n], campo(p.id).value);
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

  function irParaDiagnostico(passo) {
    if (passo !== atual) mostrarPasso(passo);
    rolarPara(doc.getElementById('diagnostico'));
    doc.getElementById('titulo-' + Plano.PERGUNTAS[passo].id).focus({ preventScroll: true });
  }

  // ---------- Plano ----------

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

    listaResumo.style.setProperty('--i', '0');
    listaEtapas.textContent = '';
    plano.etapas.forEach(function (e, n) {
      var li = el('li', 'etapa');
      li.setAttribute('data-etapa', e.id);
      li.style.setProperty('--i', String(n + 1));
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
    // O WhatsApp abre com o plano pronto; a pessoa escolhe para quem mandar.
    botaoWhats.href = 'https://wa.me/?text=' + encodeURIComponent(textoAtual);
    secaoResultado.classList.remove('em-cena');
    secaoResultado.hidden = false;
    void secaoResultado.offsetWidth; // reinicia a animação quando o plano é refeito
    secaoResultado.classList.add('em-cena');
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

  botaoWhats.addEventListener('click', function () {
    Metricas.enviar('plano_whatsapp');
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

  doc.getElementById('botao-editar').addEventListener('click', function () {
    irParaDiagnostico(0);
  });

  // ---------- Entrada e ponte ----------

  var botaoComecar = doc.getElementById('botao-comecar');
  botaoComecar.addEventListener('click', function (ev) {
    ev.preventDefault();
    irParaDiagnostico(atual);
  });

  // Os dois caminhos para a oferta (ponte e perguntas frequentes) levam a origem da visita.
  [ctaOferta, doc.getElementById('faq-oferta')].forEach(function (link) {
    if (!link) return;
    link.href = Metricas.linkComOrigem('oferta.html');
    link.addEventListener('click', function () {
      Metricas.enviar('clique_oferta');
    });
  });

  // Instagram da seção "Quem está por trás" segue o config.js.
  if (cfg.instagram) {
    Array.prototype.forEach.call(doc.querySelectorAll('[data-instagram]'), function (a) {
      a.href = 'https://www.instagram.com/' + encodeURIComponent(cfg.instagram) + '/';
      a.textContent = 'Seguir @' + cfg.instagram + ' no Instagram';
    });
  }

  // Avatar aprovado (só se estiver configurado).
  if (cfg.avatar && cfg.avatar.src) {
    var slot = doc.getElementById('avatar');
    var img = doc.createElement('img');
    img.src = cfg.avatar.src;
    img.alt = cfg.avatar.alt || '';
    img.decoding = 'async';
    slot.appendChild(img);
    slot.hidden = false;
    doc.getElementById('abertura').classList.add('com-retrato');
  }

  mostrarPasso(0);

  if (Metricas.temCampanha()) Metricas.enviar('visita_campanha');

  // Volta da página de oferta: o plano continua na tela.
  try {
    var salvo = JSON.parse(raiz.sessionStorage.getItem(CHAVE) || 'null');
    if (salvo) {
      var v = Plano.validar(salvo);
      if (v.ok) {
        Plano.PERGUNTAS.forEach(function (p, n) {
          campo(p.id).value = v.respostas[p.id];
          marcarSugestoes(passos[n], v.respostas[p.id]);
        });
        // Já respondeu nesta aba: não conta de novo início nem perguntas.
        iniciou = true;
        alcancou = ULTIMO;
        gerar(v.respostas, { restaurado: true });
        if (raiz.location.hash === '#resultado') rolarPara(secaoResultado);
      }
    }
  } catch (e) { /* storage indisponível ou corrompido: começa do zero */ }
})(window);
