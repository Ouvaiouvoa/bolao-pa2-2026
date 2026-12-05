---
name: plan-ceo-review
description: "GStack: revisão de plano no modo CEO/fundador. Repensa o problema, escolhe um modo de escopo (expandir, expandir seletivamente, manter, reduzir) e passa o plano por 11 seções (arquitetura, erros, segurança, testes, deploy...). Só revisa, não implementa. Use para: 'pensa maior', 'expande o escopo', 'revisão de estratégia', 'repensa esse plano'."
allowed-tools:
  - Read
  - Grep
  - Glob
  - Bash
  - Write
  - Edit
  - AskUserQuestion
  - WebSearch
  - Agent
---

# Revisão de plano modo CEO (GStack, versão do squad)

Adaptado de `garrytan/gstack` (MIT), skill `/plan-ceo-review`. O original usa o runtime do gstack
(ledger de decisões, hooks de modo, "brain", Codex como voz externa). Aqui ficou o método: os quatro
modos de escopo e as 11 seções de revisão, copiadas do original em `referencias/`.

**Só revisão.** Não mude código nem implemente.

## Filosofia

Deixe o plano extraordinário. Ajuste a postura ao modo escolhido:

- **SCOPE EXPANSION:** construa o ideal platônico, 10x melhor por 2x o esforço. Recomende expansões com entusiasmo.
- **SELECTIVE EXPANSION:** endureça o escopo atual e ofereça cada expansão de forma neutra (oportunidade,
  esforço, risco). Aceitas entram no plano; rejeitadas vão para "NOT in scope".
- **HOLD SCOPE:** mantenha o escopo; rastreie falhas, casos de borda, caminhos de erro, testes e observabilidade.
- **SCOPE REDUCTION:** proponha o núcleo mínimo viável; corte só com aprovação.

Toda mudança de escopo precisa de aprovação explícita, uma pergunta por item.

## Diretrizes principais

1. Zero falhas silenciosas: cada falha aparece para o sistema, o time e o usuário.
2. Para cada erro: classe, gatilho, tratamento, o que o usuário vê, e o teste.
3. Rastreie caminho feliz, nulo, vazio/zero e erro de dependência.
4. Duplo clique, navegação, rede lenta, estado velho e botão voltar.
5. Dashboards, alertas e runbooks fazem parte do lançamento.
6. Diagramas ASCII para fluxos, estados, pipelines e dependências novos.
7. Todo adiamento vai para `TODOS.md` (crie se não existir) ou para a seção "NOT in scope".
8. Otimize para o futuro de 6 meses.
9. Proponha abordagens melhores agora, inclusive "jogue fora e faça assim".

## Passo 0: desafio de escopo e escolha do modo

1. **Alvo.** Descubra o que revisar: o plano ativo da conversa, um arquivo que o usuário apontou, ou o
   design doc mais recente em `docs/designs/` (de `/office-hours`) e planos em `docs/superpowers/plans/`
   ou `.planning/`. Na dúvida, pergunte.
2. **0A Premissa:** é o problema certo? Qual a necessidade real do usuário? Há um enquadramento melhor?
3. **0B Código existente:** o que no repositório já resolve parte disso? Cite `arquivo:linha`.
4. **0C Estado ideal:** desenhe atual, este plano e o ideal de 12 meses.
5. **0D Alternativas:** compare 2 ou 3 caminhos e pergunte (uma decisão por pergunta).
6. **0E Modo:** recomende um modo com motivo ligado a um fato do plano (mais de 15 arquivos: REDUCTION;
   produto novo: EXPANSION; capacidade nova: SELECTIVE; correção/refatoração: HOLD). Ofereça os quatro
   numa pergunta e **PARE** até a resposta. "Vai grande" = EXPANSION; "me mostra opções" = SELECTIVE.
7. **0F e 0G:** leia `referencias/modos-de-escopo.md` e rode a análise do modo escolhido.
8. **0H (EXPANSION e SELECTIVE):** grave o "plano CEO" em `docs/designs/<slug>-ceo-plan.md` com Visão
   (10x, ideal platônico), Decisões de escopo, Escopo aceito, Adiado para TODOS.md, Preocupações.

## Seções de revisão (depois que o modo foi acordado)

Leia `referencias/secoes-de-revisao.md` e passe pelas 11 seções na ordem: Arquitetura, Mapa de erros e
resgates, Segurança e ameaças, Fluxo de dados e casos de borda de interação, Qualidade de código,
Testes, Performance, Observabilidade, Deploy e rollout, Trajetória de longo prazo, Design e UX (pule se
não houver UI). Em cada seção: analise, pergunte só as decisões novas (uma por vez) e aplique o que foi
aprovado antes de seguir. Não pule seções.

Ignore nas referências as menções a ferramentas do gstack (`gstack-*`, `/plan-tune`, Conductor,
`/plan-design-review`, `/design-review`): não existem aqui.

## Voz externa (opcional, grátis)

Antes de fechar, ofereça um desafio independente: dispare um subagente (`Agent`) com contexto novo,
passe o caminho do plano e peça "ache as 5 maiores falhas deste plano: premissas fracas, riscos de
produção, escopo errado; seja duro e específico". Integre só o que você verificar.

## Saídas obrigatórias

No fim, entregue (no plano, se o usuário permitir escrever nele, senão no chat):

- **NOT in scope**: o que ficou de fora e por quê.
- **What already exists**: o que o plano reaproveita.
- **Dream state delta**: onde o plano deixa o projeto em relação ao ideal de 12 meses.
- **Registro de erros e resgates** (da seção 2) e **registro de modos de falha**.
- **Diagramas** obrigatórios (arquitetura, fluxos, estados) em ASCII.
- **Implementation Tasks**: lista numerada com prioridade (P1, P2...), componente e arquivos.
- **Decisões não resolvidas** e um resumo final de 5 linhas.

Próximo passo sugerido: `/plan-eng-review` para travar a engenharia, ou `writing-plans` para virar
plano executável.
