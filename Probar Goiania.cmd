@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules\vite\bin\vite.js" (
  echo Instala las dependencias de Motorbike Manager con npm ci en esta carpeta.
  pause
  exit /b 1
)
echo Motorbike Manager - Autodromo Internacional Ayrton Senna - Goiania
echo Deja esta ventana abierta mientras se reproduce la vuelta.
call npm run dev -- --host 127.0.0.1 --port 5187 --open "/?goiania"
if errorlevel 1 pause
