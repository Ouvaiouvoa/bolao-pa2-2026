---
name: gstack-review
description: "GStack: revisão pré-merge de um diff (mudanças locais, branch ou PR) caçando bugs que passam no CI e quebram em produção. Checklist em duas passadas, especialistas em paralelo por subagentes, passada adversarial, corrige o óbvio e pergunta o resto. Use para: 'revisa minhas mudanças', 'olha meu diff', 'revisa esse PR', 'revisão pré-merge'."
allowed-tools:
  - Bash
  - Read
  - Edit
  - Write
  - Grep
  - Glob
  - Agent
  - AskUserQuestion
---

# Revisão pré-merge (GStack, versão do squad)

Adaptado de `garrytan/gstack` (MIT), skill `/review`. O nome mudou para `gstack-review` porque o
Claude Code já tem um `/review` próprio. O original depende de binários do gstack (contratos, precisão,
log de revisão) e usa o Codex (pago) como segundo modelo. Aqui: o checklist e os especialistas foram
copiados para `referencias/`, os especialistas e a passada adversarial rodam como subagentes Claude
(grátis), e as checagens que eram binários viram leitura e grep feitos por você.

Nas referências, ignore comandos `~/.claude/skills/gstack/bin/gstack-*` e menções a `/ship`, Greptile,
Codex e `gstack-shortcut(dec-*)`: faça a checagem equivalente lendo o código, ou registre "não disponível".

## Passo 0: base

Base = `gh pr view --json baseRefName -q .baseRefName` (se houver PR), senão `origin/HEAD`, senão
`main`/`master`. Sem `.git/`: revise os arquivos que o usuário apontou.

## Passo 1: branch e diff

1. Na base e sem diff: diga "Nada para revisar: você está no branch base ou não há mudanças." e pare.
2. `git fetch origin <base> --quiet` (se offline, siga e avise "base possivelmente desatualizada").
3. `DIFF_BASE=$(git merge-base origin/<base> HEAD)` e `git diff "$DIFF_BASE" --stat`. Inclua mudanças não
   commitadas e arquivos novos não ignorados (`git ls-files --others --exclude-standard`).
4. Conte `DIFF_LINES` (soma de adições e remoções em `git diff "$DIFF_BASE" --numstat`).

## Passo 1.5: deriva de escopo

Ache a intenção: plano em `docs/superpowers/plans/`, `.planning/`, design doc em `docs/designs/`, a
issue ou a descrição do PR. Compare com o diff: o que foi pedido e não está, e o que está e não foi
pedido. Reporte como `Scope: on target | drift (...) | missing (...)`.

## Passo 2: checklist

Leia `referencias/checklist.md` inteiro. Escreva primeiro `PR type: <tipo>` e rode as categorias como
o checklist manda (Passada 1 CRÍTICA, Passada 2 INFORMATIVA).

## Passo 3: leia o diff de verdade

Leia o diff, os chamadores de cada função alterada, as funções que ela chama, os testes e as guardas.
Uma mudança pode quebrar código que ela não toca: quando assinatura, retorno ou comportamento muda,
faça grep de todos os chamadores.

## Passo 4: passada crítica (regras de classificação do original)

- **Defeito comportamental verificado = `CRITICAL` (`blocking: yes`)**: qualquer bug que faria um teste
  falhar, quebraria produção ou perderia dados ou segredos, com `caminho:linha` real, gatilho alcançável e
  mecanismo. Nunca rebaixe um bug verificado para informativo.
- Bypass silencioso de guarda, validação ou política = `CRITICAL`. Contrato de CLI/API quebrado = `CRITICAL`.
- `INFORMATIONAL` (`blocking: no`) só para não-defeitos: estilo, nomes, refatoração, docs, testes "seria bom".
- Uma causa raiz = um achado. `NO FINDINGS` é uma resposta válida.
- Portão de evidência para bloquear (todos os 4): `caminho:linha` exato, citação literal do disco,
  gatilho alcançável com rastro, chamadores/validadores/tipos conferidos. Detalhes em
  `referencias/blocker-gate.md`.

## Passo 4.5: especialistas em paralelo

Escolha os especialistas pela tabela de `referencias/specialist-dispatch.md` (pelo tamanho do diff e
pelos caminhos tocados). Imprima `Disparando N especialistas: ...`. Para cada um, dispare um subagente
(`Agent`, contexto novo, em primeiro plano) com: a base, o comando do diff e o conteúdo do arquivo
`referencias/specialists/<nome>.md`. Com `DIFF_LINES > 200`, inclua sempre o `red-team`. Diff só de
docs com até 200 linhas: nenhum especialista. Junte os achados, deduplique e confira cada `caminho:linha`.

## Passo 4.8: passada adversarial (sempre)

Dispare mais um subagente com contexto novo usando o prompt de `referencias/adversarial-prompt.md`
(troque `<base>` pela base real). Apresente sob `ADVERSARIAL REVIEW (Claude subagent):`. No original
havia também a revisão do Codex (OpenAI, paga): aqui ela é omitida e o relatório diz
`Segundo modelo: não usado (substituído por subagente Claude)`.

## Calibração e formato

Antes de reportar, verifique de novo cada `caminho:linha`, descarte premissas falsas e junte duplicados.
Nota de confiança: 9-10 provado, 7-8 verificado, 5-6 médio (`blocking: no`), 1-4 descarte.

```
Pre-Landing Review: N issues (X critical, Y informational)
[CRITICAL|INFORMATIONAL] (confidence: N/10, blocking: yes|no) caminho:linha (also: outro:linha) - gatilho + bug. Fix: ...
```

## Passo 5: corrigir primeiro (Fix-First)

Use a heurística do fim de `referencias/checklist.md`: o que é mecânico você corrige direto e lista em
**AUTO-FIXED**; o que pede julgamento vai em **NEEDS INPUT**, numa única pergunta agrupada ao usuário.
Se o usuário pediu só leitura, reporte e pare.

## Regras

- Verifique cada `caminho:linha` no disco; `NO FINDINGS` é melhor que bloqueio falso.
- Nunca faça commit, push ou PR aqui: para isso use `gstack-ship`.
