@echo off
setlocal
cd /d "%~dp0"
title GeoFill local preview
if not exist "node_modules\next\dist\bin\next" (
  echo Missing project dependencies. Run npm ci in this folder first.
  pause
  exit /b 1
)
if not exist ".next\BUILD_ID" (
  call npm.cmd run build
  if errorlevel 1 goto failed
)
echo Wait for Ready, then open http://127.0.0.1:3000 in the Codex side browser.
echo Keep this window open while using GeoFill. Press Ctrl+C to stop.
node "node_modules\next\dist\bin\next" start --hostname 127.0.0.1 --port 3000
if not errorlevel 1 exit /b 0
:failed
echo GeoFill could not start. Check the error above.
pause
exit /b 1
