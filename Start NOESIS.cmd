@echo off
cd /d "%~dp0"
if not exist server-build\api.mjs (
  echo Build the app first with npm ci and npm run build
  pause
  exit /b 1
)
if not exist dist\index.html (
  echo Build the app first with npm ci and npm run build
  pause
  exit /b 1
)
start "" "http://127.0.0.1:5185/?notebook"
node serve.mjs
if errorlevel 1 pause
