@echo off
title ZenixAI Backend Server
color 0A

echo ===============================================
echo       Starting ZenixAI Backend Server
echo ===============================================
echo.

cd /d "%~dp0"

echo Checking for Node.js...
node --version
if %errorlevel% neq 0 (
  echo ERROR: Node.js is not installed or not in PATH
  echo Please install Node.js from https://nodejs.org/
  pause
  exit /b 1
)

echo.
echo Installing dependencies...
call npm install
if %errorlevel% neq 0 (
  echo ERROR: Failed to install dependencies
  pause
  exit /b 1
)

echo.
echo Starting server...
echo Server will be available at: http://localhost:5000
echo Press Ctrl+C to stop the server
echo.

call npm run dev
if %errorlevel% neq 0 (
  echo.
  echo ERROR: Server failed to start or crashed
  pause
  exit /b 1
)

pause
