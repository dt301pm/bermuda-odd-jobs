@echo off
title Bermuda Odd Jobs (demo)
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js is not installed on this computer.
  echo  Please install the "LTS" version from https://nodejs.org and then double-click start.bat again.
  echo.
  pause
  exit /b 1
)
start "" http://localhost:3000
node server.js
pause
