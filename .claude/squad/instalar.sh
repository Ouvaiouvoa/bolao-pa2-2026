#!/usr/bin/env bash
# Instalador do Time de Design (branch squad/design). Tudo aqui é gratuito e open source.
#
# Uso:
#   bash .claude/squad/instalar.sh <alvo> [<alvo> ...]
#   bash .claude/squad/instalar.sh --tudo
#   bash .claude/squad/instalar.sh --lista
#
# Pode rodar quantas vezes quiser: o que já está instalado é pulado.
# O detalhe de cada passo vai para o log (caminho impresso no fim), a tela mostra só o resumo.

set -uo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SK="$RAIZ/.claude/skills"
CACHE="${XDG_CACHE_HOME:-$HOME/.cache}/squad-design"
LOG="${TMPDIR:-/tmp}/squad-design-instalar.log"

# Versões fixas: os mesmos commits que foram copiados para este branch (ver CREDITOS.md).
TASTE_REPO="https://github.com/Leonxlnx/taste-skill.git"
TASTE_SHA="952435f63acece7d2fcb4b4d3c1786c1c43603e0"
ARCHIFY_REPO="https://github.com/tt-a1i/archify.git"
ARCHIFY_SHA="a6bc02e150bc12c9394433d16fb063d03a046769"
UA_REPO="https://github.com/Egonex-AI/Understand-Anything.git"
UA_SHA="b232f356446295e4eaa05b9b285e08ce5cd5e8a0"
UA_DIR="$HOME/.understand-anything/repo"
UA_LINK="$HOME/.understand-anything-plugin"

ALVOS="chrome uiux taste impeccable archify understand diagrama"
FALHAS=0

ok()    { printf '  [ok]    %s\n' "$*"; }
pulei() { printf '  [pulei] %s\n' "$*"; }
falha() { printf '  [falha] %s (detalhes em %s)\n' "$*" "$LOG"; FALHAS=$((FALHAS + 1)); }
roda()  { echo "+ $*" >>"$LOG"; "$@" >>"$LOG" 2>&1; }

ajuda() {
  cat <<EOF
Instalador do Time de Design (custo zero).

Alvos:
  chrome      garante um Chrome/Chromium headless (Taste, Impeccable, Archify usam)
  uiux        UI UX Pro Max: confere o python3 e roda uma busca de teste (nada a baixar)
  taste       Taste: confere o Node 22+ e baixa as fotos e imagens da skill (~27 MB)
  impeccable  Impeccable: baixa o motor do detector (binário verificado por checksum)
  archify     Archify: confere o Node e baixa o módulo opcional de análise de código
  understand  Understand Anything: instala o plugin em ~/.understand-anything-plugin
              (pnpm install + build do core; o dashboard usa esse mesmo plugin)
  diagrama    Diagram Design: instala o Playwright do Python para exportar PNG/PDF

  --tudo      todos os alvos acima
  --lista     só lista os alvos
EOF
}

tem() { command -v "$1" >/dev/null 2>&1; }

versao_node() { node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0; }

# Baixa só alguns caminhos de um repositório, num commit fixo (git sparse + blob:none).
baixar_parcial() {
  local repo="$1" sha="$2" dest="$3"; shift 3
  if [ -f "$dest/.squad-sha" ] && [ "$(cat "$dest/.squad-sha")" = "$sha" ]; then return 0; fi
  # Nunca apaga uma pasta que não foi criada por este instalador.
  if [ -d "$dest" ] && [ -n "$(ls -A "$dest" 2>/dev/null)" ] && [ ! -f "$dest/.squad-sha" ]; then
    echo "pasta $dest já existe e não é deste instalador; não mexi" >>"$LOG"; return 2
  fi
  rm -rf "$dest" && mkdir -p "$dest" || return 1
  roda git -C "$dest" init -q || return 1
  roda git -C "$dest" remote add origin "$repo" || return 1
  roda git -C "$dest" sparse-checkout set --no-cone "$@" || return 1
  roda git -C "$dest" fetch -q --depth 1 --filter=blob:none origin "$sha" || return 1
  roda git -C "$dest" checkout -q FETCH_HEAD || return 1
  echo "$sha" >"$dest/.squad-sha"
}

achar_chrome() {
  local c
  if [ -n "${CHROME_PATH:-}" ] && [ -x "$CHROME_PATH" ]; then echo "$CHROME_PATH"; return 0; fi
  for c in google-chrome google-chrome-stable chromium chromium-browser; do
    if tem "$c"; then command -v "$c"; return 0; fi
  done
  return 1
}

alvo_chrome() {
  local c bin dir
  if c="$(achar_chrome)"; then ok "chrome: já disponível em $c"; return 0; fi
  for dir in "${PLAYWRIGHT_BROWSERS_PATH:-}" "$HOME/.cache/ms-playwright" /opt/pw-browsers; do
    [ -n "$dir" ] && [ -d "$dir" ] || continue
    bin="$(ls -d "$dir"/chromium-*/chrome-linux*/chrome 2>/dev/null | sort | tail -1)"
    [ -n "$bin" ] && break
  done
  if [ -z "${bin:-}" ]; then
    roda npx -y playwright install chromium || { falha "chrome: não consegui baixar o Chromium do Playwright"; return 1; }
    bin="$(ls -d "$HOME"/.cache/ms-playwright/chromium-*/chrome-linux*/chrome 2>/dev/null | sort | tail -1)"
  fi
  [ -n "${bin:-}" ] || { falha "chrome: nenhum Chromium encontrado"; return 1; }
  local alvo=/usr/bin/google-chrome
  [ -w /usr/bin ] || { mkdir -p "$HOME/.local/bin"; alvo="$HOME/.local/bin/google-chrome"; }
  printf '#!/bin/sh\n[ "$(id -u)" -ne 0 ] || set -- --no-sandbox "$@"\nexec "%s" "$@"\n' "$bin" >"$alvo"
  chmod +x "$alvo"
  ok "chrome: atalho criado em $alvo"
  [ "$alvo" = /usr/bin/google-chrome ] || echo "          rode: export CHROME_PATH=$alvo"
}

alvo_uiux() {
  tem python3 || { falha "uiux: python3 não encontrado"; return 1; }
  if python3 -I "$SK/ui-ux-pro-max/scripts/search.py" "dashboard esportivo ranking" --domain style -n 1 >>"$LOG" 2>&1; then
    ok "uiux: busca local funcionando (python3, sem dependências)"
  else
    falha "uiux: a busca de teste falhou"
  fi
}

alvo_taste() {
  local d="$SK/design-taste-frontend" n
  [ "$(versao_node)" -ge 22 ] || { falha "taste: precisa de Node 22 ou mais novo"; return 1; }
  achar_chrome >/dev/null || alvo_chrome || true
  if [ -f "$d/.imagens-ok" ] && [ "$(cat "$d/.imagens-ok")" = "$TASTE_SHA" ]; then
    pulei "taste: imagens já baixadas"; return 0
  fi
  baixar_parcial "$TASTE_REPO" "$TASTE_SHA" "$CACHE/taste" \
    '/skills/taste-skill/**/*.jpg' '/skills/taste-skill/**/*.jpeg' \
    '/skills/taste-skill/**/*.webp' '/skills/taste-skill/**/*.png' \
    || { falha "taste: não consegui baixar as imagens do GitHub"; return 1; }
  ( cd "$CACHE/taste/skills/taste-skill" && find . -type f -not -path './assets/icons/demo/*' -print0 \
      | tar --null -T - -cf - | tar -C "$d" --skip-old-files -xf - ) >>"$LOG" 2>&1 \
    || { falha "taste: falhou ao copiar as imagens"; return 1; }
  n=$(find "$CACHE/taste/skills/taste-skill" -type f -not -path '*/assets/icons/demo/*' | wc -l)
  echo "$TASTE_SHA" >"$d/.imagens-ok"
  ok "taste: $n imagens restauradas na skill (ficam fora do git)"
}

alvo_impeccable() {
  local l="$SK/impeccable/scripts/impeccable" v
  if v="$(sh "$l" engine-probe 2>>"$LOG")"; then
    ok "impeccable: motor pronto ($v)"
  else
    falha "impeccable: não consegui baixar o motor (github.com/pbakaus/impeccable/releases)"
  fi
}

alvo_archify() {
  local d="$SK/archify"
  [ "$(versao_node)" -ge 18 ] || { falha "archify: precisa de Node 18 ou mais novo"; return 1; }
  achar_chrome >/dev/null || alvo_chrome || true
  if [ -f "$d/modules/.squad-sha" ] && [ "$(cat "$d/modules/.squad-sha")" = "$ARCHIFY_SHA" ]; then
    pulei "archify: módulo de análise de código já instalado"; return 0
  fi
  baixar_parcial "$ARCHIFY_REPO" "$ARCHIFY_SHA" "$CACHE/archify" \
    '/archify/modules/' '!/archify/modules/code-analysis/test/' \
    || { falha "archify: não consegui baixar o módulo code-analysis"; return 1; }
  rm -rf "$d/modules" && cp -R "$CACHE/archify/archify/modules" "$d/modules" \
    && echo "$ARCHIFY_SHA" >"$d/modules/.squad-sha" \
    && ok "archify: módulo de análise de código instalado (fica fora do git)" \
    || falha "archify: falhou ao copiar o módulo"
}

alvo_understand() {
  local p="$UA_DIR/understand-anything-plugin"
  [ "$(versao_node)" -ge 22 ] || { falha "understand: precisa de Node 22 ou mais novo"; return 1; }
  tem pnpm || roda npm i -g pnpm@10 || { falha "understand: não consegui instalar o pnpm"; return 1; }
  if [ -d "$UA_DIR/.git" ] && [ ! -f "$UA_DIR/.squad-sha" ]; then
    pulei "understand: já existe uma instalação oficial em $UA_DIR; vou usar ela"
  else
    baixar_parcial "$UA_REPO" "$UA_SHA" "$UA_DIR" '/understand-anything-plugin/' \
      '!/understand-anything-plugin/**/__tests__/' \
      || { falha "understand: não consegui baixar o plugin do GitHub"; return 1; }
  fi
  if [ -e "$UA_LINK" ] && [ "$(readlink -f "$UA_LINK")" != "$(readlink -f "$p")" ]; then
    pulei "understand: $UA_LINK já existe e aponta para outra instalação; mantive a sua"
  else
    ln -sfn "$p" "$UA_LINK"
  fi
  if [ -f "$p/packages/core/dist/index.js" ] && [ -d "$p/node_modules" ]; then
    pulei "understand: plugin já instalado em $UA_LINK"; return 0
  fi
  ( cd "$p" && { roda pnpm install --frozen-lockfile || roda pnpm install; } \
      && roda pnpm --filter @understand-anything/core build ) \
    && ok "understand: plugin pronto em $UA_LINK" \
    || falha "understand: pnpm install/build falhou"
}

alvo_diagrama() {
  local v
  tem python3 || { falha "diagrama: python3 não encontrado"; return 1; }
  if python3 -c 'import playwright' 2>/dev/null; then
    pulei "diagrama: Playwright do Python já instalado"; return 0
  fi
  # Usa a mesma versão do Playwright do Node (se houver) para reaproveitar o Chromium já baixado.
  v="$(npx --no-install playwright --version 2>/dev/null | awk '{print $2}')"
  roda python3 -m pip install --user -q "playwright${v:+==$v}" \
    || roda python3 -m pip install --user --break-system-packages -q "playwright${v:+==$v}" \
    || { falha "diagrama: pip install playwright falhou"; return 1; }
  if [ -z "$v" ]; then roda python3 -m playwright install chromium || true; fi
  ok "diagrama: Playwright do Python ${v:-mais recente} instalado (export PNG/PDF)"
}

[ $# -gt 0 ] || { ajuda; exit 0; }
: >"$LOG"
pedidos=()
for a in "$@"; do
  case "$a" in
    --tudo|all|tudo) pedidos+=($ALVOS) ;;
    --lista) echo "$ALVOS"; exit 0 ;;
    -h|--help|--ajuda) ajuda; exit 0 ;;
    *) pedidos+=("$a") ;;
  esac
done

echo "Time de Design: instalando ${pedidos[*]}"
for a in "${pedidos[@]}"; do
  case " $ALVOS " in
    *" $a "*) "alvo_$a" ;;
    *) falha "alvo desconhecido: $a (use --lista)" ;;
  esac
done

if [ "$FALHAS" -eq 0 ]; then
  echo "Pronto. Log: $LOG"
else
  echo "$FALHAS alvo(s) com falha. Log: $LOG"
  exit 1
fi
