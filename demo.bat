@echo off
cd /d "%~dp0"
echo Opening RFID Asset Monitor on http://127.0.0.1:8080/
echo Keep this window open. Press Ctrl+C to stop.
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:8080/"
py -3 -m http.server 8080 --directory web --bind 127.0.0.1
if errorlevel 1 pause
