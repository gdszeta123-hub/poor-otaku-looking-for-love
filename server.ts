import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { getSkillCatalog, readSkillDoc } from './server/goutoujunshiLoader.ts';
import {
  diagnoseUserProfile,
  generateRandomScenario,
  generateReplyAssist,
  generateSessionDebrief,
  getAvailableEngines,
  getCompatProviderPresets,
  getRuntimeApiConfig,
  getServerSecretStatus,
  learnLiveWebIntel,
  resetRuntimeApiConfig,
  runSimulationTurn,
  testEngineConnection,
  triggerRandomEvent,
  updateRuntimeApiConfig,
} from './server/geminiService.ts';
import { fetchLatestModelsCatalog } from './server/liveModelFetcher.ts';
import type { ApiEngineId, ModelCatalogTarget, ToneStyleId } from './src/types/training.ts';

const PORT = Number(process.env.PORT) || 3000;

const VALID_ENGINES: ApiEngineId[] = [
  'auto',
  'deepseek-flash',
  'deepseek-v4-pro',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'openai-compat',
];

const VALID_TONE_STYLES: ToneStyleId[] = [
  'default',
  'humorous',
  'sincere',
  'enthusiastic',
  'aloof',
];

function sanitizeToneStyle(raw: unknown): ToneStyleId {
  if (typeof raw === 'string' && VALID_TONE_STYLES.includes(raw as ToneStyleId)) {
    return raw as ToneStyleId;
  }
  return 'default';
}

function sanitizeEngine(raw: unknown): ApiEngineId {
  if (raw === 'deepseek-chat') return 'deepseek-flash';
  if (raw === 'deepseek-reasoner') return 'deepseek-v4-pro';
  if (typeof raw === 'string' && VALID_ENGINES.includes(raw as ApiEngineId)) {
    return raw as ApiEngineId;
  }
  return 'auto';
}

function extractErrorMessage(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);

  if (
    raw.includes('503') ||
    raw.includes('UNAVAILABLE') ||
    raw.includes('high demand') ||
    raw.includes('overloaded')
  ) {
    return {
      status: 503,
      code: 'MODEL_OVERLOADED',
      message:
        '当前模型处于访问高峰拥堵状态（503），自动重试后仍繁忙。请在上方 API 通道切换栏一键切换至「Gemini 3.1 极速」或「自动容灾切换」后重试。',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      code: 'API_KEY_ERROR',
      message: '当前 API 密钥无效或权限不足，请在启动器引导或云平台密钥面板中重新填写有效密钥。',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message:
        '当前模型通道已达配额上限（429），请在上方 API 通道栏切换至其他可用通道，或在启动配置中更换有效密钥。',
    };
  }
  return {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: raw || '服务端处理请求时发生未知错误，请稍后重试。',
  };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '2mb' }));

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    const engines = getAvailableEngines();
    const skillCatalog = getSkillCatalog();
    res.json({
      ok: true,
      service: 'tongpin-training-studio',
      availableEnginesCount: engines.filter((e) => e.available && e.id !== 'auto').length,
      skillPackInstalled: skillCatalog.installed,
      skillDocsCount: skillCatalog.docs.length,
      timestamp: new Date().toISOString(),
    });
  });

  // 0. Available API / Model Engines & Non-Secret Runtime Config
  app.get('/api/engine/status', (_req, res) => {
    const runtimeConfig = getRuntimeApiConfig();
    res.json({
      engines: getAvailableEngines(),
      defaultEngine: runtimeConfig.defaultEngine,
      runtimeConfig,
      secretStatus: getServerSecretStatus(),
      providerPresets: getCompatProviderPresets(),
    });
  });

  // 0b. Update non-secret API routing, allowlisted provider preset & model mapping
  app.put('/api/engine/config', (req, res) => {
    try {
      const body = req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        res.status(400).json({ error: '无效的配置参数格式。' });
        return;
      }
      const updated = updateRuntimeApiConfig(body);
      res.json({
        runtimeConfig: updated,
        engines: getAvailableEngines(),
        secretStatus: getServerSecretStatus(),
      });
    } catch (err) {
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 0c. Reset runtime API routing settings to defaults
  app.post('/api/engine/config/reset', (_req, res) => {
    const runtimeConfig = resetRuntimeApiConfig();
    res.json({
      runtimeConfig,
      engines: getAvailableEngines(),
      secretStatus: getServerSecretStatus(),
    });
  });

  // 0d. Live server-side connection test for a configured engine channel
  app.post('/api/engine/test', async (req, res) => {
    try {
      const engineId = sanitizeEngine(req.body?.engineId);
      const result = await testEngineConnection(engineId);
      res.json(result);
    } catch (err) {
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 0e. One-click model list fetcher for the 5 core platforms (DeepSeek / Gemini / ChatGPT / Claude / Doubao)
  const VALID_CATALOG_TARGETS: ModelCatalogTarget[] = [
    'deepseek',
    'gemini',
    'openai',
    'anthropic',
    'doubao',
    'env',
  ];

  app.get('/api/engine/models', async (req, res) => {
    try {
      const rawProvider = typeof req.query.provider === 'string' ? req.query.provider : 'deepseek';
      const provider: ModelCatalogTarget = VALID_CATALOG_TARGETS.includes(
        rawProvider as ModelCatalogTarget
      )
        ? (rawProvider as ModelCatalogTarget)
        : 'deepseek';
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const catalog = await fetchLatestModelsCatalog(provider, forceRefresh);
      res.json(catalog);
    } catch (err) {
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 1. Installed goutoujunshi Skill Pack Catalog
  app.get('/api/skill/catalog', (_req, res) => {
    try {
      const catalog = getSkillCatalog();
      res.json(catalog);
    } catch (err) {
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 2. Read individual goutoujunshi Skill Markdown Document
  app.get('/api/skill/doc', (req, res) => {
    try {
      const docPath = typeof req.query.path === 'string' ? req.query.path : '';
      const doc = readSkillDoc(docPath);
      if (!doc) {
        res.status(404).json({ error: '未找到对应的 goutoujunshi 知识包文档或路径非法。' });
        return;
      }
      res.json(doc);
    } catch (err) {
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 3. Personalized User Background Diagnosis & Roadmap
  app.post('/api/profile/diagnose', async (req, res) => {
    try {
      const { profile, intelItems, apiEngine } = req.body ?? {};
      if (!profile || typeof profile !== 'object') {
        res.status(400).json({ error: '缺少有效的用户背景档案数据。' });
        return;
      }
      const result = await diagnoseUserProfile(
        profile,
        Array.isArray(intelItems) ? intelItems : [],
        sanitizeEngine(apiEngine)
      );
      res.json(result);
    } catch (err) {
      console.error('[POST /api/profile/diagnose]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 4. Simulated Opposite-Sex Conversation Turn + Real-time goutoujunshi Coaching
  app.post('/api/chat/turn', async (req, res) => {
    try {
      const {
        userProfile,
        persona,
        stageId,
        stageName,
        stageObjective,
        currentAffinity,
        history,
        userMessage,
        intelItems,
        activeSkillPaths,
        apiEngine,
        activeTwist,
        activeScript,
        toneStyle,
      } = req.body ?? {};

      if (!userProfile || !persona || !userMessage || typeof userMessage !== 'string') {
        res.status(400).json({ error: '请求缺少必要的角色、档案或对话内容。' });
        return;
      }

      const result = await runSimulationTurn({
        userProfile,
        persona,
        stageId: stageId || 'icebreaker',
        stageName: stageName || '阶段一：同好破冰',
        stageObjective: stageObjective || '建立自然舒适的第一印象',
        currentAffinity: typeof currentAffinity === 'number' ? currentAffinity : 40,
        history: Array.isArray(history) ? history : [],
        userMessage: userMessage.trim(),
        intelItems: Array.isArray(intelItems) ? intelItems : [],
        activeSkillPaths: Array.isArray(activeSkillPaths) ? activeSkillPaths : [],
        apiEngine: sanitizeEngine(apiEngine),
        activeTwist: activeTwist || null,
        activeScript: activeScript || null,
        toneStyle: sanitizeToneStyle(toneStyle),
      });

      res.json(result);
    } catch (err) {
      console.error('[POST /api/chat/turn]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 4b. Random Blindbox Persona / Random Opening Scenario Generator
  app.post('/api/chat/random-scenario', async (req, res) => {
    try {
      const {
        mode,
        userProfile,
        existingPersona,
        stageId,
        stageName,
        activeScript,
        previousOpening,
        intelItems,
        apiEngine,
      } = req.body ?? {};
      if (!userProfile) {
        res.status(400).json({ error: '缺少用户背景档案信息。' });
        return;
      }
      const result = await generateRandomScenario({
        mode: mode === 'new_opening' ? 'new_opening' : 'full_blindbox',
        userProfile,
        existingPersona,
        stageId: stageId || 'icebreaker',
        stageName: stageName || '阶段一：同好破冰',
        activeScript: activeScript && typeof activeScript === 'object' ? activeScript : null,
        previousOpening:
          typeof previousOpening === 'string' ? previousOpening.slice(0, 300) : undefined,
        intelItems: Array.isArray(intelItems) ? intelItems : [],
        apiEngine: sanitizeEngine(apiEngine),
      });
      res.json(result);
    } catch (err) {
      console.error('[POST /api/chat/random-scenario]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 4c. Random Mid-Conversation Surprise Twist / Event Card
  app.post('/api/chat/random-event', async (req, res) => {
    try {
      const { userProfile, persona, stageId, stageName, history, usedTwistTitles, apiEngine } =
        req.body ?? {};
      if (!userProfile || !persona) {
        res.status(400).json({ error: '缺少角色或档案信息。' });
        return;
      }
      const result = await triggerRandomEvent({
        userProfile,
        persona,
        stageId: stageId || 'icebreaker',
        stageName: stageName || '阶段一：同好破冰',
        history: Array.isArray(history) ? history : [],
        usedTwistTitles: Array.isArray(usedTwistTitles) ? usedTwistTitles : [],
        apiEngine: sanitizeEngine(apiEngine),
      });
      res.json(result);
    } catch (err) {
      console.error('[POST /api/chat/random-event]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 5. Real-time Reply Draft Helper (goutoujunshi 实战话术编排器)
  app.post('/api/chat/assist', async (req, res) => {
    try {
      const {
        userProfile,
        persona,
        stageId,
        stageName,
        history,
        draftHint,
        intelItems,
        apiEngine,
        toneStyle,
      } = req.body ?? {};
      if (!userProfile || !persona) {
        res.status(400).json({ error: '缺少用户档案或模拟对象信息。' });
        return;
      }
      const result = await generateReplyAssist({
        userProfile,
        persona,
        stageId: stageId || 'icebreaker',
        stageName: stageName || '阶段一：同好破冰',
        history: Array.isArray(history) ? history : [],
        draftHint: typeof draftHint === 'string' ? draftHint : undefined,
        intelItems: Array.isArray(intelItems) ? intelItems : [],
        apiEngine: sanitizeEngine(apiEngine),
        toneStyle: sanitizeToneStyle(toneStyle),
      });
      res.json(result);
    } catch (err) {
      console.error('[POST /api/chat/assist]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 6. Post-Session Deep Debrief Summary
  app.post('/api/chat/debrief', async (req, res) => {
    try {
      const {
        userProfile,
        persona,
        stageName,
        scenarioTitle,
        finalAffinity,
        history,
        notes,
        apiEngine,
      } = req.body ?? {};
      if (!userProfile || !persona || !Array.isArray(history)) {
        res.status(400).json({ error: '缺少复盘所需的对话上下文。' });
        return;
      }
      const safeNotes = Array.isArray(notes)
        ? notes
            .filter(
              (n): n is { category: string; content: string; turnIndex: number } =>
                Boolean(n && typeof n.content === 'string' && n.content.trim())
            )
            .slice(0, 10)
        : undefined;
      const result = await generateSessionDebrief({
        userProfile,
        persona,
        stageName: stageName || '模拟对话演练',
        scenarioTitle: typeof scenarioTitle === 'string' ? scenarioTitle.slice(0, 80) : undefined,
        finalAffinity: typeof finalAffinity === 'number' ? finalAffinity : 50,
        history,
        notes: safeNotes,
        apiEngine: sanitizeEngine(apiEngine),
      });
      res.json(result);
    } catch (err) {
      console.error('[POST /api/chat/debrief]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 7. Live Web-Connected API Learning Engine (Google Search Grounding)
  app.post('/api/intel/learn', async (req, res) => {
    try {
      const { query, category, userProfile, apiEngine } = req.body ?? {};
      if (!query || typeof query !== 'string' || query.trim().length < 2) {
        res.status(400).json({ error: '请输入有效的联网学习主题或问题。' });
        return;
      }
      const result = await learnLiveWebIntel({
        query: query.trim(),
        category: category || '自定义研习',
        userProfile,
        apiEngine: sanitizeEngine(apiEngine),
      });
      res.json(result);
    } catch (err) {
      console.error('[POST /api/intel/learn]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // Mount Vite middleware in development, or serve dist in production
  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndexExists = fs.existsSync(path.join(distDir, 'index.html'));
  const isProd =
    process.env.NODE_ENV === 'production' ||
    process.argv.includes('--prod') ||
    (process.env.npm_lifecycle_event === 'start' && distIndexExists);

  const disableHmr = process.env.DISABLE_HMR === 'true';

  const mountNoHmrViteClientStub = () => {
    if (!disableHmr) return;
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript; charset=utf-8').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
  };

  if (!isProd) {
    mountNoHmrViteClientStub();
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (distIndexExists) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    console.warn('[warn] dist/index.html not found in production mode; falling back to Vite middleware.');
    mountNoHmrViteClientStub();
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log('');
    console.log('======================================================');
    console.log(`  同频演练室已启动 (${isProd ? '生产模式' : '开发模式'})`);
    console.log(`  本地访问地址: http://localhost:${PORT}`);
    console.log('  手机端请使用已部署的公网 HTTPS 地址一键安装为独立 PWA 应用');
    console.log('======================================================');
    console.log('');
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
