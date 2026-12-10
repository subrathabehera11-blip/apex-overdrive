@echo off
title APEX OVERDRIVE - Public HTTPS Link Share (Cloudflare Tunnel)
cd /d "%~dp0"
echo ============================================================================
echo   APEX OVERDRIVE - Instant Public HTTPS Share (Any Device / Any Network)
echo ============================================================================
echo.

where python >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Python is not installed or not in PATH.
    pause
    exit /b 1
)

set "CF_EXE="
if exist "%~dp0tools\cloudflared.exe" (
    set "CF_EXE=%~dp0tools\cloudflared.exe"
) else (
    where cloudflared >nul 2>nul
    if not errorlevel 1 (
        for /f "delims=" %%p in ('where cloudflared') do (
            set "CF_EXE=%%p"
            goto :cf_found
        )
    )
)

:cf_found
if "%CF_EXE%"=="" (
    echo Downloading official Cloudflare Quick Tunnel binary into tools\cloudflared.exe...
    if not exist "%~dp0tools" mkdir "%~dp0tools"
    powershell -NoProfile -Command "$ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile '%~dp0tools\cloudflared.exe' -UseBasicParsing"
    if not exist "%~dp0tools\cloudflared.exe" (
        echo [ERROR] Failed to download cloudflared.exe. Check internet connection.
        pause
        exit /b 1
    )
    set "CF_EXE=%~dp0tools\cloudflared.exe"
)

powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5000/api/health' -TimeoutSec 2; exit 0 } catch { exit 1 }"
if errorlevel 1 (
    echo Starting APEX OVERDRIVE Flask server on port 5000...
    start "APEX OVERDRIVE Server" cmd /k "cd /d "%~dp0" && python app.py"
    for /l %%i in (1,1,20) do (
        powershell -NoProfile -Command "try { $null = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5000/api/health' -TimeoutSec 1; exit 0 } catch { exit 1 }"
        if not errorlevel 1 goto :server_ready
        timeout /t 1 /nobreak >nul
    )
    echo [ERROR] Server did not start on port 5000 in time.
    pause
    exit /b 1
)

:server_ready
echo [OK] APEX OVERDRIVE server is LIVE on http://127.0.0.1:5000
echo.
echo ----------------------------------------------------------------------------
echo   LOOK BELOW FOR YOUR PUBLIC URL:  https://........trycloudflare.com
echo   Share that exact URL on WhatsApp or any phone/friend laptop!
echo     - Main Game      : https://YOUR-LINK.trycloudflare.com/
echo     - Website        : https://YOUR-LINK.trycloudflare.com/website
echo     - Live Scoreboard: https://YOUR-LINK.trycloudflare.com/display
echo   Keep BOTH this window and the Server window open while players connect.
echo ----------------------------------------------------------------------------
echo.
"%CF_EXE%" tunnel --protocol http2 --no-autoupdate --url http://127.0.0.1:5000
echo.
echo Tunnel stopped.
pause
exit /b 0
