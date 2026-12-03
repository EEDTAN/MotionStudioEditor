@echo off
rem Menjalankan MotionStudioEditor di http://localhost:3010
cd /d "%~dp0app"
if not exist node_modules (
  echo Memasang paket pertama kali, cache di D:\npm-cache ...
  call npm install --cache D:\npm-cache
)
start "" http://localhost:3010
call npm run dev
