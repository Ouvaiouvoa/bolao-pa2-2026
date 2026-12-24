# Carrossel de Natal da AmparA "O amparo de 2026"

Pedido da Andréa em 24/12/2026, depois do vídeo de Natal da AmparA para clientes: "Agora faz o carrossel da AmparA", no nível do carrossel de Natal da Educ (educ/posts/motion-natal-conquistas).

Ideia: 2026 teve família que não enfrentou tudo sozinha (mãe com tempo para o colo, vida na roça que virou aposentadoria, resposta que trouxe paz) e a AmparA caminhou junto. 2027 vem com paz e boas notícias.
Voz: calorosa, de Natal, fala com "você" (a voz da AmparA). Sem juridiquês e sem falar de INSS nos slides.

Arte no padrão da Educ, com as cores da AmparA: véu escuro quente, título em Cormorant Garamond com o destaque em itálico dourado (gradiente em volta do #EAB308 do logo), selo fino no topo (AMPARA com o A final dourado, um fio dourado e NATAL 2026), texto em Montserrat leve, @amparabeneficios.pa e N/6 no rodapé. Texto na metade de cima, cena na de baixo.
Pessoas inventadas pelo Higgsfield (não são pessoas reais), famílias do Pará sorrindo na luz dourada de Natal. Sem marca de terceiros. Ao postar, marcar "Rótulo de IA".
Nenhum slide tem fade de entrada nem de saída: todos abrem já na cena com o texto.

## Slides

| Slide | Texto | Cena | Imagem (job) |
|---|---|---|---|
| 1 | Este Natal tem **o abraço de quem não ficou sozinho.** / E 2026 foi ano de caminhar junto. | Família de três gerações abraçando a avó na ceia, na varanda com luzinhas. | 84a26dbc-f49c-4062-907e-4aa3d1f0cad3 |
| 2 | Teve mãe **com tempo para o colo.** / E o primeiro Natal do bebê em casa. | Mãe com o recém-nascido no colo, ao lado da arvorezinha (salário-maternidade). | 38c07799-b921-464f-bcad-e3f5942fe80f |
| 3 | Teve vida na roça **que virou descanso.** / E Natal com tempo para os netos. | Casal de idosos da roça rindo na varanda de madeira com os netos (aposentadoria rural). | 4e061af6-36cf-4b2e-9902-0423c9cb92b0 |
| 4 | Teve resposta **que trouxe paz.** / E a tranquilidade de volta à mesa. | Família brindando com a avó na ceia (benefício concedido). | 8d1d46e7-15aa-4557-959a-bcb2059222d7 |
| 5 | Que 2027 venha **com paz e boas notícias.** / E a gente com você em cada etapa. | Mãe idosa e filha abraçadas, rosto com rosto, sorrindo. | 782804e4-a99b-4954-94ef-3517c1b7cb89 |
| 6 | Vinheta de luz: a árvore inteira do vídeo para clientes. A luz desenha o colo na base, sobe em guirlandas, desenha o símbolo da AmparA no topo, **Todo Natal é feito de amparo.**, o logo oficial, **Feliz Natal.** e AO SEU LADO EM 2027. | Feita aqui (vinheta.js), em 4:5, 13,2 s. Abre com a luz já em movimento (0,3 s do vídeo), nunca num quadro parado no preto. A primeira versão começava com a árvore quase pronta; a Andréa pediu "coloque a árvore como vinheta que você fez da AmparA" e ficou a árvore inteira. | |

Imagens: modelo padrão do Higgsfield (nano_banana_3), 4:5, 2k, cerca de 4 créditos as cinco.
Movimento: sem vídeo do Higgsfield (o saldo era de 67 créditos e cada vídeo custa 78). O movimento é feito no montar.js, quadro a quadro: aproximação lenta da câmera (de 1,00 a 1,07 nos 5,4 s do slide, na direção das pessoas), poeira dourada subindo e luzes piscando. Se um dia houver crédito, dá para trocar cada cena por um vídeo do Higgsfield sem mexer no texto.
Som: trilha instrumental de Natal de 40 s (ElevenLabs Music v2.5, job 7f365b9a-a681-4a1a-ae10-85a117999142, 5,82 créditos): harpa, celesta, sinos, piano e cordas. Os slides 1 a 5 têm 5,4 s e cada um leva o trecho seguinte (slide 1 de 0 a 5,4 s, ..., slide 5 de 21,6 a 27 s); a vinheta leva de 27 a 40,2 s, e o acorde final da música soa quando o logo entra. Sem fade entre slides. Total: 40,2 s.

Uso: `node montar.js previa` (primeiro quadro de cada slide), `node montar.js` (slides 1 a 5) e depois `node vinheta.js` (slide 6). Rode um de cada vez.

## Legenda

2026 teve mãe com tempo para o colo, vida na roça que virou descanso e resposta que trouxe paz para a mesa.

Cada uma dessas histórias começou com alguém que decidiu não enfrentar tudo sozinho. E a AmparA teve a honra de caminhar junto.

Que 2027 venha com paz e boas notícias para você e sua família.

Feliz Natal, de toda a equipe AmparA. 💛🎄

#natal #aposentadoria #salariomaternidade #beneficios #belem #para

## Publicação

Publicado em 24/12/2026 às 19h00 (Belém), 22:00:17 UTC, no @amparabeneficios.pa: https://www.instagram.com/p/DhWOcf2kcIu/ (media_id 18003701675827603, CAROUSEL_ALBUM), com o rótulo de IA e sem collab. A chamada ao Windsor passou de 60 s, mas a publicação deu certo (conferido no histórico de ações e no get_data antes de qualquer nova tentativa: um post só).
A Andréa conectou o @amparabeneficios.pa ao Windsor nesse dia, na mesma conta da Roda e da Educ (id da conta: 17841476790803283).

Histórico:

Em 24/12/2026, 18h52 (Belém), a Andréa pediu "Publique". Os 6 slides foram enviados ao Higgsfield (links públicos, conferidos: 200, video/mp4, tamanhos iguais aos arquivos):

1. https://d2ol7oe51mr4n9.cloudfront.net/user_3ERpbqpeAWJpP6sphQbP180eTg8/fa67e309-635e-46fc-b8bd-7730691cbaae.mp4
2. https://d2ol7oe51mr4n9.cloudfront.net/user_3ERpbqpeAWJpP6sphQbP180eTg8/10a602cd-75db-4c43-8636-1a4a01f73dc9.mp4
3. https://d2ol7oe51mr4n9.cloudfront.net/user_3ERpbqpeAWJpP6sphQbP180eTg8/a6e43848-39b9-49f1-9ea5-4518f18ed758.mp4
4. https://d2ol7oe51mr4n9.cloudfront.net/user_3ERpbqpeAWJpP6sphQbP180eTg8/3265c6ce-bf27-4f07-ab01-e869e12aea2c.mp4
5. https://d2ol7oe51mr4n9.cloudfront.net/user_3ERpbqpeAWJpP6sphQbP180eTg8/ef465674-7bd0-4a14-a3aa-9681e5c96737.mp4
6. https://d2ol7oe51mr4n9.cloudfront.net/user_3ERpbqpeAWJpP6sphQbP180eTg8/8bb7f381-03fb-420f-8f83-62e62400aad6.mp4
