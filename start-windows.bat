@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

cd /d "%~dp0"

echo ============================================================
echo   同频演练室 · Windows 一键启动器
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js 环境！
  echo 请先前往 https://nodejs.org 下载安装 Node.js LTS ^(20 或更高版本^)，安装后重新双击本文件即可。
  echo.
  pause
  exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [1/4] 检测到 Node.js 版本: !NODE_VER!

if not exist "node_modules" (
  echo [2/4] 首次运行，正在自动安装运行依赖 ^(约 1~2 分钟，仅需一次^)...
  call npm install
  if errorlevel 1 (
    echo [错误] 依赖安装失败，请检查网络连接后重试。
    pause
    exit /b 1
  )
) else (
  echo [2/4] 运行依赖已就绪。
)

if not exist "dist\index.html" (
  echo [3/4] 正在构建本地界面资源...
  call npm run build
) else (
  echo [3/4] 界面资源已就绪。
)

:KEY_MENU
echo.
echo ------------------------------------------------------------
echo [4/4] 平台 API Key 录入（仅驻留本次内存，不写入任何本地文件）
if not "!DEEPSEEK_API_KEY!"=="" (set ST_DS=[已填入]) else (set ST_DS=[未填入])
if not "!GEMINI_API_KEY!"=="" (set ST_GM=[已填入]) else (set ST_GM=[未填入])
if "!OPENAI_COMPAT_BASE_URL!"=="https://api.openai.com/v1" (set ST_OA=[已填入]) else (set ST_OA=[未填入])
if "!OPENAI_COMPAT_BASE_URL!"=="https://api.anthropic.com/v1" (set ST_CL=[已填入]) else (set ST_CL=[未填入])
if "!OPENAI_COMPAT_BASE_URL!"=="https://ark.cn-beijing.volces.com/api/v3" (set ST_DB=[已填入]) else (set ST_DB=[未填入])

echo   1^) DeepSeek             !ST_DS!
echo   2^) Gemini ^(Google^)      !ST_GM!
echo   3^) ChatGPT ^(OpenAI^)     !ST_OA!
echo   4^) Claude ^(Anthropic^)   !ST_CL!
echo   5^) 豆包 ^(火山方舟^)       !ST_DB!
echo   S^) 完成配置，立即启动网页 ^(直接回车也可启动^)
echo ------------------------------------------------------------
set CHOICE=
set /p CHOICE="输入编号 [1-5] 录入/修改对应平台 Key，或直接回车启动: "
if "!CHOICE!"=="" goto LAUNCH
if /i "!CHOICE!"=="S" goto LAUNCH

if "!CHOICE!"=="1" (
  set /p DEEPSEEK_API_KEY="请粘贴 DeepSeek API Key: "
  goto KEY_MENU
)
if "!CHOICE!"=="2" (
  set /p GEMINI_API_KEY="请粘贴 Gemini API Key: "
  goto KEY_MENU
)
if "!CHOICE!"=="3" (
  set /p OPENAI_COMPAT_API_KEY="请粘贴 ChatGPT ^(OpenAI^) API Key: "
  set OPENAI_COMPAT_BASE_URL=https://api.openai.com/v1
  set OPENAI_COMPAT_MODEL=gpt-5
  goto KEY_MENU
)
if "!CHOICE!"=="4" (
  set /p OPENAI_COMPAT_API_KEY="请粘贴 Claude ^(Anthropic^) API Key: "
  set OPENAI_COMPAT_BASE_URL=https://api.anthropic.com/v1
  set OPENAI_COMPAT_MODEL=claude-sonnet-4-5
  goto KEY_MENU
)
if "!CHOICE!"=="5" (
  set /p OPENAI_COMPAT_API_KEY="请粘贴 豆包 ^(火山方舟^) API Key: "
  set OPENAI_COMPAT_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
  set /p OPENAI_COMPAT_MODEL="请输入豆包模型/接入点 ID ^(直接回车默认 doubao-seed-1-6-250615^): "
  if "!OPENAI_COMPAT_MODEL!"=="" set OPENAI_COMPAT_MODEL=doubao-seed-1-6-250615
  goto KEY_MENU
)
goto KEY_MENU

:LAUNCH
echo.
echo 正在启动同频演练室，浏览器将自动打开 http://localhost:3000 ...
echo ^(关闭本窗口即可停止服务并自动清除内存中的全部密钥^)
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3000"
call npm run start:prod

pause
