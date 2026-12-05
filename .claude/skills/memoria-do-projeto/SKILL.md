---
name: memoria-do-projeto
description: Memória do projeto versionada no git, em .claude/memoria/ (réplica grátis do Claude-Mem). Use no começo de uma tarefa para ler o que já foi decidido, e no fim de um trabalho relevante para salvar decisões, pendências, próximos passos e lições. Use também quando o usuário perguntar "o que a gente decidiu sobre X?", "onde paramos?", "já resolvemos isso?" ou pedir para lembrar de algo na próxima sessão.
---

# Memória do projeto

Leva o contexto de uma sessão para a próxima. A memória mora no próprio repositório, em
`.claude/memoria/`, e vai junto com os commits. Por isso funciona na nuvem, onde a pasta home é
apagada e os hooks não rodam.

O Claude Code também tem memória própria (o `CLAUDE.md` e a memória automática da conta). Esta
skill é o complemento: fica no git, é visível para quem abre o repositório e é separada por branch.

Comando base (rode da raiz do repositório):

```bash
M=".claude/skills/memoria-do-projeto/scripts/memoria.py"
```

## No começo da tarefa

1. Leia `.claude/memoria/MEMORIA.md` (o índice). É curto: pendências em aberto, tópicos e as
   últimas 15 entradas.
2. Se o pedido toca um tópico listado, busque só o que importa:
   `python3 $M buscar <termo>` e, se precisar do texto inteiro, `python3 $M ver <tópico> -n 5`.
3. Não leia todos os tópicos de uma vez. Índice primeiro, detalhe só quando precisar.

## No fim de um trabalho relevante

Salve o que a próxima sessão precisaria saber e não está óbvio no código:

```bash
python3 $M salvar --topico <tema> --tipo decisao --titulo "Uma linha que alguém buscaria" \
  --texto "Por quê, alternativas descartadas, arquivos envolvidos."
python3 $M salvar --topico <tema> --tipo pendencia --titulo "Pergunta que ficou sem resposta"
python3 $M salvar --topico <tema> --tipo proximo-passo --titulo "Próxima ação concreta"
```

Depois inclua `.claude/memoria/` no commit do trabalho (`git add .claude/memoria`). Se o trabalho
não vai ter commit, faça um commit só da memória, com mensagem curta em português.

Tipos: `decisao`, `pendencia`, `proximo-passo`, `descoberta`, `bug`, `licao`, `estado`, `contexto`.
Acentos e alguns apelidos funcionam (`decisão`, `pendência`, `lição`, `proximo`).

Quando uma pendência ou próximo passo for resolvido:
`python3 $M resolver "trecho do título" --nota "como foi resolvido"`.

Outros comandos: `listar [--tipo T] [-n N]`, `abertas`, `topicos`, `indice` (regera o índice se
alguém editou um tópico à mão). Ajuda: `python3 $M --help`.

## O que salvar (e o que não salvar)

Salve:
- decisões e o motivo (o "porquê" some primeiro);
- perguntas em aberto e próximos passos;
- tentativas que falharam e por quê, para a próxima sessão não repetir;
- preferências que o usuário declarou durante o trabalho.

Não salve:
- o que o `git log` ou o próprio código já dizem;
- conversa, rascunho ou resumo genérico da sessão;
- segredos. O script recusa chaves, tokens e senhas. Trechos dentro de `<private>...</private>`
  são trocados por `[trecho privado removido]` antes de gravar.

Uma entrada boa tem título de uma linha e texto de 1 a 5 linhas. Prefira várias entradas pequenas a
uma grande. Tópicos são nomes curtos de tema (`ranking`, `layout`, `squad-escritorio`); o padrão é
`geral`.

## Passagem de bastão (sessão longa ou troca de sessão)

Antes de compactar o contexto ou encerrar uma sessão longa, grave uma entrada `estado` com: objetivo,
o que já funciona, o que está quebrado (erro exato), tentativas que falharam e por quê, e os próximos
passos numerados. A próxima sessão começa lendo o índice e esse `estado`.

## Formato dos arquivos

- `.claude/memoria/MEMORIA.md`: índice gerado pelo script. Não edite à mão.
- `.claude/memoria/<tópico>.md`: uma entrada por bloco, a mais nova no fim:

```markdown
## 2026-12-05 14:31 · decisao · Desempate do ranking por J3 e depois J2

Pedido do usuário. Regra aplicada no dashboard-bolao.html.
```

Editar um tópico à mão é permitido (corrigir um texto, por exemplo). Depois rode `indice`.

## De onde veio

Inspirada no Claude-Mem (thedotmack/claude-mem, Apache-2.0): índice compacto primeiro, detalhes só
quando precisa, tipos de observação (decisão, bug, descoberta) e a etiqueta `<private>`. O original
usa um worker em segundo plano (Bun), banco SQLite/Chroma na pasta home, hooks e um modelo que
resume as observações (o observador pago tem período de teste). Nada disso funciona num container
de nuvem que é recriado a cada sessão, então esta réplica troca tudo por Markdown no git e um
script Python sem dependências.
