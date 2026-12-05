# Tópico: squad-escritorio

<!-- Memória do projeto. Uma entrada por bloco "## data · tipo · título", a mais nova no fim. Gerencie com memoria.py. -->

## 2026-12-05 14:36 · decisao · Memória do projeto versionada em .claude/memoria (réplica grátis do Claude-Mem)

O Claude-Mem original precisa de worker em segundo plano (Bun), banco na pasta home, hooks e um modelo que resume as observações. Na nuvem a home é recriada e hooks não rodam. Solução: Markdown no git + memoria.py (só biblioteca padrão). Rotina no CLAUDE.md.

## 2026-12-05 14:36 · decisao · Revisão de segurança do ECC renomeada para ecc-security-review

O nome security-review colide com o comando nativo /security-review do Claude Code. O agent security-reviewer aponta para o novo nome.

## 2026-12-05 14:36 · decisao · Caveman, I Have ADHD e os modos curtos são opcionais

Só ligam quando o usuário pede. caveman-commit, caveman-review, ultracave e i-have-adhd têm disable-model-invocation: true, então não custam contexto até alguém digitar o comando.

## 2026-12-05 14:36 · pendencia · Medir se o Caveman economiza no uso real

O próprio projeto (docs/HONEST-NUMBERS.md) mostra ganho pequeno quando o CLAUDE.md já pede respostas curtas: cerca de 8% menos saída num teste em pt-BR. Fazer um A/B na mesma tarefa antes de deixar ligado em sessões longas.
