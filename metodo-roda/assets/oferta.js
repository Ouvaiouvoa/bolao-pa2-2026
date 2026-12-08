/*
 * Página do Método RODA. Decide o que mostrar a partir de RODA_CONFIG:
 *  - "venda":     todos os campos de venda preenchidos e checkout https
 *  - "interesse": sem venda, mas com captura conectada e marcada como testada
 *  - "fechado":   nenhum dos dois; a página diz que as inscrições não abriram
 * Nunca mostra preço, botão de pagamento ou confirmação sem dado oficial.
 */
(function (global, fabrica) {
  var api = fabrica(global);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else global.RodaOferta = api;
})(typeof self !== 'undefined' ? self : this, function (raiz) {
  'use strict';

  function preenchido(v) {
    return typeof v === 'string' ? v.trim().length > 0 : v != null;
  }

  function urlHttps(url) {
    if (!preenchido(url)) return false;
    try {
      return new URL(url).protocol === 'https:';
    } catch (e) {
      return false;
    }
  }

  // Lista o que falta para vender (vazio = pode vender).
  function faltaParaVender(cfg) {
    var o = (cfg && cfg.oferta) || {};
    var falta = [];
    if (!Array.isArray(o.oQueRecebe) || o.oQueRecebe.filter(preenchido).length === 0) falta.push('oQueRecebe');
    if (!preenchido(o.comoAcessa)) falta.push('comoAcessa');
    if (!preenchido(o.preco)) falta.push('preco');
    if (!preenchido(o.posCompra)) falta.push('posCompra');
    if (!urlHttps(o.checkoutUrl)) falta.push('checkoutUrl');
    return falta;
  }

  function modo(cfg) {
    if (faltaParaVender(cfg).length === 0) return 'venda';
    var c = (cfg && cfg.captura) || {};
    if (urlHttps(c.endpoint) && c.testada === true) return 'interesse';
    return 'fechado';
  }

  // ---------- Interface (só no navegador) ----------

  function iniciar(doc, cfg, metricas) {
    var m = modo(cfg);
    var o = cfg.oferta;
    doc.body.setAttribute('data-modo', m);

    var paraQuem = doc.getElementById('para-quem-texto');
    if (paraQuem && preenchido(o.paraQuem)) paraQuem.textContent = o.paraQuem;

    // Voltar ao plano: volta no histórico quando veio da landing (o plano continua na tela).
    var voltar = doc.querySelectorAll('[data-voltar-plano]');
    Array.prototype.forEach.call(voltar, function (a) {
      a.href = metricas.linkComOrigem('index.html#resultado');
      a.addEventListener('click', function (ev) {
        var ref = doc.referrer ? new URL(doc.referrer) : null;
        if (ref && ref.origin === raiz.location.origin && raiz.history.length > 1) {
          ev.preventDefault();
          raiz.history.back();
        }
      });
    });

    var insta = doc.querySelectorAll('[data-instagram]');
    Array.prototype.forEach.call(insta, function (a) {
      if (preenchido(cfg.instagram)) {
        a.href = 'https://www.instagram.com/' + encodeURIComponent(cfg.instagram) + '/';
        a.textContent = 'Acompanhar @' + cfg.instagram + ' no Instagram';
      } else {
        a.remove();
      }
    });

    var blocos = { venda: 'bloco-venda', interesse: 'bloco-interesse', fechado: 'bloco-fechado' };
    Object.keys(blocos).forEach(function (chave) {
      var el = doc.getElementById(blocos[chave]);
      if (!el) return;
      if (chave === m) el.hidden = false;
      else el.remove(); // fora do modo atual, o bloco nem fica no HTML
    });

    if (m === 'venda') montarVenda(doc, o, metricas);
    if (m === 'interesse') montarInteresse(doc, cfg, metricas);
  }

  function montarVenda(doc, o, metricas) {
    var lista = doc.getElementById('venda-recebe');
    o.oQueRecebe.filter(preenchido).forEach(function (item) {
      var li = doc.createElement('li');
      li.textContent = item;
      lista.appendChild(li);
    });
    doc.getElementById('venda-acesso').textContent = o.comoAcessa;
    doc.getElementById('venda-preco').textContent = o.preco;
    var cond = doc.getElementById('venda-condicoes');
    if (preenchido(o.condicoes)) cond.textContent = o.condicoes;
    else cond.remove();
    doc.getElementById('venda-pos').textContent = o.posCompra;

    var botao = doc.getElementById('botao-checkout');
    botao.href = metricas.linkComOrigem(o.checkoutUrl);
    botao.addEventListener('click', function () {
      metricas.enviar('inicio_checkout');
    });
  }

  function montarInteresse(doc, cfg, metricas) {
    var form = doc.getElementById('form-interesse');
    var email = doc.getElementById('interesse-email');
    var aceite = doc.getElementById('interesse-aceite');
    var botao = doc.getElementById('botao-interesse');
    var status = doc.getElementById('interesse-status');
    var erroEmail = doc.getElementById('interesse-email-erro');
    var erroAceite = doc.getElementById('interesse-aceite-erro');

    function marcar(campo, erroEl, msg) {
      if (msg) {
        campo.setAttribute('aria-invalid', 'true');
        erroEl.textContent = msg;
        erroEl.hidden = false;
      } else {
        campo.removeAttribute('aria-invalid');
        erroEl.textContent = '';
        erroEl.hidden = true;
      }
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      status.textContent = '';
      status.className = 'status';
      var valorEmail = email.value.trim();
      var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valorEmail);
      marcar(email, erroEmail, emailOk ? '' : 'Escreva um e-mail válido, como nome@exemplo.com.');
      marcar(aceite, erroAceite, aceite.checked ? '' : 'Marque a caixa para receber o aviso.');
      if (!emailOk) { email.focus(); return; }
      if (!aceite.checked) { aceite.focus(); return; }

      botao.disabled = true;
      botao.textContent = 'Enviando...';
      var cabecalhos = Object.assign({ 'Content-Type': 'application/json' }, cfg.captura.cabecalhos || {});
      raiz.fetch(cfg.captura.endpoint, {
        method: 'POST',
        headers: cabecalhos,
        body: JSON.stringify({ email: valorEmail, origem: metricas.origem(), pagina: 'oferta' })
      }).then(function (resp) {
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        form.reset();
        status.className = 'status status-ok';
        status.textContent = 'Pronto. Seu e-mail entrou na lista de interesse do Método RODA.';
      }).catch(function () {
        status.className = 'status status-erro';
        status.textContent = 'Não deu para registrar agora. Seu e-mail não foi salvo. Tente de novo em alguns minutos.';
      }).then(function () {
        botao.disabled = false;
        botao.textContent = 'Entrar na lista de interesse';
      });
    });
  }

  return { modo: modo, faltaParaVender: faltaParaVender, urlHttps: urlHttps, iniciar: iniciar };
});
