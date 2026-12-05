# Time de Construção: planeja, depois entrega

Seis projetos abertos de "skills" para o Claude Code, copiados para dentro de `.claude/` e ajustados para
rodar numa sessão na nuvem: sem hooks, sem plugins, sem chave paga. Este arquivo explica cada membro.
Origem exata (commit, licença, o que mudou) em [CREDITOS.md](CREDITOS.md).

Como instalar o que precisa de instalação (tudo grátis, registros oficiais):

```bash
bash .claude/squad/instalar.sh --tudo     # ou: navegador | gsd | bmad | status
```

Orçamento: 35 entradas visíveis (28 skills + 7 comandos `/gsd:*`). Seis skills ficam fora da lista do
modelo (`disable-model-invocation: true`) para não poluir o contexto, mas continuam disponíveis
pelo nome: `/grill-me`, `/grill-with-docs`, `/improve-codebase-architecture`, `using-superpowers`
(lida via `CLAUDE.md`) e os metadados `bmod-core-tools` e `bmod-method` (exigidos pelo BMAD, nunca
chamados direto).

---

## 1. Matt Pocock Skills: dev sênior

**O que é:** as skills que o Matt Pocock usa no dia a dia: interrogar um plano até ele ficar sólido,
manter glossário e ADRs do domínio, e desenhar módulos "profundos" (interface pequena, muito
comportamento).

**Upstream:** [mattpocock/skills](https://github.com/mattpocock/skills) ![estrelas](https://img.shields.io/github/stars/mattpocock/skills)

**Copiado:** `grilling`, `grill-me`, `grill-with-docs`, `domain-modeling` (com `ADR-FORMAT.md` e
`GLOSSARY-FORMAT.md`), `codebase-design` (com `DEEPENING.md` e `DESIGN-IT-TWICE.md`),
`improve-codebase-architecture` (com `HTML-REPORT.md`). Ficaram de fora `in-progress/` e
`deprecated/`; as que repetem outros membros (`tdd`, `diagnosing-bugs`, `code-review`, `implement`,
`to-spec`, `to-tickets`: Superpowers, GStack e BMAD já cobrem); e as de nicho (`misc/`, setup pessoal).

**Peça assim:**
- "Me grelha sobre esse plano de migração antes de eu começar."
- "/improve-codebase-architecture neste repositório."

**Custo:** grátis, só instruções. Nada replicado.

## 2. Superpowers: planejador

**O que é:** o fluxo "pensa, planeja, testa, entrega" do Jesse Vincent: brainstorming que vira um
design aprovado, plano de implementação em tarefas pequenas com passos verificáveis, execução com subagentes e
revisão entre tarefas, TDD obrigatório e verificação antes de dizer "pronto".

**Upstream:** [obra/superpowers](https://github.com/obra/superpowers) ![estrelas](https://img.shields.io/github/stars/obra/superpowers)

**Copiado:** `using-superpowers`, `brainstorming`, `writing-plans`, `executing-plans`,
`subagent-driven-development`, `test-driven-development`, `systematic-debugging`,
`verification-before-completion`, `requesting-code-review`, `finishing-a-development-branch`, com os
arquivos de apoio (prompts de subagentes, scripts, referências).

**Ajustes:** referências `superpowers:<skill>` viraram só `<skill>`; a skill `using-git-worktrees`
(não copiada) virou "use um branch de feature ou `git worktree add`"; a lista de plataformas do
`using-superpowers` ficou só com o Claude Code.

**Peça assim:**
- "Quero adicionar ranking por rodada. Vamos fazer um brainstorming primeiro."
- "Escreve o plano de implementação desse design e executa com subagentes."

**Custo:** grátis. **Réplica:** no upstream um hook de início de sessão injeta o `using-superpowers`.
Sessões na nuvem não rodam hooks, então o `CLAUDE.md` da raiz traz um bootstrap curto que manda ler a
skill antes de tarefas de construção.

## 3. Ponytail: minimalista

**O que é:** "modo dev sênior preguiçoso": a menor mudança que resolve de verdade, e uma resposta que
um humano ocupado entende numa leitura. Tem níveis `lite`, `full` (padrão) e `ultra`.

**Upstream:** [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) ![estrelas](https://img.shields.io/github/stars/DietrichGebert/ponytail)

**Copiado:** `ponytail`, `ponytail-review`, `ponytail-audit` (pasta `skills/`; a variante
`.openclaw` ficou de fora). Sem mudanças.

**Peça assim:**
- "ponytail: corrige o cálculo de pontos do empate, sem refatorar nada."
- "/ponytail-audit: o que dá pra apagar neste repo?"

**Custo:** grátis. Nada replicado.

## 4. GStack: gerente

**O que é:** o "time de startup" do Garry Tan (Y Combinator): sessão de ideias estilo YC, revisão do
plano como CEO e como líder de engenharia, code review antes do merge, QA no navegador e um `ship`
que testa, revisa e abre o PR.

**Upstream:** [garrytan/gstack](https://github.com/garrytan/gstack) ![estrelas](https://img.shields.io/github/stars/garrytan/gstack)

**Copiado (adaptado):** `office-hours`, `plan-ceo-review`, `plan-eng-review`, `gstack-review`
(o `/review` original; renomeado para não colidir com o `/review` nativo), `qa` (junta `/qa` e
`/qa-only`) e `gstack-ship` (o `/ship`). O `SKILL.md` de cada uma foi reescrito em português,
porque o original depende do runtime do gstack (binários em `~/.claude/skills/gstack/bin`, preâmbulo
com `!`, telemetria, Codex). O texto de método foi copiado em inglês para `referencias/` (checklists,
especialistas de revisão, seções de revisão, modelos de design doc, taxonomia de bugs). Cada trecho
diz de onde veio.

**Peça assim:**
- "office-hours: tenho uma ideia de app de bolão para empresas, me ajuda a pensar."
- "Faz QA do dashboard-bolao.html em modo relatório."
- "gstack-ship: revisa, testa e abre o PR deste branch."

**Custo:** grátis. **Réplicas:**
- Navegador: o `browse` do gstack (binário compilado com Bun) virou `qa/scripts/navegar.mjs`,
  que usa Playwright + Chromium: `node .claude/skills/qa/scripts/navegar.mjs index.html --shot a.png`.
  Devolve JSON com status, título, erros de console e de página, requisições falhas, checagens de
  acessibilidade e o resultado de passos (`--passos passos.json` com click, fill, press, wait, goto,
  shot, eval). Instale com `instalar.sh navegador`.
- Segunda opinião e revisão adversarial: o gstack usa o Codex (OpenAI, pago). Aqui é um subagente
  Claude com o mesmo prompt.
- Busca de mercado do `office-hours`: `WebSearch` do Claude, com o mesmo cuidado de privacidade
  (pergunta antes e nunca manda nome de cliente, preço ou detalhe confidencial).
- Ficaram de fora: `browse`, `design-*`, `codex`, `retro`, `investigate`, telemetria, "brain" e
  demais skills que exigem os binários do gstack ou chave paga. `investigate` fica coberta por
  `systematic-debugging` (Superpowers); `retro` ficou fora para caber no orçamento.

## 5. BMAD Method: coach do time

**O que é:** o BMad Method v7, um time de agentes ágeis com persona (Mary, analista; John, PM;
Winston, arquiteto; Sofia, PO) que leva uma ideia a brief, PRD, arquitetura, épicos e histórias, e
um `bmad-build` que implementa uma história de ponta a ponta (planeja, codifica, revisa, verifica).

**Upstream:** [bmad-code-org/BMAD-METHOD](https://github.com/bmad-code-org/BMAD-METHOD) ![estrelas](https://img.shields.io/github/stars/bmad-code-org/BMAD-METHOD)

**Copiado:** `bmad` (orientador e instalador), `bmad-facilitate` (motor dos modelos), `bmad-agent-analyst`,
`bmad-agent-pm`, `bmad-agent-architect`, `bmad-agent-po`, `bmad-build`, e os metadados
`bmod-core-tools` e `bmod-method`. Sem mudança de texto; só ocultamos os dois metadados da lista do
modelo. Ficaram de fora `evals/`, o agente de UX, `bmad-agent-dev` (coberto por `bmad-build`),
`bmad-build-auto`, `party-mode` e as ferramentas de nicho, para caber no orçamento.

**Peça assim:**
- "bmad setup" (uma vez: cria `_bmad/` com a configuração e `_bmad-output/` para os artefatos).
- "John, escreve o PRD do bolão para empresas." Depois: "Winston, arquitetura." "Sofia, quebra em épicos e histórias."

**Custo:** grátis. Os scripts do BMAD rodam com `uv` e baixam `pyyaml`/`jinja2` do PyPI
(`instalar.sh bmad` deixa isso em cache). Nada replicado.

**Marca:** "BMad", "BMad Method" e variações são marcas da BMad Code, LLC e não entram na licença MIT.
Aviso completo em `licencas/TRADEMARK.bmad-method.md`.

## 6. GSD (Get Shit Done): líder de projeto

**O que é:** um sistema de "engenharia de contexto" que transforma uma ideia num projeto com
`PROJECT.md`, requisitos, roadmap em fases, planos verificados por um checador, execução em ondas
paralelas com commits atômicos e verificação contra os objetivos da fase. Tudo fica em `.planning/`.

**Upstream:** [gsd-build/get-shit-done](https://github.com/gsd-build/get-shit-done) ![estrelas](https://img.shields.io/github/stars/gsd-build/get-shit-done)
(repositório arquivado; o projeto seguiu em `open-gsd/gsd-core`).

**Copiado:** 7 comandos em `.claude/commands/gsd/` (`new-project`, `discuss-phase`, `plan-phase`,
`execute-phase`, `verify-work`, `progress`, `quick`), 14 agentes `gsd-*` em `.claude/agents/`
(planner, executor, verifier, plan-checker, pesquisadores, roadmapper, debugger, etc.) e a pasta
`get-shit-done/` inteira (workflows, referências, modelos, `bin/gsd-tools.cjs`) em
`.claude/get-shit-done/`. Os caminhos `~/.claude/...` foram trocados por `.claude/...` (mais de 200 trocas).
Agentes não copiados (UI, docs, segurança, auditores) caem no subagente genérico.

**Peça assim:**
- "/gsd:new-project" e descreva a ideia; depois "/gsd:plan-phase 1" e "/gsd:execute-phase 1".
- "/gsd:quick troca a cor do botão de palpite e commita."

**Custo:** grátis. Os workflows chamam o CLI `gsd-sdk`, que vem do pacote npm `get-shit-done-cc`
(`instalar.sh gsd` instala a versão 1.43.0-rc2; o pacote está marcado como "deprecated" no npm porque
o projeto mudou de casa, mas funciona). **Réplica:** sem npm, o instalador liga o shim offline
`.claude/get-shit-done/bin/gsd-sdk`, que traduz `gsd-sdk query a.b` para o `gsd-tools.cjs` copiado.
Como os agentes ficam no projeto e não em `~/.claude/agents`, o `new-project` passa
`GSD_AGENTS_DIR` para o SDK (ajuste marcado com `[squad]`).

---

## Onde ficam as coisas

| Caminho | Conteúdo |
|---|---|
| `.claude/skills/` | 34 skills (Matt Pocock, Superpowers, Ponytail, GStack, BMAD) |
| `.claude/commands/gsd/` | 7 comandos do GSD |
| `.claude/agents/` | 14 agentes do GSD |
| `.claude/get-shit-done/` | workflows, modelos e CLI do GSD |
| `.claude/squad/instalar.sh` | instalador (alvos `navegador`, `gsd`, `bmad`, `status`, `--tudo`) |
| `.claude/squad/licencas/` | LICENSE, NOTICE e TRADEMARK de cada upstream |

Arquivos que as skills criam quando usadas (não versionados aqui): `docs/designs/`, `docs/memos/`,
`docs/superpowers/`, `.planning/`, `_bmad/`, `_bmad-output/`, `.qa/`.
