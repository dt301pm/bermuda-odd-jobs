@echo off
cd /d "%~dp0"
if exist data\db.json del data\db.json
echo Sample data will be reloaded next time you run start.bat.
pause
