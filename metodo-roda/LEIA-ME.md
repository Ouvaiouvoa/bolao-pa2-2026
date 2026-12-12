# Método RODA · caminho de venda a partir do plano gratuito

Funil: Instagram → comentário PLANO → link no direct → diagnóstico gratuito → plano de 7 dias na tela → página do Método RODA → checkout → confirmação e acesso.

Branch: `claude/stoic-galileo-17nqc9` do repositório `bolao-pa2-2026`. **Não junte no `main`**: o `main` publica o repositório inteiro no GitHub Pages, e esta pasta iria ao ar no endereço do bolão.

## Status em 08/12/2026

**Não está pronto para vender nem para captar interesse.** O trecho do link do direct até o plano na tela está pronto e testado. A página do Método RODA funciona, mas mostra que as inscrições não abriram, porque ainda não há oferta oficial, checkout nem destino para a lista.

**Publicação (decidida em 11/12):** esta pasta vai para `https://andreaarrais.grupoverticee.com.br/metodo-roda/`, dentro do site da Andréa Arrais (página principal em [`../andrea-arrais/`](../andrea-arrais/LEIA-ME.md), protótipo do Roda Comigo em [`../roda-comigo/`](../roda-comigo/LEIA-ME.md)). O pacote do site inteiro sai de `npm run montar` na pasta `andrea-arrais`, e o passo a passo está em [`../andrea-arrais/PUBLICAR.md`](../andrea-arrais/PUBLICAR.md). O plano anterior, de 10/12, era usar `rodasemvoce.haxiscore.com.br` ([`PUBLICAR-HAXISCORE.md`](PUBLICAR-HAXISCORE.md), agora só histórico). O `npm run pacote` daqui continua gerando o pacote só do Método RODA. Até o site novo ir ao ar, vale o bloqueio abaixo.

Bloqueio principal: a landing antiga, `https://rodasemvoce.haxiscore.com.br/`, está hospedada no Sites do ChatGPT e pede login ("Sign in required · Continue with ChatGPT"). Todas as rotas respondem 401, inclusive `/robots.txt`. Quem tocou no link antigo do direct caiu numa tela de login, não na landing. O código dessa landing também não está em nenhum repositório nem no Drive que esta sessão acessa, por isso este trabalho foi feito como módulo para levar até ela.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | Landing de entrada sobre a agenda como gargalo do gestor: título, botão "Quero meu plano", seções numeradas, cinco perguntas (uma por tela, com opções de toque), plano de 7 dias, "Mandar pelo WhatsApp", "Copiar meu plano", ponte para o Método RODA e perguntas frequentes. |
| `oferta.html` | Página do Método RODA. Mostra venda, lista de interesse ou "inscrições não abertas", conforme o `config.js`. |
| `config.js` | Dados oficiais da oferta, do checkout, da lista e do avatar. Hoje só tem o que é oficial; o resto está `null`. |
| `assets/simulador.js` | Simulador de ganho (seção 06, "A conta", e a mesma seção na página do Roda Comigo): conta de horas e reais com os números da pessoa. Não usa a rede nem guarda nada. |
| `assets/plano.js` | Monta o plano a partir das respostas e gera o texto para copiar. Não usa a rede. |
| `assets/landing.js` | Comportamento da landing (perguntas em passos, opções de toque, validação, plano na tela, WhatsApp, cópia, métricas). |
| `assets/oferta.js` | Regras da página de oferta (quando pode vender, quando mostra a lista). |
| `assets/metricas.js` | Eventos do funil para a ferramenta de métricas que estiver na página. |
| `assets/cinema.js` | Movimento da página: entradas em cena, números que contam, parallax do topo, faixa de frases, frase que acende palavra por palavra, linha do tempo da rolagem e luz do mouse. Só visual. |
| `assets/roda.css` | Visual cinematográfico: preto profundo, títulos condensados em caixa alta, verde `#00C87A` como única cor de destaque. |
| `assets/mockup-plano.webp` | Print real do plano de 7 dias, com respostas de exemplo, mostrado num celular na seção 02 e no cartão da página principal. |
| `assets/fontes/` | Fontes Anton (títulos) e Inter (texto), servidas pelo próprio site, com as licenças OFL. |
| `mensagem-direct.txt` | Mensagem do direct com o link e a origem da visita. |
| `PUBLICAR-HAXISCORE.md` | Histórico: o plano de 10/12 para `rodasemvoce.haxiscore.com.br`, trocado em 11/12 por `andreaarrais.grupoverticee.com.br` (veja `../andrea-arrais/PUBLICAR.md`). |
| `tests/arquivos.js` | Lista dos arquivos que vão para o ar (usada pelo pacote e pela montagem do site completo). |
| `tests/` | Testes (unidade e navegador), servidor local, verificação e o gerador do pacote (`npm run pacote`). |

## Tema da landing

Desde 08/12 a landing fala do maior gargalo do dono ou gestor: **a agenda**. Quando toda decisão espera uma brecha dele, a operação anda no ritmo da agenda.

- **Diagnóstico (5 perguntas, uma por tela):** o que mais toma a agenda; que decisão a equipe sempre espera; quem poderia decidir no lugar; que regra deixaria essa pessoa decidir sem chamar; como saber que funcionou.
  - Nas perguntas 1, 3 e 5 a pessoa pode tocar numa opção pronta ou escrever do seu jeito. A pergunta 2 (a decisão) é sempre escrita.
  - A pergunta 4 traz dois modelos de regra com um espaço `___`. Ao tocar, o cursor já cai no espaço; o plano só sai quando ele vira um limite (ex.: "10% de desconto").
  - Barra "Pergunta N de 5", botão "Voltar" que mantém as respostas e Enter para passar à próxima.
- **Depois do plano:** "Mandar pelo WhatsApp" abre o WhatsApp com o plano pronto, sem número, para a pessoa escolher a conversa (a dica é mandar para si mesma). "Copiar meu plano" continua.
- **Plano de 7 dias, nos quatro movimentos do Método RODA:** Reconhecer (dias 1 e 2), Organizar (3 e 4), Delegar (5 e 6) e Acompanhar (dia 7). No fim: manter, ajustar ou trocar.
- **Um método só, com nome:** a página não usa mais os "quatro atos" sem nome da versão anterior. O plano gratuito e a oferta falam do mesmo Método RODA.
- **Ponte:** "Você tirou uma decisão da sua agenda. Agora, como fazer a operação inteira rodar sem depender de você pra tudo?" (adaptada da frase do brief, que falava de testar uma ideia).

A versão anterior, sobre testar uma ideia, está no histórico do git (commit `62fe19e`).

**Movimento (desde 11/12).** Tudo em `assets/cinema.js` e no fim do `assets/roda.css`:
- Topo: a foto sai do escuro com um zoom lento; foto e roda descem mais devagar que o texto quando a página rola (parallax); uma luz atravessa a palavra "gargalo"; no computador, um brilho verde segue o mouse e o texto do topo sobe e some com a rolagem.
- Faixa entre o topo e a seção 01 com a frase da bio, "A operação roda sem você / Você volta a liderar", em letras grandes que correm de lado conforme a rolagem (não anda sozinha). Na página da oferta, a faixa traz os quatro movimentos e "Método RODA".
- Títulos de seção entram numa cortina de baixo para cima, o traço verde dos rótulos cresce, os números 5 e 7 contam, as letras R, O, D, A giram para o lugar, um reflexo passa pelos botões verdes e uma linha verde no topo mostra quanto da página já foi lido.
- Na seção "Quem sou eu", a frase da bio acende palavra por palavra com a rolagem. O texto lido por leitores de tela é o mesmo.
- Com "reduzir movimento" ligado no aparelho, nada disso roda: tudo aparece parado e visível. Dois testes conferem os dois casos.

**Assinatura do topo (desde 10/12).** O selo sobre a foto diz "Andréa Arrais | Gestão sem achismo", como o nome do perfil no Instagram. Em telas com menos de 375 px de largura, o "Gestão sem achismo" desce para a linha de baixo.

**Quem sou eu (seção 05, desde 10/12).** Usa só o que está no perfil do Instagram enviado no chat em 10/12: nome "Andréa Arrais | Gestão sem Achismo", usuário `@andreaarraiss` e a bio ("A operação roda sem você. Você volta a liderar." / "Lidero uma operação de 256 colaboradores." / "Bastidor de quem lidera de verdade."). O Instagram da página (`config.js` → `instagram`) passou de `rodasemvoce`, que era uma suposição a partir do nome do site, para `andreaarraiss`. Em 11/12, a pedido da Andréa, os botões "Seguir" e o rodapé passaram a apontar para `@rodasemvoce`.

**Linguagem (desde 10/12): voz da Andréa.** Os textos falam em primeira pessoa, como a bio do Instagram: "Eu lidero uma operação de 256 colaboradores", "Eu te faço uma pergunta por vez", "Eu não recebo suas respostas". A única informação pessoal usada é a do perfil (nome, 256 colaboradores, bastidor de quem lidera de verdade). Não há história, resultado ou experiência inventada. As perguntas, as opções de toque e o plano de 7 dias continuam falando direto com quem responde ("você"), e os botões seguem na voz de quem toca ("Quero meu plano", "Quero conhecer o Método RODA"). A mensagem do direct passou de "teu/tua" para "seu/sua", como no resto da página. Para voltar ao texto neutro, veja o commit anterior a esta mudança.

**Textos para a Andréa validar:** a frase de cada movimento na seção "Como funciona", os passos do plano, as opções de toque e os modelos de regra do diagnóstico, as respostas das perguntas frequentes e o "Para quem é" do `config.js`. Os nomes dos quatro movimentos são os oficiais; o resto foi escrito para este plano gratuito e não descreve o conteúdo do Método RODA pago.

## Visual

Inspirado no clima da página de bio de caiocarneiro.com (fundo preto, título grande condensado, retrato no alto, movimento lento) e na estrutura da página do VENDE-C PASS (seções numeradas "01 · O problema", diagrama do gargalo em barras, palavra-chave do título na cor de destaque, formulário em ficha clara, bloco de impacto e perguntas frequentes). Nada de texto, marca, foto, cor ou código dessas páginas foi copiado: a cor continua o verde `#00C87A`.

- Abertura de cinema: faixas pretas que se abrem ao carregar, título que sobe palavra por palavra, granulado de filme e vinheta.
- No lugar da foto, uma roda em camadas que gira devagar, com o arco verde brilhando. Ela vira fundo discreto quando entra o retrato.
- No celular a roda fica acima do título; no desktop o texto vai para a esquerda e a roda para a direita.
- Seções entram em cena ao rolar; as barras do gargalo crescem na tela; cada pergunta entra deslizando; o plano aparece etapa por etapa numa linha do tempo.
- Quem pede menos movimento no aparelho vê tudo parado e já visível. Sem `IntersectionObserver` ou sem JavaScript, nada fica escondido.
- As fontes saem do próprio site: nenhuma chamada ao Google Fonts.
- Desde 12/12 há duas seções novas. A seção 04 ("As ferramentas", título "Da planilha à ação") mostra dois sistemas da HAXIS interligados, em três passos: você manda a planilha, o HAXIS Grid monta o painel, o Roda Comigo transforma a leitura em ação. O botão "Testar com a minha planilha" abre o protótipo já pedindo o arquivo (`../roda-comigo/app/#planilha`). Depois vem o grid que liga cada movimento do RODA ao sistema que ajuda (HAXIS Grid, Zaxi e Roda Comigo, com a situação de cada um) e ao que se mede, e para onde vai o tempo que volta: o salão e as parcerias. O Cérebro Vértice saiu da página em 12/12, a pedido da Andréa. A seção 06 ("A conta", título "O seu tempo de volta vira venda?") abre com três dados de negócios com fonte (Gallup 33%, Wharton 4,5%, Bloom 17%). Depois vem o simulador, em três partes. Primeiro, o crescimento: faturamento por mês e meta de crescimento ao ano, com 12,5% de exemplo. Em seguida, o tempo: a pessoa põe as horas por dia que gasta resolvendo o que a equipe poderia resolver, os dias por semana, o valor da hora e quanto quer passar para a equipe. A página mostra as horas e os reais que voltam por mês e por ano. Por fim, o salão: clientes atendidos por hora, conversão (12% de exemplo) e ticket médio. Os detalhes e as fontes estão em `../andrea-arrais/LEIA-ME.md`, seção "Simulador de ganho". A numeração ficou: 05 O que muda, 06 A conta, 07 Quem sou eu, 08 Diagnóstico, 09 Dúvidas.
- Desde 12/12, a seção 02 mostra um celular com o plano de 7 dias pronto (`assets/mockup-plano.webp`, legenda "Exemplo: o plano que esta página monta com as suas respostas."). É um print real da página, não uma imagem feita por IA. O celular é o componente `.mockup` e `.aparelho` do `roda.css`, que a página principal e a página do Roda Comigo também usam.

**Retrato.** Desde 08/12 a landing usa `assets/retrato.jpg` (1054x1400, 109 KB), a foto enviada no chat, só sem a barra do print. Está em `avatar` no `config.js` com `alt` vazio, porque a foto é decorativa ao lado do título.

- No celular a foto vai na largura da tela, inteira e presa ao topo, e o texto entra logo abaixo do queixo. O rótulo "Para donos e gestores" ganha uma pílula escura para continuar legível sobre a foto.
- No desktop ela fica à direita, sumindo no preto; em 1024 px a coluna de texto fica mais estreita para não encostar no cabelo. Celular deitado usa a foto à direita.
- **Para trocar a foto:** use uma vertical, com fundo escuro e o queixo perto de 45% da altura. Se a proporção não for 1054x1400, ajuste o `1400 / 1054` e o `60vw` de `.hero.com-retrato` no `roda.css`. Depois confira no celular.

## Como testar

Precisa de Node 18+ e do Playwright com Chromium (já vêm no ambiente de nuvem do Claude Code).

```bash
cd metodo-roda
npm test            # 37 testes: lógica, simulador e navegador (iPhone 13, Pixel 7, desktop, sem JavaScript)
npm run verificar   # sintaxe, arquivos citados nos HTMLs e estado da oferta
npm run servir      # abre em http://127.0.0.1:8080/ para ver no navegador
```

O site é estático e não tem etapa de build: os arquivos vão para o ar como estão.

O que os testes cobrem:

- Celular (iPhone 13 e Pixel 7): abre a landing com a origem do link do direct, responde pergunta por pergunta, monta o plano, copia, abre o WhatsApp com o mesmo texto, vai para a oferta e volta com o plano ainda na tela. Sem rolagem lateral.
- Uma pergunta por vez: não avança sem resposta, mensagem embaixo do campo, foco na pergunta nova, Voltar mantém as respostas, modelo de regra só passa sem o `___`, e se uma resposta anterior sumir o plano leva de volta até ela.
- Opções de toque: preenchem a resposta, ficam marcadas, desmarcam quando a pessoa escreve outra coisa, e nenhuma delas vai para as métricas.
- Teclado: o fluxo inteiro só com Tab, Enter e Espaço (uma opção escolhida pelo teclado), com foco visível em cada parada.
- Cópia: o texto copiado é o plano completo em texto puro; se o aparelho bloquear a cópia, o plano aparece numa caixa para copiar à mão.
- Métricas: eventos certos no GA4/gtag e no Meta Pixel, na ordem do funil, só com a origem da visita e o nome da página; nenhuma resposta do diagnóstico vai para as métricas ou para a rede; nenhuma compra disparada pelo navegador.
- Sem JavaScript: as cinco perguntas aparecem com um aviso, e o botão não envia nada (o formulário usa `method="dialog"`, então as respostas não vão no endereço da página).
- Contraste WCAG AA em todos os textos das duas páginas e botões com pelo menos 44 px de altura.
- Oferta: sem dado oficial, não aparece preço, botão de pagamento, lista, garantia, vagas, desconto, depoimento ou módulo. Com uma configuração fictícia completa, mostra exatamente o que está no config e leva ao link de pagamento com a origem. Faltando um campo, volta a fechar.
- Lista de interesse: só aparece com destino conectado e marcado como testado; só confirma quando o destino responde com sucesso (erro do servidor e falta de rede mostram erro, sem confirmação falsa).
- Perguntas frequentes: abrem pelo teclado e o link para o Método RODA leva a origem da visita.
- Links internos e âncoras das duas páginas. O link para o protótipo do Roda Comigo sai desta pasta e é conferido pelo teste do site montado (`../andrea-arrais/tests/site.test.js`).

## Mensagem do direct

```
Oi! Vi seu comentário PLANO. Aqui você monta, em 3 minutos, um plano de 7 dias pra tirar da sua agenda uma decisão que trava a operação. Escolha uma decisão só e comece por ela: https://andreaarrais.grupoverticee.com.br/metodo-roda/?utm_source=instagram&utm_medium=direct&utm_campaign=plano
```

Os parâmetros `utm_*` identificam a origem (Instagram, direct, campanha PLANO). Eles seguem da landing para a página de oferta e para o link de pagamento. Só use a mensagem depois que a landing estiver pública e com este módulo. Se o plano ficar em outro caminho (por exemplo `/plano`), troque o caminho no link e mantenha os parâmetros.

## Métricas

`assets/metricas.js` usa o que já estiver carregado na página: GA4 (`gtag`), Google Tag Manager (`dataLayer`), Meta Pixel (`fbq`), Plausible ou Umami. Sempre dispara também o evento `roda:metrica` no `document`, para ligar em outra ferramenta.

| Etapa | Evento | GA4 | Meta Pixel |
|---|---|---|---|
| Visita da campanha | `visita_campanha` (só com `utm_source` ou `utm_campaign`) | `visita_campanha` | `trackCustom VisitaCampanha` |
| Diagnóstico iniciado | `diagnostico_iniciado` (primeiro toque ou letra digitada) | `diagnostico_iniciado` | `trackCustom DiagnosticoIniciado` |
| Chegou à pergunta 2, 3, 4 ou 5 | `diagnostico_pergunta_2` … `diagnostico_pergunta_5` (cada uma uma vez) | igual | `trackCustom DiagnosticoPergunta2` … `5` |
| Plano gerado | `plano_gerado` (uma vez por visita) | `plano_gerado` | `trackCustom PlanoGerado` |
| Plano mandado pelo WhatsApp | `plano_whatsapp` (clique no botão; o texto não vai junto) | `plano_whatsapp` | `trackCustom PlanoWhatsApp` |
| Clique na oferta | `clique_oferta` | `clique_oferta` | `trackCustom CliqueOferta` |
| Início de checkout | `inicio_checkout` | `begin_checkout` | `track InitiateCheckout` |
| Compra confirmada | não sai do navegador | `purchase` pela plataforma | `Purchase` pela plataforma |

Parâmetros enviados: só `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` e o nome da página. A função não aceita outros dados, então as respostas do diagnóstico não têm caminho para as métricas. Os eventos de pergunta dizem só até onde a pessoa chegou; comparando `diagnostico_iniciado`, cada `diagnostico_pergunta_N` e `plano_gerado`, dá para ver em que pergunta mais gente desiste.

Compra confirmada fica na integração nativa da plataforma de pagamento com o GA4 ou o Pixel, que dispara só com pagamento aprovado. Uma página de obrigado pode ser aberta por qualquer pessoa, então não serve para contar compra.

Se a landing usar gravação de sessão (Hotjar, Clarity ou parecido), mascare os campos do diagnóstico: a página promete que as respostas não saem do aparelho.

## Como levar para a landing atual

1. Copie `assets/` (com `assets/fontes/`) e `config.js` para a landing.
2. No `<head>` das duas páginas, mantenha o `preload` da fonte Anton, o `roda.css` e a linha `document.documentElement.classList.add('js')`: é ela que liga as entradas em cena.
3. Na página de entrada, use as seções `hero`, `#diagnostico`, `#resultado` e `#ponte` do `index.html` (os `id` precisam ficar iguais) e carregue, nesta ordem: `config.js`, `assets/metricas.js`, `assets/plano.js`, `assets/cinema.js`, `assets/landing.js`.
4. A página de oferta pode ser o `oferta.html` inteiro, com `config.js`, `assets/metricas.js`, `assets/oferta.js`, `assets/cinema.js` e a chamada `RodaOferta.iniciar(...)` do fim do arquivo.
5. Coloque o código da ferramenta de métricas que a landing já usa nas duas páginas, antes dos scripts acima.
6. Rode `npm test` de novo se mudar textos ou `id`.

Decisão de 10/12: em vez de levar o módulo para a landing do ChatGPT, esta pasta inteira vira a landing. Desde 11/12 ela fica em `andreaarrais.grupoverticee.com.br/metodo-roda/`. Veja [`../andrea-arrais/PUBLICAR.md`](../andrea-arrais/PUBLICAR.md).

## O que falta para vender

| O que falta | De quem depende | Onde entra |
|---|---|---|
| Landing pública: pôr o site em `andreaarrais.grupoverticee.com.br` (veja `../andrea-arrais/PUBLICAR.md`) | você: site novo na hospedagem do haxiscore e entrada A `andreaarrais` no Registro.br | hospedagem / DNS |
| Validar os textos do tema da agenda (veja "Tema da landing"); o `LANDING_PLANO_METODO_RODA.md` não foi encontrado | você e a Andrea | `index.html`, `assets/plano.js`, `config.js` |
| O que a pessoa recebe, como acessa, preço exato, condições e o que acontece depois da compra | Andrea / você | `config.js` → `oferta` |
| Produto no checkout oficial e o link dele | plataforma de pagamento (o `FUNIL-KIWIFY-MANYCHAT.md`, citado nos briefs, não foi encontrado) | `config.js` → `oferta.checkoutUrl` |
| Entrega liberada só com pagamento aprovado e mensagem certa ao comprador | configuração da plataforma de pagamento (área de membros ou e-mail de acesso) | na plataforma |
| Teste em modo de teste ou sandbox: aprovada, pendente, cancelada e com falha | você, com acesso à plataforma | na plataforma |
| Compra confirmada nas métricas | integração nativa da plataforma com GA4 ou Pixel | na plataforma |
| Qual ferramenta de métricas a landing usa (ID do GA4 ou do Pixel) | você | código da ferramenta nas duas páginas |
| Avatar aprovado (arquivo) | você | `config.js` → `avatar` |
| Opcional: destino da lista de interesse e um envio real conferido | você (por exemplo, uma tabela no Supabase da HAXIS) | `config.js` → `captura`, com `testada: true` só depois do teste |

Quando os dados oficiais entrarem no `config.js`, `npm run verificar` passa a dizer "pronto para vender". Antes de divulgar, faça a compra em modo de teste nos quatro casos acima e confira que o acesso só chega no pagamento aprovado.
