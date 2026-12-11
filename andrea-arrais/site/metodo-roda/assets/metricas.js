/*
 * Métricas do funil. Usa a ferramenta que já estiver na página (GA4/gtag,
 * Google Tag Manager/dataLayer, Meta Pixel, Plausible ou Umami) e sempre
 * dispara o evento DOM "roda:metrica" para a landing ligar em outra ferramenta.
 *
 * Privacidade: a função enviar() só aceita um nome de evento da lista abaixo.
 * Os parâmetros são montados aqui dentro, apenas com a origem da visita (utm_*)
 * e o nome da página. Não existe caminho para enviar respostas do diagnóstico.
 *
 * Compra confirmada NÃO é disparada no navegador: ela vem da integração nativa
 * da plataforma de pagamento, que só dispara com o pagamento aprovado.
 */
(function (raiz) {
  'use strict';

  var EVENTOS = {
    visita_campanha: { ga: 'visita_campanha', meta: ['trackCustom', 'VisitaCampanha'] },
    // Funil do diagnóstico: só o número da pergunta que a pessoa alcançou, nunca a resposta.
    diagnostico_iniciado: { ga: 'diagnostico_iniciado', meta: ['trackCustom', 'DiagnosticoIniciado'] },
    diagnostico_pergunta_2: { ga: 'diagnostico_pergunta_2', meta: ['trackCustom', 'DiagnosticoPergunta2'] },
    diagnostico_pergunta_3: { ga: 'diagnostico_pergunta_3', meta: ['trackCustom', 'DiagnosticoPergunta3'] },
    diagnostico_pergunta_4: { ga: 'diagnostico_pergunta_4', meta: ['trackCustom', 'DiagnosticoPergunta4'] },
    diagnostico_pergunta_5: { ga: 'diagnostico_pergunta_5', meta: ['trackCustom', 'DiagnosticoPergunta5'] },
    plano_gerado: { ga: 'plano_gerado', meta: ['trackCustom', 'PlanoGerado'] },
    // Clique em "Mandar pelo WhatsApp". O texto do plano não vai junto.
    plano_whatsapp: { ga: 'plano_whatsapp', meta: ['trackCustom', 'PlanoWhatsApp'] },
    clique_oferta: { ga: 'clique_oferta', meta: ['trackCustom', 'CliqueOferta'] },
    inicio_checkout: { ga: 'begin_checkout', meta: ['track', 'InitiateCheckout'] }
  };

  var CAMPOS_ORIGEM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

  function limparValor(v) {
    return String(v).toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 60);
  }

  // Lê só os parâmetros utm_* da URL atual, já limpos.
  function origem(busca) {
    var params = new URLSearchParams(busca == null ? raiz.location.search : busca);
    var saida = {};
    CAMPOS_ORIGEM.forEach(function (campo) {
      var v = params.get(campo);
      if (v) {
        v = limparValor(v);
        if (v) saida[campo] = v;
      }
    });
    return saida;
  }

  function temCampanha() {
    var o = origem();
    return Boolean(o.utm_source || o.utm_campaign);
  }

  // Leva a origem da visita adiante (página de oferta, checkout).
  function linkComOrigem(url) {
    var o = origem();
    var destino = new URL(url, raiz.location.href);
    Object.keys(o).forEach(function (campo) {
      if (!destino.searchParams.has(campo)) destino.searchParams.set(campo, o[campo]);
    });
    return destino.href;
  }

  function enviar(nome) {
    var ev = EVENTOS[nome];
    if (!ev) return false;

    var params = origem();
    params.pagina = limparValor(raiz.document.body.getAttribute('data-pagina') || 'desconhecida');

    try {
      if (typeof raiz.gtag === 'function') raiz.gtag('event', ev.ga, params);
      else if (Array.isArray(raiz.dataLayer)) raiz.dataLayer.push(Object.assign({ event: ev.ga }, params));
    } catch (e) { /* uma ferramenta com erro não derruba a página */ }
    try {
      if (typeof raiz.fbq === 'function') raiz.fbq(ev.meta[0], ev.meta[1], params);
    } catch (e) { /* idem */ }
    try {
      if (typeof raiz.plausible === 'function') raiz.plausible(nome, { props: params });
    } catch (e) { /* idem */ }
    try {
      if (raiz.umami && typeof raiz.umami.track === 'function') raiz.umami.track(nome, params);
    } catch (e) { /* idem */ }

    raiz.document.dispatchEvent(new CustomEvent('roda:metrica', { detail: { evento: nome, params: params } }));
    return true;
  }

  raiz.RodaMetricas = {
    EVENTOS: EVENTOS,
    origem: origem,
    temCampanha: temCampanha,
    linkComOrigem: linkComOrigem,
    enviar: enviar
  };
})(window);
