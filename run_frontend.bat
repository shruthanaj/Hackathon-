@echo off
cd /d "%~dp0frontend"
echo Installing frontend dependencies...
call npm install
echo.
echo Starting GigRakshak Frontend on port 3000...
npm start
pause
