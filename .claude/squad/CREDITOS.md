# Créditos

Todo o conteúdo de terceiros deste squad vem de projetos com licença MIT. Os textos das licenças, o
NOTICE do gstack e o aviso de marca do BMAD estão em [licencas/](licencas/). O código e os textos
continuam sendo dos seus autores; as mudanças feitas aqui estão listadas abaixo.

| Upstream | Commit | Licença | O que foi copiado | O que mudou |
|---|---|---|---|---|
| [mattpocock/skills](https://github.com/mattpocock/skills) | `f72828b1963140a33111a18bb3c4c64ebac305bc` | MIT, © 2026 Matt Pocock (`LICENSE.mattpocock-skills`) | `skills/productivity/{grilling,grill-me}`, `skills/engineering/{grill-with-docs,domain-modeling,codebase-design,improve-codebase-architecture}` | Removidas as subpastas `agents/` (metadados de outras ferramentas). Texto sem mudança. |
| [obra/superpowers](https://github.com/obra/superpowers) | `22f0b463e7a5e579904dd6211a520321035526f7` | MIT, © 2025 Jesse Vincent (`LICENSE.superpowers`) | `skills/{using-superpowers,brainstorming,writing-plans,executing-plans,subagent-driven-development,test-driven-development,systematic-debugging,verification-before-completion,requesting-code-review,finishing-a-development-branch}` com arquivos de apoio | `superpowers:<skill>` virou `<skill>`; referências à skill `using-git-worktrees` (não copiada) viraram "branch de feature ou `git worktree add`"; `using-superpowers` só com a referência do Claude Code e com `disable-model-invocation: true` (o bootstrap do hook `SessionStart` foi para o `CLAUDE.md`). |
| [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | `ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10` | MIT, © 2026 DietrichGebert (`LICENSE.ponytail`) | `skills/{ponytail,ponytail-review,ponytail-audit}` | Nada. |
| [garrytan/gstack](https://github.com/garrytan/gstack) | `417dd983ca2a3e0000221e153bd0f95b6ad47f25` | MIT, © 2026 Garry Tan (`LICENSE.gstack`, `NOTICE.gstack.md`) | Trechos de método de `office-hours`, `plan-ceo-review`, `plan-eng-review`, `review` (checklist, blocker gate, especialistas, prompt adversarial), `qa` (taxonomia, valores extremos, modelos de relatório) e `ship`, em `referencias/` de cada skill | `SKILL.md` novos, em português, sem o runtime do gstack (bins, preâmbulo `!`, telemetria). `review` virou `gstack-review` e `ship` virou `gstack-ship` (colisão com nomes nativos); `qa` junta `/qa` e `/qa-only`. Réplicas grátis: `qa/scripts/navegar.mjs` (Playwright) no lugar do `browse`; subagente Claude no lugar do Codex; `WebSearch` na busca. Linhas trocadas nos trechos estão marcadas com `[squad]`. |
| [bmad-code-org/BMAD-METHOD](https://github.com/bmad-code-org/BMAD-METHOD) | `c978bf8542c3f13f734dc70356266d40514c3a94` | MIT, © 2025 BMad Code, LLC (`LICENSE.bmad-method`); marcas fora da MIT (`TRADEMARK.bmad-method.md`) | `skills/core-tools/{bmad,bmad-facilitate,bmod-core-tools}`, `skills/method/{bmad-agent-analyst,bmad-agent-pm,bmad-agent-architect,bmad-agent-po,bmad-build,bmod-method}` | `disable-model-invocation: true` em `bmod-core-tools` e `bmod-method` (metadados). Texto sem mudança. |
| [gsd-build/get-shit-done](https://github.com/gsd-build/get-shit-done) (arquivado; segue em `open-gsd/gsd-core`) | `bdcaab2c752d9a33a1a1ca9acf3a3c81fb991815` | MIT, © 2025 Lex Christopherson (`LICENSE.get-shit-done`) | `commands/gsd/{new-project,discuss-phase,plan-phase,execute-phase,verify-work,progress,quick}.md`, 14 `agents/gsd-*.md`, a pasta `get-shit-done/` inteira e `sdk/shared/*.json` (em `get-shit-done/bin/shared/`, como faz o instalador oficial) | Caminhos `~/.claude/get-shit-done/` e `~/.claude/agents/gsd-` trocados por `.claude/...` nos `.md`. No `workflows/new-project.md`: `GSD_AGENTS_DIR` aponta para `.claude/agents` e o aviso usa `required_agents_installed` (marcado `[squad]`). Novo: `get-shit-done/bin/gsd-sdk`, shim offline do squad. |

## Arquivos do squad (autoria própria)

`CLAUDE.md`, `.claude/squad/{README.md,CREDITOS.md,instalar.sh}`, `.claude/get-shit-done/bin/gsd-sdk`,
`.claude/skills/qa/scripts/navegar.mjs` e os `SKILL.md` das seis skills do GStack. Os trechos
copiados dentro de `referencias/` continuam sob a licença do gstack.

## Pacotes instalados pelo `instalar.sh` (não versionados)

| Pacote | Registro | Licença |
|---|---|---|
| `playwright` (+ Chromium do Playwright) | npm | Apache-2.0 |
| `get-shit-done-cc@1.43.0-rc2` (CLI `gsd-sdk`) | npm | MIT |
| `uv`, `pyyaml`, `jinja2` | PyPI | MIT/Apache-2.0, MIT, BSD-3-Clause |
