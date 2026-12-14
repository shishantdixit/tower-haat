@echo off
rem Builds the KBK Android app (APK) for https://kbk-haat.runasp.net and saves it in mobile\dist\.
rem
rem   build-apk.cmd
rem
rem With Android Studio installed it builds on this PC (no account needed; signed with a test key,
rem fine for testers). Without it, it builds in Expo's cloud (free expo.dev account; Expo keeps the
rem signing key, which Google Play needs). Needs Node.js 24.
setlocal EnableExtensions
cd /d "%~dp0"

set "SDK=%ANDROID_HOME%"
if not defined SDK set "SDK=%LOCALAPPDATA%\Android\Sdk"
if exist "%SDK%\platform-tools" (
  echo Android Studio found: building on this PC.
  call mobile\publish.cmd /local /api https://kbk-haat.runasp.net
) else (
  echo Android Studio not found: building in Expo's cloud.
  call mobile\publish.cmd /cloud
)
exit /b %ERRORLEVEL%
