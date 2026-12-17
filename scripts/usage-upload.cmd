@echo off
rem Kairos usage upload (46b) for the Windows scheduled task, started with
rem `conhost.exe --headless` so no window opens. Runs from the repo root and
rem keeps only the last run's output in %LOCALAPPDATA%\Kairos\usage-upload.log.
setlocal
if not exist "%LOCALAPPDATA%\Kairos" mkdir "%LOCALAPPDATA%\Kairos"
cd /d "%~dp0.."
call npm run -s usage:upload -- %* > "%LOCALAPPDATA%\Kairos\usage-upload.log" 2>&1
exit /b %ERRORLEVEL%
