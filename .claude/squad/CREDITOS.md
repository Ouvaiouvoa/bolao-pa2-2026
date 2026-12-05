# Créditos e licenças do Time de Pesquisa

Cada projeto abaixo é de seus autores. O que foi copiado mantém o texto original (com as mudanças
listadas) e a licença do projeto fica ao lado da cópia.

| Membro | Repositório | Commit | Licença | O que foi copiado | O que mudou |
|---|---|---|---|---|---|
| REA | [morluto/rea](https://github.com/morluto/rea) | `1212407b96bb2a68606a9cd08916772dd7285310` | MIT (`.claude/skills/reverse-engineer-anything/LICENSE`) | `.agents/skills/reverse-engineer-anything/` (SKILL.md + 7 referências) | Nota em português no topo da SKILL.md: uso pelo CLI `rea`, alvos do instalador, motores pesados opcionais. Nada mais alterado. |
| Graphify | [Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify) | `32836e2b92d7e5e65f709f6d920e4c13af5e59f6` | Apache-2.0, com partes MIT (`.claude/skills/graphify/LICENSE`, `LICENSE-MIT`, `NOTICE`) | `skills/graphify/` (SKILL.md + 8 referências) | Nota em português no topo; o trecho que mandava usar Gemini quando houvesse chave e sugeria configurar chave foi trocado para sempre usar subagentes do Claude (caminho sem chave paga); aviso em `references/github-and-merge.md` sobre o modo headless pago. |
| Agent Reach | [Panniantong/Agent-Reach](https://github.com/Panniantong/Agent-Reach) | `8d9ecc1f5521fe7d223cde782aaa4005695e2671` | MIT (`.claude/skills/agent-reach/LICENSE`) | `agent_reach/skill/SKILL_en.md` (como SKILL.md) e `references/` | Preenchidos os marcadores `{{CHANNEL_TABLE}}` e `{{VERSION}}` com a tabela gerada pelo próprio agent-reach 1.6.1; nota em português no fim (instalação, canais grátis, rede). |
| Career Ops | [career-ops-hq/career-ops](https://github.com/career-ops-hq/career-ops) | `c528b8764fedebdca2f368741972b8c1552d2045` | MIT (`.claude/skills/career-ops/LICENSE`); marca "career-ops" sob `TRADEMARK.md` (copiado junto) | `claude-directory/skills/career-ops/SKILL.md` (plugin oficial do diretório Claude) | Nota em português: instalar via `instalar.sh career-ops`, não gravar dados no repositório público, pasta efêmera na nuvem. Nome usado só para dar crédito, sem sugerir afiliação. |
| Headroom | [headroomlabs-ai/headroom](https://github.com/headroomlabs-ai/headroom) | `d72e56fbbc58373058f89fd8476604e6f1baaefa` | Apache-2.0 (`.claude/skills/headroom/LICENSE`, `NOTICE`) | `skills/headroom/SKILL.md` | Nota em português (quando usar `encolher-contexto`, telemetria, proxy não funciona na nuvem). |
| Headroom (réplica) | escrita para este branch | n/a | mesma licença do repositório onde está | `encolher-contexto` (SKILL.md + `scripts/encolher.py`) | Código próprio, inspirado na ideia do Headroom (comprimir antes de mandar ao modelo). Nenhum código do Headroom foi copiado. |
| Last 30 Days | [mvanhorn/last30days-skill](https://github.com/mvanhorn/last30days-skill) | `f9dadcaf1797cf5ed38f2c1eb50841f37c2d46c7` | MIT (`.claude/squad/licencas/LICENSE.last30days-skill`) | Nada (só crédito) | n/a |
| Last 30 Days (réplica) | escrita para este branch | n/a | mesma licença do repositório onde está | `ultimos-30-dias` (SKILL.md, `scripts/coletar.py`, `modelo-relatorio.md`) | Código próprio, inspirado na ideia do last30days (pesquisa do último mês em fontes sociais). Nenhum código do original foi copiado. |

## Ferramentas instaladas pelo `instalar.sh` (não vêm no repositório)

| Ferramenta | Origem | Licença |
|---|---|---|
| rea-agents 7.0.0 | npm `rea-agents` | MIT |
| jadx-headless-mcp 0.8.0 | release do GitHub `1013503897/jadx-headless-mcp`, SHA-256 fixado pelo REA | ver projeto |
| graphifyy 0.9.126 | PyPI `graphifyy` | Apache-2.0 |
| agent-reach 1.6.x | zip das releases do GitHub `Panniantong/Agent-Reach` | MIT |
| yt-dlp | PyPI `yt-dlp` | Unlicense |
| career-ops | `npx @santifer/career-ops init` (clona o repositório) | MIT |
| headroom-ai 0.45.0 | PyPI `headroom-ai` | Apache-2.0 |
