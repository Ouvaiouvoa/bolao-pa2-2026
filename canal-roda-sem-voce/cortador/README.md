# Cortador do Roda Sem Você

Transforma cada vídeo longo do canal (16:9, 10 a 12 min) em 3 a 5 cortes verticais para
Instagram Reels e YouTube Shorts. Cada corte puxa quem assiste para o vídeo completo.

O que sai de cada corte:

| Arquivo | O que é |
|---|---|
| `corte-01-....mp4` | 1080x1920, 30 fps, H.264 + AAC, volume em -14 LUFS, no máximo 90 s |
| `capa.png` | capa 1080x1920 (o texto fica dentro do recorte 3:4 da grade do Instagram) |
| `legenda-instagram.txt` | gancho, chamada "link na bio" e hashtags, pronto para colar |
| `short-youtube.txt` | título com #shorts, descrição e o lembrete do "Vídeo relacionado" |

O visual de cada corte:

- gancho grande no topo nos 3 primeiros segundos, depois menor e fixo;
- o vídeo 16:9 no meio, com cantos arredondados, sobre o azul do canal (ou sobre o próprio vídeo desfocado);
- legenda palavra por palavra embaixo, com a palavra falada numa faixa branca;
- marca d'água com a roda e `@rodasemvoce`;
- cartela final de 2,5 s: "história completa no YouTube", `@rodasemvoce`, "link na bio".

## No celular

O editor "Cortador" abre no navegador do celular: https://claude.ai/artifact/QrFPj4p4rKkCKUoA9RHSvH
(página privada, abre com a conta do dono). Abre o vídeo, marca início e fim, enquadra em 9:16,
coloca gancho, legendas e cartela, grava o MP4 e salva a capa e um `cortes.json` para este script.
O código da página está em `editor-celular.html`. Diferenças para o script:

- grava em tempo real (40 s de corte levam uns 43 s) e não normaliza o volume em -14 LUFS;
- o formato depende do navegador: Safari no iPhone e Chrome atualizado gravam MP4; quando o
  navegador só grava WebM, a página avisa (o Instagram não aceita WebM);
- as legendas vêm do texto colado, espalhado no tempo, com ajuste por linha.

Para a versão final de cada semana, prefira este script no computador.

## Instalar

Precisa de Python 3.10 ou mais novo e do ffmpeg.

```bash
python3 -m pip install -r requirements.txt
# ffmpeg: sudo apt install ffmpeg   (Linux)   |   brew install ffmpeg   (Mac)
python3 cortador.py teste        # gera um vídeo de teste e 1 corte em ./teste-cortador
```

As fontes Nunito e Caveat já estão em `fontes/` (licença SIL OFL, arquivos `OFL-*.txt`).

## Usar

1. **Legendas do vídeo longo.** Use o SRT que o YouTube gera (Estúdio > Legendas > baixar .srt) ou o
   JSON de tempo por palavra da narração (o formato `alignment` do ElevenLabs também serve).
2. **Sugerir cortes:**

   ```bash
   python3 cortador.py sugerir --legendas video.srt --video video.mp4 --tema "Casas Bahia" --saida cortes.json
   ```

   Ele procura trechos de 30 a 60 s que começam forte (número, pergunta ou virada, sem começar com
   "e", "mas", "então") e terminam fechando a ideia (frase completa, de preferência com a lição).
   Abra o `cortes.json`, ajuste `gancho`, `destaques` (palavras que ganham a faixa branca),
   `inicio`/`fim` e cole o `link_youtube`.
3. **Cortar:**

   ```bash
   python3 cortador.py cortar --cortes cortes.json --legendas video.srt --saida cortes/
   ```

   Opções úteis:
   - `--enquadramento azul` (padrão), `desfocado` (fundo é o próprio vídeo borrado) ou `cheio`
     (recorta o vídeo em 9:16; use `--foco 0.3` para mover o recorte para a esquerda);
   - `--so 01,03` para refazer só alguns cortes;
   - `--rascunho` para uma prévia rápida;
   - `--legendas nenhuma` para sair sem legenda.

Tempos no `cortes.json` aceitam `252.5`, `"04:12.5"` ou `"00:04:12,5"`. Veja `exemplo/cortes-exemplo.json`.

### Legendas automáticas (`--legendas auto`)

Com `faster-whisper` instalado (`python3 -m pip install faster-whisper`), `--legendas auto` transcreve
cada corte no próprio computador. Ele baixa o modelo do huggingface.co na primeira vez. Onde esse
site está bloqueado (como no ambiente em nuvem onde este cortador foi feito), o `auto` não funciona:
passe o `.srt` ou o JSON da narração.

## Fluxo da semana

1. Vídeo longo publicado no YouTube.
2. Mesmo dia: `sugerir` + revisão + `cortar` = 3 a 5 cortes.
3. Instagram: 1 Reel por dia com a capa e o texto de `legenda-instagram.txt`. O link do vídeo
   longo fica na bio (troque o link da bio a cada vídeo novo).
4. YouTube Shorts: o mesmo MP4. Na publicação, em **Vídeo relacionado**, escolha o vídeo longo.
   Assim aparece o botão que leva direto para ele.
5. Comentário fixado no Reel: "vídeo completo no canal, link na bio".

## Cuidados

- Corte só vídeos do próprio canal.
- Trecho de mentor ou podcast dentro de um corte continua precisando de autorização do dono
  (ou ficar curto, comentado e com crédito, e mesmo assim pode levar reivindicação).
- Se a narração for voz de IA, marque "conteúdo alterado ou sintético" no YouTube.
- Música de fundo só da Biblioteca de Áudio do YouTube ou com licença para Instagram.
