# Roda Comigo · protótipo

Assistente de IA para gerente de loja. Pensado para quem gerencia sem tempo, com tudo dependendo de você, gente entrando e saindo da equipe e o dia no automático. Funciona numa conversa simples, como num aplicativo de mensagens. É feito com o método da Andréa Arrais (Reconhecer, Organizar, Delegar, Acompanhar).

No ar (depois da publicação):
- página do produto: `https://andreaarrais.grupoverticee.com.br/roda-comigo/` (pasta `landing/`);
- protótipo: `https://andreaarrais.grupoverticee.com.br/roda-comigo/app/` (esta pasta).

Branch: `claude/stoic-galileo-17nqc9`.

## Página do produto (`landing/`)

Desde 12/12/2026 o botão "Conhecer o Roda Comigo" da página principal leva a uma página só do produto. Ela mostra:
- o que ele faz, com exemplos de frases;
- os lembretes;
- o dia do primeiro café ao fechamento;
- "A conta": o simulador de ganho, em três partes. Primeiro, o crescimento da loja no ritmo das grandes redes de farmácia (13,8%, Abrafarma). Depois, os minutos por dia lembrando compromisso e cobrando a equipe, os dias, o valor da hora e quanto a pessoa quer deixar com o assistente. Por fim, quanto as horas que voltam rendem no salão, com 12% de conversão de exemplo. O código é o `metodo-roda/assets/simulador.js`;
- o combinado claro: protótipo grátis, sem cadastro, conversa só no aparelho, ainda não está no WhatsApp e sem data para isso.

Os dois celulares da página são prints reais do protótipo (`landing/assets/tela-agenda.webp` e `tela-lembrete.webp`), com a legenda "Tela real do protótipo.". O botão "Experimentar o protótipo" abre `app/`, e o protótipo tem o link "Voltar para a página do Roda Comigo".

A página usa o visual e o movimento do Método RODA (`../metodo-roda/assets/`), por isso só funciona dentro do site montado (`npm run montar` na pasta `andrea-arrais`). Os testes dela ficam em `andrea-arrais/tests/site.test.js`.

## Conversa livre, como um assistente de WhatsApp

A pessoa escreve do jeito que fala, sem menu, e o assistente entende e faz. Os botões só aparecem quando a resposta pede um toque; o menu completo fica no botão ao lado do campo.

| A pessoa escreve | O assistente faz |
|---|---|
| "reunião com o fornecedor amanhã às 15h" | Marca na agenda e avisa na hora. |
| "me lembra de ligar pro banco daqui 2 horas" | Marca o lembrete. Sem dia nem hora, pergunta quando. |
| "conferir o estoque sexta" | Anota para sexta. |
| "pede pra Ana conferir o estoque", "a Bia fica com a vitrine" | Passa para a pessoa e prepara o recado no WhatsApp. |
| "fiz a vitrine", "liguei pro João", "feito" | Acha o item pelas palavras (ou o lembrete que acabou de tocar) e marca como feito. |
| "adia a reunião pra segunda às 10h", "às 17h", "deixa pra amanhã" | Muda o dia ou a hora (as duas últimas valem para o item de que se acabou de falar). |
| "desmarca a reunião" | Tira da agenda, com botão de desfazer. |
| "o que tenho hoje?", "e amanhã?", "minha agenda" | Mostra o dia: agenda, lista e o que está com a equipe. |
| "bom dia" | Mostra o resumo do dia. |
| "valeu", "ok" | Responde, sem virar anotação. |

Entende datas e horas do jeito que se fala: "amanhã", "depois de amanhã", "na sexta", "próxima segunda", "dia 15", "15/12", "20 de dezembro", "semana que vem", "daqui a 2 horas", "daqui meia hora", "às 15h", "às 3 da tarde", "às 10 e meia", "meio-dia", "de manhã", "à noite", "no fim da tarde".

Para uma loja, "às 3" vira 15h. "A segunda via", "as 3 caixas" e "chegou tarde" não viram data.

**Lembretes:**
- Na hora marcada, o lembrete aparece na conversa, com os botões Feito, Daqui 15 min, Daqui 1 hora e Amanhã. Com a aba em segundo plano, o título da aba mostra o aviso.
- O que passou da hora com a página fechada aparece ao abrir.
- Limite honesto: o aviso só toca com a página aberta. Por isso, cada compromisso traz o botão "Pôr na Agenda Google", que já vem preenchido. Com ele, o celular avisa mesmo bloqueado.

**Resumo do dia:** no primeiro acesso do dia, mostra a agenda, a lista de hoje e o que está com a equipe. Depois vem o que pede atenção.

## O que já faz

- **Abrir o turno:** o que não pode falhar hoje, quem cuida e que horas conferir. A hora de conferir vira lembrete. Gera um resumo e o link para mandar à pessoa no WhatsApp.
- **Anota e solta:** o que não tem dia vai na hora para a lista de hoje, com botões para mudar (Amanhã, Essa semana, Pôr horário, Passar pra alguém). Escrever logo depois "deixa pra essa semana" ou "pra Bia" também ajusta.
- **Fechar o turno:** marca o que foi resolvido (lista e agenda do dia), anota o que fica pra amanhã e registra quem fez diferença. Monta o resumo do fechamento pronto para mandar no WhatsApp. O que fica pra amanhã só entra na lista de hoje no dia seguinte.
- **Chegou gente nova:** nome, dupla nos primeiros dias e primeira tarefa. Gera o recado para a dupla. Quem chegou e a dupla entram na equipe.
- **Minha equipe:** quem recebe uma tarefa entra na equipe sozinho. Para cada pessoa aparecem as tarefas abertas, as que estão sem retorno há 2 dias ou mais e a sobrecarga (mais de 3 abertas). Dá para salvar o WhatsApp de cada pessoa: os recados passam a abrir direto na conversa com ela. Ao passar uma tarefa, os atalhos mostram primeiro quem está com menos coisa.
- **Pede atenção:** ao voltar, o assistente começa pelo que pede atenção, com o nível escrito ("Urgente" ou "Atenção"):
  - coisas de hoje que vêm de dias anteriores;
  - tarefas sem retorno;
  - pessoa sobrecarregada;
  - coisas da semana paradas há 7 dias;
  - turno que ainda não foi aberto.
  
  Cada aviso tem um atalho.
- **Cobrar retorno (Acompanhar):** uma mensagem só para a pessoa, com tudo o que está aberto com ela, e atalhos para marcar o que já voltou.
- **Minha lista** e **Minha semana:**
  - a lista vem por grupo e diz há quanto tempo cada coisa espera;
  - a semana compara com a anterior em palavras ("2 a mais que na semana anterior"), não só pela cor;
  - a semana traz o link para o plano gratuito do Método RODA.
- **Ler planilha (HAXIS Grid + Roda Comigo):** a pessoa toca em "Ler planilha" (ou escreve "ler planilha") e escolhe um arquivo .xlsx ou .csv. Em segundos aparece:
  - o painel do indicador por loja, pessoa ou setor: média, quantos estão acima, do 1º ao último e uma barra por nome, com "melhor" ou "pior que a média" escrito (e lido pelo leitor de tela), não só na cor;
  - a orientação, com as regras de leitura do HAXIS Grid: a referência, quem puxa o resultado para baixo, o ganho mais rápido (quem está logo abaixo da média), o quanto o resultado é parelho, quanto a média sobe se quem está abaixo chegar nela (porcentagem) ou quanto os 20% do topo somam (valores);
  - as ações, que viram tarefa na hora: "Entender o que trava" (hoje), "Acompanhar" e "Ver o que faz diferente e levar para o resto" (essa semana). Depois dá para passar a tarefa para alguém da equipe, com o recado do WhatsApp;
  - "Resumo pro WhatsApp", "Ver" outro indicador da planilha e "Aqui menor é melhor" para indicadores como ruptura e atraso (já reconhecidos pelo nome).

  Na próxima planilha do mesmo indicador, o assistente compara com a anterior ("0,4 pp a menos que na leitura de 11/12" e quantos melhoraram). A planilha é lida no aparelho e não sai dele; da leitura, só fica guardado o resumo (nome e valor de cada um, até 60 nomes e 20 leituras). Até 8 MB e 2.000 linhas. O Excel antigo (.xls) não é lido: a pessoa recebe o pedido para salvar como .xlsx ou .csv. A página do Método leva direto para cá pelo botão "Testar com a minha planilha" (`app/#planilha`).
- **Separador de dia** na conversa (Hoje, Ontem, a data), como nos aplicativos de mensagem.

## O que veio dos sistemas da HAXIS

Padrões de três sistemas já construídos, reescritos para este protótipo. Nenhum dado, contato, domínio ou preço da HAXIS foi trazido.

- **Zaxi, o chat de anúncio da HAXIS:**
  - a validação do WhatsApp (DDD válido, celular com 9, +55 opcional, internacional com +);
  - a limpeza de caracteres invisíveis e de controle no texto;
  - o link `wa.me` com o número e a mensagem pronta;
  - o resumo pronto para mandar.
- **Cérebro Vértice, o cockpit HAXIS:**
  - o radar de riscos, ordenado por gravidade e com uma ação para cada risco;
  - a carga por pessoa, com o limite e quem está mais livre;
  - o número com contexto, com o sentido escrito;
  - a regra de que todo estado tem palavra, não só cor.
- **HAXIS Grid, o painel de planilha da HAXIS** (a aba "Analisar planilha" do HAXIS Campo; cópia do `grid.html` no Drive):
  - as regras de "Insights & Ações Prioritárias": panorama, referência, quem puxa para baixo, oportunidade no pelotão de baixo, Pareto dos 20% e quick win;
  - a medida de consistência (coeficiente de variação: abaixo de 0,10 é parelho, abaixo de 0,25 é moderado);
  - média por nome para porcentagem, soma para valores, e linha de total fora da conta.

  O Grid completo (gráficos, exportar PDF, PPTX e imagem, contas e planos) continua sendo um sistema separado. O Roda Comigo não manda nada para ele nem recebe dele: lê a planilha com as mesmas regras e faz a parte da ação.

Além disso, botões e atalhos têm alvo de toque de pelo menos 44 px.

## Dois modos

1. **Sem IA (site publicado):** a conversa livre da tabela acima funciona sem IA. Tudo é entendido no próprio aparelho. Pergunta aberta ("como motivo a equipe?") recebe um aviso honesto de que, sem IA, o assistente ainda não responde, com a opção de anotar.
   - Nada sai do aparelho: tudo fica no `localStorage` do navegador, inclusive a agenda e os números de WhatsApp da equipe.
   - Os links (WhatsApp e Agenda Google) só abrem se a pessoa tocar.
   - O botão da lixeira apaga tudo.
2. **Com a IA do Claude (prévia no claude.ai):** a página pede o recurso `sample`.
   - Pedidos claros (agenda, feito, adiar, delegar) continuam sendo entendidos no aparelho. Conversa e perguntas vão para o Claude, que responde em até 3 frases e pode pôr tarefas na lista e na agenda.
   - Dia e hora só entram se a pessoa disse e se forem datas válidas.
   - A IA recebe a lista, a agenda e os primeiros nomes da equipe, nunca os números.
   - Se a pessoa recusar, ou se a IA falhar, vale a resposta do modo sem IA.
   - Onde houver o recurso `dictation`, aparece um microfone.

## O que ainda não faz: morar no WhatsApp (fase 2)

O protótipo conversa como um assistente de WhatsApp, mas mora numa página. Para virar um número de WhatsApp que atende 24 horas e manda o lembrete mesmo com tudo fechado, o motor já está pronto para ser reaproveitado:
- `assets/conversa.js` não depende de tela;
- um servidor guarda a memória de cada número;
- a cada mensagem, o servidor chama `responder()`;
- a cada minuto, chama `lembrar()` e manda o que sair.

O que falta, e nada disso está contratado ou configurado:
- **Número e conexão:** um número de WhatsApp Business ligado à API oficial da Meta, ou ao atendimento 24/7 que a HAXIS já opera (confirmar por qual conexão ele funciona).
  - Na API oficial, mensagem que a empresa manda fora da janela de 24 horas da última mensagem do cliente precisa de modelo aprovado pela Meta. Os lembretes caem nesse caso.
- **Servidor:** um servidor com banco de dados por número e o agendador dos lembretes.
- **Áudio:** transcrição de áudio (uma chave de IA), para quem prefere falar.
- **IA:** uma chave de IA para as perguntas abertas.
- **Custos:** por conversa (Meta) e de IA.
- **LGPD:** consentimento, comando para apagar os dados e cuidado com os nomes e números da equipe.
- **Venda:** o checkout da assinatura e a oferta aprovada.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | A tela da conversa. |
| `assets/conversa.js` | A lógica da conversa, sem tela (testável no Node). |
| `assets/planilha.js` | Lê .xlsx (sem biblioteca: abre o zip e o XML no próprio navegador) e .csv (acha o separador, aceita UTF-8 e Windows-1252). Testável no Node. |
| `assets/app.js` | Tela, armazenamento no aparelho, lembretes com a página aberta, IA e ditado quando existem. |
| `assets/comigo.css` | Visual (preto, creme e verde #00C87A, fonte do aparelho). |
| `tests/` | Testes da lógica e da tela, e a lista de arquivos que vão para o ar. |
| `tests/planilhas/` | Planilhas de exemplo dos testes, com lojas e números inventados: .xlsx com título, linha de total e segunda aba; .xlsx sem compressão; .csv do Excel no Windows. |
| `landing/index.html` | A página do produto. |
| `landing/assets/landing.css` | O que a página do produto tem a mais que o visual do Método RODA. |
| `landing/assets/tela-*.webp` | Os prints reais do protótipo usados nos celulares. |
| `landing/arquivos.js` | Lista dos arquivos da página do produto que vão para o ar. |

```
npm test        # 88 testes (62 da conversa + 5 da leitura de planilha + 21 no navegador)
npm run servir  # http://127.0.0.1:8080/
```

## Cuidados

- O assistente se apresenta como IA, não fala em nome da Andréa e avisa que é protótipo.
- O avatar é o símbolo da roda, não a foto da Andréa, para ninguém achar que conversa com ela.
- Todo texto da pessoa e da IA entra na tela como texto, nunca como HTML.
- Os números de WhatsApp da equipe ficam só no aparelho. Salve o de alguém só se a pessoa concordar.
- A planilha não sai do aparelho. O teste confere que nenhuma requisição sai da página durante a leitura e que o `localStorage` guarda só o resumo, nunca a planilha.
- O nome "Roda Comigo" ainda não foi consultado no INPI.
