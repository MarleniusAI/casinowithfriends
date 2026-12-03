@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Lucky Virtual - Wi-Fi
set IP=
for /f "usebackq delims=" %%i in (`powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -match '^(192\.168|10\.|172\.(1[6-9]|2[0-9]|3[01]))' -and $_.InterfaceAlias -notmatch 'vEthernet|VirtualBox|VMware|Loopback' } | Sort-Object InterfaceMetric | Select-Object -First 1).IPAddress"`) do set IP=%%i
if "%IP%"=="" set IP=127.0.0.1
echo.
echo  ============================================================
echo   Казино запущено. Друзьям в той же Wi-Fi сети дайте ссылку:
echo.
echo       http://%IP%:8765
echo.
echo   Если Windows спросит про брандмауэр - разрешите доступ
echo   для "Частных сетей". Закройте это окно, чтобы остановить.
echo  ============================================================
echo.
start "" "http://%IP%:8765/#online"
python -m http.server 8765 --bind 0.0.0.0
if errorlevel 1 (
  echo.
  echo  Не найден Python. Установите его с python.org и запустите снова.
  pause
)
