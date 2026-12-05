#!/usr/bin/env bash
# Instalador do Time de Pesquisa (branch squad/pesquisa).
#
# Instala só ferramentas gratuitas, de registros oficiais (npm, PyPI, GitHub do
# próprio projeto). Pode rodar quantas vezes quiser: o que já existe é pulado.
#
# Uso:
#   bash .claude/squad/instalar.sh <alvo> [<alvo> ...]
#   bash .claude/squad/instalar.sh --tudo      (todos os alvos leves)
#   bash .claude/squad/instalar.sh --lista     (mostra os alvos)
#
# Nenhum alvo pede chave paga. Logs de erro ficam em ${TMPDIR:-/tmp}/instalar-pesquisa.log

set -uo pipefail

# Versões fixadas para casar com as skills copiadas neste branch.
VERSAO_REA="${VERSAO_REA:-7.0.0}"
VERSAO_GRAPHIFY="${VERSAO_GRAPHIFY:-0.9.126}"
VERSAO_HEADROOM="${VERSAO_HEADROOM:-0.45.0}"
VERSAO_CAREER_OPS="${VERSAO_CAREER_OPS:-1.41.0}"
VERSAO_JADX_MCP="0.8.0"   # fixado pelo REA 7.0.0 (src/android/JadxRelease.ts)
SHA_JADX_MCP="4b9a01c23845c123c217840182d2b5f2c26a7ca20dec3d08810b310fc80a2372"
URL_AGENT_REACH="${URL_AGENT_REACH:-https://github.com/Panniantong/Agent-Reach/releases/latest/download/agent-reach.zip}"
PASTA_CAREER_OPS="${CAREER_OPS_ROOT:-$HOME/career-ops}"

LOG="${TMPDIR:-/tmp}/instalar-pesquisa.log"
: > "$LOG" 2>/dev/null || LOG=/dev/null

INSTALADOS=()
JA_TINHA=()
FALHAS=()

tem() { command -v "$1" >/dev/null 2>&1; }
conferir_sha() {  # conferir_sha <sha256> <arquivo>
  if tem sha256sum; then echo "$1  $2" | sha256sum -c - >/dev/null 2>&1
  else echo "$1  $2" | shasum -a 256 -c - >/dev/null 2>&1; fi
}
ok_novo() { INSTALADOS+=("$1"); }
ok_ja() { JA_TINHA+=("$1"); }
falhou() { FALHAS+=("$1: $2"); }

export PATH="$HOME/.local/bin:$PATH"

# Instala um pacote Python como ferramenta isolada (uv se existir, senão pip --user).
instalar_py() {
  local pacote="$1"
  if tem uv; then
    uv tool install --quiet "$pacote" >>"$LOG" 2>&1
  else
    python3 -m pip install --user --quiet "$pacote" >>"$LOG" 2>&1 \
      || python3 -m pip install --user --quiet --break-system-packages "$pacote" >>"$LOG" 2>&1
  fi
}

# Node: REA pede 22.23.4+, 24.22.1+ ou 26.12.1+.
node_ok_para_rea() {
  tem node || return 1
  node -e '
    const [a,b,c]=process.versions.node.split(".").map(Number);
    const ok=(a===22&&(b>23||(b===23&&c>=4)))||(a===24&&(b>22||(b===22&&c>=1)))||(a===26&&(b>12||(b===12&&c>=1)))||a>26;
    process.exit(ok?0:1)'
}

alvo_rea() {
  if tem rea; then ok_ja "rea"; return; fi
  if ! node_ok_para_rea; then falhou rea "precisa de Node 22.23.4+ (ou 24.22.1+); instale o Node e rode de novo"; return; fi
  if npm install -g --no-fund --no-audit --loglevel=error "rea-agents@$VERSAO_REA" >>"$LOG" 2>&1 \
     || npm install -g --prefix "$HOME/.local" --no-fund --no-audit --loglevel=error "rea-agents@$VERSAO_REA" >>"$LOG" 2>&1; then
    ok_novo "rea (rea-agents $VERSAO_REA, comando: rea)"
  else
    falhou rea "npm install rea-agents falhou (veja $LOG)"
  fi
}

alvo_rea_android() {
  # Motor de APK Android do REA: jadx-headless-mcp (JAR fixado pelo REA, SHA-256 conferido).
  # Precisa de JDK 17+ completo. Download ~43 MB. Depois: export REA_JADX_MCP_JAR=<caminho>.
  local pasta="$HOME/.local/share/rea/android"
  local jar="$pasta/jadx-headless-mcp-$VERSAO_JADX_MCP-all.jar"
  if [ -f "$jar" ] && conferir_sha "$SHA_JADX_MCP" "$jar"; then
    ok_ja "rea-android (export REA_JADX_MCP_JAR=$jar)"; return
  fi
  if ! tem java; then falhou rea-android "precisa de um JDK 17+ (ex.: apt install openjdk-21-jdk-headless)"; return; fi
  mkdir -p "$pasta"
  if curl -fsSL -o "$jar.tmp" "https://github.com/1013503897/jadx-headless-mcp/releases/download/v$VERSAO_JADX_MCP/jadx-headless-mcp-$VERSAO_JADX_MCP-all.jar" >>"$LOG" 2>&1 \
     && conferir_sha "$SHA_JADX_MCP" "$jar.tmp"; then
    mv "$jar.tmp" "$jar"
    ok_novo "rea-android (jadx-headless-mcp $VERSAO_JADX_MCP). Antes de usar: export REA_JADX_MCP_JAR=$jar"
  else
    rm -f "$jar.tmp"
    falhou rea-android "download ou conferência SHA-256 do jadx-headless-mcp falhou (veja $LOG)"
  fi
}

alvo_graphify() {
  if tem graphify; then ok_ja "graphify"; return; fi
  if instalar_py "graphifyy==$VERSAO_GRAPHIFY"; then
    ok_novo "graphify (pacote PyPI graphifyy $VERSAO_GRAPHIFY, comando: graphify)"
  else
    falhou graphify "instalação do pacote graphifyy falhou (veja $LOG)"
  fi
}

alvo_agent_reach() {
  # Atenção: o pacote "agent-reach" do PyPI NÃO é este projeto. A instalação
  # oficial é o zip publicado nas releases do GitHub do projeto.
  if tem agent-reach; then ok_ja "agent-reach"; return; fi
  if ! tem uv; then falhou agent-reach "precisa do uv (https://docs.astral.sh/uv/)"; return; fi
  if uv tool install --quiet "$URL_AGENT_REACH" >>"$LOG" 2>&1; then
    ok_novo "agent-reach (comando: agent-reach)"
  else
    falhou agent-reach "uv tool install do zip oficial falhou (veja $LOG)"
  fi
}

alvo_yt_dlp() {
  if tem yt-dlp; then ok_ja "yt-dlp"; return; fi
  if instalar_py "yt-dlp"; then ok_novo "yt-dlp"; else falhou yt-dlp "instalação falhou (veja $LOG)"; fi
}

alvo_headroom() {
  # Biblioteca de compressão de contexto (opcional). A skill encolher-contexto
  # funciona sem ela. Use HEADROOM_OFFLINE=1 para não mandar telemetria.
  if tem headroom; then ok_ja "headroom"; return; fi
  if instalar_py "headroom-ai==$VERSAO_HEADROOM"; then
    ok_novo "headroom-ai $VERSAO_HEADROOM (comando: headroom)"
  else
    falhou headroom "instalação do headroom-ai falhou (veja $LOG)"
  fi
}

alvo_career_ops() {
  # A skill career-ops é só um roteador: os modos e scripts ficam numa pasta
  # própria (padrão ~/career-ops). O instalador oficial clona o projeto e roda npm install.
  if [ -f "$PASTA_CAREER_OPS/AGENTS.md" ] && [ -d "$PASTA_CAREER_OPS/modes" ]; then
    ok_ja "career-ops (em $PASTA_CAREER_OPS)"; return
  fi
  if [ -e "$PASTA_CAREER_OPS" ] && [ -n "$(ls -A "$PASTA_CAREER_OPS" 2>/dev/null)" ]; then
    falhou career-ops "$PASTA_CAREER_OPS existe mas não é uma instalação do career-ops; defina CAREER_OPS_ROOT para outra pasta"; return
  fi
  if ! tem node || ! tem npx; then falhou career-ops "precisa de Node.js e npx"; return; fi
  if (cd "$(dirname "$PASTA_CAREER_OPS")" && npx -y "@santifer/career-ops@$VERSAO_CAREER_OPS" init "$(basename "$PASTA_CAREER_OPS")") >>"$LOG" 2>&1 \
     && [ -f "$PASTA_CAREER_OPS/AGENTS.md" ]; then
    ok_novo "career-ops (em $PASTA_CAREER_OPS)"
  else
    falhou career-ops "npx @santifer/career-ops init falhou (veja $LOG)"
  fi
  # Chromium do Playwright: só baixa se não houver um já disponível.
  if [ -f "$PASTA_CAREER_OPS/package.json" ] && [ -z "${PLAYWRIGHT_BROWSERS_PATH:-}" ]; then
    (cd "$PASTA_CAREER_OPS" && npx playwright install chromium) >>"$LOG" 2>&1 || true
  fi
}

LEVES=(rea graphify agent-reach yt-dlp career-ops)
SOB_DEMANDA=(rea-android headroom)

mostrar_lista() {
  cat <<EOF
Alvos leves (entram no --tudo):
  rea          CLI/servidor MCP do REA (npm rea-agents $VERSAO_REA). Inclui Frida.
  graphify     Pacote graphifyy $VERSAO_GRAPHIFY (PyPI), comando graphify.
  agent-reach  CLI agent-reach (zip oficial das releases do GitHub).
  yt-dlp       Busca e legendas do YouTube (usado por ultimos-30-dias e agent-reach).
  career-ops   Pasta do career-ops em $PASTA_CAREER_OPS (npx @santifer/career-ops init).
Alvos sob demanda:
  rea-android  Motor de APK do REA (jadx-headless-mcp $VERSAO_JADX_MCP, ~43 MB, precisa de JDK 17+).
  headroom     Biblioteca headroom-ai $VERSAO_HEADROOM (opcional, pesada: traz litellm).
Pesados, instale à mão só se precisar (veja .claude/squad/README.md):
  Ghidra (+ JDK 21), TShark/Wireshark, Binwalk/Unblob, Hopper ou IDA.
EOF
}

rodar_alvo() {
  case "$1" in
    rea) alvo_rea ;;
    rea-android|jadx) alvo_rea_android ;;
    graphify) alvo_graphify ;;
    agent-reach|agent_reach) alvo_agent_reach ;;
    yt-dlp|ytdlp) alvo_yt_dlp ;;
    headroom) alvo_headroom ;;
    career-ops|career_ops) alvo_career_ops ;;
    *) falhou "$1" "alvo desconhecido (use --lista)" ;;
  esac
}

if [ $# -eq 0 ]; then
  echo "Uso: bash .claude/squad/instalar.sh <alvo>... | --tudo | --lista"
  mostrar_lista
  exit 0
fi

ALVOS=()
for arg in "$@"; do
  case "$arg" in
    --tudo|--all) ALVOS+=("${LEVES[@]}") ;;
    --lista|--list|-h|--help) mostrar_lista; exit 0 ;;
    *) ALVOS+=("$arg") ;;
  esac
done

for alvo in "${ALVOS[@]}"; do rodar_alvo "$alvo"; done

[ ${#INSTALADOS[@]} -gt 0 ] && printf 'Instalado: %s\n' "${INSTALADOS[@]}"
[ ${#JA_TINHA[@]} -gt 0 ] && printf 'Já estava instalado: %s\n' "${JA_TINHA[@]}"
if [ ${#FALHAS[@]} -gt 0 ]; then
  printf 'Falhou: %s\n' "${FALHAS[@]}"
  exit 1
fi
exit 0
