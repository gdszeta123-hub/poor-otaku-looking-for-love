# 同频演练室（Tongpin Training Studio）

面向游戏与日常兴趣同好的异性沟通模拟训练应用，支持多场景对话演练、实时表达评分与复盘、成就徽章系统、本地知识库阅读与移动端 PWA 体验。

## 核心功能

- **多场景模拟演练**：支持男生版 / 女生版切换、多位性格与节奏各异的模拟对象、随机盲盒匹配及 5 大互动阶段训练。
- **实时军师反馈与复盘**：逐轮分析好感度变化、情绪信号与五维沟通表现，支持演练结束生成综合复盘并导出 Markdown / PDF。
- **个人档案与成长诊断**：自定义网名、兴趣与沟通卡点，生成针对性沟通建议与进阶路线。
- **成就与动态徽章**：记录演练里程碑、五维能力进化曲线与限时动态荣誉徽章。
- **知识库与联网情报**：内置开源 `goutoujunshi` 知识包阅读与重点注入，并支持按需联网补充最新兴趣话题。
- **多平台模型支持**：支持 DeepSeek、Gemini、ChatGPT、Claude、豆包五大平台，并可在页面内一键拉取对应平台最新模型列表。

## 快速开始

### 1. 本地电脑运行

需要提前安装 [Node.js LTS（v20+）](https://nodejs.org/)：

- **Windows**：双击 `start-windows.bat`
- **macOS / Linux**：双击 `start-macos-linux.command`

按提示选择对应 AI 平台并输入 API Key（仅在当前运行会话的内存中生效，不写入磁盘文件），启动后自动打开 `http://localhost:3000`。

也可以通过命令行启动：

```bash
npm install
npm run build
npm run start:prod
```

### 2. 云端部署与手机访问

本仓库根目录包含 `render.yaml`，可直接部署至 Render 等 Node.js 托管平台：

1. 在托管平台导入本仓库。
2. 在环境变量中填入以下任意一组 API Key 即可运行：

| 平台 | 环境变量 | 说明 |
| --- | --- | --- |
| DeepSeek | `DEEPSEEK_API_KEY` | 默认端点 `https://api.deepseek.com` |
| Gemini | `GEMINI_API_KEY` | Google Gemini API |
| ChatGPT / Claude / 豆包 | `OPENAI_COMPAT_API_KEY` | 搭配网页内 API 配置选择对应平台与模型 |

部署完成后，手机浏览器打开生成的 HTTPS 地址即可使用，也可通过浏览器菜单「添加到主屏幕」以独立应用形式打开。

## 隐私与数据说明

- 个人档案、对话复盘、笔记与成就记录默认仅保存在用户浏览器本地，可随时在页面内按项或一键清空。
- API 密钥仅通过服务端环境变量或启动器内存传入，不会写入代码仓库或前端静态文件。

## 开源致谢

- 基础沟通方法论文档源自开源项目 `shengjidaguai-china/goutoujunshi`（MIT License）。
