#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "============================================================"
echo "  同频演练室 · macOS / Linux 一键启动器"
echo "============================================================"
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "[错误] 未检测到 Node.js 环境！"
  echo "请先前往 https://nodejs.org 安装 Node.js LTS (20 或更高版本)，安装后重新双击运行即可。"
  exit 1
fi

echo "[1/4] 检测到 Node.js 版本: $(node -v)"

if [ ! -d "node_modules" ]; then
  echo "[2/4] 首次运行，正在自动安装运行依赖 (仅需一次，请稍候)..."
  npm install
else
  echo "[2/4] 运行依赖已就绪。"
fi

if [ ! -f "dist/index.html" ]; then
  echo "[3/4] 正在构建本地界面资源..."
  npm run build
else
  echo "[3/4] 界面资源已就绪。"
fi

while true; do
  echo ""
  echo "------------------------------------------------------------"
  echo "[4/4] 平台 API Key 录入（输入隐藏，仅驻留本次内存，绝不落盘）"
  ST_DS="[未填入]"; [ -n "${DEEPSEEK_API_KEY:-}" ] && ST_DS="[已填入]"
  ST_GM="[未填入]"; [ -n "${GEMINI_API_KEY:-}" ] && ST_GM="[已填入]"
  ST_OA="[未填入]"; [ "${OPENAI_COMPAT_BASE_URL:-}" = "https://api.openai.com/v1" ] && [ -n "${OPENAI_COMPAT_API_KEY:-}" ] && ST_OA="[已填入]"
  ST_CL="[未填入]"; [ "${OPENAI_COMPAT_BASE_URL:-}" = "https://api.anthropic.com/v1" ] && [ -n "${OPENAI_COMPAT_API_KEY:-}" ] && ST_CL="[已填入]"
  ST_DB="[未填入]"; [ "${OPENAI_COMPAT_BASE_URL:-}" = "https://ark.cn-beijing.volces.com/api/v3" ] && [ -n "${OPENAI_COMPAT_API_KEY:-}" ] && ST_DB="[已填入]"

  echo "  1) DeepSeek             $ST_DS"
  echo "  2) Gemini (Google)      $ST_GM"
  echo "  3) ChatGPT (OpenAI)     $ST_OA"
  echo "  4) Claude (Anthropic)   $ST_CL"
  echo "  5) 豆包 (火山方舟)       $ST_DB"
  echo "  S) 完成配置，立即启动网页 (直接回车也可启动)"
  echo "------------------------------------------------------------"
  read -r -p "输入编号 [1-5] 录入/修改对应平台 Key，或直接回车启动: " CHOICE

  case "${CHOICE:-S}" in
    1)
      read -r -s -p "请粘贴 DeepSeek API Key (输入隐藏): " INPUT_KEY
      echo ""
      [ -n "$INPUT_KEY" ] && export DEEPSEEK_API_KEY="$INPUT_KEY"
      ;;
    2)
      read -r -s -p "请粘贴 Gemini API Key (输入隐藏): " INPUT_KEY
      echo ""
      [ -n "$INPUT_KEY" ] && export GEMINI_API_KEY="$INPUT_KEY"
      ;;
    3)
      read -r -s -p "请粘贴 ChatGPT (OpenAI) API Key (输入隐藏): " INPUT_KEY
      echo ""
      if [ -n "$INPUT_KEY" ]; then
        export OPENAI_COMPAT_API_KEY="$INPUT_KEY"
        export OPENAI_COMPAT_BASE_URL="https://api.openai.com/v1"
        export OPENAI_COMPAT_MODEL="gpt-5"
      fi
      ;;
    4)
      read -r -s -p "请粘贴 Claude (Anthropic) API Key (输入隐藏): " INPUT_KEY
      echo ""
      if [ -n "$INPUT_KEY" ]; then
        export OPENAI_COMPAT_API_KEY="$INPUT_KEY"
        export OPENAI_COMPAT_BASE_URL="https://api.anthropic.com/v1"
        export OPENAI_COMPAT_MODEL="claude-sonnet-4-5"
      fi
      ;;
    5)
      read -r -s -p "请粘贴 豆包 (火山方舟) API Key (输入隐藏): " INPUT_KEY
      echo ""
      read -r -p "请输入豆包模型/接入点 ID (直接回车默认 doubao-seed-1-6-250615): " INPUT_MODEL
      if [ -n "$INPUT_KEY" ]; then
        export OPENAI_COMPAT_API_KEY="$INPUT_KEY"
        export OPENAI_COMPAT_BASE_URL="https://ark.cn-beijing.volces.com/api/v3"
        export OPENAI_COMPAT_MODEL="${INPUT_MODEL:-doubao-seed-1-6-250615}"
      fi
      ;;
    s|S)
      break
      ;;
    *)
      ;;
  esac
done

echo ""
echo "正在启动同频演练室，浏览器将自动打开 http://localhost:3000"
echo "(按 Ctrl+C 停止服务并自动清除内存中的全部密钥)"
echo ""

(
  sleep 2
  if command -v open >/dev/null 2>&1; then
    open "http://localhost:3000" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://localhost:3000" >/dev/null 2>&1 || true
  fi
) &

exec npm run start:prod
