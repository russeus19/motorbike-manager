@echo off
chcp 65001 >nul
rem Copia los cascos de MotoGP 26 a la carpeta local del juego (no se sube a GitHub).
set "ORIGEN=%USERPROFILE%\Documents\MotoGP26_Cascos_Pilotos"
if not exist "%ORIGEN%" set "ORIGEN=%USERPROFILE%\OneDrive\Documentos\MotoGP26_Cascos_Pilotos"
set "DESTINO=%~dp0public\cascos-locales"
if not exist "%ORIGEN%" (
  echo No encuentro la carpeta MotoGP26_Cascos_Pilotos en Documentos.
  pause
  exit /b 1
)
robocopy "%ORIGEN%" "%DESTINO%" /E /NFL /NDL /NJH /NJS /NP
echo.
echo Cascos copiados en %DESTINO%
echo Abre el juego en local (Probar Jerez.cmd o npm run dev) para verlos.
pause
