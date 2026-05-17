@echo off
title IGRIS AI Assistant
color 0B

echo ========================================================
echo        AWAKENING IGRIS AI ASSISTANT...
echo ========================================================

:: Go to current directory
cd /d "%~dp0"

:: Install dependencies if they are missing
echo [INFO] Checking for missing dependencies...
python -m pip install -r requirements.txt -q

:: Start the server
echo [INFO] Starting the server...
python app.py

:: Pause if the server crashes or stops
pause
