# Créditos e licenças do Time Escritório

Cada projeto abaixo foi lido na versão (commit) indicada. As licenças completas estão em
`.claude/squad/licencas/` e, para as skills copiadas, também dentro da pasta de cada skill.

| Projeto | Commit | Licença | O que foi copiado | O que foi alterado |
|---|---|---|---|---|
| [affaan-m/ECC](https://github.com/affaan-m/ECC) | `4adeee6732a12d1540f49a4d50a38ce8c97f9a53` | MIT (`licencas/LICENSE.ECC`) | skills `security-review` (com `cloud-infrastructure-security.md`), `security-scan`, `verification-loop`, `strategic-compact`; agents `code-reviewer`, `security-reviewer`; comando `learn` | `security-review` renomeada para `ecc-security-review` (colisão com o comando nativo) e o `security-reviewer` aponta para o novo nome; descrição do `code-reviewer` suavizada (não exige revisão em toda mudança); `learn` grava em `.claude/skills/` do projeto e valida com `criar-skill`; notas em português sobre a nuvem (sem hooks) em `security-scan`, `strategic-compact`, `verification-loop` e `learn`. Regras de `rules/common` resumidas no `CLAUDE.md` |
| [multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) | `2c606141936f1eeef17fa3043a72095b4765b9c2` | sem arquivo de licença (o README diz MIT) | nada | ideia reescrita do zero, em português, na seção "Regras de ouro" do `CLAUDE.md` e na skill `regras-de-ouro`; citado só como inspiração |
| [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman) | `c1b12c1771c2314a7f2ea0ec7d503f50e323f6c4` | Apache-2.0 + `NOTICE` (`licencas/LICENSE.caveman`, `licencas/NOTICE.caveman`); marca em `licencas/TRADEMARKS.caveman.md` | skills `caveman`, `ultracave`, `caveman-commit`, `caveman-review` (com `LICENSE` e `NOTICE` em cada pasta) | `caveman`: gatilhos em português na descrição e nota final (português, desligar, `ultra`/`wenyan`, sem hook). `caveman-commit` e `caveman-review`: `disable-model-invocation: true` e nota final. `ultracave`: sem alteração. Não copiados: proxy, Engine, `caveman-compress`, `megacave` e as demais variantes |
| [thedotmack/claude-mem](https://github.com/thedotmack/claude-mem) | `b1887292f0eb8026d74f7c23f32c1ca879291e70` | Apache-2.0 + `NOTICE` (`licencas/LICENSE.claude-mem`, `licencas/NOTICE.claude-mem`) | nada de código ou texto | réplica própria: skill `memoria-do-projeto`, script `memoria.py` e pasta `.claude/memoria/`. Ideias aproveitadas: índice compacto antes do detalhe, tipos de observação, etiqueta `<private>` e passagem de bastão |
| [ayghri/i-have-adhd](https://github.com/ayghri/i-have-adhd) | `f53642f735fc59f0b869111816cdb9b2ee958820` | MIT (`licencas/LICENSE.i-have-adhd` e na pasta da skill) | skill `i-have-adhd` | sem alteração; os arquivos para outros agentes (`agents/gemini.toml`, `agents/openai.yaml`) ficaram de fora. Princípio "responda primeiro" resumido no `CLAUDE.md` |
| [agentskills/agentskills](https://github.com/agentskills/agentskills) | `83021e2be457a9b6679148719c1f6074f0ad975e` | código Apache-2.0 (`licencas/LICENSE.agentskills`); docs CC-BY-4.0 (`licencas/LICENSE.agentskills-docs-CC-BY-4.0` e `criar-skill/references/LICENSE-CC-BY-4.0`) | `docs/specification.mdx` e `docs/skill-creation/{quickstart,best-practices,optimizing-descriptions,using-scripts,evaluating-skills}.mdx` em `criar-skill/references/` | docs copiados sem alteração. O validador `skills-ref` não foi copiado: é instalado do PyPI pelo `instalar.sh`. `criar-skill/SKILL.md`, `assets/SKILL-modelo.md` e `scripts/validar.py` foram escritos para este repositório |

## Ferramentas instaladas pelo `instalar.sh`

| Pacote | Registro | Licença | Comando |
|---|---|---|---|
| `skills-ref` 0.1.1 | PyPI | Apache-2.0 | `agentskills` |
| `ecc-agentshield` 1.6.0 | npm | MIT | `agentshield` |

## Escrito para este repositório

`CLAUDE.md`, `.claude/squad/*`, `.claude/memoria/*`, as skills `regras-de-ouro`, `memoria-do-projeto`
e `criar-skill` (exceto `references/`), e as notas "Nota deste repositório" dentro dos arquivos copiados.
