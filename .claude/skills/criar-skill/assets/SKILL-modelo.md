---
name: nome-da-skill
description: O que a skill faz, em uma frase. Use quando <situação observável>, por exemplo quando o usuário pedir "<frase que ele diria>" ou mencionar <palavras-chave>.
# Campos opcionais do padrão Agent Skills (apague os que não usar):
# license: MIT
# compatibility: Requer python3 e acesso à internet
# metadata:
#   autor: seu-nome
#   versao: "1.0"
# Extensões só do Claude Code (o validador mostra como AVISO, não erro):
# disable-model-invocation: true   # só roda quando o usuário digita /nome-da-skill
# argument-hint: "<arquivo>"
---

# Nome da skill

Uma ou duas frases: para que serve e qual resultado entrega.

## Quando usar

- Situação 1 (o que o usuário pede, em palavras dele).
- Situação 2.
- Quando NÃO usar: <caso parecido que deve ir para outra skill>.

## Passo a passo

1. <primeira ação concreta, com o comando ou arquivo exato>
2. <segunda ação>
3. Confira o resultado: <como saber que deu certo>

## Exemplo

Entrada: "<pedido de exemplo>"

Saída esperada:

```
<resultado de exemplo>
```

## Casos de borda

- <o que fazer quando falta um dado>
- <o que fazer quando o comando falha>

## Arquivos de apoio

- `references/<detalhe>.md`: leia só quando <condição>.
- `scripts/<script>.py`: rode com `python3 .claude/skills/nome-da-skill/scripts/<script>.py <args>`.
