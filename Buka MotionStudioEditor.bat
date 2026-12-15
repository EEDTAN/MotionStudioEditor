@echo off
rem Menjalankan MotionStudioEditor di http://localhost:3010
cd /d "%~dp0app"

rem Selalu sinkronkan paket agar dependensi baru ikut terpasang meski node_modules sudah ada.
echo Memastikan dependensi MotionStudioEditor...
call npm install --cache D:\npm-cache --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo Gagal memasang dependensi. Periksa koneksi internet dan coba lagi.
  pause
  exit /b 1
)

start "" http://localhost:3010
call npm run dev
