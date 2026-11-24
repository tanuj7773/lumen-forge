@echo off
REM ============================================================
REM  LUMEN FORGE STUDIOS — Development Startup Script
REM  Run from: Lumen-Forge-Studios\
REM ============================================================

echo.
echo  ██╗     ██╗   ██╗███╗   ███╗███████╗███╗   ██╗
echo  ██║     ██║   ██║████╗ ████║██╔════╝████╗  ██║
echo  ██║     ██║   ██║██╔████╔██║█████╗  ██╔██╗ ██║
echo  ██║     ██║   ██║██║╚██╔╝██║██╔══╝  ██║╚██╗██║
echo  ███████╗╚██████╔╝██║ ╚═╝ ██║███████╗██║ ╚████║
echo  ╚══════╝ ╚═════╝ ╚═╝     ╚═╝╚══════╝╚═╝  ╚═══╝
echo   FORGE STUDIOS — Dev Environment
echo.

set BACKEND_DIR=%~dp0backend
set FRONTEND_DIR=%~dp0frontend

echo [1/4] Starting backend API server on http://localhost:8000 ...
start "LF Backend" cmd /k "cd /d "%BACKEND_DIR%" && python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"

echo [2/4] Waiting for backend to initialize...
timeout /t 3 /nobreak >nul

echo [3/4] Starting frontend dev server on http://localhost:5173 ...
start "LF Frontend" cmd /k "cd /d "%FRONTEND_DIR%" && npm run dev"

echo.
echo  =========================================================
echo   LUMEN FORGE STUDIOS is now running:
echo.
echo   Website:        http://localhost:5173
echo   Admin CMS:      http://localhost:5173/admin
echo   Admin Login:    admin@lumenforge.studio / LumenAdmin2026!
echo   API Docs:       http://localhost:8000/docs
echo   API Root:       http://localhost:8000
echo.
echo   Broadcast Studio (create session first via Admin):
echo   Operator:       http://localhost:5173/operator/{sessionId}
echo   OBS Overlay:    http://localhost:8000/overlay/{sessionId}
echo   WebSocket:      ws://localhost:8000/ws/{sessionId}
echo  =========================================================
echo.
pause

