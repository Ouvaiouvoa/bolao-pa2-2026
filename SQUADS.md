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

## O que foi replicado de graça

| Time | Original pago ou que não roda na nuvem | Réplica grátis no branch |
|---|---|---|
| Construção | Navegador compilado do GStack; segunda opinião via Codex (OpenAI) | `qa` com Playwright e Chromium; revisão por subagente do Claude |
| Pesquisa | Last 30 Days (chaves do X, OpenAI, Brave, Perplexity) | skill `ultimos-30-dias` (Reddit, Hacker News, YouTube, Google News e busca do Claude) |
| Pesquisa | Proxy do Headroom | skill `encolher-contexto` (encolhe logs, JSON e CSV antes de ler) |
| Conteúdo | Pipelines do OpenMontage (HeyGen, ElevenLabs, Kling) | skill `estudio-video-gratis` + `/video-longo` e `/video-short` (narração pt-BR grátis, legendas, 16:9 e 9:16 com ffmpeg) |
| Conteúdo | Humanizer só em inglês | skill `humanizar-ptbr` (22 vícios de texto de IA em português) |
| Escritório | Claude-Mem (worker em segundo plano e modelo pago para resumir) | skill `memoria-do-projeto` (memória em `.claude/memoria/`, versionada no git) |
| Escritório | Karpathy Skills (sem licença) | regras de ouro escritas com palavras próprias no `CLAUDE.md` + skill `regras-de-ouro` |

O Time de Design não precisou de réplica: o caminho principal dos 6 membros já é grátis.

## Por que os times não são instalados como plugins

Na nuvem, o Claude Code carrega skills, agents e commands que estão dentro de `.claude/` no repositório,
mas não roda hooks nem instala plugins declarados em `.claude/settings.json`. Por isso cada time foi
copiado para dentro do branch, com a licença original de cada projeto preservada.
