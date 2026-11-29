@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-windows.ps1"
if errorlevel 1 (
  echo.
  echo Installation fehlgeschlagen.
  pause
  exit /b 1
)
exit /b 0
