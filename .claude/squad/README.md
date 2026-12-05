# Time de Conteúdo: manual

Vídeos, slides e arquivos de verdade, não só chat. Seis membros, todos grátis.
Onde o projeto original depende de serviço pago, o time traz uma réplica feita com ferramentas abertas.

## Começo rápido

```bash
bash .claude/squad/instalar.sh --tudo      # uma vez por sessão (o contêiner da nuvem começa limpo)
bash .claude/squad/instalar.sh status      # o que já está pronto
```

| Alvo | O que instala | Observação |
| --- | --- | --- |
| `documentos` | bibliotecas Python (python-docx, openpyxl, pypdf, pdfplumber...) e npm (`docx`, `pptxgenjs`) | skills docx, xlsx, pdf, pptx |
| `libreoffice` | LibreOffice e Poppler | pesado; só se faltar (converter e renderizar documentos) |
| `fontes` | 54 fontes livres (OFL) da canvas-design | usadas também nas cartelas e thumbnails do estúdio |
| `slides` | dependências do PPT Master, ícones (cerca de 12 mil) e sons | baixados do GitHub no commit fixado |
| `hyperframes` | CLI do HyperFrames (via `npx`) e GSAP local | render 100% local, sem CDN |
| `video` | ambiente Python do estúdio com edge-tts e kokoro-onnx | `~/.local/share/estudio-video-gratis/venv` |
| `voz-offline` | modelo de voz Kokoro (cerca de 120 MB, do GitHub) | vozes pt-BR sem internet |
| `legendas-whisper` | faster-whisper | opcional; o modelo vem do huggingface.co |
| `voz-piper` | piper-tts e a voz `pt_BR-faber-medium` | opcional; o modelo vem do huggingface.co |
| `--tudo` | documentos, fontes, slides, hyperframes, video, voz-offline | |

O log fica em `~/.cache/squad-conteudo/instalar.log`. Pode rodar de novo quantas vezes quiser.

Estrelas no GitHub em 05/12/2026: Skills by Anthropic 205 mil, HyperFrames 96 mil, OpenMontage 86 mil,
PPT Master 83 mil, Humanizer 77 mil, Marketing Skills 64 mil.

---

## 1. Skills by Anthropic

- **O que é:** as skills oficiais da Anthropic para criar e editar arquivos de escritório de verdade.
- **Repositório:** [anthropics/skills](https://github.com/anthropics/skills) (Apache-2.0).
- **O que veio:** `docx`, `xlsx`, `pdf` e `pptx` completas, com scripts, e mais duas: `canvas-design` (pôsteres e
  artes em PNG ou PDF) e `theme-factory` (10 temas de cor e fonte). As fontes da canvas-design não ficam no git:
  o alvo `fontes` baixa do repositório original.
- **Grátis ou réplica:** grátis, sem mudança no conteúdo das skills.
- **Exemplos de pedido:**
  - "Monte uma planilha com as métricas dos últimos 10 vídeos e um gráfico de visualizações por semana."
  - "Transforme este roteiro num PDF com capa e sumário para eu revisar impresso."

## 2. HyperFrames

- **O que é:** editor de vídeo para agentes da HeyGen. Você escreve HTML, CSS e animações GSAP; ele renderiza
  quadro a quadro num Chrome sem janela e gera o MP4 com ffmpeg.
- **Repositório:** [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) (Apache-2.0).
- **O que veio:** as skills `hyperframes` (regras e fluxo), `hyperframes-cli` (comandos), `hyperframes-registry`
  (cerca de 450 blocos prontos: transições, títulos, gráficos, legendas) e `media-use` (música, voz, imagens),
  com o lançador `scripts/plugin-cli.mjs`. Ficaram de fora os testes, `style-sampling` e `reverse-any-video`
  (dependem do plano Pro, pago), `figma`, `remotion-to-hyperframes` e `slideshow` (apresentações ao vivo; para
  slides o time usa o PPT Master).
- **Grátis ou réplica:** grátis. O render local não custa nada. Login na HeyGen, render na nuvem, vozes HeyGen e
  avatares são opcionais e pagos ou limitados; sem login, o `media-use` usa ferramentas locais (Kokoro, whisper).
  Na primeira execução a skill pergunta se pode mandar uma nota de uso à HeyGen: pode responder que não.
- **Dica:** sem acesso a CDN, o alvo `hyperframes` deixa o GSAP em `~/.cache/estudio-video-gratis/gsap/gsap.min.js`.
  Copie para a pasta `assets/` do projeto e aponte o `<script src>` para ele.
- **Exemplos de pedido:**
  - "Faça uma animação de 8 segundos com um gráfico de barras crescendo de 2010 a 2024, fundo escuro, 16:9."
  - "Crie uma abertura de 5 segundos com o título do vídeo surgindo letra por letra."

## 3. OpenMontage, réplica grátis: `estudio-video-gratis`

- **O que é o original:** sistema de produção de vídeo com agentes: pesquisa, roteiro, narração, imagens, música e
  montagem. Boa parte dos caminhos usa APIs pagas (vozes, geração de imagem e de vídeo).
- **Repositório:** [OpenMontageInc/OpenMontage](https://github.com/OpenMontageInc/OpenMontage) (AGPL-3.0).
- **O que veio:** oito guias editoriais em inglês (narrativa, vídeo longo, Shorts, b-roll, som, tipografia,
  edição, banco de imagens), copiados sem alteração para `estudio-video-gratis/referencias/openmontage/`, com a
  licença AGPL ao lado.
- **A réplica:** a skill `estudio-video-gratis` foi escrita do zero, em português, com código próprio
  (`scripts/estudio.py`), seguindo a mesma ideia do OpenMontage: roteiro, narração, visuais, legendas e montagem.
  - Narração: edge-tts (vozes neurais grátis da Microsoft, precisa de internet) ou Kokoro (offline). O modo
    `auto` testa nessa ordem e usa a mesma voz no vídeo todo. Piper e espeak ficam como reserva.
  - Visuais: cartelas geradas em HTML (título, número, citação, lista, capítulo), fotos com zoom lento, b-roll,
    páginas HTML ou cenas do HyperFrames. Busca de mídia livre no Wikimedia Commons (sem chave), Pexels e Pixabay
    (chaves grátis).
  - Legendas queimadas: frase no 16:9, palavra por palavra com destaque no 9:16. Também gera `.srt` para upload.
  - Montagem com ffmpeg: 16:9 e 9:16 do mesmo projeto, música que abaixa quando a voz entra, áudio normalizado
    para -14 LUFS, capítulos para a descrição, thumbnail 1280x720 e cortes verticais de vídeos horizontais.
  - Comandos `/video-longo` e `/video-short` guiam o fluxo completo: pesquisa com fontes, roteiro, `humanizar-ptbr`,
    rascunho, vídeo final e textos de publicação.
- **Grátis ou réplica:** réplica grátis. Vozes pagas (ElevenLabs, HeyGen) ficam só como opção documentada.
- **Testado aqui:** vídeo de teste de cerca de 5 s nos dois formatos com voz Kokoro em português, e o projeto de
  exemplo (6 cenas, 32 s) nos dois formatos em cerca de 76 s. O edge-tts foi bloqueado pela rede desta sessão
  (`speech.platform.bing.com`), e o `auto` caiu no Kokoro como esperado.
- **Exemplos de pedido:**
  - "/video-longo a história de uma marca brasileira de calçados que quase faliu e virou exportadora"
  - "/video-short 3 curiosidades sobre a primeira loja de uma rede de supermercados, com legenda grande"
  - "Pegue `entrevista.mp4` de 12:34 a 13:30 e faça um Short com legenda."

## 4. PPT Master

- **O que é:** fluxo que gera apresentações PPTX nativas e editáveis a partir de documentos, PDFs, páginas ou ideias,
  com modelos, ícones, gráficos e animações.
- **Repositório:** [hugohe3/ppt-master](https://github.com/hugohe3/ppt-master) (MIT).
- **O que veio:** a skill inteira (fluxos, referências, modelos e scripts Python), sem os testes e sem as imagens
  de comparação de estilos. As bibliotecas de ícones e sons não ficam no git: o alvo `slides` baixa do repositório
  original no mesmo commit.
- **Grátis ou réplica:** grátis. Geração de imagem por IA precisa de chave de algum provedor (opcional). Sem chave,
  use imagens próprias, os ícones incluídos ou a busca de imagens livres (Openverse e Wikimedia não pedem chave).
- **Exemplos de pedido:**
  - "Transforme este relatório em PDF numa apresentação de 12 slides para uma reunião com patrocinadores."
  - "Crie um deck de 8 slides com o plano de conteúdo do canal para o próximo trimestre."

## 5. Humanizer e `humanizar-ptbr`

- **O que é:** uma skill que tira os vícios de texto gerado por IA sem mudar o que o texto diz.
- **Repositório:** [blader/humanizer](https://github.com/blader/humanizer) (MIT).
- **O que veio:** `humanizer` (o original, em inglês) e a nova `humanizar-ptbr`, escrita para o português do Brasil:
  "No mundo de hoje", "é importante ressaltar", "vale destacar", "Em suma", travessões em excesso, tríades,
  "não apenas X, mas também Y", emojis em listas, voz passiva burocrática, gerundismo, palavras infladas e
  calques do inglês, cada um com exemplo de antes e depois.
- **Grátis ou réplica:** grátis. A versão em português é adaptação própria.
- **Exemplos de pedido:**
  - "Passe este roteiro pela humanizar-ptbr e me mostre o que mudou."
  - "Revise a descrição do vídeo para não parecer texto de IA."

## 6. Marketing Skills

- **O que é:** coleção de skills de marketing para quem cria e vende produto ou conteúdo.
- **Repositório:** [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) (MIT).
- **O que veio (10 de 53):** `copywriting`, `copy-editing`, `social`, `content-strategy`,
  `marketing-psychology`, `marketing-ideas`, `launch`, `ad-creative`, `reverse-engineer-marketing` e
  `product-marketing`. Ficaram de fora as focadas em SaaS e vendas (preços, e-mail, SEO técnico, CRO, anúncios
  pagos) e a `video`, que indica ferramentas pagas e se sobrepõe ao estúdio. Algumas skills citam irmãs que não
  vieram; essas referências não fazem nada.
- **Como começar:** rode `product-marketing` uma vez. Ela cria `.agents/product-marketing.md` com público, voz e
  diferenciais, e as outras leem esse arquivo.
- **Grátis ou réplica:** grátis, sem alteração (só os testes de avaliação foram removidos).
- **Exemplos de pedido:**
  - "Me dê 5 títulos e 3 ideias de thumbnail para um vídeo sobre a quase falência de uma fabricante de brinquedos."
  - "Monte um calendário de 4 semanas com 1 vídeo longo e 5 Shorts por semana, com o tema de cada um."

---

## O que não foi testado nesta sessão

- edge-tts: `speech.platform.bing.com` bloqueado pela rede. O código usa o proxy HTTPS se houver.
- `legendas-whisper` e `voz-piper`: os modelos vêm do huggingface.co, bloqueado aqui.
- Busca de mídia (`midia`): Wikimedia, Pexels e Pixabay bloqueados aqui.

Em outro ambiente com esses endereços liberados, tudo isso deve funcionar sem mudança.
