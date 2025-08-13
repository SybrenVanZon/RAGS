@echo off
echo ====================================
echo    RAG System Startup Script
echo ====================================
echo.

echo Controleren van dependencies...
if not exist "node_modules" (
    echo Installing root dependencies...
    npm install
)

if not exist "backend\node_modules" (
    echo Installing backend dependencies...
    cd backend
    npm install
    cd ..
)

if not exist "frontend\node_modules" (
    echo Installing frontend dependencies...
    cd frontend
    npm install
    cd ..
)

echo.
echo Controleren van backend configuratie...
if not exist "backend\.env" (
    echo WAARSCHUWING: .env bestand niet gevonden!
    echo Kopieer backend\.env.example naar backend\.env en vul je API keys in.
    echo.
    pause
    exit /b 1
)

echo.
echo Controleren van ChromaDB...
echo Zorg ervoor dat ChromaDB draait op http://localhost:8000
echo Je kunt ChromaDB starten met: docker run -p 8000:8000 chromadb/chroma
echo.

echo Starten van RAG System...
echo Backend: http://localhost:3000
echo Frontend: http://localhost:4200
echo.

start "RAG Backend" cmd /k "cd backend && npm run dev"
timeout /t 3 /nobreak > nul
start "RAG Frontend" cmd /k "cd frontend && npm start"

echo.
echo RAG System wordt gestart...
echo Wacht tot beide servers zijn opgestart en ga naar http://localhost:4200
echo.
pause