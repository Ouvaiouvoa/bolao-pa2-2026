#!/usr/bin/env bash
# Atalho do estúdio: usa o Python do ambiente criado por `instalar.sh video` quando ele existe.
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VENV="${ESTUDIO_VENV:-$HOME/.local/share/estudio-video-gratis/venv}"
PY=python3
[ -x "$VENV/bin/python" ] && PY="$VENV/bin/python"
exec "$PY" "$DIR/estudio.py" "$@"
