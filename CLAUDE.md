# Time de Construção (squad/construcao)

Este branch é o Time de Construção: "planeja, depois entrega". O Claude ganha um plano antes de escrever uma linha.

## Escalação

| Membro | Papel no carrossel | Skills / comandos |
|---|---|---|
| Matt Pocock Skills | Dev sênior: as skills de um engenheiro de verdade, prontas pra copiar | `grilling`, `domain-modeling`, `codebase-design`; só por comando: `/grill-me`, `/grill-with-docs`, `/improve-codebase-architecture` |
| Superpowers | Planejador: faz o Claude planejar e testar antes de programar | `brainstorming`, `writing-plans`, `executing-plans`, `subagent-driven-development`, `test-driven-development`, `systematic-debugging`, `verification-before-completion`, `requesting-code-review`, `finishing-a-development-branch` (guia: `using-superpowers`) |
| Ponytail | Minimalista: resolve com o mínimo de código possível | `ponytail`, `ponytail-review`, `ponytail-audit` |
| GStack | Gerente: roda o Claude como uma startup pequena | `office-hours`, `plan-ceo-review`, `plan-eng-review`, `gstack-review`, `qa`, `gstack-ship` |
| BMAD Method | Coach do time: divide uma construção grande em passos pequenos | `bmad`, `bmad-agent-analyst`, `bmad-agent-pm`, `bmad-agent-architect`, `bmad-agent-po`, `bmad-build`, `bmad-facilitate` |
| GSD | Líder de projeto: transforma uma ideia solta num plano claro | `/gsd:new-project`, `/gsd:discuss-phase`, `/gsd:plan-phase`, `/gsd:execute-phase`, `/gsd:verify-work`, `/gsd:progress`, `/gsd:quick` (14 agentes `gsd-*`) |

## Instalação

Tudo grátis, de registros oficiais. Rode uma vez por sessão nova (é seguro repetir):

```bash
bash .claude/squad/instalar.sh --tudo      # navegador + gsd + bmad
bash .claude/squad/instalar.sh status      # mostra o que falta
```

Alvos soltos: `navegador` (Playwright + Chromium para `qa`), `gsd` (CLI `gsd-sdk`), `bmad` (uv + pyyaml/jinja2). O BMAD cria `_bmad/` na primeira vez que você pede "bmad setup".

## Quem chamar

- **Ajuste pequeno, bug pontual:** Ponytail (`ponytail`; depois `ponytail-review`).
- **Feature nova:** Superpowers. `brainstorming`, depois `writing-plans`, depois `executing-plans` ou `subagent-driven-development`, com `test-driven-development`. Bug difícil: `systematic-debugging`.
- **Projeto grande:** GSD (`/gsd:new-project`, depois `/gsd:plan-phase N` e `/gsd:execute-phase N`) ou BMAD (`bmad` orienta; analista, PM, arquiteto e PO quebram em épicos e histórias; `bmad-build` implementa uma história).
- **Revisar e entregar:** GStack. `office-hours` e `plan-ceo-review`/`plan-eng-review` antes de codar; `gstack-review`, `qa` e `gstack-ship` no fim.
- **Hábitos de engenharia:** Matt Pocock (`grilling` para estressar um plano, `domain-modeling` para glossário e ADRs, `codebase-design` para módulos profundos).

## Bootstrap do Superpowers

No upstream um hook de início de sessão injeta o `using-superpowers`; aqui não há hooks. Então: antes de agir numa tarefa de construção, leia `.claude/skills/using-superpowers/SKILL.md` e confira se alguma skill do time se aplica. Se aplicar, use-a.

## Regras do projeto

- Os arquivos HTML do bolão (`index.html`, `dashboard-bolao.html`, `bolao-copa-2026.html`) são do projeto principal. Não mexa neles, a menos que o pedido seja sobre eles.
- Detalhes de cada membro: `.claude/squad/README.md`. Origem e licenças: `.claude/squad/CREDITOS.md` e `.claude/squad/licencas/`.
