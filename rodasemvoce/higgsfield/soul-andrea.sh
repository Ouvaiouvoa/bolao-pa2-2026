#!/usr/bin/env bash
# Carrossel "Gestão sem achismo" com o Soul ID da Andréa (Higgsfield Soul 2.0).
# Rode no seu computador, depois de: npm install -g @higgsfield/cli && higgsfield auth login
#
# Uso:
#   SOUL_ID=<seu_soul_id> bash soul-andrea.sh            # mostra o custo e pede confirmação
#   SOUL_ID=<seu_soul_id> ROUPA="burgundy sleeveless high-neck top, thin gold necklace" bash soul-andrea.sh
#   SOUL_ID=<seu_soul_id> SO=3 bash soul-andrea.sh       # gera só a cena 3
#
# Os links das imagens ficam em resultados-soul-andrea.txt. Eles também aparecem no histórico
# do Higgsfield, que o Claude consegue ler para montar o carrossel com a tipografia da marca.
set -euo pipefail

: "${SOUL_ID:?Defina SOUL_ID com o código que o soul-id create devolveu}"
ROUPA="${ROUPA:-crisp white button-up shirt with sleeves rolled up, thin gold necklace}"
SO="${SO:-}"
LOG="resultados-soul-andrea.txt"

# O Soul 2.0 não tem 4:5. Geramos 3:4 e o corte para 1080x1350 sai na composição.
FORMATO=(--quality 2k --aspect-ratio 3:4)

PESSOA="The Soul ID character Andrea, long dark-brown wavy hair, wearing a ${ROUPA}"
BASE="photorealistic editorial documentary photo, 35mm lens, natural skin texture, generic unbranded retail store, no logos, no brand names, no readable text anywhere, vertical frame, subject in the lower two thirds, clean empty space in the top third for a headline"
PROBLEMA="cool overhead fluorescent store lighting, slightly desaturated colors, tense atmosphere"
SOLUCAO="soft natural window light with warm highlights, calm atmosphere"

# Ordem sugerida no carrossel: 1 capa, 2-3-5-6 problema, 4-7 saída, 8 convite.
CENAS=(
  "1|capa|${PESSOA}, standing confident in a store aisle, arms crossed, looking at camera, ${SOLUCAO}, ${BASE}"
  "2|gargalo|${PESSOA}, at a store counter on the phone while a queue of customers waits, busy team behind her, ${PROBLEMA}, ${BASE}"
  "3|loja-trava|${PESSOA}, answering her phone on the sidewalk outside a store, through the window employees inside look unsure, ${PROBLEMA}, ${BASE}"
  "4|organizar|${PESSOA}, explaining a checklist on a clipboard to three employees in a store, blank sticky notes on a routine board behind her, ${SOLUCAO}, ${BASE}"
  "5|achismo|${PESSOA}, at a desk in a small back office, looking at loose papers and her phone, worried expression, papers with no readable text, ${PROBLEMA}, ${BASE}"
  "6|sem-numeros|${PESSOA}, standing in front of a blank whiteboard in a store, employees waiting, ${PROBLEMA}, ${BASE}"
  "7|equipe-anda|${PESSOA}, smiling calmly in the foreground while her team works on their own in the background, slightly out of focus, ${SOLUCAO}, ${BASE}"
  "8|convite|${PESSOA}, smiling and gesturing invitingly toward the camera in a store, ${SOLUCAO}, ${BASE}"
)

echo "Custo estimado de uma imagem:"
higgsfield generate cost text2image_soul_v2 --prompt "${CENAS[0]#*|*|}" --soul-id "$SOUL_ID" "${FORMATO[@]}"
alvo="as 8 cenas"; [[ -n "$SO" ]] && alvo="só a cena $SO"
read -r -p "Gerar $alvo? [s/N] " ok
[[ "$ok" == [sS] ]] || exit 0

for c in "${CENAS[@]}"; do
  n="${c%%|*}"; resto="${c#*|}"; nome="${resto%%|*}"; prompt="${resto#*|}"
  [[ -n "$SO" && "$SO" != "$n" ]] && continue
  echo "== Cena $n ($nome)" | tee -a "$LOG"
  higgsfield generate create text2image_soul_v2 --prompt "$prompt" --soul-id "$SOUL_ID" "${FORMATO[@]}" --wait | tee -a "$LOG"
done
echo "Pronto. Links em $LOG"
