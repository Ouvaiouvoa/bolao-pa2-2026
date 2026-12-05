---
description: Produz um Short vertical narrado (30 a 60 s, 9:16) com legenda palavra por palavra, a partir de um tema, de um roteiro de vídeo longo ou de um trecho de vídeo existente.
argument-hint: "<tema | caminho/do/roteiro.md | caminho/do/video.mp4 inicio fim>"
---

Produza um Short em português (9:16, 30 a 60 s) a partir de: $ARGUMENTS

Use a skill `estudio-video-gratis` (leia o SKILL.md e a parte de Short de `referencias/roteiro.md`).

**Se a entrada for um vídeo** (arquivo `.mp4` com início e fim em segundos): use o comando `vertical` com
`--legendas auto` e um `--titulo` curto. Confira um quadro e entregue.

**Se for um tema ou um roteiro:**

1. Rode `verificar` e, se faltar algo, `bash .claude/squad/instalar.sh video voz-offline fontes`.
2. Escreva o texto: 80 a 150 palavras, primeira frase já é o conteúdo mais forte (sem "olá", sem "neste vídeo"),
   3 ou 4 fatos com fonte, fecho que responde a abertura e, se der, emenda com ela. Se vier de um roteiro longo,
   reescreva o trecho para funcionar sozinho. Nunca invente fato.
3. Passe o texto pela skill `humanizar-ptbr`.
4. Monte `projeto.json` com `"formatos": ["9:16"]`, uma cena a cada 2 a 4 s, cartelas `numero` para dados e
   `"enquadramento": "desfoque"` para fotos horizontais. Legendas no estilo `palavra` (padrão do 9:16).
5. `produzir projeto.json --rascunho`, confira 3 quadros (o primeiro precisa prender sozinho), depois o final.
6. Escreva em `publicacao.md` um título curto e 3 a 5 hashtags (skill `social`).

Entregue o caminho do MP4 e a duração. Não faça commit de MP4 sem o usuário pedir.
