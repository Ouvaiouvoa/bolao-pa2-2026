#!/usr/bin/env bash
# Instalador do Time Escritório (squad/escritorio).
# Instala só ferramentas gratuitas, de registros oficiais (PyPI e npm). Pode rodar de novo à vontade:
# o que já está instalado é pulado.
#
# Uso:
#   bash .claude/squad/instalar.sh <alvo> [<alvo> ...]
#   bash .claude/squad/instalar.sh --tudo
#   bash .claude/squad/instalar.sh --status
#   bash .claude/squad/instalar.sh --help
#
# Alvos:
#   skills-ref   validador oficial do padrão Agent Skills (PyPI: skills-ref, comando: agentskills)
#   agentshield  scanner de segurança da pasta .claude (npm: ecc-agentshield, comando: agentshield)
#   memoria      confere o python3 da memória do projeto (nada a baixar)

set -uo pipefail

PATH_ORIGINAL="$PATH"
INSTALADOS=()
PULADOS=()
FALHAS=()

tem() { command -v "$1" >/dev/null 2>&1; }

ajuda() {
  sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'
}

garante_path() {
  # uv tool e pip --user instalam em ~/.local/bin
  case ":$PATH:" in
    *":$HOME/.local/bin:"*) ;;
    *) export PATH="$HOME/.local/bin:$PATH" ;;
  esac
}

instala_skills_ref() {
  garante_path
  # o pacote skills-ref do PyPI instala o comando "agentskills"
  if tem agentskills; then PULADOS+=("skills-ref (já instalado: agentskills)"); return 0; fi
  if tem uv; then
    uv tool install --quiet skills-ref >/dev/null 2>&1 || true
  fi
  if ! tem agentskills; then
    python3 -m pip install --user --quiet skills-ref >/dev/null 2>&1 \
      || python3 -m pip install --user --quiet --break-system-packages skills-ref >/dev/null 2>&1 || true
  fi
  if tem agentskills; then
    INSTALADOS+=("skills-ref ($(command -v agentskills))")
  else
    FALHAS+=("skills-ref: não instalou (tente: uv tool install skills-ref)")
    return 1
  fi
}

instala_agentshield() {
  # o pacote ecc-agentshield do npm instala o comando "agentshield"
  if tem agentshield; then PULADOS+=("ecc-agentshield (já instalado: agentshield)"); return 0; fi
  if ! tem npm; then FALHAS+=("ecc-agentshield: npm não encontrado"); return 1; fi
  npm install -g --silent --no-fund --no-audit ecc-agentshield >/dev/null 2>&1 || true
  if tem agentshield; then
    INSTALADOS+=("ecc-agentshield ($(command -v agentshield))")
  else
    FALHAS+=("ecc-agentshield: não instalou (alternativa sem instalar: npx ecc-agentshield scan)")
    return 1
  fi
}

confere_memoria() {
  if tem python3; then
    PULADOS+=("memoria: só precisa de python3, que já existe ($(python3 --version 2>&1))")
  else
    FALHAS+=("memoria: python3 não encontrado")
    return 1
  fi
}

status() {
  garante_path
  for c in agentskills agentshield python3 git node npm uv; do
    if tem "$c"; then printf '  ok     %s\n' "$c"; else printf '  falta  %s\n' "$c"; fi
  done
}

resumo() {
  local i
  for i in "${INSTALADOS[@]+"${INSTALADOS[@]}"}"; do echo "instalado: $i"; done
  for i in "${PULADOS[@]+"${PULADOS[@]}"}"; do echo "pulado:    $i"; done
  for i in "${FALHAS[@]+"${FALHAS[@]}"}"; do echo "FALHOU:    $i"; done
  if [ "${#INSTALADOS[@]}" -gt 0 ] && [[ ":$PATH_ORIGINAL:" != *":$HOME/.local/bin:"* ]]; then
    echo "dica: se o comando não for achado num terminal novo, rode: export PATH=\"\$HOME/.local/bin:\$PATH\""
  fi
  [ "${#FALHAS[@]}" -eq 0 ]
}

if [ "$#" -eq 0 ]; then ajuda; exit 1; fi

for alvo in "$@"; do
  case "$alvo" in
    -h|--help|ajuda) ajuda; exit 0 ;;
    --status|status) status; exit 0 ;;
    --tudo|tudo) instala_skills_ref; instala_agentshield; confere_memoria ;;
    skills-ref|criar-skill) instala_skills_ref ;;
    agentshield|security-scan|ecc-agentshield) instala_agentshield ;;
    memoria|memoria-do-projeto) confere_memoria ;;
    *) FALHAS+=("alvo desconhecido: $alvo (veja --help)") ;;
  esac
done

resumo
