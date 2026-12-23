@echo off
chcp 65001 >nul
cd /d "%~dp0"
if exist "desktop\package.json" goto RUN_BUILD
if exist "..\package.json" cd ..

:RUN_BUILD
echo === Dang dong goi ung dung Lich Viet Cham Cong cho Windows ===
echo Thu muc hien tai: %cd%
echo.

echo "%cd%" | findstr /C:"&" >nul
if not errorlevel 1 goto PATH_ERROR

echo [1/4] Cai dat thu vien Web...
call npm install --legacy-peer-deps --foreground-scripts
if errorlevel 1 goto ERR_WEB_INSTALL

echo.
echo [2/4] Bien dich giao dien Web...
call node node_modules\vite\bin\vite.js build
if errorlevel 1 goto ERR_WEB_BUILD

echo.
echo [3/4] Cai dat thu vien dong goi Windows Desktop...
cd desktop
call npm install --legacy-peer-deps --foreground-scripts
if errorlevel 1 goto ERR_ELECTRON_INSTALL

echo.
echo [4/4] Tao file cai dat .exe...
call npm run build:win
if errorlevel 1 goto ERR_EXE_BUILD

echo.
echo === HOAN TAT! Da tao file .exe trong thu muc desktop\release ===
explorer "%cd%\release"
pause
exit /b 0

:PATH_ERROR
echo [CANH BAO] Duong dan thu muc dang chua ky tu dac biet.
echo Vui long doi ten thu muc thanh ten khong dau, khong co dau va. Vi du: D:\LichViet
pause
exit /b 1

:ERR_WEB_INSTALL
echo [LOI] Cai dat thu vien Web that bai. Hay kiem tra Node.js hoac ket noi mang.
pause
exit /b 1

:ERR_WEB_BUILD
echo [LOI] Bien dich Web that bai. Neu dung Node v26+, hay chay: npm install-scripts approve esbuild
pause
exit /b 1

:ERR_ELECTRON_INSTALL
echo [LOI] Cai dat Electron that bai. Hay kiem tra ket noi mang hoac thu Node.js LTS v20/v22.
pause
exit /b 1

:ERR_EXE_BUILD
echo [LOI] Dong goi .exe that bai. Thu mo CMD voi quyen Administrator roi chay lai.
pause
exit /b 1
