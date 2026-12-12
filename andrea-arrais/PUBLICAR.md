# Publicar em andreaarrais.grupoverticee.com.br

Decisão de 11/12/2026: o site da Andréa Arrais fica no subdomínio `andreaarrais` do domínio **grupoverticee.com.br** (com dois "e", como está no Registro.br). Ele substitui o plano anterior de usar `rodasemvoce.haxiscore.com.br` ([`../metodo-roda/PUBLICAR-HAXISCORE.md`](../metodo-roda/PUBLICAR-HAXISCORE.md) fica só como histórico).

O que vai no ar:

| Endereço | Conteúdo |
|---|---|
| `https://andreaarrais.grupoverticee.com.br/` | Página principal (esta pasta) |
| `https://andreaarrais.grupoverticee.com.br/metodo-roda/` | Landing do plano de 7 dias e página da oferta |
| `https://andreaarrais.grupoverticee.com.br/roda-comigo/` | Página do Roda Comigo |
| `https://andreaarrais.grupoverticee.com.br/roda-comigo/app/` | Protótipo do Roda Comigo |

## Onde o site roda

- **DNS (feito em 11/12):** no Registro.br, zona de `grupoverticee.com.br`, entrada **A** `andreaarrais` → `187.41.118.54`. É o mesmo servidor dos subdomínios `harrais` e `os`. Não mexa nas entradas TXT, CNAME `_domainkey` e MX: são do Brevo (e-mail).
- **Servidor:** o `187.41.118.54` roda o **Coolify**. Conferido em 11/12: o endereço já chega lá e responde "o domínio não está configurado em nenhum recurso do Coolify". O Coolify publica a partir do Git, não de zip.
- **Pasta publicada:** `andrea-arrais/site/`, no branch `claude/stoic-galileo-17nqc9` do repositório público `ouvaiouvoa/bolao-pa2-2026`. Ela é gerada pelo `npm run montar`. Não edite os arquivos de lá à mão.

## Caminho escolhido em 11/12: Netlify

O acesso ao Coolify não estava à mão, então o site vai para o Netlify. Hoje nada está publicado lá.

**Jeito A, sem chave (pelo navegador):**

1. Com o Netlify aberto e logado, entre em `app.netlify.com/drop` e arraste `dist/andreaarrais-site.zip` (ou a pasta `andrea-arrais/site/`).
2. No site criado: **Domain management** → **Add a domain** → `andreaarrais.grupoverticee.com.br`.

**Jeito B, com chave (o Claude publica):**

1. Salve uma chave do Netlify (Personal access token) nos Network secrets do ambiente, para o host `api.netlify.com`.
2. Peça ao Claude para publicar.

**Nos dois casos, no Registro.br:**

1. Apague a entrada `A andreaarrais 187.41.118.54`.
2. Crie um `CNAME andreaarrais` apontando para o endereço `.netlify.app` do site.

O Netlify ativa o https sozinho. Para atualizar depois:

1. Rode `npm run montar`.
2. Suba o zip novo no mesmo site, em **Deploys** (arrastar e soltar).

Para voltar ao Coolify um dia: ponha de volta a entrada `A andreaarrais 187.41.118.54` e siga o passo 1 abaixo.

## 1. Criar o site no Coolify (uma vez)

1. Abra o Coolify, no mesmo painel em que estão o `harrais` e o `os`.
2. Entre num projeto e clique em **+ New** → **Public Repository**.
3. Em Repository URL, cole `https://github.com/ouvaiouvoa/bolao-pa2-2026` e clique em **Check repository**.
4. Preencha:
   - **Branch:** `claude/stoic-galileo-17nqc9`
   - **Build Pack:** **Static**
   - **Base Directory:** `/andrea-arrais/site`
5. Clique em **Continue**. Na configuração do recurso, em **Domains**, coloque `https://andreaarrais.grupoverticee.com.br`. Com o `https://`, o Coolify gera o certificado SSL sozinho.
6. Clique em **Save** e depois em **Deploy**. Espere o status ficar **Running**.

Se a sua versão do Coolify não tiver a opção **Static**, use **Nixpacks**, marque **Is it a static site?** e use `/andrea-arrais/site` como diretório.

## 2. Conferir

- Abra `https://andreaarrais.grupoverticee.com.br/`, toque em "Montar meu plano grátis", responda o plano e copie o resultado.
- Volte e toque em "Experimentar o protótipo".
- O link do direct (`metodo-roda/mensagem-direct.txt`) já aponta para `https://andreaarrais.grupoverticee.com.br/metodo-roda/`.

Desta sessão dá para conferir o endereço: ele está liberado no ambiente "RODA SEM VOCÊ".

## Atualizações

Mudou alguma coisa em qualquer uma das três pastas?

1. Rode `npm run montar` nesta pasta. Ele monta o site, roda todos os testes e só então atualiza `andrea-arrais/site/`.
2. Faça commit e push.
3. No Coolify, clique em **Redeploy**. No Netlify, suba o zip novo em **Deploys**.

## Se um dia sair do Coolify

O `npm run montar` também gera `dist/andreaarrais-site.zip`, com os mesmos arquivos. Ele serve para qualquer hospedagem com gerenciador de arquivos (cPanel, Hostinger): crie o site do subdomínio com pasta própria, extraia o zip nela e troque o IP da entrada A no Registro.br pelo IP da nova hospedagem.

## Métricas

Nenhuma ferramenta de métrica está instalada. Se quiser instalar (GA4, Pixel ou GTM), o código vai no `<head>` dos HTMLs. As respostas do diagnóstico e a conversa do Roda Comigo nunca vão para métricas.
