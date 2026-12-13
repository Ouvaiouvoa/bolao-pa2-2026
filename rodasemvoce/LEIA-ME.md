# Roda Sem Você (@rodasemvoce): estratégia e direção de arte

Rascunho v1, de 13/12/2026. Ainda em construção. Voz: primeira pessoa da Andréa, com "tu".

| Arquivo | O que é |
|---|---|
| `estrategia.md` | Público, promessa e limites, pilares RODA, mistura de formatos, funil, semana de 14 a 19/12 e métricas. |
| `previas/gerar.js` | Monta as prévias das peças com as fontes da marca e fotografa com Playwright. |
| `higgsfield/soul-andrea.sh` | Gera as 8 cenas do post "5 sinais" com o Soul ID da Andréa. Roda no computador dela: `SOUL_ID=<código> bash soul-andrea.sh`. |
| `posts/2026-12-13-cinco-sinais/` | Post de 13/12, 20h30: `post.md` (texto, legenda, guia do Canva, checklist) e `montar.js` (monta os 8 slides em 1080x1350 a partir das fotos em `cenas/`). |
| `previas/assets/` | Fontes Anton e Inter (licença OFL), retrato real da Andréa e as duas artes do Higgsfield (gravura do balcão e noite com notebook). |

## Como gerar as prévias

```bash
node rodasemvoce/previas/gerar.js
```

Os PNGs saem em `rodasemvoce/previas/png/`, que fica fora do git.

## Regra da direção de arte

O Higgsfield gera a arte de fundo sem texto. O texto entra sempre pelo `gerar.js`, para a tipografia sair igual em todas as peças.

## Pendências

- Guia de direção de arte e banco de prompts do Higgsfield.
- Soul ID da Andréa: o treino roda no computador dela, com a CLI oficial (`@higgsfield/cli`), porque o login abre no navegador.
- Conector completo do Higgsfield, para gerar as artes direto da conversa.
