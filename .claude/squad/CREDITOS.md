# Créditos e licenças do Time de Design

Todo o conteúdo de `.claude/skills`, `.claude/agents` e `.claude/commands` deste branch vem dos
projetos abaixo, copiado nos commits indicados. Cada projeto mantém a sua licença. As cópias das
licenças e avisos estão em `.claude/squad/licencas/` e, nas skills de pasta única, também dentro da
própria pasta (`LICENSE`, `NOTICE.md`). Os textos copiados ficaram no original em inglês; só os
trechos marcados como "Nota do squad" e os arquivos de `.claude/squad/` e `CLAUDE.md` são nossos.

| Membro | Repositório | Commit | Licença | O que foi copiado | O que mudou |
|---|---|---|---|---|---|
| UI UX Pro Max | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | `d13dcbe5d2ebc8c31b9bc140614fe3ca55e2634f` | MIT (`licencas/LICENSE.ui-ux-pro-max-skill`) | `.claude/skills/ui-ux-pro-max` e `.claude/skills/design-system` (SKILL.md, referências, scripts, dados CSV/JSON, modelo de tokens) | Sem a pasta `scripts/tests`. Não copiadas: `design`, `banner-design`, `brand`, `slides`, `ui-styling`. Nenhum texto alterado. |
| Taste | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | `952435f63acece7d2fcb4b4d3c1786c1c43603e0` | MIT (`licencas/LICENSE.taste-skill`) | `skills/taste-skill` inteira, como `.claude/skills/design-taste-frontend` (pasta com o nome do frontmatter) | As 151 imagens raster (`*.jpg`, `*.png`, `*.webp`) ficam fora do git e são restauradas do mesmo commit por `instalar.sh taste`; sem `assets/icons/demo/` e `assets/icons/demo.html` (demonstração, recriável com `icons.mjs fetch --all`). Nenhum texto alterado. |
| Impeccable | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | `fd00b34ef636a3b69b82e500b18370664dc9274e` | Apache-2.0 com NOTICE (`licencas/LICENSE.impeccable`, `licencas/NOTICE.impeccable.md`) | `.claude/skills/impeccable` (build oficial para projeto Claude Code, versão 4.13.1, motor 0.1.35) e os 5 agentes `.claude/agents/impeccable-*.md` | `LICENSE` e `NOTICE.md` adicionados dentro da skill. Os atalhos `critique`, `audit`, `polish` e `bolder` em `.claude/skills/` foram gerados pelo comando oficial `impeccable pin pin <comando>`. O `.claude/settings.json` com hooks não foi copiado (hooks não rodam na nuvem). O motor binário não está no git: o lançador o baixa do GitHub Releases e confere o SHA-256. |
| Archify | [tt-a1i/archify](https://github.com/tt-a1i/archify) | `a6bc02e150bc12c9394433d16fb063d03a046769` | Apache-2.0, com partes históricas MIT e NOTICE (`licencas/LICENSE.archify`, `licencas/LICENSE-MIT.archify`, `licencas/NOTICE.archify`; as mesmas licenças já vêm dentro de `.claude/skills/archify` e `archify-pr`) | `archify/` como `.claude/skills/archify` e `archify-pr/` como `.claude/skills/archify-pr` | Sem `modules/` (o módulo opcional `code-analysis`, 17 MB), que `instalar.sh archify` baixa do mesmo commit, sem a pasta de testes. Nenhum texto alterado. |
| Understand Anything | [Egonex-AI/Understand-Anything](https://github.com/Egonex-AI/Understand-Anything) | `b232f356446295e4eaa05b9b285e08ce5cd5e8a0` | MIT (`licencas/LICENSE.understand-anything`, e `LICENSE` em cada skill) | SKILL.md de `understand`, `understand-chat`, `understand-dashboard`, `understand-diff`, `understand-domain`, `understand-explain`, `understand-onboard`; 10 agentes de `understand-anything-plugin/agents/` (`architecture-analyzer`, `assemble-reviewer`, `code-lesson-writer`, `container-namer`, `domain-analyzer`, `file-analyzer`, `graph-reviewer`, `knowledge-graph-guide`, `project-scanner`, `tour-builder`) | Nos SKILL.md, o marcador `<SKILL_DIR>` e os caminhos `./languages/`, `./frameworks/`, `./locales/` agora apontam para `$HOME/.understand-anything-plugin/skills/<nome>`, e foi incluída uma "Nota do squad" no topo, porque os scripts precisam do `node_modules` do plugin instalado por `instalar.sh understand`. Não copiados: `understand-knowledge`, `understand-figma`, os agentes `article-analyzer` e `design-analyzer`, os hooks. |
| Diagram Design | [cathrynlavery/diagram-design](https://github.com/cathrynlavery/diagram-design) | `8a6398c954b61fd98e0a7cfbd4f384ec10e1b7d6` | MIT (`licencas/LICENSE.diagram-design`; terceiros em `licencas/THIRD_PARTY_LICENSES.diagram-design.md`) | `skills/diagram-design` inteira como `.claude/skills/diagram-design`; comandos `export-diagram`, `import-mermaid`, `import-drawio`, `import-excalidraw`, `import-plantuml`, `doctor`, `profile` | `doctor.md` e `profile.md` renomeados para `diagram-doctor.md` e `diagram-profile.md` (o Claude Code já tem `/doctor`). Nos comandos, os caminhos `skills/diagram-design/...` viraram `.claude/skills/diagram-design/...`. |

## Arquivos escritos para este branch

`CLAUDE.md`, `.claude/.gitignore`, `.claude/squad/instalar.sh`, `.claude/squad/README.md` e este
`CREDITOS.md` foram escritos para o squad e pertencem ao repositório do bolão.

## Marcas

Os nomes UI UX Pro Max, Taste Skill, Impeccable, Archify, Understand Anything e Diagram Design
pertencem aos seus autores. O uso aqui só identifica a origem do conteúdo e não indica apoio oficial.
