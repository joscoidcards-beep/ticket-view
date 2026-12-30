@echo off
cd /d "%~dp0"
node local-dev.mjs
if errorlevel 1 pause
