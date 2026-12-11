# Roda Comigo · protótipo

Assistente de IA para gerente de loja. Pensado para quem gerencia sem tempo, com tudo dependendo de você, gente entrando e saindo da equipe e o dia no automático. Funciona numa conversa simples, como num aplicativo de mensagens. É feito com o método da Andréa Arrais (Reconhecer, Organizar, Delegar, Acompanhar).

No ar (depois da publicação): `https://andreaarrais.grupoverticee.com.br/roda-comigo/`. Branch: `claude/stoic-galileo-17nqc9`.

## O que já faz

- **Abrir o turno:** o que não pode falhar hoje, quem cuida e que horas conferir. Gera um resumo e o link para mandar à pessoa no WhatsApp.
- **Anota e solta:** tudo o que a pessoa escreve vira anotação. O assistente pergunta se é pra hoje, pra semana ou pra passar a alguém. Se for pra alguém, prepara o recado no WhatsApp.
- **Fechar o turno:** marca o que foi resolvido, anota o que fica pra amanhã e registra quem fez diferença.
- **Chegou gente nova:** nome, dupla nos primeiros dias e primeira tarefa. Gera o recado para a dupla.
- **Minha lista** e **Minha semana:** a lista por grupo e um resumo dos últimos 7 dias, com o link para o plano gratuito do Método RODA.

## Dois modos

1. **Sem IA (site publicado):** os atalhos funcionam, e o texto solto vira anotação. Nada sai do aparelho: tudo fica no `localStorage` do navegador. O botão da lixeira apaga tudo.
2. **Com a IA do Claude (prévia no claude.ai):** a página pede o recurso `sample`. Quando a pessoa escreve livremente, a mensagem vai para o Claude, que responde em até 3 frases e pode pôr tarefas na lista. A resposta só entra se vier no formato esperado. Se a pessoa recusar, ou se a IA falhar, o texto vira anotação como no modo sem IA. Onde houver o recurso `dictation`, aparece um microfone.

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
npm test        # 32 testes (lógica + navegador)
npm run servir  # http://127.0.0.1:8080/
```

## Cuidados

- O assistente se apresenta como IA, não fala em nome da Andréa e avisa que é protótipo.
- O avatar é o símbolo da roda, não a foto da Andréa, para ninguém achar que conversa com ela.
- Todo texto da pessoa e da IA entra na tela como texto, nunca como HTML.
- O nome "Roda Comigo" ainda não foi consultado no INPI.
