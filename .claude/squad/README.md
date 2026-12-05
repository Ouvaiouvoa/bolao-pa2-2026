# Manual do Time de Design

**Time 2 de 5, "O time de design: deixa tudo bonito".** Chega de página que grita "feito por IA".

Este branch (`squad/design`) traz seis plugins de design para o Claude Code, copiados para dentro de
`.claude/` com as licenças originais. Tudo é gratuito. Nada aqui altera o bolão: os arquivos HTML do
projeto continuam iguais e são publicados só pelo `main`.

## Começo rápido

1. Abra uma sessão do Claude Code neste branch.
2. Instale as ferramentas gratuitas (uma vez por máquina ou sessão nova na nuvem):

   ```bash
   bash .claude/squad/instalar.sh --tudo
   ```

3. Peça em português mesmo. Exemplos que usam o próprio painel do bolão como alvo real:
   - "Faça uma crítica de design do `dashboard-bolao.html` com o Impeccable (`/critique`). Só o
     relatório, não altere o arquivo."
   - "Rode o detector do Impeccable no `dashboard-bolao.html` e me explique os 5 problemas mais graves."
   - "Com o UI UX Pro Max e o Taste, proponha um redesign do `dashboard-bolao.html` numa cópia em
     `rascunhos/dashboard-v2.html`, mantendo os dados e o ranking."
   - "Desenhe com o Diagram Design o fluxo do bolão: palpite, jogo, placar, pontuação, ranking."
   - "Use o `/understand` neste repositório e abra o mapa clicável com `/understand-dashboard`."

## O instalador

`bash .claude/squad/instalar.sh <alvo>` (ou `--tudo`, `--lista`). É idempotente: pode rodar de novo
sem medo. A tela mostra uma linha por alvo e o detalhe vai para `/tmp/squad-design-instalar.log`.

| Alvo | O que faz | Baixa |
|---|---|---|
| `chrome` | Garante um Chrome/Chromium headless (Taste, Impeccable e Archify checam páginas num navegador de verdade). Reaproveita o Chromium do Playwright se já existir. | 0 a 150 MB |
| `uiux` | Confere o `python3` e roda uma busca de teste do UI UX Pro Max. | nada |
| `taste` | Confere o Node 22+ e restaura as 151 fotos e imagens do kit do Taste dentro da skill (ficam fora do git). | ~27 MB |
| `impeccable` | Baixa o motor do Impeccable (binário oficial do GitHub Releases, conferido por SHA-256) para `~/.impeccable`. | ~25 MB |
| `archify` | Confere o Node e baixa o módulo opcional de análise de código do Archify (fica fora do git). | ~15 MB |
| `understand` | Baixa o plugin Understand Anything para `~/.understand-anything/repo`, liga `~/.understand-anything-plugin` e roda `pnpm install` + build do `core` (o dashboard vem junto). | ~550 MB em disco (`node_modules`) |
| `diagrama` | Instala o Playwright do Python (mesma versão do Playwright do Node, para reaproveitar o Chromium) e libera a exportação PNG/PDF do Diagram Design. | ~140 MB |

Todos os downloads vêm dos repositórios oficiais (GitHub) e dos registros públicos (npm, PyPI), nos
mesmos commits copiados para este branch. Nenhum alvo pede chave ou cartão.

## Os seis membros

### 1. UI UX Pro Max: "Designer de app: dá ao Claude um olho profissional pra apps e sites"

- **O que é:** um banco de conhecimento de design pesquisável offline: 80 estilos, 194 paletas por
  tipo de produto, 74 pares de fontes, 141 regras de UX, 25 tipos de gráfico e guias para 23 stacks.
  O script `search.py` (Python puro, sem dependências) monta um sistema de design completo para o
  produto descrito.
- **Repositório:** [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)
  (MIT). 159 mil estrelas no GitHub (05/12/2026).
- **O que veio:** as skills `ui-ux-pro-max` (SKILL.md, referências, scripts e todos os CSV/JSON que a
  busca usa) e `design-system` (arquitetura de tokens, `generate-tokens.cjs`, `validate-tokens.cjs`,
  busca de slides). Ficaram de fora os testes e as skills `design`, `banner-design`, `brand`,
  `slides` e `ui-styling` (geração de logo e ícone por APIs pagas como Gemini, ou repetem o que o
  Taste já faz).
- **Como usar:**
  - "Use o ui-ux-pro-max para gerar um design system para um painel de bolão esportivo, tema escuro, e
    salve em `design-system/` (`--persist`)."
  - "Pesquise no ui-ux-pro-max regras de UX para tabelas de ranking no celular."
- **Grátis?** Sim, 100%.

### 2. Taste: "Diretor de arte: impede suas páginas de parecerem IA genérica"

- **O que é:** a skill `design-taste-frontend` (tasteskill 2.5.1). Constrói sites no nível de
  figma.com e x.ai: classifica o negócio, sorteia paleta, fontes e layout de herói (para as páginas
  não saírem iguais), usa fotos reais licenciadas, ícones reais e checa tudo num Chrome headless em
  1440, 1024, 768 e 390 px. Tem um linter de texto (`copy-lint.mjs`), um verificador visual
  (`consistency.mjs`) e um portão final (`gate.mjs`) que só libera quando não sobra falha.
- **Repositório:** [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) (MIT).
  126 mil estrelas no GitHub (05/12/2026).
- **O que veio:** a skill inteira (SKILL.md, 22 referências, 10 scripts, o kit `assets/` com
  `system.css`, `starter.html`, componentes, diagramas, efeitos, momentos, cenas e a biblioteca de
  paletas e fontes). Para o branch ficar leve, as 151 imagens raster (~27 MB) não entram no git:
  `instalar.sh taste` as restaura do mesmo commit. A página de demonstração de ícones (5,8 MB) ficou
  de fora; `scripts/icons.mjs fetch --all` a recria se precisar.
- **Como usar:**
  - "Com o Taste, crie a landing page de um bolão de Copa para os amigos da loja, em
    `rascunhos/landing/index.html`, e rode o portão final."
  - "Rode o checker do Taste numa cópia do `bolao-copa-2026.html` e me diga o que falha."
- **Grátis?** Sim. Precisa de Node 22+ e Chrome (o alvo `chrome` resolve). Fotos extras vêm do
  Wikimedia Commons e do Unsplash, sem chave.
- **Observação:** o SKILL.md tem um hook `Stop` que roda o portão final quando há uma construção do
  Taste aberta (pasta `.taste-skill/`). Sem construção aberta ele não faz nada. Se a nuvem não rodar
  hooks de skill, peça "rode o gate do Taste" no fim.

### 3. Impeccable: "Crítico de design: revisa seu design e aponta o visual de IA"

- **O que é:** um diretor de design com 24 comandos (`/impeccable critique`, `audit`, `polish`,
  `bolder`, `quieter`, `distill`, `typeset`, `colorize`, `layout`, `animate`, `adapt`, `clarify`,
  `harden`, `optimize`, `onboard`, `delight`, `overdrive`, `shape`, `init`, `document`, `extract`,
  `live`, `generate`, `craft`) e um detector determinístico com 62 regras que acha os vícios
  visuais de IA (fonte batida, brilho colorido em fundo escuro, texto miúdo, contraste baixo etc.).
- **Repositório:** [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (Apache-2.0, com
  NOTICE). 122 mil estrelas no GitHub (05/12/2026).
- **O que veio:** o build oficial para projeto Claude Code (`.claude/skills/impeccable`: SKILL.md, 50
  referências, lançador do motor, índice de fontes), os 5 agentes `impeccable-*` (revisor final,
  revisor de movimento, documentador, produtor de assets, aplicador de edições do modo live) e 4
  atalhos gerados com o próprio comando `impeccable pin`: `/critique`, `/audit`, `/polish` e
  `/bolder`. Os outros comandos funcionam como `/impeccable <comando>`.
- **Como usar:**
  - `/critique dashboard-bolao.html` (relatório de UX com nota e plano de correção).
  - `.claude/skills/impeccable/scripts/impeccable detect bolao-copa-2026.html` (no teste deste
    branch ele achou 24 vícios, por exemplo fonte Inter, brilho amarelo em fundo escuro, texto de 10px).
- **Grátis?** Sim no caminho principal: motor aberto, detector, críticas e auditorias. Partes pagas
  são opcionais e ficam desligadas: o plano Pro (um pacote extra de regras para quem faz login) e a
  geração de imagens por API da OpenAI (só com `OPENAI_API_KEY`). A conta é opcional; ignore o
  convite de login se não quiser.
- **Observação:** o detector automático por hook não roda na nuvem; use os comandos à mão.

### 4. Archify: "Faz mapas: transforma um plano ou ideia num diagrama ao vivo"

- **O que é:** gera diagramas validados como HTML interativo (tema claro e escuro, exportação
  SVG/PNG/WebM): arquitetura, fluxo, sequência, fluxo de dados, ciclo de vida, ERD, classes, árvore,
  linha do tempo e cascata. Também faz páginas explicativas de uma página, histórias animadas,
  explicação de PR (`archify-pr`) e diagnóstico de arquitetura de um repositório.
- **Repositório:** [tt-a1i/archify](https://github.com/tt-a1i/archify) (Apache-2.0, partes antigas
  MIT, com NOTICE). 104 mil estrelas no GitHub (05/12/2026).
- **O que veio:** as skills `archify` (CLI `bin/archify.mjs`, renderizadores, esquemas, exemplos,
  referências, explainer, story) e `archify-pr`. O módulo opcional `modules/code-analysis` (17 MB,
  quase tudo um TypeScript embutido) não entra no git: `instalar.sh archify` o baixa do mesmo commit.
  O diagrama normal não precisa dele.
- **Como usar:**
  - "Com o Archify, faça um diagrama de fluxo de como um palpite vira ponto no ranking do bolão."
  - "Explique este PR com o archify-pr."
- **Grátis?** Sim. Só usa Node e o Chrome. Ele consulta `archify.si` uma vez por dia para avisar de
  versão nova; desligue com `ARCHIFY_UPDATE_CHECK_DISABLED=1`.

### 5. Understand Anything: "Professor: te ensina qualquer código com um mapa clicável"

- **O que é:** analisa um repositório com vários subagentes e gera um grafo de conhecimento
  (`.ua/knowledge-graph.json`) com camadas, tour guiado e lições por arquivo. O dashboard (React +
  Vite) mostra o mapa clicável; os outros comandos respondem perguntas, explicam um arquivo, analisam
  um diff, extraem o domínio de negócio e escrevem um guia de onboarding.
- **Repositório:** [Egonex-AI/Understand-Anything](https://github.com/Egonex-AI/Understand-Anything)
  (MIT). 96 mil estrelas no GitHub (05/12/2026).
- **O que veio:** os SKILL.md de `understand`, `understand-chat`, `understand-dashboard`,
  `understand-diff`, `understand-domain`, `understand-explain` e `understand-onboard`, e 10 agentes
  (`project-scanner`, `file-analyzer`, `architecture-analyzer`, `tour-builder`, `graph-reviewer` etc.).
  Os scripts dependem do `node_modules` do plugin, por isso rodam do plugin instalado em
  `~/.understand-anything-plugin` (alvo `understand`); os caminhos nos SKILL.md já apontam para lá.
  Ficaram de fora `understand-knowledge` (wikis no padrão Karpathy) e `understand-figma`; os dois
  continuam disponíveis no plugin instalado.
- **Como usar:**
  - `/understand` e depois `/understand-dashboard` (abre o mapa em `http://127.0.0.1:<porta>/?token=...`).
  - "/understand-explain dashboard-bolao.html: o que esse arquivo faz?"
- **Grátis?** Sim. A análise usa o próprio Claude da sessão (consome tokens do seu plano, nenhuma API
  extra). O `understand-figma` precisaria de um token pessoal do Figma (grátis), mas é opcional e não
  veio para o branch.

### 6. Diagram Design: "Ilustrador: desenha 52 tipos de diagrama limpos e precisos"

- **O que é:** diagramas editoriais como HTML com SVG embutido, num sistema visual próprio: 54 tipos
  (arquitetura, fluxograma, sequência, estados, ER, linha do tempo, swimlane, Gantt, Wardley, jornada
  do usuário, Sankey, treemap, mapa de calor e muitos outros). Redesenha arquivos Mermaid, draw.io,
  Excalidraw e PlantUML e exporta SVG, PNG e PDF.
- **Repositório:** [cathrynlavery/diagram-design](https://github.com/cathrynlavery/diagram-design)
  (MIT). 79 mil estrelas no GitHub (05/12/2026).
- **O que veio:** a skill `diagram-design` inteira (referências por tipo, exemplos, modelos, scripts
  de checagem e exportação) e 7 comandos: `/export-diagram`, `/import-mermaid`, `/import-drawio`,
  `/import-excalidraw`, `/import-plantuml`, `/diagram-doctor` e `/diagram-profile` (os dois últimos
  renomeados de `doctor` e `profile` para não brigar com o `/doctor` do Claude Code).
- **Como usar:**
  - "Desenhe com o diagram-design a linha do tempo da Copa do bolão (fase de grupos J1, J2, J3)."
  - `/export-diagram rascunhos/fluxo.html --png-only`
- **Grátis?** Sim. A exportação PNG/PDF usa o Playwright do Python (alvo `diagrama`).

## O que foi replicado de graça, e por quê

Nenhum dos seis depende de API paga no trabalho principal, então não foi preciso escrever réplica.
O que é pago ou pede conta ficou de fora ou desligado, com a alternativa grátis indicada:

| Parte paga ou com conta | Membro | O que fizemos |
|---|---|---|
| Geração de logo, ícone e mockup por Gemini e outras APIs (skills `design`, `banner-design`) | UI UX Pro Max | Não copiadas. Para ícones reais use o `icons.mjs` do Taste (SVG livres); para identidade visual use o `--design-system`. |
| Plano Pro e conta do Impeccable | Impeccable | Motor aberto, sem login. Tudo o que está neste manual funciona sem conta. |
| Mockups por API da OpenAI | Impeccable | Desligado sem `OPENAI_API_KEY`; o caminho "code-led" (direto no código) é o padrão. |
| Token do Figma | Understand Anything | `understand-figma` não veio; o resto do plugin não usa Figma. |

Para o branch ficar leve (sem binários grandes no git), três coisas vêm pelo instalador e não pelo
git: as imagens do Taste, o módulo de análise de código do Archify e o plugin completo do Understand
Anything. O `.claude/.gitignore` impede que esses downloads sujem o repositório.

## Onde fica cada coisa

```
CLAUDE.md                      apresentação do time para o Claude
.claude/skills/                18 skills (6 membros + 4 atalhos do Impeccable)
.claude/agents/                15 agentes (5 do Impeccable, 10 do Understand Anything)
.claude/commands/              7 comandos do Diagram Design
.claude/squad/instalar.sh      instalador gratuito
.claude/squad/README.md        este manual
.claude/squad/CREDITOS.md      origem, commit, licença e mudanças de cada membro
.claude/squad/licencas/        cópias das licenças e avisos (NOTICE) dos projetos
```

Os membros criam pastas de trabalho no projeto quando são usados (`.taste-skill/`, `.impeccable/`,
`.archify/`, `.ua/`, `design-system/`, `PRODUCT.md`, `DESIGN.md`). Só faça commit delas se quiser.
