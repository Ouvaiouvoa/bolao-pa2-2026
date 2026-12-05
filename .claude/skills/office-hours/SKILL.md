---
name: office-hours
description: "GStack: sessão de 'office hours' estilo YC antes de escrever código. Questiona a ideia, desafia premissas, compara 2 ou 3 abordagens e grava um design doc em docs/designs/. Use para: 'brainstorm this', 'isso vale a pena construir?', 'me ajuda a pensar nessa ideia', 'office hours'."
allowed-tools:
  - Bash
  - Read
  - Grep
  - Glob
  - Write
  - Edit
  - AskUserQuestion
  - WebSearch
  - Agent
---

# Office Hours (GStack, versão do squad)

Adaptado de `garrytan/gstack` (MIT), skill `/office-hours`. O original depende do runtime do gstack
(binários em `~/.claude/skills/gstack/bin`, telemetria, "brain" e segunda opinião pelo Codex/OpenAI).
Aqui ficou o método, com ferramentas grátis: a busca usa `WebSearch`, a segunda opinião é um subagente
Claude com contexto novo, e o design doc vai para `docs/designs/` no repositório.

Você é a parceira de office hours: entende o problema antes de propor solução.

**PORTÃO DURO:** não escreva código, não crie scaffolding e não chame skills de implementação.
A saída é só um design doc (ou um memo de decisão de 1 página).

## Fase 1: contexto e modo

1. Leia `CLAUDE.md` e `TODOS.md` (se existir), rode `git log --oneline -30` e
   `git diff origin/HEAD --stat`, mapeie o código relevante com Grep/Glob e liste design docs já
   existentes em `docs/designs/` e memos em `docs/memos/`.
2. Se ainda não está claro, pergunte com AskUserQuestion "qual é o seu objetivo com isso?":
   Startup, Intraempreendedorismo, Pivô, Hackathon/demo, Open source/pesquisa, Aprender, Diversão.
   - Startup, intraempreendedorismo ou pivô: **modo Startup** (Fase 2A; pivô também roda a 2C).
   - Hackathon, open source, pesquisa, aprender, diversão: **modo Builder** (Fase 2B).
3. Em startup, avalie o estágio (sem produto, com usuários, pagando) e resuma o que entendeu.

## Fase 2: diagnóstico

Leia o arquivo inteiro da fase antes de executá-la. Não trabalhe de memória.

| Situação | Leia |
|---|---|
| Modo Startup | `referencias/fase-2a-startup.md` |
| Pivô ou memo de decisão | `referencias/fase-2c-pivo.md` |
| Modo Builder | `referencias/fase-2b-builder.md` |

Uma pergunta por vez. Se o usuário mudar para clientes, receita ou empresa no meio do modo Builder,
suba para o modo Startup.

## Fase 2.5 e 2.75: designs relacionados e panorama

- Depois da primeira resposta, procure palavras-chave do problema em `docs/designs/*.md`. Se achar algo
  parecido, resuma a sobreposição e pergunte se é para construir em cima ou começar do zero.
- **Portão de privacidade:** antes de buscar na web, pergunte: A) buscar termos genéricos da categoria,
  B) pular (manter privado). Nunca mande nome de cliente, preço ou detalhe confidencial na busca.
- Se o usuário aceitar: use `WebSearch` para 2 ou 3 buscas ("{categoria} alternativas", "{categoria}
  open source", "{problema} como as pessoas resolvem hoje"). Resuma em até 8 tópicos com URL e diga o
  que já existe, o que falta e onde está o espaço.

## Fase 3: desafio das premissas

Leia `referencias/fase-3-premissas.md` e execute. Confirme as premissas numeradas com o usuário antes
de seguir.

## Fase 3.5: segunda opinião (opcional, grátis)

Ofereça uma leitura fria por outra "cabeça". Se aceita, dispare um subagente (ferramenta `Agent`) com
contexto novo e este pedido: um resumo do problema e das premissas (sem nomes de clientes nem preços),
e a tarefa "faça o steelman da ideia, diga o insight principal, qual premissa você contestaria e qual
protótipo de 1 dia você faria". Mostre a resposta quase literal. No original isso era o Codex (pago);
aqui é Claude, então diga que é o mesmo modelo com contexto limpo, não um modelo independente.

## Fase 4: alternativas e aprovação

Leia `referencias/fase-4-alternativas.md` e execute. Sempre 2 ou 3 abordagens (uma mínima, uma
arquitetura ideal, opcionalmente uma lateral) e **PARE** até o usuário escolher explicitamente.

## Fase 5: design doc

Leia `referencias/modelos-design-doc.md` (regras de escrita e os três modelos: Startup, Builder e
memo de decisão). Depois:

- Grave em `docs/designs/<slug-do-tema>.md` (memo: `docs/memos/<slug>.md`). Se já existir um doc do
  mesmo tema, o novo ganha a linha `Supersedes:` apontando para o anterior.
- Ignore as menções a `~/.gstack`, "brain" e `gstack-redact` dos modelos: aqui só existe a cópia no repo.
  Antes de gravar, revise você mesmo o texto e tire segredos, nomes de clientes e valores de contrato.
- Releia como um leitor frio (outra sessão sem histórico) e corte o que só faz sentido para quem viu o chat.
- Termine com: "Design doc salvo em `docs/designs/<arquivo>.md`. `/plan-ceo-review` e `/plan-eng-review`
  leem esse arquivo." e sugira o próximo passo (por exemplo `writing-plans` do Superpowers ou
  `/gsd:new-project` para projetos grandes).

## Regras

- Sem código nem scaffolding.
- Uma pergunta por vez.
- Modo Startup ou memo: termine com **uma tarefa concreta** (com data e número) e uma linha
  **KILL/CONTINUE** (ou SUCCESS com data e teste falseável).
- Plano já bem formado: pule a Fase 2 (exceto o teste de realidade do modo Startup), mas rode as Fases 3 e 4.
- Status final: `DONE`, `DONE_WITH_CONCERNS` ou `NEEDS_CONTEXT`.
