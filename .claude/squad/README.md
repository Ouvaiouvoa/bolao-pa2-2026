# Manual do Time 5: Escritório

"O time de escritório: mantém o Claude afiado." O Claude lembra mais e gasta menos.

Este branch (`squad/escritorio`) traz seis membros, todos copiados para dentro de `.claude/` porque
as sessões na nuvem carregam skills, agents e commands do repositório, mas não rodam hooks nem
instalam plugins. Tudo é grátis. Onde o original dependia de algo pago ou de um serviço em segundo
plano, há uma réplica gratuita (explicada abaixo).

Estrelas: os selos abaixo mostram o número ao vivo quando você abre este arquivo no GitHub (a sessão
que montou o time não tinha acesso à API do GitHub para anotar o número).

## Começo rápido

```bash
bash .claude/squad/instalar.sh --tudo       # instala skills-ref e AgentShield (grátis)
python3 .claude/skills/criar-skill/scripts/validar.py   # confere todas as skills
cat .claude/memoria/MEMORIA.md              # o que já foi decidido neste branch
```

| Membro | Skills, agents e comandos | Custo |
|---|---|---|
| 1. ECC | `ecc-security-review`, `security-scan`, `verification-loop`, `strategic-compact`, agents `code-reviewer` e `security-reviewer`, comando `/learn` | grátis (modo `--opus` do AgentShield é pago e opcional) |
| 2. Karpathy Skills | regras de ouro no `CLAUDE.md` + skill `regras-de-ouro` | réplica com palavras próprias |
| 3. Caveman | `caveman`, `ultracave`, `caveman-commit`, `caveman-review` | grátis (proxy local fora do escopo) |
| 4. Claude-Mem | `memoria-do-projeto` + pasta `.claude/memoria/` | réplica grátis |
| 5. I Have ADHD | `i-have-adhd` + princípio "responda primeiro" no `CLAUDE.md` | grátis |
| 6. Agent Skills | `criar-skill` (modelo, especificação, validador) | grátis |

---

## 1. ECC (Everything Claude Code)

**Papel no carrossel:** Operações, uma revisão completa de skills, memória e segurança.

**Original:** [affaan-m/ECC](https://github.com/affaan-m/ECC) ![estrelas](https://img.shields.io/github/stars/affaan-m/ECC?style=flat), licença MIT.

**O que é:** uma coleção enorme (mais de 300 skills, 70 agents, 100 comandos, regras para 20
linguagens). Aqui entrou só o essencial, sem pacotes de linguagem:

| Peça | Para que serve |
|---|---|
| skill `ecc-security-review` | checklist de segurança de código (segredos, validação de entrada, SQL injection, XSS, CSRF, autenticação). Renomeada de `security-review` para não colidir com o comando nativo `/security-review`. Inclui `cloud-infrastructure-security.md` para nuvem e CI/CD. |
| skill `security-scan` | audita a própria pasta `.claude/` com o AgentShield (npm `ecc-agentshield`, grátis): segredos, permissões, hooks, MCP, agents. |
| skill `verification-loop` | verificação em fases (build, tipos, lint, testes, segurança, diff) com relatório PASS/FAIL. |
| skill `strategic-compact` | quando compactar o contexto (entre fases, nunca no meio da implementação). |
| agent `code-reviewer` | revisão independente de código, só com achados de alta confiança. |
| agent `security-reviewer` | caça vulnerabilidades (OWASP Top 10, segredos, SSRF, injeção). |
| comando `/learn` | aprendizado contínuo sob demanda: transforma um problema resolvido em skill do projeto. |

As regras gerais do ECC (`rules/common`) viraram poucas linhas na seção "Segurança e verificação"
do `CLAUDE.md`.

**Exemplos de pedido:**
- "Revisa a segurança deste formulário de login antes do commit." (usa `ecc-security-review`)
- "Roda o security-scan na pasta .claude e me diz a nota." (usa `security-scan`)
- "/learn" depois de resolver um bug chato.

**Grátis ou réplica:** grátis. Mudanças: o aprendizado contínuo v2 do ECC depende de hooks e de
um observador em segundo plano, que não rodam na nuvem; no lugar dele ficou o comando `/learn`,
que agora grava em `.claude/skills/` do projeto (e não em `~/.claude/skills/`, que some). O
lembrete automático de compactação também era um hook; a skill ficou com a tabela de decisão para
usar manualmente. O modo `--opus` do AgentShield chama a API paga da Anthropic e fica só como opção.

## 2. Karpathy Skills

**Papel no carrossel:** Guarda regras, um arquivo de regras que conserta maus hábitos.

**Original:** [multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) ![estrelas](https://img.shields.io/github/stars/multica-ai/andrej-karpathy-skills?style=flat).
O README diz "MIT", mas o repositório não tem arquivo de licença.

**O que é:** um `CLAUDE.md` com quatro princípios tirados das observações de Andrej Karpathy sobre
erros de modelos de código: pensar antes de codar, simplicidade primeiro, mudanças cirúrgicas e
execução guiada por objetivo.

**O que foi feito:** nada foi copiado. As ideias foram reescritas em português, com palavras e
exemplos próprios: a versão curta está no `CLAUDE.md` (seção "Regras de ouro", vale em toda
sessão) e a versão longa, com exemplos do bolão e checklist, na skill `regras-de-ouro`.

**Exemplos de pedido:**
- "Segue as regras de ouro e corrige o placar do jogo 12."
- "Confere este diff contra as regras de ouro antes de eu aprovar."

**Grátis ou réplica:** réplica com texto próprio (por falta de licença no original).

## 3. Caveman

**Papel no carrossel:** Economiza, respostas curtas pro seu limite durar.

**Original:** [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman) ![estrelas](https://img.shields.io/github/stars/JuliusBrussee/caveman?style=flat)
(o README fala em mais de 100 mil), licença Apache-2.0. "Caveman" é marca de Julius Brussee; esta
cópia não é oficial.

**O que foi copiado:** as quatro skills centrais (de 22 variantes):

| Skill | Como liga | O que faz |
|---|---|---|
| `caveman` | `/caveman` ou pedir "seja breve", "respostas curtas" | resposta primeiro, sem enrolação, com todo fato técnico preservado |
| `ultracave` | `/ultracave` ou `/caveman ultra` | compressão máxima, quase só fragmentos |
| `caveman-commit` | `/caveman-commit` | mensagem de commit curta no padrão Conventional Commits |
| `caveman-review` | `/caveman-review` | revisão de código com um achado por linha |

É **opcional**: nenhuma liga sozinha. As três últimas têm `disable-model-invocation: true`, então nem
aparecem na listagem (não gastam contexto). Para desligar: "modo normal", "normal mode" ou "stop caveman".

**Português:** o Caveman responde no idioma do usuário (regra 8 da skill). Escreva em português e
ele responde em português. Para forçar: `/caveman responda em português`.

**Exemplos de pedido:**
- "/caveman" e depois "por que o ranking não atualiza?"
- "Seja breve: qual arquivo eu mudo para trocar a cor do cabeçalho?"

**Grátis ou réplica:** grátis. Ficou de fora: o proxy local e o "Engine" (comprimem a entrada
antes de chegar ao modelo, mas precisam de um processo em segundo plano e de redirecionar a API,
o que não funciona na nuvem), o `caveman-compress` (chama outro modelo ou a API paga para
reescrever arquivos) e o `megacave` (modo em chinês clássico).

**Aviso honesto:** o próprio projeto publica que a economia é pequena quando o `CLAUDE.md` já pede
respostas curtas (cerca de 8% menos texto de saída num teste em português), porque a maior parte do
gasto de uma sessão é a entrada (arquivos lidos, histórico), não a resposta. Para o limite durar
mais, o que mais ajuda é a higiene de contexto: `strategic-compact` e a memória do projeto.

## 4. Claude-Mem

**Papel no carrossel:** Memória, leva a sua última conversa pra próxima.

**Original:** [thedotmack/claude-mem](https://github.com/thedotmack/claude-mem) ![estrelas](https://img.shields.io/github/stars/thedotmack/claude-mem?style=flat), licença Apache-2.0.

**O que é:** um segundo agente observa o trabalho, anota "observações" e, na sessão seguinte, injeta
um índice compacto do que importa.

**Por que foi replicado:** o original precisa de um worker em segundo plano (Bun), banco SQLite e
Chroma na pasta home, hooks em toda chamada de ferramenta e um modelo que resume as observações (o
"observador" hospedado pede cartão para o período de teste). Num container de nuvem a pasta home é
apagada e os hooks não rodam, então nada disso funciona.

**A réplica:** skill `memoria-do-projeto` + script `memoria.py` (só biblioteca padrão do Python):

- memória em `.claude/memoria/`, versionada no git e separada por branch;
- `MEMORIA.md` é o índice (pendências em aberto, tópicos, últimas entradas), lido no começo de toda sessão;
- um arquivo por tópico, com entradas datadas (`decisao`, `pendencia`, `proximo-passo`, `licao`...);
- comandos `salvar`, `buscar`, `listar`, `ver`, `abertas`, `resolver`, `topicos`, `indice`;
- recusa segredos e apaga trechos marcados com `<private>...</private>` (ideia do original).

A rotina (ler o índice ao começar, salvar e commitar ao terminar) está no `CLAUDE.md`, então vale
em toda sessão. A memória automática do Claude Code continua existindo; esta é o complemento que
fica no repositório, visível para qualquer pessoa e por branch.

**Exemplos de pedido:**
- "Onde a gente parou no ranking?"
- "Anota que decidimos desempatar por J3 e depois J2, e que falta confirmar os pontos extras."

```bash
python3 .claude/skills/memoria-do-projeto/scripts/memoria.py salvar --topico ranking \
  --tipo decisao --titulo "Desempate por J3 e depois J2" --texto "Pedido do organizador."
python3 .claude/skills/memoria-do-projeto/scripts/memoria.py buscar desempate
```

**Grátis ou réplica:** réplica grátis.

## 5. I Have ADHD

**Papel no carrossel:** Fala direto, responde primeiro. Toda vez.

**Original:** [ayghri/i-have-adhd](https://github.com/ayghri/i-have-adhd) ![estrelas](https://img.shields.io/github/stars/ayghri/i-have-adhd?style=flat), licença MIT.

**O que foi copiado:** a skill `i-have-adhd`, sem alterações: ação primeiro, passos numerados,
estado repetido a cada turno, estimativas de tempo concretas, sem desvios, no máximo 5 itens por
lista. Além disso, o princípio "responda primeiro, detalhe depois" foi para o `CLAUDE.md`, valendo
sempre, mesmo com a skill desligada.

**Como usar:** `/i-have-adhd` liga o modo completo para o resto da sessão; "stop adhd mode" ou
"normal mode" desliga. Não liga sozinho (`disable-model-invocation: true`).

**Exemplos de pedido:**
- "/i-have-adhd" e depois "como publico o placar novo?"

**Grátis ou réplica:** grátis.

## 6. Agent Skills

**Papel no carrossel:** Manual, o guia pra construir as suas próprias skills.

**Original:** [agentskills/agentskills](https://github.com/agentskills/agentskills) ![estrelas](https://img.shields.io/github/stars/agentskills/agentskills?style=flat),
código Apache-2.0 e documentação CC-BY-4.0. É a especificação aberta do formato de skills (criado
pela Anthropic), não uma skill.

**O que foi feito:** a skill `criar-skill`, em português, com:

- passo a passo para criar uma skill neste repositório e as extensões do Claude Code;
- `assets/SKILL-modelo.md`: modelo pronto para copiar;
- `references/`: a especificação e os 5 guias oficiais copiados sem alteração (CC-BY-4.0);
- `scripts/validar.py`: valida uma ou todas as skills com o validador oficial `skills-ref`
  (comando `agentskills`, instalado por `bash .claude/squad/instalar.sh skills-ref`) e confere
  regras do Claude Code (nome único, limite de 1536 caracteres, tamanho do `SKILL.md`). Sem o
  validador oficial, faz uma checagem básica equivalente.

**Exemplos de pedido:**
- "Cria uma skill que gera o resumo semanal do bolão."
- "Valida todas as skills deste branch."

**Grátis ou réplica:** grátis.

**Validação deste branch:** as 12 skills passam no validador oficial, sem erros. Avisos esperados:
4 skills usam `disable-model-invocation` (extensão do Claude Code, fora do padrão aberto) e a
`ecc-security-review` tem 517 linhas (o padrão recomenda até 500; mantida como no original).

---

## Instalador

`bash .claude/squad/instalar.sh <alvo>`, pode rodar quantas vezes quiser:

| Alvo | Instala | Comando que aparece |
|---|---|---|
| `skills-ref` | pacote `skills-ref` do PyPI (via `uv tool`, ou `pip --user`) | `agentskills` |
| `agentshield` | pacote `ecc-agentshield` do npm | `agentshield` |
| `memoria` | nada (confere o `python3`) | |
| `--tudo` | os três acima | |
| `--status` | mostra o que já existe | |

## O que não dá para fazer na nuvem

- Hooks (`.claude/settings.json`) não rodam: por isso nada aqui depende deles.
- Plugins declarados em settings não são instalados: por isso tudo foi copiado para `.claude/`.
- A pasta home é recriada: por isso memória e skills aprendidas ficam no repositório.
