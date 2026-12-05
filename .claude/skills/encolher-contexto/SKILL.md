---
name: encolher-contexto
description: "Encolhe arquivos grandes (logs, JSON, JSONL, CSV, texto longo) antes de abrir, para não gastar a janela de contexto. Use SEMPRE antes de ler um arquivo com mais de ~2.000 linhas ou ~200 KB, uma saída de comando enorme, um dump de API ou um log de erro gigante; e quando o usuário pedir 'resume esse log', 'o que tem nesse JSON', 'olha esse CSV grande'. Grátis, local, só Python 3 padrão (réplica gratuita da ideia do Headroom)."
---

# encolher-contexto: encolha antes de ler

Ler um arquivo grande inteiro enche o contexto de linhas repetidas e quase
não sobra espaço para pensar. Esta skill roda um script local que devolve um
resumo fiel: o que se repete vira contador, o que é erro fica, listas grandes
viram amostra com contagem.

## Quando usar

- Antes de `Read` em arquivo com mais de ~2.000 linhas ou ~200 KB
  (confira com `wc -lc ARQUIVO`).
- Logs de build, de servidor, de testes; respostas JSON de API; exports CSV;
  dumps JSONL; transcrições ou documentos longos.
- Saída de comando enorme: mande para um arquivo e encolha
  (`comando > /tmp/saida.txt 2>&1`, depois encolha `/tmp/saida.txt`).

Não use para código-fonte que você vai editar: aí leia o trecho exato.

## Como usar

```bash
python3 "${CLAUDE_PROJECT_DIR:-.}/.claude/skills/encolher-contexto/scripts/encolher.py" CAMINHO/DO/ARQUIVO
```

Opções úteis:

| Opção | Para quê |
|---|---|
| `--orcamento 300` | máximo aproximado de linhas no resumo (padrão 300) |
| `--manter 'REGEX'` | linhas que casam ficam sempre (ex.: `'pedido 123|user=ana'`) |
| `--tipo log\|json\|jsonl\|csv\|texto` | força o tipo se a detecção errar |
| `--itens 3` | quantos itens mostrar por lista JSON / linhas iniciais do CSV |
| `--max-texto 300` | corta strings longas dentro de JSON/CSV |
| `--saida /tmp/resumo.txt` | grava o resumo em arquivo |
| `-` no lugar do arquivo | lê da entrada padrão (`comando \| python3 .../encolher.py -`) |

O que sai, por tipo:

- **log/texto**: linhas iguais seguidas viram `[repetida Nx]`; linhas que só
  mudam números, datas, ids ou IPs são agrupadas (`[... mais N linhas com o
  mesmo formato: ...]`); stack traces (Java, Python, JS, Go) ficam com começo e
  fim, e os repetidos aparecem como `[stack trace #1 de novo]`; todas as linhas
  de erro/aviso do meio são mantidas; o resto do meio é cortado com contagem.
- **json/jsonl**: esquema (chaves, tipos, tamanho das listas, campos que
  faltam em parte dos itens), mínimo/máximo/média dos campos numéricos e uma
  amostra com os primeiros itens + o último de cada lista.
- **csv/tsv**: separador, total de linhas, por coluna (preenchidos, distintos,
  mín/máx/média se numérica, valores mais comuns) e amostra de linhas do
  começo, meio e fim.

## Passo a passo recomendado

1. Meça: `wc -lc ARQUIVO`. Se for pequeno, leia direto.
2. Encolha com o comando acima e leia o resumo.
3. Precisa de um detalhe? Vá cirúrgico no original: `grep -n 'termo' ARQUIVO`
   e depois `Read` com `offset`/`limit` só naquele trecho. Para JSON, um
   `python3 -c` que imprime só o campo desejado.
4. Ao responder, diga que o arquivo foi resumido e o que foi omitido
   (o cabeçalho do resumo traz as contagens).

## Limites

- A contagem de tokens é estimativa (caracteres / 4).
- JSON muito grande é carregado inteiro na memória (ok até algumas centenas de MB).
- Não "entende" o conteúdo: agrupa por formato. Se o detalhe que importa é um
  número que varia, use `--manter` ou vá ao original com `grep`.

## Modo turbo opcional (Headroom)

Se o usuário quiser compressão de contexto dentro de um app que chama LLM,
use a skill `headroom` (biblioteca `headroom-ai`, grátis, sem chave). Para
este uso aqui (ler arquivos grandes no Claude Code) o script acima basta.
