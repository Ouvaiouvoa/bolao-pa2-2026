# Time 3: Pesquisa (branch `squad/pesquisa`)

Este branch é o **Time de Pesquisa**, "o time que acha as respostas": ele lê a web, seus
arquivos e seus apps por você. Tudo aqui é gratuito; onde o projeto original dependia de API
paga, há uma réplica grátis.

Os arquivos do bolão (`*.html`, `.github/`, `.nojekyll`, `SQUADS.md`) pertencem ao projeto
principal, publicado pelo GitHub Pages a partir do `main`. Não mexa neles a menos que o usuário peça.

## Escalação

| Membro | Papel (carrossel) | O que chamar |
|---|---|---|
| REA | Detetive: descobre como qualquer app foi feito de verdade | skill `reverse-engineer-anything` + CLI `rea` |
| Graphify | Bibliotecário: transforma seus arquivos num mapa que dá pra perguntar | `/graphify` (CLI `graphify`) |
| Agent Reach | Olheiro: lê X, Reddit e YouTube pro Claude | skill `agent-reach` (CLI `agent-reach`) |
| Career Ops | Caça-vagas: acha vagas, dá nota e adapta o seu currículo | `/career-ops` |
| Headroom | Empacotador: encolhe arquivos grandes antes do Claude abrir | `encolher-contexto` (réplica grátis) e `headroom` (para apps) |
| Last 30 Days | Caça-tendência: resume um mês de posts sobre qualquer tema | `ultimos-30-dias` (réplica grátis) |

## Instalar as ferramentas (grátis)

```bash
bash .claude/squad/instalar.sh --tudo        # rea, graphify, agent-reach, yt-dlp, career-ops
bash .claude/squad/instalar.sh rea-android   # sob demanda: APK Android no REA
bash .claude/squad/instalar.sh headroom      # sob demanda: biblioteca headroom-ai
bash .claude/squad/instalar.sh --lista       # todos os alvos
```

`encolher-contexto` e `ultimos-30-dias` só precisam de Python 3 (o YouTube usa `yt-dlp`).
Instale só o que a tarefa pedir; o instalador é idempotente.

## Quando usar quem

- **Como um app, site ou binário funciona por dentro** (sem código-fonte): REA.
- **Pergunta sobre uma pasta, codebase ou pilha de documentos**: Graphify. Para uma busca pontual
  ("onde está X"), `grep` resolve; monte o grafo quando forem muitas perguntas.
- **Ler um link de X, Reddit, YouTube, GitHub ou página que a busca normal não abriu**: Agent Reach
  (tente WebSearch/WebFetch antes).
- **O que se falou de um tema no último mês**: `ultimos-30-dias`.
- **Procurar vaga, avaliar vaga, adaptar currículo, preparar entrevista**: Career Ops.
- **Arquivo enorme (log, JSON, CSV, texto longo)**: `encolher-contexto` antes de abrir.
- **App que chama LLM e precisa cortar tokens**: `headroom`.

## Regras do time

- Custo zero: nunca peça chave paga. Caminho pago só se o usuário pedir explicitamente.
- Rede: em sessões na nuvem alguns sites ficam bloqueados (erro "403" / "Tunnel connection failed").
  Diga ao usuário qual host precisa ser liberado nas configurações de rede do ambiente.
- Este repositório é público: não grave CV, dados pessoais nem relatórios privados aqui.
- Manual do time: `.claude/squad/README.md`. Créditos e licenças: `.claude/squad/CREDITOS.md`.
