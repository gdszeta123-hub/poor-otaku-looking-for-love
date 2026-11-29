@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

cd /d "%~dp0"

echo ============================================================
echo   同频演练室 · Windows 一键启动器
echo ============================================================
echo.

REM 1. 检测或自动准备便携版 Node.js（免管理员权限、免手动安装）
where node >nul 2>nul
if errorlevel 1 (
  if exist "%~dp0.node\node.exe" (
    set "PATH=%~dp0.node;%PATH%"
  ) else (
    echo [1/4] 本机未检测到 Node.js，正在自动下载便携版运行环境 ^(仅首次需要，约 30 秒^)...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $zip=Join-Path $env:TEMP 'tongpin-node.zip'; $ext=Join-Path $env:TEMP 'tongpin-node-ext'; Invoke-WebRequest -Uri 'https://nodejs.org/dist/v22.14.0/node-v22.14.0-win-x64.zip' -OutFile $zip; if(Test-Path $ext){Remove-Item $ext -Recurse -Force}; Expand-Archive -Path $zip -DestinationPath $ext -Force; $src=Join-Path $ext 'node-v22.14.0-win-x64'; $dst=Join-Path (Get-Location) '.node'; if(Test-Path $dst){Remove-Item $dst -Recurse -Force}; Move-Item -Path $src -Destination $dst; Remove-Item $zip -Force; Remove-Item $ext -Recurse -Force"
    if errorlevel 1 (
      echo [错误] 自动下载 Node.js 失败，请检查网络连接后重试。
      pause
      exit /b 1
    )
    set "PATH=%~dp0.node;%PATH%"
  )
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [1/4] 运行环境已就绪: Node.js !NODE_VER!

REM 2. 首次自动安装依赖
if not exist "node_modules" (
  echo [2/4] 首次运行，正在自动安装依赖 ^(仅需一次^)...
  call npm install
  if errorlevel 1 (
    echo [错误] 依赖安装失败，请检查网络连接后重试。
    pause
    exit /b 1
  )
) else (
  echo [2/4] 运行依赖已就绪。
)

REM 3. 自动构建前端资源
if not exist "dist\index.html" (
  echo [3/4] 正在构建本地界面资源...
  call npm run build
  if errorlevel 1 (
    echo [错误] 界面构建失败，请重试。
    pause
    exit /b 1
  )
) else (
  echo [3/4] 界面资源已就绪。
)

REM 4. 一步选择平台并粘贴 API Key，确认后立即启动
echo.
if exist ".env" (
  echo [提示] 检测到当前目录已存在 .env 配置文件，直接回车即可沿用其中的 API Key 启动。
)
echo ------------------------------------------------------------
echo [4/4] 选择 AI 平台并输入 API Key ^(仅驻留本次内存，关闭即清除^)
echo   1^) DeepSeek
echo   2^) Gemini ^(Google^)
echo   3^) ChatGPT ^(OpenAI^)
echo   4^) Claude ^(Anthropic^)
echo   5^) 豆包 ^(火山方舟^)
echo   直接回车：跳过 / 沿用 .env 配置并立即启动网页
echo ------------------------------------------------------------
set CHOICE=
set /p CHOICE="请输入编号 [1-5] 或直接回车启动: "
set "CHOICE=!CHOICE: =!"

if "!CHOICE!"=="1" (
  set /p DEEPSEEK_API_KEY="请粘贴 DeepSeek API Key 并回车: "
  set "DEEPSEEK_API_KEY=!DEEPSEEK_API_KEY:"=!"
  set "DEEPSEEK_API_KEY=!DEEPSEEK_API_KEY: =!"
) else if "!CHOICE!"=="2" (
  set /p GEMINI_API_KEY="请粘贴 Gemini API Key 并回车: "
  set "GEMINI_API_KEY=!GEMINI_API_KEY:"=!"
  set "GEMINI_API_KEY=!GEMINI_API_KEY: =!"
) else if "!CHOICE!"=="3" (
  set /p OPENAI_COMPAT_API_KEY="请粘贴 ChatGPT ^(OpenAI^) API Key 并回车: "
  set "OPENAI_COMPAT_API_KEY=!OPENAI_COMPAT_API_KEY:"=!"
  set "OPENAI_COMPAT_API_KEY=!OPENAI_COMPAT_API_KEY: =!"
  set OPENAI_COMPAT_BASE_URL=https://api.openai.com/v1
  set OPENAI_COMPAT_MODEL=gpt-5
) else if "!CHOICE!"=="4" (
  set /p OPENAI_COMPAT_API_KEY="请粘贴 Claude ^(Anthropic^) API Key 并回车: "
  set "OPENAI_COMPAT_API_KEY=!OPENAI_COMPAT_API_KEY:"=!"
  set "OPENAI_COMPAT_API_KEY=!OPENAI_COMPAT_API_KEY: =!"
  set OPENAI_COMPAT_BASE_URL=https://api.anthropic.com/v1
  set OPENAI_COMPAT_MODEL=claude-sonnet-4-5
) else if "!CHOICE!"=="5" (
  set /p OPENAI_COMPAT_API_KEY="请粘贴 豆包 ^(火山方舟^) API Key: "
  set "OPENAI_COMPAT_API_KEY=!OPENAI_COMPAT_API_KEY:"=!"
  set "OPENAI_COMPAT_API_KEY=!OPENAI_COMPAT_API_KEY: =!"
  set OPENAI_COMPAT_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
  set /p OPENAI_COMPAT_MODEL="请输入豆包模型/接入点 ID ^(直接回车默认 doubao-seed-1-6-250615^): "
  set "OPENAI_COMPAT_MODEL=!OPENAI_COMPAT_MODEL:"=!"
  set "OPENAI_COMPAT_MODEL=!OPENAI_COMPAT_MODEL: =!"
  if "!OPENAI_COMPAT_MODEL!"=="" set OPENAI_COMPAT_MODEL=doubao-seed-1-6-250615
)

REM 立即清屏，避免刚粘贴的 API Key 残留在终端画面中
cls
echo ============================================================
echo   同频演练室 · Windows 本地隐私启动
echo ============================================================
echo.

REM 默认仅监听本机 127.0.0.1，防止公共 Wi-Fi 下被局域网他人访问
set HOST=127.0.0.1
set LAN_MODE=
set /p LAN_MODE="是否允许同一家庭 Wi-Fi 下的 iPhone/手机访问？^(输入 y 开启，直接回车仅本机访问^): "
if /i "!LAN_MODE!"=="y" (
  set HOST=0.0.0.0
  echo [提示] 已开启局域网访问，可在手机 Safari 打开以下局域网地址：
  for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do (
    for /f "tokens=1" %%b in ("%%a") do (
      set "CAND_IP=%%b"
      if not "!CAND_IP:~0,8!"=="169.254." (
        echo        候选局域网地址: http://!CAND_IP!:3000
      )
    )
  )
)

echo.
echo 正在启动同频演练室，服务就绪后浏览器将自动打开 http://localhost:3000 ...
echo ^(关闭本窗口即可停止服务并自动清除内存中的密钥^)
echo.

start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 30;$i++){try{$r=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/health' -TimeoutSec 1;if($r.StatusCode -eq 200){Start-Process 'http://localhost:3000';exit}}catch{};Start-Sleep -Milliseconds 500};Start-Process 'http://localhost:3000'"
call npm run start:prod

pause
