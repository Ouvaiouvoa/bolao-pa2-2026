/*
 * Dados oficiais da oferta. Preencha SÓ com informação aprovada.
 * Enquanto faltar qualquer campo de venda, a página de oferta não mostra
 * preço nem botão de pagamento. Veja LEIA-ME.md, seção "O que falta para vender".
 */
window.RODA_CONFIG = {
  // Endereço público da landing de entrada (vai no fim do plano copiado).
  urlLanding: 'https://andreaarrais.grupoverticee.com.br/metodo-roda/',

  // Perfil do Instagram (sem @).
  instagram: 'andreaarraiss',

  // Retrato enviado em 08/12/2026 (só recortada a barra do print e reduzido o tamanho;
  // o rosto não foi alterado). alt vazio: a foto é decorativa ao lado do título.
  avatar: { src: 'assets/retrato.jpg', alt: '' },

  oferta: {
    nome: 'Método RODA',
    // Texto do brief de 08/12/2026.
    paraQuem: 'Para você que é dono ou gestor, virou o gargalo da própria operação e quer que ela rode sem depender de você pra tudo.',

    // ---- Campos de venda: todos obrigatórios para o botão de pagamento aparecer ----
    oQueRecebe: null, // lista de itens oficiais, ex.: ['...', '...']
    comoAcessa: null, // texto oficial
    preco: null, // texto exato, como aparece no checkout
    condicoes: null, // opcional: parcelamento ou outra condição oficial
    posCompra: null, // o que acontece depois da compra (texto oficial)
    checkoutUrl: null // link do produto na plataforma de pagamento (https)
  },

  // Lista de interesse. O formulário só aparece com endpoint E testada: true,
  // depois de um envio real conferido no destino.
  captura: {
    endpoint: null,
    cabecalhos: {},
    testada: false
  }
};
