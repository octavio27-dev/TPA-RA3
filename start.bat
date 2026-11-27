@echo off
setlocal
cd /d "%~dp0"
set "PROJECT_DIR=%CD%"
echo ================================================
echo  EMPRESAPRO RA3 - INICIO DEL SISTEMA
echo ================================================
where python >nul 2>nul
if errorlevel 1 (
  echo ERROR: No se encontro Python. Instala Python 3.10 o superior.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo ERROR: No se encontro Node.js / npm. Instala Node.js 18 o superior.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Instalando dependencias del frontend por primera vez...
  call npm install
  if errorlevel 1 (
    echo No se pudieron instalar las dependencias.
    pause
    exit /b 1
  )
)
start "EmpresaPro API SQLite" /D "%PROJECT_DIR%" cmd /k "python backend\server.py"
timeout /t 2 /nobreak >nul
echo Abriendo el frontend en http://127.0.0.1:3000
echo Deja abiertas esta ventana y la ventana del servidor API.
call npm run dev
