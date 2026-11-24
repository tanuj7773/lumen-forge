#!/usr/bin/env bash
# ============================================================
#  LUMEN FORGE STUDIOS — Development Startup Script (Unix)
# ============================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"

echo ""
echo "  LUMEN FORGE STUDIOS — Starting Dev Environment"
echo ""

# Start backend
echo "[1/3] Starting FastAPI backend on http://localhost:8000 ..."
cd "$BACKEND_DIR"
uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!

# Wait for backend
sleep 3

# Start frontend
echo "[2/3] Starting Vite frontend on http://localhost:5173 ..."
cd "$FRONTEND_DIR"
npm run dev &
FRONTEND_PID=$!

echo ""
echo "  ========================================================="
echo "   Website:   http://localhost:5173"
echo "   Admin:     http://localhost:5173/admin"
echo "   API Docs:  http://localhost:8000/docs"
echo "  ========================================================="
echo ""
echo "  Press Ctrl+C to stop all servers"

wait

