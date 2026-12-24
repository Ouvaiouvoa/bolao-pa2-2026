# AmparA: vídeo de Natal para os clientes (WhatsApp)

Pedido de 24/12/2026, logo depois do vídeo da Educ: "precisamos fazer agora o da Ampara". Mesmo modelo (árvore de fitas de luz dourada, símbolo da marca como estrela, frase curta e logo com "Feliz Natal."), a partir do vídeo de referência que a Andréa mandou. Da referência veio só o estilo.

## O vídeo

- Vertical 1080x1920, 13,5 s, 30 qps, H.264 com som AAC: `mp4/ampara-natal-clientes.mp4`.
- Feito quadro a quadro por `video.js` (Playwright desenha, ffmpeg monta). Sem IA na imagem.
- Roteiro:
  1. Fundo escuro quente com poeira dourada. Um ponto de luz desenha um colo na base, uma curva que sustenta a árvore.
  2. A luz sobe em espiral: guirlandas de luz caindo entre pérolas formam a árvore.
  3. No topo, a luz desenha o símbolo da AmparA (o arco e depois a travessa), que acende como estrela.
  4. "Todo Natal é feito de *amparo.*" (Cormorant, "amparo" em itálico dourado).
  5. A árvore se desfaz em luz; o símbolo desce para o lugar dele no logo e o resto do logo se revela com uma varredura de luz.
  6. "Feliz Natal." e "AO SEU LADO EM 2027".
- Logo: o arquivo oficial do Drive (`ampara/assets/ampara.svg`, id 10D6TxSmsZV_LqdFoYoSJATO0ePJTHSVi), nas cores dele, sem alteração. O símbolo-estrela usa a mesma geometria do arquivo (caminho do arco, linha da travessa, espessuras 14,7 e 11,55, cor #EAB308).
- Cores: dourado #EAB308 e creme #F5F0E8 do logo, sobre fundo escuro quente (a leitura de marca da AmparA: fundo escuro com dourado e branco).
- Música: `cenas/trilha.mp3`, instrumental de Natal (harpa, celesta, sinos, piano e cordas), Higgsfield ElevenLabs Music v2.5, job b7b3efce-ea33-4d04-aab7-dd552be51a78, 2,18 créditos. Normalizada a -16 LUFS, com sininhos sintetizados quando o símbolo se completa e quando o logo entra, e fade de 0,8 s no fim.

## Comandos

```bash
node video.js previa 0.6,4.9,5.4,7,10.9,13.4
```

```bash
node video.js
```

## Envio

O arquivo tem menos de 16 MB, então vai como vídeo normal no WhatsApp.

Mensagem para mandar junto (a Andréa pediu, em 24/12, uma mensagem "bem mais bonita, como fizemos da Educ"; a primeira versão soava institucional). Recomendada:

> Que neste Natal você sinta o abraço de quem caminha ao seu lado, e que 2027 chegue com mais paz, mais cuidado e boas notícias. Feliz Natal, de toda a equipe AmparA. 💛

Outras opções:

> Natal é lembrar que ninguém caminha sozinho. Que o seu seja cheio de amor, e que 2027 traga a tranquilidade que você merece. Feliz Natal, de toda a equipe AmparA. 💛

> Que 2026 termine com o coração amparado e que 2027 chegue cheio de cuidado e boas notícias. Feliz Natal, de toda a equipe AmparA. 💛

O coração amarelo é o da marca (o dourado da AmparA é a cor do afeto).
