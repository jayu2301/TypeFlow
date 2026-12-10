@echo off
title TypeFlow Typing Website
cd /d "%~dp0"
if not exist .venv (
    echo Creating virtual environment...
    python -m venv .venv
)
call .venv\Scripts\activate
echo Installing required packages...
python -m pip install -r requirements.txt
echo.
echo Starting TypeFlow...
echo Open http://127.0.0.1:8000 in your browser.
python -m uvicorn main:app --reload
pause
