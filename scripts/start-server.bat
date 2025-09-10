@echo off
setlocal

where php >nul 2>nul
if errorlevel 1 (
  echo PHP not found on PATH.
  echo Install PHP on Windows via winget:
  echo   winget install --id PHP.PHP -e
  echo or download from https://windows.php.net/download/
  pause
  exit /b 1
)

pushd %~dp0\..
echo Starting WoW Collection Tracker on http://127.0.0.1:8081
php -S 127.0.0.1:8081 -t public public\router.php
popd

endlocal
