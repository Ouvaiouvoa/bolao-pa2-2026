#!/usr/bin/env bash
# Instalador do Time de Construção (squad/construcao). Tudo grátis, de registros oficiais.
#
# Uso:
#   bash .claude/squad/instalar.sh <alvo> [<alvo>...]
#   bash .claude/squad/instalar.sh --tudo
#   bash .claude/squad/instalar.sh status
#
# Alvos:
#   navegador  Playwright + Chromium headless para a skill `qa` (réplica grátis do `browse` do GStack)
#   gsd        CLI `gsd-sdk` usado pelos comandos /gsd:* (pacote npm oficial get-shit-done-cc;
#              se o npm falhar, liga o shim offline .claude/get-shit-done/bin/gsd-sdk)
#   bmad       confere o `uv` e baixa as dependências Python (pyyaml, jinja2) dos scripts do BMAD
#   status     mostra o que já está instalado (não instala nada)
#
# Variáveis opcionais:
#   GSD_VERSAO=1.43.0-rc2   versão do get-shit-done-cc a instalar
#   GSD_SHIM=1              pula o npm e usa direto o shim offline
#
# Seguro para rodar de novo: cada alvo confere antes e só instala o que falta.
set -uo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
GSD_VERSAO="${GSD_VERSAO:-1.43.0-rc2}"
BIN_LOCAL="$HOME/.local/bin"
INSTALADO=()
FALHOU=()

ok()   { printf '  [ok] %s\n' "$*"; }
info() { printf '  ... %s\n' "$*"; }
erro() { printf '  [erro] %s\n' "$*" >&2; }

npm_global_tem() { [ -d "$(npm root -g 2>/dev/null)/$1" ]; }

alvo_navegador() {
  echo "navegador (Playwright + Chromium)"
  if ! command -v node >/dev/null 2>&1; then erro "node não encontrado"; FALHOU+=(navegador); return 1; fi
  if npm_global_tem playwright; then
    ok "playwright (npm global) já instalado"
  else
    info "instalando playwright (npm -g)"
    if npm install -g playwright --no-audit --no-fund --loglevel=error >/dev/null 2>&1; then
      INSTALADO+=("playwright (npm -g)"); ok "playwright instalado"
    else
      erro "falha no npm install -g playwright"; FALHOU+=(navegador); return 1
    fi
  fi
  if [ -z "${PLAYWRIGHT_BROWSERS_PATH:-}" ] && [ -d /opt/pw-browsers ]; then
    export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers
  fi
  local pasta="${PLAYWRIGHT_BROWSERS_PATH:-$HOME/.cache/ms-playwright}"
  if ls -d "$pasta"/chromium* >/dev/null 2>&1; then
    ok "Chromium já presente em $pasta"
  else
    info "baixando Chromium do Playwright (uma vez)"
    if (cd "$(npm root -g)/playwright" && node cli.js install chromium >/dev/null 2>&1); then
      INSTALADO+=("chromium (playwright)"); ok "Chromium instalado em $pasta"
    else
      erro "não consegui baixar o Chromium"; FALHOU+=(navegador); return 1
    fi
  fi
}

ligar_shim_gsd() {
  mkdir -p "$BIN_LOCAL"
  ln -sf "$RAIZ/.claude/get-shit-done/bin/gsd-sdk" "$BIN_LOCAL/gsd-sdk"
  INSTALADO+=("gsd-sdk (shim offline em $BIN_LOCAL)")
  ok "gsd-sdk -> shim offline ($BIN_LOCAL/gsd-sdk)"
  case ":$PATH:" in *":$BIN_LOCAL:"*) ;; *) info "adicione $BIN_LOCAL ao PATH";; esac
}

alvo_gsd() {
  echo "gsd (CLI gsd-sdk)"
  if command -v gsd-sdk >/dev/null 2>&1; then
    ok "gsd-sdk já disponível: $(command -v gsd-sdk)"
    return 0
  fi
  if [ "${GSD_SHIM:-0}" = "1" ]; then ligar_shim_gsd; return 0; fi
  info "instalando get-shit-done-cc@$GSD_VERSAO (npm -g, sem opcionais)"
  if npm install -g "get-shit-done-cc@$GSD_VERSAO" --omit=optional --no-audit --no-fund --loglevel=error >/dev/null 2>&1 \
     && command -v gsd-sdk >/dev/null 2>&1; then
    INSTALADO+=("get-shit-done-cc@$GSD_VERSAO (gsd-sdk)"); ok "gsd-sdk instalado: $(command -v gsd-sdk)"
  else
    erro "npm falhou; usando o shim offline"
    ligar_shim_gsd
  fi
}

alvo_bmad() {
  echo "bmad (uv + dependências Python)"
  if ! command -v uv >/dev/null 2>&1; then
    info "instalando uv (pip --user)"
    if python3 -m pip install --user --quiet uv >/dev/null 2>&1; then INSTALADO+=("uv"); else erro "não consegui instalar o uv"; FALHOU+=(bmad); return 1; fi
  fi
  ok "uv $(uv --version 2>/dev/null | awk '{print $2}')"
  if uv run --quiet --no-project --with 'pyyaml>=6.0.2,<7' --with 'jinja2>=3.1' python -c 'import yaml, jinja2' >/dev/null 2>&1; then
    ok "pyyaml e jinja2 em cache do uv"
  else
    erro "não consegui baixar pyyaml/jinja2"; FALHOU+=(bmad); return 1
  fi
  info "próximo passo (na conversa): peça ao Claude 'bmad setup'. Ele cria _bmad/ e _bmad-output/ na raiz."
}

alvo_status() {
  echo "status"
  local pw="não"; npm_global_tem playwright && pw="sim"
  echo "  playwright (npm -g): $pw"
  echo "  chromium: $(ls -d "${PLAYWRIGHT_BROWSERS_PATH:-/opt/pw-browsers}"/chromium-* 2>/dev/null | head -1 || true)"
  echo "  gsd-sdk: $(command -v gsd-sdk 2>/dev/null || echo 'não')"
  echo "  uv: $(command -v uv 2>/dev/null || echo 'não')"
  echo "  gh (para gstack-ship): $(command -v gh 2>/dev/null || echo 'não')"
  echo "  BMAD configurado (_bmad/): $([ -d "$RAIZ/_bmad" ] && echo sim || echo 'não (peça bmad setup)')"
}

ajuda() { sed -n '2,20p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

[ $# -eq 0 ] && { ajuda; exit 0; }
alvos=()
for a in "$@"; do
  case "$a" in
    --tudo|tudo|--all) alvos+=(navegador gsd bmad) ;;
    navegador|gsd|bmad|status) alvos+=("$a") ;;
    -h|--help|ajuda) ajuda; exit 0 ;;
    *) erro "alvo desconhecido: $a"; ajuda; exit 2 ;;
  esac
done

for a in "${alvos[@]}"; do "alvo_$a"; done

echo
if [ ${#INSTALADO[@]} -gt 0 ]; then printf 'Instalado agora: %s\n' "$(IFS=', '; echo "${INSTALADO[*]}")"; else echo "Nada novo para instalar."; fi
if [ ${#FALHOU[@]} -gt 0 ]; then printf 'Falhou: %s\n' "${FALHOU[*]}"; exit 1; fi
exit 0
