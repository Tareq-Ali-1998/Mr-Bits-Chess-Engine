@echo off
setlocal
cd /d "%~dp0"
python -c "import chess, chess.pgn, chess.engine" >nul 2>&1
if errorlevel 1 (
    echo Installing the local chess rules library...
    python -m pip install -r requirements.txt
    if errorlevel 1 goto failed
)
python server.py %*
if errorlevel 1 goto failed
exit /b 0
:failed
echo Could not open Mr. Bits Play Room. Check the message above.
pause
exit /b 1
