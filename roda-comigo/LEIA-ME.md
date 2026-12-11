# Roda Comigo · protótipo

Assistente de IA para gerente de loja. Pensado para quem gerencia sem tempo, com tudo dependendo de você, gente entrando e saindo da equipe e o dia no automático. Funciona numa conversa simples, como num aplicativo de mensagens. É feito com o método da Andréa Arrais (Reconhecer, Organizar, Delegar, Acompanhar).

No ar (depois da publicação): `https://andreaarrais.grupoverticee.com.br/roda-comigo/`. Branch: `claude/stoic-galileo-17nqc9`.

## O que já faz

- **Abrir o turno:** o que não pode falhar hoje, quem cuida e que horas conferir. Gera um resumo e o link para mandar à pessoa no WhatsApp.
- **Anota e solta:** tudo o que a pessoa escreve vira anotação. O assistente pergunta se é pra hoje, pra semana ou pra passar a alguém. Se for pra alguém, prepara o recado no WhatsApp.
- **Fechar o turno:** marca o que foi resolvido, anota o que fica pra amanhã e registra quem fez diferença. Monta o resumo do fechamento pronto para mandar no WhatsApp. O que fica pra amanhã só entra na lista de hoje no dia seguinte.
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
- **Separador de dia** na conversa (Hoje, Ontem, a data), como nos aplicativos de mensagem.

## O que veio dos sistemas da HAXIS

Padrões de dois sistemas já construídos, reescritos para este protótipo. Nenhum dado, marca, contato ou preço da HAXIS foi trazido.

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

Além disso, botões e atalhos têm alvo de toque de pelo menos 44 px.

## Dois modos

1. **Sem IA (site publicado):** os atalhos funcionam, e o texto solto vira anotação. Nada sai do aparelho: tudo fica no `localStorage` do navegador, inclusive os números de WhatsApp da equipe. O botão da lixeira apaga tudo.
2. **Com a IA do Claude (prévia no claude.ai):** a página pede o recurso `sample`. Quando a pessoa escreve livremente, a mensagem vai para o Claude, que responde em até 3 frases e pode pôr tarefas na lista. A IA recebe a lista e os primeiros nomes da equipe, nunca os números. A resposta só entra se vier no formato esperado. Se a pessoa recusar, ou se a IA falhar, o texto vira anotação como no modo sem IA. Onde houver o recurso `dictation`, aparece um microfone.

## O que ainda não faz (fase 2)

Lembrete na hora marcada e conversa 24 horas pelo WhatsApp de verdade. Para isso é preciso:
- a API oficial do WhatsApp Business (Meta);
- um servidor que receba as mensagens;
- uma chave de IA;
- um banco de dados por cliente;
- o agendador de lembretes;
- os custos por conversa e de IA;
- os cuidados da LGPD com os dados da equipe;
- o checkout da assinatura.

Nada disso está contratado ou configurado.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | A tela da conversa. |
| `assets/conversa.js` | A lógica da conversa, sem tela (testável no Node). |
| `assets/app.js` | Tela, armazenamento no aparelho, IA e ditado quando existem. |
| `assets/comigo.css` | Visual (preto, creme e verde #00C87A, fonte do aparelho). |
| `tests/` | Testes da lógica e da tela, e a lista de arquivos que vão para o ar. |

```
npm test        # 53 testes (37 da lógica + 16 no navegador)
npm run servir  # http://127.0.0.1:8080/
```

## Cuidados

- O assistente se apresenta como IA, não fala em nome da Andréa e avisa que é protótipo.
- O avatar é o símbolo da roda, não a foto da Andréa, para ninguém achar que conversa com ela.
- Todo texto da pessoa e da IA entra na tela como texto, nunca como HTML.
- Os números de WhatsApp da equipe ficam só no aparelho. Salve o de alguém só se a pessoa concordar.
- O nome "Roda Comigo" ainda não foi consultado no INPI.
