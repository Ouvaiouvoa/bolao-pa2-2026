# Publicar em andreaarrais.grupoverticee.com.br

Decisão de 11/12/2026: o site da Andréa Arrais fica no subdomínio `andreaarrais` do domínio **grupoverticee.com.br** (com dois "e", como está no Registro.br) e é hospedado na mesma hospedagem do haxiscore. Ele substitui o plano anterior de usar `rodasemvoce.haxiscore.com.br` ([`../metodo-roda/PUBLICAR-HAXISCORE.md`](../metodo-roda/PUBLICAR-HAXISCORE.md) fica só como histórico).

O que vai no ar:

| Endereço | Conteúdo |
|---|---|
| `https://andreaarrais.grupoverticee.com.br/` | Página principal (esta pasta) |
| `https://andreaarrais.grupoverticee.com.br/metodo-roda/` | Landing do plano de 7 dias e página da oferta |
| `https://andreaarrais.grupoverticee.com.br/roda-comigo/` | Protótipo do Roda Comigo |

## 1. Gerar o pacote

```
cd andrea-arrais
npm run montar
```

O comando junta as três pastas em `dist/site/`. Depois confere que todo arquivo citado existe e roda os testes das três partes contra os arquivos montados. Só então gera `dist/andreaarrais-site.zip`. Se algo falhar, o zip não é gerado.

## 2. Criar o site na hospedagem do haxiscore

Na hospedagem, adicione `andreaarrais.grupoverticee.com.br` como um site ou domínio novo, com pasta própria. Sem isso, o servidor não sabe que deve responder por esse endereço.

- **cPanel:** Domínios → Criar um novo domínio → `andreaarrais.grupoverticee.com.br`. Deixe a pasta própria que ele sugere.
- **Hostinger:** Sites → Adicionar site → usar um domínio que já tenho → `andreaarrais.grupoverticee.com.br`.

Anote o **IP do servidor**. No cPanel ele aparece na lateral, em "Endereço IP compartilhado". Na Hostinger fica nos detalhes do site.

## 3. Apontar o subdomínio no Registro.br

1. Entre em registro.br com a conta do titular e abra `grupoverticee.com.br`.
2. Na parte de **DNS**, abra a edição da zona: "Configurar zona DNS" ou "Editar zona".
3. Clique em **Nova entrada**:
   - Tipo: **A**
   - Nome: **andreaarrais** (o resto do endereço o Registro.br completa)
   - Endereço: **o IP do passo 2**
4. Clique em **Adicionar** e depois em **Salvar alterações**. Sem salvar, nada muda.

**Não mexa** nas outras entradas nem em "Alterar servidores DNS". Se a parte de DNS mostrar servidores de outra empresa no lugar da edição da zona, a entrada é criada no painel dessa empresa, com os mesmos dados.

A mudança leva de alguns minutos a algumas horas para valer.

## 4. Enviar os arquivos

1. No Gerenciador de Arquivos, abra a pasta criada para o subdomínio.
2. Apague o `index.php` ou `default.php` padrão, se houver.
3. Envie `andreaarrais-site.zip` e extraia ali mesmo. O `index.html` deve ficar direto na pasta do subdomínio, ao lado das pastas `assets`, `metodo-roda` e `roda-comigo`.
4. Apague o zip depois de extrair.

## 5. Ligar o SSL

Depois que o endereço já abrir, ative o certificado gratuito (Let's Encrypt ou AutoSSL) para `andreaarrais.grupoverticee.com.br` e ligue "Forçar HTTPS".

## 6. Conferir

- Abra `https://andreaarrais.grupoverticee.com.br/`, toque em "Montar meu plano grátis", responda o plano e copie o resultado.
- Volte e toque em "Experimentar o protótipo".
- O link do direct (`metodo-roda/mensagem-direct.txt`) já aponta para `https://andreaarrais.grupoverticee.com.br/metodo-roda/`.

## Atualizações

Mudou alguma coisa em qualquer uma das três pastas? Rode `npm run montar` de novo e substitua os arquivos na hospedagem pelo conteúdo do zip novo.

## Métricas

Nenhuma ferramenta de métrica está instalada. Se quiser instalar (GA4, Pixel ou GTM), o código vai no `<head>` dos HTMLs. As respostas do diagnóstico e a conversa do Roda Comigo nunca vão para métricas.
