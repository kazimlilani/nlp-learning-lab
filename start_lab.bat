@echo off
rem Double-click this file to start NLP Learning Lab on Windows.
rem The app uses http://127.0.0.1:5000 if free; otherwise it picks the next free port (e.g. 5001) and prints it.
cd /d "%~dp0"
title NLP Learning Lab - keep this window open
echo ====================================================================
echo   Starting NLP Learning Lab - Words Have Meaning (Week 11)
echo   Default URL: http://127.0.0.1:5000
echo   If port 5000 is busy on this PC, use the port printed below (e.g. 5001).
echo   Keep this window open while using the app. Close it to stop the server.
echo ====================================================================
".venv\Scripts\python.exe" app.py
if errorlevel 1 (
  echo.
  echo The server stopped with an error. Make sure dependencies are installed:
  echo   .venv\Scripts\python.exe -m pip install -r requirements.txt
  pause
)
