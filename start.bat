@echo off
chcp 65001 >nul
title SIX Bar · 点单系统

echo.
echo  🍸 SIX Bar - 正在启动...
echo.

if not exist "cloudflared.exe" (
    echo  ⬇️  正在下载 cloudflared（用于公网访问）...
    echo.
    powershell -Command "& {[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile 'cloudflared.exe'}"
    if exist "cloudflared.exe" (
        echo  ✅ 下载完成
    ) else (
        echo.
        echo  ⚠️  下载失败，请手动下载：
        echo  https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
        echo  放到本目录，重命名为 cloudflared.exe
        echo.
        pause
        exit /b
    )
)

echo  🚀 启动服务器...
echo.
node server.js
pause
