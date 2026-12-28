#!/usr/bin/env bash
# LapDyno Paddock — Mac/Linux launcher (hot spare). Keep this terminal open.
set -euo pipefail
cd "$(dirname "$0")"
PORT="${PORT:-8765}"
VENV=backend/.venv-paddock

if [ ! -x "$VENV/bin/python" ]; then
  echo "[setup] Creating Python environment (first run only)..."
  PY=$(command -v python3.12 || command -v python3)
  "$PY" -m venv "$VENV"
  "$VENV/bin/pip" install -q --upgrade pip
  "$VENV/bin/pip" install -q -r backend/requirements-paddock.txt
fi

if [ ! -f frontend/dist-paddock/paddock.html ]; then
  echo "[build] Building paddock UI..."
  (cd frontend && npm run build:paddock)
fi

echo "LapDyno Paddock on http://localhost:$PORT  (data: $(pwd)/paddock_data)"
( sleep 1.5; open "http://localhost:$PORT/" 2>/dev/null || xdg-open "http://localhost:$PORT/" 2>/dev/null || true ) &
cd backend
# caffeinate keeps the Mac awake while the server runs
if command -v caffeinate >/dev/null 2>&1; then
  exec caffeinate -i "../$VENV/bin/python" -m uvicorn paddock.server:app --host 0.0.0.0 --port "$PORT"
fi
exec "../$VENV/bin/python" -m uvicorn paddock.server:app --host 0.0.0.0 --port "$PORT"
