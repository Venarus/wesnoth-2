@echo off
title Wesnoth 2 Sunucusu
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0sunucu\sunucu.ps1" %*
pause
