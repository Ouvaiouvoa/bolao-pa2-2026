# Publicar em rodasemvoce.haxiscore.com.br (histórico)

> **Trocado em 11/12/2026.** O Método RODA agora vai para `https://andreaarrais.grupoverticee.com.br/metodo-roda/`, dentro do site da Andréa Arrais. O passo a passo atual está em [`../andrea-arrais/PUBLICAR.md`](../andrea-arrais/PUBLICAR.md). Este arquivo fica só como registro do plano anterior.

Decisão de 10/12/2026: a landing desta pasta **substitui** o site do ChatGPT em `rodasemvoce.haxiscore.com.br` e fica na mesma hospedagem do `haxiscore.com.br`. O link da mensagem do direct não muda.

## Como está hoje

- `rodasemvoce.haxiscore.com.br` tem um registro **CNAME** apontando para `custom-domains.chatgpt.site`, o site do ChatGPT. Quem abre cai numa tela de login (resposta 401).
- Depois da troca, o site do ChatGPT deixa de abrir nesse endereço.

## 1. Pacote (feito daqui)

`npm run pacote` gera `dist/rodasemvoce-site.zip`: 14 arquivos, cerca de 210 KB. Só entra o que o site usa: `index.html`, `oferta.html`, `config.js` e a pasta `assets/`. Testes, LEIA-ME e a mensagem do direct ficam de fora. Antes de gerar o zip, o script roda os 28 testes servindo só os arquivos do pacote.

## 2. Criar o subdomínio na hospedagem

No painel da hospedagem do `haxiscore.com.br`:

- **Hostinger (hPanel):** Sites → haxiscore.com.br → Domínios → Subdomínios → criar `rodasemvoce`.
- **cPanel:** Domínios → Criar um novo domínio (ou Subdomínios) → `rodasemvoce.haxiscore.com.br`.

Anote a pasta do subdomínio, por exemplo `public_html/rodasemvoce`. Se o painel recusar porque o nome já existe no DNS, faça o passo 3 primeiro e volte.

## 3. Apontar o DNS

Onde o DNS do `haxiscore.com.br` é gerenciado: no painel da hospedagem, se o domínio usa os servidores de nome dela, ou no Registro.br ou na Cloudflare.

1. **Apague** o registro CNAME `rodasemvoce` → `custom-domains.chatgpt.site`.
2. Se existir um registro TXT criado só para verificar o domínio no ChatGPT, pode apagar também.
3. Crie o registro que a hospedagem indicar para o subdomínio. Normalmente é um **A** `rodasemvoce` → o mesmo IP do `haxiscore.com.br`. Em muitos painéis, criar o subdomínio no passo 2 já cria esse registro.
4. Nas configurações do site no ChatGPT, remova o domínio personalizado, se houver essa opção.

A mudança pode levar de alguns minutos a algumas horas para valer em todo lugar.

## 4. Enviar os arquivos

1. Abra o Gerenciador de arquivos na pasta do subdomínio (ex.: `public_html/rodasemvoce`).
2. Apague o que a hospedagem colocou lá, como `default.php` ou `index.php`. Um `index.php` pode abrir no lugar do `index.html`.
3. Envie `rodasemvoce-site.zip` para essa pasta e use **Extrair**.
4. Confira que `index.html`, `oferta.html`, `config.js` e a pasta `assets` ficaram direto na pasta do subdomínio, e não dentro de outra pasta.
5. Apague o `.zip`.

## 5. HTTPS

Depois que o DNS valer:

- **Hostinger:** Segurança → SSL → instalar para `rodasemvoce.haxiscore.com.br`, depois ligar "Forçar HTTPS".
- **cPanel:** Status SSL/TLS → Executar AutoSSL.

## 6. Conferir

Avise no chat: eu abro `https://rodasemvoce.haxiscore.com.br` daqui, confiro cada arquivo e percorro o caminho inteiro no celular e no computador. Para conferir sozinho, use uma aba anônima no celular:

- a foto aparece no topo, com "Andréa Arrais | Gestão sem achismo";
- as cinco perguntas levam ao plano de 7 dias;
- "Mandar pelo WhatsApp" abre o WhatsApp com o plano;
- "Quero conhecer o Método RODA" abre a página que diz que as inscrições ainda não abriram.

## Atualizar depois

A cada mudança, rode `npm run pacote` e repita o passo 4, substituindo os arquivos. Se a mudança não aparecer, limpe o cache da hospedagem (na Hostinger: Desempenho → Cache) e recarregue a página.

## O que esta publicação não liga

- **Venda e lista de interesse:** continuam desligadas. A página do Método RODA diz que as inscrições não abriram até o `config.js` receber os dados oficiais.
- **Métricas:** nenhuma ferramenta de métricas está instalada nas páginas, então nenhum evento sai. Os eventos do funil já estão prontos: para medir, cole o código do GA4, do Meta Pixel ou do Gerenciador de Tags no `<head>` do `index.html` e do `oferta.html`, antes dos scripts do site, e gere o pacote de novo.
