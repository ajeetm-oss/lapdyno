@echo off
REM ============================================================
REM  LapDyno Paddock - Windows launcher (double-click to start)
REM  Keep this window open all day. Close it to stop the server.
REM ============================================================
setlocal
cd /d "%~dp0"
set PORT=8765

where py >nul 2>nul
if %errorlevel%==0 (set PY=py -3) else (set PY=python)

if not exist "backend\.venv-paddock\Scripts\python.exe" (
  echo [setup] Creating Python environment - first run only...
  %PY% -m venv backend\.venv-paddock || goto :nopython
  backend\.venv-paddock\Scripts\python.exe -m pip install --upgrade pip >nul
  backend\.venv-paddock\Scripts\python.exe -m pip install -r backend\requirements-paddock.txt || goto :pipfail
)

if not exist "frontend\dist-paddock\paddock.html" (
  echo [error] frontend\dist-paddock is missing. Pull the latest repo - the built UI is committed.
  pause
  exit /b 1
)

echo [power] Keeping the laptop awake while plugged in...
powercfg /change standby-timeout-ac 0 >nul 2>nul
powercfg /change monitor-timeout-ac 30 >nul 2>nul

echo.
echo  LapDyno Paddock is starting on http://localhost:%PORT%
echo  If Windows Firewall asks, tick "Private networks" and click Allow.
echo  Data folder: %CD%\paddock_data
echo.
start "" "http://localhost:%PORT%/"
cd backend
.venv-paddock\Scripts\python.exe -m uvicorn paddock.server:app --host 0.0.0.0 --port %PORT%
echo Server stopped.
pause
exit /b 0

:nopython
echo [error] Python 3 not found. Install Python 3.12 from python.org (tick "Add to PATH") and run this again.
pause
exit /b 1

:pipfail
echo [error] Could not install packages. Connect to the internet for the first run and try again.
rmdir /s /q backend\.venv-paddock
pause
exit /b 1
