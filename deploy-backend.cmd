@echo off
rem Publishes the KBK backend to MonsterASP (kbk-haat.runasp.net).
rem
rem   deploy-backend.cmd [/tests ^| /skip-tests]     (without either, it asks whether to run the tests)
rem
rem Put the Web Deploy file downloaded from the MonsterASP panel (*.publishSettings) in this folder.
rem The site runs as Staging, so the app shows sign-in codes until SMS is set up. The first run asks
rem for the database connection string and your phone number and writes appsettings.Staging.json
rem here (gitignored, never committed); every deploy uploads it to the site.
rem Needs the .NET 10 SDK and Web Deploy (https://www.iis.net/downloads/microsoft/web-deploy).
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"

rem --- Web Deploy profile
set "FOUND="
for %%F in (*.publishSettings) do if /i not "%%~nxF"=="staging.PublishSettings" set "FOUND=%%F"
if defined FOUND (
  copy /y "%FOUND%" "staging.PublishSettings" >nul || exit /b 1
) else if not exist "staging.PublishSettings" (
  echo No publish profile found. In the MonsterASP panel open the site, download its Web Deploy
  echo publish settings ^(a .publishSettings file^) and save it in:
  echo   %CD%
  echo Then run this again.
  exit /b 1
)

rem --- Server settings (secrets), made once
set "SERVER_SETTINGS=appsettings.Staging.json"
if exist "%SERVER_SETTINGS%" goto deploy

echo.
echo === First run: server settings ===
echo In the MonsterASP panel, open Databases and copy the connection string of the site's database.
echo It looks like: Server=...;Database=...;User Id=...;Password=...
echo.
set "DB_CONNECTION="
set /p "DB_CONNECTION=Database connection string: "
if not defined DB_CONNECTION (
  echo A connection string is needed.
  exit /b 1
)
set "ADMIN_PHONE="
set /p "ADMIN_PHONE=Your mobile number (becomes admin): "

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "function Key { $b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b) };" ^
  "$cs = $env:DB_CONNECTION; if ($cs -notmatch 'TrustServerCertificate') { $cs = $cs.TrimEnd(';') + ';TrustServerCertificate=True' };" ^
  "$phones = @(); if ($env:ADMIN_PHONE) { $phones = @($env:ADMIN_PHONE.Trim()) };" ^
  "$s = [ordered]@{ ConnectionStrings = @{ Default = $cs }; Database = @{ MigrateOnStartup = $true }; Jwt = @{ SigningKey = (Key) }; Auth = [ordered]@{ AdminPhones = $phones; Otp = [ordered]@{ HashKey = (Key); ExposeCodeInResponse = $true } }; Jobs = @{ Key = (Key) } };" ^
  "$s | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath '%SERVER_SETTINGS%' -Encoding UTF8" || (
  echo Could not write %SERVER_SETTINGS%.
  exit /b 1
)
echo Wrote %SERVER_SETTINGS%. Keep it safe: it holds the database password and the site's keys.
echo To change a setting later, edit it and run this again.

:deploy
call publish.cmd staging %*
exit /b %ERRORLEVEL%
