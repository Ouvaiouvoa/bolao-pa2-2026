# Roteiro para vídeo narrado (sem rosto)

Guia prático para vídeos de narração com imagens: documentário curto, explicação, história de uma
empresa ou de uma pessoa, curiosidades. Vale para o vídeo longo (10 a 12 min) e para os Shorts.

## Medidas que ajudam a planejar

| Item | Vídeo longo | Short |
| --- | --- | --- |
| Duração | 10 a 12 min | 30 a 60 s |
| Palavras (150 por minuto) | 1.500 a 1.800 | 80 a 150 |
| Cenas | 70 a 120 (uma a cada 5 a 10 s) | 6 a 12 (uma a cada 3 a 5 s) |
| Capítulos | 4 a 6, de 2 a 3 min | nenhum |
| Gancho | resolvido até 0:30 | nos 2 primeiros segundos |

Troque o visual a cada 5 a 10 s no longo e a cada 2 a 4 s no Short. Uma cena = uma ideia = um visual.

## Estrutura do vídeo longo

1. **Gancho (0:00 a 0:30).** Abra pelo momento mais surpreendente ou pela pergunta que o vídeo responde.
   Diga em uma frase o que a pessoa vai entender até o fim. Nada de "olá, pessoal" ou "antes de começar".
2. **Contexto (até ~2:00).** Quem, onde, quando. Só o necessário para a história fazer sentido.
3. **Subida (2:00 a ~6:00).** As decisões e as apostas, em ordem. Cada capítulo termina com uma pergunta
   ou tensão que puxa para o próximo.
4. **Crise ou virada (~6:00 a ~9:00).** O problema, o erro, a concorrência, a mudança de rumo. É a parte
   que mais segura a audiência: dê tempo a ela.
5. **Desfecho (~9:00 a ~11:00).** Onde a história chegou, com números verificados.
6. **Lição e chamada (último minuto).** Uma ideia que a pessoa leva, ligada ao gancho. Um convite curto
   (outro vídeo do canal, inscrição). A tela final do YouTube ocupa os últimos 20 s.

A cada 45 a 90 s, mude algo: um número na tela, uma pergunta, uma citação, uma troca de ritmo.

## Estrutura do Short

1. **Frase de abertura** que já é o conteúdo ("Essa empresa quase faliu por causa de um único produto.").
2. **Três ou quatro fatos** em ordem, um por cena, com número ou imagem forte.
3. **Fechamento** que responde o gancho e, se possível, faz a última frase emendar com a primeira (loop).

Um Short pode ser um trecho do vídeo longo reescrito, não só cortado: a abertura precisa funcionar sozinha.

## Escrever para o ouvido

- Frases curtas, uma ideia por frase. Se precisar respirar no meio, divida.
- Números do jeito que se fala: "quase dois bilhões de reais" em vez de "R$ 1,93 bi". Na cartela, o número exato.
- Siglas: explique na primeira vez. Nomes estrangeiros: escreva como se pronuncia se a voz errar.
- Evite parênteses e listas longas na narração; eles funcionam na tela, não no ouvido.
- Rode a skill `humanizar-ptbr` no texto final para tirar vícios de texto gerado por IA.

## Fatos e fontes

- Todo número, data, nome e citação precisa de fonte (site oficial, relatório anual, imprensa confiável,
  livro). Guarde os links: vão para a descrição do vídeo.
- Na dúvida entre duas versões, diga que há versões diferentes ou deixe de fora.
- Citação literal só com fonte. Sem fonte, transforme em paráfrase ("segundo entrevistas da época").
- Não atribua intenções ou pensamentos a pessoas reais sem registro disso.

## Do roteiro para o projeto.json

Cada parágrafo curto vira uma cena. Para cada cena, decida o visual:

| A cena fala de... | Visual sugerido |
| --- | --- |
| um ano, um valor, um recorde | cartela `numero` |
| o começo de um capítulo | cartela `capitulo` |
| uma frase marcante | cartela `citacao` (só com fonte) |
| três ou quatro pontos | cartela `lista` |
| um lugar, um produto, uma pessoa | `imagem` (foto livre) com zoom lento |
| movimento, cidade, fábrica, rotina | `video` (b-roll de banco livre) |
| uma comparação ou evolução | `html` com gráfico, ou cena animada no HyperFrames |

Alterne tipos: três cartelas seguidas cansam; três fotos seguidas também.
