#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "============================================================"
echo "  同频演练室 · macOS / Linux 一键启动器"
echo "============================================================"
echo ""

# 1. 检测或自动准备便携版 Node.js（免 sudo、免手动安装）
if ! command -v node >/dev/null 2>&1; then
  if [ -x "./.node/bin/node" ]; then
    export PATH="$PWD/.node/bin:$PATH"
  else
    echo "[1/4] 本机未检测到 Node.js，正在自动下载便携版运行环境 (仅首次需要)..."
    OS_RAW="$(uname -s)"
    ARCH_RAW="$(uname -m)"
    case "$OS_RAW" in
      Darwin) NODE_OS="darwin" ;;
      Linux)  NODE_OS="linux" ;;
      *)
        echo "[错误] 暂不支持当前系统 ($OS_RAW)，请手动安装 Node.js LTS (v20+) 后重试。"
        exit 1
        ;;
    esac
    case "$ARCH_RAW" in
      arm64|aarch64) NODE_ARCH="arm64" ;;
      x86_64|amd64)  NODE_ARCH="x64" ;;
      *)
        echo "[错误] 暂不支持当前芯片架构 ($ARCH_RAW)，请手动安装 Node.js LTS (v20+) 后重试。"
        exit 1
        ;;
    esac

    NODE_VER_TAG="v22.14.0"
    NODE_DIR_NAME="node-${NODE_VER_TAG}-${NODE_OS}-${NODE_ARCH}"
    NODE_URL="https://nodejs.org/dist/${NODE_VER_TAG}/${NODE_DIR_NAME}.tar.gz"
    TMP_TAR="$(mktemp -t tongpin-node.XXXXXX.tar.gz)"
    curl -fsSL "$NODE_URL" -o "$TMP_TAR"
    rm -rf ./.node
    mkdir -p ./.node
    tar -xzf "$TMP_TAR" --strip-components=1 -C ./.node
    rm -f "$TMP_TAR"
    export PATH="$PWD/.node/bin:$PATH"
  fi
fi

echo "[1/4] 运行环境已就绪: Node.js $(node -v)"

# 2. 首次自动安装依赖
if [ ! -d "node_modules" ]; then
  echo "[2/4] 首次运行，正在自动安装依赖 (仅需一次，请稍候)..."
  npm install
else
  echo "[2/4] 运行依赖已就绪。"
fi

# 3. 自动构建前端资源
if [ ! -f "dist/index.html" ]; then
  echo "[3/4] 正在构建本地界面资源..."
  npm run build
else
  echo "[3/4] 界面资源已就绪。"
fi

# 4. 一步选择平台并粘贴 API Key，确认后立即启动
trim_secret() {
  printf '%s' "$1" | tr -d '\r\n"'\'' '
}

echo ""
if [ -f ".env" ]; then
  echo "[提示] 检测到当前目录已存在 .env 配置文件，直接回车即可沿用其中的 API Key 启动。"
fi
echo "------------------------------------------------------------"
echo "[4/4] 选择 AI 平台并输入 API Key（输入隐藏，仅驻留本次内存）"
echo "  1) DeepSeek"
echo "  2) Gemini (Google)"
echo "  3) ChatGPT (OpenAI)"
echo "  4) Claude (Anthropic)"
echo "  5) 豆包 (火山方舟)"
echo "  直接回车：跳过 / 沿用 .env 配置并立即启动网页"
echo "------------------------------------------------------------"
read -r -p "请输入编号 [1-5] 或直接回车启动: " CHOICE
CHOICE="$(trim_secret "${CHOICE:-}")"

case "${CHOICE:-}" in
  1)
    read -r -s -p "请粘贴 DeepSeek API Key 并回车启动: " INPUT_KEY
    echo ""
    CLEAN_KEY="$(trim_secret "${INPUT_KEY:-}")"
    [ -n "$CLEAN_KEY" ] && export DEEPSEEK_API_KEY="$CLEAN_KEY"
    ;;
  2)
    read -r -s -p "请粘贴 Gemini API Key 并回车启动: " INPUT_KEY
    echo ""
    CLEAN_KEY="$(trim_secret "${INPUT_KEY:-}")"
    [ -n "$CLEAN_KEY" ] && export GEMINI_API_KEY="$CLEAN_KEY"
    ;;
  3)
    read -r -s -p "请粘贴 ChatGPT (OpenAI) API Key 并回车启动: " INPUT_KEY
    echo ""
    CLEAN_KEY="$(trim_secret "${INPUT_KEY:-}")"
    if [ -n "$CLEAN_KEY" ]; then
      export OPENAI_COMPAT_API_KEY="$CLEAN_KEY"
      export OPENAI_COMPAT_BASE_URL="https://api.openai.com/v1"
      export OPENAI_COMPAT_MODEL="gpt-5"
    fi
    ;;
  4)
    read -r -s -p "请粘贴 Claude (Anthropic) API Key 并回车启动: " INPUT_KEY
    echo ""
    CLEAN_KEY="$(trim_secret "${INPUT_KEY:-}")"
    if [ -n "$CLEAN_KEY" ]; then
      export OPENAI_COMPAT_API_KEY="$CLEAN_KEY"
      export OPENAI_COMPAT_BASE_URL="https://api.anthropic.com/v1"
      export OPENAI_COMPAT_MODEL="claude-sonnet-4-5"
    fi
    ;;
  5)
    read -r -s -p "请粘贴 豆包 (火山方舟) API Key: " INPUT_KEY
    echo ""
    read -r -p "请输入豆包模型/接入点 ID (直接回车默认 doubao-seed-1-6-250615): " INPUT_MODEL
    CLEAN_KEY="$(trim_secret "${INPUT_KEY:-}")"
    CLEAN_MODEL="$(trim_secret "${INPUT_MODEL:-}")"
    if [ -n "$CLEAN_KEY" ]; then
      export OPENAI_COMPAT_API_KEY="$CLEAN_KEY"
      export OPENAI_COMPAT_BASE_URL="https://ark.cn-beijing.volces.com/api/v3"
      export OPENAI_COMPAT_MODEL="${CLEAN_MODEL:-doubao-seed-1-6-250615}"
    fi
    ;;
  *)
    ;;
esac

# 默认仅监听本机 127.0.0.1，防止公共 Wi-Fi 下被局域网他人访问
export HOST="127.0.0.1"
echo ""
read -r -p "是否允许同一家庭 Wi-Fi 下的 iPhone/手机访问？(输入 y 开启，直接回车仅本机访问): " LAN_MODE
if [ "${LAN_MODE:-}" = "y" ] || [ "${LAN_MODE:-}" = "Y" ]; then
  export HOST="0.0.0.0"
  LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}' || true)"
  if [ -n "${LAN_IP:-}" ]; then
    echo "[提示] 已开启局域网访问，可在 iPhone Safari 打开: http://${LAN_IP}:3000"
  else
    echo "[提示] 已开启局域网访问，请在 iPhone Safari 打开: http://<电脑局域网IP>:3000"
  fi
fi

echo ""
echo "正在启动同频演练室，服务就绪后浏览器将自动打开 http://localhost:3000"
echo "(按 Ctrl+C 停止服务并自动清除内存中的密钥)"
echo ""

(
  for _ in $(seq 1 30); do
    if curl -fsS "http://127.0.0.1:3000/api/health" >/dev/null 2>&1; then
      break
    fi
    sleep 0.5
  done
  if command -v open >/dev/null 2>&1; then
    open "http://localhost:3000" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://localhost:3000" >/dev/null 2>&1 || true
  fi
) &

exec npm run start:prod
