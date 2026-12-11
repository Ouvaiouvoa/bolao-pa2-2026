// Configuração FICTÍCIA usada só nos testes do modo venda.
// Os valores abaixo não são a oferta real: servem para conferir que a página
// mostra exatamente o que estiver no config e leva ao link configurado.
'use strict';

module.exports = function configOficial() {
  return {
    urlLanding: 'https://andreaarrais.grupoverticee.com.br/metodo-roda/',
    instagram: 'andreaarraiss',
    avatar: null,
    oferta: {
      nome: 'Método RODA',
      paraQuem: 'Para você que é dono ou gestor, virou o gargalo da própria operação e quer que ela rode sem depender de você pra tudo.',
      oQueRecebe: ['ITEM DE TESTE 1', 'ITEM DE TESTE 2'],
      comoAcessa: 'ACESSO DE TESTE',
      preco: 'PRECO DE TESTE 123',
      condicoes: 'CONDICAO DE TESTE',
      posCompra: 'POS COMPRA DE TESTE',
      checkoutUrl: 'https://pagamento.exemplo.test/produto-teste?ref=abc'
    },
    captura: { endpoint: null, cabecalhos: {}, testada: false }
  };
};
