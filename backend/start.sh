#!/bin/bash
set -e

echo "=== Installing Node dependencies ==="
npm install --no-audit --no-fund 2>/dev/null || echo "npm install skipped"

echo "=== Installing Python dependencies ==="
pip install -r requirements.txt 2>/dev/null || echo "pip install skipped (Railway auto-installs)"

echo "=== Starting NetEase Cloud Music API on port 3000 ==="
node netease-server.js &
NETEASE_PID=$!
sleep 2

echo "=== Starting FastAPI backend on port ${PORT:-8000} ==="
exec python -m uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
