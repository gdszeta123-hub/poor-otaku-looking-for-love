import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from '@google/genai';
import type {
  ApiEngineId,
  AwkwardRecoveryOption,
  ChallengeMissionId,
  ChatMessage,
  CoachAnalysis,
  CompatProviderPreset,
  CompatProviderPresetId,
  ConversationRollingSummary,
  EngineOptionInfo,
  EngineTestResult,
  FrustrationResistanceProfile,
  HobbyKnowledgeEntry,
  HobbyKnowledgeModeType,
  HobbyKnowledgeSyncResult,
  OfflineApproachPhaseId,
  OfflineBodyLanguageFeedback,
  OfflineDistanceSignal,
  OfflineEnvironmentHook,
  OfflineRefusalScenarioId,
  Persona,
  ProfileDiagnosis,
  RandomEventTwist,
  ReplyOption,
  RuntimeApiConfig,
  ServerSecretStatus,
  SessionDebrief,
  SmartIcebreakerSuggestion,
  ToneStyleId,
  TrainingStageId,
  TraitFeedbackPolarity,
  TraitTriggerFeedback,
  UserProfile,
  WebIntelCategory,
  WebIntelCurateReport,
  WebIntelItem,
  WebIntelSource,
} from '../src/types/training.ts';
import { getToneStyleOption } from '../src/data/presets.ts';
import {
  applyRefusalFrustrationPhysics,
  formatRefusalScenarioPromptBlock,
  getOfflineRefusalScenario,
} from '../src/data/offlineRefusalScenarios.ts';
import { formatChallengeMissionPromptBlock } from '../src/data/challengeMissions.ts';
import {
  formatPersonaTraitsForPrompt,
  getMaleOfflineApproachProfile,
  getPersonalityTrait,
  inferTraitsFromPersona,
  resolvePersonaTraits,
  sanitizeTraitIds,
} from '../src/data/personalityTraits.ts';
import { loadProfileSkillContext, loadStageSkillContext } from './goutoujunshiLoader.ts';
import {
  buildVerifiedHobbyContext,
  findBuiltInHobbyEntry,
  findSyncedHobbyEntry,
  upsertSyncedHobbyEntries,
} from './hobbyFactBase.ts';
import { formatConversationSummaryBlock } from '../src/utils/conversationWindow.ts';

const PRIMARY_GEMINI_MODEL = 'gemini-4-hydrogen';
const FAST_GEMINI_MODEL = 'gemini-3.1-flash-lite';
const FALLBACK_PUBLIC_GEMINI_MODEL = 'gemini-2.5-flash';
const DEFAULT_DEEPSEEK_BASE_URL = 'https://api.deepseek.com';

const COMPAT_PROVIDER_PRESETS: CompatProviderPreset[] = [
  {
    id: 'env',
    label: '跟随服务端环境变量',
    baseUrl: '',
    recommendedModels: ['deepseek-chat', 'gpt-5', 'claude-sonnet-4-5'],
    description: '直接使用当前服务端配置的兼容接口与模型',
  },
  {
    id: 'openai',
    label: 'ChatGPT (OpenAI)',
    baseUrl: 'https://api.openai.com/v1',
    recommendedModels: ['gpt-5', 'gpt-5-mini', 'gpt-4.1'],
    description: 'OpenAI 官方 ChatGPT 接口',
  },
  {
    id: 'anthropic',
    label: 'Claude (Anthropic)',
    baseUrl: 'https://api.anthropic.com/v1',
    recommendedModels: ['claude-sonnet-4-5', 'claude-opus-4-1', 'claude-3-5-haiku-latest'],
    description: 'Anthropic 官方 Claude 接口（已原生适配 Messages API）',
  },
  {
    id: 'doubao',
    label: '豆包 (火山方舟)',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    recommendedModels: [
      'doubao-seed-1-6-250615',
      'doubao-seed-1-6-flash-250615',
      'doubao-1-5-pro-32k-250115',
    ],
    description: '字节跳动豆包官方接口',
  },
];

function detectCompatProviderFromEnv(): CompatProviderPresetId {
  const rawBase = (process.env.OPENAI_COMPAT_BASE_URL || '').trim().toLowerCase();
  if (!rawBase) return 'env';
  if (rawBase.includes('api.openai.com')) return 'openai';
  if (rawBase.includes('anthropic.com')) return 'anthropic';
  if (rawBase.includes('volces.com') || rawBase.includes('volcengine')) return 'doubao';
  return 'env';
}

function buildDefaultRuntimeApiConfig(): RuntimeApiConfig {
  const envCompatModel = (process.env.OPENAI_COMPAT_MODEL || '').trim();
  const safeEnvCompatModel =
    envCompatModel && /^[a-zA-Z0-9._:/-]{1,80}$/.test(envCompatModel) ? envCompatModel : '';
  return {
    defaultEngine: 'auto',
    deepseekFlashModel: 'deepseek-flash',
    deepseekProModel: 'deepseek-v4-pro',
    compatProviderId: detectCompatProviderFromEnv(),
    compatModel: safeEnvCompatModel,
    requestTimeoutMs: 30000,
    maxRetries: 2,
    enableAutoFailover: true,
  };
}

let runtimeApiConfig: RuntimeApiConfig = buildDefaultRuntimeApiConfig();

const VALID_ENGINE_IDS: ApiEngineId[] = [
  'auto',
  'deepseek-flash',
  'deepseek-v4-pro',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'openai-compat',
];

const MODEL_ID_REGEX = /^[a-zA-Z0-9._:/-]{1,80}$/;

function sanitizeModelId(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  return MODEL_ID_REGEX.test(trimmed) ? trimmed : fallback;
}

function extractSafeHost(rawUrl?: string): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.host;
  } catch {
    return null;
  }
}

function sanitizeSafeExternalUri(rawUrl?: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function redactPossibleSecrets(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/sk-ant-[0-9A-Za-z_-]{12,}/g, '[REDACTED_KEY]')
    .replace(/sk-[0-9A-Za-z_-]{12,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]{12,}/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED_KEY]');
}

export function getCompatProviderPresets(): CompatProviderPreset[] {
  return COMPAT_PROVIDER_PRESETS;
}

export function getRuntimeApiConfig(): RuntimeApiConfig {
  return { ...runtimeApiConfig };
}

function buildSanitizedRuntimeConfig(
  partial: Partial<RuntimeApiConfig>,
  base: RuntimeApiConfig
): RuntimeApiConfig {
  const nextDefaultEngine =
    typeof partial.defaultEngine === 'string' &&
    VALID_ENGINE_IDS.includes(partial.defaultEngine as ApiEngineId)
      ? (partial.defaultEngine as ApiEngineId)
      : base.defaultEngine;

  const nextCompatProviderId =
    typeof partial.compatProviderId === 'string' &&
    COMPAT_PROVIDER_PRESETS.some((p) => p.id === partial.compatProviderId)
      ? (partial.compatProviderId as CompatProviderPresetId)
      : base.compatProviderId;

  const nextCompatModel =
    typeof partial.compatModel === 'string'
      ? partial.compatModel.trim() === ''
        ? ''
        : sanitizeModelId(partial.compatModel, base.compatModel)
      : base.compatModel;

  const nextTimeout =
    typeof partial.requestTimeoutMs === 'number' && Number.isFinite(partial.requestTimeoutMs)
      ? Math.min(90000, Math.max(10000, Math.round(partial.requestTimeoutMs)))
      : base.requestTimeoutMs;

  const nextRetries =
    typeof partial.maxRetries === 'number' && Number.isFinite(partial.maxRetries)
      ? Math.min(3, Math.max(1, Math.round(partial.maxRetries)))
      : base.maxRetries;

  return {
    defaultEngine: nextDefaultEngine,
    deepseekFlashModel: sanitizeModelId(partial.deepseekFlashModel, base.deepseekFlashModel),
    deepseekProModel: sanitizeModelId(partial.deepseekProModel, base.deepseekProModel),
    compatProviderId: nextCompatProviderId,
    compatModel: nextCompatModel,
    requestTimeoutMs: nextTimeout,
    maxRetries: nextRetries,
    enableAutoFailover:
      typeof partial.enableAutoFailover === 'boolean'
        ? partial.enableAutoFailover
        : base.enableAutoFailover,
  };
}

export function updateRuntimeApiConfig(partial: Partial<RuntimeApiConfig>): RuntimeApiConfig {
  runtimeApiConfig = buildSanitizedRuntimeConfig(partial, runtimeApiConfig);
  return getRuntimeApiConfig();
}

export function resetRuntimeApiConfig(): RuntimeApiConfig {
  runtimeApiConfig = buildDefaultRuntimeApiConfig();
  return getRuntimeApiConfig();
}

function resolveEffectiveCompatEndpoint(
  config: RuntimeApiConfig = runtimeApiConfig
): { baseUrl: string; model: string; providerLabel: string } | null {
  const apiKey = process.env.OPENAI_COMPAT_API_KEY?.trim();
  if (!apiKey) return null;

  const preset = COMPAT_PROVIDER_PRESETS.find((p) => p.id === config.compatProviderId);
  const baseUrl =
    preset && preset.id !== 'env'
      ? preset.baseUrl
      : (process.env.OPENAI_COMPAT_BASE_URL || '').trim();
  const model = (config.compatModel || process.env.OPENAI_COMPAT_MODEL || '').trim();

  if (!baseUrl || !model) return null;
  return {
    baseUrl,
    model,
    providerLabel: preset && preset.id !== 'env' ? preset.label : '自定义兼容 API',
  };
}

function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

function isDeepSeekConfigured(): boolean {
  return Boolean(process.env.DEEPSEEK_API_KEY && process.env.DEEPSEEK_API_KEY.trim());
}

function isOpenAICompatConfigured(): boolean {
  return Boolean(resolveEffectiveCompatEndpoint());
}

export function getServerSecretStatus(): ServerSecretStatus {
  const dsHost =
    extractSafeHost(process.env.DEEPSEEK_BASE_URL || DEFAULT_DEEPSEEK_BASE_URL) ||
    'api.deepseek.com';
  return {
    geminiKeyConfigured: isGeminiConfigured(),
    deepseekKeyConfigured: isDeepSeekConfigured(),
    deepseekBaseUrlHost: dsHost,
    openaiCompatKeyConfigured: Boolean(
      process.env.OPENAI_COMPAT_API_KEY && process.env.OPENAI_COMPAT_API_KEY.trim()
    ),
    openaiCompatEnvBaseUrlHost: extractSafeHost(process.env.OPENAI_COMPAT_BASE_URL),
    openaiCompatEnvModel: process.env.OPENAI_COMPAT_MODEL?.trim() || null,
  };
}

export function getAvailableEngines(): EngineOptionInfo[] {
  const hasGemini = isGeminiConfigured();
  const hasDeepSeek = isDeepSeekConfigured();
  const effectiveCompat = resolveEffectiveCompatEndpoint();
  const hasCompat = Boolean(effectiveCompat);
  const hasAny = hasGemini || hasDeepSeek || hasCompat;

  const autoChain: string[] = [];
  if (hasGemini) {
    autoChain.push(PRIMARY_GEMINI_MODEL, FAST_GEMINI_MODEL, FALLBACK_PUBLIC_GEMINI_MODEL);
  }
  if (hasDeepSeek) {
    autoChain.push(runtimeApiConfig.deepseekFlashModel);
  }
  if (effectiveCompat) {
    autoChain.push(`${effectiveCompat.providerLabel}:${effectiveCompat.model}`);
  }

  const engines: EngineOptionInfo[] = [
    {
      id: 'auto',
      label: '自动容灾',
      modelName: autoChain.length > 0 ? autoChain.join(' -> ') : '待配置 API Key',
      description: hasAny
        ? '自动优先路由到当前已配置的主力通道，遇限流或拥堵时无缝切换备用通道'
        : '尚未检测到可用 API Key，请通过一键启动脚本录入密钥或在 .env 文件配置后重启',
      available: hasAny,
      supportsWebSearch: hasAny,
      supportsVideoGeneration: false,
      videoCapabilityNote: '文本与联网检索通道（复盘录像由本地高清动画引擎实时合成，免费兼容所有通道）',
      setupHint: hasAny
        ? undefined
        : '请重新运行一键启动脚本（start-windows.bat / start-macos-linux.command）粘贴任意平台 API Key，或在项目根目录 .env 中填入密钥后重启。',
    },
    {
      id: 'deepseek-flash',
      label: 'DeepSeek-V4.1-Flash',
      modelName: runtimeApiConfig.deepseekFlashModel,
      description: hasDeepSeek
        ? `DeepSeek 官方高速模型 (${runtimeApiConfig.deepseekFlashModel})，支持实时联网检索与低延迟对话`
        : '需在服务端环境变量添加 DEEPSEEK_API_KEY 后自动启用',
      available: hasDeepSeek,
      supportsWebSearch: true,
      supportsVideoGeneration: false,
      videoCapabilityNote: '纯文本对话模型，无原生视频生成能力（复盘录像由本地高清动画引擎渲染）',
      setupHint: hasDeepSeek
        ? undefined
        : '请在项目根目录 .env 文件或部署平台的环境变量中配置 DEEPSEEK_API_KEY，重启服务后即可启用 DeepSeek 通道。',
    },
    {
      id: 'deepseek-v4-pro',
      label: 'DeepSeek-V4-Pro',
      modelName: runtimeApiConfig.deepseekProModel,
      description: hasDeepSeek
        ? `DeepSeek 官方旗舰推理模型 (${runtimeApiConfig.deepseekProModel})，支持深度思考与实时联网分析`
        : '需在服务端环境变量添加 DEEPSEEK_API_KEY 后自动启用',
      available: hasDeepSeek,
      supportsWebSearch: true,
      supportsVideoGeneration: false,
      videoCapabilityNote: '纯文本深度推理模型，无原生视频生成能力（复盘录像由本地高清动画引擎渲染）',
      setupHint: hasDeepSeek
        ? undefined
        : '请在项目根目录 .env 文件或部署平台的环境变量中配置 DEEPSEEK_API_KEY 后自动启用。',
    },
    {
      id: 'gemini-4-hydrogen',
      label: 'Gemini 4 主力',
      modelName: PRIMARY_GEMINI_MODEL,
      description: '深度推理与 Google 实时联网搜索主力通道',
      available: hasGemini,
      supportsWebSearch: true,
      supportsVideoGeneration: false,
      videoCapabilityNote: '文本/搜索通道（原生 AI 视频模型需计费密钥，当前已自动采用本地高清动画录像引擎）',
    },
    {
      id: 'gemini-3.1-flash-lite',
      label: 'Gemini 3.1 极速',
      modelName: FAST_GEMINI_MODEL,
      description: '低负载高可用通道，高峰期响应更快更稳',
      available: hasGemini,
      supportsWebSearch: true,
      supportsVideoGeneration: false,
      videoCapabilityNote: '极速文本通道，无原生视频生成能力（复盘录像由本地高清动画引擎渲染）',
    },
    {
      id: 'openai-compat',
      label: effectiveCompat ? effectiveCompat.providerLabel : 'OpenAI 兼容通道',
      modelName: effectiveCompat?.model || runtimeApiConfig.compatModel || '待指定模型',
      description: effectiveCompat
        ? `已接入 ${effectiveCompat.providerLabel} (${effectiveCompat.model})`
        : '支持 OpenRouter / 硅基流动 / 阿里云百炼 / 智谱 / Kimi 等标准兼容接口',
      available: hasCompat,
      supportsWebSearch: true,
      supportsVideoGeneration: false,
      videoCapabilityNote: '标准 OpenAI 文本对话接口，无原生视频生成能力（复盘录像由本地高清动画引擎渲染）',
      setupHint: hasCompat
        ? undefined
        : '请前往「API 配置」选择服务商与模型，并在服务端环境变量中配置 OPENAI_COMPAT_API_KEY。',
    },
  ];

  return engines;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      '服务端未检测到 GEMINI_API_KEY，请在项目根目录 .env 文件或部署平台的环境变量中配置。'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isQuotaExhaustedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('exceeded your current quota')
  );
}

function isTransientRetryableError(err: unknown): boolean {
  if (isQuotaExhaustedError(err)) return false;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('500') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('INTERNAL') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('aborted') ||
    lower.includes('<!doctype') ||
    lower.includes('unexpected token') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
    lower.includes('fetch failed')
  );
}

function isModelNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    msg.includes('404') ||
    msg.includes('NOT_FOUND') ||
    lower.includes('model_not_found') ||
    lower.includes('model not found') ||
    lower.includes('model not exist') ||
    lower.includes('is not found for api version') ||
    lower.includes('not supported for generatecontent') ||
    lower.includes('does not exist')
  );
}

function isModelOrParamUnsupportedError(err: unknown): boolean {
  if (isModelNotFoundError(err)) return true;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    msg.includes('(400)') ||
    lower.includes('invalid model') ||
    lower.includes('unknown field') ||
    lower.includes('unrecognized') ||
    (lower.includes('thinking') && lower.includes('invalid'))
  );
}

function isFailoverEligibleError(err: unknown): boolean {
  return isQuotaExhaustedError(err) || isTransientRetryableError(err) || isModelNotFoundError(err);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`TIMEOUT: ${label} 响应超时 (${Math.round(timeoutMs / 1000)}s)`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

async function callGeminiModelWithRetry(
  model: string,
  params: Omit<GenerateContentParameters, 'model'>,
  maxAttempts = 2,
  timeoutOverrideMs?: number
): Promise<GenerateContentResponse> {
  const ai = getAiClient();
  let lastError: unknown;

  // Gemini 4 series prohibits deprecated sampling params (temperature/topP/topK/candidateCount)
  // and defaults to ThinkingLevel.HIGH (slow 20-60s); use ThinkingLevel.LOW for fast interactive turns.
  const sanitizedParams: Omit<GenerateContentParameters, 'model'> = model.startsWith('gemini-4-')
    ? {
        ...params,
        config: {
          ...(params.config ?? {}),
          temperature: undefined,
          topP: undefined,
          topK: undefined,
          candidateCount: undefined,
          thinkingConfig: params.config?.thinkingConfig ?? {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      }
    : params;

  const effectiveTimeoutMs = timeoutOverrideMs ?? Math.min(runtimeApiConfig.requestTimeoutMs, 24000);

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await withTimeout(
        ai.models.generateContent({
          model,
          ...sanitizedParams,
        }),
        effectiveTimeoutMs,
        model
      );
    } catch (err) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message : String(err);
      // Do not burn retries on hard 429 quota exhaustion or timeouts — fail over immediately
      if (
        !isTransientRetryableError(err) ||
        errMsg.includes('TIMEOUT:') ||
        attempt === maxAttempts
      ) {
        break;
      }
      await sleep(700 * attempt);
    }
  }
  throw lastError;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, '')
    .trim();
}

async function fetchLiveWebSearchResults(
  query: string
): Promise<{ title: string; uri: string; snippet: string }[]> {
  try {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=zh-CN&gl=CN&ceid=CN:zh-Hans`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
    const results: { title: string; uri: string; snippet: string }[] = [];

    for (const itemXml of itemMatches.slice(0, 6)) {
      const titleMatch = itemXml.match(/<title>([\s\S]*?)<\/title>/);
      const linkMatch = itemXml.match(/<link>([\s\S]*?)<\/link>/);
      const descMatch = itemXml.match(/<description>([\s\S]*?)<\/description>/);
      const pubDateMatch = itemXml.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
      const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
      const rawUri = linkMatch ? decodeXmlEntities(linkMatch[1]) : '';
      const safeUri = sanitizeSafeExternalUri(rawUri);
      const desc = descMatch ? decodeXmlEntities(descMatch[1]) : '';
      const pubDate = pubDateMatch ? decodeXmlEntities(pubDateMatch[1]) : '';
      const snippet = [pubDate ? `发布时间：${pubDate}` : '', desc].filter(Boolean).join('；');
      if (title && safeUri) {
        results.push({ title, uri: safeUri, snippet });
      }
    }
    return results;
  } catch {
    return [];
  }
}

async function fetchLiveHobbyReferenceDocs(
  topicName: string,
  category: 'game' | 'hobby'
): Promise<{ title: string; uri: string; snippet: string }[]> {
  const cleanTopic = topicName.trim();
  const wikiSearchQuery = category === 'game' ? `${cleanTopic} 游戏` : cleanTopic;

  const normalizeForMatch = (text: string) =>
    text.toLowerCase().replace(/[\s·\-_/()（）《》【】:,，。!！?？]/g, '');
  const topicNorm = normalizeForMatch(cleanTopic);
  const topicTokens = cleanTopic
    .split(/[\s/·、,，-]+/)
    .map((t) => normalizeForMatch(t))
    .filter((t) => t.length >= 2);

  const isRelevantDoc = (title: string, snippet: string) => {
    const titleNorm = normalizeForMatch(title);
    const snippetNorm = normalizeForMatch(snippet);
    if (topicNorm.length >= 2 && (titleNorm.includes(topicNorm) || snippetNorm.includes(topicNorm))) {
      return true;
    }
    if (topicTokens.length > 0 && topicTokens.some((tok) => titleNorm.includes(tok))) {
      return true;
    }
    // Check 2-char bigrams for Traditional/Simplified Chinese variants (e.g. 隻狼 vs 只狼)
    if (topicNorm.length >= 2) {
      let matchedChars = 0;
      for (const ch of topicNorm) {
        if (titleNorm.includes(ch)) matchedChars += 1;
      }
      if (matchedChars >= Math.min(2, topicNorm.length) && titleNorm.length <= topicNorm.length + 10) {
        return true;
      }
    }
    return false;
  };

  const fetchZhWiki = async (): Promise<{ title: string; uri: string; snippet: string }[]> => {
    try {
      const searchUrl = `https://zh.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        cleanTopic
      )}&srlimit=4&utf8=1&format=json`;
      const res = await fetch(searchUrl, {
        headers: {
          'User-Agent': 'TongpinTrainerBot/1.0 (educational-hobby-kb)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        query?: { search?: Array<{ title?: string; snippet?: string; pageid?: number }> };
      };
      const rawHits = (data.query?.search ?? []).filter(
        (h): h is { title: string; snippet?: string } =>
          Boolean(h.title) &&
          isRelevantDoc(h.title || '', (h.snippet || '').replace(/<[^>]+>/g, ''))
      );
      if (rawHits.length === 0) return [];

      const topTitles = rawHits.slice(0, 2).map((h) => h.title);
      const extractMap = new Map<string, string>();
      if (topTitles.length > 0) {
        try {
          const extUrl = `https://zh.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exchars=500&titles=${encodeURIComponent(
            topTitles.join('|')
          )}&format=json&utf8=1`;
          const extRes = await fetch(extUrl, {
            headers: { 'User-Agent': 'TongpinTrainerBot/1.0 (educational-hobby-kb)' },
            signal: AbortSignal.timeout(4500),
          });
          if (extRes.ok) {
            const extData = (await extRes.json()) as {
              query?: { pages?: Record<string, { title?: string; extract?: string }> };
            };
            Object.values(extData.query?.pages ?? {}).forEach((p) => {
              if (p.title && p.extract) {
                extractMap.set(p.title, p.extract.replace(/\s+/g, ' ').trim());
              }
            });
          }
        } catch {
          // Keep search snippet fallback
        }
      }

      return rawHits.slice(0, 2).map((h) => ({
        title: `${h.title} - 维基百科`,
        uri: `https://zh.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/ /g, '_'))}`,
        snippet:
          extractMap.get(h.title) ||
          (h.snippet || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(),
      }));
    } catch {
      return [];
    }
  };

  const [wikiDocs, newsDocs] = await Promise.all([
    fetchZhWiki(),
    fetchLiveWebSearchResults(wikiSearchQuery),
  ]);

  const relevantNewsDocs = newsDocs.filter((d) => isRelevantDoc(d.title, d.snippet));
  const dedup = new Map<string, { title: string; uri: string; snippet: string }>();
  for (const doc of [...wikiDocs, ...relevantNewsDocs.slice(0, 3)]) {
    if (doc.uri && !dedup.has(doc.uri)) {
      dedup.set(doc.uri, doc);
    }
  }
  return Array.from(dedup.values()).slice(0, 5);
}

async function callOpenAIStyleEndpoint(options: {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  useJsonFormat: boolean;
  providerLabel: string;
  thinkingType?: 'enabled' | 'disabled';
  timeoutMs?: number;
  maxAttempts?: number;
}): Promise<string> {
  const normalizedBase = options.baseUrl.replace(/\/+$/, '');
  const isAnthropicEndpoint =
    /(?:^|\/\/)(?:[^/]+\.)?anthropic\.com(?:\/|$)/i.test(normalizedBase) ||
    normalizedBase.endsWith('/messages');

  const endpoint = isAnthropicEndpoint
    ? normalizedBase.endsWith('/messages')
      ? normalizedBase
      : /\/v\d+$/i.test(normalizedBase)
        ? `${normalizedBase}/messages`
        : `${normalizedBase}/v1/messages`
    : normalizedBase.endsWith('/chat/completions')
      ? normalizedBase
      : `${normalizedBase}/chat/completions`;

  const systemContent = `${options.systemInstruction}\n请务必仅输出严格合法的 JSON 对象，不要附加 markdown 以外的说明文字，并严格遵守字段名称。`;

  const headers: Record<string, string> = isAnthropicEndpoint
    ? {
        'Content-Type': 'application/json',
        'x-api-key': options.apiKey,
        'anthropic-version': '2023-06-01',
      }
    : {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${options.apiKey}`,
      };

  const body: Record<string, unknown> = isAnthropicEndpoint
    ? {
        model: options.model,
        max_tokens: 4096,
        system: systemContent,
        messages: [{ role: 'user', content: options.userPrompt }],
      }
    : {
        model: options.model,
        messages: [
          {
            role: 'system',
            content: systemContent,
          },
          { role: 'user', content: options.userPrompt },
        ],
      };

  if (!isAnthropicEndpoint && options.useJsonFormat) {
    body.response_format = { type: 'json_object' };
  }

  if (!isAnthropicEndpoint && options.thinkingType) {
    body.thinking = { type: options.thinkingType };
  }

  const maxAttempts = options.maxAttempts ?? Math.min(3, Math.max(1, runtimeApiConfig.maxRetries));
  const timeoutMs = options.timeoutMs ?? runtimeApiConfig.requestTimeoutMs;
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!res.ok) {
        const errText = await res.text();
        const err = new Error(`${options.providerLabel} 返回错误 (${res.status})：${errText.slice(0, 220)}`);
        if ((res.status === 429 || res.status >= 500) && attempt < maxAttempts) {
          lastError = err;
          await sleep(900 * attempt);
          continue;
        }
        throw err;
      }

      const rawBody = await res.text();
      if (!rawBody || rawBody.trim().startsWith('<')) {
        throw new Error(
          `${options.providerLabel} 返回了非 JSON 响应（可能是网关繁忙或线路超时），请重试或切换通道。`
        );
      }
      if (isAnthropicEndpoint) {
        const data = JSON.parse(rawBody) as {
          content?: Array<{ type?: string; text?: string }>;
        };
        const text = (data.content ?? [])
          .filter((block) => block.type === 'text' || typeof block.text === 'string')
          .map((block) => block.text ?? '')
          .join('')
          .trim();
        return text || '{}';
      }
      const data = JSON.parse(rawBody) as {
        choices?: { message?: { content?: string } }[];
      };
      return data.choices?.[0]?.message?.content ?? '{}';
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isTransientRetryableError(err)) {
        await sleep(900 * attempt);
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function buildSchemaHintForOpenAI(params: Omit<GenerateContentParameters, 'model'>): string {
  const schema = params.config?.responseSchema;
  if (!schema) return '';
  try {
    return `\n\n【必须严格匹配的 JSON Schema 结构】\n${JSON.stringify(schema)}`;
  } catch {
    return '';
  }
}

async function callDeepSeek(
  model: 'deepseek-flash' | 'deepseek-v4-pro',
  params: Omit<GenerateContentParameters, 'model'>
): Promise<{ response: null; rawText: string; usedModel: string; fallbackTriggered: boolean }> {
  if (!isDeepSeekConfigured()) {
    throw new Error(
      '尚未配置 DEEPSEEK_API_KEY。请在项目根目录 .env 文件或部署平台的环境变量中添加 DEEPSEEK_API_KEY 后即可使用 DeepSeek 通道。'
    );
  }
  const baseUrl = (process.env.DEEPSEEK_BASE_URL || DEFAULT_DEEPSEEK_BASE_URL).trim();
  const apiKey = process.env.DEEPSEEK_API_KEY!.trim();
  const resolvedModel =
    model === 'deepseek-v4-pro'
      ? runtimeApiConfig.deepseekProModel
      : runtimeApiConfig.deepseekFlashModel;
  const systemInstruction =
    typeof params.config?.systemInstruction === 'string'
      ? params.config.systemInstruction
      : '你是狗头军师关系教练，请用简体中文输出严格合法的 JSON。';
  const baseUserPrompt =
    typeof params.contents === 'string' ? params.contents : JSON.stringify(params.contents);
  const userPrompt = `${baseUserPrompt}${buildSchemaHintForOpenAI(params)}`;

  try {
    const rawText = await callOpenAIStyleEndpoint({
      baseUrl,
      apiKey,
      model: resolvedModel,
      systemInstruction,
      userPrompt,
      useJsonFormat: true,
      thinkingType: model === 'deepseek-v4-pro' ? 'enabled' : 'disabled',
      providerLabel: `DeepSeek (${resolvedModel})`,
    });

    return {
      response: null,
      rawText,
      usedModel: resolvedModel,
      fallbackTriggered: false,
    };
  } catch (err) {
    // External official DeepSeek keys may use universal aliases (deepseek-chat / deepseek-reasoner)
    // and reject custom preview names or the optional thinking parameter.
    if (isModelOrParamUnsupportedError(err)) {
      const universalAlias = model === 'deepseek-v4-pro' ? 'deepseek-reasoner' : 'deepseek-chat';
      const rawText = await callOpenAIStyleEndpoint({
        baseUrl,
        apiKey,
        model: universalAlias,
        systemInstruction,
        userPrompt,
        useJsonFormat: true,
        providerLabel: `DeepSeek (${universalAlias})`,
      });
      return {
        response: null,
        rawText,
        usedModel: universalAlias,
        fallbackTriggered: universalAlias !== resolvedModel,
      };
    }
    throw err;
  }
}

async function generateWithEngine(
  engine: ApiEngineId,
  params: Omit<GenerateContentParameters, 'model'>,
  options?: { requireWebSearch?: boolean }
): Promise<{
  response: GenerateContentResponse | null;
  rawText: string;
  usedModel: string;
  fallbackTriggered: boolean;
}> {
  const retryAttempts = Math.min(3, Math.max(1, runtimeApiConfig.maxRetries));

  // DeepSeek direct channels (for web search tasks, route search through Gemini grounding automatically)
  if ((engine === 'deepseek-flash' || engine === 'deepseek-v4-pro') && !options?.requireWebSearch) {
    return callDeepSeek(engine, params);
  }

  // Handle optional server-configured OpenAI-compatible backend (OpenAI / Claude / Doubao / Custom)
  if (engine === 'openai-compat' && !options?.requireWebSearch) {
    const compat = resolveEffectiveCompatEndpoint();
    if (!compat) {
      throw new Error(
        '尚未在服务端配置兼容通道（需配置 OPENAI_COMPAT_API_KEY，并在环境变量或 API 配置界面选择服务商与模型）。'
      );
    }
    const systemInstruction =
      typeof params.config?.systemInstruction === 'string'
        ? params.config.systemInstruction
        : '请严格输出合法的 JSON 数据。';
    const baseUserPrompt =
      typeof params.contents === 'string' ? params.contents : JSON.stringify(params.contents);
    const rawText = await callOpenAIStyleEndpoint({
      baseUrl: compat.baseUrl,
      apiKey: process.env.OPENAI_COMPAT_API_KEY!.trim(),
      model: compat.model,
      systemInstruction,
      userPrompt: `${baseUserPrompt}${buildSchemaHintForOpenAI(params)}`,
      useJsonFormat: true,
      providerLabel: compat.providerLabel,
    });
    return {
      response: null,
      rawText,
      usedModel: `openai-compat:${compat.model}`,
      fallbackTriggered: false,
    };
  }

  // Direct fast Gemini model
  if (engine === 'gemini-3.1-flash-lite') {
    const response = await callGeminiModelWithRetry(FAST_GEMINI_MODEL, params, retryAttempts);
    return {
      response,
      rawText: response.text ?? '',
      usedModel: FAST_GEMINI_MODEL,
      fallbackTriggered: false,
    };
  }

  // Direct primary Gemini model
  if (engine === 'gemini-4-hydrogen') {
    const response = await callGeminiModelWithRetry(PRIMARY_GEMINI_MODEL, params, retryAttempts);
    return {
      response,
      rawText: response.text ?? '',
      usedModel: PRIMARY_GEMINI_MODEL,
      fallbackTriggered: false,
    };
  }

  // Auto-fallback mode:
  // 1. If Gemini key is NOT configured, immediately route to whichever provider IS configured
  //    (DeepSeek -> OpenAI-compat/Claude/Doubao) so GitHub one-click launches work out-of-the-box.
  if (!isGeminiConfigured()) {
    if (!options?.requireWebSearch) {
      if (isDeepSeekConfigured()) {
        return callDeepSeek('deepseek-flash', params);
      }
      if (isOpenAICompatConfigured()) {
        return generateWithEngine('openai-compat', params);
      }
    }
    throw new Error(
      '服务端尚未检测到任何可用的 AI API Key。请重新运行一键启动脚本选择平台录入密钥，或在项目根目录 .env 文件中配置 DEEPSEEK_API_KEY / GEMINI_API_KEY / OPENAI_COMPAT_API_KEY 后重启。'
    );
  }

  // 2. Gemini key is configured: gemini-4-hydrogen -> gemini-3.1-flash-lite -> gemini-2.5-flash -> deepseek-flash -> openai-compat
  const geminiChain = [PRIMARY_GEMINI_MODEL, FAST_GEMINI_MODEL, FALLBACK_PUBLIC_GEMINI_MODEL];
  let lastGeminiError: unknown;
  for (let idx = 0; idx < geminiChain.length; idx++) {
    const modelName = geminiChain[idx];
    try {
      const response = await callGeminiModelWithRetry(modelName, params, 1, 18000);
      return {
        response,
        rawText: response.text ?? '',
        usedModel: modelName,
        fallbackTriggered: idx > 0,
      };
    } catch (err) {
      lastGeminiError = err;
      if (!runtimeApiConfig.enableAutoFailover || !isFailoverEligibleError(err)) {
        throw err;
      }
    }
  }

  if (!options?.requireWebSearch && isDeepSeekConfigured()) {
    const dsResult = await callDeepSeek('deepseek-flash', params);
    return {
      ...dsResult,
      fallbackTriggered: true,
    };
  }
  if (!options?.requireWebSearch && isOpenAICompatConfigured()) {
    const compatResult = await generateWithEngine('openai-compat', params);
    return {
      ...compatResult,
      fallbackTriggered: true,
    };
  }
  throw lastGeminiError;
}

function classifyPingError(err: unknown): {
  message: string;
  keyValid: boolean;
  modelReachable: boolean;
} {
  const raw = redactPossibleSecrets(err instanceof Error ? err.message : '通道连通性检测失败');
  const lower = raw.toLowerCase();

  if (raw.includes('尚未配置') || raw.includes('未填写模型')) {
    return { message: raw.slice(0, 180), keyValid: false, modelReachable: false };
  }
  if (
    lower.includes('(401)') ||
    lower.includes('(403)') ||
    lower.includes('api_key_invalid') ||
    lower.includes('invalid_api_key') ||
    lower.includes('invalid api key') ||
    lower.includes('unauthorized') ||
    lower.includes('authentication') ||
    lower.includes('incorrect api key')
  ) {
    return {
      message: `API Key 无效或无访问权限，请检查服务端环境变量配置。（${raw.slice(0, 110)}）`,
      keyValid: false,
      modelReachable: false,
    };
  }
  if (
    lower.includes('(404)') ||
    lower.includes('model_not_found') ||
    lower.includes('model not found') ||
    lower.includes('does not exist') ||
    lower.includes('not_found')
  ) {
    return {
      message: `API Key 已通过鉴权，但所选模型不存在或当前账号无权调用，请重新拉取并选择模型。`,
      keyValid: true,
      modelReachable: false,
    };
  }
  if (
    lower.includes('(429)') ||
    lower.includes('rate limit') ||
    lower.includes('quota') ||
    lower.includes('resource_exhausted') ||
    lower.includes('insufficient_balance') ||
    lower.includes('insufficient balance')
  ) {
    return {
      message: `API Key 有效，但当前账号额度不足或触发限流 (429)，请稍后重试或切换通道。`,
      keyValid: true,
      modelReachable: false,
    };
  }
  if (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('(502)') ||
    lower.includes('(504)')
  ) {
    return {
      message: `API Key 有效，但目标模型服务当前暂时繁忙 (503)，请稍后重试或切换其他通道。`,
      keyValid: true,
      modelReachable: false,
    };
  }
  if (lower.includes('timeout') || lower.includes('abort') || lower.includes('timed out')) {
    return {
      message: `Ping 请求超时，模型端点暂未响应，请检查网络连接或适当调大超时时间。`,
      keyValid: false,
      modelReachable: false,
    };
  }
  return {
    message: raw.slice(0, 180),
    keyValid: false,
    modelReachable: false,
  };
}

export async function testEngineConnection(
  engineId: ApiEngineId,
  draftOverride?: Partial<RuntimeApiConfig>
): Promise<EngineTestResult> {
  const started = Date.now();
  const isDraftTest = Boolean(draftOverride);
  // Build ephemeral sanitized config without mutating live runtimeApiConfig
  const effectiveConfig = draftOverride
    ? buildSanitizedRuntimeConfig(draftOverride, runtimeApiConfig)
    : runtimeApiConfig;
  const pingTimeoutMs = Math.min(effectiveConfig.requestTimeoutMs, 15000);

  const pingParams: Omit<GenerateContentParameters, 'model'> = {
    contents: '请仅返回 JSON：{"status":"ok"}',
    config: {
      systemInstruction: '你是接口连通性检测服务，请仅输出 {"status":"ok"}。',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          status: { type: Type.STRING },
        },
        required: ['status'],
      },
    },
  };

  let attemptedModel: string | undefined;

  const runDeepSeekPing = async (target: 'deepseek-flash' | 'deepseek-v4-pro') => {
    if (!isDeepSeekConfigured()) {
      throw new Error(
        '尚未配置 DEEPSEEK_API_KEY，请在环境变量中添加有效密钥后再测试 DeepSeek 通道。'
      );
    }
    const baseUrl = (process.env.DEEPSEEK_BASE_URL || DEFAULT_DEEPSEEK_BASE_URL).trim();
    const apiKey = process.env.DEEPSEEK_API_KEY!.trim();
    const resolvedModel =
      target === 'deepseek-v4-pro'
        ? effectiveConfig.deepseekProModel
        : effectiveConfig.deepseekFlashModel;
    attemptedModel = resolvedModel;
    try {
      await callOpenAIStyleEndpoint({
        baseUrl,
        apiKey,
        model: resolvedModel,
        systemInstruction: '你是接口连通性检测服务，请仅输出 {"status":"ok"}。',
        userPrompt: '请仅返回 JSON：{"status":"ok"}',
        useJsonFormat: true,
        thinkingType: 'disabled',
        providerLabel: `DeepSeek (${resolvedModel})`,
        timeoutMs: pingTimeoutMs,
        maxAttempts: 1,
      });
      return { usedModel: resolvedModel, fallbackTriggered: false };
    } catch (err) {
      if (isModelOrParamUnsupportedError(err)) {
        const universalAlias = target === 'deepseek-v4-pro' ? 'deepseek-reasoner' : 'deepseek-chat';
        attemptedModel = universalAlias;
        await callOpenAIStyleEndpoint({
          baseUrl,
          apiKey,
          model: universalAlias,
          systemInstruction: '你是接口连通性检测服务，请仅输出 {"status":"ok"}。',
          userPrompt: '请仅返回 JSON：{"status":"ok"}',
          useJsonFormat: true,
          providerLabel: `DeepSeek (${universalAlias})`,
          timeoutMs: pingTimeoutMs,
          maxAttempts: 1,
        });
        return { usedModel: universalAlias, fallbackTriggered: universalAlias !== resolvedModel };
      }
      throw err;
    }
  };

  const runCompatPing = async () => {
    const apiKey = process.env.OPENAI_COMPAT_API_KEY?.trim();
    if (!apiKey) {
      throw new Error(
        '尚未配置 OPENAI_COMPAT_API_KEY，请在服务端环境变量中配置对应平台 API Key 后再测试。'
      );
    }
    const preset = COMPAT_PROVIDER_PRESETS.find((p) => p.id === effectiveConfig.compatProviderId);
    const providerName = preset && preset.id !== 'env' ? preset.label : '自定义兼容 API';
    const compat = resolveEffectiveCompatEndpoint(effectiveConfig);
    if (!compat) {
      throw new Error(
        `未填写模型 ID：请先在「${providerName}」中拉取或输入目标模型 ID 后再运行 Ping 测试。`
      );
    }
    attemptedModel = `openai-compat:${compat.model}`;
    await callOpenAIStyleEndpoint({
      baseUrl: compat.baseUrl,
      apiKey,
      model: compat.model,
      systemInstruction: '你是接口连通性检测服务，请仅输出 {"status":"ok"}。',
      userPrompt: '请仅返回 JSON：{"status":"ok"}',
      useJsonFormat: true,
      providerLabel: compat.providerLabel,
      timeoutMs: pingTimeoutMs,
      maxAttempts: 1,
    });
    return { usedModel: `openai-compat:${compat.model}`, fallbackTriggered: false };
  };

  const runGeminiPing = async (modelName: string) => {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (!geminiKey) {
      throw new Error(
        '尚未配置 GEMINI_API_KEY，请在服务端环境变量中添加有效密钥后再测试 Gemini 通道。'
      );
    }
    attemptedModel = modelName;
    await callGeminiModelWithRetry(modelName, pingParams, 1, pingTimeoutMs);
    return { usedModel: modelName, fallbackTriggered: false };
  };

  try {
    let pingResult: { usedModel: string; fallbackTriggered: boolean };

    if (engineId === 'deepseek-flash' || engineId === 'deepseek-v4-pro') {
      pingResult = await runDeepSeekPing(engineId);
    } else if (engineId === 'openai-compat') {
      pingResult = await runCompatPing();
    } else if (engineId === 'gemini-3.1-flash-lite') {
      pingResult = await runGeminiPing(FAST_GEMINI_MODEL);
    } else if (engineId === 'gemini-4-hydrogen') {
      pingResult = await runGeminiPing(PRIMARY_GEMINI_MODEL);
    } else {
      // auto mode ping: route directly to whichever providers are configured
      if (!isGeminiConfigured()) {
        if (isDeepSeekConfigured()) {
          pingResult = await runDeepSeekPing('deepseek-flash');
        } else if (resolveEffectiveCompatEndpoint(effectiveConfig)) {
          pingResult = await runCompatPing();
        } else {
          throw new Error(
            '尚未配置任何 AI API Key，请重新运行启动脚本录入密钥或在 .env 文件中配置后再测试。'
          );
        }
      } else {
        const geminiChain = [PRIMARY_GEMINI_MODEL, FAST_GEMINI_MODEL, FALLBACK_PUBLIC_GEMINI_MODEL];
        let matched: { usedModel: string; fallbackTriggered: boolean } | null = null;
        let lastErr: unknown;
        for (let idx = 0; idx < geminiChain.length; idx++) {
          try {
            const res = await runGeminiPing(geminiChain[idx]);
            matched = { ...res, fallbackTriggered: idx > 0 };
            break;
          } catch (err) {
            lastErr = err;
            if (!effectiveConfig.enableAutoFailover || !isFailoverEligibleError(err)) {
              throw err;
            }
          }
        }
        if (matched) {
          pingResult = matched;
        } else if (isDeepSeekConfigured()) {
          const dsRes = await runDeepSeekPing('deepseek-flash');
          pingResult = { ...dsRes, fallbackTriggered: true };
        } else if (resolveEffectiveCompatEndpoint(effectiveConfig)) {
          const compatRes = await runCompatPing();
          pingResult = { ...compatRes, fallbackTriggered: true };
        } else {
          throw lastErr;
        }
      }
    }

    const latencyMs = Date.now() - started;
    return {
      ok: true,
      engineId,
      usedModel: pingResult.usedModel,
      latencyMs,
      keyValid: true,
      modelReachable: true,
      isDraftTest,
      message: pingResult.fallbackTriggered
        ? `模型联通正常 · Key 有效（已自动容灾切换至 ${pingResult.usedModel}）`
        : `模型 ${pingResult.usedModel} 联通正常 · Key 有效`,
      testedAt: new Date().toISOString(),
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    const classified = classifyPingError(err);
    return {
      ok: false,
      engineId,
      usedModel: attemptedModel,
      latencyMs,
      keyValid: classified.keyValid,
      modelReachable: classified.modelReachable,
      isDraftTest,
      message: classified.message,
      testedAt: new Date().toISOString(),
    };
  }
}

function getGenderContext(profile?: UserProfile) {
  const isFemaleUser = profile?.gender === 'female';
  return {
    isFemaleUser,
    userGenderLabel: isFemaleUser ? '女' : '男',
    editionLabel: isFemaleUser ? '女生版' : '男生版',
    userRole: isFemaleUser ? '女性用户' : '男性用户',
    userCasual: isFemaleUser ? '女生' : '男生',
    targetGender: (isFemaleUser ? 'male' : 'female') as 'male' | 'female',
    targetRole: isFemaleUser ? '男性' : '女性',
    targetCasual: isFemaleUser ? '男生' : '女生',
    targetPronoun: isFemaleUser ? '他' : '她',
    partnerLabel: '同好异性',
    personaPerspective: isFemaleUser ? '男性视角' : '女性视角',
    excludePresetNames: isFemaleUser
      ? '听雨留声机、黑曜骰子、青檐星渡、晴风大橘'
      : '眠雾猫茶、霓虹狙击喵、月见绘梨、橘子汽水酱',
  };
}

function redactSensitivePII(input: string): string {
  if (!input) return '';
  return input
    .replace(
      /\b[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx]\b/g,
      '[已脱敏证件号]'
    )
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[已脱敏邮箱]')
    .replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, '[已脱敏手机号]')
    .replace(
      /(微信(?:号)?|vx|wx|qq(?:号)?)\s*[:：是为]?\s*[A-Za-z0-9_-]{5,20}/gi,
      '$1：[已脱敏联系方式]'
    );
}

function formatUserProfilePrompt(profile: UserProfile): string {
  const g = getGenderContext(profile);
  const goalMap: Record<UserProfile['relationshipGoal'], string> = {
    natural_chat: `克服紧张与内耗，建立与${g.targetRole}自然、轻松、有来有回的日常交流能力`,
    gamer_girlfriend: `找到同样喜欢游戏或尊重爱好的${g.partnerLabel}，建立互惠好感并脱单`,
    serious_marriage: `以找到${g.partnerLabel}并迈向稳定长期关系甚至步入婚姻为目标`,
  };
  const safeNickname = redactSensitivePII(profile.nickname || '').trim() || '学员';
  const safeCity = redactSensitivePII(profile.city || '').trim();
  const safeOccupation = redactSensitivePII(profile.occupation || '').trim();
  const safeAge = typeof profile.age === 'number' && profile.age > 0 ? `${profile.age}岁` : '';
  const basicMeta = [safeAge, safeCity, safeOccupation].filter(Boolean).join('，');
  const safeIdeal = redactSensitivePII(profile.idealPartnerTraits || '').trim();
  const safeBackground = redactSensitivePII(profile.additionalBackground || '').trim();

  return [
    `性别与演练版本：${g.userGenderLabel}（${g.editionLabel}，模拟演练对象为${g.targetRole}）`,
    basicMeta ? `昵称：${safeNickname}（${basicMeta}）` : `昵称：${safeNickname}（个人城市/职业已匿名）`,
    `MBTI：${profile.mbti || '未填'}；沟通主观自评：${profile.selfScore ?? 60}/100`,
    `常玩游戏：${(profile.favoriteGames ?? []).map((v) => redactSensitivePII(v)).join('、') || '暂无'}${
      profile.gamingHoursPerWeek ? `（每周游戏时间：${redactSensitivePII(profile.gamingHoursPerWeek)}）` : ''
    }`,
    `游戏外爱好：${(profile.otherHobbies ?? []).map((v) => redactSensitivePII(v)).join('、') || '暂无'}`,
    `性格特点：${(profile.socialTraits ?? []).map((v) => redactSensitivePII(v)).join('、') || '暂无'}`,
    `主要沟通痛点：${(profile.painPoints ?? []).map((v) => redactSensitivePII(v)).join('、') || '暂无'}`,
    `理想伴侣画像：${safeIdeal || '真诚合拍、尊重彼此爱好'}`,
    `当前情感目标：${goalMap[profile.relationshipGoal] || goalMap.gamer_girlfriend}`,
    safeBackground ? `补充背景：${safeBackground}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function formatIntelContext(intelItems: WebIntelItem[]): { text: string; titles: string[] } {
  const active = intelItems.filter((item) => item.enabledInTraining).slice(0, 6);
  if (active.length === 0) {
    return { text: '暂无额外联网学习情报，优先依托 goutoujunshi 基础学习包。', titles: [] };
  }
  const titles = active.map((i) => i.topic);
  const text = active
    .map(
      (item, idx) =>
        `[实时情报 ${idx + 1}: ${item.topic} (${item.category})]\n摘要：${item.summary}\n要点：${item.keyTakeaways.join('；')}\n可用破冰切入：${item.conversationHooks.join('；')}\n避坑提醒：${item.avoidMistakes.join('；')}`
    )
    .join('\n\n');
  return { text, titles };
}

function extractJsonBlock(rawText: string): string {
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = rawText.indexOf('{');
  const lastBrace = rawText.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return rawText.slice(firstBrace, lastBrace + 1);
  }
  return rawText.trim();
}

export async function diagnoseUserProfile(
  profile: UserProfile,
  intelItems: WebIntelItem[],
  apiEngine: ApiEngineId = 'auto',
  customHobbyKnowledge?: HobbyKnowledgeEntry[]
): Promise<{ diagnosis: ProfileDiagnosis; usedModel: string; fallbackTriggered: boolean }> {
  const skillContext = loadProfileSkillContext();
  const intel = formatIntelContext(intelItems);
  const g = getGenderContext(profile);
  const verifiedHobbyContext = await buildVerifiedHobbyContext({
    personaGames: [],
    personaInterests: [],
    userGames: profile.favoriteGames ?? [],
    userInterests: profile.otherHobbies ?? [],
    customKnowledgeEntries: customHobbyKnowledge,
    enableLiveLookup: true,
    liveResearchFn: createLiveHobbyResearcher(apiEngine),
  });

  const { rawText, usedModel, fallbackTriggered } = await generateWithEngine(apiEngine, {
    contents: `请根据以下${g.userRole}（${g.editionLabel}）的完整背景档案，结合 goutoujunshi（狗头军师）基础学习包、已核验游戏与兴趣知识库及最新联网情报，生成一份温暖、清醒、可执行的个性化异性沟通诊断与脱单成长路线图（提及任何游戏或兴趣玩法与玩家用词时必须准确无幻觉）。

【用户档案】
${formatUserProfilePrompt(profile)}

${verifiedHobbyContext}

【已联网学习的时效情报】
${intel.text}

【goutoujunshi 基础学习包参考】
${skillContext}`,
    config: {
      systemInstruction: g.isFemaleUser
        ? '你是“狗头军师 (goutoujunshi)”首席关系教练，专门帮助喜欢玩游戏或重视同频兴趣的女生在保持自我、松弛表达、识别真诚互惠信号与不搞情绪操控的前提下，提升与心仪男生的沟通推进能力，找到靠谱同频男友并建立长期稳定关系。所有输出必须使用自然、有温度、接地气的简体中文。'
        : '你是“狗头军师 (goutoujunshi)”首席关系教练，专门帮助喜欢玩游戏的男生在保持真诚、尊重边界、不搞PUA操控的前提下，大幅提升异性沟通能力，找到有共同兴趣的女友并建立长期稳定关系。所有输出必须使用自然、有温度、接地气的简体中文。',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          empathyOpening: {
            type: Type.STRING,
            description: `2-3句温暖清醒的开场共情，先接住${g.userCasual}用户的处境与优势，不贬低游戏爱好与慢热性格。`,
          },
          coreStrengths: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3-4条用户在婚恋与沟通中的真实优势（如专注力、稳定作息、真诚等）。',
          },
          keyBlindSpots: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3-4条结合其游戏习惯与痛点需要优先修正的沟通盲区。',
          },
          matchedArchetypes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                reason: { type: Type.STRING },
                whereToMeet: { type: Type.STRING },
              },
              required: ['title', 'reason', 'whereToMeet'],
            },
            description: '3类与用户高度同频的异性画像、契合原因与现实结识渠道。',
          },
          trainingRoadmap: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                phase: { type: Type.STRING },
                focus: { type: Type.STRING },
                actionItem: { type: Type.STRING },
              },
              required: ['phase', 'focus', 'actionItem'],
            },
            description: '4个循序渐进的训练阶段（破冰 -> 共鸣 -> 约会 -> 长期关系），每步包含核心练法和落地行动。',
          },
          goutoujunshiPrinciples: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3条从 goutoujunshi SKILL.md 提炼出的最适合该用户的铁律。',
          },
        },
        required: [
          'empathyOpening',
          'coreStrengths',
          'keyBlindSpots',
          'matchedArchetypes',
          'trainingRoadmap',
          'goutoujunshiPrinciples',
        ],
      },
    },
  });

  const parsed = JSON.parse(extractJsonBlock(rawText)) as Omit<ProfileDiagnosis, 'generatedAt'>;
  return {
    diagnosis: {
      ...parsed,
      generatedAt: new Date().toISOString(),
    },
    usedModel,
    fallbackTriggered,
  };
}

export async function runSimulationTurn(params: {
  userProfile: UserProfile;
  persona: Persona;
  stageId: TrainingStageId;
  stageName: string;
  stageObjective: string;
  currentAffinity: number;
  history: ChatMessage[];
  userMessage: string;
  intelItems: WebIntelItem[];
  activeSkillPaths?: string[];
  apiEngine?: ApiEngineId;
  activeTwist?: RandomEventTwist | null;
  activeScript?: {
    title: string;
    location: string;
    atmosphere: string;
    coachingTip: string;
  } | null;
  toneStyle?: ToneStyleId;
  difficultyBoost?: boolean;
  customHobbyKnowledge?: HobbyKnowledgeEntry[];
  replyTo?: {
    messageId: string;
    senderName: string;
    textPreview: string;
  } | null;
  userMessageType?: 'text' | 'sticker' | 'voice';
  wasDoubleTextDuringBusy?: boolean;
  offlineApproachPhase?: OfflineApproachPhaseId;
  offlineRefusalScenario?: OfflineRefusalScenarioId;
  frustrationProfile?: FrustrationResistanceProfile | null;
  conversationSummary?: ConversationRollingSummary | null;
  challengeMissionId?: ChallengeMissionId;
  challengeIntenseTriggered?: boolean;
  challengeCompleted?: boolean;
}): Promise<{
  personaReply: string;
  personaReplyBubbles: string[];
  recalledDraft?: string;
  sendAsVoice?: boolean;
  personaStickerId?: string;
  replyDelayStyle: 'instant' | 'normal' | 'busy_pause';
  busyReason?: string;
  innerThought: string;
  moodLabel: string;
  affinityDelta: number;
  newAffinity: number;
  traitFeedback?: TraitTriggerFeedback;
  offlineBodyLanguage?: OfflineBodyLanguageFeedback;
  coachAnalysis: CoachAnalysis;
  usedModel: string;
  fallbackTriggered: boolean;
}> {
  const { contextText, loadedDocTitles } = loadStageSkillContext(
    params.stageId,
    params.activeSkillPaths
  );
  const intel = formatIntelContext(params.intelItems);
  const g = getGenderContext(params.userProfile);
  const toneOption = getToneStyleOption(params.toneStyle);
  const hasCustomTone = toneOption.id !== 'default' && Boolean(toneOption.promptDirective);
  const isDifficultyBoosted = Boolean(params.difficultyBoost);
  const isStrangerApproach = params.stageId === 'stranger_approach';
  const activeTraits = resolvePersonaTraits(params.persona);
  const traitsPromptBlock = formatPersonaTraitsForPrompt(params.persona);
  const maleOfflineProfile =
    isStrangerApproach && !g.isFemaleUser
      ? getMaleOfflineApproachProfile(params.persona, {
          difficultyBoost: isDifficultyBoosted,
          venueLabel: params.activeScript?.location,
          primaryGame: params.persona.favoriteGames?.[0],
        })
      : null;

  const historyText = params.history
    .slice(-14)
    .map((m) => {
      if (m.role === 'system') return `[场景背景] ${m.text}`;
      if (m.role === 'user') return `${params.userProfile.nickname}（${g.userCasual}用户）：${m.text}`;
      return `${params.persona.name}（模拟${g.targetCasual}）：${m.text}`;
    })
    .join('\n');

  const verifiedHobbyContext = await buildVerifiedHobbyContext({
    personaGames: params.persona.favoriteGames,
    personaInterests: params.persona.otherInterests,
    userGames: params.userProfile.favoriteGames,
    userInterests: params.userProfile.otherHobbies,
    userMessage: params.userMessage,
    historySnippet: historyText.slice(-600),
    customKnowledgeEntries: params.customHobbyKnowledge,
    enableLiveLookup: true,
    liveResearchFn: createLiveHobbyResearcher(params.apiEngine),
  });

  const prompt = `【当前训练阶段（${g.editionLabel}）】
${params.stageName}
阶段目标：${params.stageObjective}
当前好感度：${params.currentAffinity}/100
${
  isStrangerApproach
    ? `\n【特别阶段 00 · 线下陌生人面对面搭讪模式（最高优先级）】
- 这是**现实线下场景**（如漫展、游戏展、Cosplay 区、桌游/快闪店、书店等），你们**完全素不相识，尚未互加微信或任何联系方式**！
- 请严格用**现实面对面口语**回应（可自然穿插简短括号神态/动作，例如“（微愣了一下，顺着你的视线低头看了眼包上的挂件，礼貌笑了笑）”），严禁当成微信打字聊（禁止提及“发消息”“朋友圈”“语音”“表情包”“撤回”或“已读不回”）。
- 真实的陌生人心理防线：开场时保持正常礼貌与轻微戒备；如果用户借现场周边、痛包、Cosplay细节、排队处境或共同作品自然搭话且留出舒适空间，再逐步放松微笑、愿意多聊两句；如果用户一上来就油腻搭讪、盯着外貌评头论足、挡路硬要微信或被婉拒后死缠烂打，请果断礼貌设限或婉拒并扣分。
- 联系方式过渡判定：通常需先自然聊满 2–3 个舒适回合建立同好信任，再借“发返图/一起联机/分享摊位信息”等低压力理由加微信，才容易获得大方扫码通过；过早生硬要微信请如实表现犹豫或礼貌拒绝。
- 【当前 Stage 00 三阶段演练子流程】：${
    params.offlineApproachPhase === 'exit'
      ? '「03. 礼貌撤离」—— 用户正在练习自然收尾（聊热后低压力留联系方式并利落道别，或察觉微冷/赶场时大方礼貌退场不纠缠）。请真实反馈对方的收尾是否体面、留有好印象；若对方此前态度已开放且理由低压力，可顺水推舟扫码并友好告别；若过早强行要微信或赖着不走则礼貌婉拒。'
      : params.offlineApproachPhase === 'observe'
        ? '「01. 环境观察 → 首次破冰」—— 这是用户观察完现场细节后迈出的第一步，请严格体现陌生人初遇的真实心理防线与第一反应（先看是否自然、不油腻、有距离感）。'
        : '「02. 话题启动」—— 用户正在借漫展/展台/快闪店/聚会的具体细节打开话题、建立同好舒适度，请结合当下场景给出真实自然的面对面回应与肢体信号变化。'
  }
- 【性别互动视角与性格初始抗拒度】：${
    g.isFemaleUser
      ? '当前为女生版（用户为女生、模拟对象为陌生男生）：男方在线下场景可保持礼貌绅士与清晰边界，根据女生的回应温度决定继续自然聊还是礼貌告辞。'
      : `当前为男生版（用户为男生、模拟对象为陌生女生）：现实中男生主动搭讪居多，开局由女生当下的非言语反应/状态作为起点。
  * 当前主导性格标签：「${maleOfflineProfile?.primaryTraitLabel}」｜初始抗拒度：${maleOfflineProfile?.initialResistance}/100（${maleOfflineProfile?.resistanceLevelLabel}）
  * 该性格适配破冰路径：${maleOfflineProfile?.openingInductionTitle}（${maleOfflineProfile?.openingInductionPrompt}）
  * 该性格高危雷区：${maleOfflineProfile?.avoidPitfall}
  * 请严格按此初始抗拒度与性格反应演戏：抗拒度越高（如社恐/慢热/御姐），越不会对平庸或突兀的搭话立刻热情；只有当男生借现场环境/周边自然切入且顺应她性格节奏时，才逐步降低戒备、提高 socialComfort。`
  }
- 【必填 offlineBodyLanguage 现场肢体与解围分支】：在 Stage 00 必须填写 \`offlineBodyLanguage\` 对象：
  * \`postureCue\`：1句真实可观察到的对方当下肢体与表情反馈（如站姿朝向、眼神停留、脚尖方向、是否收紧包带或停下刷手机）。
  * \`distanceSignal\`：只能选 \`open\`（放松开放、身体微转愿意聊）、\`cautious\`（礼貌观望、保持一臂安全距离）或 \`retreating\`（戒备后退、低头看手机或准备离开）。
  * \`socialComfort\`：0–100 整数，刻画此刻现场互动的舒适度。
  * \`suggestedBodyCue\`：给用户下一句的 1 句具体肢体站位与微动作指导（如侧身45°、退回半步、轻声微笑、不要挡路或先收起手机）。
  * \`awkwardRecoveryOptions\`：当 \`distanceSignal\` 为 \`cautious\` / \`retreating\`、或 \`affinityDelta <= 0\`、或出现冷场/犹豫/婉拒苗头时，必须给出 2 条贴合当前瞬间的现场解围分支（每条含 \`branchLabel\`、\`situation\`、\`postureTip\`、\`line\`、\`whyItWorks\`）；若现场非常顺畅可返回空数组 []。
- 狗头军师复盘须重点评估：现场破冰自然度、距离与分寸感、是否给了对方舒适的退出台阶，以及从陌生搭话过渡到交换联系方式的时机把控。${formatRefusalScenarioPromptBlock(
    params.offlineRefusalScenario,
    params.persona.name,
    g.isFemaleUser,
    params.frustrationProfile
  )}`
    : ''
}
${
  hasCustomTone
    ? `\n【模拟对象当前语调风格设定：${toneOption.label}】\n${toneOption.promptDirective}\n（请务必在模拟对象的回复措辞、标点节奏与内心OS中鲜明体现「${toneOption.label}」的个性化语调，同时保持角色核心背景与真实人际边界；狗头军师复盘也请结合用户是否顺应并接住了这种「${toneOption.label}」互动节奏进行点评。）`
    : ''
}
${
  params.activeScript
    ? `\n【当前沉浸式情景剧本】\n剧本名称：${params.activeScript.title}\n所处场景：${params.activeScript.location}\n氛围设定：${params.activeScript.atmosphere}\n剧本演练重点：${params.activeScript.coachingTip}\n（请全程保持在该情景剧本的时间、地点与氛围细节中对话，不要跳戏；军师点评也请结合该情景剧本的演练重点展开。）`
    : ''
}
${
  isDifficultyBoosted
    ? `\n【难度增强模式已开启：高防御与高挑战模拟（最高优先级）】
- 心理防线与挑剔度显著提升：${params.persona.name}此刻保持明显的警惕感、慢热防备与个人边界，绝不会因为普通寒暄、套路赞美或常规提问就轻易热情配合。
- 更具挑战性的真实反馈：面对平庸、查户口、讨好、说教、自嗨或推进过快的回复，请给出明显偏短、冷淡、反问试探、轻怼或委婉设限的防御性回应（例如反问对方用意、顺势抛回小考验、或短暂冷处理），真实考验学员的松弛感、情绪稳定性与破冰功力。
- 更严格的好感度判定：只有当学员真正展现高情商、不卑不亢、情绪精准共鸣或极具辨识度的幽默与分寸感时，才允许给予小幅至中幅加分（通常 +2 ~ +6，极佳可至 +8）；平淡无聊或略带压迫感可给 0 或小幅扣分，踩雷则果断给 -5 ~ -12。
- 狗头军师复盘也须针对「难度增强」高防御场景，指出学员是如何化解（或意外触发）对方心理防线的，并给出更稳健、低需求感、不卑不亢的破防示范。`
    : ''
}${formatChallengeMissionPromptBlock({
  missionId: params.challengeMissionId,
  userTurnCount: params.history.filter((m) => m.role === 'user').length,
  intenseTriggered: Boolean(params.challengeIntenseTriggered),
  alreadyCompleted: Boolean(params.challengeCompleted),
  personaName: params.persona.name,
  isFemaleUser: g.isFemaleUser,
})}
${
  params.activeTwist
    ? `\n【当前生效的随机突发考验】\n事件：${params.activeTwist.title}（${params.activeTwist.category}）\n情况：${params.activeTwist.description}\n考验要点：${params.activeTwist.challengeGoal}\n（请在回复与军师复盘中重点评估用户应对该突发事件的自然度与情商。）`
    : ''
}

【用户档案】
${formatUserProfilePrompt(params.userProfile)}

【模拟${g.targetRole}角色设定】
网名：${params.persona.name}（${g.targetRole}，${params.persona.age}岁，${params.persona.city}，${params.persona.occupation}，${params.persona.mbti}）
常玩游戏：${params.persona.favoriteGames.join('、')}
其他兴趣：${params.persona.otherInterests.join('、')}
性格画像：${params.persona.personalitySummary}
沟通特点：${params.persona.communicationStyle}
加分项：${params.persona.turnOns.join('；')}
扣分项/雷区：${params.persona.turnOffs.join('；')}
关系期待：${params.persona.relationshipExpectation}
难度定位：${params.persona.difficulty}${isDifficultyBoosted ? '（已叠加「难度增强」高防御挑战）' : ''}

${traitsPromptBlock}

${formatConversationSummaryBlock(params.conversationSummary)}【近期对话历史（滑动窗口原文）】
${historyText}

【用户最新发出的消息】
${
  params.replyTo
    ? `[引用回复了「${params.replyTo.senderName}」的消息：「${params.replyTo.textPreview}」]\n`
    : ''
}${
  params.userMessageType === 'sticker'
    ? '[消息形式：表情包贴纸] '
    : params.userMessageType === 'voice'
      ? '[消息形式：语音消息] '
      : ''
}${params.userMessage}${
  params.wasDoubleTextDuringBusy
    ? '\n（重要情境提示：刚才你处于“已读但暂时在忙”的状态，还没来得及回复，用户又追发了这条消息。请根据用户的措辞是松弛自然还是焦虑催促，给出真实反应，并在军师点评中评估这次追发是否合适。）'
    : ''
}

${verifiedHobbyContext}

【已启用的实时联网学习情报】
${intel.text}

【goutoujunshi 狗头军师基础学习包（按需加载）】
${contextText}

请同时完成两项任务并严格输出 JSON：
1. 严格代入${g.targetRole}角色“${params.persona.name}”${hasCustomTone ? `并以鲜明的「${toneOption.label}」语调风格` : ''}${isDifficultyBoosted ? '，在「难度增强」高防御、高挑战状态下' : ''}${isStrangerApproach ? '，在当前线下陌生场景中给出一句真实面对面的现场口语回应（可含简短括号神态动作，绝不使用表情包/撤回/已读不回）' : '发回下一条真实微信消息'}。
【真人感与去 AI 味铁律（必须严格遵守）】
- 严禁 AI 客服腔与万能附和模板：禁止说“听起来很不错呀”“确实如此”“我非常理解你的感受”“那太好了”“你真是个很有趣的人”“我们可以一起探索”等空洞套话。
- 拒绝机械“先夸一句+必加反问”公式：真实微信聊天不需要每条都以问号结尾，也不用逐条回复用户说的每句话；可以只抓最戳自己的一点接话、轻吐槽、自嘲或分享自己的小近况。
- 微信分段气泡习惯：在 \`personaReplyBubbles\` 中自然拆成 1～3 条短消息（像真人聊天先回一句情绪词/反应，再补下一句，例如 ["哈哈哈你这反应也太快了", "我刚差点以为你在敷衍我"]；冷淡或简短时只发 1 条即可）。\`personaReply\` 则为合并后的完整回复文本。
- 偶尔真实小细节（不要每轮都触发！保持克制）：
  * \`recalledDraft\`：仅在约 15% 极自然的情境下填写（例如差点说漏嘴、打错字、或者不好意思发太直白的话而撤回改口），其余大多数轮次留空字符串 ""。
  * \`sendAsVoice\`：仅当好感度 >= 52 且当前语气轻松熟络、适合发一条 4~10 秒微信语音时设为 true（约 18% 概率，不要连续每轮发语音），其余设为 false。
  * \`personaStickerId\`：仅当特别适合顺手补发一个表情包时从以下 ID 中选一个（peek/milktea/roger/blank/lol/stare/runaway/pofang/pat/thumbsup/cheers/goodnight/carry/calm/gg/owl），否则留空字符串 ""。
  * \`replyDelayStyle\`：根据角色慢热程度与当下对话节奏选择 "instant"（秒回）、"normal"（正常）或 "busy_pause"（已读但手头正忙几分钟再回；仅在高门槛/慢热/降温或自然忙碌节点偶发，不要滥用），若为 "busy_pause" 可附带简短 \`busyReason\`（如 "刚回完工作消息" / "刚去拿了个外卖"）。
- 严格执行角色专属语言指纹：根据该角色的 MBTI（${params.persona.mbti}）、职业（${params.persona.occupation}）、难度定位（${params.persona.difficulty}）和沟通特点（${params.persona.communicationStyle}），保持极具辨识度的句长、标点习惯、口头禅与情绪温度（慢热/冷淡型可以只回 5-18 字且少用感叹号；话痨/吐槽型可以自然带口语碎碎念；毒舌/直球型敢于直接轻怼或表达不同意见）。
- 真实边界感：用户如果说得无聊、说教、查户口、过度讨好或越界，${g.targetPronoun}会真实表现出冷淡、敷衍、吐槽或委婉结束话题，绝不违心吹捧；用户若接住情绪、有松弛感或观点有趣，再自然升温。
- 兴趣与游戏资料真实准确：涉及任何游戏玩法、角色、Boss、机制、剧情或兴趣细节时，必须严格遵守上方【已核验的游戏/兴趣基础资料】与真实性铁律，绝不胡编设定导致尬聊；不确定就自然说没细玩过或顺着感受接话。
2. 以“狗头军师 (goutoujunshi)”教练身份，严格遵循 SKILL.md 的“情绪落地 -> 事实拆分 -> 明确建议（稳健/会撩/推进三版可发送替代表达）-> 行动收束”框架，针对这位${g.userCasual}用户刚刚发出的这句话给出极其具体、不敷衍的实时复盘与改进示范（示范话术中的游戏与兴趣梗同样必须真实准确，不得编造虚假设定）。`;

  const { rawText, usedModel, fallbackTriggered } = await generateWithEngine(
    params.apiEngine || 'auto',
    {
      contents: prompt,
      config: {
        systemInstruction: `你同时驱动两个独立模块：(A) 高度拟真的${g.targetRole}同好微信聊天对象（不是AI助手！严禁客服腔、严禁千人一面、严禁每轮机械反问，必须严格按角色独有性格标签、语言习惯、标点节奏、情绪脾气与边界感发言${hasCustomTone ? `，当前叠加「${toneOption.label}」语调强化` : ''}${isDifficultyBoosted ? '；当前已开启「难度增强」模式，对方防备心更重、回复更具防御性与挑战性，不轻易给高分，敢于直接设限、轻怼或抛回小考验' : ''}）；(B) 基于开源 goutoujunshi 技能包的实时恋爱沟通教练（当前为${g.editionLabel}），拒绝PUA操控与油腻话术，强调真诚、互惠、情绪价值、松弛感与可退出的主动推进。`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            personaReply: {
              type: Type.STRING,
              description: `模拟${g.targetRole}发回的下一条自然微信消息完整文本（口语化，按人设长短起伏，不要写动作括号剧本，禁止AI客服腔，不强制每句带问号）。`,
            },
            personaReplyBubbles: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '将本轮微信回复自然拆成 1～3 条短气泡依次发送（例如先回情绪词再补正文；冷淡或简短时仅返回 1 条）。',
            },
            recalledDraft: {
              type: Type.STRING,
              description: '可选：极少数情境下（约15%概率，或傲娇标签被夸细节时）对方发出去又立刻撤回的一句原草稿（如说漏嘴/打错字/太直白），大多数轮次请返回空字符串 ""。',
            },
            sendAsVoice: {
              type: Type.BOOLEAN,
              description: '可选：仅在关系熟络且语气轻松自然时偶发设为 true，表示以微信语音条形式发送本轮主回复；默认 false。',
            },
            personaStickerId: {
              type: Type.STRING,
              description: '可选：合适时顺手附带的表情包 ID（peek/milktea/roger/blank/lol/stare/runaway/pofang/pat/thumbsup/cheers/goodnight/carry/calm/gg/owl），不附带则返回 ""。',
            },
            replyDelayStyle: {
              type: Type.STRING,
              description: '对方本轮回复节奏：instant（秒回）、normal（正常）或 busy_pause（已读后因忙碌稍等片刻再回；社恐/慢热标签触发社交过载或边界警报时可自然选用）。',
            },
            busyReason: {
              type: Type.STRING,
              description: '当 replyDelayStyle 为 busy_pause 时的简短忙碌状态提示（如“正在回工作消息”或“刚去缓口气”），否则返回 ""。',
            },
            innerThought: {
              type: Type.STRING,
              description: `模拟${g.targetRole}看到用户刚才那句话时的真实内心OS（1-2句，带角色鲜明主观视角，帮助用户理解${g.personaPerspective}）。`,
            },
            moodLabel: {
              type: Type.STRING,
              description: '对方当前情绪状态简短标签，如：轻松开心、被戳中共鸣、略有压迫感、礼貌客气、明显心动、有点冷场。',
            },
            affinityDelta: {
              type: Type.INTEGER,
              description: '本轮好感度变化值，范围严格在 -12 到 +12 之间。',
            },
            traitFeedback: {
              type: Type.OBJECT,
              description: '根据用户本轮对话语气与模拟对象性格标签的配合度，生成的动态标签交互反馈。',
              properties: {
                traitId: {
                  type: Type.STRING,
                  description: `本轮最核心被触发的性格标签 ID，必须从 [${activeTraits.map((t) => t.id).join(', ')}] 中选择。`,
                },
                polarity: {
                  type: Type.STRING,
                  description: '只能选一：resonated（语气契合触发正向属性反馈）、neutral（平稳试探）、clashed（语气踩雷触发防御/反制反应）。',
                },
                alignmentScore: {
                  type: Type.INTEGER,
                  description: '用户本句语气与该性格标签的配合度（0-100整数）。',
                },
                triggerTitle: {
                  type: Type.STRING,
                  description: '简短醒目的标签触发标题（4-10字，如：口硬心软 · 傲娇破防 / 社交过载 · 回复收紧 / 气场同频 · 欣赏松弛）。',
                },
                feedbackEffect: {
                  type: Type.STRING,
                  description: '1句具体说明本轮触发了怎样的标签专属互动反馈（结合用户的话与角色标签反应）。',
                },
                userToneRead: {
                  type: Type.STRING,
                  description: '用4-10字概括系统判定出的用户本句语气（如：松弛接梗带夸奖 / 连环追问略施压）。',
                },
                bonusAffinityDelta: {
                  type: Type.INTEGER,
                  description: '该性格标签属性带来的额外好感修正参考值（整数 -3 到 +3；平稳试探填 0）。',
                },
              },
              required: [
                'traitId',
                'polarity',
                'alignmentScore',
                'triggerTitle',
                'feedbackEffect',
                'userToneRead',
              ],
            },
            offlineBodyLanguage: {
              type: Type.OBJECT,
              description:
                '仅在特别阶段 00（线下陌生搭讪）填写：对方可观察到的现场肢体微动作、社交距离信号、现场舒适度，以及针对用户的站位提示与应对尴尬解围分支。非阶段00可省略。',
              properties: {
                postureCue: {
                  type: Type.STRING,
                  description: '对方此刻真实可观察到的肢体/眼神/距离微动作（1句，18-45字）。',
                },
                distanceSignal: {
                  type: Type.STRING,
                  description: '只能选一：open（放松开放）、cautious（礼貌观望）、retreating（戒备后退）。',
                },
                socialComfort: {
                  type: Type.INTEGER,
                  description: '此刻线下交谈舒适度（0-100整数）。',
                },
                suggestedBodyCue: {
                  type: Type.STRING,
                  description: '给用户下一句的1句具体肢体站位、距离、眼神或手势微提示。',
                },
                awkwardRecoveryOptions: {
                  type: Type.ARRAY,
                  description: '当现场出现冷场、犹豫、戒备或婉拒时给出2条具体解围分支；顺畅时可为空数组。',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      branchLabel: { type: Type.STRING, description: '4-8字分支策略名，如：自嘲降压 / 体面撤退' },
                      situation: { type: Type.STRING, description: '触发该分支的简短情境说明' },
                      postureTip: { type: Type.STRING, description: '配合这句话的身体动作与距离提示' },
                      line: { type: Type.STRING, description: '现场可直接自然说出的解围话术' },
                      whyItWorks: { type: Type.STRING, description: '一句解释为何能化解尴尬或保住体面' },
                    },
                    required: ['branchLabel', 'situation', 'postureTip', 'line', 'whyItWorks'],
                  },
                },
              },
              required: ['postureCue', 'distanceSignal', 'socialComfort', 'suggestedBodyCue'],
            },
            coachAnalysis: {
              type: Type.OBJECT,
              properties: {
                empathyCheck: {
                  type: Type.STRING,
                  description: '先接住用户本轮表达意图的一句温暖反馈（1-2句）。',
                },
                highlight: {
                  type: Type.STRING,
                  description: '用户本句中做得具体好的1个点（若确实表现不佳，指出其主动尝试的积极面）。',
                },
                mainFix: {
                  type: Type.STRING,
                  description: '本句最值得马上改掉的1个核心卡点（如说教感、查户口、单句塞太多意图、缺乏情绪承接等）。',
                },
                factsVsAssumptions: {
                  type: Type.OBJECT,
                  properties: {
                    knownFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
                    reasonableInference: { type: Type.ARRAY, items: { type: Type.STRING } },
                    keyUnknowns: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['knownFacts', 'reasonableInference', 'keyUnknowns'],
                },
                reciprocitySignal: {
                  type: Type.STRING,
                  description: '只能从以下四项中精确选一：积极互惠、平稳试探、礼貌降温、触发边界',
                },
                dimensionScores: {
                  type: Type.OBJECT,
                  description: '针对用户最新一轮回复的五维量化评分（每项 0-100 整数）。',
                  properties: {
                    humor: { type: Type.INTEGER, description: '幽默感（0-100）：轻松调侃、趣味化解或制造愉快氛围的能力。' },
                    empathy: { type: Type.INTEGER, description: '共情力（0-100）：接住对方情绪、理解感受与换位思考的能力。' },
                    topicContinuity: { type: Type.INTEGER, description: '话题延续度（0-100）：自然接话、留出舒服接球点并避免冷场或查户口的能力。' },
                    attraction: { type: Type.INTEGER, description: '吸引力（0-100）：松弛感、个人魅力展示与恰到好处的男女互动张力。' },
                    sincerity: { type: Type.INTEGER, description: '诚恳度（0-100）：真诚自然、不油腻不套路、尊重边界与可靠度。' },
                  },
                  required: ['humor', 'empathy', 'topicContinuity', 'attraction', 'sincerity'],
                },
                betterReplyOptions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      style: { type: Type.STRING, description: '稳健、会撩 或 推进' },
                      text: { type: Type.STRING, description: '针对刚刚那轮语境，更优的可直接发送示范句。' },
                      whyItWorks: { type: Type.STRING },
                      riskAndBranch: { type: Type.STRING, description: '主要代价以及对方积极/含糊时的后续分支。' },
                    },
                    required: ['style', 'text', 'whyItWorks', 'riskAndBranch'],
                  },
                },
                nextWindowAdvice: {
                  type: Type.STRING,
                  description: '针对对方刚刚回的新消息，下一句的主策略（承接/降压/调侃/轻推/约见/澄清/收线）与观察信号。',
                },
              },
              required: [
                'empathyCheck',
                'highlight',
                'mainFix',
                'factsVsAssumptions',
                'reciprocitySignal',
                'dimensionScores',
                'betterReplyOptions',
                'nextWindowAdvice',
              ],
            },
          },
          required: ['personaReply', 'innerThought', 'moodLabel', 'affinityDelta', 'coachAnalysis'],
        },
      },
    }
  );

  const parsed = JSON.parse(extractJsonBlock(rawText)) as {
    personaReply: string;
    personaReplyBubbles?: string[];
    recalledDraft?: string;
    sendAsVoice?: boolean;
    personaStickerId?: string;
    replyDelayStyle?: string;
    busyReason?: string;
    innerThought: string;
    moodLabel: string;
    affinityDelta: number;
    traitFeedback?: {
      traitId?: string;
      polarity?: string;
      alignmentScore?: number;
      triggerTitle?: string;
      feedbackEffect?: string;
      userToneRead?: string;
      bonusAffinityDelta?: number;
    };
    offlineBodyLanguage?: {
      postureCue?: string;
      distanceSignal?: string;
      socialComfort?: number;
      suggestedBodyCue?: string;
      awkwardRecoveryOptions?: Partial<AwkwardRecoveryOption>[];
    };
    coachAnalysis: Omit<CoachAnalysis, 'citedSkillDocs' | 'citedIntelTopics'>;
  };

  const clampScore = (val: unknown, fallback = 60) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(100, Math.round(n)));
  };

  const rawDims = (parsed.coachAnalysis?.dimensionScores ?? {}) as unknown as Record<string, unknown>;
  const normalizedDimensions = {
    humor: clampScore(rawDims.humor ?? rawDims.naturalness, 60),
    empathy: clampScore(rawDims.empathy, 65),
    topicContinuity: clampScore(rawDims.topicContinuity ?? rawDims.sharedResonance, 65),
    attraction: clampScore(rawDims.attraction ?? rawDims.initiative, 60),
    sincerity: clampScore(rawDims.sincerity ?? rawDims.boundaries, 70),
  };

  const clampedDelta = Math.max(-12, Math.min(12, Math.round(parsed.affinityDelta || 0)));
  const newAffinity = Math.max(0, Math.min(100, params.currentAffinity + clampedDelta));

  const validSignals = ['积极互惠', '平稳试探', '礼貌降温', '触发边界'] as const;
  const rawSignal = parsed.coachAnalysis.reciprocitySignal;
  const reciprocitySignal = validSignals.includes(rawSignal as (typeof validSignals)[number])
    ? (rawSignal as CoachAnalysis['reciprocitySignal'])
    : '平稳试探';

  const normalizedBubbles = Array.isArray(parsed.personaReplyBubbles)
    ? parsed.personaReplyBubbles
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter((s) => s.length > 0)
        .slice(0, 3)
    : [];
  const primaryReply =
    (typeof parsed.personaReply === 'string' && parsed.personaReply.trim()) ||
    normalizedBubbles.join(' ');
  const finalBubbles = normalizedBubbles.length > 0 ? normalizedBubbles : [primaryReply];

  const validStickers = new Set([
    'peek', 'milktea', 'roger', 'blank', 'lol', 'stare', 'runaway', 'pofang',
    'pat', 'thumbsup', 'cheers', 'goodnight', 'carry', 'calm', 'gg', 'owl',
  ]);
  const cleanStickerId =
    !isStrangerApproach &&
    typeof parsed.personaStickerId === 'string' &&
    validStickers.has(parsed.personaStickerId.trim())
      ? parsed.personaStickerId.trim()
      : undefined;
  const cleanRecalledDraft =
    !isStrangerApproach &&
    typeof parsed.recalledDraft === 'string' &&
    parsed.recalledDraft.trim().length >= 2
      ? parsed.recalledDraft.trim().slice(0, 80)
      : undefined;
  const delayStyle: 'instant' | 'normal' | 'busy_pause' = isStrangerApproach
    ? 'instant'
    : parsed.replyDelayStyle === 'instant' || parsed.replyDelayStyle === 'busy_pause'
      ? parsed.replyDelayStyle
      : 'normal';
  const cleanBusyReason =
    !isStrangerApproach &&
    delayStyle === 'busy_pause' &&
    typeof parsed.busyReason === 'string' &&
    parsed.busyReason.trim()
      ? parsed.busyReason.trim().slice(0, 40)
      : undefined;

  let normalizedTraitFeedback: TraitTriggerFeedback | undefined;
  if (activeTraits.length > 0) {
    const rawTf = parsed.traitFeedback;
    const matchedTrait =
      activeTraits.find((t) => t.id === rawTf?.traitId) ??
      getPersonalityTrait(rawTf?.traitId) ??
      activeTraits[0];
    const score = clampScore(
      rawTf?.alignmentScore,
      clampedDelta >= 3 ? 82 : clampedDelta <= -2 ? 32 : 62
    );
    const polarity: TraitFeedbackPolarity =
      rawTf?.polarity === 'resonated' || rawTf?.polarity === 'clashed' || rawTf?.polarity === 'neutral'
        ? rawTf.polarity
        : score >= 75
          ? 'resonated'
          : score <= 42
            ? 'clashed'
            : 'neutral';
    const rawBonus = Number(rawTf?.bonusAffinityDelta);
    const bonusAffinityDelta = Number.isFinite(rawBonus)
      ? Math.max(-3, Math.min(3, Math.round(rawBonus)))
      : polarity === 'resonated'
        ? 2
        : polarity === 'clashed'
          ? -2
          : 0;
    const triggerTitle =
      typeof rawTf?.triggerTitle === 'string' && rawTf.triggerTitle.trim()
        ? rawTf.triggerTitle.trim().slice(0, 24)
        : polarity === 'resonated'
          ? `${matchedTrait.label}属性契合`
          : polarity === 'clashed'
            ? `${matchedTrait.label}防线触发`
            : `${matchedTrait.label}平稳观察`;
    const feedbackEffect =
      typeof rawTf?.feedbackEffect === 'string' && rawTf.feedbackEffect.trim()
        ? rawTf.feedbackEffect.trim().slice(0, 120)
        : polarity === 'resonated'
          ? matchedTrait.resonantReactionHint
          : polarity === 'clashed'
            ? matchedTrait.clashReactionHint
            : `当前语气处于${matchedTrait.label}的安全观察区间，可以顺势贴近「${matchedTrait.resonantTones}」。`;
    const userToneRead =
      typeof rawTf?.userToneRead === 'string' && rawTf.userToneRead.trim()
        ? rawTf.userToneRead.trim().slice(0, 30)
        : '自然日常交流';

    normalizedTraitFeedback = {
      traitId: matchedTrait.id,
      traitLabel: matchedTrait.label,
      polarity,
      alignmentScore: score,
      triggerTitle,
      feedbackEffect,
      userToneRead,
      bonusAffinityDelta,
    };
  }

  const activeRefusalScenario = isStrangerApproach
    ? getOfflineRefusalScenario(params.offlineRefusalScenario)
    : null;

  let finalAffinityDelta = clampedDelta;
  let finalNewAffinity = newAffinity;
  let normalizedOfflineBodyLanguage: OfflineBodyLanguageFeedback | undefined;
  if (isStrangerApproach) {
    const rawObl = parsed.offlineBodyLanguage;
    let distanceSignal: OfflineDistanceSignal =
      rawObl?.distanceSignal === 'open' ||
      rawObl?.distanceSignal === 'cautious' ||
      rawObl?.distanceSignal === 'retreating'
        ? rawObl.distanceSignal
        : clampedDelta >= 3 || newAffinity >= 42
          ? 'open'
          : clampedDelta <= -2 || newAffinity <= 22
            ? 'retreating'
            : 'cautious';
    const defaultComfort =
      distanceSignal === 'open'
        ? Math.max(68, Math.min(92, newAffinity + 32))
        : distanceSignal === 'retreating'
          ? Math.max(18, Math.min(44, newAffinity + 8))
          : Math.max(46, Math.min(68, newAffinity + 22));
    let socialComfort = clampScore(rawObl?.socialComfort, defaultComfort);

    if (activeRefusalScenario) {
      const physics = applyRefusalFrustrationPhysics({
        rawDelta: clampedDelta,
        currentAffinity: params.currentAffinity,
        distanceSignal,
        socialComfort,
        reciprocitySignal,
        frustrationProfile: params.frustrationProfile,
      });
      finalAffinityDelta = physics.affinityDelta;
      finalNewAffinity = physics.newAffinity;
      distanceSignal = physics.distanceSignal;
      socialComfort = physics.socialComfort;
    }

    const postureCue =
      typeof rawObl?.postureCue === 'string' && rawObl.postureCue.trim()
        ? rawObl.postureCue.trim().slice(0, 110)
        : distanceSignal === 'open'
          ? '对方肩膀微微放松并略微朝向你，眼神自然停留在你说话的内容上，没有低头回避。'
          : distanceSignal === 'retreating'
            ? '对方脚步略微往外侧错开半步，视线重新落回手机或周边架上，明显在收紧社交边界。'
            : '对方保持一臂左右的礼貌安全距离，嘴角带着客气笑意，仍在观望你下一句的分寸感。';
    const suggestedBodyCue =
      typeof rawObl?.suggestedBodyCue === 'string' && rawObl.suggestedBodyCue.trim()
        ? rawObl.suggestedBodyCue.trim().slice(0, 110)
        : distanceSignal === 'open'
          ? '保持侧身 45° 和半臂以上舒适距离，微笑自然接话即可，不要突然贴近或掏手机催扫。'
          : distanceSignal === 'retreating'
            ? '立刻往后让出半步、收起急于推进的姿态，先轻声给足退出台阶，绝不拦路或追问。'
            : '身体微侧留出通道、眼神柔和别紧盯，顺着眼前展品或共同场景轻聊一两句再看反应。';

    const parsedRecovery: AwkwardRecoveryOption[] = Array.isArray(rawObl?.awkwardRecoveryOptions)
      ? rawObl.awkwardRecoveryOptions
          .filter((item): item is Partial<AwkwardRecoveryOption> => Boolean(item && typeof item.line === 'string' && item.line.trim()))
          .slice(0, 2)
          .map((item, idx) => ({
            branchLabel: item.branchLabel?.trim().slice(0, 16) || (idx === 0 ? '轻声降压' : '体面收尾'),
            situation: item.situation?.trim().slice(0, 32) || '现场氛围略僵或对方犹豫',
            postureTip:
              item.postureTip?.trim().slice(0, 90) ||
              '略微退后半步、眼神柔和放轻松，用身体语言表明绝不打扰。',
            line: item.line!.trim().slice(0, 110),
            whyItWorks:
              item.whyItWorks?.trim().slice(0, 90) ||
              '主动释放退出台阶，先消除压迫感再观察对方是否愿意继续聊。',
          }))
      : [];

    const needsFallbackRecovery =
      parsedRecovery.length === 0 &&
      (distanceSignal !== 'open' || finalAffinityDelta <= 0 || socialComfort < 60);

    const awkwardRecoveryOptions: AwkwardRecoveryOption[] = needsFallbackRecovery
      ? activeRefusalScenario
        ? activeRefusalScenario.recoveryOptions
        : [
            {
              branchLabel: '轻松自嘲降压',
              situation: '对方略带戒备或接话偏短',
              postureTip: '身体略侧开留出通行空间，眼神短暂移回展台或桌面，语气放轻。',
              line: '哈哈不好意思突然搭话可能有点突兀，我纯属看到同好没忍住多嘴一句，你慢慢看就好。',
              whyItWorks: '主动先给台阶降低压迫感，常常能让对方卸下防备、反而更自然接话。',
            },
            {
              branchLabel: '体面撤退留余地',
              situation: '对方暂无深聊意愿或准备离开',
              postureTip: '微笑轻轻点头，顺势后退半步并自然转身，绝不追问或僵持。',
              line: '那我不打扰你继续逛啦，祝你今天玩得开心、都能蹲到喜欢的周边！',
              whyItWorks: '见好就收展现高分寸感，既尊重对方边界也保住自己的松弛体面。',
            },
          ]
      : parsedRecovery;

    normalizedOfflineBodyLanguage = {
      postureCue,
      distanceSignal,
      socialComfort,
      suggestedBodyCue,
      ...(awkwardRecoveryOptions.length > 0 ? { awkwardRecoveryOptions } : {}),
    };
  }

  return {
    personaReply: primaryReply,
    personaReplyBubbles: finalBubbles,
    recalledDraft: cleanRecalledDraft,
    sendAsVoice: isStrangerApproach ? false : Boolean(parsed.sendAsVoice),
    personaStickerId: cleanStickerId,
    replyDelayStyle: delayStyle,
    busyReason: cleanBusyReason,
    innerThought: parsed.innerThought,
    moodLabel: parsed.moodLabel,
    affinityDelta: finalAffinityDelta,
    newAffinity: finalNewAffinity,
    traitFeedback: normalizedTraitFeedback,
    offlineBodyLanguage: normalizedOfflineBodyLanguage,
    coachAnalysis: {
      ...parsed.coachAnalysis,
      dimensionScores: normalizedDimensions,
      reciprocitySignal,
      citedSkillDocs: loadedDocTitles,
      citedIntelTopics: intel.titles,
    },
    usedModel,
    fallbackTriggered,
  };
}

export async function generateReplyAssist(params: {
  userProfile: UserProfile;
  persona: Persona;
  stageId: TrainingStageId;
  stageName: string;
  stageObjective?: string;
  history: ChatMessage[];
  draftHint?: string;
  intelItems: WebIntelItem[];
  apiEngine?: ApiEngineId;
  toneStyle?: ToneStyleId;
  difficultyBoost?: boolean;
  customHobbyKnowledge?: HobbyKnowledgeEntry[];
  offlineApproachPhase?: OfflineApproachPhaseId;
  offlineRefusalScenario?: OfflineRefusalScenarioId;
  frustrationProfile?: FrustrationResistanceProfile | null;
  conversationSummary?: ConversationRollingSummary | null;
}): Promise<{
  primaryStrategy: string;
  options: ReplyOption[];
  citedSkillDocs: string[];
  usedModel: string;
  fallbackTriggered: boolean;
}> {
  const { contextText, loadedDocTitles } = loadStageSkillContext(params.stageId, [
    'references/practical/实战话术编排器：从一句回复到后续分支.md',
  ]);
  const intel = formatIntelContext(params.intelItems);
  const g = getGenderContext(params.userProfile);
  const toneOption = getToneStyleOption(params.toneStyle);
  const hasCustomTone = toneOption.id !== 'default' && Boolean(toneOption.promptDirective);
  const isDifficultyBoosted = Boolean(params.difficultyBoost);

  const historyText = params.history
    .slice(-10)
    .map((m) =>
      m.role === 'system'
        ? `[背景] ${m.text}`
        : m.role === 'user'
        ? `${params.userProfile.nickname}：${m.text}`
        : `${params.persona.name}：${m.text}`
    )
    .join('\n');

  const verifiedHobbyContext = await buildVerifiedHobbyContext({
    personaGames: params.persona.favoriteGames,
    personaInterests: params.persona.otherInterests,
    userGames: params.userProfile.favoriteGames,
    userInterests: params.userProfile.otherHobbies,
    userMessage: params.draftHint || historyText.slice(-300),
    historySnippet: historyText.slice(-500),
    customKnowledgeEntries: params.customHobbyKnowledge,
    enableLiveLookup: true,
    liveResearchFn: createLiveHobbyResearcher(params.apiEngine),
  });

  const isStrangerApproach = params.stageId === 'stranger_approach';

  const { rawText, usedModel, fallbackTriggered } = await generateWithEngine(
    params.apiEngine || 'auto',
    {
      contents: `当前阶段（${g.editionLabel}）：${params.stageName}${
        params.stageObjective ? `\n【本轮核心战略目标】${params.stageObjective}` : ''
      }
${
  isStrangerApproach
    ? `【特别阶段 00 · 线下陌生搭讪模式（当前子流程：${
        params.offlineApproachPhase === 'exit'
          ? '03. 礼貌撤离——重点示范如何见好就收、低压力自然留联后利落道别，或体面撤退不纠缠'
          : params.offlineApproachPhase === 'observe'
            ? '01. 环境观察——重点示范基于现场周边/展台/排队细节的自然第一句破冰'
            : '02. 话题启动——重点示范顺着现场共同细节自然接话并保持舒适距离'
      }）】你们此刻素不相识、正身处漫展/游戏展/快闪店/聚会现场面对面交流，还没有微信！请生成适合现场自然开口的简短口语话术。${(() => {
        const refScenario = getOfflineRefusalScenario(params.offlineRefusalScenario);
        const fp = params.frustrationProfile;
        return refScenario
          ? `\n【当前正在进行拒绝应变模拟：${refScenario.label}（${refScenario.intensity}${fp ? ` · 动态抗挫折系数 x${fp.coefficient.toFixed(2)} ${fp.tierLabel}` : ''}）】训练目标：${refScenario.drillGoal}；避坑：${refScenario.avoidPitfalls.join('、')}。${fp && fp.weakSpotPatterns.length > 0 ? `需规避历史习惯：${fp.weakSpotPatterns.join('、')}。` : ''}请给出 3 条高情商、不纠缠、能瞬间稳住局面或体面撤离的随机应变话术（稳健=零压退场/降压；会撩=松弛幽默化解尴尬但仍尊重边界；推进=透明解除误会后把选择权交还对方）。`
          : '';
      })()}\n`
    : ''
}【用户画像】
${formatUserProfilePrompt(params.userProfile)}

【对方画像（${g.targetRole}）】
${params.persona.name}（${params.persona.mbti}，喜欢：${params.persona.favoriteGames.join('、')}，${params.persona.communicationStyle}）
${hasCustomTone ? `【当前演练对方语调风格】${toneOption.label}（${toneOption.shortDesc}）—— 请让生成的话术更贴合与该语调风格对象互动的节奏。` : ''}
${isDifficultyBoosted ? '【当前已开启「难度增强」高防御挑战】对方防备心更重且更易设限，请务必给出低需求感、不卑不亢、尊重边界、不易触发防御的高质感回复。' : ''}

${formatConversationSummaryBlock(params.conversationSummary)}【当前聊天记录】
${historyText}

${params.draftHint ? `【用户自己想说但拿不准的草稿】\n${params.draftHint}` : ''}

${verifiedHobbyContext}

【联网情报参考】
${intel.text}

【goutoujunshi 实战话术编排器】
${contextText}

请按照 goutoujunshi《实战话术编排器》要求：先定一个本轮主策略（${isStrangerApproach ? '现场借景搭话/降压破防/同好共鸣/自然转微信/体面收尾' : '承接/降压/调侃/轻推/约见/澄清/收线'}），再给出 3 条不同风格、符合${isStrangerApproach ? '线下自然面对面口语' : '微信自然口吻'}、不含油腻套路、每条只承载一个主动作的回复成品（稳健、会撩、推进）。涉及游戏或兴趣内容时必须真实有效，严禁瞎编不存在的机制或梗。`,
      config: {
        systemInstruction: `你是狗头军师实时话术编排助手。生成的句子必须短小自然、符合${g.userCasual}平时的说话习惯，不写小作文，不油腻，不讨好，不操控；提及任何游戏或兴趣内容必须真实准确、不无中生有。`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            primaryStrategy: {
              type: Type.STRING,
              description: '本轮建议主策略及一句原因说明。',
            },
            options: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  style: { type: Type.STRING, description: '稳健、会撩 或 推进' },
                  text: { type: Type.STRING },
                  whyItWorks: { type: Type.STRING },
                  riskAndBranch: { type: Type.STRING },
                },
                required: ['style', 'text', 'whyItWorks', 'riskAndBranch'],
              },
            },
          },
          required: ['primaryStrategy', 'options'],
        },
      },
    }
  );

  const parsed = JSON.parse(extractJsonBlock(rawText)) as {
    primaryStrategy: string;
    options: ReplyOption[];
  };

  return {
    primaryStrategy: parsed.primaryStrategy,
    options: parsed.options.slice(0, 3),
    citedSkillDocs: loadedDocTitles,
    usedModel,
    fallbackTriggered,
  };
}

export async function generateSmartIcebreakers(params: {
  userProfile: UserProfile;
  persona: Persona;
  stageId: TrainingStageId;
  stageName: string;
  openingContext?: string;
  openingMessage?: string;
  activeScript?: {
    title: string;
    location: string;
    atmosphere: string;
    coachingTip: string;
  } | null;
  intelItems: WebIntelItem[];
  apiEngine?: ApiEngineId;
  toneStyle?: ToneStyleId;
  previousOpeners?: string[];
  difficultyBoost?: boolean;
  customHobbyKnowledge?: HobbyKnowledgeEntry[];
}): Promise<{
  suggestions: SmartIcebreakerSuggestion[];
  matchedGames: string[];
  usedIntelTopics: string[];
  usedModel: string;
  fallbackTriggered: boolean;
}> {
  const isStrangerApproach = params.stageId === 'stranger_approach';
  const { contextText } = loadStageSkillContext(params.stageId, [
    'references/practical/实战话术编排器：从一句回复到后续分支.md',
  ]);

  const enabledIntel = params.intelItems.filter((item) => item.enabledInTraining);
  const effectiveIntelList = (enabledIntel.length > 0 ? enabledIntel : params.intelItems).slice(
    0,
    6
  );
  const intel =
    effectiveIntelList.length > 0
      ? {
          titles: effectiveIntelList.map((i) => i.topic),
          text: effectiveIntelList
            .map(
              (item, idx) =>
                `[情报库 ${idx + 1}: ${item.topic} (${item.category})]\n摘要：${item.summary}\n要点：${item.keyTakeaways.join('；')}\n破冰切入参考：${item.conversationHooks.join('；')}\n避坑提醒：${item.avoidMistakes.join('；')}`
            )
            .join('\n\n'),
        }
      : {
          titles: [] as string[],
          text: '情报库暂无已收录条目，请严格结合对方和学员的真实游戏爱好与当前场景生成自然开场。',
        };

  const g = getGenderContext(params.userProfile);
  const toneOption = getToneStyleOption(params.toneStyle);
  const hasCustomTone = toneOption.id !== 'default' && Boolean(toneOption.promptDirective);
  const isDifficultyBoosted = Boolean(params.difficultyBoost);

  const personaGames = params.persona.favoriteGames ?? [];
  const userGames = params.userProfile.favoriteGames ?? [];
  const sharedGames = personaGames.filter((pg) =>
    userGames.some((ug) => ug.trim().toLowerCase() === pg.trim().toLowerCase())
  );
  const matchedGames =
    sharedGames.length > 0
      ? sharedGames.slice(0, 3)
      : personaGames.slice(0, 3);

  const verifiedHobbyContext = await buildVerifiedHobbyContext({
    personaGames,
    personaInterests: params.persona.otherInterests,
    userGames,
    userInterests: params.userProfile.otherHobbies,
    userMessage: [params.openingContext, params.openingMessage, personaGames.join(' ')]
      .filter(Boolean)
      .join(' '),
    historySnippet: params.openingMessage || '',
    customKnowledgeEntries: params.customHobbyKnowledge,
    enableLiveLookup: true,
    liveResearchFn: createLiveHobbyResearcher(params.apiEngine),
  });

  const previousOpenersHint =
    params.previousOpeners && params.previousOpeners.length > 0
      ? `\n【已展示过的话术（本次请务必换全新切入角度，不要重复）】\n${params.previousOpeners
          .slice(0, 6)
          .map((line, i) => `${i + 1}. ${line}`)
          .join('\n')}`
      : '';

  const { rawText, usedModel, fallbackTriggered } = await generateWithEngine(
    params.apiEngine || 'auto',
    {
      contents: `当前演练冷启动阶段（${g.editionLabel}）：${params.stageName}

【学员档案】
${formatUserProfilePrompt(params.userProfile)}

【选定模拟对象（${g.targetRole}）】
姓名：${params.persona.name}（${params.persona.age}岁，${params.persona.city}，${params.persona.occupation}，MBTI：${params.persona.mbti}，难度：${params.persona.difficulty}${isDifficultyBoosted ? ' · 已开启难度增强高防御挑战' : ''}）
常玩游戏：${personaGames.join('、') || '暂无'}
其他兴趣：${(params.persona.otherInterests ?? []).join('、') || '暂无'}
性格特征：${params.persona.personalitySummary}
沟通风格：${params.persona.communicationStyle}
加分点：${(params.persona.turnOns ?? []).join('；')}
高频雷区：${(params.persona.turnOffs ?? []).join('；')}
${sharedGames.length > 0 ? `双方共同游戏：${sharedGames.join('、')}` : '双方共同游戏：暂无完全重合，请以对方常玩游戏或跨游戏同好体验切入'}
${hasCustomTone ? `【当前演练对方语调风格】${toneOption.label}（${toneOption.shortDesc}）` : ''}
${isDifficultyBoosted ? '【难度增强提示】对方当前处于高防御、高挑剔状态，请避免套路赞美与强行拉近距离，三条破冰语须克制松弛、言之有物、留有舒适退出空间。' : ''}

【当前冷启动场景】
${params.activeScript ? `剧本：${params.activeScript.title}（${params.activeScript.location}，氛围：${params.activeScript.atmosphere}；提示：${params.activeScript.coachingTip}）\n` : ''}${params.openingContext ? `场景背景：${params.openingContext}\n` : ''}${params.openingMessage ? `${params.persona.name}刚发来的开场消息：「${params.openingMessage}」` : '尚未发出第一条消息，需要学员主动破冰打招呼。'}

${verifiedHobbyContext}

【现有情报库参考（优先将其中契合的破冰切入点、游戏热点或避坑原则自然融入话术，不生硬照抄）】
${intel.text}

【goutoujunshi 破冰方法论参考】
${contextText}
${previousOpenersHint}

请为学员生成恰好 3 条${isStrangerApproach ? '适用于漫展/线下活动/聚会面对陌生人的自然开口搭讪话术（每条必须附带具体肢体与站位微提示 bodyLanguageTip）' : '基于游戏爱好的个性化破冰打招呼话术'}，满足以下严格要求：
1. 三条话术必须各有清晰且不同的切入角度（${isStrangerApproach ? '例如：「借物切入」、「共享处境」、「礼貌求助」' : '例如：「同好共鸣」、「轻松趣梗」、「低压力互动」'}），每条 16–44 字左右，${isStrangerApproach ? '像真人在漫展、聚会或线下活动现场面对面随口搭话的自然口语，绝不直接第一句就生硬要微信' : '像真人在微信/同好群私聊里的随手打招呼'}。
2. 每条话术都必须紧扣 ${params.persona.name} 的具体游戏爱好（优先共同游戏或对方常玩游戏），并自然呼应当前开场场景/动作，避开对方的全部雷区（${(params.persona.turnOffs ?? []).join('、')}）。
3. 如果上方【现有情报库参考】中有可用情报条目，请至少在 1–2 条话术中自然融入情报库里的游戏热点、话题钩子或高情商沟通思路，并在 citedIntelTopic 中填写真实引用的情报标题（未直接引用则留空字符串）。
4. 严禁油腻土味情话、严禁查户口连环追问、严禁编造不存在的游戏机制或版本内容。${isStrangerApproach ? '\n5. 每条必须填写 bodyLanguageTip（14–32字），明确给出说这句话时的身体站位角度、一臂距离、视线落点或手势配合，帮助用户在线下自然不紧张。' : ''}`,
      config: {
        systemInstruction: isStrangerApproach
          ? `你是狗头军师的线下陌生搭讪顾问。专门根据漫展、游戏展、聚会或线下活动场景与对方同好特征，为${g.userCasual}生成三条自然、有分寸感、低压力、不油腻的面对面开口搭话示范及配套肢体提示。严禁第一句生硬索要微信，所有游戏与周边内容必须真实准确。`
          : `你是狗头军师的冷启动破冰顾问。专门根据选定对象的游戏画像和现有情报库，为${g.userCasual}生成三条自然、轻松、有游戏同好默契、可一键发送的破冰打招呼话术。拒绝套路和爹味说教，所有游戏内容必须真实准确。`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  angleLabel: {
                    type: Type.STRING,
                    description: '4-6字切入角度标签，如：同好共鸣、轻松趣梗、热点互动',
                  },
                  gameHook: {
                    type: Type.STRING,
                    description: '本条话术关联的具体游戏或同好锚点，12字以内，如：《双影奇境》双人配合',
                  },
                  text: {
                    type: Type.STRING,
                    description: '可直接发送或现场说出的个性化破冰开场白，自然口语化',
                  },
                  whyItFits: {
                    type: Type.STRING,
                    description: '一句简短说明（28字以内），解释为何契合该对象的性格或情报要点',
                  },
                  citedIntelTopic: {
                    type: Type.STRING,
                    description: '若融合了情报库某条情报，填写该情报完整标题；否则填空字符串',
                  },
                  bodyLanguageTip: {
                    type: Type.STRING,
                    description: '仅在阶段00线下陌生搭讪填写：14-32字具体站位角度、距离、眼神或手势微提示；非阶段00留空字符串',
                  },
                },
                required: ['angleLabel', 'gameHook', 'text', 'whyItFits', 'citedIntelTopic'],
              },
            },
          },
          required: ['suggestions'],
        },
      },
    }
  );

  const parsed = JSON.parse(extractJsonBlock(rawText)) as {
    suggestions?: SmartIcebreakerSuggestion[];
  };

  const defaultBodyTips = [
    '斜侧 45° 保持一臂安全距离，视线先落向周边/展品再自然抬头微笑开口。',
    '放松肩膀不挡通道，语速放慢、音量轻一格，说完顺势留出半秒停顿空间。',
    '保持自然开放姿态，手自然放身侧或持场刊，不掏手机催扫，给足轻松感。',
  ];

  const validTitleSet = new Set(intel.titles);
  const cleanedSuggestions = (Array.isArray(parsed.suggestions) ? parsed.suggestions : [])
    .filter((item) => item && typeof item.text === 'string' && item.text.trim().length > 0)
    .slice(0, 3)
    .map((item, idx) => {
      const rawCited = typeof item.citedIntelTopic === 'string' ? item.citedIntelTopic.trim() : '';
      const matchedCited =
        rawCited && validTitleSet.has(rawCited)
          ? rawCited
          : intel.titles.find((t) => rawCited && (t.includes(rawCited) || rawCited.includes(t))) ||
            undefined;
      const rawBodyTip =
        typeof item.bodyLanguageTip === 'string' ? item.bodyLanguageTip.trim().slice(0, 68) : '';
      return {
        angleLabel:
          item.angleLabel?.trim() ||
          (isStrangerApproach ? ['借物切入', '共享处境', '礼貌求助'][idx] : ['同好共鸣', '轻松趣梗', '低压力互动'][idx]) ||
          '个性破冰',
        gameHook: item.gameHook?.trim() || (matchedGames[0] ? `《${matchedGames[0]}》` : '游戏同好'),
        text: item.text.trim(),
        whyItFits: item.whyItFits?.trim() || `贴合 ${params.persona.name} 的游戏偏好与交流节奏`,
        citedIntelTopic: matchedCited,
        ...(isStrangerApproach
          ? { bodyLanguageTip: rawBodyTip || defaultBodyTips[idx] || defaultBodyTips[0] }
          : {}),
      };
    });

  if (cleanedSuggestions.length === 0) {
    throw new Error('模型未能返回有效的破冰推荐话术，请点击重试。');
  }

  return {
    suggestions: cleanedSuggestions,
    matchedGames,
    usedIntelTopics: intel.titles,
    usedModel,
    fallbackTriggered,
  };
}

export async function observeOfflineEnvironment(params: {
  userProfile: UserProfile;
  persona: Persona;
  stageName: string;
  openingContext?: string;
  history: ChatMessage[];
  offlineApproachPhase?: OfflineApproachPhaseId;
  activeScript?: {
    title: string;
    location: string;
    atmosphere: string;
    summary?: string;
    coachingTip?: string;
  } | null;
  previousHooks?: string[];
  difficultyBoost?: boolean;
  apiEngine?: ApiEngineId;
  customHobbyKnowledge?: HobbyKnowledgeEntry[];
  conversationSummary?: ConversationRollingSummary | null;
}): Promise<{
  sceneSnapshot: string;
  hooks: OfflineEnvironmentHook[];
  usedModel: string;
  fallbackTriggered: boolean;
}> {
  const g = getGenderContext(params.userProfile);
  const activeTraits = resolvePersonaTraits(params.persona);
  const maleProfile = !g.isFemaleUser
    ? getMaleOfflineApproachProfile(params.persona, {
        difficultyBoost: Boolean(params.difficultyBoost),
        venueLabel: params.activeScript?.location,
        primaryGame: params.persona.favoriteGames?.[0],
      })
    : null;

  const recentDialogue = params.history
    .slice(-8)
    .map((m) =>
      m.role === 'system'
        ? `[场景] ${m.text}`
        : `${m.role === 'user' ? params.userProfile.nickname : params.persona.name}：${m.text}`
    )
    .join('\n');

  const verifiedHobbyContext = await buildVerifiedHobbyContext({
    personaGames: params.persona.favoriteGames,
    personaInterests: params.persona.otherInterests,
    userGames: params.userProfile.favoriteGames,
    userInterests: params.userProfile.otherHobbies,
    userMessage: [params.openingContext, params.activeScript?.title, params.activeScript?.location]
      .filter(Boolean)
      .join(' '),
    historySnippet: recentDialogue.slice(-400),
    customKnowledgeEntries: params.customHobbyKnowledge,
    enableLiveLookup: false,
  });

  const venueRaw = `${params.activeScript?.title || ''} ${params.activeScript?.location || ''} ${params.openingContext || ''}`;
  const elementGuidance = /聚会|桌游/.test(venueRaw)
    ? '分别聚焦 3 个不同环境要素：例如「同桌人群氛围」、「桌面道具/规则卡」、「饮品与个人小挂件」'
    : /快闪|书店|画展/.test(venueRaw)
      ? '分别聚焦 3 个不同环境要素：例如「店内人群氛围」、「联名陈列/装潢特征」、「货架摊位与限定周边」'
      : /长队|试玩|游戏展/.test(venueRaw)
        ? '分别聚焦 3 个不同环境要素：例如「排队人群动态」、「展台 Cosplay / 大屏实机特征」、「周边摊位与打卡点」'
        : '分别聚焦 3 个不同环境要素：「现场人群」、「Cosplay 特征」、「漫展摊位」';

  const avoidPrevious =
    params.previousHooks && params.previousHooks.length > 0
      ? `\n【已经观察过的旧引子（请换全新细节与全新切入角度，不要重复）】\n${params.previousHooks
          .slice(0, 6)
          .map((line, i) => `${i + 1}. ${line}`)
          .join('\n')}`
      : '';

  const { rawText, usedModel, fallbackTriggered } = await generateWithEngine(
    params.apiEngine || 'auto',
    {
      contents: `当前演练：${params.stageName}（${g.editionLabel}）
【当前线下场景】
${params.activeScript ? `剧本：${params.activeScript.title}（地点：${params.activeScript.location}；氛围：${params.activeScript.atmosphere}）\n` : ''}${params.openingContext ? `现场背景：${params.openingContext}\n` : ''}当前子阶段：${params.offlineApproachPhase === 'exit' ? '礼貌撤离' : params.offlineApproachPhase === 'initiate' ? '话题启动/交流中' : '环境观察'}

【模拟对象特征】
网名：${params.persona.name}（${g.targetRole}，${params.persona.mbti}，常玩：${(params.persona.favoriteGames || []).join('、')}，兴趣：${(params.persona.otherInterests || []).join('、')}）
性格标签：${activeTraits.map((t) => t.label).join('、')}
${
  maleProfile
    ? `男生视角初始抗拒度：${maleProfile.initialResistance}%（${maleProfile.resistanceLevelLabel}）｜推荐诱导：${maleProfile.openingInductionTitle}｜避坑：${maleProfile.avoidPitfall}`
    : ''
}

${formatConversationSummaryBlock(params.conversationSummary)}【最近现场记录】
${recentDialogue || '刚刚抵达现场，准备先观察周围环境寻找外部破冰引子。'}

${verifiedHobbyContext}${avoidPrevious}

请以“现实线下社交教练”的视角，帮学员环顾当前漫展/线下活动环境，动态生成 **恰好 3 个** 可以拿来自然破冰或自然转场的**外部环境话题引子**：
1. 3 个引子必须${elementGuidance}，严格做到彼此维度不重复！
2. 每个引子都要把注意力先放在“外部环境细节”（而不是直盯着对方的脸或查户口），让陌生人感到零压迫、好接话。
3. 结合 ${params.persona.name} 的性格标签（${activeTraits.map((t) => t.label).join('、')}）与游戏/同好背景定制自然口语话术（16–42 字），严禁第一句生硬要微信，严禁油腻吹捧外貌或编造虚假游戏设定。
4. 为每条提供具体的视线/站位配合提示 \`bodyLanguageCue\`（14–30 字）与简短原理 \`whyItWorks\`（24 字以内）。`,
      config: {
        systemInstruction:
          '你是线下社交环境观察教练。你擅长引导学员在漫展、游戏展、快闪店或线下聚会中捕捉“人群、Cosplay 特征、漫展摊位、展台布景”等外部环境细节，转化为低压力、有画面感、极易接话的面对面破冰引子。严格输出合法 JSON。',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            sceneSnapshot: {
              type: Type.STRING,
              description: '1句此刻环顾周围环境的氛围总览（24-48字，富有现场画面感）。',
            },
            hooks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  elementType: {
                    type: Type.STRING,
                    description: '环境维度短标签（3-7字），如：现场人群、Cosplay 特征、漫展摊位',
                  },
                  observationDetail: {
                    type: Type.STRING,
                    description: '你刚观察到的具体现场环境细节（18-42字），客观有画面感',
                  },
                  topicPrompt: {
                    type: Type.STRING,
                    description: '借此外部细节自然说出的破冰/转场口语引子（16-42字），零压迫不油腻',
                  },
                  bodyLanguageCue: {
                    type: Type.STRING,
                    description: '说出这句时的视线落点、站位角度或手势配合（14-30字）',
                  },
                  whyItWorks: {
                    type: Type.STRING,
                    description: '24字以内说明为何这个外部环境话题能让当前性格对象放松接话',
                  },
                },
                required: [
                  'elementType',
                  'observationDetail',
                  'topicPrompt',
                  'bodyLanguageCue',
                  'whyItWorks',
                ],
              },
            },
          },
          required: ['sceneSnapshot', 'hooks'],
        },
      },
    }
  );

  const parsed = JSON.parse(extractJsonBlock(rawText)) as {
    sceneSnapshot?: string;
    hooks?: OfflineEnvironmentHook[];
  };

  const defaultLabels = ['现场人群', 'Cosplay 特征', '漫展摊位'];
  const cleanedHooks = (Array.isArray(parsed.hooks) ? parsed.hooks : [])
    .filter(
      (item) =>
        item &&
        typeof item.topicPrompt === 'string' &&
        item.topicPrompt.trim().length > 0 &&
        typeof item.observationDetail === 'string' &&
        item.observationDetail.trim().length > 0
    )
    .slice(0, 3)
    .map((item, idx) => ({
      elementType: item.elementType?.trim().slice(0, 14) || defaultLabels[idx] || '环境细节',
      observationDetail: item.observationDetail.trim().slice(0, 90),
      topicPrompt: item.topicPrompt.trim().slice(0, 120),
      bodyLanguageCue:
        item.bodyLanguageCue?.trim().slice(0, 72) ||
        '视线先自然投向现场环境细节，再侧头保持一臂距离微笑开口。',
      whyItWorks:
        item.whyItWorks?.trim().slice(0, 60) || '把焦点放在共享外部环境，零审视感更好接话。',
    }));

  if (cleanedHooks.length === 0) {
    throw new Error('未能生成有效的现场环境观察话题，请点击「再观察一圈」重试。');
  }

  return {
    sceneSnapshot:
      parsed.sceneSnapshot?.trim().slice(0, 100) ||
      '现场人流与展区节奏正热闹，周边摊位、人群动线与 Cosplay 亮点都是极佳的外部破冰锚点。',
    hooks: cleanedHooks,
    usedModel,
    fallbackTriggered,
  };
}

export async function summarizeConversationHistory(params: {
  userProfile: UserProfile;
  persona: Persona;
  stageName: string;
  previousSummary?: ConversationRollingSummary | null;
  messagesToSummarize: ChatMessage[];
  lastSummarizedMessageId: string;
  summarizedMessageCount: number;
  summarizedTurnCount: number;
  apiEngine?: ApiEngineId;
}): Promise<{
  summary: ConversationRollingSummary;
  usedModel: string;
  fallbackTriggered: boolean;
}> {
  const g = getGenderContext(params.userProfile);
  const previousBlock = params.previousSummary
    ? `【此前已生成的早期记忆摘要（请在此基础上增量合并，不要丢失重要事实与约定）】
- 脉络总览：${params.previousSummary.summaryText}
- 关键事实：${params.previousSummary.keyFacts.join('；') || '无'}
- 情绪走势：${params.previousSummary.emotionalArc || '平稳'}
- 未完话题：${params.previousSummary.openThreads.join('；') || '无'}
- 边界/雷区：${params.previousSummary.avoidNotes.join('；') || '无'}
`
    : '【此前尚无早期记忆摘要，这是本次演练的首次滑动窗口压缩】\n';

  const chunkTranscript = params.messagesToSummarize
    .slice(0, 40)
    .map((m) => {
      if (m.role === 'system') return `[场景] ${m.text.slice(0, 140)}`;
      if (m.role === 'user') return `${params.userProfile.nickname || '学员'}：${m.text.slice(0, 220)}`;
      return `${params.persona.name}：${m.text.slice(0, 220)}`;
    })
    .join('\n');

  const prompt = `请作为轻量级对话记忆压缩引擎，将以下早期演练片段${params.previousSummary ? '与既有早期摘要增量合并' : '提炼'}为极紧凑、高保真的「关键信息摘要」，用于保障长对话（20轮以上）的记忆一致性并显著节省后续上下文 Token。

演练阶段：${params.stageName}（${g.editionLabel}）
模拟对象：${params.persona.name}（${params.persona.mbti}，常玩：${(params.persona.favoriteGames || []).slice(0, 3).join('、')}）

${previousBlock}
【新增需要压缩归档的早期对话片段】
${chunkTranscript}

提炼铁律：
1. 只保留“如果忘了就会穿帮或重复提问”的关键信息：双方提到的具体游戏/兴趣/职业/生活细节、彼此开过的梗、已经做出的约定或邀约意向、情绪升温/降温转折、已暴露的雷区边界。
2. 严禁流水账、严禁编造对话里没出现过的细节，所有字段务必精炼短小。`;

  const lightweightParams: Omit<GenerateContentParameters, 'model'> = {
    contents: prompt,
    config: {
      systemInstruction:
        '你是高精度、极简 Token 的对话滑动窗口记忆压缩助手。请严格输出合法简体中文 JSON，精炼保留事实、情绪走势、未完话题与边界提醒。',
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summaryText: {
            type: Type.STRING,
            description: '2-3句极精炼的早期对话脉络总览（不超过180字）。',
          },
          keyFacts: {
            type: Type.ARRAY,
            description: '最多6条已确认的关键事实、共同兴趣细节或彼此约定（每条28字以内）。',
            items: { type: Type.STRING },
          },
          emotionalArc: {
            type: Type.STRING,
            description: '1句概括前期关系温度、默契变化与核心转折点（不超过70字）。',
          },
          openThreads: {
            type: Type.ARRAY,
            description: '最多4条尚未展开完、后续还能顺势接回来的话题钩子或约定（每条28字以内）。',
            items: { type: Type.STRING },
          },
          avoidNotes: {
            type: Type.ARRAY,
            description: '最多3条已出现过的踩雷点、敏感话题或对方设限提醒（若无则返回空数组）。',
            items: { type: Type.STRING },
          },
        },
        required: ['summaryText', 'keyFacts', 'emotionalArc', 'openThreads', 'avoidNotes'],
      },
    },
  };

  // Prefer lightweight fast model (gemini-3.1-flash-lite with MINIMAL thinking or deepseek-flash)
  const requested = params.apiEngine || 'auto';
  let rawText = '';
  let usedModel = '';
  let fallbackTriggered = false;

  const tryLightweightGemini = async (): Promise<boolean> => {
    if (!isGeminiConfigured()) return false;
    const liteChain = [FAST_GEMINI_MODEL, FALLBACK_PUBLIC_GEMINI_MODEL];
    for (let i = 0; i < liteChain.length; i++) {
      try {
        const resp = await callGeminiModelWithRetry(liteChain[i], lightweightParams, 1, 14000);
        rawText = resp.text ?? '';
        usedModel = liteChain[i];
        fallbackTriggered = i > 0;
        return true;
      } catch (err) {
        if (!runtimeApiConfig.enableAutoFailover || !isFailoverEligibleError(err)) {
          throw err;
        }
      }
    }
    return false;
  };

  if (requested === 'deepseek-flash' || requested === 'deepseek-v4-pro') {
    const res = await callDeepSeek('deepseek-flash', lightweightParams);
    rawText = res.rawText;
    usedModel = res.usedModel;
    fallbackTriggered = res.fallbackTriggered;
  } else if (requested === 'openai-compat') {
    const res = await generateWithEngine('openai-compat', lightweightParams);
    rawText = res.rawText;
    usedModel = res.usedModel;
    fallbackTriggered = res.fallbackTriggered;
  } else {
    const geminiOk = await tryLightweightGemini();
    if (!geminiOk) {
      const res = await generateWithEngine(
        isDeepSeekConfigured() ? 'deepseek-flash' : requested,
        lightweightParams
      );
      rawText = res.rawText;
      usedModel = res.usedModel;
      fallbackTriggered = true;
    }
  }

  const parsed = JSON.parse(extractJsonBlock(rawText)) as Partial<ConversationRollingSummary>;
  const cleanArr = (arr: unknown, max: number, maxLen: number): string[] =>
    Array.isArray(arr)
      ? arr
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .slice(0, max)
          .map((x) => x.trim().slice(0, maxLen))
      : [];

  const summary: ConversationRollingSummary = {
    summaryText:
      typeof parsed.summaryText === 'string' && parsed.summaryText.trim()
        ? parsed.summaryText.trim().slice(0, 260)
        : params.previousSummary?.summaryText || '双方已围绕共同爱好与日常展开多轮自然互动。',
    keyFacts: cleanArr(parsed.keyFacts, 6, 68),
    emotionalArc:
      typeof parsed.emotionalArc === 'string' && parsed.emotionalArc.trim()
        ? parsed.emotionalArc.trim().slice(0, 120)
        : params.previousSummary?.emotionalArc || '互动节奏平稳，逐步建立熟悉感。',
    openThreads: cleanArr(parsed.openThreads, 4, 68),
    avoidNotes: cleanArr(parsed.avoidNotes, 3, 68),
    summarizedMessageCount: params.summarizedMessageCount,
    summarizedTurnCount: params.summarizedTurnCount,
    lastSummarizedMessageId: params.lastSummarizedMessageId,
    updatedAt: new Date().toISOString(),
    usedModel,
  };

  return { summary, usedModel, fallbackTriggered };
}

export async function generateSessionDebrief(params: {
  userProfile: UserProfile;
  persona: Persona;
  stageName: string;
  scenarioTitle?: string;
  finalAffinity: number;
  history: ChatMessage[];
  conversationSummary?: ConversationRollingSummary | null;
  totalTurnsCount?: number;
  notes?: { category: string; content: string; turnIndex: number }[];
  apiEngine?: ApiEngineId;
  difficultyBoost?: boolean;
}): Promise<{ debrief: SessionDebrief; usedModel: string; fallbackTriggered: boolean }> {
  const windowUserTurns = params.history.filter((m) => m.role === 'user').length;
  const userTurns =
    typeof params.totalTurnsCount === 'number' && params.totalTurnsCount > windowUserTurns
      ? params.totalTurnsCount
      : Math.max(
          windowUserTurns,
          (params.conversationSummary?.summarizedTurnCount ?? 0) + windowUserTurns
        );
  const transcript = params.history
    .map((m) => {
      if (m.role === 'system') {
        return m.twistEvent
          ? `[突发事件：${m.twistEvent.title}] ${m.twistEvent.description}`
          : `[场景背景] ${m.text}`;
      }
      if (m.role === 'user') {
        return `${params.userProfile.nickname || '学员'}：${m.text}`;
      }
      const thoughtNote = m.innerThought ? `（内心OS：${m.innerThought}）` : '';
      return `${params.persona.name}：${m.text}${thoughtNote}`;
    })
    .join('\n');

  const notesContext =
    Array.isArray(params.notes) && params.notes.length > 0
      ? `\n学员在对话中随手记下的演练笔记：\n${params.notes
          .slice(0, 6)
          .map((n) => `- [${n.category} · 第${n.turnIndex}轮] ${n.content}`)
          .join('\n')}`
      : '';

  const { rawText, usedModel, fallbackTriggered } = await generateWithEngine(
    params.apiEngine || 'auto',
    {
      contents: `请以狗头军师 (goutoujunshi) 资深关系教练的身份，对以下模拟对话演练生成一份【深度复盘摘要报告】。
注意：不要只停留在打分或笼统夸奖/批评，必须结合具体发言原话、对方心理反应与真实对话节奏，拆解亮点、痛点（并给出同语境更优改写）以及能立刻落地的针对性实操建议。

演练对象：${params.persona.name}（${params.persona.age}岁，${params.persona.occupation}，${params.persona.mbti}，性格：${params.persona.personalitySummary}）
演练阶段：${params.stageName}${params.scenarioTitle ? `\n情景剧本：${params.scenarioTitle}` : ''}${params.difficultyBoost ? '\n挑战模式：已开启「难度增强」（对方更具防御性与挑战性，请重点点评学员抗压破防与边界拿捏表现）' : ''}
用户互动轮次：${userTurns} 轮
最终好感度参考：${params.finalAffinity}/100（仅作趋势参考，请把重点放在沟通质量与关系推进分析上）
${notesContext}

${formatConversationSummaryBlock(params.conversationSummary)}完整/近期对话记录：
${transcript}`,
      config: {
        systemInstruction:
          '你是温和、敏锐、一针见血的恋爱与人际沟通教练。请用简体中文输出严格合法的 JSON 深度复盘报告，务必引用或还原对话中的真实发言，给出可对照学习的更优改写和实操话术模板。',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallVerdict: {
              type: Type.STRING,
              description: '2-3句深度总评：跳出单纯打分，概括本轮沟通的气场、舒适度与核心得失。',
            },
            conversationArcSummary: {
              type: Type.STRING,
              description: '2-3句总结本轮对话从开场、互动展开到收尾的情感走势与关键转折点。',
            },
            highlights: {
              type: Type.ARRAY,
              description: '2-3条本次对话中最值得保留的亮点（做得好的地方）。',
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: '简短精准的亮点标题（8-16字）。' },
                  quote: {
                    type: Type.STRING,
                    description: '直接摘录或精简还原学员在本次对话中说得好的原话片段。',
                  },
                  whyItWorked: {
                    type: Type.STRING,
                    description: '具体解释为什么这句话能拉近距离、提供情绪价值或让对方感到舒适。',
                  },
                },
                required: ['title', 'quote', 'whyItWorked'],
              },
            },
            painPoints: {
              type: Type.ARRAY,
              description: '2-3条本次对话中的痛点、卡点或还能更进一步的改进空间。',
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: '精准的痛点/改进方向标题（8-16字）。' },
                  quote: {
                    type: Type.STRING,
                    description: '对应的学员原话片段或具体对话节点。',
                  },
                  issueAnalysis: {
                    type: Type.STRING,
                    description: '拆解此处为何容易降温、造成压力或错失推进窗口。',
                  },
                  betterRewrite: {
                    type: Type.STRING,
                    description: '同一语境下更自然、高情商的完整示范改写话术。',
                  },
                },
                required: ['title', 'quote', 'issueAnalysis', 'betterRewrite'],
              },
            },
            actionableAdvice: {
              type: Type.ARRAY,
              description: '2-3条针对本次暴露问题的实操建议，强调下一轮或现实聊天中可立刻执行的动作。',
              items: {
                type: Type.OBJECT,
                properties: {
                  focusArea: { type: Type.STRING, description: '核心能力/场景聚焦点（4-10字）。' },
                  actionStep: {
                    type: Type.STRING,
                    description: '清晰具体的执行方法（先做什么、再做什么、避开什么）。',
                  },
                  exampleScript: {
                    type: Type.STRING,
                    description: '一条可直接套用或微调的现实聊天实操话术模板。',
                  },
                },
                required: ['focusArea', 'actionStep', 'exampleScript'],
              },
            },
            topGrowthPoints: {
              type: Type.ARRAY,
              description: '2-3条简洁亮点摘要（用于历史档案列表快速浏览）。',
              items: { type: Type.STRING },
            },
            recurringHabitsToFix: {
              type: Type.ARRAY,
              description: '2-3条简洁改进点摘要（用于历史档案列表快速浏览）。',
              items: { type: Type.STRING },
            },
            nextRecommendedStage: {
              type: Type.STRING,
              description: '结合本轮表现推荐的下一步训练方向或阶段。',
            },
            realLifeHomework: {
              type: Type.STRING,
              description: '一条现实生活中本周就能执行的小练习。',
            },
          },
          required: [
            'overallVerdict',
            'conversationArcSummary',
            'highlights',
            'painPoints',
            'actionableAdvice',
            'topGrowthPoints',
            'recurringHabitsToFix',
            'nextRecommendedStage',
            'realLifeHomework',
          ],
        },
      },
    }
  );

  const parsed = JSON.parse(extractJsonBlock(rawText)) as Partial<SessionDebrief>;

  const safeHighlights = Array.isArray(parsed.highlights)
    ? parsed.highlights
        .filter((h) => h && typeof h.title === 'string' && h.title.trim())
        .slice(0, 4)
    : [];

  const safePainPoints = Array.isArray(parsed.painPoints)
    ? parsed.painPoints
        .filter((p) => p && typeof p.title === 'string' && p.title.trim())
        .slice(0, 4)
    : [];

  const safeActionableAdvice = Array.isArray(parsed.actionableAdvice)
    ? parsed.actionableAdvice
        .filter((a) => a && typeof a.actionStep === 'string' && a.actionStep.trim())
        .slice(0, 4)
    : [];

  const topGrowthPoints =
    Array.isArray(parsed.topGrowthPoints) && parsed.topGrowthPoints.length > 0
      ? parsed.topGrowthPoints
      : safeHighlights.map((h) => `${h.title}：${h.whyItWorked}`);

  const recurringHabitsToFix =
    Array.isArray(parsed.recurringHabitsToFix) && parsed.recurringHabitsToFix.length > 0
      ? parsed.recurringHabitsToFix
      : safePainPoints.map((p) => `${p.title}：${p.issueAnalysis}`);

  return {
    debrief: {
      id: `debrief-${Date.now()}`,
      personaName: params.persona.name,
      stageName: params.stageName,
      scenarioTitle: params.scenarioTitle,
      finalAffinity: params.finalAffinity,
      turnsCount: userTurns,
      overallVerdict: parsed.overallVerdict || '本轮演练已完成，请结合下方亮点与改写建议持续打磨节奏。',
      conversationArcSummary: parsed.conversationArcSummary || undefined,
      highlights: safeHighlights.length > 0 ? safeHighlights : undefined,
      painPoints: safePainPoints.length > 0 ? safePainPoints : undefined,
      actionableAdvice: safeActionableAdvice.length > 0 ? safeActionableAdvice : undefined,
      topGrowthPoints,
      recurringHabitsToFix,
      nextRecommendedStage: parsed.nextRecommendedStage || '巩固当前阶段，继续强化自然延展与节奏感',
      realLifeHomework:
        parsed.realLifeHomework || '本周在真实聊天中练习一次“先共情回应细节，再顺势分享一个小近况”。',
      createdAt: new Date().toISOString(),
    },
    usedModel,
    fallbackTriggered,
  };
}

export async function learnLiveWebIntel(params: {
  query: string;
  category: WebIntelItem['category'];
  userProfile?: UserProfile;
  apiEngine?: ApiEngineId;
}): Promise<{ intelItem: WebIntelItem; usedModel: string; fallbackTriggered: boolean }> {
  const gameContext = params.userProfile?.favoriteGames?.length
    ? `用户常玩的游戏包括：${params.userProfile.favoriteGames.join('、')}，所在城市：${params.userProfile.city}。`
    : '';

  const requestedEngine: ApiEngineId = params.apiEngine || 'auto';
  const useDirectWebFetchWithDeepSeek =
    requestedEngine === 'deepseek-flash' ||
    requestedEngine === 'deepseek-v4-pro' ||
    requestedEngine === 'openai-compat';

  const synthesizeFromLiveSearch = async (
    targetEngine: 'deepseek-flash' | 'deepseek-v4-pro' | 'openai-compat',
    fallbackTriggered: boolean
  ) => {
    const webResults = await fetchLiveWebSearchResults(params.query);
    const searchDigest =
      webResults.length > 0
        ? webResults
            .map(
              (item, idx) =>
                `[网页 ${idx + 1}] 标题：${item.title}\n摘要：${item.snippet}\n链接：${item.uri}`
            )
            .join('\n\n')
        : '（实时搜索返回结果较少，请结合当前最新游戏与社交生态客观总结，不编造具体虚假新闻事件）';

    const synthPrompt = `以下是刚刚通过实时联网搜索获取的关于“${params.query}”的最新网页摘要：

${searchDigest}

${gameContext}

请结合上述实时检索到的真实网页信息与“帮助游戏爱好者提升异性对话能力、建立共同兴趣好感、走向认真恋爱与稳定关系”的目标，提炼为一个严格合法的 JSON 对象（只输出 JSON）：
{
  "topic": "精炼的主题标题（18字以内）",
  "summary": "2-3句高度凝练的时效趋势摘要",
  "keyTakeaways": ["3-4条可以直接提升对话分析能力的洞察要点"],
  "conversationHooks": ["3条结合最新热点可直接放进聊天的自然破冰或接话切入点"],
  "avoidMistakes": ["2-3条容易踩雷的反面行为提醒"]
}`;

    const result = await generateWithEngine(targetEngine, {
      contents: synthPrompt,
      config: {
        systemInstruction:
          '你是一个持续联网学习的恋爱与游戏社交情报分析引擎。请基于提供的实时网页检索结果，将其转化为实用、真诚、反PUA的沟通学习包。只输出合法 JSON。',
      },
    });

    const sources: WebIntelSource[] = webResults.map((r) => ({ title: r.title, uri: r.uri }));
    let parsed: {
      topic?: string;
      summary?: string;
      keyTakeaways?: string[];
      conversationHooks?: string[];
      avoidMistakes?: string[];
    } = {};

    try {
      parsed = JSON.parse(extractJsonBlock(result.rawText));
    } catch {
      parsed = {
        topic: params.query.slice(0, 18),
        summary: result.rawText.slice(0, 220) || '已完成联网检索并整理核心沟通要点。',
        keyTakeaways: ['结合对方真实反馈灵活调整节奏，优先从共同兴趣的体验与情绪切入。'],
        conversationHooks: ['最近有没有在玩什么轻松适合联机的小游戏？'],
        avoidMistakes: ['避免照搬过时话术或单方面输出游戏数值攻略。'],
      };
    }

    return {
      intelItem: {
        id: `intel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        topic: parsed.topic || params.query.slice(0, 18),
        category: params.category,
        summary: parsed.summary || '已联网更新该主题的最新实战洞察。',
        keyTakeaways: Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways : [],
        conversationHooks: Array.isArray(parsed.conversationHooks) ? parsed.conversationHooks : [],
        avoidMistakes: Array.isArray(parsed.avoidMistakes) ? parsed.avoidMistakes : [],
        sources,
        learnedAt: new Date().toISOString(),
        enabledInTraining: true,
      },
      usedModel: result.usedModel,
      fallbackTriggered,
    };
  };

  if (useDirectWebFetchWithDeepSeek) {
    return synthesizeFromLiveSearch(requestedEngine, false);
  }

  if (requestedEngine === 'auto' && !isGeminiConfigured()) {
    if (isDeepSeekConfigured()) {
      return synthesizeFromLiveSearch('deepseek-flash', false);
    }
    if (isOpenAICompatConfigured()) {
      return synthesizeFromLiveSearch('openai-compat', false);
    }
    throw new Error(
      '尚未配置任何 AI API Key，暂无法执行实时联网学习。请通过一键启动脚本录入密钥或在 .env 中配置后重启。'
    );
  }

  // Try Gemini Google Search Grounding first; on 404/429/503 in auto mode, fail over seamlessly to live web search + DeepSeek / OpenAI-compat
  const currentYear = new Date().getFullYear();
  try {
    const { response, rawText, usedModel, fallbackTriggered } = await generateWithEngine(
      requestedEngine,
      {
        contents: `请使用 Google Search 联网搜索关于“${params.query}”的最新真实信息与趋势（优先关注 ${currentYear - 1}-${currentYear} 年的真实游戏生态、年轻群体社交与约会习惯）。
${gameContext}

请将搜索学习到的时效信息，结合“帮助${params.userProfile?.gender === 'female' ? '女生' : '男生'}提升异性对话能力、建立共同兴趣好感、走向认真恋爱与稳定关系”的目标，提炼成一个严格合法的 JSON 对象（不要输出 JSON 以外的废话）：
{
  "topic": "精炼的主题标题（18字以内）",
  "summary": "2-3句高度凝练的时效趋势摘要",
  "keyTakeaways": ["3-4条可以直接提升对话分析能力的洞察要点"],
  "conversationHooks": ["3条结合最新热点可直接放进聊天的自然破冰或接话切入点"],
  "avoidMistakes": ["2-3条容易踩雷的反面行为提醒"]
}`,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction:
            '你是一个持续联网学习的恋爱与游戏社交情报分析引擎。必须先用 Google Search 获取真实、最新的信息，然后将其转化为实用、真诚、反PUA的沟通学习包。只输出合法 JSON。',
        },
      },
      { requireWebSearch: true }
    );

    const rawChunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sourceMap = new Map<string, WebIntelSource>();
    for (const chunk of rawChunks) {
      const safeUri = sanitizeSafeExternalUri(chunk.web?.uri);
      if (safeUri) {
        sourceMap.set(safeUri, {
          title: chunk.web?.title || safeUri,
          uri: safeUri,
        });
      }
    }
    const sources = Array.from(sourceMap.values()).slice(0, 6);

    let parsed: {
      topic?: string;
      summary?: string;
      keyTakeaways?: string[];
      conversationHooks?: string[];
      avoidMistakes?: string[];
    } = {};

    try {
      parsed = JSON.parse(extractJsonBlock(rawText));
    } catch {
      parsed = {
        topic: params.query.slice(0, 18),
        summary: rawText.slice(0, 220) || '已完成联网检索并整理核心沟通要点。',
        keyTakeaways: ['结合对方真实反馈灵活调整节奏，优先从共同兴趣的体验与情绪切入。'],
        conversationHooks: ['最近有没有在玩什么轻松适合联机的小游戏？'],
        avoidMistakes: ['避免照搬过时话术或单方面输出游戏数值攻略。'],
      };
    }

    return {
      intelItem: {
        id: `intel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        topic: parsed.topic || params.query.slice(0, 18),
        category: params.category,
        summary: parsed.summary || '已联网更新该主题的最新实战洞察。',
        keyTakeaways: Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways : [],
        conversationHooks: Array.isArray(parsed.conversationHooks) ? parsed.conversationHooks : [],
        avoidMistakes: Array.isArray(parsed.avoidMistakes) ? parsed.avoidMistakes : [],
        sources,
        learnedAt: new Date().toISOString(),
        enabledInTraining: true,
      },
      usedModel,
      fallbackTriggered,
    };
  } catch (geminiErr) {
    if (requestedEngine === 'auto' && isFailoverEligibleError(geminiErr)) {
      if (isDeepSeekConfigured()) {
        return synthesizeFromLiveSearch('deepseek-flash', true);
      }
      if (isOpenAICompatConfigured()) {
        return synthesizeFromLiveSearch('openai-compat', true);
      }
    }
    throw geminiErr;
  }
}

const VALID_WEB_INTEL_CATEGORIES: WebIntelCategory[] = [
  '游戏同好热点',
  '高情商沟通趋势',
  '约会场景灵感',
  '长期婚恋洞察',
  '自定义研习',
];

function sanitizeWebIntelCategory(raw: unknown, fallback: WebIntelCategory): WebIntelCategory {
  if (typeof raw === 'string' && VALID_WEB_INTEL_CATEGORIES.includes(raw as WebIntelCategory)) {
    return raw as WebIntelCategory;
  }
  return VALID_WEB_INTEL_CATEGORIES.includes(fallback) ? fallback : '自定义研习';
}

function sanitizeStringList(raw: unknown, fallback: string[], maxItems: number): string[] {
  const source = Array.isArray(raw) ? raw : fallback;
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of source) {
    if (typeof item !== 'string') continue;
    const text = item.trim();
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(text);
    if (cleaned.length >= maxItems) break;
  }
  return cleaned.length > 0 ? cleaned : fallback.slice(0, maxItems);
}

function mergeUniqueIntelSources(items: WebIntelItem[]): WebIntelSource[] {
  const seen = new Set<string>();
  const merged: WebIntelSource[] = [];
  for (const item of items) {
    if (!Array.isArray(item.sources)) continue;
    for (const src of item.sources) {
      if (!src || typeof src.uri !== 'string' || !src.uri.trim()) continue;
      const uri = src.uri.trim();
      if (seen.has(uri)) continue;
      seen.add(uri);
      merged.push({
        title: (typeof src.title === 'string' && src.title.trim()) || '参考来源',
        uri,
      });
      if (merged.length >= 6) return merged;
    }
  }
  return merged;
}

export async function curateWebIntelLibrary(params: {
  intelItems: WebIntelItem[];
  userProfile?: UserProfile;
  apiEngine?: ApiEngineId;
}): Promise<{
  intelItems: WebIntelItem[];
  report: WebIntelCurateReport;
  usedModel: string;
  fallbackTriggered: boolean;
}> {
  const inputItems = (Array.isArray(params.intelItems) ? params.intelItems : []).slice(0, 24);
  if (inputItems.length === 0) {
    throw new Error('知识库当前为空，请先联网学习至少 1 条课题后再执行智能梳理。');
  }

  const nowMs = Date.now();
  const digest = inputItems.map((item, idx) => {
    const parsedTime = Date.parse(item.learnedAt || '');
    const ageDays = Number.isFinite(parsedTime)
      ? Math.max(0, Math.round((nowMs - parsedTime) / (1000 * 60 * 60 * 24)))
      : 0;
    return {
      idx,
      topic: String(item.topic || '').slice(0, 60),
      category: item.category,
      learnedAt: item.learnedAt,
      ageDays,
      enabledInTraining: Boolean(item.enabledInTraining),
      summary: String(item.summary || '').slice(0, 260),
      keyTakeaways: Array.isArray(item.keyTakeaways) ? item.keyTakeaways.slice(0, 6) : [],
      conversationHooks: Array.isArray(item.conversationHooks) ? item.conversationHooks.slice(0, 6) : [],
      avoidMistakes: Array.isArray(item.avoidMistakes) ? item.avoidMistakes.slice(0, 6) : [],
      sourcesCount: Array.isArray(item.sources) ? item.sources.length : 0,
    };
  });

  const targetGenderLabel = params.userProfile?.gender === 'female' ? '男性' : '女性';
  const userGamesText =
    Array.isArray(params.userProfile?.favoriteGames) && params.userProfile.favoriteGames.length > 0
      ? params.userProfile.favoriteGames.slice(0, 6).join('、')
      : '主流联机与单机游戏';

  const systemInstruction = `你是「同频演练室」的知识库架构师与社交情报主编，负责对用户已收录的联网学习卡片进行深度梳理，显著提升知识库检索效率与训练注入质量。
梳理原则：
1. 【合并去重】主题高度重叠、语义重复或只是不同问法的条目必须合并为 1 条结构更清晰的高密度条目，并在 mergedFromIndices 中准确列出所有被合并的原条目 idx（如 [0, 3]）。
2. 【清理低质与过期】识别并剔除明显过时的短期节日/旧版本活动资讯、内容空洞敷衍（无具体切入点或全是套话）或与社交/同好演练无关的低质量条目；若全部条目均有价值，可不剔除。无论如何至少保留 1 条最有价值的条目，严禁清空整个知识库。
3. 【精简提炼】对每条保留或合并后的条目进行去冗提纯：
   - topic：精炼、高辨识度、便于检索的中文标题（不超过 18 字）；
   - summary：2 句精炼核心结论（不超过 110 字），去除空话；
   - keyTakeaways：3-4 条高信息量洞察要点（去重、具体）；
   - conversationHooks：2-3 条自然、可直接复制使用的聊天切入话术；
   - avoidMistakes：2-3 条具体高频避坑提醒。
4. 【精准分类】将每条归入最准确的分类（仅限以下 5 个值之一）：
   - 游戏同好热点（游戏话题、联机互动、游戏社区热点与玩家偏好）
   - 高情商沟通趋势（破冰聊天、幽默接话、共情倾听、反直男/反冷场、拉扯与边界感）
   - 约会场景灵感（线上约玩转线下、见面活动、餐厅/展馆/Citywalk等约会安排）
   - 长期婚恋洞察（价值观核对、关系推进、异地/见家长、长期经营与亲密关系心理）
   - 自定义研习（确实不属于上述四大支柱的其他专项课题）
5. 输出必须是严格合法的 JSON，不要输出任何额外说明或 Markdown。`;

  const prompt = `当前用户定位：面向${targetGenderLabel}同好社交演练，常玩游戏：${userGamesText}。
当前日期：${new Date().toISOString().slice(0, 10)}。
以下是用户知识库中的 ${digest.length} 条原始学习记录（按当前顺序编号 idx = 0..${digest.length - 1}）：
${JSON.stringify(digest, null, 2)}

请完成智能梳理，严格按 JSON Schema 返回：
- curatedItems：梳理后的高质量条目数组（每条必须包含 mergedFromIndices，指明它来自哪些原始 idx；所有 curatedItems 的 mergedFromIndices 尽量不重复覆盖同一个 idx）
- prunedIndices：被判定为过期或低质量而被清理掉的原始 idx 数组（可为空数组）
- summaryNote：1 句简洁中文总结本次梳理结果
- actions：2-6 条面向普通用户的具体中文梳理动作说明，直接写课题标题或主题词，不要出现 idx 编号或英文字段名（例如“合并 2 条关于《双影奇境》联机破冰的重复卡片”“清理 1 条过期空洞的测试条目”“将《周末桌游约会》从自定义研习重分类至约会场景灵感”）`;

  const { response, rawText: engineRawText, usedModel, fallbackTriggered } = await generateWithEngine(
    params.apiEngine || 'auto',
    {
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        temperature: 0.35,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            curatedItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  mergedFromIndices: {
                    type: Type.ARRAY,
                    items: { type: Type.INTEGER },
                  },
                  topic: { type: Type.STRING },
                  category: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  keyTakeaways: { type: Type.ARRAY, items: { type: Type.STRING } },
                  conversationHooks: { type: Type.ARRAY, items: { type: Type.STRING } },
                  avoidMistakes: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: [
                  'mergedFromIndices',
                  'topic',
                  'category',
                  'summary',
                  'keyTakeaways',
                  'conversationHooks',
                  'avoidMistakes',
                ],
              },
            },
            prunedIndices: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
            },
            summaryNote: { type: Type.STRING },
            actions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['curatedItems', 'prunedIndices', 'summaryNote', 'actions'],
        },
      },
    }
  );

  const rawText = (engineRawText || response?.text || '').trim();
  let parsed: {
    curatedItems?: Array<{
      mergedFromIndices?: unknown;
      topic?: unknown;
      category?: unknown;
      summary?: unknown;
      keyTakeaways?: unknown;
      conversationHooks?: unknown;
      avoidMistakes?: unknown;
    }>;
    prunedIndices?: unknown;
    summaryNote?: unknown;
    actions?: unknown;
  };

  try {
    parsed = JSON.parse(extractJsonBlock(rawText));
  } catch {
    throw new Error('智能梳理结果解析失败，已保留原有知识库内容，请稍后重试。');
  }

  const rawCurated = Array.isArray(parsed.curatedItems) ? parsed.curatedItems : [];
  if (rawCurated.length === 0) {
    throw new Error('智能梳理未返回有效条目，已保留原有知识库内容，请稍后重试。');
  }

  const coveredInputIndices = new Set<number>();
  let mergedCount = 0;
  let recategorizedCount = 0;

  const curatedItems: WebIntelItem[] = [];
  for (let i = 0; i < rawCurated.length; i += 1) {
    const entry = rawCurated[i];
    const validSourceIndices: number[] = [];
    if (Array.isArray(entry.mergedFromIndices)) {
      for (const rawIdx of entry.mergedFromIndices) {
        const idx = typeof rawIdx === 'number' ? Math.trunc(rawIdx) : Number(rawIdx);
        if (
          Number.isInteger(idx) &&
          idx >= 0 &&
          idx < inputItems.length &&
          !validSourceIndices.includes(idx)
        ) {
          validSourceIndices.push(idx);
        }
      }
    }

    const sourceItems = validSourceIndices.map((idx) => inputItems[idx]);
    for (const idx of validSourceIndices) {
      coveredInputIndices.add(idx);
    }
    if (validSourceIndices.length > 1) {
      mergedCount += validSourceIndices.length - 1;
    }

    // Sort matched source items newest-first so we preserve freshest metadata
    const sortedSources = [...sourceItems].sort((a, b) => {
      const tsA = Date.parse(a.learnedAt || '') || 0;
      const tsB = Date.parse(b.learnedAt || '') || 0;
      return tsB - tsA;
    });
    const primarySource = sortedSources[0];

    const fallbackCategory: WebIntelCategory = primarySource?.category ?? '自定义研习';
    const nextCategory = sanitizeWebIntelCategory(entry.category, fallbackCategory);
    if (primarySource && primarySource.category !== nextCategory) {
      recategorizedCount += 1;
    }

    const topicText =
      (typeof entry.topic === 'string' && entry.topic.trim()) ||
      primarySource?.topic ||
      `精选课题 ${i + 1}`;
    const summaryText =
      (typeof entry.summary === 'string' && entry.summary.trim()) ||
      primarySource?.summary ||
      '已完成核心沟通洞察提炼。';

    const mergedTakeawaysFallback = sourceItems.flatMap((s) => s.keyTakeaways || []);
    const mergedHooksFallback = sourceItems.flatMap((s) => s.conversationHooks || []);
    const mergedAvoidFallback = sourceItems.flatMap((s) => s.avoidMistakes || []);

    const preservedPresetId = sortedSources.find((s) => s.presetId)?.presetId;
    const preservedSourceQuery = sortedSources.find((s) => s.sourceQuery)?.sourceQuery;
    const preservedLearnedAt = primarySource?.learnedAt || new Date().toISOString();
    const preservedEnabled =
      sourceItems.length > 0 ? sourceItems.some((s) => s.enabledInTraining) : true;

    curatedItems.push({
      id: primarySource?.id || `intel-curated-${Date.now()}-${i}`,
      topic: topicText.slice(0, 32),
      category: nextCategory,
      presetId: preservedPresetId,
      sourceQuery: preservedSourceQuery,
      summary: summaryText,
      keyTakeaways: sanitizeStringList(entry.keyTakeaways, mergedTakeawaysFallback, 4),
      conversationHooks: sanitizeStringList(entry.conversationHooks, mergedHooksFallback, 3),
      avoidMistakes: sanitizeStringList(entry.avoidMistakes, mergedAvoidFallback, 3),
      sources: mergeUniqueIntelSources(sortedSources),
      learnedAt: preservedLearnedAt,
      enabledInTraining: preservedEnabled,
    });
  }

  // Sort curated items newest first for crisp reading
  curatedItems.sort((a, b) => (Date.parse(b.learnedAt) || 0) - (Date.parse(a.learnedAt) || 0));

  const prunedCount = Math.max(0, inputItems.length - coveredInputIndices.size);
  const actions = sanitizeStringList(
    parsed.actions,
    [
      mergedCount > 0
        ? `合并 ${mergedCount} 条重复或高度重叠的课题卡片，保留全部有效参考来源。`
        : '核验全部条目语义独立性，并对摘要、要点与切入话术进行了精简提炼。',
      ...(prunedCount > 0 ? [`清理 ${prunedCount} 条过期或低质量条目，降低知识库噪声。`] : []),
      ...(recategorizedCount > 0
        ? [`重新归类 ${recategorizedCount} 条课题至更精准的专项分类。`]
        : []),
    ],
    6
  );

  const defaultSummaryNote =
    mergedCount > 0 || prunedCount > 0 || recategorizedCount > 0
      ? `已完成智能梳理：知识库从 ${inputItems.length} 条优化为 ${curatedItems.length} 条（合并 ${mergedCount} 条、清理 ${prunedCount} 条、重分类 ${recategorizedCount} 条）。`
      : `已完成内容精简与分类核验：当前 ${curatedItems.length} 条课题结构清晰，可直接高效检索并注入演练。`;

  const report: WebIntelCurateReport = {
    originalCount: inputItems.length,
    curatedCount: curatedItems.length,
    mergedCount,
    prunedCount,
    recategorizedCount,
    summaryNote:
      (typeof parsed.summaryNote === 'string' && parsed.summaryNote.trim()) || defaultSummaryNote,
    actions,
    curatedAt: new Date().toISOString(),
  };

  return {
    intelItems: curatedItems,
    report,
    usedModel,
    fallbackTriggered,
  };
}

const VALID_HOBBY_MODE_TYPES: HobbyKnowledgeModeType[] = [
  '单机/非对抗',
  '双人/多人合作',
  '竞技对战/排位',
  'MMO/大型多人',
  '抽卡/开放世界/二游',
  '派对/推理/桌游',
  '生活兴趣',
];

function sanitizeModeType(raw: unknown, category: 'game' | 'hobby'): HobbyKnowledgeModeType {
  if (typeof raw === 'string' && VALID_HOBBY_MODE_TYPES.includes(raw as HobbyKnowledgeModeType)) {
    return raw as HobbyKnowledgeModeType;
  }
  return category === 'hobby' ? '生活兴趣' : '单机/非对抗';
}

async function researchSingleHobbyEntryLive(params: {
  topicName: string;
  category: 'game' | 'hobby';
  apiEngine?: ApiEngineId;
}): Promise<{
  entry: HobbyKnowledgeEntry;
  usedModel: string;
  fallbackTriggered: boolean;
}> {
  const cleanName = params.topicName.trim().slice(0, 36);
  const requestedEngine: ApiEngineId = params.apiEngine || 'auto';
  const useDirectWebFetchWithDeepSeek =
    requestedEngine === 'deepseek-flash' ||
    requestedEngine === 'deepseek-v4-pro' ||
    requestedEngine === 'openai-compat';

  const categoryLabel = params.category === 'game' ? '游戏作品' : '生活兴趣/爱好领域';

  const buildPromptBody = (searchDigest?: string) => `${
    searchDigest
      ? `以下是实时联网搜索获取的关于“${cleanName}”（${categoryLabel}）的真实参考资料：\n\n${searchDigest}\n\n请严格基于以上真实资料进行整理（严禁凭空编造）：`
      : `请立即使用 Google Search 联网核查关于“${cleanName}”（${categoryLabel}）的真实准确资料与玩家/同好圈内常用交流用词（黑话、术语、梗）。`
  }

请严格核实以下信息，防止聊天模拟中出现事实错误或幻觉：
1. 基础概念（coreConcept）：这是什么游戏/兴趣？核心玩法模式或体验本质是什么？明确区分单机/合作/PVP排位/二游/桌游或生活爱好。
2. 玩家/同好交流用词（playerSlang）：5-8个真实玩家或同好之间高频使用的黑话、术语、简称或经典梗（每条附极简括号释义，确保真实存在，绝不生造词）。
3. 核心事实（verifiedFacts）：2-3句准确的关键背景、代表元素、常见机制/角色/流派/器材或场景细节。
4. 严禁混淆的雷区（avoidMistakes）：1-2句明确指出容易张冠李戴的错误说法（例如单机不能说排位、某游戏不要和竞品混淆等）。

只输出严格合法的 JSON 对象（不要输出 JSON 以外的文字）：
{
  "canonicalName": "${cleanName}",
  "aliases": ["常见简称或英文名（2-5个，不含空项）"],
  "modeType": "${params.category === 'hobby' ? '生活兴趣' : '单机/非对抗 | 双人/多人合作 | 竞技对战/排位 | MMO/大型多人 | 抽卡/开放世界/二游 | 派对/推理/桌游（六选一）'}",
  "coreConcept": "2句以内清晰准确的基础概念说明",
  "playerSlang": ["术语1（简短释义）", "术语2（简短释义）", "术语3（简短释义）", "术语4（简短释义）", "术语5（简短释义）"],
  "verifiedFacts": "2-3句经联网核验的关键事实细节",
  "avoidMistakes": "1-2句严禁混淆或编造的避坑提醒"
}`;

  const parseEntryFromRaw = (
    rawText: string,
    sources: WebIntelSource[]
  ): HobbyKnowledgeEntry => {
    let parsed: Partial<HobbyKnowledgeEntry> = {};
    try {
      parsed = JSON.parse(extractJsonBlock(rawText)) as Partial<HobbyKnowledgeEntry>;
    } catch {
      parsed = {};
    }

    const aliases = Array.isArray(parsed.aliases)
      ? parsed.aliases.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim()).slice(0, 6)
      : [];
    if (!aliases.some((a) => a.toLowerCase() === cleanName.toLowerCase())) {
      aliases.unshift(cleanName);
    }

    const playerSlang = Array.isArray(parsed.playerSlang)
      ? parsed.playerSlang.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim()).slice(0, 8)
      : [];

    return {
      canonicalName:
        typeof parsed.canonicalName === 'string' && parsed.canonicalName.trim()
          ? parsed.canonicalName.trim().slice(0, 36)
          : cleanName,
      aliases,
      category: params.category,
      modeType: sanitizeModeType(parsed.modeType, params.category),
      coreConcept:
        typeof parsed.coreConcept === 'string' && parsed.coreConcept.trim()
          ? parsed.coreConcept.trim()
          : `关于「${cleanName}」的联网核验兴趣词条，聊天时请围绕真实体验交流。`,
      playerSlang:
        playerSlang.length > 0
          ? playerSlang
          : ['同好交流（围绕真实游玩/体验细节沟通，不硬编生僻黑话）'],
      verifiedFacts:
        typeof parsed.verifiedFacts === 'string' && parsed.verifiedFacts.trim()
          ? parsed.verifiedFacts.trim()
          : `已对「${cleanName}」执行联网核查，建议围绕核心玩法与真实感受展开对话。`,
      avoidMistakes:
        typeof parsed.avoidMistakes === 'string' && parsed.avoidMistakes.trim()
          ? parsed.avoidMistakes.trim()
          : '严禁编造未经确认的玩法模式、角色设定或虚假更新内容。',
      source: 'web_synced',
      sources: sources.slice(0, 5),
      updatedAt: new Date().toISOString(),
    };
  };

  const runDirectWebSearchSynthesis = async (
    targetEngine: 'deepseek-flash' | 'deepseek-v4-pro' | 'openai-compat',
    fallbackTriggered: boolean
  ) => {
    const webResults = await fetchLiveHobbyReferenceDocs(cleanName, params.category);
    const searchDigest =
      webResults.length > 0
        ? webResults
            .map(
              (item, idx) =>
                `[网页 ${idx + 1}] 标题：${item.title}\n摘要：${item.snippet}\n链接：${item.uri}`
            )
            .join('\n\n')
        : `（网页摘要较少，请严格依据“${cleanName}”客观公开的真实常识整理，严禁虚构不存在的机制或黑话）`;

    const result = await generateWithEngine(targetEngine, {
      contents: buildPromptBody(searchDigest),
      config: {
        systemInstruction:
          '你是严谨的游戏与兴趣领域事实核查专家。请基于实时搜索资料提炼准确的基础概念、玩家/同好圈内真实用词与防幻觉避坑要点，只输出严格合法 JSON。',
      },
    });

    const sources: WebIntelSource[] = webResults.map((r) => ({ title: r.title, uri: r.uri }));
    const entry = parseEntryFromRaw(result.rawText, sources);
    return { entry, usedModel: result.usedModel, fallbackTriggered };
  };

  if (useDirectWebFetchWithDeepSeek) {
    return runDirectWebSearchSynthesis(requestedEngine, false);
  }

  if (requestedEngine === 'auto' && !isGeminiConfigured()) {
    if (isDeepSeekConfigured()) {
      return runDirectWebSearchSynthesis('deepseek-flash', false);
    }
    if (isOpenAICompatConfigured()) {
      return runDirectWebSearchSynthesis('openai-compat', false);
    }
    throw new Error(
      '尚未配置任何 AI API Key，暂无法执行联网兴趣核查。请通过一键启动脚本录入密钥或在 .env 中配置后重启。'
    );
  }

  try {
    const { response, rawText, usedModel, fallbackTriggered } = await generateWithEngine(
      requestedEngine,
      {
        contents: buildPromptBody(),
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction:
            '你是严谨的游戏与兴趣领域事实核查专家。必须先通过 Google Search 联网核查该游戏或兴趣爱好的真实核心玩法/概念以及中文玩家/同好圈内高频交流用词，绝不编造虚假设定或黑话。只输出严格合法的 JSON 对象。',
        },
      },
      { requireWebSearch: true }
    );

    const rawChunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sourceMap = new Map<string, WebIntelSource>();
    for (const chunk of rawChunks) {
      const safeUri = sanitizeSafeExternalUri(chunk.web?.uri);
      if (safeUri) {
        sourceMap.set(safeUri, {
          title: chunk.web?.title || safeUri,
          uri: safeUri,
        });
      }
    }
    const sources = Array.from(sourceMap.values()).slice(0, 5);
    const entry = parseEntryFromRaw(rawText, sources);
    return { entry, usedModel, fallbackTriggered };
  } catch (geminiErr) {
    if (requestedEngine === 'auto' && isFailoverEligibleError(geminiErr)) {
      if (isDeepSeekConfigured()) {
        return runDirectWebSearchSynthesis('deepseek-flash', true);
      }
      if (isOpenAICompatConfigured()) {
        return runDirectWebSearchSynthesis('openai-compat', true);
      }
    }
    throw geminiErr;
  }
}

export async function syncHobbyKnowledgeLive(params: {
  topics: Array<{ name: string; category: 'game' | 'hobby' }>;
  apiEngine?: ApiEngineId;
  forceRefresh?: boolean;
}): Promise<HobbyKnowledgeSyncResult> {
  const entries: HobbyKnowledgeEntry[] = [];
  const newlySynced: string[] = [];
  const alreadyCovered: string[] = [];
  const failedTopics: string[] = [];
  let usedModel: string | undefined;
  let fallbackTriggered = false;

  const uniqueTopics: Array<{ name: string; category: 'game' | 'hobby' }> = [];
  const seen = new Set<string>();
  for (const t of params.topics ?? []) {
    const clean = typeof t?.name === 'string' ? t.name.trim().slice(0, 36) : '';
    if (!clean || clean.length < 2) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueTopics.push({
      name: clean,
      category: t.category === 'hobby' ? 'hobby' : 'game',
    });
  }

  const toResearch: Array<{ name: string; category: 'game' | 'hobby' }> = [];
  for (const t of uniqueTopics.slice(0, 8)) {
    const builtIn = findBuiltInHobbyEntry(t.name);
    if (builtIn) {
      entries.push(builtIn);
      alreadyCovered.push(t.name);
      continue;
    }
    if (!params.forceRefresh) {
      const existingSynced = findSyncedHobbyEntry(t.name);
      if (existingSynced) {
        entries.push(existingSynced);
        alreadyCovered.push(t.name);
        continue;
      }
    }
    toResearch.push(t);
  }

  if (toResearch.length > 0) {
    const results = await Promise.allSettled(
      toResearch.map((t) =>
        researchSingleHobbyEntryLive({
          topicName: t.name,
          category: t.category,
          apiEngine: params.apiEngine,
        })
      )
    );

    const freshEntries: HobbyKnowledgeEntry[] = [];
    results.forEach((res, idx) => {
      const topic = toResearch[idx];
      if (res.status === 'fulfilled') {
        freshEntries.push(res.value.entry);
        entries.push(res.value.entry);
        newlySynced.push(topic.name);
        usedModel = res.value.usedModel;
        if (res.value.fallbackTriggered) fallbackTriggered = true;
      } else {
        failedTopics.push(topic.name);
      }
    });

    if (freshEntries.length > 0) {
      upsertSyncedHobbyEntries(freshEntries);
    }
  }

  return {
    entries,
    newlySynced,
    alreadyCovered,
    failedTopics,
    usedModel,
    fallbackTriggered,
  };
}

function createLiveHobbyResearcher(apiEngine?: ApiEngineId) {
  return async (
    topics: Array<{ name: string; category: 'game' | 'hobby' }>
  ): Promise<HobbyKnowledgeEntry[]> => {
    if (!topics.length) return [];
    const result = await syncHobbyKnowledgeLive({
      topics,
      apiEngine: apiEngine || 'auto',
      forceRefresh: false,
    });
    return result.entries.filter((e) => e.source === 'web_synced');
  };
}

const RANDOM_MBTI_POOL = [
  'INFP', 'ENFP', 'INFJ', 'ENFJ', 'INTJ', 'ENTP', 'ISFJ', 'ISFP', 'ESFJ', 'ISTP', 'ISTJ', 'ENTJ',
];

const RANDOM_OCCUPATION_POOL_BY_TARGET: Record<'female' | 'male', string[]> = {
  female: [
    '平面/品牌设计师', '独立游戏策划', '小学/中学语文老师', '医院药剂师/营养师',
    '宠物烘焙店主理人', '影视后期剪辑师', '互联网运营', '建筑/室内设计师',
    '外企财务分析', '高校在读研究生', '图书编辑', '咖啡店烘豆师',
  ],
  male: [
    '后端/全栈开发工程师', '独立游戏关卡策划', '工业/产品设计师', '三甲医院规培医生',
    '精酿/精品咖啡主理人', '影视声音/后期导演', '量化/数据分析师', '建筑/景观设计师',
    '中学物理老师', '高校工科在读博士', '新能源硬件工程师', '户外向导/体能教练',
  ],
};

const RANDOM_DIFFICULTY_POOL: Persona['difficulty'][] = ['温和友好', '中等真实', '高门槛慢热'];

const RANDOM_ENCOUNTER_SEEDS_BY_TARGET: Record<'female' | 'male', Record<TrainingStageId, string[]>> = {
  female: {
    stranger_approach: [
      '周末大型漫展的同人摊位旁，陌生女生包上挂着你最爱的游戏限定挂件，正在低头核对场刊地图，你们素不相识',
      '线下游戏展（核聚变/ChinaJoy）热门试玩区排着 40 分钟长队，斜前方独自逛展的陌生女生正看着大屏幕试玩画面发笑',
      '漫展场外休息区长椅边，刚拍完照的陌生女生正在整理相机和周边袋，旁边正好空着位置，你们没有任何联系方式',
      '周末商圈游戏主题快闪店或独立书店设定集架前，陌生女生正在两款周边之间犹豫挑选',
      '线下独立桌游市集体验区外，陌生女生刚围观完一局试玩正打算去买杯饮品歇口气',
    ],
    icebreaker: [
      '周末在同城Switch/桌游拼桌局里同队合作过，散场后互加了微信',
      '在B站/小红书同一款独立游戏攻略评论区聊得投机，刚加上好友',
      '朋友组五排开黑拉进来的女生，刚打完两把逆风翻盘局',
      '在线下动漫/游戏试玩展排队试玩时聊了几句，顺手加了联系方式',
      '在城市兴趣社群里看到彼此都养猫且爱玩主机游戏，刚通过好友申请',
    ],
    shared_interest: [
      '对方刚打完排位三连跪心情有点郁闷，发来一条带点吐槽的消息',
      '周末外面下大雨，两人都宅在家里打游戏或看番，她主动分享了一张照片',
      '一款你们都期待的新游戏刚出试玩版，她试玩完来找你交流感受',
      '工作/学习加班到晚上九点，她发消息感叹终于能喘口气玩半小时游戏',
    ],
    playful_spark: [
      '刚结束一局双人合作游戏语音，两人配合出奇默契，意犹未尽转到微信聊天',
      '她看到你朋友圈发的生活动态，用带点俏皮调侃的语气来私聊你',
      '对方突然半开玩笑地试探：“你平时跟女生聊天都这么有耐心吗？”',
      '你们连聊了一周，她主动提到最近觉得跟你说话比很多现充朋友都轻松',
    ],
    offline_date: [
      '周末临时放晴，她随口提到想去某家新开的独立咖啡馆/书店/游戏展看看',
      '原本约好线下见面，但对方临近周末突然提到公司可能要临时加半天班',
      '她发来一家评分很高的安静小馆子，说自己收藏好久一直没找到饭搭子',
      '线上聊到共同喜欢的电影/展览这周最后两天上映，出现绝佳邀约窗口',
    ],
    long_term_commitment: [
      '交往几个月后，她温和地提出最近你周末沉迷新游有点忽略两人相处时间',
      '聊到年底/明年计划，她认真询问你对同居、消费习惯和未来节奏的看法',
      '她朋友最近因为婚恋琐事吵架，她借机想听听你对长期伴侣分工的真实想法',
      '两人刚经历一次小小的约会迟到/误会，正在冷静下来沟通修复情绪',
    ],
  },
  male: {
    stranger_approach: [
      '周末漫展游戏官方展台旁，背着相机包的陌生男生正在翻看打卡集章册找展位，包上挂着同款游戏徽章',
      '线下游戏展热门试玩长队里，排在旁边的陌生男生正盯着大屏幕实机演示看得入神，你们素不相识',
      '美术馆游戏原画特展或独立书店设定集货架前，安静看画册的陌生男生礼貌地为你让出半步空间',
      '漫展户外休息区饮品摊旁，刚逛完同人区的陌生男生手里提着限定无料袋正在看手机地图',
      '周末桌游市集或电玩快闪店门口，陌生男生刚好也在挑同一款主机游戏的周边立牌',
    ],
    icebreaker: [
      '朋友拉的周末策略桌游/五排语音局里你们同组默契翻盘，散场后互加微信',
      '在独立游戏/影音摄影同好群里聊到同一款冷门神作，他主动加了你好友',
      '在线下城市徒步或漫展试玩区排队时聊得很投机，顺手交换了微信',
      '朋友饭局里认识的同城男生，散场后他发来一条礼貌又带点幽默的问候',
      '在豆瓣/小红书同城咖啡探店或游戏攻略帖下面聊得来，刚通过好友验证',
    ],
    shared_interest: [
      '他刚下班在地铁上发来吐槽，说今天改了八版需求急需打两局游戏回血',
      '周末下雨宅家，他发来一张自己煮的晚饭或新装好的桌面/模型照片',
      '你们共同关注的游戏刚发新预告，他第一时间甩来链接问你的看法',
      '刚打完一局超离谱的路人排位，他发来一条带点冷幽默的战绩吐槽',
    ],
    playful_spark: [
      '连着几晚一起连麦打双人游戏，挂断语音后他发来一条带点偏爱暗示的消息',
      '他看到你发的朋友圈照片，难得用俏皮调侃的语气来私聊你',
      '他半开玩笑地问你：“怎么感觉跟你聊天比跟哥们开黑还解压？”',
      '他路过一家你之前随口提过的甜品/书店，顺手拍了张照发给你',
    ],
    offline_date: [
      '周五中午他聊起周末难得不加班，随口提到想去一家评价很好的安静小馆/展览',
      '你们之前提过想一起去打卡某家独立咖啡馆或桌游吧，他顺势来试探你的周末安排',
      '原本约好的周末见面遇到突然下雨，他发消息跟你商量要不要改室内行程',
      '他拿到两张周末独立电影展/游戏音乐会的票，略带拘谨地问你有没有兴趣一起',
    ],
    long_term_commitment: [
      '交往几个月后，他最近项目上线经常加班或周末和哥们开黑，你们开始沟通陪伴节奏',
      '聊到未来一两年的工作规划与城市生活，他认真问你对长期关系的期待与底线',
      '昨晚因为一件生活小事起了小分歧，他冷静下来后主动发消息想好好聊聊',
      '他提到家里人最近在打听你们的进展，想确认你对见家长和未来节奏的真实想法',
    ],
  },
};

const RANDOM_TWIST_DECK_BY_TARGET: Record<'female' | 'male', Record<TrainingStageId, Omit<RandomEventTwist, 'id'>[]>> = {
  female: {
    stranger_approach: [
      {
        title: '同行好友催集合',
        category: '窗口机会',
        description: '你们刚聊了两句挺投机，她手机突然响了，同行闺蜜发语音喊她两分钟后去主舞台集合，时间窗口马上要关闭。',
        challengeGoal: '绝不挽留拖延耽误她，用一句话清爽赞美+低压力理由（如返图/联机）体面完成加微信并利落道别。',
      },
      {
        title: '陌生戒备轻试探',
        category: '试探推拉',
        description: '聊了两句后，她礼貌笑了笑但脚步微微往后退半步，笑着问：“你平时逛展也这么擅长跟陌生人搭话吗？”',
        challengeGoal: '不慌张辩解、不油腻吹嘘，用具体真诚的同好观察解释为什么开口，立刻卸掉她的“海王/推销”防备。',
      },
      {
        title: '要微信前轻微犹豫',
        category: '情绪考验',
        description: '气氛不错但毕竟才认识三分钟，她看着你略微迟疑地说：“嗯……我平时不太随便加陌生人微信诶。”',
        challengeGoal: '大方接住她的边界感，立刻给台阶降压（如“完全理解，不方便也没关系”或换低门槛的同好方式），反而最显绅士加分。',
      },
    ],
    icebreaker: [
      {
        title: '冷场回复考验',
        category: '节奏变化',
        description: '对方此刻有点忙或还在观察，突然只回了一句简短的“哈哈确实”加一个表情包，没有抛新问题。',
        challengeGoal: '不连环追问、不自乱阵脚，用轻松松弛的一句话化解尴尬或体面留白。',
      },
      {
        title: '游戏偏好反差',
        category: '情绪考验',
        description: '她突然坦白自己其实技术很菜、打联机经常拖后腿，有点怕被硬核男玩家嫌弃或说教。',
        challengeGoal: '立刻卸掉说教与胜负欲，给出松弛包容的情绪价值，让她感到安全。',
      },
      {
        title: '防备心小试探',
        category: '试探推拉',
        description: '她半开玩笑地问你是不是在群里见人就加好友、平时是不是很会撩女生。',
        challengeGoal: '不慌张辩解、不油腻吹嘘，用具体观察真诚回应为什么想认识她。',
      },
    ],
    shared_interest: [
      {
        title: '深夜情绪低谷',
        category: '情绪考验',
        description: '她突然聊起今天被领导/甲方否定，整个人特别丧，连最爱玩的游戏都提不起劲。',
        challengeGoal: '先共情接住她的委屈与疲惫，切忌一上来就讲大道理或急着给职场解决方案。',
      },
      {
        title: '延迟回复小插曲',
        category: '节奏变化',
        description: '她隔了三个小时才回消息，略带抱歉说刚才去忙别的事忘看手机了。',
        challengeGoal: '保持情绪稳定与大度松弛，不阴阳怪气追问去哪了，自然接续轻松话题。',
      },
      {
        title: '突发共同兴趣窗口',
        category: '窗口机会',
        description: '她随口提到自己其实一直想找人一起试试双人联机或线下桌游，但身边朋友都没空。',
        challengeGoal: '敏锐抓住这个窗口，顺势发出具体、轻松、零压迫感的小邀约。',
      },
    ],
    playful_spark: [
      {
        title: '朋友区边缘试探',
        category: '试探推拉',
        description: '她笑着说“跟你聊天感觉像多了个特别靠谱的好哥们”，测试你会不会顺着滑进纯友谊区。',
        challengeGoal: '既不急着沉重表白，也不顺着认领“好兄弟”，用幽默松弛的方式轻轻拉出男女张力。',
      },
      {
        title: '夸奖反测',
        category: '试探推拉',
        description: '她调侃道“你嘴这么甜，是不是平时看多了什么恋爱教程呀？”',
        challengeGoal: '用具体细节证明真诚，保持自信松弛而不陷入自证陷阱。',
      },
      {
        title: '意外脆弱分享',
        category: '情绪考验',
        description: '她罕见地收起玩笑语气，提到自己其实很怕遇到三分钟热度的人。',
        challengeGoal: '放慢调侃节奏，切换真诚稳重的语调给予可靠感，不空画大饼。',
      },
    ],
    offline_date: [
      {
        title: '临时改期突发状况',
        category: '节奏变化',
        description: '原本推进顺利的周末见面，她突然说家里/工作冒出急事，周六下午可能赶不过来。',
        challengeGoal: '体面给台阶、不显露失落施压，同时礼貌把重约时间的主动权留给对方观察互惠度。',
      },
      {
        title: '约会前天气突变',
        category: '窗口机会',
        description: '原本计划的户外散步遇到降温下雨，她发消息问明天还要不要出门。',
        challengeGoal: '展现靠谱的行动力，迅速给出 2 个轻松舒适的室内备选方案让她轻松选择。',
      },
      {
        title: '预算与边界试探',
        category: '现实分歧',
        description: '她礼貌提出第一次见面不用去太贵的餐厅，随便喝杯咖啡 AA 就好，怕欠人情。',
        challengeGoal: '尊重她的边界感与体面，用自然大方的方式化解客套压力。',
      },
    ],
    long_term_commitment: [
      {
        title: '游戏与陪伴冲突',
        category: '现实分歧',
        description: '她认真表达这周两次想跟你聊聊心事时，你都在打高难团本没法暂停，让她有点委屈。',
        challengeGoal: '先认可她的感受不急着辩护，共同商量出双方都舒服的“游戏时间与陪伴约定”。',
      },
      {
        title: '消费与生活习惯差异',
        category: '现实分歧',
        description: '她看到你打算升级一笔不小的电脑显卡/外设预算，温柔但认真地聊起未来攒钱与消费观。',
        challengeGoal: '不防御不逃避，坦诚沟通个人爱好预算边界与共同储蓄规划，建立长期信任。',
      },
      {
        title: '见家长与未来节奏',
        category: '窗口机会',
        description: '她提到父母最近在问她的感情状况，想确认你是不是认真奔着长期稳定甚至结婚去的。',
        challengeGoal: '给出清晰、稳重、诚实的态度和现实时间感，既不敷衍逃避也不冲动乱承诺。',
      },
    ],
  },
  male: {
    stranger_approach: [
      {
        title: '社恐男生突然卡壳',
        category: '节奏变化',
        description: '被女生主动搭话让他有点惊喜又紧张，他耳根微红只回了句“啊对、我也挺喜欢这个系列的”，说完紧张地搓了搓手里的周边袋。',
        challengeGoal: '轻松自然地替他接住话茬、抛一个具体好答的二选一细节，迅速卸下他的紧张局促。',
      },
      {
        title: '排队队伍突然加速',
        category: '窗口机会',
        description: '现场工作人员突然引导试玩队伍分流，你们马上要被分到不同的试玩批次，只剩十几秒告别时间。',
        challengeGoal: '顺势落落大方地抛出一句“待会儿散场交流下试玩感受/互发返图”，自然完成留联系方式。',
      },
      {
        title: '哥们路过起哄打断',
        category: '试探推拉',
        description: '他的两个同行哥们刚好买完水回来，看到你在和他聊天忍不住挤眉弄眼，他略显尴尬地想解释。',
        challengeGoal: '保持大方松弛、微笑轻巧圆场，不尴尬也不冷场，顺势给他留足体面和好印象。',
      },
    ],
    icebreaker: [
      {
        title: '直男式简短句号',
        category: '节奏变化',
        description: '他不太擅长微信延展话题，突然只回了一句很实在的“嗯嗯确实，那游戏优化还行”，把天聊到了句号。',
        challengeGoal: '不陷入自我怀疑或过度脑补，用轻松有趣的一个小钩子把球抛回去，同时观察他的后续投入度。',
      },
      {
        title: '攻略科普略上头',
        category: '情绪考验',
        description: '一聊到他擅长的游戏机制，他有点兴奋地连发几句专业参数分析，忘了问你的真实体验。',
        challengeGoal: '既不扫兴打断也不勉强附和，用俏皮温和的方式把话题拉回到两个人的共同体验与感受上。',
      },
      {
        title: '慢热客气试探',
        category: '试探推拉',
        description: '他略带拘谨地问你平时是不是经常和朋友组局，怕自己太安静聊起来显得无聊。',
        challengeGoal: '自然卸下他的拘谨感，用具体细节肯定他让人舒服的地方，建立平等轻松的对话节奏。',
      },
    ],
    shared_interest: [
      {
        title: '工作忙碌延迟回复',
        category: '节奏变化',
        description: '他隔了四个小时才回消息，简洁解释刚才一直在改线上故障/开会，现在才喘口气。',
        challengeGoal: '保持松弛稳定不内耗、不冷嘲热讽，既体谅他的忙碌，也自然展现自己精彩充实的日常。',
      },
      {
        title: '习惯给建议忘共情',
        category: '情绪考验',
        description: '你刚吐完槽，他下意识开启“解决问题模式”，认真列出123条理性建议，完全没先安慰你。',
        challengeGoal: '不用冷战或反讽，用温和带点撒娇/幽默的方式直接告诉他“我现在更需要你站我这边吐槽一下”。',
      },
      {
        title: '隐蔽邀约窗口',
        category: '窗口机会',
        description: '他随口提到周末有个挺有意思的游戏展/新开小馆子，但又怕打扰你没直接开口约。',
        challengeGoal: '自然大方地递出一个轻松的“可接球窗口”，看他是否顺势把邀约落地。',
      },
    ],
    playful_spark: [
      {
        title: '含糊搭子界限试探',
        category: '试探推拉',
        description: '他笑着夸你“打游戏配合真默契，感觉比我那帮哥们靠谱多了”，有点停在舒适区不敢往前迈一步。',
        challengeGoal: '不尴尬也不刻意讨好，用一句带点俏皮张力的回应轻轻打破“纯搭子”定位。',
      },
      {
        title: '嘴硬调侃反测',
        category: '试探推拉',
        description: '他故意开玩笑吐槽你刚才游戏里的迷之操作，想看你的反应。',
        challengeGoal: '松弛接梗并幽默反将一军，展现高自尊与灵动感，让互动张力瞬间拉满。',
      },
      {
        title: '难得流露脆弱面',
        category: '情绪考验',
        description: '平时挺稳重的他，今晚突然坦白最近工作压力大、其实很怕自己在感情里做得不够细心。',
        challengeGoal: '温柔接住他难得的坦诚，给出具体真诚的认可与安全感，拉近心灵距离。',
      },
    ],
    offline_date: [
      {
        title: '临时加班改期',
        category: '节奏变化',
        description: '原本约好的周六下午见面，他周五晚上很抱歉地说突发项目上线要加班，问能不能改到周日或下周。',
        challengeGoal: '大度体面不施压，同时清晰观察他是否主动给出具体替代方案来判断诚意。',
      },
      {
        title: '约会安排拿不准',
        category: '窗口机会',
        description: '他发来两三个风格完全不同的约会选项，略显紧张地问你喜欢哪一个、怕选得不合你心意。',
        challengeGoal: '别回“都行随便”，干脆愉快地选出你喜欢的方向并顺手夸一句他用心，让约会更松弛。',
      },
      {
        title: '买单与回请分寸',
        category: '现实分歧',
        description: '第一次见面聊得很开心，他坚持把晚餐买单了，不想让你花钱，但你也不想显得理所当然。',
        challengeGoal: '大方感谢他的心意，并用“那下一顿咖啡/甜品归我请”顺势自然埋下第二次见面钩子。',
      },
    ],
    long_term_commitment: [
      {
        title: '兄弟局与约会撞车',
        category: '现实分歧',
        description: '这周末原本没定死计划，他临时先答应了哥们约球/开黑，才想起来还没问你周末想不想一起出门。',
        challengeGoal: '不委屈隐忍也不指责翻旧账，清晰温和地表达你的期待并协商提前同步日程的默契。',
      },
      {
        title: '情绪冷处理倾向',
        category: '情绪考验',
        description: '两人拌了两句嘴后，他习惯性沉默说“我先冷静一会儿”，让你觉得像被冷暴力。',
        challengeGoal: '尊重他的冷静需要，同时温和明确地定下“冷静多久后回来好好聊”的安全边界。',
      },
      {
        title: '关系推进与未来规划',
        category: '窗口机会',
        description: '相处半年多很融洽，但聊起未来一年节奏时他话有点含糊，你想确认他是否奔着长期稳定走。',
        challengeGoal: '清醒坦诚地表达自己对长期关系的期待，不催婚施压也不委屈含糊，看清双向奔赴的诚意。',
      },
    ],
  },
};

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const ACG_NICKNAME_STYLE_SEEDS_BY_TARGET: Record<'female' | 'male', string[]> = {
  female: [
    '日系轻小说/意象物语系（风格参考：雾野星眠、栖月见鹿、白昼拾光、霜降听雨、汐音未眠，请原创不照抄）',
    '甜酷饮品/零食萌系（风格参考：半糖乌龙喵、莓果气泡水、芝士焗薯条、抹茶布丁菌、柑橘汽水糖，请原创不照抄）',
    '游戏玩家/像素赛博二次元系（风格参考：像素樱桃、零帧起手、存档点摸鱼、满命打工人、星穹摸鱼姬，请原创不照抄）',
    '梦幻星河/治愈日常系（风格参考：星轨邮差、月光补给站、晴空折纸、落日放映室、眠于银河边，请原创不照抄）',
    '日系短词/中英混搭ID系（风格参考：Kira不熬夜、Momo奶盖、Sora的猫、Neko半夏、Yuki在发呆，请原创不照抄）',
    '慵懒猫系/废萌吐槽日常系（风格参考：困困小橘、被窝封印中、今天也在摆烂喵、一只软糖猫、熬夜冠军酱，请原创不照抄）',
  ],
  male: [
    '轻小说/冷感意象系（风格参考：夜航星见、苍蓝残响、风起秋原、灰烬与白鸽、暮色巡游者，请原创不照抄）',
    '硬核游戏/操作梗二次元系（风格参考：残血不交闪、零度暴击、篝火存档中、单排渡劫人、无伤通关梦，请原创不照抄）',
    '佛系轻松/日常吐槽系（风格参考：冰美式续命侠、秋刀鱼与猫、凌晨两点吃面、摸鱼观测员、打野不迷路，请原创不照抄）',
    '赛博/科幻中二克制系（风格参考：量子可乐、失眠宇航员、信号塔观测、像素流浪汉、脉冲星07，请原创不照抄）',
    '日系短词/中英混搭ID系（风格参考：Kaze风见、Ren不加班、Zero冰美式、Sora夜游、Taki摸鱼中，请原创不照抄）',
    '温暖治愈/少年感物语系（风格参考：橘子汽水冰、晚风便利店、白日梦放映员、云端捡星星、旧书与晴空，请原创不照抄）',
  ],
};

const FALLBACK_ACG_NICKNAMES_BY_TARGET: Record<'female' | 'male', string[]> = {
  female: [
    '雾野星眠',
    '半糖乌龙喵',
    '像素樱桃',
    '月光补给站',
    '白昼拾光',
    '柑橘汽水糖',
    '存档点摸鱼',
    '晴空折纸',
    'Momo奶盖',
    '困困小橘',
    '落日放映室',
    '汐音未眠',
    '抹茶布丁菌',
    'Neko半夏',
    '星轨邮差',
    '被窝封印中',
  ],
  male: [
    '夜航星见',
    '篝火存档中',
    '失眠宇航员',
    '秋刀鱼与猫',
    '苍蓝残响',
    '量子可乐',
    '晚风便利店',
    '残血不交闪',
    'Kaze风见',
    '冰美式续命侠',
    '像素流浪汉',
    '风起秋原',
    '白日梦放映员',
    '零度暴击',
    'Sora夜游',
    '脉冲星07',
  ],
};

const COMMON_CN_SURNAMES = new Set(
  Array.from(
    '赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜戚谢邹喻柏水窦章苏潘葛范彭郎鲁韦昌马苗凤花方俞任袁柳鲍史唐费廉岑薛雷贺倪汤滕殷罗毕郝邬安常乐于时傅皮卞齐康伍余元卜顾孟平黄和穆萧尹姚邵湛汪祁毛禹狄米贝明臧计伏成戴谈宋茅庞熊纪舒屈项祝董梁杜阮蓝闵席季麻强贾路娄危江童颜郭梅盛林刁钟徐邱骆高夏蔡田樊胡凌霍虞万支柯管卢莫经房裘解应宗丁宣邓郁单杭洪包诸左石崔吉钮龚程邢滑裴陆荣翁荀羊惠甄曲家封芮储靳汲松井段富巫乌焦巴弓牧山谷车侯全班仰秋仲伊宫宁仇栾甘厉戎祖武符刘景詹束龙叶司韶黎薄印宿白怀蒲索咸籍赖卓屠蒙池乔阴胥苍双闻党翟谭贡劳姬申扶冉宰桑桂牛寿通边扈燕冀尚农温庄晏柴瞿阎连习艾鱼容向古易慎戈廖终居衡步都耿满弘匡国文寇广禄东欧沃利蔚越隆师巩聂晁勾敖冷辛阚简饶空曾沙养鞠须丰巢关相查荆红游竺权盖益'
  )
);

const ACG_NICKNAME_HINTS =
  /[a-zA-Z0-9_·\-喵酱菌姬侠王猫犬兔熊糖茶奶冰星月云雾风雪霜雨光梦夜空海汐樱桃橘莓柚柑橘汽水可乐像素存档暴击摸鱼摆烂熬夜发呆宇航便利放映补给邮差残响巡游折纸布丁乌龙芝士]/;

function ensureAcgNickname(rawName: string | undefined, targetGender: 'female' | 'male'): string {
  const cleaned = (rawName || '')
    .trim()
    .replace(/^["'“”《》【】\[\]\s]+|["'“”《》【】\[\]\s]+$/g, '')
    .slice(0, 14);

  if (!cleaned || cleaned.length < 2) {
    return pickRandom(FALLBACK_ACG_NICKNAMES_BY_TARGET[targetGender]);
  }

  // Reject standard 2-3 character Chinese real-world full names (surname + 1-2 CJK chars without ACG flavor)
  const isPureShortCjk = /^[\u4e00-\u9fa5]{2,3}$/.test(cleaned);
  if (isPureShortCjk && COMMON_CN_SURNAMES.has(cleaned[0]) && !ACG_NICKNAME_HINTS.test(cleaned)) {
    return pickRandom(FALLBACK_ACG_NICKNAMES_BY_TARGET[targetGender]);
  }

  return cleaned;
}

export async function generateRandomScenario(params: {
  mode: 'full_blindbox' | 'new_opening';
  userProfile: UserProfile;
  existingPersona?: Persona;
  stageId: TrainingStageId;
  stageName: string;
  activeScript?: {
    title: string;
    location: string;
    atmosphere: string;
    summary?: string;
    coachingTip?: string;
  } | null;
  previousOpening?: string;
  previousOpenings?: string[];
  intelItems: WebIntelItem[];
  apiEngine?: ApiEngineId;
  customHobbyKnowledge?: HobbyKnowledgeEntry[];
}): Promise<{
  persona?: Persona;
  stageId: TrainingStageId;
  context: string;
  firstMessage: string;
  moodLabel: string;
  scenarioTag: string;
  usedModel: string;
  fallbackTriggered: boolean;
}> {
  const intel = formatIntelContext(params.intelItems);
  const g = getGenderContext(params.userProfile);
  const seedPool = RANDOM_ENCOUNTER_SEEDS_BY_TARGET[g.targetGender];
  const encounterSeed = pickRandom(seedPool[params.stageId] ?? seedPool.icebreaker);

  const microAngle = pickRandom([
    '带着一点刚发生的小乌龙或哭笑不得的吐槽切入',
    '从当下正在做的一件具体小事随口聊起，不刻意找话题',
    '先丢出一个略带悬念、二选一或轻度反驳的小引子',
    '刚刚结束一段忙碌/疲惫时刻，情绪真实略微松懈或微丧',
    '因为看到了某个有趣的细节/物件/游戏瞬间突然想到对方',
    '略带克制或试探的简短开场，留白让对方决定怎么接球',
    '刚遇到一点小纠结（比如选吃什么/换什么装备/去哪坐），随口抛给对方拿主意',
    '带着一点轻度傲娇或玩笑式调侃切入，营造轻松推拉感',
    '突然被一个冷门细节/巧合戳中笑点，忍不住立马发消息分享',
    '刚经历完一个小翻车或小惊喜，情绪还热乎着直接开口',
    '用半截生活化碎碎念起头，像真的已经很熟或正好碰上一样自然',
    '假装正经地问一个有点反差感的小问题，试探对方会不会接梗',
  ]);

  const momentSeed = pickRandom([
    '刚下班/刚忙完一阵，正准备放松喘口气',
    '午后犯困摸鱼间隙，手边刚端起一杯饮品',
    '晚饭前后刚好有点空闲，顺手拿起手机',
    '深夜安静下来的时段，思绪比白天更松弛直接',
    '周末刚睡醒或刚出门吹风，节奏懒洋洋的',
    '刚结束一局游戏或刚刷完一条动态，余温还在',
  ]);

  if (params.mode === 'new_opening' && params.existingPersona) {
    const p = params.existingPersona;
    const scriptBlock = params.activeScript
      ? `【当前选中的情景剧本（必须在该剧本的世界观、地点与氛围内重新构思全新开场！）】
剧本名称：${params.activeScript.title}
场景地点：${params.activeScript.location}
氛围基调：${params.activeScript.atmosphere}
${params.activeScript.summary ? `剧本梗概：${params.activeScript.summary}` : ''}
${params.activeScript.coachingTip ? `演练重点：${params.activeScript.coachingTip}` : ''}
要求：请保留上述剧本的大场景与氛围，但**彻底随机重构一个全新的具体小插曲、随机时间点、全新情绪切入角度与第一句话**，绝不要复读任何固定开场模板或套路句式！`
      : `【自由演练随机情境种子（可自由发散融合）】
${encounterSeed}`;

    const mergedPrevOpenings = Array.from(
      new Set([
        ...(params.previousOpenings ?? []),
        ...(params.previousOpening ? [params.previousOpening] : []),
      ])
    )
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(-5);

    const avoidRepeatBlock =
      mergedPrevOpenings.length > 0
        ? `\n【严禁雷同（近期已出现过的开场白，本次必须彻底避开相同事件、关键词与句式结构）】\n${mergedPrevOpenings
            .map((line, i) => `${i + 1}. “${line}”`)
            .join('\n')}`
        : '';

    const verifiedHobbyContext = await buildVerifiedHobbyContext({
      personaGames: p.favoriteGames,
      personaInterests: p.otherInterests,
      userGames: params.userProfile.favoriteGames,
      userInterests: params.userProfile.otherHobbies,
      customKnowledgeEntries: params.customHobbyKnowledge,
      enableLiveLookup: true,
      liveResearchFn: createLiveHobbyResearcher(params.apiEngine),
    });

    const isStrangerApproach = params.stageId === 'stranger_approach';
    const maleProfileForOpening =
      isStrangerApproach && !g.isFemaleUser
        ? getMaleOfflineApproachProfile(p, {
            venueLabel: params.activeScript?.location,
            primaryGame: p.favoriteGames?.[0],
          })
        : null;
    const { rawText, usedModel, fallbackTriggered } = await generateWithEngine(
      params.apiEngine || 'auto',
      {
        contents: `请为以下模拟${g.targetRole}角色（${g.editionLabel}），在「${params.stageName}」中随机创作一个全新、真实、极具角色个人色彩的开场情境与${
          isStrangerApproach
            ? g.isFemaleUser
              ? `${g.targetPronoun}在线下活动现场自然且有礼貌的搭话开场（你们完全素不相识，尚未加微信，绝不要写成微信消息！）`
              : `${g.targetPronoun}在线下活动现场此刻可观察到的神态、动作与反应（严禁写成女生主动向用户搭话或自言自语抛问题！）`
            : `${g.targetPronoun}的第一条消息`
        }。
${
  isStrangerApproach
    ? g.isFemaleUser
      ? '\n【特别阶段 00 · 女生版规则】你们身处漫展、游戏展、快闪店或桌游聚会现场，完全素不相识。firstMessage 请写成括号内礼貌距离动作 + 男生自然、低压力、不油腻的一句现场搭话，供女生练习观察分寸与自然应对。\n'
      : `\n【特别阶段 00 · 男生版强制规则（结合性格标签）】现实中线下搭讪通常由男生先迈出第一步！因此 firstMessage **严禁让女生主动向用户搭话或开口说话**！请严格只用括号描写女生当下在漫展/展台/快闪店/聚会现场的自然动作、视线、专注状态或余光微反应，并鲜明体现她的主导性格标签「${maleProfileForOpening?.primaryTraitLabel}」（初始抗拒度 ${maleProfileForOpening?.initialResistance}% · ${maleProfileForOpening?.resistanceLevelLabel}，例如社恐会略紧绷低头避开眼神、御姐会从容淡定余光审视、阳光型会兴致勃勃拍展台），把开口的主动权完全留给男生用户！\n`
    : ''
}
${scriptBlock}
【本次随机时刻氛围】
${momentSeed}
【本次随机叙事切入角度】
${microAngle}${avoidRepeatBlock}

【角色设定（必须严格遵循该角色的说话指纹与性格）】
网名：${p.name}（${g.targetRole}，${p.age}岁，${p.city}，${p.occupation}，${p.mbti}，难度：${p.difficulty}）
常玩游戏：${p.favoriteGames.join('、')}
其他兴趣：${p.otherInterests.join('、')}
性格画像：${p.personalitySummary}
语言指纹与沟通特点：${p.communicationStyle}

【用户常玩游戏】
${(params.userProfile.favoriteGames ?? []).join('、')}

${verifiedHobbyContext}

【近期联网情报参考】
${intel.text}

请输出严格合法 JSON（严禁AI套话，不要每次都以“你好呀/刚看到你/你平时/今天…”开头；若提及游戏内容必须严格符合真实玩法，严禁把单机游戏写成排位开黑或编造不存在的剧情/NPC）：`,
        config: {
          temperature: 0.98,
          systemInstruction:
            '你是恋爱沟通模拟场景设计师。每次切换剧本都必须创造截然不同的新鲜开场切入点，高度贴合该角色独有的句长、标点、口癖与当下情绪，拒绝千篇一律的统一开场格式；所有涉及游戏或兴趣爱好的场景细节必须真实有效、严禁胡编设定或张冠李戴。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              scenarioTag: {
                type: Type.STRING,
                description: params.activeScript
                  ? `简短变体标签（8字以内，如：${params.activeScript.title.slice(0, 4)}·突发插曲）`
                  : '简短场景标题（8字以内，如：雨夜连跪吐槽）',
              },
              context: { type: Type.STRING, description: '1-2句清晰且有画面感的全新场景背景交代。' },
              firstMessage: {
                type: Type.STRING,
                description: '角色发出的第一条口语化消息（严格按角色沟通风格控制长短与语气，不要固定问候模板）。',
              },
              moodLabel: { type: Type.STRING, description: '对方当下情绪状态（4-6字）。' },
            },
            required: ['scenarioTag', 'context', 'firstMessage', 'moodLabel'],
          },
        },
      }
    );

    const parsed = JSON.parse(extractJsonBlock(rawText)) as {
      scenarioTag: string;
      context: string;
      firstMessage: string;
      moodLabel: string;
    };

    return {
      stageId: params.stageId,
      context: parsed.context,
      firstMessage: parsed.firstMessage,
      moodLabel: parsed.moodLabel || '随性开场',
      scenarioTag:
        parsed.scenarioTag ||
        (params.activeScript ? `${params.activeScript.title} · 新开场` : '随机开场'),
      usedModel,
      fallbackTriggered,
    };
  }

  // Full blindbox: generate a brand new realistic opposite-sex persona with ACG/anime-style online handle + UNIQUE openings for ALL 5 stages
  const randomMbti = pickRandom(RANDOM_MBTI_POOL);
  const randomOccupation = pickRandom(RANDOM_OCCUPATION_POOL_BY_TARGET[g.targetGender]);
  const randomDifficulty = pickRandom(RANDOM_DIFFICULTY_POOL);
  const nicknameStyleSeed = pickRandom(ACG_NICKNAME_STYLE_SEEDS_BY_TARGET[g.targetGender]);
  const speechArchetype = pickRandom([
    '短句惜字型：微信打字偏短（常6-16字），懒得打句号，不爱用感叹号和夸张语气词，熟之前略慢热克制，不习惯每句都反问对方',
    '碎碎念吐槽型：爱分享日常细节和槽点，语感鲜活带自然口语（如“笑死”“服了”“真的假的”“诶”），情绪外放，反感敷衍和说教',
    '毒舌逗趣型：自带轻度反讽和调侃欲，喜欢顺着话头轻轻怼一句再给台阶，不会一味顺从夸奖，看重对方接梗和松弛感',
    '温和细腻慢热型：措辞有分寸感和温度，会捕捉情绪细节但不主动查户口，对真诚分享走心回应，对急躁推进会委婉冷处理',
    '理性直球高效型：说话干脆利落有观点，少用废话和客套，喜欢有信息量的交流，观点不同时会直接坦率说出看法',
    '佛系随性歪楼型：松弛感极强、不端着，常顺手歪楼聊到夜宵/熬夜/游戏奇葩队友，回复节奏随性自然，有时只感叹不提问',
  ]);
  const ageOffset = g.isFemaleUser ? Math.floor(Math.random() * 5) - 1 : Math.floor(Math.random() * 5) - 2;
  const randomAge = Math.max(21, Math.min(35, (params.userProfile.age || 25) + ageOffset));

  const stageSeeds: Record<TrainingStageId, string> = {
    stranger_approach: pickRandom(seedPool.stranger_approach),
    icebreaker: pickRandom(seedPool.icebreaker),
    shared_interest: pickRandom(seedPool.shared_interest),
    playful_spark: pickRandom(seedPool.playful_spark),
    offline_date: pickRandom(seedPool.offline_date),
    long_term_commitment: pickRandom(seedPool.long_term_commitment),
  };

  const stageOpeningSchema = {
    type: Type.OBJECT,
    properties: {
      scenarioTag: { type: Type.STRING, description: '该阶段专属简短场景标题（8字以内）' },
      context: { type: Type.STRING, description: '该阶段独有的具体生活/游戏场景背景（1-2句，绝不套模板）' },
      firstMessage: {
        type: Type.STRING,
        description: `${g.targetPronoun}在该阶段发出的第一条消息（严格符合该角色语言指纹与句长，拒绝AI客套腔和固定问候格式）`,
      },
      moodLabel: { type: Type.STRING, description: '当下情绪标签（4-6字）' },
    },
    required: ['scenarioTag', 'context', 'firstMessage', 'moodLabel'],
  };

  const blindboxHobbyContext = await buildVerifiedHobbyContext({
    personaGames: params.userProfile.favoriteGames ?? [],
    personaInterests: params.userProfile.otherHobbies ?? [],
    userGames: params.userProfile.favoriteGames ?? [],
    userInterests: params.userProfile.otherHobbies ?? [],
    customKnowledgeEntries: params.customHobbyKnowledge,
    enableLiveLookup: true,
    liveResearchFn: createLiveHobbyResearcher(params.apiEngine),
  });

  const { rawText, usedModel, fallbackTriggered } = await generateWithEngine(
    params.apiEngine || 'auto',
    {
      contents: `请为当前${g.userRole}（${g.editionLabel}），随机盲盒生成一位**全新的、有血有肉、绝不脸谱化、绝不像AI助手**的${g.targetRole}同好模拟角色，并且为${g.targetPronoun}量身定制**全部 5 个情感阶段的差异化专属剧本开场**（每个阶段都必须贴合该角色的职业、游戏习惯、性格脾气与语言指纹，严禁使用统一套话模板！）。

【网名强制规则（最高优先级）】
- 角色的 name 字段**绝对不能使用现实中文姓名**（严禁生成“林小雨”“陈默”“周砚”“苏晚”“陆川”等任何姓氏+名字的真实人名！）。
- 必须生成符合**二次元 / ACG / 游戏同好圈风格**的自然原创网名（3–8个字符或中英短词混搭，有网感、自然好记、贴合${g.targetRole}气质与兴趣，不要土味火星文或特殊乱码符号）。
- 本次抽取的二次元网名风格方向：${nicknameStyleSeed}

【随机抽取的角色底色与语言指纹种子】
角色性别：${g.targetRole}
参考年龄：${randomAge}岁
参考城市：${params.userProfile.city}
参考职业：${randomOccupation}
参考MBTI：${randomMbti}
沟通难度：${randomDifficulty}
专属语言指纹原型：${speechArchetype}

【六个阶段各自的随机情境灵感种子（请结合该角色背景自然改写，不要生搬硬套；如果角色玩的是单机游戏，请把开黑/排位种子改写成符合该游戏真实玩法的单机/同好场景）】
- stranger_approach（特别阶段00·线下陌生搭讪，你们完全素不相识，绝非微信消息；${
    g.isFemaleUser
      ? '女生版：请写成男生在线下现场保持安全距离、礼貌自然的一句简短搭话开场'
      : '男生版：严禁女生主动向用户搭话！firstMessage 必须只用括号描写女生此刻在现场可观察到的神态、动作与反应，等待男生主动破冰'
  }）：${stageSeeds.stranger_approach}
- icebreaker（阶段一·同好破冰）：${stageSeeds.icebreaker}
- shared_interest（阶段二·共鸣升温）：${stageSeeds.shared_interest}
- playful_spark（阶段三·暧昧推拉）：${stageSeeds.playful_spark}
- offline_date（阶段四·约见落地）：${stageSeeds.offline_date}
- long_term_commitment（阶段五·长期磨合）：${stageSeeds.long_term_commitment}

【用户背景参考（让角色与用户有1-2个游戏或生活交集，但保留${g.targetPronoun}自己独特的个性和小脾气）】
${formatUserProfilePrompt(params.userProfile)}

${blindboxHobbyContext}

【最新联网热点参考】
${intel.text}

请严格输出 JSON，包含完整角色档案及全部 5 个阶段的专属开场 stageOpenings。其中 name 必须是二次元风格网名（严禁真实姓名），communicationStyle 必须明确写清该角色的【典型句长、标点习惯、高频口癖、回复节奏与是否爱反问】，所有游戏名与玩法描述必须真实存在、不无中生有。`,
      config: {
        temperature: 0.92,
        systemInstruction: `你是模拟恋爱沟通训练平台的角色与场景设计师。生成的${g.targetRole}角色必须像现实生活中混游戏圈/二次元同好群的真实普通${g.targetCasual}：**角色名称必须使用有网感、好记、符合二次元/ACG审美的原创网名，绝对禁止使用现实中文姓名**（严禁姓氏+名字，也避免用${g.excludePresetNames}）；有鲜明且彼此截然不同的微信说话指纹（句长、标点、口癖、情绪表达）、有真实生活烦恼和审美偏好、既有加分点也有明确的沟通雷区；且 5 个阶段的开场必须各具独立剧情与独特句式，所有提及的游戏与兴趣背景必须真实有效、严禁编造虚假玩法。`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: {
              type: Type.STRING,
              description: `原创的二次元/ACG游戏圈风格${g.targetRole}网名（3-8字或中英混搭短ID，绝对禁止真实中文姓名，勿与${g.excludePresetNames}重复）。`,
            },
            age: { type: Type.INTEGER },
            city: { type: Type.STRING },
            occupation: { type: Type.STRING },
            mbti: { type: Type.STRING },
            favoriteGames: { type: Type.ARRAY, items: { type: Type.STRING } },
            otherInterests: { type: Type.ARRAY, items: { type: Type.STRING } },
            personalitySummary: { type: Type.STRING },
            communicationStyle: {
              type: Type.STRING,
              description: '必须明确包含该角色独有的微信句长、标点习惯、口头禅/口癖、吐槽方式与反问频率。',
            },
            turnOns: { type: Type.ARRAY, items: { type: Type.STRING } },
            turnOffs: { type: Type.ARRAY, items: { type: Type.STRING } },
            relationshipExpectation: { type: Type.STRING },
            personalityTraits: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                '为该角色挑选 2-3 个最贴合的性格标签 ID（仅限：tsundere、yujie、socially_anxious、esports_straight、warm_healer、witty_banter、slow_burn、sunshine_extrovert、rational_geek、clingy_soft）。',
            },
            stageOpenings: {
              type: Type.OBJECT,
              description: '为全部 6 个阶段（含特别阶段00线下陌生搭讪与01-05阶段）量身定制的独立开场情境与第一条消息。',
              properties: {
                stranger_approach: stageOpeningSchema,
                icebreaker: stageOpeningSchema,
                shared_interest: stageOpeningSchema,
                playful_spark: stageOpeningSchema,
                offline_date: stageOpeningSchema,
                long_term_commitment: stageOpeningSchema,
              },
              required: [
                'stranger_approach',
                'icebreaker',
                'shared_interest',
                'playful_spark',
                'offline_date',
                'long_term_commitment',
              ],
            },
          },
          required: [
            'name',
            'age',
            'city',
            'occupation',
            'mbti',
            'favoriteGames',
            'otherInterests',
            'personalitySummary',
            'communicationStyle',
            'turnOns',
            'turnOffs',
            'relationshipExpectation',
            'stageOpenings',
          ],
        },
      },
    }
  );

  interface StageOpeningItem {
    scenarioTag?: string;
    context?: string;
    firstMessage?: string;
    moodLabel?: string;
  }

  const parsed = JSON.parse(extractJsonBlock(rawText)) as {
    name: string;
    age: number;
    city: string;
    occupation: string;
    mbti: string;
    favoriteGames: string[];
    otherInterests: string[];
    personalitySummary: string;
    communicationStyle: string;
    turnOns: string[];
    turnOffs: string[];
    relationshipExpectation: string;
    personalityTraits?: string[];
    scenarioTag?: string;
    context?: string;
    firstMessage?: string;
    moodLabel?: string;
    stageOpenings?: Partial<Record<TrainingStageId, StageOpeningItem>>;
  };

  const acgNickname = ensureAcgNickname(parsed.name, g.targetGender);
  const firstGame = parsed.favoriteGames?.[0] || '最近一起玩的游戏';
  const stageFallbackOpening = (
    sid: TrainingStageId,
    defaultCtx: string,
    defaultMsg: string
  ): { context: string; firstMessage: string } => {
    const item = parsed.stageOpenings?.[sid];
    if (item?.context && item?.firstMessage) {
      return { context: item.context, firstMessage: item.firstMessage };
    }
    if (sid === params.stageId && parsed.context && parsed.firstMessage) {
      return { context: parsed.context, firstMessage: parsed.firstMessage };
    }
    return { context: defaultCtx, firstMessage: defaultMsg };
  };

  const defaultOpenings: Record<TrainingStageId, { context: string; firstMessage: string }> = {
    stranger_approach: stageFallbackOpening(
      'stranger_approach',
      `【线下漫展 · 陌生初遇】周末游戏与动漫展的《${firstGame}》周边展台外，你偶遇了素不相识的「${acgNickname}」，对方包上挂着同款游戏徽章，你们没有任何联系方式。`,
      `（低头看了眼手里的漫展地图又抬头看了眼排起长龙的试玩区，轻声嘀咕）早知道热门摊位这么多人，真该一开门就先冲这边……`
    ),
    icebreaker: stageFallbackOpening(
      'icebreaker',
      `你在同好圈子里刷到「${acgNickname}」刚发的《${firstGame}》截图，顺手加上了好友。`,
      `刚通过，你也玩《${firstGame}》？我刚打完一把手还抖着`
    ),
    shared_interest: stageFallbackOpening(
      'shared_interest',
      `加好友一周，平时常互相吐槽${parsed.occupation || '工作'}日常和《${firstGame}》。`,
      `今天被工作折腾麻了，晚点想开把《${firstGame}》回回血`
    ),
    playful_spark: stageFallbackOpening(
      'playful_spark',
      `连着聊了好几天，双方已经熟悉彼此的梗与节奏，互动开始有了轻度拉扯感。`,
      `怎么每次我刚准备偷懒，你消息就卡点蹦出来，安监控了？`
    ),
    offline_date: stageFallbackOpening(
      'offline_date',
      `线上默契很足，周末临近，「${acgNickname}」随口提到了出门散心的念头。`,
      `周末不想继续在屋里长蘑菇了，准备去城里找家安静点的店待一下午`
    ),
    long_term_commitment: stageFallbackOpening(
      'long_term_commitment',
      `确定关系相处一段时间后，双方在一次放松的夜聊里谈到了未来的相处习惯。`,
      `其实我一直觉得咱俩步调挺合的，不过偶尔也会想，以后忙起来各自需要独处空间怎么平衡`
    ),
  };

  const activeStageGen = parsed.stageOpenings?.[params.stageId];
  const activeOpening = defaultOpenings[params.stageId];

  const newPersona: Persona = {
    id: `blindbox-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    gender: g.targetGender,
    name: acgNickname,
    age: parsed.age || randomAge,
    city: parsed.city || params.userProfile.city,
    occupation: parsed.occupation || randomOccupation,
    mbti: parsed.mbti || randomMbti,
    avatarUrl: '',
    favoriteGames: parsed.favoriteGames?.length ? parsed.favoriteGames : [firstGame],
    otherInterests: parsed.otherInterests?.length ? parsed.otherInterests : ['咖啡', '电影'],
    personalitySummary: parsed.personalitySummary,
    communicationStyle: parsed.communicationStyle,
    turnOns: parsed.turnOns?.length ? parsed.turnOns : ['情绪稳定', '真诚尊重'],
    turnOffs: parsed.turnOffs?.length
      ? parsed.turnOffs
      : g.isFemaleUser
      ? ['冷战猜心思', '敷衍应付']
      : ['直男说教', '查户口'],
    relationshipExpectation: parsed.relationshipExpectation,
    difficulty: randomDifficulty,
    isCustom: true,
    defaultOpenings,
  };
  const explicitBlindboxTraits = sanitizeTraitIds(parsed.personalityTraits, 3);
  newPersona.personalityTraits =
    explicitBlindboxTraits.length > 0 ? explicitBlindboxTraits : inferTraitsFromPersona(newPersona);

  return {
    persona: newPersona,
    stageId: params.stageId,
    context: activeOpening.context,
    firstMessage: activeOpening.firstMessage,
    moodLabel: activeStageGen?.moodLabel || parsed.moodLabel || '盲盒初见',
    scenarioTag: activeStageGen?.scenarioTag || parsed.scenarioTag || '随机盲盒',
    usedModel,
    fallbackTriggered,
  };
}

export async function triggerRandomEvent(params: {
  userProfile: UserProfile;
  persona: Persona;
  stageId: TrainingStageId;
  stageName: string;
  history: ChatMessage[];
  usedTwistTitles?: string[];
  apiEngine?: ApiEngineId;
  customHobbyKnowledge?: HobbyKnowledgeEntry[];
}): Promise<{
  twist: RandomEventTwist;
  personaMessage: string;
  innerThought: string;
  moodLabel: string;
  usedModel: string;
  fallbackTriggered: boolean;
}> {
  const g = getGenderContext(params.userProfile);
  const deckByStage = RANDOM_TWIST_DECK_BY_TARGET[g.targetGender];
  const deck = deckByStage[params.stageId] ?? deckByStage.icebreaker;
  const unused = deck.filter((t) => !(params.usedTwistTitles ?? []).includes(t.title));
  const picked = pickRandom(unused.length > 0 ? unused : deck);

  const historyText = params.history
    .slice(-8)
    .map((m) =>
      m.role === 'system'
        ? `[背景] ${m.text}`
        : m.role === 'user'
        ? `${params.userProfile.nickname}：${m.text}`
        : `${params.persona.name}：${m.text}`
    )
    .join('\n');

  const twistHobbyContext = await buildVerifiedHobbyContext({
    personaGames: params.persona.favoriteGames,
    personaInterests: params.persona.otherInterests,
    userGames: params.userProfile.favoriteGames,
    userInterests: params.userProfile.otherHobbies,
    historySnippet: historyText.slice(-500),
    customKnowledgeEntries: params.customHobbyKnowledge,
    enableLiveLookup: true,
    liveResearchFn: createLiveHobbyResearcher(params.apiEngine),
  });

  const { rawText, usedModel, fallbackTriggered } = await generateWithEngine(
    params.apiEngine || 'auto',
    {
      contents: `当前模拟聊天进入了一个【随机突发事件考验】（${g.editionLabel}）。请严格代入${g.targetRole}角色「${params.persona.name}」，把下面的突发事件自然无缝地融入${g.targetPronoun}下一句发给用户的微信消息里（不要出戏，不要说明这是考验）。

【突发事件卡】
事件名称：${picked.title}（${picked.category}）
事件设定：${picked.description}

【角色画像】
${params.persona.name}（${g.targetRole}，${params.persona.age}岁，${params.persona.occupation}，${params.persona.mbti}）
性格：${params.persona.personalitySummary}
喜欢的游戏：${params.persona.favoriteGames.join('、')}

【当前阶段】
${params.stageName}

【最近聊天记录】
${historyText}

${twistHobbyContext}

请严格输出 JSON：`,
      config: {
        systemInstruction: `你是拟真${g.targetRole}聊天模拟器。请用自然口语化的微信风格（1-3句）把突发事件演出来，同时写出${g.targetPronoun}此刻真实的内心OS（${g.personaPerspective}）与情绪状态；涉及游戏与兴趣内容必须真实有效、不得胡编乱造。`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            personaMessage: { type: Type.STRING, description: '角色自然发出的带突发状况的微信消息（1-3句）。' },
            innerThought: { type: Type.STRING, description: `角色此刻真实的内心想法（1-2句，${g.personaPerspective}）。` },
            moodLabel: { type: Type.STRING, description: '情绪标签（4-6字）。' },
          },
          required: ['personaMessage', 'innerThought', 'moodLabel'],
        },
      },
    }
  );

  const parsed = JSON.parse(extractJsonBlock(rawText)) as {
    personaMessage: string;
    innerThought: string;
    moodLabel: string;
  };

  return {
    twist: {
      id: `twist-${Date.now()}`,
      ...picked,
    },
    personaMessage: parsed.personaMessage,
    innerThought: parsed.innerThought,
    moodLabel: parsed.moodLabel || picked.category,
    usedModel,
    fallbackTriggered,
  };
}
