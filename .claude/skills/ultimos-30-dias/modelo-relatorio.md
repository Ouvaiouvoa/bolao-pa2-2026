# {TEMA}: o que se falou nos últimos {N} dias

Período: {DATA_INICIO} a {DATA_FIM} | Fontes: {FONTES_OK} | Fontes que falharam: {FONTES_FALHARAM ou "nenhuma"}

## Em uma frase

{O resumo mais importante do mês, em uma ou duas frases.}

## O que está em alta

1. **{Assunto 1}**: {o que aconteceu, por que as pessoas estão falando}. Sinais: {nº de posts/vídeos/notícias, engajamento}. Ex.: [{título}]({link}) ({data}).
2. **{Assunto 2}**: ...
3. **{Assunto 3}**: ...

## Posts e conteúdos que mais engajaram

| # | Fonte | Título (link) | Data | Engajamento | Onde |
|---|---|---|---|---|---|
| 1 | Reddit | [{título}]({link}) | {AAAA-MM-DD} | {pts} pts, {n} coment. | r/{sub} |
| 2 | YouTube | [{título}]({link}) | {AAAA-MM-DD} | {views} views, {curtidas} curtidas | {canal} |
| 3 | Notícia | [{título}]({link}) | {AAAA-MM-DD} | - | {veículo} |

## Opiniões recorrentes

- **A favor / elogios**: {padrão}. Ex.: "{citação curta}" ([fonte]({link do comentário})).
- **Contra / reclamações**: {padrão}. Ex.: "{citação curta}" ([fonte]({link})).
- **Dúvidas frequentes**: {o que as pessoas perguntam}.
- **Divisões**: {onde a comunidade discorda}.

## Oportunidades

- {Lacuna de conteúdo, produto ou atendimento que aparece nas conversas}.
- {Pergunta que ninguém respondeu bem: pauta para vídeo, post ou produto}.
- {Momento: data, evento ou gatilho para agir nas próximas semanas}.

## Limitações desta pesquisa

- {Fontes bloqueadas ou vazias e o que isso pode esconder}.
- {Viés das fontes: Reddit e HN puxam para público jovem/tech; notícias, para o lado da empresa}.
- {Itens sem data confirmada}.

## Como foi feito

Coleta automática gratuita (`coletar.py`: Reddit JSON público, Hacker News/Algolia, YouTube via yt-dlp, Google Notícias RSS) + buscas na web ({consultas usadas}). Nenhuma API paga.
