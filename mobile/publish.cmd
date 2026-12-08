@echo off
rem Builds the KBK Android app as an APK to install on phones.
rem
rem   publish.cmd                 build in Expo's cloud (EAS, free plan), then download the APK
rem   publish.cmd /local          build on this PC (needs Android Studio: Android SDK and Java 17)
rem   publish.cmd /local /api https://staging.example.com
rem                               a local build that talks to another API (cloud builds use eas.json)
rem
rem The APK is saved in mobile\dist\. Needs Node.js 24.
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"

set "MODE=cloud"
set "API_URL=https://kbk-haat.runasp.net"
:args
if "%~1"=="" goto args_done
if /i "%~1"=="/local" (
  set "MODE=local"
) else if /i "%~1"=="/cloud" (
  set "MODE=cloud"
) else if /i "%~1"=="/api" (
  if "%~2"=="" goto usage
  set "API_URL=%~2"
  shift
) else (
  goto usage
)
shift
goto args
:usage
echo Usage: publish.cmd [/cloud ^| /local] [/api URL]
exit /b 2
:args_done

where node >nul 2>&1 || (
  echo Node.js is not installed. Get Node.js 24 from https://nodejs.org and run this again.
  exit /b 1
)

for /f %%D in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmm"') do set "STAMP=%%D"
if not exist dist mkdir dist
set "APK=dist\kbk-%STAMP%.apk"

echo.
echo === Installing packages
call npm ci || exit /b 1

if /i "%MODE%"=="local" goto local

rem ---------------------------------------------------------------- cloud (EAS Build)
set "EAS=npx --yes eas-cli@latest"

echo.
echo === Expo account
call %EAS% whoami >nul 2>&1 || (
  echo Sign in with your expo.dev account ^(free; create one at https://expo.dev^).
  call %EAS% login || exit /b 1
)

findstr /c:"projectId" app.json >nul || (
  echo.
  echo === Linking the app to an Expo project ^(first time only^)
  call %EAS% init || exit /b 1
  echo.
  echo app.json now holds the project id. Commit and push it: notifications need it.
)

echo.
echo === Building in Expo's cloud ^(about 15 minutes^)
echo The first build asks to create the Android signing key: answer Yes. Expo keeps it safe;
echo every later update must be signed with the same key.
call %EAS% build --profile preview --platform android --wait || exit /b 1

echo.
echo === Downloading the APK
set "BUILDS=%TEMP%\kbk-builds-%RANDOM%.json"
call %EAS% build:list --platform android --status finished --limit 1 --json --non-interactive > "%BUILDS%" || (
  echo Could not read the build. Download it from the link above instead.
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$b = (Get-Content -Raw -LiteralPath '%BUILDS%' | ConvertFrom-Json)[0];" ^
  "$u = $b.artifacts.buildUrl; if (-not $u) { $u = $b.artifacts.applicationArchiveUrl };" ^
  "if (-not $u) { exit 1 };" ^
  "Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile '%APK%'"
set "DOWNLOAD=%ERRORLEVEL%"
del "%BUILDS%" >nul 2>&1
if not "%DOWNLOAD%"=="0" (
  echo Could not download the APK. Use the link and QR code above instead.
  exit /b 1
)
goto done

rem ---------------------------------------------------------------- local (Gradle)
:local
if not defined ANDROID_HOME if exist "%LOCALAPPDATA%\Android\Sdk" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
if not defined ANDROID_HOME (
  echo The Android SDK was not found. Install Android Studio ^(https://developer.android.com/studio^),
  echo open it once so it downloads the SDK, then run this again.
  exit /b 1
)
if not defined JAVA_HOME if exist "%ProgramFiles%\Android\Android Studio\jbr" set "JAVA_HOME=%ProgramFiles%\Android\Android Studio\jbr"
if not defined JAVA_HOME (
  echo Java was not found. Install Android Studio, or set JAVA_HOME to a Java 17 JDK.
  exit /b 1
)

echo.
echo === Making the Android project
rem Set before prebuild: app.config.js allows plain http when the API address uses it.
set "EXPO_PUBLIC_API_URL=%API_URL%"
call npx expo prebuild --platform android --clean --no-install || exit /b 1

echo.
echo === Building the APK for %API_URL% ^(10 to 20 minutes the first time^)
set "NODE_ENV=production"
pushd android
call gradlew.bat assembleRelease
set "GRADLE=%ERRORLEVEL%"
popd
if not "%GRADLE%"=="0" exit /b 1
copy /y "android\app\build\outputs\apk\release\app-release.apk" "%APK%" >nul || exit /b 1
echo.
echo Note: a local build is signed with a test key. Fine for testers; for Google Play use the cloud
echo build, so updates are always signed with the same key.

:done
echo.
echo === Done: %CD%\%APK%
echo Send this file to the phone ^(WhatsApp, Drive or USB^) and open it to install. Android asks once
echo to allow installing apps from that source.
explorer /select,"%CD%\%APK%"
exit /b 0
