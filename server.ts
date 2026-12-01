import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { getSkillCatalog, readSkillDoc } from './server/goutoujunshiLoader.ts';
import {
  curateWebIntelLibrary,
  diagnoseUserProfile,
  generateRandomScenario,
  generateReplyAssist,
  generateSessionDebrief,
  generateSmartIcebreakers,
  getAvailableEngines,
  getCompatProviderPresets,
  getRuntimeApiConfig,
  getServerSecretStatus,
  learnLiveWebIntel,
  observeOfflineEnvironment,
  resetRuntimeApiConfig,
  runSimulationTurn,
  summarizeConversationHistory,
  syncHobbyKnowledgeLive,
  testEngineConnection,
  triggerRandomEvent,
  updateRuntimeApiConfig,
} from './server/geminiService.ts';
import { clearLiveFactCache, getKnowledgeBaseCatalog } from './server/hobbyFactBase.ts';
import { clearModelCatalogCache, fetchLatestModelsCatalog } from './server/liveModelFetcher.ts';
import {
  buildOrReadOfflineSingleHtml,
  getOfflineBundleInfo,
} from './server/offlineBundleBuilder.ts';
import { sanitizeConversationSummary } from './src/utils/conversationWindow.ts';
import {
  sanitizeFrustrationResistanceProfile,
  sanitizeOfflineRefusalScenario,
} from './src/data/offlineRefusalScenarios.ts';
import { sanitizeChallengeMissionId } from './src/data/challengeMissions.ts';
import type {
  ApiEngineId,
  ChatMessage,
  HobbyKnowledgeEntry,
  ModelCatalogTarget,
  ToneStyleId,
} from './src/types/training.ts';

function redactSensitiveErrorText(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/sk-ant-[0-9A-Za-z_-]{12,}/g, '[REDACTED_KEY]')
    .replace(/sk-[0-9A-Za-z_-]{12,}/g, '[REDACTED_KEY]')
    .replace(/ghp_[0-9A-Za-z]{20,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]{12,}/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED_KEY]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]')
    .replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, '[REDACTED_PHONE]')
    .replace(/\b[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx]\b/g, '[REDACTED_ID]');
}

function logSafeServerError(routeLabel: string, err: unknown): void {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const redacted = redactSensitiveErrorText(raw).slice(0, 220);
  console.error(`${routeLabel} ${redacted}`);
}

function isAllowedPrivateLanOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('192.168.') ||
      host.startsWith('10.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
      host.endsWith('.local')
    );
  } catch {
    return false;
  }
}

const PORT = Number(process.env.PORT) || 3000;
const HOST = (process.env.HOST || '0.0.0.0').trim() || '0.0.0.0';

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
  if (
    raw.includes('TIMEOUT:') ||
    raw.includes('DEADLINE_EXCEEDED') ||
    raw.includes('AbortError') ||
    raw.toLowerCase().includes('timed out')
  ) {
    return {
      status: 504,
      code: 'MODEL_TIMEOUT',
      message:
        '模型生成超时，请点击重试，或点击「切换备用通道」改用 Gemini 3.1 极速 / DeepSeek 通道。',
    };
  }
  if (raw.toLowerCase().includes('<!doctype') || raw.includes("Unexpected token '<'")) {
    return {
      status: 502,
      code: 'UPSTREAM_HTML_RESPONSE',
      message:
        '上游模型网关暂时返回了异常页面，请稍后重试或切换至备用通道。',
    };
  }
  const safeMessage = redactSensitiveErrorText(raw).slice(0, 240);
  return {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: safeMessage || '服务端处理请求时发生未知错误，请稍后重试。',
  };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // Baseline privacy & browser security headers (intentionally omits X-Frame-Options for iframe compatibility)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  // Scoped CORS for same-LAN devices and iOS single-file offline HTML (when LAN mode HOST=0.0.0.0 is enabled)
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (typeof origin === 'string' && origin.length > 0) {
      const isPrivateOrigin = isAllowedPrivateLanOrigin(origin);
      const isIosFileOriginInLanMode =
        origin === 'null' &&
        HOST === '0.0.0.0' &&
        (req.headers['x-tongpin-client'] === 'ios-offline' ||
          (req.method === 'OPTIONS' &&
            String(req.headers['access-control-request-headers'] || '')
              .toLowerCase()
              .includes('x-tongpin-client')));

      if (isPrivateOrigin || isIosFileOriginInLanMode) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Tongpin-Client');
        if (req.method === 'OPTIONS') {
          res.status(204).end();
          return;
        }
      } else if (req.method === 'OPTIONS') {
        res.status(403).json({ error: '跨域来源未获授权。' });
        return;
      }
    }
    next();
  });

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

  // 0d. Live server-side connection test for a configured or unsaved draft engine channel
  app.post('/api/engine/test', async (req, res) => {
    try {
      const engineId = sanitizeEngine(req.body?.engineId);
      const rawDraft = req.body?.draftConfig;
      const draftConfig =
        rawDraft && typeof rawDraft === 'object' && !Array.isArray(rawDraft)
          ? rawDraft
          : undefined;
      const result = await testEngineConnection(engineId, draftConfig);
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
      const { profile, intelItems, apiEngine, customHobbyKnowledge } = req.body ?? {};
      if (!profile || typeof profile !== 'object') {
        res.status(400).json({ error: '缺少有效的用户背景档案数据。' });
        return;
      }
      const result = await diagnoseUserProfile(
        profile,
        Array.isArray(intelItems) ? intelItems : [],
        sanitizeEngine(apiEngine),
        Array.isArray(customHobbyKnowledge)
          ? (customHobbyKnowledge as HobbyKnowledgeEntry[]).slice(0, 40)
          : undefined
      );
      res.json(result);
    } catch (err) {
      logSafeServerError('[POST /api/profile/diagnose]', err);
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
        difficultyBoost,
        customHobbyKnowledge,
        replyTo,
        userMessageType,
        wasDoubleTextDuringBusy,
        offlineApproachPhase,
        offlineRefusalScenario,
        frustrationProfile,
        conversationSummary,
        challengeMissionId,
        challengeIntenseTriggered,
        challengeCompleted,
      } = req.body ?? {};

      if (!userProfile || !persona || !userMessage || typeof userMessage !== 'string') {
        res.status(400).json({ error: '请求缺少必要的角色、档案或对话内容。' });
        return;
      }

      const sanitizedReplyTo =
        replyTo &&
        typeof replyTo === 'object' &&
        typeof replyTo.textPreview === 'string' &&
        replyTo.textPreview.trim()
          ? {
              messageId: String(replyTo.messageId || '').slice(0, 64),
              senderName: String(replyTo.senderName || '').slice(0, 40),
              textPreview: replyTo.textPreview.trim().slice(0, 160),
            }
          : null;
      const sanitizedMsgType: 'text' | 'sticker' | 'voice' =
        userMessageType === 'sticker' || userMessageType === 'voice' ? userMessageType : 'text';
      const sanitizedApproachPhase: 'observe' | 'initiate' | 'exit' | undefined =
        offlineApproachPhase === 'observe' ||
        offlineApproachPhase === 'initiate' ||
        offlineApproachPhase === 'exit'
          ? offlineApproachPhase
          : undefined;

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
        difficultyBoost: Boolean(difficultyBoost),
        customHobbyKnowledge: Array.isArray(customHobbyKnowledge)
          ? (customHobbyKnowledge as HobbyKnowledgeEntry[]).slice(0, 40)
          : undefined,
        replyTo: sanitizedReplyTo,
        userMessageType: sanitizedMsgType,
        wasDoubleTextDuringBusy: Boolean(wasDoubleTextDuringBusy),
        offlineApproachPhase: sanitizedApproachPhase,
        offlineRefusalScenario: sanitizeOfflineRefusalScenario(offlineRefusalScenario),
        frustrationProfile: sanitizeFrustrationResistanceProfile(frustrationProfile),
        conversationSummary: sanitizeConversationSummary(conversationSummary),
        challengeMissionId: sanitizeChallengeMissionId(challengeMissionId),
        challengeIntenseTriggered: Boolean(challengeIntenseTriggered),
        challengeCompleted: Boolean(challengeCompleted),
      });

      res.json(result);
    } catch (err) {
      logSafeServerError('[POST /api/chat/turn]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 4a. Sliding-Window Lightweight Conversation Summarization (长对话早期记忆压缩)
  app.post('/api/chat/summarize', async (req, res) => {
    try {
      const {
        userProfile,
        persona,
        stageName,
        previousSummary,
        messagesToSummarize,
        lastSummarizedMessageId,
        summarizedMessageCount,
        summarizedTurnCount,
        apiEngine,
      } = req.body ?? {};

      if (
        !userProfile ||
        !persona ||
        !Array.isArray(messagesToSummarize) ||
        messagesToSummarize.length === 0
      ) {
        res.status(400).json({ error: '缺少需要压缩摘要的对话片段或角色上下文。' });
        return;
      }

      const safeMessages = (messagesToSummarize as ChatMessage[])
        .filter(
          (m) =>
            m &&
            (m.role === 'user' || m.role === 'persona' || m.role === 'system') &&
            typeof m.text === 'string' &&
            m.text.trim().length > 0
        )
        .slice(0, 40);

      if (safeMessages.length === 0) {
        res.status(400).json({ error: '没有可压缩的有效对话消息。' });
        return;
      }

      const result = await summarizeConversationHistory({
        userProfile,
        persona,
        stageName: typeof stageName === 'string' ? stageName.slice(0, 60) : '模拟对话演练',
        previousSummary: sanitizeConversationSummary(previousSummary),
        messagesToSummarize: safeMessages,
        lastSummarizedMessageId:
          typeof lastSummarizedMessageId === 'string'
            ? lastSummarizedMessageId.slice(0, 80)
            : safeMessages[safeMessages.length - 1]?.id || '',
        summarizedMessageCount:
          typeof summarizedMessageCount === 'number' && Number.isFinite(summarizedMessageCount)
            ? Math.max(safeMessages.length, Math.min(999, Math.round(summarizedMessageCount)))
            : safeMessages.length,
        summarizedTurnCount:
          typeof summarizedTurnCount === 'number' && Number.isFinite(summarizedTurnCount)
            ? Math.max(0, Math.min(999, Math.round(summarizedTurnCount)))
            : safeMessages.filter((m) => m.role === 'user').length,
        apiEngine: sanitizeEngine(apiEngine),
      });

      res.json(result);
    } catch (err) {
      logSafeServerError('[POST /api/chat/summarize]', err);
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
        previousOpenings,
        intelItems,
        apiEngine,
        customHobbyKnowledge,
      } = req.body ?? {};
      if (!userProfile) {
        res.status(400).json({ error: '缺少用户背景档案信息。' });
        return;
      }
      const sanitizedPrevOpenings = Array.isArray(previousOpenings)
        ? previousOpenings
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .slice(-5)
            .map((s) => s.slice(0, 260))
        : undefined;
      const result = await generateRandomScenario({
        mode: mode === 'new_opening' ? 'new_opening' : 'full_blindbox',
        userProfile,
        existingPersona,
        stageId: stageId || 'icebreaker',
        stageName: stageName || '阶段一：同好破冰',
        activeScript: activeScript && typeof activeScript === 'object' ? activeScript : null,
        previousOpening:
          typeof previousOpening === 'string' ? previousOpening.slice(0, 300) : undefined,
        previousOpenings: sanitizedPrevOpenings,
        intelItems: Array.isArray(intelItems) ? intelItems : [],
        apiEngine: sanitizeEngine(apiEngine),
        customHobbyKnowledge: Array.isArray(customHobbyKnowledge)
          ? (customHobbyKnowledge as HobbyKnowledgeEntry[]).slice(0, 40)
          : undefined,
      });
      res.json(result);
    } catch (err) {
      logSafeServerError('[POST /api/chat/random-scenario]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 4c. Random Mid-Conversation Surprise Twist / Event Card
  app.post('/api/chat/random-event', async (req, res) => {
    try {
      const {
        userProfile,
        persona,
        stageId,
        stageName,
        history,
        usedTwistTitles,
        apiEngine,
        customHobbyKnowledge,
      } = req.body ?? {};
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
        customHobbyKnowledge: Array.isArray(customHobbyKnowledge)
          ? (customHobbyKnowledge as HobbyKnowledgeEntry[]).slice(0, 40)
          : undefined,
      });
      res.json(result);
    } catch (err) {
      logSafeServerError('[POST /api/chat/random-event]', err);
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
        stageObjective,
        history,
        draftHint,
        intelItems,
        apiEngine,
        toneStyle,
        difficultyBoost,
        customHobbyKnowledge,
        offlineApproachPhase,
        offlineRefusalScenario,
        frustrationProfile,
        conversationSummary,
      } = req.body ?? {};
      if (!userProfile || !persona) {
        res.status(400).json({ error: '缺少用户档案或模拟对象信息。' });
        return;
      }
      const sanitizedApproachPhase: 'observe' | 'initiate' | 'exit' | undefined =
        offlineApproachPhase === 'observe' ||
        offlineApproachPhase === 'initiate' ||
        offlineApproachPhase === 'exit'
          ? offlineApproachPhase
          : undefined;
      const result = await generateReplyAssist({
        userProfile,
        persona,
        stageId: stageId || 'icebreaker',
        stageName: stageName || '阶段一：同好破冰',
        stageObjective:
          typeof stageObjective === 'string' && stageObjective.trim()
            ? stageObjective.trim().slice(0, 360)
            : undefined,
        history: Array.isArray(history) ? history : [],
        draftHint: typeof draftHint === 'string' ? draftHint : undefined,
        intelItems: Array.isArray(intelItems) ? intelItems : [],
        apiEngine: sanitizeEngine(apiEngine),
        toneStyle: sanitizeToneStyle(toneStyle),
        difficultyBoost: Boolean(difficultyBoost),
        customHobbyKnowledge: Array.isArray(customHobbyKnowledge)
          ? (customHobbyKnowledge as HobbyKnowledgeEntry[]).slice(0, 40)
          : undefined,
        offlineApproachPhase: sanitizedApproachPhase,
        offlineRefusalScenario: sanitizeOfflineRefusalScenario(offlineRefusalScenario),
        frustrationProfile: sanitizeFrustrationResistanceProfile(frustrationProfile),
        conversationSummary: sanitizeConversationSummary(conversationSummary),
      });
      res.json(result);
    } catch (err) {
      logSafeServerError('[POST /api/chat/assist]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 5b. Cold-Start Smart Icebreaker Recommendations (基于情报库 + Persona 游戏爱好)
  app.post('/api/chat/icebreakers', async (req, res) => {
    try {
      const {
        userProfile,
        persona,
        stageId,
        stageName,
        openingContext,
        openingMessage,
        activeScript,
        intelItems,
        apiEngine,
        toneStyle,
        previousOpeners,
        difficultyBoost,
        customHobbyKnowledge,
      } = req.body ?? {};
      if (!userProfile || !persona) {
        res.status(400).json({ error: '缺少用户档案或模拟对象信息。' });
        return;
      }
      const result = await generateSmartIcebreakers({
        userProfile,
        persona,
        stageId: stageId || 'icebreaker',
        stageName: stageName || '阶段一：同好破冰',
        openingContext: typeof openingContext === 'string' ? openingContext.slice(0, 400) : undefined,
        openingMessage: typeof openingMessage === 'string' ? openingMessage.slice(0, 400) : undefined,
        activeScript: activeScript && typeof activeScript === 'object' ? activeScript : null,
        intelItems: Array.isArray(intelItems) ? intelItems : [],
        apiEngine: sanitizeEngine(apiEngine),
        toneStyle: sanitizeToneStyle(toneStyle),
        previousOpeners: Array.isArray(previousOpeners)
          ? previousOpeners.filter((s): s is string => typeof s === 'string').slice(0, 6)
          : undefined,
        difficultyBoost: Boolean(difficultyBoost),
        customHobbyKnowledge: Array.isArray(customHobbyKnowledge)
          ? (customHobbyKnowledge as HobbyKnowledgeEntry[]).slice(0, 40)
          : undefined,
      });
      res.json(result);
    } catch (err) {
      logSafeServerError('[POST /api/chat/icebreakers]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 5c. Stage 00 Dynamic Offline Environment Observation (动态生成3个外部环境话题引子：人群/Cosplay特征/漫展摊位等)
  app.post('/api/chat/observe-environment', async (req, res) => {
    try {
      const {
        userProfile,
        persona,
        stageName,
        openingContext,
        history,
        offlineApproachPhase,
        activeScript,
        previousHooks,
        difficultyBoost,
        apiEngine,
        customHobbyKnowledge,
        conversationSummary,
      } = req.body ?? {};
      if (!userProfile || !persona) {
        res.status(400).json({ error: '缺少用户档案或模拟对象信息。' });
        return;
      }
      const sanitizedPhase: 'observe' | 'initiate' | 'exit' | undefined =
        offlineApproachPhase === 'observe' ||
        offlineApproachPhase === 'initiate' ||
        offlineApproachPhase === 'exit'
          ? offlineApproachPhase
          : undefined;
      const result = await observeOfflineEnvironment({
        userProfile,
        persona,
        stageName: typeof stageName === 'string' ? stageName.slice(0, 60) : '00. 陌生搭讪',
        openingContext: typeof openingContext === 'string' ? openingContext.slice(0, 420) : undefined,
        history: Array.isArray(history) ? history.slice(-12) : [],
        offlineApproachPhase: sanitizedPhase,
        activeScript: activeScript && typeof activeScript === 'object' ? activeScript : null,
        previousHooks: Array.isArray(previousHooks)
          ? previousHooks.filter((s): s is string => typeof s === 'string').slice(0, 6)
          : undefined,
        difficultyBoost: Boolean(difficultyBoost),
        apiEngine: sanitizeEngine(apiEngine),
        customHobbyKnowledge: Array.isArray(customHobbyKnowledge)
          ? (customHobbyKnowledge as HobbyKnowledgeEntry[]).slice(0, 40)
          : undefined,
        conversationSummary: sanitizeConversationSummary(conversationSummary),
      });
      res.json(result);
    } catch (err) {
      logSafeServerError('[POST /api/chat/observe-environment]', err);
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
        difficultyBoost,
        conversationSummary,
        totalTurnsCount,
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
        conversationSummary: sanitizeConversationSummary(conversationSummary),
        totalTurnsCount:
          typeof totalTurnsCount === 'number' && Number.isFinite(totalTurnsCount)
            ? Math.max(0, Math.min(999, Math.round(totalTurnsCount)))
            : undefined,
        notes: safeNotes,
        apiEngine: sanitizeEngine(apiEngine),
        difficultyBoost: Boolean(difficultyBoost),
      });
      res.json(result);
    } catch (err) {
      logSafeServerError('[POST /api/chat/debrief]', err);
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
      logSafeServerError('[POST /api/intel/learn]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 7a. Smart AI Curation for Web Intel Library (Merge duplicates, prune stale/low-quality, distill & re-classify)
  app.post('/api/intel/curate', async (req, res) => {
    try {
      const { intelItems, userProfile, apiEngine } = req.body ?? {};
      if (!Array.isArray(intelItems) || intelItems.length === 0) {
        res.status(400).json({ error: '当前知识库为空，请先联网学习至少 1 条课题后再执行智能梳理。' });
        return;
      }
      const result = await curateWebIntelLibrary({
        intelItems,
        userProfile,
        apiEngine: sanitizeEngine(apiEngine),
      });
      res.json(result);
    } catch (err) {
      logSafeServerError('[POST /api/intel/curate]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 7b. Built-in & Live-Synced Game/Hobby Knowledge Base Catalog
  app.get('/api/hobby-kb/catalog', (_req, res) => {
    try {
      res.json(getKnowledgeBaseCatalog());
    } catch (err) {
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 7c. Mandatory Live Web Sync for Newly Added Custom Games & Hobbies (Grounds concepts & player slang)
  app.post('/api/hobby-kb/sync', async (req, res) => {
    try {
      const { topics, apiEngine, forceRefresh } = req.body ?? {};
      if (!Array.isArray(topics) || topics.length === 0) {
        res.status(400).json({ error: '请提供需要联网核验的游戏或兴趣列表。' });
        return;
      }
      const sanitizedTopics = topics
        .filter(
          (item): item is { name: string; category?: 'game' | 'hobby' } =>
            Boolean(item && typeof item.name === 'string' && item.name.trim().length >= 2)
        )
        .slice(0, 8)
        .map((item) => ({
          name: item.name.trim().slice(0, 36),
          category: (item.category === 'hobby' ? 'hobby' : 'game') as 'game' | 'hobby',
        }));

      if (sanitizedTopics.length === 0) {
        res.status(400).json({ error: '未检测到有效的游戏或兴趣名称（至少 2 个字符）。' });
        return;
      }

      const result = await syncHobbyKnowledgeLive({
        topics: sanitizedTopics,
        apiEngine: sanitizeEngine(apiEngine),
        forceRefresh: Boolean(forceRefresh),
      });
      res.json(result);
    } catch (err) {
      logSafeServerError('[POST /api/hobby-kb/sync]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // 8. Clear server-side ephemeral caches (hobby fact lookups & live model catalog)
  app.post('/api/privacy/wipe-cache', (_req, res) => {
    clearLiveFactCache();
    clearModelCatalogCache();
    res.json({
      ok: true,
      cleared: ['hobbyFactCache', 'modelCatalogCache'],
      timestamp: new Date().toISOString(),
    });
  });

  // 9. Standalone Offline Single-File HTML Packager & Download Endpoints
  app.get('/api/offline-bundle/info', (_req, res) => {
    try {
      res.json(getOfflineBundleInfo());
    } catch (err) {
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  app.get('/api/offline-bundle/download', async (req, res) => {
    try {
      const forceRebuild = req.query.rebuild === '1' || req.query.rebuild === 'true';
      const result = await buildOrReadOfflineSingleHtml({ forceRebuild });
      res
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .setHeader('Content-Disposition', `attachment; filename="${result.filename}"`)
        .setHeader('X-Offline-Filename', result.filename)
        .setHeader('X-Offline-Built-At', result.builtAt)
        .setHeader('Cache-Control', 'no-store')
        .send(result.html);
    } catch (err) {
      logSafeServerError('[GET /api/offline-bundle/download]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  app.post('/api/offline-bundle/download', async (req, res) => {
    try {
      const { forceRebuild, includeLocalData, localDataSnapshot } = req.body ?? {};
      const seedLocalData =
        includeLocalData &&
        localDataSnapshot &&
        typeof localDataSnapshot === 'object' &&
        !Array.isArray(localDataSnapshot)
          ? (localDataSnapshot as Record<string, string>)
          : undefined;
      const result = await buildOrReadOfflineSingleHtml({
        forceRebuild: Boolean(forceRebuild),
        seedLocalData,
      });
      res
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .setHeader('Content-Disposition', `attachment; filename="${result.filename}"`)
        .setHeader('X-Offline-Filename', result.filename)
        .setHeader('X-Offline-Built-At', result.builtAt)
        .setHeader('Cache-Control', 'no-store')
        .send(result.html);
    } catch (err) {
      logSafeServerError('[POST /api/offline-bundle/download]', err);
      const e = extractErrorMessage(err);
      res.status(e.status).json({ error: e.message, code: e.code });
    }
  });

  // Ensure unmatched /api/* routes always return JSON instead of falling through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: 'API 接口未找到或服务正在更新，请刷新页面后重试。',
      code: 'API_NOT_FOUND',
    });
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

  const mountDevSwKillSwitch = () => {
    const killScript = `
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch {}
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach((client) => client.navigate(client.url));
  })());
});
`;
    app.get(['/dev-sw.js', '/sw.js'], (_req, res) => {
      res
        .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        .type('application/javascript; charset=utf-8')
        .send(killScript);
    });
  };

  if (!isProd) {
    mountDevSwKillSwitch();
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

  httpServer.listen(PORT, HOST, () => {
    console.log('');
    console.log('======================================================');
    console.log(`  同频演练室已启动 (${isProd ? '生产模式' : '开发模式'})`);
    console.log(`  本地访问地址: http://localhost:${PORT}`);
    if (HOST === '127.0.0.1') {
      console.log('  隐私监听模式: 仅本机可访问 (127.0.0.1)，同局域网设备不可见');
    } else {
      const nets = os.networkInterfaces();
      const lanIps: string[] = [];
      for (const iface of Object.values(nets)) {
        for (const net of iface ?? []) {
          if (
            net.family === 'IPv4' &&
            !net.internal &&
            !net.address.startsWith('169.254.')
          ) {
            lanIps.push(net.address);
          }
        }
      }
      const isPrivateLan = (ip: string) =>
        ip.startsWith('192.168.') ||
        ip.startsWith('10.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip);
      lanIps.sort((a, b) => Number(isPrivateLan(b)) - Number(isPrivateLan(a)));
      if (lanIps.length > 0) {
        for (const ip of lanIps.slice(0, 3)) {
          console.log(`  手机同 Wi-Fi 访问: http://${ip}:${PORT}`);
        }
      } else {
        console.log(`  手机同 Wi-Fi 访问: http://<本机局域网IP>:${PORT}`);
      }
    }
    console.log('======================================================');
    console.log('');
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
