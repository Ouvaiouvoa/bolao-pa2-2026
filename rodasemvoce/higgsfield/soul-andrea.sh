#!/usr/bin/env bash
# Post "5 sinais de que a operação só roda contigo" (13/12/2026): 8 cenas com o Soul ID da Andréa,
# no Higgsfield Soul 2.0, uma por slide, sem texto na imagem.
# Rode no seu computador, depois de: npm install -g @higgsfield/cli && higgsfield auth login
#
# Uso:
#   SOUL_ID=<seu_soul_id> bash soul-andrea.sh            # mostra o custo e pede confirmação
#   SOUL_ID=<seu_soul_id> SO=1 bash soul-andrea.sh       # gera só a cena 1, para testar
#
# Os links das imagens ficam em resultados-soul-andrea.txt e no histórico do Higgsfield.
set -euo pipefail

: "${SOUL_ID:?Defina SOUL_ID com o código que o soul-id create devolveu}"
ROUPA="${ROUPA:-wine-red sleeveless high-neck top, thin gold necklace}"
SO="${SO:-}"
LOG="resultados-soul-andrea.txt"

# O Soul 2.0 não tem 4:5. Geramos 3:4 e cortamos para 1080x1350 na montagem (ou no Canva),
# tirando sobra embaixo, porque o espaço do título fica no topo.
FORMATO=(--quality 2k --aspect-ratio 3:4)

PESSOA="The Soul ID character Andrea, Brazilian woman with brown skin, long dark-brown wavy hair, wearing a ${ROUPA}"
BASE="warm light, photorealistic, generic unbranded retail store, no logos, no brand names, no readable text anywhere, vertical frame, subject in the lower two thirds, clean empty space in the top third for a headline"

CENAS=(
  "1|capa|${PESSOA}, standing in a retail store, arms crossed, confident, looking at the camera, ${BASE}"
  "2|tudo-passa-por-ti|${PESSOA}, on the phone at the store counter while a queue of customers waits, stressed team behind her, ${BASE}"
  "3|telefone-nao-para|${PESSOA}, answering her phone on the sidewalk outside the store, employees inside look lost, ${BASE}"
  "4|ja-foi-combinado|${PESSOA}, explaining a checklist on a clipboard to her team, a routine board with blank sticky notes behind her, ${BASE}"
  "5|achismo|${PESSOA}, at an office desk looking at loose papers and her phone, deciding without data, worried expression, papers with no readable text, ${BASE}"
  "6|numero-do-dia|${PESSOA}, standing in front of an empty whiteboard in the store, team waiting for the numbers, ${BASE}"
  "7|equipe-sozinha|${PESSOA}, smiling and calm in the foreground while her team works on their own behind her, slightly out of focus, ${BASE}"
  "8|segue|${PESSOA}, smiling and gesturing invitingly toward the camera in the store, ${BASE}"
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
