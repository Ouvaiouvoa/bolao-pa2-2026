# Educ: vídeo de Natal para os clientes (WhatsApp)

Pedido de 24/12/2026: a Andréa mandou um vídeo de referência (árvore de Natal de fitas de luz dourada, símbolo da marca como estrela, frase curta e logo com "Feliz Natal.") e pediu "um nesse modelo para Educ", para mandar aos clientes pelo WhatsApp. Da referência veio só o estilo; nada da marca dela entra.

## O vídeo

- Vertical 1080x1920, 13,5 s, 30 qps, H.264 com som AAC: `mp4/educ-natal-clientes.mp4`.
- Feito quadro a quadro por `video.js` (Playwright desenha, ffmpeg monta). Sem IA na imagem.
- Roteiro:
  1. Fundo marrom-escuro quente com poeira dourada. Um traço de luz desenha o check do símbolo da Educ.
  2. O traço continua e sobe em espiral: guirlandas de luz caindo entre pérolas formam a árvore.
  3. O cérebro da Educ acende no topo como estrela (o check embaixo, o cérebro em cima, como no logo).
  4. "Todo Natal é feito de *conquistas.*" (Cormorant, "conquistas" em itálico dourado).
  5. A árvore se desfaz em luz subindo; a estrela desce e vira o cérebro do logo, que se completa com uma varredura de luz.
  6. "Feliz Natal." e "NOVOS COMEÇOS EM 2027".
- Logo: o arquivo oficial `educ/assets/logo-educ-branca.png`, só pintado de dourado. O cérebro é recorte do mesmo arquivo (`educ/assets/educ-cerebro-recorte.png`, x 0 a 764, y 39 a 752). Nada redesenhado.
- Música: `cenas/trilha.mp3`, instrumental de Natal (caixinha de música, celesta, sinos, cordas e harpa), Higgsfield ElevenLabs Music v2.5, job 28e6e5ed-0442-40b7-96f0-dc6e12b2aec4, 2,18 créditos. Normalizada a -16 LUFS, com sininhos sintetizados quando a estrela acende e quando o logo entra, e fade de 0,8 s no fim.

## Comandos

```bash
node video.js previa 0.8,3,7,10.6,13.4
```

```bash
node video.js
```

## Envio

Aprovado pela Andréa em 24/12/2026 às 18h05 de Belém, para mandar aos clientes pelo WhatsApp (versão do commit cf220bd).

Para mandar no WhatsApp: o arquivo tem menos de 16 MB, então vai como vídeo normal. Sugestão de mensagem junto:

> Que 2026 tenha sido de conquistas e que 2027 traga novos começos. Feliz Natal, de toda a equipe Educ.
