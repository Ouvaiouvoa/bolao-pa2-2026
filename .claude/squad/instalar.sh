#!/usr/bin/env bash
# Instalador do Time de Conteúdo: só ferramentas grátis, de registros oficiais (PyPI, npm, GitHub).
# Pode rodar quantas vezes quiser: o que já está instalado é pulado.
#
# Uso:  bash .claude/squad/instalar.sh <alvo> [<alvo> ...]
#       bash .claude/squad/instalar.sh --tudo
#       bash .claude/squad/instalar.sh status
#
# Alvos:
#   documentos        bibliotecas Python e npm das skills docx, xlsx, pdf e pptx
#   libreoffice       LibreOffice + Poppler (converter e renderizar documentos; pesado, opcional)
#   fontes            fontes livres (OFL) da skill canvas-design, usadas também nas cartelas e thumbnails
#   slides            dependências do PPT Master + bibliotecas de ícones e sons (baixadas do GitHub)
#   hyperframes       CLI do HyperFrames (npx) + cópia local do GSAP para renderizar sem CDN
#   video             ambiente Python do estudio-video-gratis com edge-tts e kokoro-onnx
#   voz-offline       modelo de voz Kokoro (cerca de 120 MB, vozes pt-BR offline)
#   legendas-whisper  faster-whisper para transcrever áudio (opcional; modelo vem do huggingface.co)
#   voz-piper         piper-tts + voz pt_BR-faber-medium (opcional; modelo vem do huggingface.co)
#   --tudo            documentos, fontes, slides, hyperframes, video e voz-offline
set -uo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SKILLS="$RAIZ/.claude/skills"
LOG_DIR="${XDG_CACHE_HOME:-$HOME/.cache}/squad-conteudo"
mkdir -p "$LOG_DIR"
LOG="$LOG_DIR/instalar.log"
VENV="${ESTUDIO_VENV:-$HOME/.local/share/estudio-video-gratis/venv}"
CACHE_ESTUDIO="${ESTUDIO_CACHE:-$HOME/.cache/estudio-video-gratis}"
ESTUDIO="$SKILLS/estudio-video-gratis/scripts/estudio.py"

# Commits fixados das fontes (os mesmos registrados em .claude/squad/CREDITOS.md)
REPO_ANTHROPIC="https://github.com/anthropics/skills"
SHA_ANTHROPIC="c82f95bc9d46711013adb11f692bcd915f559ce0"
REPO_PPTMASTER="https://github.com/hugohe3/ppt-master"
SHA_PPTMASTER="834bbdf93b61262ef3d0db1289c3b6e1227a1634"

FALHAS=0
ok()    { printf '  [ok]    %s\n' "$*"; }
novo()  { printf '  [novo]  %s\n' "$*"; }
aviso() { printf '  [aviso] %s\n' "$*"; }
erro()  { printf '  [erro]  %s (detalhes em %s)\n' "$*" "$LOG"; FALHAS=$((FALHAS + 1)); }
titulo(){ printf '\n== %s\n' "$*"; }
tem()   { command -v "$1" >/dev/null 2>&1; }

pip_usuario() {
  python3 -m pip install --user -q "$@" >>"$LOG" 2>&1 ||
    python3 -m pip install --user -q --break-system-packages "$@" >>"$LOG" 2>&1
}

# garantir_py "modulo:pacote" ... -> instala só o que falta no python3 do sistema
garantir_py() {
  local faltam=() par mod pac
  for par in "$@"; do
    mod="${par%%:*}"; pac="${par#*:}"
    if python3 -c "import $mod" >/dev/null 2>&1; then :; else faltam+=("$pac"); fi
  done
  if [ ${#faltam[@]} -eq 0 ]; then ok "Python: tudo presente ($#)"; return 0; fi
  if pip_usuario "${faltam[@]}"; then novo "Python: ${faltam[*]}"; else erro "pip falhou: ${faltam[*]}"; fi
}

# garantir_npm_global pacote ... -> instala só o que o node não consegue carregar
garantir_npm_global() {
  local p faltam=() raiz_global
  raiz_global="$(npm root -g 2>/dev/null)"
  for p in "$@"; do
    if NODE_PATH="$raiz_global" node -e "require('$p')" >/dev/null 2>&1; then :; else faltam+=("$p"); fi
  done
  if [ ${#faltam[@]} -eq 0 ]; then ok "npm: tudo presente ($*)"; return 0; fi
  if npm install -g --silent "${faltam[@]}" >>"$LOG" 2>&1; then novo "npm: ${faltam[*]}"; else erro "npm falhou: ${faltam[*]}"; fi
}

# baixar_pasta_git repo sha caminho... -> imprime a pasta temporária; o checkout parcial fica em <pasta>/r
baixar_pasta_git() {
  local repo="$1" sha="$2" tmp
  shift 2
  tmp="$(mktemp -d)"
  {
    git clone -q --filter=blob:none --no-checkout --depth 1 "$repo" "$tmp/r" &&
      git -C "$tmp/r" config core.sparseCheckout true &&
      printf '%s\n' "$@" >"$tmp/r/.git/info/sparse-checkout" &&
      { git -C "$tmp/r" fetch -q --depth 1 --filter=blob:none origin "$sha" &&
          git -C "$tmp/r" checkout -q "$sha" ||
          { echo "commit $sha indisponível, usando o mais recente" && git -C "$tmp/r" read-tree -mu HEAD; }; }
  } >>"$LOG" 2>&1 || { rm -rf "${tmp:?}"; return 1; }
  echo "$tmp"
}

venv_python() { echo "$VENV/bin/python"; }

garantir_venv() {
  if [ -x "$(venv_python)" ]; then return 0; fi
  mkdir -p "$(dirname "$VENV")"
  if tem uv; then uv venv -q "$VENV" >>"$LOG" 2>&1; else python3 -m venv "$VENV" >>"$LOG" 2>&1; fi
  [ -x "$(venv_python)" ] && novo "ambiente Python em $VENV" || { erro "não consegui criar o ambiente $VENV"; return 1; }
}

venv_pip() {
  if tem uv; then uv pip install -q --python "$(venv_python)" "$@" >>"$LOG" 2>&1
  else "$(venv_python)" -m pip install -q "$@" >>"$LOG" 2>&1; fi
}

# garantir_venv_py "modulo:pacote" ... -> instala no ambiente do estúdio
garantir_venv_py() {
  garantir_venv || return 1
  local faltam=() par mod pac
  for par in "$@"; do
    mod="${par%%:*}"; pac="${par#*:}"
    if "$(venv_python)" -c "import $mod" >/dev/null 2>&1; then :; else faltam+=("$pac"); fi
  done
  if [ ${#faltam[@]} -eq 0 ]; then ok "estúdio: tudo presente ($#)"; return 0; fi
  if venv_pip "${faltam[@]}"; then novo "estúdio: ${faltam[*]}"; else erro "falhou: ${faltam[*]}"; fi
}

# ------------------------------------------------------------------------------------------

alvo_documentos() {
  titulo "documentos (docx, xlsx, pdf, pptx)"
  garantir_py defusedxml:defusedxml lxml:lxml PIL:Pillow pypdf:pypdf pdfplumber:pdfplumber \
    reportlab:reportlab openpyxl:openpyxl pandas:pandas markitdown:"markitdown[docx,pptx,xlsx,pdf]" pptx:python-pptx
  if tem node && tem npm; then garantir_npm_global docx pptxgenjs; else aviso "Node.js não encontrado: instale para criar .docx e .pptx"; fi
  tem soffice && ok "LibreOffice" || aviso "LibreOffice ausente (opcional): bash .claude/squad/instalar.sh libreoffice"
  tem pdftoppm && ok "Poppler (pdftoppm)" || aviso "Poppler ausente (opcional): vem junto do alvo libreoffice"
}

alvo_libreoffice() {
  titulo "libreoffice"
  if tem soffice && tem pdftoppm; then ok "LibreOffice e Poppler já instalados"; return; fi
  if tem apt-get && [ "$(id -u)" = "0" ]; then
    if DEBIAN_FRONTEND=noninteractive apt-get install -y -q libreoffice-writer libreoffice-calc libreoffice-impress poppler-utils >>"$LOG" 2>&1; then
      novo "LibreOffice + Poppler (apt)"
    else erro "apt-get falhou"; fi
  elif tem brew; then
    aviso "no macOS rode: brew install --cask libreoffice && brew install poppler"
  else
    aviso "instale pelo gerenciador do sistema: LibreOffice e poppler-utils"
  fi
}

alvo_fontes() {
  titulo "fontes (canvas-design)"
  local dest="$SKILLS/canvas-design/canvas-fonts" tmp
  if [ -f "$dest/Outfit-Bold.ttf" ]; then ok "fontes já baixadas ($(ls "$dest"/*.ttf | wc -l | tr -d ' ') arquivos)"; return; fi
  tem git || { erro "git não encontrado"; return; }
  if tmp="$(baixar_pasta_git "$REPO_ANTHROPIC" "$SHA_ANTHROPIC" "/skills/canvas-design/canvas-fonts/")"; then
    cp "$tmp/r/skills/canvas-design/canvas-fonts/"* "$dest/" 2>>"$LOG"
    rm -rf "${tmp:?}"
    novo "fontes em $dest ($(ls "$dest"/*.ttf | wc -l | tr -d ' ') arquivos .ttf, licença OFL)"
  else erro "não consegui baixar as fontes do GitHub"; fi
}

alvo_slides() {
  titulo "slides (PPT Master)"
  garantir_py yaml:PyYAML pptx:python-pptx xlsxwriter:XlsxWriter pathops:skia-pathops uharfbuzz:uharfbuzz \
    fitz:PyMuPDF mammoth:mammoth markdownify:markdownify ebooklib:ebooklib openpyxl:openpyxl PIL:Pillow numpy:numpy \
    requests:requests bs4:beautifulsoup4 flask:flask edge_tts:edge-tts
  local pm="$SKILLS/ppt-master" tmp item
  if [ -d "$pm/templates/icons/tabler-outline" ] && [ -d "$pm/templates/sounds/kenney-ui" ]; then
    ok "ícones e sons já baixados"
  else
    tem git || { erro "git não encontrado"; return; }
    if tmp="$(baixar_pasta_git "$REPO_PPTMASTER" "$SHA_PPTMASTER" \
      "/skills/ppt-master/templates/icons/" "/skills/ppt-master/templates/sounds/" \
      "/skills/ppt-master/references/ai-image-comparison/")"; then
      for item in chunk-filled phosphor-duotone simple-icons tabler-filled tabler-outline; do
        cp -R "$tmp/r/skills/ppt-master/templates/icons/$item" "$pm/templates/icons/" 2>>"$LOG"
      done
      for item in bigsoundbank kenney-interface kenney-ui; do
        cp -R "$tmp/r/skills/ppt-master/templates/sounds/$item" "$pm/templates/sounds/" 2>>"$LOG"
      done
      cp -R "$tmp/r/skills/ppt-master/references/ai-image-comparison" "$pm/references/" 2>>"$LOG"
      rm -rf "${tmp:?}"
      novo "ícones ($(find "$pm/templates/icons" -name '*.svg' | wc -l | tr -d ' ')) e sons ($(find "$pm/templates/sounds" -name '*.wav' | wc -l | tr -d ' '))"
    else erro "não consegui baixar ícones e sons do GitHub"; fi
  fi
  if python3 "$pm/scripts/attribution_guard.py" >>"$LOG" 2>&1; then ok "verificação de integridade do PPT Master"; else erro "attribution_guard do PPT Master falhou"; fi
}

alvo_hyperframes() {
  titulo "hyperframes"
  tem node || { erro "Node.js 22+ é necessário"; return; }
  local maior
  maior="$(node -p 'process.versions.node.split(".")[0]')"
  [ "$maior" -ge 22 ] && ok "Node.js $(node -v)" || aviso "HyperFrames pede Node.js 22.19+ (você tem $(node -v))"
  tem ffmpeg && ok "ffmpeg" || erro "ffmpeg ausente (apt install ffmpeg / brew install ffmpeg)"
  local versao
  if versao="$(cd "$RAIZ" && node "$SKILLS/hyperframes/scripts/plugin-cli.mjs" --version 2>>"$LOG" | tail -1)" && [ -n "$versao" ]; then
    ok "CLI hyperframes $versao (via npx, cache em ~/.npm/_npx)"
  else erro "não consegui rodar npx hyperframes"; fi
  local gsap="$CACHE_ESTUDIO/gsap/gsap.min.js" tmp
  if [ -f "$gsap" ]; then ok "GSAP local em $gsap"
  else
    tmp="$(mktemp -d)"
    if (cd "$tmp" && npm pack gsap@3 --silent >>"$LOG" 2>&1 && tar -xzf gsap-*.tgz package/dist/gsap.min.js package/package.json 2>>"$LOG"); then
      mkdir -p "$(dirname "$gsap")"
      cp "$tmp/package/dist/gsap.min.js" "$gsap"
      cp "$tmp/package/package.json" "$(dirname "$gsap")/package.json" 2>/dev/null || true
      novo "GSAP local em $gsap (copie para assets/ do projeto se o CDN estiver bloqueado)"
    else aviso "não consegui baixar o GSAP do npm (só faz falta sem acesso ao CDN)"; fi
    rm -rf "${tmp:?}"
  fi
}

alvo_video() {
  titulo "video (estudio-video-gratis)"
  tem ffmpeg && ok "ffmpeg" || erro "ffmpeg ausente (apt install ffmpeg / brew install ffmpeg)"
  garantir_venv_py edge_tts:edge-tts kokoro_onnx:kokoro-onnx
  local ch
  ch="$(python3 -c "import sys; sys.path.insert(0, '$SKILLS/estudio-video-gratis/scripts'); import estudio; print(estudio.achar_chromium() or '')" 2>/dev/null)"
  [ -n "$ch" ] && ok "Chromium para cartelas: $ch" || aviso "sem Chromium: cartelas saem no modo simples (instale o Chrome ou rode: npx playwright install chromium)"
}

alvo_voz_offline() {
  titulo "voz-offline (Kokoro)"
  garantir_venv_py kokoro_onnx:kokoro-onnx
  if "$(venv_python)" "$ESTUDIO" baixar-modelos >>"$LOG" 2>&1; then ok "modelo Kokoro em $CACHE_ESTUDIO/kokoro"; else erro "não consegui baixar o modelo Kokoro do GitHub"; fi
}

alvo_legendas_whisper() {
  titulo "legendas-whisper (opcional)"
  garantir_venv_py faster_whisper:faster-whisper
  aviso "o modelo do Whisper é baixado do huggingface.co no primeiro uso"
}

alvo_voz_piper() {
  titulo "voz-piper (opcional)"
  garantir_venv_py piper:piper-tts
  if "$(venv_python)" "$ESTUDIO" baixar-modelos --piper >>"$LOG" 2>&1; then ok "voz pt_BR-faber-medium em $CACHE_ESTUDIO/piper"
  else erro "não consegui baixar a voz Piper (huggingface.co precisa estar liberado)"; fi
}

alvo_status() {
  titulo "status"
  local py=python3
  [ -x "$(venv_python)" ] && py="$(venv_python)"
  "$py" "$ESTUDIO" verificar | sed 's/^/  /'
  [ -f "$SKILLS/canvas-design/canvas-fonts/Outfit-Bold.ttf" ] && echo "  ok  fontes canvas-design" || echo "  --  fontes canvas-design (alvo fontes)"
  [ -d "$SKILLS/ppt-master/templates/icons/tabler-outline" ] && echo "  ok  ícones do PPT Master" || echo "  --  ícones do PPT Master (alvo slides)"
  tem soffice && echo "  ok  LibreOffice" || echo "  --  LibreOffice (alvo libreoffice, opcional)"
}

ajuda() { sed -n '2,19p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

[ $# -eq 0 ] && { ajuda; exit 0; }
ALVOS=()
for a in "$@"; do
  case "$a" in
    -h|--help|ajuda) ajuda; exit 0 ;;
    --tudo|tudo) ALVOS+=(documentos fontes slides hyperframes video voz-offline) ;;
    *) ALVOS+=("$a") ;;
  esac
done
echo "Time de Conteúdo: instalando ${ALVOS[*]} (log em $LOG)"
for a in "${ALVOS[@]}"; do
  case "$a" in
    documentos) alvo_documentos ;;
    libreoffice) alvo_libreoffice ;;
    fontes) alvo_fontes ;;
    slides) alvo_slides ;;
    hyperframes) alvo_hyperframes ;;
    video) alvo_video ;;
    voz-offline) alvo_voz_offline ;;
    legendas-whisper) alvo_legendas_whisper ;;
    voz-piper) alvo_voz_piper ;;
    status) alvo_status ;;
    *) printf '\nAlvo desconhecido: %s\n' "$a"; ajuda; exit 2 ;;
  esac
done
echo
if [ "$FALHAS" -gt 0 ]; then echo "Terminou com $FALHAS falha(s). Veja $LOG"; exit 1; fi
echo "Pronto."
