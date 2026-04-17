@echo off
cd /d "%~dp0backend"
echo Installing backend dependencies...
call npm install
echo.
echo Starting GigRakshak Backend on port 5000...
node server.js
pause
