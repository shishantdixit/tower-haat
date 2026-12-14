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
rem Saved before "shift", which also shifts %0 and so changes %~dp0.
set "ALL_ARGS=%*"
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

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

rem A local build runs from a copy in a short folder (D:\kbk on the project's drive): the native
rem C++ build puts the project path twice into its file names, and Windows tools refuse paths over
rem 260 characters. A real folder, not a drive letter or a link, because Node and Gradle resolve
rem those back to the long path and then see two different roots.
if /i not "%MODE%"=="local" goto path_ok
if defined KBK_REAL_DIR goto path_ok
set "BUILD_DIR=%SCRIPT_DIR:~0,2%\kbk"
echo Copying the app to %BUILD_DIR% to keep file paths short...
robocopy "%SCRIPT_DIR:~0,-1%" "%BUILD_DIR%" /MIR /XD node_modules android ios dist .expo .claude /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 (
  echo Could not copy the app to %BUILD_DIR%.
  exit /b 1
)
set "KBK_REAL_DIR=%SCRIPT_DIR%"
call "%BUILD_DIR%\publish.cmd" %ALL_ARGS%
exit /b %ERRORLEVEL%
:path_ok

where node >nul 2>&1 || (
  echo Node.js is not installed. Get Node.js 24 from https://nodejs.org and run this again.
  exit /b 1
)

for /f %%D in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmm"') do set "STAMP=%%D"
if not exist dist mkdir dist
set "APK=dist\kbk-%STAMP%.apk"

rem Stop Gradle left running by an earlier build: it keeps files in node_modules locked.
if /i "%MODE%"=="local" if exist android\gradlew.bat (
  pushd android
  call gradlew.bat --stop >nul 2>&1
  popd
)

echo.
echo === Installing packages
call npm ci || exit /b 1
rem Native build folders from an earlier run point at old paths: start them afresh.
for /d %%D in (node_modules\*) do if exist "%%D\android\.cxx" rmdir /s /q "%%D\android\.cxx"
for /d %%S in (node_modules\@*) do for /d %%D in ("%%S\*") do if exist "%%D\android\.cxx" rmdir /s /q "%%D\android\.cxx"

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
rem The NDK's C++ build breaks when the SDK path has a space (C:\Users\THIS PC\...): Windows then
rem runs clang++ by its short name (CLANG_~1.EXE), which links without the C++ library ("undefined
rem symbol: operator new"). Use a link to the same folder whose path has no space.
if "%ANDROID_HOME: =%"=="%ANDROID_HOME%" goto sdk_ok
set "SDK_LINK=%SystemDrive%\kbk-android-sdk"
if not exist "%SDK_LINK%" mklink /J "%SDK_LINK%" "%ANDROID_HOME%" >nul
if not exist "%SDK_LINK%\platform-tools" (
  echo The Android SDK path has a space and a link without one could not be made.
  echo Move the SDK to a folder without spaces ^(Android Studio: Settings, Android SDK^), then run this again.
  exit /b 1
)
echo Using %SDK_LINK% for the Android SDK ^(its own path has a space^).
set "ANDROID_HOME=%SDK_LINK%"
set "ANDROID_SDK_ROOT=%SDK_LINK%"
:sdk_ok

rem Some native file names run past 260 characters even from D:\kbk (react-native-gesture-handler's
rem nest deeply). That needs Windows long paths switched on and ninja 1.12 or later, which can use
rem them; the SDK's CMake 3.22 ships ninja 1.10.
reg query "HKLM\SYSTEM\CurrentControlSet\Control\FileSystem" /v LongPathsEnabled 2>nul | find "0x1" >nul
if not errorlevel 1 goto long_paths_ok
echo.
echo The build needs Windows long file paths. Windows now asks for permission to switch them on.
powershell -NoProfile -Command "Start-Process reg.exe -Verb RunAs -Wait -ArgumentList 'add','HKLM\SYSTEM\CurrentControlSet\Control\FileSystem','/v','LongPathsEnabled','/t','REG_DWORD','/d','1','/f'"
reg query "HKLM\SYSTEM\CurrentControlSet\Control\FileSystem" /v LongPathsEnabled 2>nul | find "0x1" >nul
if not errorlevel 1 goto long_paths_ok
echo Long paths are still off. Run this in a Command Prompt opened as administrator, then try again:
echo   reg add HKLM\SYSTEM\CurrentControlSet\Control\FileSystem /v LongPathsEnabled /t REG_DWORD /d 1 /f
exit /b 1
:long_paths_ok
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference = 'Stop';" ^
  "$old = @(Get-ChildItem -Path (Join-Path $env:ANDROID_HOME 'cmake\*\bin\ninja.exe') -ErrorAction SilentlyContinue | Where-Object { [version]((& $_.FullName --version) -replace '[^0-9.]','') -lt [version]'1.12' });" ^
  "if ($old.Count -eq 0) { exit 0 };" ^
  "Write-Host 'Updating ninja to 1.12.1 so the build can use long paths...';" ^
  "$zip = Join-Path $env:TEMP 'kbk-ninja-win.zip'; $dir = Join-Path $env:TEMP 'kbk-ninja-1.12.1';" ^
  "Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/ninja-build/ninja/releases/download/v1.12.1/ninja-win.zip' -OutFile $zip;" ^
  "Expand-Archive -Force -LiteralPath $zip -DestinationPath $dir;" ^
  "foreach ($n in $old) { Copy-Item -Force -LiteralPath $n.FullName -Destination ($n.FullName -replace 'ninja\.exe$','ninja-1.10.exe'); Copy-Item -Force -LiteralPath (Join-Path $dir 'ninja.exe') -Destination $n.FullName; Write-Host ('  ' + $n.FullName) }"
if errorlevel 1 (
  echo Could not update ninja. Use the cloud build instead: publish.cmd /cloud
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
rem CI=1: no questions (the short-folder copy is not a git repository).
set "CI=1"
call npx expo prebuild --platform android --clean --no-install || exit /b 1

echo.
echo === Building the APK for %API_URL% ^(10 to 20 minutes the first time^)
set "NODE_ENV=production"
pushd android
echo The full build output goes to mobile\dist\build-log.txt
rem Only arm64-v8a, which every current Android phone uses: a quarter of the native build time
rem and a much smaller APK.
call gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a --console=plain > "..\dist\build-log.txt" 2>&1
set "GRADLE=%ERRORLEVEL%"
popd
if "%GRADLE%"=="0" goto gradle_ok
echo.
echo === The build failed. What went wrong:
powershell -NoProfile -Command ^
  "$f = 'dist\build-log.txt'; $errors = Select-String -LiteralPath $f -Pattern 'error:' | Select-Object -First 12 | ForEach-Object { $_.Line }; $wrong = Select-String -LiteralPath $f -Pattern 'What went wrong' -Context 0,4 | ForEach-Object { $_.ToString() }; if ($errors -or $wrong) { $errors; $wrong } else { Get-Content -LiteralPath $f -Tail 40 }"
echo.
if defined KBK_REAL_DIR (
  if not exist "%KBK_REAL_DIR%dist" mkdir "%KBK_REAL_DIR%dist"
  copy /y "dist\build-log.txt" "%KBK_REAL_DIR%dist\build-log.txt" >nul
)
echo Send mobile\dist\build-log.txt to get help with it.
exit /b 1
:gradle_ok
copy /y "android\app\build\outputs\apk\release\app-release.apk" "%APK%" >nul || exit /b 1
echo.
echo Note: a local build is signed with a test key. Fine for testers; for Google Play use the cloud
echo build, so updates are always signed with the same key.

:done
set "SHOW=%CD%\%APK%"
if not defined KBK_REAL_DIR goto show
if not exist "%KBK_REAL_DIR%dist" mkdir "%KBK_REAL_DIR%dist"
copy /y "%APK%" "%KBK_REAL_DIR%%APK%" >nul && set "SHOW=%KBK_REAL_DIR%%APK%"
:show
echo.
echo === Done: %SHOW%
echo Send this file to the phone ^(WhatsApp, Drive or USB^) and open it to install. Android asks once
echo to allow installing apps from that source.
explorer /select,"%SHOW%"
exit /b 0
