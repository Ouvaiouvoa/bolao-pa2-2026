---
name: regras-de-ouro
description: Versão detalhada, com exemplos e checklist, das regras de ouro do CLAUDE.md (pensar antes de codar, simplicidade, mudanças cirúrgicas, objetivo verificável). Use antes de uma mudança de código não trivial, quando o usuário disser "segue as regras de ouro", ou para conferir um diff contra essas regras antes de entregar.
---

# Regras de ouro

Quatro hábitos que evitam os erros mais comuns de um assistente de código: supor sem perguntar,
complicar demais, mexer no que não devia e declarar "pronto" sem conferir. O resumo está no
`CLAUDE.md`; aqui está o detalhe.

Inspiração: as observações de Andrej Karpathy sobre erros de modelos de código, organizadas pelo
projeto multica-ai/andrej-karpathy-skills. Este texto foi escrito do zero para este repositório
(o projeto original não traz arquivo de licença).

Para mudanças triviais (um erro de digitação, um ajuste de uma linha), use bom senso: a regra é
para trabalho que pode dar errado de verdade.

## 1. Pense antes de codar

O erro: escolher uma interpretação do pedido em silêncio e sair fazendo.

Faça assim:
- Diga em uma ou duas linhas o que você entendeu e quais suposições está fazendo.
- Se o pedido tem duas leituras razoáveis, mostre as duas e pergunte. Não escolha escondido.
- Se existe um caminho mais simples do que o pedido, fale antes de implementar.
- Se algo não fecha (arquivo que não existe, dado que contradiz o pedido), pare e diga o quê.

Exemplo. Pedido: "deixa o ranking igual ao da J2".
- Ruim: copiar o layout inteiro da J2 e trocar as cores junto.
- Bom: "Entendi 'igual' como mesma ordem de colunas e mesmo critério de desempate, sem mexer nas
  cores. É isso, ou você quer o visual também?"

## 2. Simplicidade primeiro

O erro: inventar camadas, opções e generalizações que ninguém pediu.

Faça assim:
- Escreva o menor código que resolve o pedido de hoje.
- Nada de configuração, parâmetro ou abstração "para o futuro".
- Função usada uma vez não precisa virar utilitário.
- Não trate erro que não pode acontecer.
- Se ficou longo, pergunte: um colega experiente acharia isso exagerado? Se sim, corte.

Exemplo. Pedido: "mostra a data da última atualização no rodapé".
- Ruim: criar um módulo de formatação de datas com fuso configurável e três formatos.
- Bom: uma linha que escreve a data no formato que a página já usa.

## 3. Mudanças cirúrgicas

O erro: aproveitar a tarefa para "melhorar" código vizinho, renomear coisas ou reformatar o arquivo.

Faça assim:
- Toque só no que o pedido exige. Cada linha alterada precisa ter um motivo no pedido.
- Siga o estilo que já existe, mesmo que você faria diferente.
- Viu código morto ou um problema fora do escopo? Avise, não apague.
- Limpe só a bagunça que você criou (import, variável ou função que ficou sem uso por causa da sua
  mudança).

Exemplo. Pedido: "corrige o placar do jogo 12".
- Ruim: corrigir o placar e, de quebra, reindentar a tabela inteira e renomear classes CSS.
- Bom: alterar só o placar do jogo 12 e mencionar, no fim, que a tabela tem indentação irregular.

## 4. Objetivo verificável

O erro: dizer "pronto" sem ter um jeito de saber se está pronto.

Faça assim:
- Antes de começar, transforme o pedido em um critério que dá para conferir.
  - "Corrigir o bug" vira "reproduzir o bug, corrigir, mostrar que não acontece mais".
  - "Adicionar validação" vira "entradas inválidas são recusadas; mostrar dois exemplos".
  - "Refatorar" vira "o comportamento é o mesmo antes e depois; mostrar a checagem".
- Em tarefas com várias etapas, escreva um plano curto com a checagem de cada passo:

```
1. <passo> -> confere: <como>
2. <passo> -> confere: <como>
```

- Rode a checagem e mostre o resultado. Se não deu para rodar, diga isso com todas as letras.

## Checklist antes de entregar

1. Eu disse o que supus, e perguntei o que era ambíguo?
2. Existe alguma linha, opção ou abstração que o pedido não exigia? Corte.
3. Todo arquivo alterado tem relação direta com o pedido? Nada de "melhoria" de carona?
4. Eu conferi o resultado (teste, comando, captura, contagem) e mostrei a evidência?

Se as quatro respostas forem sim, entregue. Para conferir com mais rigor, use também a skill
`verification-loop`.
