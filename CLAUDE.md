# Bolão PA2 Copa 2026

Site do bolão da Copa 2026 da regional PA2, publicado pelo GitHub Pages.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | Só redireciona para o dashboard. |
| `dashboard-bolao.html` | Dashboard: KPIs das lojas, palpites, placares e ranking (J1+J2+J3). Lê os dados do Supabase. |
| `bolao-copa-2026.html` | Página de palpites. Grava na tabela `bolao_palpites` do Supabase. |
| `.github/workflows/pages.yml` | Publica o site a cada push no `main`. |

## Cuidados

- Todo push no `main` vai ao ar na hora. Teste antes de publicar.
- Para testar um HTML: abra a página com Playwright (o Chromium já vem instalado) e confira que o console não mostra erro. Um erro de sintaxe no script derruba a página inteira.
- Não mexa nos HTMLs do bolão em tarefas de outro assunto.

## Regra de organização dos projetos

Vale para todo projeto feito com o Claude, aqui ou em outro repositório:

1. Cada projeto tem uma pasta com o nome do projeto.
2. As skills ficam separadas, uma por pasta (`.claude/skills/<nome>/SKILL.md`). Agentes em `.claude/agents/` e comandos em `.claude/commands/`.
3. Ao terminar um trabalho que cria ou muda skills, salve uma cópia no Google Drive, na pasta **Claude Projetos**:
   - `Claude Projetos/<Nome do projeto>/LEIA-ME`: o que é, como usar e em qual branch está.
   - `Claude Projetos/<Nome do projeto>/skills/<nome-da-skill>.zip`: um arquivo por skill.
   - `agents.zip`, `commands.zip` e um pacote completo para restaurar tudo de uma vez.
   - Uma linha nova no doc `Claude Projetos/00 - Índice dos projetos`.
4. Antes de procurar algo em conversas antigas, consulte o índice no Drive e o git.
5. O conector do Drive aceita até 10 MB por envio. Se um arquivo passar disso, avise em vez de cortar o conteúdo.

## Projetos que já existem

- **Squads do Claude**: 30 plugins do Claude Code em 5 times, um branch para cada (`squad/construcao`, `squad/design`, `squad/pesquisa`, `squad/conteudo`, `squad/escritorio`). O índice é o `SQUADS.md` do branch `claude/eager-lovelace-1vtek7`. Para usar um time, comece a sessão no branch dele. Cópia no Drive em `Claude Projetos/Squads do Claude`.
