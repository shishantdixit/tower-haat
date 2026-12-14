@echo off
rem Builds the KBK API and runs it on this PC's IIS for development, so the app on a phone in the
rem same Wi-Fi can use it. The site runs as Development: sign-in codes are shown in the app.
rem
rem   publish-iis.cmd [/tests ^| /skip-tests]     (without either, it asks)
rem
rem Run as administrator. Needs IIS, the ASP.NET Core Hosting Bundle for .NET 10, the .NET SDK and
rem SQL Server Express (or another SQL Server). Settings: iis.local.cmd next to this file
rem (gitignored; written with defaults on the first run).
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"

set "SKIP_TESTS="
if /i "%~1"=="/skip-tests" set "SKIP_TESTS=1"
if /i "%~1"=="/tests" set "SKIP_TESTS=0"

net session >nul 2>&1 || (
  echo Run this as administrator: right-click Command Prompt, "Run as administrator".
  exit /b 1
)

set "APPCMD=%windir%\system32\inetsrv\appcmd.exe"
if not exist "%APPCMD%" (
  echo IIS is not installed. Turn it on, then run this again:
  echo   dism /online /enable-feature /featurename:IIS-WebServerRole /featurename:IIS-WebServer /all
  exit /b 1
)
if not exist "%ProgramFiles%\IIS\Asp.Net Core Module\V2\aspnetcorev2.dll" (
  echo The ASP.NET Core Hosting Bundle is not installed. Get the .NET 10 "Hosting Bundle" from
  echo https://dotnet.microsoft.com/download/dotnet/10.0 then run this again.
  exit /b 1
)

set "SETTINGS=iis.local.cmd"
if not exist "%SETTINGS%" (
  > "%SETTINGS%" (
    echo @rem Local IIS settings for publish-iis.cmd. Never commit this file.
    echo set "SITE_NAME=KBK-Dev"
    echo set "SITE_PATH=C:\inetpub\kbk-dev"
    echo set "PORT=5090"
    echo @rem SQL Server for the site. LocalDB does not work under IIS; use SQL Server Express.
    echo set "DB_SERVER=.\SQLEXPRESS"
    echo set "DB_NAME=TowerHaatDev"
    echo @rem Optional: a full connection string instead ^(e.g. with a SQL login^).
    echo set "DB_CONNECTION="
    echo @rem Your phone number: it becomes a platform admin when it signs in.
    echo set "ADMIN_PHONE="
  )
  echo Wrote %SETTINGS% with defaults ^(site on port 5090, SQL Server Express^). Edit it to change them.
)
call "%SETTINGS%"
if not defined DB_CONNECTION set "DB_CONNECTION=Server=%DB_SERVER%;Database=%DB_NAME%;Trusted_Connection=True;TrustServerCertificate=True"

if "%SKIP_TESTS%"=="" (
  choice /c YN /m "Run the tests first"
  if errorlevel 2 (set "SKIP_TESTS=1") else (set "SKIP_TESTS=0")
)
if "%SKIP_TESTS%"=="1" goto build
echo.
echo === Tests ===
call dotnet test --configuration Release || goto failed

:build
echo.
echo === dotnet publish (Development) ===
if exist publish-iis rmdir /s /q publish-iis
call dotnet publish src\TowerHaat.Api --configuration Release --output publish-iis --self-contained false -p:EnvironmentName=Development || goto failed

rem Site settings go into web.config as environment variables, so nothing secret is committed.
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$path = Join-Path (Resolve-Path 'publish-iis') 'web.config'; [xml]$x = Get-Content -Raw -LiteralPath $path;" ^
  "$core = $x.SelectSingleNode('//aspNetCore'); $vars = $core.SelectSingleNode('environmentVariables');" ^
  "if (-not $vars) { $vars = $x.CreateElement('environmentVariables'); [void]$core.AppendChild($vars) };" ^
  "$set = [ordered]@{ ASPNETCORE_ENVIRONMENT = 'Development'; ConnectionStrings__Default = $env:DB_CONNECTION; Database__MigrateOnStartup = 'true' };" ^
  "if ($env:ADMIN_PHONE) { $set['Auth__AdminPhones__0'] = $env:ADMIN_PHONE };" ^
  "foreach ($k in $set.Keys) { $e = $vars.SelectSingleNode('environmentVariable[@name=''' + $k + ''']'); if (-not $e) { $e = $x.CreateElement('environmentVariable'); $e.SetAttribute('name', $k); [void]$vars.AppendChild($e) }; $e.SetAttribute('value', $set[$k]) };" ^
  "$x.Save($path)" || goto failed

echo.
echo === IIS site %SITE_NAME% on port %PORT% ===
"%APPCMD%" list apppool /name:"%SITE_NAME%" >nul 2>&1 || (
  "%APPCMD%" add apppool /name:"%SITE_NAME%" /managedRuntimeVersion:"" >nul || goto failed
)
if not exist "%SITE_PATH%" mkdir "%SITE_PATH%"
if not exist "%SITE_PATH%\App_Data" mkdir "%SITE_PATH%\App_Data"

rem app_offline.htm stops the app while files are copied; App_Data (photos, logs, backups) is kept.
> "%SITE_PATH%\app_offline.htm" echo Updating KBK...
robocopy "publish-iis" "%SITE_PATH%" /MIR /XD App_Data /XF app_offline.htm /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 (
  del "%SITE_PATH%\app_offline.htm" >nul 2>&1
  goto failed
)

"%APPCMD%" list site /name:"%SITE_NAME%" >nul 2>&1 || (
  "%APPCMD%" add site /name:"%SITE_NAME%" /physicalPath:"%SITE_PATH%" /bindings:http/*:%PORT%: >nul || goto failed
  "%APPCMD%" set app "%SITE_NAME%/" /applicationPool:"%SITE_NAME%" >nul || goto failed
)
icacls "%SITE_PATH%\App_Data" /grant "IIS AppPool\%SITE_NAME%:(OI)(CI)M" >nul || goto failed

rem The site signs in to SQL Server as its app pool: allow it to create and own the database.
where sqlcmd >nul 2>&1 || goto no_sqlcmd
echo %DB_CONNECTION% | findstr /i "Trusted_Connection=True Integrated" >nul || goto firewall
echo.
echo === SQL Server access for IIS AppPool\%SITE_NAME% ===
sqlcmd -S "%DB_SERVER%" -E -b -Q "IF SUSER_ID(N'IIS APPPOOL\%SITE_NAME%') IS NULL CREATE LOGIN [IIS APPPOOL\%SITE_NAME%] FROM WINDOWS; ALTER SERVER ROLE dbcreator ADD MEMBER [IIS APPPOOL\%SITE_NAME%]; IF DB_ID(N'%DB_NAME%') IS NOT NULL EXEC(N'USE [%DB_NAME%]; IF USER_ID(N''IIS APPPOOL\%SITE_NAME%'') IS NULL CREATE USER [IIS APPPOOL\%SITE_NAME%] FOR LOGIN [IIS APPPOOL\%SITE_NAME%]; ALTER ROLE db_owner ADD MEMBER [IIS APPPOOL\%SITE_NAME%];')" || (
  echo Could not give the site access to SQL Server "%DB_SERVER%". Check DB_SERVER in %SETTINGS%.
  goto failed
)
goto firewall
:no_sqlcmd
echo sqlcmd was not found, so the site's SQL Server access was not set up. If the site cannot reach
echo the database, give the login "IIS APPPOOL\%SITE_NAME%" the dbcreator role in SQL Server.

:firewall
rem Lets phones on the same Wi-Fi reach the site.
netsh advfirewall firewall show rule name="%SITE_NAME% (port %PORT%)" >nul 2>&1 || (
  netsh advfirewall firewall add rule name="%SITE_NAME% (port %PORT%)" dir=in action=allow protocol=TCP localport=%PORT% profile=private,domain >nul
)

del "%SITE_PATH%\app_offline.htm" >nul 2>&1
"%APPCMD%" start apppool /apppool.name:"%SITE_NAME%" >nul 2>&1
"%APPCMD%" recycle apppool /apppool.name:"%SITE_NAME%" >nul 2>&1
"%APPCMD%" start site /site.name:"%SITE_NAME%" >nul 2>&1

echo.
echo === Checking http://localhost:%PORT%/api/health (the first start creates the database) ===
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "for ($i = 1; $i -le 12; $i++) { try { $h = Invoke-RestMethod ('http://localhost:' + $env:PORT + '/api/health') -TimeoutSec 20; if ($h.status -eq 'ok') { Write-Host ('Healthy: ' + $h.utcNow); exit 0 } } catch { Write-Host ('Not up yet: ' + $_.Exception.Message) }; Start-Sleep -Seconds 5 }; exit 1" ^
  || (echo The site did not answer. See %SITE_PATH%\App_Data\logs and the Windows Event Viewer ^(Application^). & exit /b 1)

echo.
echo KBK API is running on this PC. From a phone on the same Wi-Fi use one of:
powershell -NoProfile -Command ^
  "Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | ForEach-Object { '  http://' + $_.IPAddress + ':' + $env:PORT }"
echo Build the app for it with:  mobile\publish.cmd /local /api http://^<address above^>
echo If the phone cannot connect, set this Wi-Fi to "Private" in Windows network settings.
exit /b 0

:failed
echo.
echo Stopped: the step above failed.
exit /b 1
