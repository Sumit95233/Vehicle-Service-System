#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "Starting AutoPulse backend on :8000..."
(cd "$ROOT_DIR/backend" && .venv/bin/uvicorn app.main:app --reload --port 8000) &
BACK_PID=$!

echo "Starting AutoPulse frontend on :5173..."
(cd "$ROOT_DIR/frontend" && npm run dev) &
FRONT_PID=$!

trap "kill $BACK_PID $FRONT_PID 2>/dev/null || true" EXIT INT TERM
wait
