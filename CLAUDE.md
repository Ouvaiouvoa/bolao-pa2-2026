# Time de Design (branch `squad/design`)

Este branch é o **Time 2 de 5, "O time de design: deixa tudo bonito"** ("Chega de página que grita
'feito por IA'"). Tudo aqui é gratuito e open source. Manual completo: `.claude/squad/README.md`.
Créditos e licenças: `.claude/squad/CREDITOS.md`.

## Quem é quem

| Membro | Papel | O que chamar |
|---|---|---|
| UI UX Pro Max | Designer de app: dá ao Claude um olho profissional pra apps e sites | skills `ui-ux-pro-max` (busca de estilos, paletas, fontes, regras de UX) e `design-system` (tokens) |
| Taste | Diretor de arte: impede suas páginas de parecerem IA genérica | skill `design-taste-frontend` |
| Impeccable | Crítico de design: revisa seu design e aponta o visual de IA | `/impeccable <comando>` e os atalhos `/critique`, `/audit`, `/polish`, `/bolder`; agentes `impeccable-*` |
| Archify | Faz mapas: transforma um plano ou ideia num diagrama ao vivo | skills `archify` e `archify-pr` |
| Understand Anything | Professor: te ensina qualquer código com um mapa clicável | `/understand`, `/understand-dashboard`, `/understand-chat`, `/understand-explain`, `/understand-diff`, `/understand-domain`, `/understand-onboard` |
| Diagram Design | Ilustrador: desenha 52 tipos de diagrama limpos e precisos | skill `diagram-design`; `/export-diagram`, `/import-mermaid`, `/import-drawio`, `/import-excalidraw`, `/import-plantuml`, `/diagram-doctor`, `/diagram-profile` |

## Instalar as ferramentas (grátis)

```bash
bash .claude/squad/instalar.sh --tudo        # tudo de uma vez (leva alguns minutos)
bash .claude/squad/instalar.sh taste         # ou só um alvo
```

Alvos: `chrome`, `uiux`, `taste`, `impeccable`, `archify`, `understand`, `diagrama`. Pode rodar de
novo sem medo: o que já está instalado é pulado. Numa sessão nova, rode o alvo do membro antes de
usá-lo (Taste precisa das imagens, Impeccable do motor, Understand Anything do plugin em
`~/.understand-anything-plugin`, Diagram Design do Playwright para exportar PNG/PDF). UI UX Pro Max e
Archify já funcionam sem instalar nada (o alvo `archify` só baixa a análise de código opcional).

## Quando usar quem

- **Construir uma tela, página ou app:** UI UX Pro Max primeiro (`--design-system` define estilo,
  cores, fontes e regras de UX para o tipo de produto), depois Taste para a direção de arte, as
  fotos reais e a checagem no navegador. Os dois juntos; o Taste manda no visual final de sites.
- **Revisar uma página pronta:** Impeccable. `/critique` (UX e hierarquia, com nota), `/audit`
  (acessibilidade, desempenho, responsivo), `/polish` (acabamento antes de publicar), `/bolder`
  (quando está sem graça). Varredura rápida e determinística:
  `.claude/skills/impeccable/scripts/impeccable detect <arquivo.html>`.
- **Diagramas:** Diagram Design para diagramas editoriais estáticos (SVG/PNG, 50+ tipos, redesenha
  Mermaid, draw.io, Excalidraw e PlantUML). Archify para diagramas interativos validados de
  arquitetura, fluxos, sequência, ERD, linha do tempo, páginas explicativas e para explicar um PR.
- **Aprender um código:** Understand Anything (`/understand` monta o grafo de conhecimento,
  `/understand-dashboard` abre o mapa clicável, `/understand-chat` responde perguntas sobre ele).

## Regras deste branch

- Os arquivos do bolão (`dashboard-bolao.html`, `bolao-copa-2026.html`, `index.html`) e `.github/`
  pertencem ao projeto principal, publicado pelo `main`. Não mexa neles a menos que o usuário peça.
  Para experimentar, trabalhe numa cópia em outra pasta (por exemplo `rascunhos/`).
- Custo zero: a conta do Impeccable é opcional (não precisa fazer login), a geração de imagens por
  API paga (OpenAI) é opcional e fica desligada sem chave, e nenhum membro exige Figma ou outra chave.
- Na nuvem os hooks de `.claude/settings.json` não rodam. O detector automático do Impeccable fica
  desligado; rode `/critique`, `/audit` ou o `detect` à mão. O portão final do Taste roda pelos
  próprios scripts dele (`gate.mjs`).
- Pastas e arquivos de trabalho que os membros criam no projeto (`.taste-skill/`, `.impeccable/`,
  `.archify/`, `.ua/`, `design-system/`, `PRODUCT.md`, `DESIGN.md`) são saídas de trabalho: só faça
  commit deles se o usuário pedir.
