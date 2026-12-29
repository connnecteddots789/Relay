@echo off
setlocal
title Relay - Phone remote
cd /d "%~dp0" || exit /b 1
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Relay requires Node.js 22 or newer. Install it from https://nodejs.org/ and reopen this file.
  pause
  exit /b 1
)
node.exe server.js
if errorlevel 1 pause
