# Andréa Arrais · site principal

Página principal de `andreaarrais.grupoverticee.com.br` e a montagem do site inteiro.

- **Página principal** (esta pasta): quem é Andréa Arrais, com o retrato aprovado, e os trabalhos para quem lidera.
- **Método RODA** (`../metodo-roda/`, vai para `/metodo-roda/`): landing do plano de 7 dias e página da oferta.
- **Roda Comigo** (`../roda-comigo/`, vai para `/roda-comigo/`): protótipo do assistente de IA para gerente de loja.

Branch: `claude/stoic-galileo-17nqc9` do repositório `bolao-pa2-2026`. Nada desta pasta vai para o `main`.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | A página principal. Usa o visual, o retrato, as fontes e o movimento do Método RODA (`metodo-roda/assets/`). |
| `assets/hub.css` | Só os cartões dos trabalhos. |
| `montar.js` | Junta as três pastas, confere referências, roda todos os testes, gera `dist/andreaarrais-site.zip` e atualiza `site/`. |
| `site/` | O site montado, que o Coolify publica (build pack Static). Gerado pelo `npm run montar`: não edite à mão. |
| `tests/site.test.js` | Testes no navegador com o site montado: celular e computador, links, caminho entre as páginas, movimento reduzido e contraste. |
| `PUBLICAR.md` | Passo a passo para pôr no ar: DNS no Registro.br (feito) e site no Coolify do servidor 187.41.118.54. |

## Comandos

```
npm test         # testes da página principal (monta o site numa pasta temporária)
npm run montar   # site completo + testes das três partes + zip + site/
npm run servir   # monta e serve em http://127.0.0.1:8080/
```

## Texto

A página é escrita em primeira pessoa, na voz da Andréa, e só usa o que já está aprovado no projeto:
- o perfil do Instagram (256 colaboradores, bastidor de quem lidera de verdade, @andreaarraiss);
- o "para quem" do Método RODA;
- os números do plano gratuito (5 perguntas, 3 minutos, 7 dias).

Não há preço, prazo, vaga, depoimento nem promessa de resultado. O Roda Comigo aparece como protótipo, com o aviso de que ainda não está no WhatsApp.

## Domínio

O domínio registrado é **grupoverticee.com.br** (com dois "e"), conforme o print do Registro.br enviado em 11/12/2026.
