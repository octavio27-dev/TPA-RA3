#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
python3 backend/server.py &
API_PID=$!
trap 'kill "$API_PID" 2>/dev/null || true' EXIT
if [ ! -d node_modules ]; then npm install; fi
npm run dev
