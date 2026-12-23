@echo off
cd /d "%~dp0"
node demo.cjs
if errorlevel 1 echo Check Node.js 22+ and the output above.
pause
