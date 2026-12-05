# Manual do Time de Pesquisa

"O time de pesquisa: acha as respostas. Ele lê a web, seus arquivos e seus apps por você."

Seis membros, sete skills. Tudo grátis. Dois membros dependiam de API paga ou de recurso que não
funciona na nuvem, e por isso ganharam réplicas grátis em português: `encolher-contexto` (no lugar
do proxy do Headroom) e `ultimos-30-dias` (no lugar do Last 30 Days).

As estrelas abaixo são aproximadas: vieram de buscas na web em dezembro de 2026, porque o GitHub
não estava acessível desta sessão. Confira o número atual na página de cada projeto.

## Instalação rápida

```bash
bash .claude/squad/instalar.sh --tudo     # rea, graphify, agent-reach, yt-dlp, career-ops
bash .claude/squad/instalar.sh --lista    # ver todos os alvos
```

| Alvo | O que instala | De onde | Peso |
|---|---|---|---|
| `rea` | CLI `rea` (rea-agents 7.0.0, já com Frida) | npm | médio (~200 MB) |
| `rea-android` | jadx-headless-mcp 0.8.0 (motor de APK do REA), SHA-256 conferido | release do GitHub do projeto | ~43 MB, precisa de JDK 17+ |
| `graphify` | CLI `graphify` (pacote `graphifyy` 0.9.126) | PyPI via `uv tool` | leve |
| `agent-reach` | CLI `agent-reach` 1.6.x | zip oficial das releases do GitHub via `uv tool` (o pacote `agent-reach` do PyPI é outro projeto) | leve |
| `yt-dlp` | `yt-dlp` | PyPI via `uv tool` | leve |
| `career-ops` | pasta `~/career-ops` (ou `$CAREER_OPS_ROOT`) com `npm install` | `npx @santifer/career-ops init` | ~210 MB |
| `headroom` | `headroom-ai` 0.45.0 isolado | PyPI via `uv tool` | pesado (~400 MB, traz litellm) |

`--tudo` instala os cinco primeiros alvos leves (sem `rea-android` e `headroom`). Sem `uv`, o
instalador cai para `pip install --user`. Rodar de novo não reinstala nada.

Pesados, instale à mão só se precisar (para o REA):

- **Ghidra 12.2+** (grátis, ~500 MB + JDK 21) para decompilar binários nativos: baixe o zip em
  `github.com/NationalSecurityAgency/ghidra/releases`, extraia e `export GHIDRA_INSTALL_DIR=<pasta>`.
- **TShark/Wireshark** para capturas de rede (`apt install tshark`), **Binwalk/Unblob** para firmware.
- **Hopper** e **IDA** são comerciais (têm versões demo/free limitadas); o REA funciona sem eles.

---

## 1. REA: o Detetive

**Papel:** descobre como qualquer app foi feito de verdade.

- **Projeto:** [morluto/rea](https://github.com/morluto/rea), MIT, cerca de 446 mil estrelas
  (número visto numa busca; pode estar inflado ou desatualizado).
- **O que é:** um servidor MCP e um CLI que deixam o agente abrir apps sem código-fonte (Electron,
  JavaScript empacotado, .NET, APK, PyInstaller, binários nativos, sites) e devolvem evidências:
  módulos, rotas, chamadas, pseudocódigo.
- **O que foi copiado:** a skill principal `reverse-engineer-anything` com as 7 referências.
  Ficaram de fora as skills de desenvolvimento do próprio REA (bug-fix, changelog, CI, etc.).
- **Como usar aqui:** o servidor MCP não é registrado em sessões na nuvem, então a skill usa o CLI
  (`rea <comando> --json`; cada ferramenta MCP tem um comando com o mesmo nome em kebab-case).
  No seu computador dá para ligar o MCP: `claude mcp add rea -- npx -y rea-agents@7.0.0 mcp`.
- **Exemplos de pedido:**
  - "Use o REA para descobrir como o app Electron em `~/Downloads/app.asar` salva as preferências."
  - "Analise este APK e me diga quais endpoints de API ele chama." (rode antes `instalar.sh rea-android`)
- **Grátis?** Sim. Motores pagos (Hopper/IDA) são opcionais; Ghidra é grátis.

## 2. Graphify: o Bibliotecário

**Papel:** transforma seus arquivos num mapa que dá pra perguntar.

- **Projeto:** [Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify), Apache-2.0
  (partes antigas sob MIT), cerca de 134 mil estrelas (out/2026).
- **O que é:** monta um grafo de conhecimento de uma pasta (código, docs, PDFs, imagens) com
  comunidades, nós centrais e um relatório `GRAPH_REPORT.md`, e responde perguntas pelo grafo.
- **O que foi copiado:** a skill `graphify` com as 8 referências, `LICENSE`, `LICENSE-MIT` e `NOTICE`.
  Ficaram de fora hooks, plugin e servidor MCP.
- **Mudança para custo zero:** o pacote tem um modo headless que chama APIs pagas (Gemini, Claude,
  OpenAI...). A skill foi ajustada para que o caminho padrão seja sempre: código por AST local e
  docs/imagens + nomes de comunidades feitos pelo próprio Claude (subagentes), mesmo que exista
  alguma chave no ambiente. Comandos do terminal vão com `GRAPHIFY_BACKEND=off`.
- **Exemplos de pedido:**
  - "/graphify ." e depois "quais módulos dependem do banco de dados?"
  - "/graphify query 'como o pedido vira nota fiscal?'"
- **Grátis?** Sim (o Claude faz a parte de LLM).

## 3. Agent Reach: o Olheiro

**Papel:** lê X, Reddit e YouTube pro Claude.

- **Projeto:** [Panniantong/Agent-Reach](https://github.com/Panniantong/Agent-Reach), MIT,
  cerca de 114 mil estrelas (nov/2026).
- **O que é:** um CLI (`agent-reach`) só de leitura que busca e lê conteúdo de plataformas e
  devolve JSON: legendas do YouTube, repositórios e issues do GitHub, páginas web, Reddit, X, etc.
- **O que foi copiado:** a skill em inglês (`SKILL_en.md`) com a tabela de canais preenchida para a
  versão 1.6.1 e as 3 referências. Foi acrescentada uma nota em português no fim.
- **O que é grátis e o que precisa de login:**

| Canal | Situação |
|---|---|
| YouTube (busca, info, legendas) | grátis, sem login (yt-dlp) |
| GitHub | grátis, API pública ou `gh` |
| Web (ler página / buscar) | grátis: leitura pelo Jina Reader e busca pelo MCP público da Exa, sem chave |
| V2EX | grátis |
| Reddit | a web pública é tentada primeiro; o caminho pelo navegador pode pedir login |
| X/Twitter, Instagram, Facebook, LinkedIn | precisam de navegador com a sua sessão (cookies); experimentais |
| Xiaoyuzhou (podcast) | chave grátis da Groq |

- **Importante:** não rode `agent-reach setup` só para usar aqui (a skill já está no projeto; os
  canais youtube, github, web e v2ex funcionam sem setup). Se rodar, depois faça
  `agent-reach skill unlink ~/.claude/skills`.
- **Exemplos de pedido:**
  - "Pega a legenda deste vídeo do YouTube e resume: <link>"
  - "Lê esta thread do Reddit com os comentários: <link>"
- **Grátis?** Sim para os canais públicos. Os que pedem login usam a sua conta, nunca uma API paga.

## 4. Career Ops: o Caça-vagas

**Papel:** acha vagas, dá nota e adapta o seu currículo.

- **Projeto:** [career-ops-hq/career-ops](https://github.com/career-ops-hq/career-ops) (antes
  `santifer/career-ops`), MIT, cerca de 68 a 73 mil estrelas (meados de 2026). O nome "career-ops"
  tem política de marca (`TRADEMARK.md`, copiado junto): aqui ele é usado só para dar crédito.
- **O que é:** um sistema local de busca de emprego: varre portais (Greenhouse, Lever, Ashby, Gupy
  e outros) com Playwright, avalia cada vaga num relatório A-H com nota de 1 a 5, gera CV em PDF
  adaptado, carta, prepara entrevista e controla candidaturas. Quem avalia é o próprio Claude.
- **O que foi copiado:** o conteúdo do plugin oficial `claude-directory` (a skill roteadora
  `career-ops`, `LICENSE`), com uma nota em português. Os modos e scripts ficam numa pasta à parte,
  instalada por `bash .claude/squad/instalar.sh career-ops` (vai para `~/career-ops`).
- **Cuidados:** não grave CV nem relatórios neste repositório (ele é público). Em sessão na nuvem
  a pasta `~/career-ops` some ao fim da sessão: para uso contínuo, rode no seu computador ou num
  repositório privado. O career-ops só preenche formulários; quem clica em "Enviar" é você.
- **Exemplos de pedido:**
  - "/career-ops" (abre o menu e, na primeira vez, faz a entrevista para montar seu perfil)
  - "Avalia esta vaga para mim: <link da vaga>"
- **Ideia para o Brasil:** o career-ops já tem modos em português (`modes/pt`) e um provedor da
  **Gupy** (muito usada por empresas brasileiras). Outras fontes que valem adicionar em `portals.yml`
  ou como provedor: Vagas.com, Catho, InfoJobs, Programathor, Trampos.co, Remotar, GeekHunter e os
  alertas de vaga do LinkedIn (o career-ops lê o e-mail de alerta colado).
- **Grátis?** Sim. Scripts opcionais com Gemini/OpenAI/OpenRouter só rodam se você configurar a chave.

## 5. Headroom: o Empacotador (réplica grátis: `encolher-contexto`)

**Papel:** encolhe arquivos grandes antes do Claude abrir.

- **Projeto:** [headroomlabs-ai/headroom](https://github.com/headroomlabs-ai/headroom),
  Apache-2.0 (estrelas: não encontrei um número confiável).
- **O que é:** uma camada de compressão de contexto para LLMs. O uso principal é um **proxy local**
  por onde passam as chamadas do agente, o que exige trocar a URL base do cliente: impossível numa
  sessão do Claude Code na nuvem.
- **O que foi copiado:** a skill `headroom` (para quem escreve um app Python/TS que chama LLM e quer
  usar `compress()`), com `LICENSE` e `NOTICE` e uma nota em português.
- **Réplica grátis:** a skill **`encolher-contexto`** com o script `encolher.py` (só Python padrão).
  Antes de abrir um arquivo grande, o Claude roda o script e lê um resumo fiel:
  - logs/texto: junta linhas repetidas (`[repetida Nx]`), agrupa linhas que só mudam números/datas/ids,
    resume stack traces (começo e fim; repetidos viram `[stack trace #1 de novo]`), mantém todos os
    erros e avisos, corta o meio com contagem;
  - JSON/JSONL: esquema, mín/máx/média de campos numéricos e amostra (primeiros itens + último);
  - CSV: estatística por coluna e linhas de amostra do começo, meio e fim.
- **Exemplos de pedido:**
  - "Esse `build.log` tem 80 mil linhas, o que deu errado?"
  - "O que tem neste `export.json` de 200 MB?"
- **Grátis?** Sim, nada sai da máquina.

## 6. Last 30 Days: o Caça-tendência (réplica grátis: `ultimos-30-dias`)

**Papel:** resume um mês de posts sobre qualquer tema.

- **Projeto:** [mvanhorn/last30days-skill](https://github.com/mvanhorn/last30days-skill), MIT,
  cerca de 64 mil estrelas (out/2026).
- **Por que não foi copiado:** o original é um motor Python de ~20 MB, com assistente de primeira
  execução que oferece cadastro em API paga (ScrapeCreators) e leitura de cookies do navegador, e
  as fontes principais (X, TikTok, Instagram) dependem de chaves (ScrapeCreators, xAI, OpenAI,
  Brave, Perplexity). Ele tem um modo sem chave razoável, mas pesado demais para este branch:
  se quiser, instale o plugin original no seu computador. Aqui ficou só o crédito
  (`licencas/LICENSE.last30days-skill`).
- **Réplica grátis:** a skill **`ultimos-30-dias`** com:
  - `scripts/coletar.py` (só Python padrão): junta num JSON (ou Markdown) os resultados do
    **Reddit** (busca pública em JSON + comentários mais votados), **Hacker News** (API da Algolia),
    **YouTube** (`yt-dlp` na busca filtrada por data de envio, com views e curtidas) e
    **Google Notícias** (RSS em pt-BR por padrão);
  - complemento com a busca web do próprio Claude (inclui `site:reclameaqui.com.br`, `site:x.com`...);
  - `modelo-relatorio.md`: o que está em alta, posts que mais engajaram (link e data), opiniões
    recorrentes, oportunidades e limitações.
  - Funciona para temas brasileiros: tente "Casas Bahia" ou "Pão de Açúcar".
- **Detalhe técnico:** o atalho `ytsearchdate` sugerido em tutoriais antigos não existe mais no
  yt-dlp atual (o YouTube tirou a ordenação por data); o script usa a busca com filtro de data.
- **Exemplos de pedido:**
  - "O que estão falando da Casas Bahia nos últimos 30 dias?"
  - "/ultimos-30-dias Pão de Açúcar, foco em reclamações"
- **Grátis?** Sim. Sem acesso direto a X/TikTok/Instagram (o relatório avisa).

---

## Testes feitos ao montar o branch (05/12/2026, sessão na nuvem)

| Teste | Resultado |
|---|---|
| `instalar.sh yt-dlp graphify agent-reach rea` | ok (yt-dlp 2026.11.23, graphify 0.9.126, agent-reach 1.6.1, rea 7.0.0) |
| `rea analyze-javascript-application` num app JS de 2 arquivos | ok (Evidence JSON) |
| `instalar.sh rea-android` + `rea doctor` | ok (provedor jadx "available") |
| `GRAPHIFY_BACKEND=off graphify update .` + `graphify explain` | ok (63 nós, 150 arestas, sem LLM) |
| `agent-reach doctor` / `channels` | ok; buscas reais bloqueadas pela rede da sessão |
| `instalar.sh career-ops` + `node doctor.mjs` | ok (instalou a branch main porque a API do GitHub estava bloqueada; doctor só pede CV e perfil) |
| `instalar.sh headroom` + `compress()` offline | ok (13.255 para 73 tokens, linha FATAL mantida) |
| `encolher.py` em log de 60 mil linhas, JSON de 13 MB, JSONL, CSV de 80 mil linhas, Markdown | ok (ex.: log de ~1 milhão de tokens virou ~420 tokens com todos os erros) |
| `coletar.py "Casas Bahia"` ao vivo | rede da sessão bloqueou www.reddit.com, hn.algolia.com, www.youtube.com e news.google.com; o script avisou host por host |
| `coletar.py` com respostas salvas (`--de-arquivos`) | ok: filtros de data, comentários, detalhes do YouTube e saída Markdown/JSON |

Se a sua sessão bloquear esses sites, libere nas configurações de rede do ambiente:
`www.reddit.com`, `hn.algolia.com`, `www.youtube.com`, `news.google.com` (ultimos-30-dias) e
`r.jina.ai`, `mcp.exa.ai` (web do agent-reach).
