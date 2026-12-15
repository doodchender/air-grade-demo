@echo off
cd /d "%~dp0"
echo AIR GRADE   http://127.0.0.1:4178/
echo Admin       http://127.0.0.1:4178/admin
echo Password    data\admin.txt
node server.mjs
pause
