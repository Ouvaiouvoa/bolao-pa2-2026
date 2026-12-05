---
description: Produz um vídeo longo narrado (10 a 12 min, 16:9) do tema ao MP4, com thumbnail, capítulos e textos de publicação, usando só ferramentas grátis.
argument-hint: "<tema do vídeo> [duração em minutos]"
---

Produza um vídeo longo narrado em português sobre: $ARGUMENTS

Use a skill `estudio-video-gratis` (leia o SKILL.md e `referencias/roteiro.md` antes de começar).
Trabalhe numa pasta `videos/<slug-do-tema>/`. Duração padrão: 11 minutos, se não vier outra.

1. **Preparar.** Rode `bash .claude/skills/estudio-video-gratis/scripts/estudio.sh verificar`. Se faltar algo,
   rode `bash .claude/squad/instalar.sh video voz-offline fontes`.
2. **Pesquisar.** Junte os fatos com fonte (site oficial, relatório, imprensa, livro). Anote os links em
   `fontes.md`. Sem acesso à web ou sem fonte para um ponto, pergunte ao usuário ou deixe o ponto fora.
   Nunca invente número, data, nome ou citação.
3. **Roteiro.** Escreva `roteiro.md` com gancho até 0:30, 4 a 6 capítulos e fecho que responde o gancho.
   Conte 150 palavras por minuto. Mostre o roteiro ao usuário e espere o ok antes de gerar o vídeo,
   a menos que ele tenha pedido para seguir direto.
4. **Humanizar.** Passe a narração pela skill `humanizar-ptbr` (modo embutido: só o texto final).
5. **Projeto.** Monte `projeto.json` com `"formatos": ["16:9"]`, uma cena a cada 5 a 10 s, `capitulo` no início
   de cada bloco e visuais alternados (cartelas, imagens, b-roll). Use mídia do usuário ou `midia` (fontes livres).
   Para uma cena animada especial, use a skill `hyperframes` e entre com o MP4 como `"tipo": "video"`.
6. **Rascunho.** `produzir projeto.json --rascunho`. Extraia 4 ou 5 quadros com ffmpeg e confira legenda,
   enquadramento e textos. Corrija e repita se preciso.
7. **Final.** `produzir projeto.json`. Confira duração, áudio e legendas.
8. **Publicação.** Gere a thumbnail com `thumb` (texto de 2 a 4 palavras). Com as skills `copywriting` e `social`,
   escreva em `publicacao.md`: 3 opções de título (até 60 caracteres), descrição com os capítulos de
   `saida/*_capitulos.txt`, as fontes e os créditos de `midia/creditos.txt`, e 10 a 15 tags.
9. **Shorts.** Sugira 3 trechos do roteiro que funcionam como Short (use `/video-short` para produzir).

No fim, liste os arquivos gerados em `saida/` e o tamanho de cada um. Vídeos são grandes: não faça commit
de MP4 sem o usuário pedir.
