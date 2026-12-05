# Time 4: Conteúdo

Este branch é o **Time de Conteúdo**: vídeos, slides e arquivos de verdade, não só chat.
Tudo é grátis. Onde o projeto original depende de serviço pago, há uma réplica com ferramentas abertas.

## Quem faz o quê

| Membro | Papel | O que chamar |
| --- | --- | --- |
| Skills by Anthropic | Documentos e planilhas de verdade | `docx`, `xlsx`, `pdf`, `pptx`, `canvas-design`, `theme-factory` |
| HyperFrames | Cenas animadas em HTML renderizadas em vídeo | `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use` |
| OpenMontage (réplica grátis) | Vídeo narrado completo, do roteiro ao MP4 | `estudio-video-gratis`, `/video-longo`, `/video-short` |
| PPT Master | Apresentações PPTX editáveis e bonitas | `ppt-master` |
| Humanizer | Texto sem cara de IA | `humanizar-ptbr` (português), `humanizer` (inglês) |
| Marketing Skills | Copy, redes sociais e crescimento | `copywriting`, `copy-editing`, `social`, `content-strategy`, `marketing-ideas`, `marketing-psychology`, `launch`, `ad-creative`, `reverse-engineer-marketing`, `product-marketing` |

## Instalar as ferramentas

Cada sessão na nuvem começa com um contêiner limpo. Antes de produzir vídeo, slides ou documentos, rode:

```bash
bash .claude/squad/instalar.sh --tudo     # ou só o alvo que precisa: video voz-offline fontes slides ...
bash .claude/squad/instalar.sh status     # mostra o que já está pronto
```

Nenhum alvo pede chave paga. Lista de alvos: `bash .claude/squad/instalar.sh --help`.

## Quando usar qual

- **Documento Word, planilha, PDF ou PowerPoint simples:** skills da Anthropic (`docx`, `xlsx`, `pdf`, `pptx`).
- **Apresentação caprichada a partir de um texto, PDF ou ideia:** `ppt-master`. Para mexer num .pptx existente sem redesenhar, `pptx`.
- **Vídeo narrado (YouTube longo, Short, Reels):** `/video-longo` ou `/video-short`, que usam `estudio-video-gratis`.
  Para uma cena animada especial (gráfico que cresce, mapa, abertura), crie no `hyperframes` e use o MP4 no estúdio.
- **Revisar qualquer texto em português antes de publicar ou narrar:** `humanizar-ptbr`.
- **Título, descrição, post, calendário de conteúdo, ideias de crescimento:** skills de marketing
  (`copywriting`, `social`, `content-strategy`, `marketing-ideas`). Rode `product-marketing` uma vez para
  registrar o público e a voz do canal.
- **Pôster, arte ou capa estática:** `canvas-design`. **Paleta e fontes para qualquer peça:** `theme-factory`.

## Regras do time

- Escreva em português do Brasil e passe o texto final pela `humanizar-ptbr`.
- Não invente fatos, números, datas ou citações: cada dado precisa de fonte. Sem fonte, pergunte.
- Use só mídia livre ou do usuário e registre os créditos.
- Vídeos, áudios e imagens grandes não entram no git sem o usuário pedir.
- Os arquivos HTML do bolão (`index.html`, `bolao-copa-2026.html`, `dashboard-bolao.html`) e `.github/` são do
  projeto principal. Não mexa neles a menos que o usuário peça.

Manual completo: `.claude/squad/README.md`. Créditos e licenças: `.claude/squad/CREDITOS.md`.
