@echo off
chcp 65001 >nul
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo 没有找到 Python。请先安装 Python 3，或在本目录手动运行：
  echo python -m http.server 8787 --bind 127.0.0.1
  pause
  exit /b 1
)
echo 正在启动校园沙盘：http://127.0.0.1:8787/
start "" http://127.0.0.1:8787/
python -m http.server 8787 --bind 127.0.0.1
