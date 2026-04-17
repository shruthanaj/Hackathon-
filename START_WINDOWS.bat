@echo off
cd /d "%~dp0"

echo Installing backend...
cd backend
call npm install
cd ..

echo Installing frontend...
cd frontend
call npm install
cd ..

echo Starting backend (new window)...
start "GigRakshak Backend" cmd /k "cd /d "%~dp0backend" && echo Backend starting... && node server.js"

echo Waiting 3 seconds for backend to start...
timeout /t 3 /nobreak > nul

echo Starting frontend (new window)...
start "GigRakshak Frontend" cmd /k "cd /d "%~dp0frontend" && echo Frontend starting... && npm start"

echo.
echo Both servers are starting in new windows.
echo.
echo  Worker App   : http://localhost:3000
echo  Admin Portal : http://localhost:3000/admin
echo  API Health   : http://localhost:5000/api/health
echo.
echo  Worker login : 9876543210 / demo123
echo  Admin login  : admin@gigrakshak.com / admin123
echo.
pause
