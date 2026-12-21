@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Heart of the Zone - post for VK

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js not found. Install it from https://nodejs.org and try again.
  echo.
  pause
  exit /b 1
)

node tools/vk-post.mjs %*
echo.
pause
