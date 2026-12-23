@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
 echo Node.js 22+ required.
 pause
 exit /b 1
)
if not defined LCEDA_EXE set "LCEDA_EXE=E:\lceda-pro\lceda-pro.exe"
if not exist "%LCEDA_EXE%" (
 echo Set LCEDA_EXE to the complete path of lceda-pro.exe first.
 pause
 exit /b 1
)
echo Keep this window open. Use the browser page launched below.
echo EDA: "%LCEDA_EXE%"
if exist "source\bridge.cjs" (
 node "source\bridge.cjs"
) else (
 node "bridge.cjs"
)
if errorlevel 1 pause
