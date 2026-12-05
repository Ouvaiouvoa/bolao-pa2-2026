# Time 5: Escritório

Este branch é o **Time de Escritório**: "mantém o Claude afiado". O Claude lembra mais e gasta menos.
O manual completo está em `.claude/squad/README.md`; créditos e licenças em `.claude/squad/CREDITOS.md`.

Os arquivos do bolão (`*.html`, `.github/`, `.nojekyll`, `SQUADS.md`) pertencem ao projeto principal,
publicado a partir do `main`. Não mexa neles a menos que o usuário peça.

## Responda primeiro, detalhe depois

A primeira linha da resposta é a resposta (ou a próxima ação). Explicação vem depois, só se ajudar.
Sem introdução, sem recapitular, sem "espero ter ajudado".

## Regras de ouro

Inspiradas nas observações de Andrej Karpathy sobre erros de modelos de código. Detalhes e exemplos:
skill `regras-de-ouro`. Em tarefas triviais, use bom senso.

1. **Pense antes de codar.** Diga o que entendeu e o que está supondo. Pedido ambíguo: mostre as
   leituras possíveis e pergunte. Existe caminho mais simples? Fale antes de fazer.
2. **Simplicidade primeiro.** O menor código que resolve o pedido de hoje. Nada de opção,
   abstração ou tratamento de erro "para o futuro".
3. **Mudanças cirúrgicas.** Toque só no que o pedido exige e siga o estilo existente. Viu outro
   problema? Avise, não conserte de carona. Limpe só o que a sua mudança deixou sem uso.
4. **Objetivo verificável.** Transforme o pedido em algo que dá para conferir, confira e mostre a
   evidência. Se não deu para conferir, diga.

## Memória (toda sessão)

1. **Ao começar:** leia `.claude/memoria/MEMORIA.md`. Se o pedido toca um tópico listado, busque o
   detalhe com `python3 .claude/skills/memoria-do-projeto/scripts/memoria.py buscar <termo>`.
2. **Ao terminar um trabalho relevante:** salve decisões, pendências e próximos passos com
   `memoria.py salvar --topico <tema> --tipo <decisao|pendencia|proximo-passo|licao> --titulo "..."`
   e inclua `.claude/memoria/` no commit. Nunca grave segredos.

A memória automática do Claude Code continua valendo; esta é a parte versionada no git, por branch.

## Segurança e verificação (ECC)

- Antes de commitar código: nada de segredo no código, entrada do usuário validada, erros sem dados
  sensíveis. Achou um problema de segurança? Pare, avise e corrija o que for crítico primeiro.
- Código com login, entrada do usuário, API ou dados sensíveis: skill `ecc-security-review` ou o
  agent `security-reviewer`.
- Mudou `.claude/` (skills, agents, settings, hooks, MCP): skill `security-scan` (AgentShield, grátis).
- Antes de dizer "pronto" numa mudança grande ou de abrir PR: skill `verification-loop`; revisão
  independente com o agent `code-reviewer`.
- Sessão longa ou troca de fase: skill `strategic-compact` (salve o estado na memória antes de compactar).
- Resolveu algo difícil que vai se repetir: `/learn` vira skill do projeto; lição pequena vai para a memória.

## Quem chamar

| Membro | Papel no carrossel | Use |
|---|---|---|
| ECC (Everything Claude Code) | Operações: revisão completa de skills, memória e segurança | skills `ecc-security-review`, `security-scan`, `verification-loop`, `strategic-compact`; agents `code-reviewer`, `security-reviewer`; comando `/learn` |
| Karpathy Skills | Guarda regras: um arquivo de regras que conserta maus hábitos | as regras de ouro acima; skill `regras-de-ouro` (réplica com palavras próprias) |
| Caveman | Economiza: respostas curtas pro seu limite durar | só se o usuário pedir: `/caveman` (ou "seja breve"), `/ultracave`, `/caveman-commit`, `/caveman-review`; desliga com "modo normal" |
| Claude-Mem | Memória: leva a sua última conversa pra próxima | skill `memoria-do-projeto` (réplica grátis, memória em `.claude/memoria/`) |
| I Have ADHD | Fala direto: responde primeiro. Toda vez. | princípio "responda primeiro" acima; modo completo com `/i-have-adhd` (desliga com "stop adhd mode") |
| Agent Skills | Manual: o guia pra construir as suas próprias skills | skill `criar-skill` (modelo, especificação e validador) |

Caveman e I Have ADHD são opcionais: não ligue por conta própria.

## Ferramentas

Tudo grátis. Instale quando for usar (pode rodar de novo, o que já existe é pulado):

```bash
bash .claude/squad/instalar.sh --tudo        # ou: skills-ref | agentshield | memoria
bash .claude/squad/instalar.sh --status
```

Validar skills: `python3 .claude/skills/criar-skill/scripts/validar.py`.
