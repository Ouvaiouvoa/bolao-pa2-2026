---
name: estudio-video-gratis
description: Produz vídeos narrados em português sem gastar nada. Roteiro vira narração (edge-tts ou Kokoro offline), cartelas, imagens e b-roll, legendas queimadas e MP4 pronto em 16:9 (YouTube) e 9:16 (Shorts, Reels, TikTok), mais SRT, capítulos e thumbnail. Use para vídeo longo do YouTube, Short, Reels, narração com voz de IA, legendas, thumbnail, cortes verticais de um vídeo horizontal ou qualquer pedido de "fazer um vídeo". É a réplica grátis do OpenMontage.
---

# Estúdio de vídeo grátis

Pipeline completo, só com ferramentas livres: **roteiro → narração → visuais → legendas → montagem**.
Tudo roda com `ffmpeg`, Python e um Chromium. Nenhuma chave paga é necessária.

Todos os comandos usam o atalho (caminho relativo à raiz do projeto):

```bash
E=.claude/skills/estudio-video-gratis/scripts/estudio.sh
bash $E verificar          # o que está instalado
```

Se faltar algo: `bash .claude/squad/instalar.sh video voz-offline fontes` (uma vez só).

## Quando usar o quê

| Pedido | Caminho |
| --- | --- |
| Vídeo narrado (explicação, documentário, história, lista) em 16:9 e/ou 9:16 | este estúdio: `projeto.json` + `produzir` |
| Cena animada sob medida (gráfico que cresce, mapa, título cinético, abertura) | skill `hyperframes`: renderize a cena em MP4 e use como `"tipo": "video"` aqui |
| Transformar um trecho de vídeo horizontal (podcast, live) em Short | `vertical` |
| Só a voz, só as legendas ou só a thumbnail | `narrar`, `legendas`, `thumb` |

## Fluxo de um vídeo longo (10 a 12 min)

1. **Roteiro.** Leia `referencias/roteiro.md`. Conte uns 150 palavras por minuto (12 min ≈ 1.800 palavras).
   Divida em cenas de 1 a 3 frases (5 a 12 s cada); marque o início de cada bloco com `"capitulo"`.
   Nunca invente fato, número, data ou citação: o que não tiver fonte fica de fora ou vira pergunta ao usuário.
2. **Texto natural.** Passe a narração pela skill `humanizar-ptbr` antes de gravar a voz.
3. **Mídia.** Use arquivos do usuário ou busque material livre com `midia` (créditos vão para `midia/creditos.txt`).
4. **Projeto.** Escreva o `projeto.json` (formato abaixo; exemplo em `modelos/projeto-exemplo.json`).
5. **Rascunho.** `bash $E produzir projeto.json --rascunho` (metade da resolução, rápido). Extraia alguns
   quadros com `ffmpeg -ss <t> -i saida/<arquivo>.mp4 -frames:v 1 q.png` e olhe antes de seguir.
6. **Final.** `bash $E produzir projeto.json`. Saem em `saida/`: MP4 por formato, `.srt` para subir no
   YouTube como legenda e `_capitulos.txt` para colar na descrição.
7. **Embalagem.** Thumbnail com `thumb`; título, descrição e tags com as skills `copywriting` e `social`.

## Fluxo de um Short (30 a 60 s)

Projeto com `"formatos": ["9:16"]`, 80 a 150 palavras, gancho nos 2 primeiros segundos (a primeira cena é
a frase mais forte, sem "olá" nem apresentação), uma ideia só, final que puxa de volta para o começo.
As legendas no 9:16 saem palavra por palavra, em caixa alta, com a palavra falada em destaque.
Detalhes em `referencias/openmontage/short-form.md`.

## Comandos

| Comando | O que faz |
| --- | --- |
| `produzir projeto.json [--formatos 16:9,9:16] [--rascunho]` | pipeline completo; reaproveita narração e cenas já prontas (cache) |
| `narrar --arquivo roteiro.txt --saida voz.wav [--motor kokoro] [--voz pf_dora]` | só a voz, mais `voz.json` com o tempo de cada palavra |
| `legendas --tempos voz.json --formato 9:16 --saida leg.ass` | `.ass` para queimar e `.srt` para upload; `--audio x.wav` transcreve com faster-whisper; `--srt` converte |
| `cartela --titulo "..." [--layout numero --numero 1998] --formato 9:16 --saida c.png` | cartela avulsa (layouts: titulo, numero, citacao, lista, capitulo) |
| `thumb --titulo "A virada" --destaque "virada" [--imagem foto.jpg] --saida thumb.jpg` | thumbnail 1280x720 (menos de 2 MB em .jpg) |
| `midia --busca "old bakery" [--fonte wikimedia\|pexels\|pixabay] [--tipo video]` | baixa material livre e anota autor e licença |
| `vertical --entrada ep.mp4 --inicio 754 --fim 812 --legendas auto --titulo "..." --saida short.mp4` | corte 9:16 com fundo desfocado, legenda e título |
| `vozes`, `verificar`, `baixar-modelos`, `teste` | utilidades; `teste` gera um vídeo de ~5 s nos dois formatos |

## projeto.json

```json
{
  "titulo": "Nome do vídeo",
  "formatos": ["16:9", "9:16"],
  "voz": {"motor": "auto", "voz": "pt-BR-AntonioNeural", "velocidade": 1.0},
  "tema": "escuro",
  "musica": {"arquivo": "midia/trilha.mp3", "volume": 0.12},
  "legendas": {"queimar": true, "estilo": "auto"},
  "cenas": [
    {"capitulo": "O começo", "narracao": "Texto falado nesta cena.",
     "visual": {"tipo": "cartela", "layout": "numero", "numero": "1998", "texto": "legenda curta"}},
    {"narracao": "...", "visual": {"tipo": "imagem", "arquivo": "midia/foto.jpg", "movimento": "zoom-in"}},
    {"narracao": "...", "visual": {"tipo": "video", "arquivo": "midia/broll.mp4", "inicio": 2.5}},
    {"narracao": "...", "visual": {"tipo": "html", "arquivo": "cenas/grafico.html"}}
  ]
}
```

- Caminhos são relativos à pasta do `projeto.json`. A duração de cada cena vem da narração (mais uma pausa);
  `"duracao": 4` força um mínimo, e uma cena sem `narracao` vira respiro visual.
- `visual.tipo`: `cartela` (gerada aqui; campos `layout`, `kicker`, `titulo`, `texto`, `numero`, `itens`),
  `imagem` (Ken Burns: `movimento` = `zoom-in`, `zoom-out`, `pan-direita`, `pan-esquerda`, `parado`),
  `video` (cortado e repetido até cobrir a cena; `inicio` em segundos), `html` (página renderizada no tamanho do vídeo).
- `enquadramento`: `auto` (padrão), `cobrir` (corta) ou `desfoque` (imagem inteira sobre fundo desfocado, ótimo
  para foto horizontal num Short). `arquivo_9x16` / `arquivo_16x9` trocam a mídia num formato só.
- `tema`: `escuro`, `claro`, `azul`, `vermelho`, `verde`, ou `"cores": {"fundo": "#...", "texto": "#...", "destaque": "#..."}`.
- `legendas.estilo`: `auto` (frase no 16:9, palavra no 9:16), `frase` ou `palavra`. `"queimar": false` só gera o SRT.
- Opcionais: `pausa_entre_cenas` (0,35 s), `transicao` (`fade` ou `corte`), `respiro_final` (0,8 s), `arquivo` (nome de saída).

## Vozes

| Motor | Custo | Observação |
| --- | --- | --- |
| `edge` | grátis | vozes neurais `pt-BR-AntonioNeural`, `pt-BR-FranciscaNeural`, `pt-BR-ThalitaMultilingualNeural`; precisa acessar `speech.platform.bing.com` |
| `kokoro` | grátis, offline | `pm_alex`, `pm_santa`, `pf_dora`; modelo de 120 MB baixado do GitHub uma vez |
| `piper` | grátis, offline | opcional (`instalar.sh voz-piper`); modelo `pt_BR-faber-medium` vem do huggingface.co |
| `espeak` | grátis, offline | robótico, último recurso |

`"motor": "auto"` tenta nessa ordem e trava o primeiro que funcionar para o vídeo inteiro (nunca mistura vozes).
O nome da voz é convertido entre motores (Antonio vira `pm_alex`, Francisca vira `pf_dora`).
Vozes pagas (ElevenLabs, HeyGen) são opcionais e ficam fora deste estúdio; a skill `media-use` do HyperFrames
explica esse caminho se o usuário tiver conta.

## Direitos e fontes

- Música: só faixas livres (Biblioteca de Áudio do YouTube, Pixabay Music) ou do próprio usuário; o volume
  abaixa sozinho quando a voz entra.
- Imagens e vídeos: Wikimedia Commons (sem chave, confira a licença de cada arquivo), Pexels e Pixabay
  (chaves grátis em `PEXELS_API_KEY` / `PIXABAY_API_KEY`). Créditos CC BY vão na descrição.
- Logos e marcas: use com moderação e só para identificar a empresa citada. Não use trechos de filmes,
  noticiários ou vídeos de outros canais sem permissão.

## Desempenho e problemas comuns

- Cada formato em resolução cheia leva de 1 a 2 vezes a duração do vídeo num CPU de 4 núcleos.
  Itere com `--rascunho`; narração e cenas ficam em cache (`.estudio/` ao lado do projeto).
- `aviso: motor edge ... 403` ou erro de DNS: a rede bloqueia `speech.platform.bing.com`; o `auto` cai no Kokoro.
- Cartela "simples" (sem layout): não achou Chromium. Defina `ESTUDIO_CHROME=/caminho/do/chrome`.
- Legenda com palavra trocada: corrija a grafia na `narracao`; para áudio gravado use `legendas --audio`.
- Referências em inglês (AGPL-3.0, do OpenMontage) em `referencias/openmontage/`: `long-form.md`,
  `short-form.md`, `storytelling.md`, `broll-planning.md`, `sound-design.md`, `typography.md`,
  `video-editing.md`, `stock-sourcing-usage.md`.
