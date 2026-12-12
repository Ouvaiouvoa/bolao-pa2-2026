# Andréa Arrais · site principal

Página principal de `andreaarrais.grupoverticee.com.br` e a montagem do site inteiro.

- **Página principal** (esta pasta): página de vendas da marca Gestão sem achismo, com o retrato aprovado e as duas frentes (Método Roda Sem Você e Roda Comigo).
- **Método RODA** (`../metodo-roda/`, vai para `/metodo-roda/`): landing do plano de 7 dias e página da oferta.
- **Roda Comigo**: a página do produto (`../roda-comigo/landing/`, vai para `/roda-comigo/`) e o protótipo do assistente de IA para gerente de loja (`../roda-comigo/`, vai para `/roda-comigo/app/`).

Branch: `claude/stoic-galileo-17nqc9` do repositório `bolao-pa2-2026`. Nada desta pasta vai para o `main`.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | A página principal. Usa o visual, o retrato, as fontes e o movimento do Método RODA (`metodo-roda/assets/`). |
| `assets/sobre.jpg` | A foto do "Quem é". |
| `assets/hub.css` | O que a página principal tem a mais: título longo, crença x verdade, sinais, cartões das duas frentes e "para quem". |
| `montar.js` | Junta as pastas (página principal, Método RODA, página do Roda Comigo e protótipo), confere referências, roda todos os testes, gera `dist/andreaarrais-site.zip` e atualiza `site/`. |
| `site/` | O site montado, que o Coolify publica (build pack Static). Gerado pelo `npm run montar`: não edite à mão. |
| `tests/site.test.js` | Testes no navegador com o site montado: celular e computador, links, caminho entre as páginas (inclusive a página do Roda Comigo e o protótipo), movimento reduzido e contraste. |
| `PUBLICAR.md` | Passo a passo para pôr no ar: DNS no Registro.br (feito) e site no Coolify do servidor 187.41.118.54. |

## Comandos

```
npm test         # testes da página principal (monta o site numa pasta temporária)
npm run montar   # site completo + testes das três partes + zip + site/
npm run servir   # monta e serve em http://127.0.0.1:8080/
```

## Texto

Desde 11/12/2026 a página segue a copy enviada no chat: herói, o problema, a saída em duas frentes (Método Roda Sem Você e Roda Comigo, assessoria IA), o que muda, quem é, para quem é e o próximo passo. Ela está em terceira pessoa, como a copy enviada. O resto do site continua na voz da Andréa.

Ajustes feitos na copy para não publicar o que não tem como comprovar:
- Saíram:
  - o "até 70% do tempo do dono" (sem estudo citado) e as "12 a 14 horas por dia";
  - "dezenas de empresários", "faturar múltiplos milhões" e "solução definitiva";
  - "vagas limitadas" e a "garantia".
- O "time" que acompanha e o "nós implementamos" saíram, porque não há equipe nem entrega confirmadas.
- A "sessão de diagnóstico" com aplicação não existe e não há captura conectada. Os dois botões levam ao diagnóstico grátis que já funciona (`/metodo-roda/#diagnostico`: 5 perguntas, 3 minutos, plano de 7 dias na tela, respostas só no aparelho).
- No Método Roda Sem Você, os quatro pilares da copy viraram os quatro movimentos oficiais (Reconhecer, Organizar, Delegar, Acompanhar).
- O Roda Comigo mostra o que o protótipo faz hoje, com o aviso de que ainda não está no WhatsApp. A implantação de agentes de IA em vendas, atendimento e marketing ficou de fora até haver oferta e entrega definidas.
- A frase "Minha missão não é apenas fazer seu negócio faturar mais…" foi trocada pela frase da bio ("A operação roda sem você. Você volta a liderar."). A troca vale até a Andréa confirmar que assina a frase nova.
- "Autónoma" virou "autônoma", e os travessões e emojis saíram.

O "Quem é" fica no fim da página (pedido de 11/12). O texto vem do "Sobre" do LinkedIn da Andréa, enviado em print no chat. A frase em destaque é a dela, sem mudança. O botão "Seguir" e o rodapé apontam para @rodasemvoce.

**Foto do "Quem é":** `assets/sobre.jpg`, enviada pela Andréa em 11/12/2026. É de corpo inteiro, até onde a foto original vai, e aparece sem corte.
- Ela foi recortada e reduzida para 760 x 1484 px.
- Na borda esquerda, o fundo azul cobre o que sobrou dos textos da arte ("abre", "caminhos.") e da marcação do Instagram.
- A pessoa não foi alterada.

Para trocar a foto, salve outra com o mesmo nome. Se a proporção mudar, ajuste o `width` e o `height` da `.sobre-foto img` no `index.html` e rode `npm run montar`.

Fatos usados:
- o LinkedIn (cargo e a frase sobre empatia e resultado);
- a arte com a foto enviada em 11/12 ("Cofundadora do Grupo Vértice");
- o perfil do Instagram (256 colaboradores: a pedido da Andréa, em 11/12, a página usa esse número e não mostra a quantidade de lojas);
- os números do plano gratuito.

Não há preço, prazo, vaga, depoimento nem promessa de faturamento. O teste `site.test.js` barra esses termos de volta na página.

## Produtos: botões e mockups

Desde 12/12/2026 cada frente tem a sua página, e o cartão dela na página principal leva até lá:

| Cartão | Botão | Página | Mockup |
|---|---|---|---|
| Método Roda Sem Você | "Conhecer o Método" | `/metodo-roda/` | o plano de 7 dias pronto (`metodo-roda/assets/mockup-plano.webp`) |
| Roda Comigo | "Conhecer o Roda Comigo" | `/roda-comigo/` (página do produto), que leva ao protótipo em `/roda-comigo/app/` | a conversa com agenda e tarefa passada (`roda-comigo/assets/tela-agenda.webp`) |

Os mockups são telas reais das páginas funcionando, com respostas de exemplo, dentro de um celular desenhado em CSS (`.aparelho` no `roda.css`). Não foram feitos por IA, para não mostrar nada que o produto ainda não faz. Cada imagem tem 780 x 1688 px: um celular de 390 x 844 com densidade 2, salvo em WebP.

**Para refazer um mockup:** abra a página no Playwright com celular de 390 x 844 e `deviceScaleFactor: 2`, preencha um exemplo, tire o print da tela, converta para WebP com o mesmo nome e rode `npm run montar`.

**Imagens de IA (Higgsfield):** servem para cena (mão segurando o celular, mesa de loja), desde que a tela mostrada seja uma destas telas reais. Tela inventada pela IA não entra.

## Simulador de ganho

Desde 12/12/2026 as duas páginas de produto têm a seção "A conta", e cada cartão da página principal tem o link "Faça a conta" para ela.

Em 12/12 a Andréa pediu projeções de ganho, "o quanto a empresa pode crescer". A página não mostra um percentual de crescimento, porque não há resultado medido de clientes para sustentar esse número. O briefing do Método RODA também proíbe prometer faturamento, e propaganda com resultado sem base pode ser enganosa (Código de Defesa do Consumidor, art. 37).

No lugar disso, a pessoa faz a própria conta:
- quanto tempo por dia ela gasta no que o produto resolve;
- quantos dias por semana trabalha;
- quanto vale uma hora dela;
- quanto disso quer passar adiante (25%, 50% ou 75%).

A página mostra as horas por mês presas hoje e quanto valem. Mostra também o que volta para a pessoa: horas por mês, dias de trabalho de 8 horas por ano e reais por ano em tempo dela.

Os valores de exemplo vêm marcados como exemplo. O aviso diz que é uma conta com os números da pessoa, não uma promessa de resultado. Nada sai do aparelho: sem rede, sem métricas e sem `localStorage`.

**Crescimento no ritmo do mercado (12/12/2026).** A Andréa sugeriu "crescer 12,5% ao ano" e pediu para pesquisar o dado de mercado. Não achamos fonte para 12,5%, então o simulador usa o número oficial abaixo. A primeira parte da conta pede o faturamento por mês e o crescimento ao ano, que já vem com 13,8% e pode ser trocado. A página mostra quanto a empresa (ou a loja) fatura a mais em 12 meses nesse ritmo. O texto diz que é o ritmo de um setor, não resultado dos produtos. Os campos aceitam "100.000" e "13,8", do jeito brasileiro.

Dados citados na página, com a fonte:
- **13,8%:** crescimento do faturamento das 29 maiores redes de farmácia (associadas à Abrafarma) de novembro de 2024 a outubro de 2025, R$ 114,87 bilhões, "na média dos últimos cinco anos". Fonte: Abrafarma, "Redes da Abrafarma movimentam R$ 114,87 bi em 12 meses", https://www.abrafarma.com.br/noticias/redes-da-abrafarma-movimentam-r-11487-bi-em-12-meses
- **17%:** a mais de produtividade no primeiro ano, num experimento com fábricas têxteis da Índia que receberam consultoria em práticas de gestão, comparadas com fábricas que não receberam. Só na página do Método. Fonte: Bloom, Eifert, Mahajan, McKenzie e Roberts, "Does Management Matter? Evidence from India", Quarterly Journal of Economics 128(1), 2013, https://cep.lse.ac.uk/_new/publications/abstract.asp?index=6823 (a versão de trabalho, de 2011, dava 11%; vale a publicada).

**Salão, dados gerais e sistemas da HAXIS (12/12/2026, segundo pedido).** A Andréa pediu para ligar os sistemas da HAXIS ao Método num grid, com a ideia de que, com mais tempo, o gerente vende no salão ("no mínimo 12% de conversão") ou fecha parcerias. Ela também pediu dados do "mundo dos negócios". O que foi feito, conforme as escolhas dela no chat:
- **Conta do salão** nos dois simuladores (parte 3): as horas que voltam x clientes atendidos por hora x conversão x ticket médio. A conversão vem com 12% marcado como exemplo ("use a conversão da sua loja"), porque não achamos fonte confiável para "no mínimo 12%" (só textos de blog de 2015).
- **Método:** os 13,8% das farmácias saíram. Entraram dados de negócios em geral, com fonte:
  - 33% a mais de receita nas empresas de CEOs com muito talento para delegar (Gallup, 143 CEOs da lista Inc. 500). É correlação, não prova que delegar causou a receita. https://news.gallup.com/businessjournal/182414/delegating-improves-revenue.aspx
  - 4,5% a mais de receita em 168 lojas que ajustaram a equipe no salão à demanda, em seis meses (Fisher, Gallino e Netessine, Manufacturing & Service Operations Management, 2021). https://ideas.repec.org/a/inm/ormsom/v23y2021i6p1562-1579.html
  - os 17% do estudo de Bloom e outros continuam.

  O crescimento passou a ser a "meta de crescimento ao ano", com 12,5% de exemplo (o número que a Andréa sugeriu), e não um dado de mercado.
- **Roda Comigo:** continua com os 13,8% da Abrafarma, porque o público é gerente de loja.
- **Grid "As ferramentas"** (seção 04 do Método): cada movimento do RODA com o que se faz, o sistema que ajuda e o que se mede. Logo abaixo, "Para onde vai o tempo que volta": no salão (com link para a conta) e fechando parcerias (Zaxi). A Andréa escolheu mostrar os sistemas pelo nome, como ferramentas do Método, com a situação de cada um:
  - Cérebro Vértice: "Uso interno" (hoje é do Grupo Vértice e não está aberto a clientes). Trocado pelo HAXIS Grid no terceiro pedido, abaixo;
  - Zaxi: "Em construção" (não está no ar);
  - Roda Comigo: "Protótipo grátis".

  O que o grid diz de cada sistema saiu do código no repositório privado `cerebro-vertice` (README do Cérebro Vértice e do Zaxi). Nenhum contato, domínio, preço ou dado da HAXIS foi trazido, e o teste barra `@`, `haxiscore`, links e "R$" na seção. Quando um sistema entrar no ar, troque o selo e o texto em `metodo-roda/index.html`, seção `#ferramentas`, e o teste correspondente em `tests/site.test.js`.

**HAXIS Grid + Roda Comigo, interligados (12/12/2026, terceiro pedido).** A Andréa pediu para tirar o Cérebro Vértice e pôr o Grid com o Roda Comigo, interligados: manda a planilha, o painel sai em segundos e já vira orientação e ação. Ela pediu para procurar o que já existe na HAXIS. Achamos o HAXIS Grid ("Dashboard Excel Inteligente"): é a aba "Analisar planilha" do HAXIS Campo, e uma cópia do `grid.html` está no Drive. O que mudou:
- **Método, seção 04**, agora "Da planilha à ação": três passos (você manda a planilha, o Grid monta o painel, o Roda Comigo vira ação) e o botão "Testar com a minha planilha", que abre o protótipo já pedindo o arquivo. No grid, o HAXIS Grid entra no lugar do Cérebro Vértice, com o selo "Em uso" (o HAXIS Campo está no ar; troque o selo se o Grid não estiver aberto a clientes). Reconhecer e Organizar passam a ser o Grid; Delegar e Acompanhar, o Roda Comigo, que compara a planilha nova com a anterior.
- **Roda Comigo:** ganhou "Ler planilha", com as regras de leitura do Grid reescritas para rodar no aparelho. Detalhes em `../roda-comigo/LEIA-ME.md`.
- **Esta página:** o cartão do Roda Comigo cita a planilha.

  Nada do Grid foi copiado para o repositório além das regras de leitura (sem domínio, rota, plano, preço ou conta). O Grid completo continua separado: hoje não há envio automático entre os dois.

**Para atualizar o 13,8%** (só na página do Roda Comigo): quando a Abrafarma publicar um número novo, troque o texto do cartão `.fato`, a dica e o `value` do campo `crescimento` em `roda-comigo/landing/index.html`. Depois ajuste os valores esperados em `tests/site.test.js` e rode `npm run montar`.

Para pôr números reais, a Andréa precisa mandar resultados medidos, com a permissão de quem aparece. Um exemplo seria um indicador da operação antes e depois de aplicar o método. Eles entrariam como caso real, com a fonte.

## Domínio

O domínio registrado é **grupoverticee.com.br** (com dois "e"), conforme o print do Registro.br enviado em 11/12/2026.
