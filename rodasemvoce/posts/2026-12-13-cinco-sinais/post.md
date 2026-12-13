# 5 sinais de que a operação só roda contigo

Carrossel de 8 slides. Postar no domingo, 13/12/2026, às 20h30 (horário de Belém).

## Texto dos slides

O texto é da Andréa. Mudança feita: no slide 5, "e depois apaga" virou "e depois apagas", para seguir a conjugação do "tu" do resto do post. As quebras de linha seguem o original.

| Slide | Selo | Título (grande) | Texto de apoio |
|---|---|---|---|
| 1 | | A tua loja só funciona **contigo?** | 5 sinais de que a operação depende de ti. |
| 2 | Sinal 1 de 5 | Tudo passa **por ti.** | O caixa trava, o fornecedor liga, o cliente reclama — / e ninguém decide sem ti. |
| 3 | Sinal 2 de 5 | Tu sais um dia e o telefone **não para.** | Se um dia fora vira caos, não é falta de gente. / É falta de rotina. |
| 4 | Sinal 3 de 5 | A equipe pergunta o que **já foi combinado.** | Sem processo escrito, cada dia começa do zero — / e começa contigo. |
| 5 | Sinal 4 de 5 | Tu decides no **achismo.** | Sem dado na mão, tu resolves no feeling — / e depois apagas o incêndio que isso criou. |
| 6 | Sinal 5 de 5 | Ninguém sabe o **número do dia.** | Se a equipe não sabe o que precisa entregar hoje, / ela espera tu dizeres. |
| 7 | | Nenhum sinal sozinho te prende. | Juntos, eles dizem uma coisa: tu és a operação — / e a operação não roda sem ti. **AINDA.** |
| 8 | | Segue o **@rodasemvoce** para não perder. | Acima do título: No próximo post, eu te mostro o primeiro passo para soltar a operação da tua mão. |

Em negrito: a palavra em verde. "/" é quebra de linha.

## Legenda

```
A tua loja só funciona contigo?

• Tudo passa por ti.
• Tu sais um dia e o telefone não para.
• A equipe pergunta o que já foi combinado.
• Tu decides no achismo.
• Ninguém sabe o número do dia.

Nenhum sinal sozinho te prende. Juntos, eles dizem:
tu és a operação — e a operação não roda sem ti. Ainda.

No próximo post, eu te mostro o primeiro passo
para soltar a operação da tua mão.

Quantos desses sinais tu tens hoje? Me responde com o número.

#varejo #gestaodeloja #lideranca #belem #para
```

As duas últimas linhas (a pergunta e as hashtags) são sugestão do diretor de arte. A pergunta puxa comentário e mostra quais sinais mais aparecem, o que vira pauta. Tire se preferir a legenda original.

## Imagens (Higgsfield, Soul ID Andrea)

Script: `rodasemvoce/higgsfield/soul-andrea.sh`. Uma cena por slide, na mesma ordem, sem texto na imagem: blusa vinho sem mangas de gola alta, colar dourado fino, luz quente, fotorrealista, loja sem marca.

O Soul 2.0 não gera 4:5. Ele gera 3:4 (mais alta). No corte para 4:5, tire a sobra de baixo, porque o espaço do título fica em cima.

## Montagem

Dois caminhos:

1. **Pronto aqui:** salve as fotos como `cenas/1.jpg` a `cenas/8.jpg` nesta pasta (ou me avise que estão no histórico do Higgsfield) e rode `node rodasemvoce/posts/2026-12-13-cinco-sinais/montar.js`. Os 8 PNGs saem em `png/`, já em 1080x1350.
2. **No Canva**, seguindo a prévia:
   - Design 1080 x 1350 px. Foto ocupando tudo.
   - Véu: retângulo preto #030403 com degradê de 92% no topo até 0% na metade da altura, para o texto ler sobre qualquer foto.
   - Margem de 72 px nas laterais. Texto começando a 88 px do topo e terminando antes de 60% da altura.
   - Título: Anton, caixa alta, 104 a 112 px (capa 132 px), cor #F4F1EA, palavra de destaque em #00C87A.
   - Apoio: Inter Medium 36 px, cor #D7D3CA.
   - Selo "Sinal N de 5": pílula #101211 com bolinha #00C87A, Inter Bold 24 px.
   - Rodapé: @rodasemvoce à esquerda e "N / 8" à direita (capa: "Arrasta →"), Inter SemiBold 26 px, a 56 px da base.

## Plano B (sem as fotos do Higgsfield)

```bash
MODO=texto node rodasemvoce/posts/2026-12-13-cinco-sinais/montar.js
```

Sai em `png-plano-b/`: fotos reais da Andréa nos slides 1 (retrato) e 8 (camisa branca), e só tipografia no fundo escuro nos slides 2 a 7. Como não tem imagem gerada, não precisa do rótulo de IA.

## Antes de postar (20h30)

- [ ] Ligar "Adicionar rótulo de IA" na tela de publicação do Instagram, porque as fotos são geradas.
- [ ] Texto alternativo de cada slide (configurações avançadas): o título do slide basta.
- [ ] Conferir que nenhuma foto tem logo, nome de loja ou letreiro legível.
- [ ] A cena 7 é ilustrativa: não apresentar como a equipe real.
- [ ] O próximo post já está prometido no slide 8: "o primeiro passo". Ver `rodasemvoce/estrategia.md`.
