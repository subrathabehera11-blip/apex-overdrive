@echo off
title APEX OVERDRIVE - School Event Server Launcher
cd /d "%~dp0"
echo ================================================================
echo   APEX OVERDRIVE - Starting Shared School Event Server...
echo ================================================================
echo.

where python >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Python is not installed or not in PATH.
    pause
    exit /b 1
)

powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5000/api/health' -TimeoutSec 1; exit 0 } catch { exit 1 }"
if errorlevel 1 (
    start "APEX OVERDRIVE Server" cmd /k "cd /d "%~dp0" && python app.py"
    echo Waiting for server to start...
    for /l %%i in (1,1,20) do (
        powershell -NoProfile -Command "try { $null = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5000/api/health' -TimeoutSec 1; exit 0 } catch { exit 1 }"
        if not errorlevel 1 goto :ready
        timeout /t 1 /nobreak >nul
    )
)

:ready
echo Opening APEX OVERDRIVE Game and Event Display Website...
start "" "http://127.0.0.1:5000/"
start "" "http://127.0.0.1:5000/display"
echo.
echo Done! Keep the 'APEX OVERDRIVE Server' window open during the event.
exit /b 0
