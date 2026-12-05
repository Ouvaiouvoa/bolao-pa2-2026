---
name: gstack-ship
description: "GStack: entrega um branch pronto. Integra a base, roda os testes, faz a revisão pré-merge, atualiza VERSION/CHANGELOG se o projeto tiver, faz commits limpos, push e abre o PR com a evidência do que foi checado. Use para: 'ship it', 'manda pro PR', 'abre o PR', 'entrega isso'."
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Grep
  - Glob
  - Agent
  - AskUserQuestion
---

# Ship (GStack, versão do squad)

Adaptado de `garrytan/gstack` (MIT), skill `/gstack-ship`. O original roda um painel de revisão com um
segundo modelo (Codex, pago), Greptile, recibos assinados e vários binários do gstack. Aqui ficou o
fluxo, com ferramentas grátis: `git`, `gh` (GitHub CLI, já no container) e subagentes Claude.

**Rota:** integrar (1 a 3), testar e revisar (4 a 9), preparar a versão (10 a 12), verificar (13),
publicar (14 a 16). Trabalho de rotina (mudanças não commitadas, bump pequeno, CHANGELOG, commits) não
precisa de confirmação. Só um achado que faria um teste falhar, quebraria produção ou perderia dados ou
segredos bloqueia.

## 1 a 3: pré-voo e integração

1. **Branch:** se estiver no branch base ou no branch padrão, aborte: "Você está no branch base. Faça o
   ship a partir de um branch de feature." Base = base do PR (`gh pr view --json baseRefName`), senão
   `origin/HEAD`, senão `main`.
2. **Estado:** `git status`, `git log origin/<base>..HEAD --oneline`, `git diff origin/<base> --stat`.
   Ache a intenção (plano em `docs/superpowers/plans/`, `.planning/`, `docs/designs/`, issue ou pedido).
3. **Integre a base antes dos testes:** `git fetch origin <base>` e `git merge origin/<base>` (ou rebase
   se o repo usa rebase). Conflito: resolva só os triviais; os outros, pare e pergunte.

## 4 a 9: testes e revisão

4. **Detecte os testes:** leia `CLAUDE.md` (seção de testes), `package.json` (scripts `test`, `lint`,
   `typecheck`, `build`), `pyproject.toml`, `Makefile`, CI em `.github/workflows/`. Sem testes no
   projeto: diga isso no PR (não invente um framework sem pedir).
5. **Rode no código já integrado:** typecheck, lint, build e testes. Falha: classifique cada uma como
   causada pelo branch (conserte, com teste) ou pré-existente na base (não conserte aqui; registre no PR
   e, se existir, no `TODOS.md`).
6. **Cobertura do diff:** para cada caminho de código novo, existe teste que pegaria uma regressão? Se
   faltar e for barato, escreva o teste (ele precisa passar antes do commit).
7. **Conclusão do plano:** compare o diff com a intenção do passo 2. Liste o que falta e o que está fora
   do escopo.
8. **Revisão pré-merge:** siga a skill `gstack-review` (checklist, especialistas e passada adversarial
   por subagentes). Corrija o mecânico; pergunte o resto numa só pergunta.
9. **QA (se houver UI ou API mudando):** ofereça rodar a skill `qa` em modo relatório antes de publicar.

## 10 a 12: preparar a versão

10. **Versão:** só se o repo já tiver `VERSION`, `package.json` com `version`, ou equivalente. Nunca
    crie um arquivo de versão. Nível: MICRO/PATCH para mudanças pequenas; pergunte antes de MINOR
    (feature nova, rota, migração) ou MAJOR (mudança que quebra). Se já subiu neste branch, não suba de novo.
11. **CHANGELOG:** se existir, escreva a entrada para quem usa, em palavras simples: o problema, o que
    mudou, o que a pessoa ganha. Nada de lista de commits.
12. **Commits divisíveis:** agrupe cada mudança com seus testes; dependências primeiro; cada commit
    funciona sozinho; mensagem com a mudança para o usuário. Nunca crie commit vazio. Siga as regras
    de mensagem do `CLAUDE.md` do repositório.

## 13: portão de verificação

Antes do push, rode de novo os testes no estado final. Se qualquer coisa mudou depois da revisão,
revise só o que mudou. Nada de "deve funcionar": cole a saída real.

## 14 a 16: publicar

14. **Push:** `git push -u origin <branch>`. Nunca use force push sem o usuário pedir.
15. **PR:** se já existe (`gh pr view`), atualize o corpo; senão `gh pr create --base <base>`. Corpo:

```
<até 3 linhas: o que mudou para quem usa, por quê, e o que o leitor precisa fazer ("Nada a fazer")>

## O que mudou
<o problema nas palavras do usuário, o conserto e o que a pessoa ganha agora>

## Raio de impacto
<o que mais a mudança toca e o fato que torna isso seguro>

## Testes
<o que rodou, com números (ex.: "42 passaram, 0 falharam"), e testes novos>

## Revisão pré-merge
<achados em palavras simples, ou "Nenhum problema encontrado". Segundo modelo: não usado (subagente Claude).>

## Fora do escopo / adiado
<itens e motivo>
```

    Achados de segurança não entram no corpo do PR com caminho e linha: diga "achado de segurança
    registrado em privado" e conte ao usuário no chat. Termine o corpo com as linhas de atribuição
    que o repositório exigir.
16. **Linha final:** `SHIP: <url do PR> | testes: <resumo> | revisão: <N críticos, M informativos>`.

## Regras

- Nunca invente versão nem faça force push.
- Nunca commite testes falhando.
- Neste repositório, o GitHub Pages publica só o `main`: não faça merge no `main` sem o usuário pedir.
