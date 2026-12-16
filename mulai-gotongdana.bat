@echo off
title GotongDana Launcher
echo Menyalakan Backend GotongDana (Port 4000)...
start "GotongDana Backend" cmd /k "cd /d "%~dp0backend" && node src/server.js"
timeout /t 2 /nobreak >nul
echo Menyalakan Frontend GotongDana (Port 5173)...
start "GotongDana Frontend" cmd /k "cd /d "%~dp0frontend" && node ./node_modules/vite/bin/vite.js --host"
timeout /t 3 /nobreak >nul
start http://localhost:5173
echo Selesai! Browser telah dibuka ke http://localhost:5173
