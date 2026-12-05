# Squads do Claude

Este branch é o **tronco**. Cada time de plugins mora na sua própria bifurcação (branch),
para não misturar ferramentas nem mexer no bolão, que continua publicado a partir do `main`.

| Time | Branch | Para que serve | Membros |
|---|---|---|---|
| 1. Construção | `squad/construcao` | Planeja, depois entrega | Matt Pocock Skills, Superpowers, Ponytail, GStack, BMAD Method, GSD |
| 2. Design | `squad/design` | Deixa tudo bonito | UI UX Pro Max, Taste, Impeccable, Archify, Understand Anything, Diagram Design |
| 3. Pesquisa | `squad/pesquisa` | Acha as respostas | REA, Graphify, Agent Reach, Career Ops, Headroom, Last 30 Days |
| 4. Conteúdo | `squad/conteudo` | Vídeos, slides e textos | Skills by Anthropic, HyperFrames, OpenMontage, PPT Master, Humanizer, Marketing Skills |
| 5. Escritório | `squad/escritorio` | Mantém o Claude afiado | ECC, Karpathy Skills, Caveman, Claude-Mem, I Have ADHD, Agent Skills |

## Como usar

1. Abra uma sessão do Claude Code (app, web ou terminal) escolhendo o branch do time que você quer.
2. O Claude carrega sozinho tudo que está em `.claude/skills`, `.claude/agents` e `.claude/commands` daquele branch.
3. O `CLAUDE.md` do branch apresenta o time e diz como instalar as ferramentas de linha de comando
   (`bash .claude/squad/instalar.sh`), que são todas gratuitas.
4. O manual completo de cada time fica em `.claude/squad/README.md` e os créditos e licenças em
   `.claude/squad/CREDITOS.md`.

## Regra de custo zero

Tudo aqui é open source. Quando um membro original depende de API paga (busca no X, avatares,
geração de imagem, narração com voz clonada, memória que chama outro modelo), o time traz uma
**réplica grátis** feita com ferramentas abertas, e o caminho pago fica só documentado como opcional.

## Por que os times não são instalados como plugins

Na nuvem, o Claude Code carrega skills, agents e commands que estão dentro de `.claude/` no repositório,
mas não roda hooks nem instala plugins declarados em `.claude/settings.json`. Por isso cada time foi
copiado para dentro do branch, com a licença original de cada projeto preservada.
