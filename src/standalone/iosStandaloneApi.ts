import { EMBEDDED_SKILL_DOCS } from 'virtual:embedded-goutoujunshi';
import {
  buildVerifiedHobbyContext,
  clearLiveFactCache,
  findBuiltInHobbyEntry,
  findSyncedHobbyEntry,
  getKnowledgeBaseCatalog,
  upsertSyncedHobbyEntries,
} from '../../server/hobbyFactBase';
import { getToneStyleOption } from '../data/presets';
import type {
  ApiEngineId,
  ChatMessage,
  CoachAnalysis,
  CompatProviderPreset,
  EngineOptionInfo,
  EngineTestResult,
  HobbyKnowledgeEntry,
  HobbyKnowledgeModeType,
  LiveModelCatalogResult,
  ModelCatalogTarget,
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
  UserProfile,
  WebIntelItem,
} from '../types/training';

export type IosConnectionMode = 'direct' | 'lan_proxy';
export type IosDirectProviderId =
  | 'deepseek'
  | 'gemini'
  | 'openrouter'
  | 'siliconflow'
  | 'openai'
  | 'custom';

export interface IosDirectProviderPreset {
  id: IosDirectProviderId;
  label: string;
  corsNote: string;
  defaultBaseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  protocol: 'openai' | 'gemini';
}

export const IOS_DIRECT_PROVIDER_PRESETS: IosDirectProviderPreset[] = [
  {
    id: 'deepseek',
    label: 'DeepSeek 官方（推荐）',
    corsNote: '支持 iOS 浏览器直连 · 性价比高',
    defaultBaseUrl: 'https://api.deepseek.com',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    protocol: 'openai',
  },
  {
    id: 'gemini',
    label: 'Google Gemini 官方',
    corsNote: '支持 iOS 浏览器直连 · 支持联网搜索',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    protocol: 'gemini',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter（多模型聚合）',
    corsNote: '完美支持浏览器 CORS · 可用 Claude/GPT/Gemini',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'deepseek/deepseek-chat-v3-0324',
    suggestedModels: [
      'deepseek/deepseek-chat-v3-0324',
      'openai/gpt-4o-mini',
      'anthropic/claude-3.5-sonnet',
      'google/gemini-2.5-flash',
    ],
    protocol: 'openai',
  },
  {
    id: 'siliconflow',
    label: '硅基流动 SiliconFlow',
    corsNote: '国内直连友好 · 支持浏览器跨域',
    defaultBaseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'deepseek-ai/DeepSeek-V3',
    suggestedModels: [
      'deepseek-ai/DeepSeek-V3',
      'deepseek-ai/DeepSeek-R1',
      'Qwen/Qwen2.5-72B-Instruct',
    ],
    protocol: 'openai',
  },
  {
    id: 'openai',
    label: 'OpenAI 官方',
    corsNote: '需网络可达 · 支持浏览器直连',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1'],
    protocol: 'openai',
  },
  {
    id: 'custom',
    label: '自定义 OpenAI 兼容端点',
    corsNote: '需目标接口已开启 CORS 跨域头',
    defaultBaseUrl: '',
    defaultModel: '',
    suggestedModels: [],
    protocol: 'openai',
  },
];

export interface IosStandaloneConfig {
  mode: IosConnectionMode;
  providerId: IosDirectProviderId;
  apiKey: string; // Kept strictly in JS memory, never persisted to disk/localStorage
  baseUrl: string;
  model: string;
  lanServerUrl: string;
}

const IOS_PREF_STORAGE_KEY = 'tongpin_ios_offline_nonsecret_prefs_v1';

function loadNonSecretPrefs(): Partial<IosStandaloneConfig> {
  try {
    const raw = window.localStorage.getItem(IOS_PREF_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      mode: parsed.mode === 'lan_proxy' ? 'lan_proxy' : 'direct',
      providerId: IOS_DIRECT_PROVIDER_PRESETS.some((p) => p.id === parsed.providerId)
        ? (parsed.providerId as IosDirectProviderId)
        : 'deepseek',
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : undefined,
      model: typeof parsed.model === 'string' ? parsed.model : undefined,
      lanServerUrl: typeof parsed.lanServerUrl === 'string' ? parsed.lanServerUrl : '',
    };
  } catch {
    return {};
  }
}

function saveNonSecretPrefs(cfg: IosStandaloneConfig): void {
  try {
    window.localStorage.setItem(
      IOS_PREF_STORAGE_KEY,
      JSON.stringify({
        mode: cfg.mode,
        providerId: cfg.providerId,
        baseUrl: cfg.baseUrl,
        model: cfg.model,
        lanServerUrl: cfg.lanServerUrl,
      })
    );
  } catch {
    // Ignore storage errors in restricted iOS QuickLook WebViews
  }
}

const initialPrefs = loadNonSecretPrefs();
const initialPreset =
  IOS_DIRECT_PROVIDER_PRESETS.find((p) => p.id === (initialPrefs.providerId || 'deepseek')) ||
  IOS_DIRECT_PROVIDER_PRESETS[0];

let standaloneConfig: IosStandaloneConfig = {
  mode: initialPrefs.mode || 'direct',
  providerId: initialPreset.id,
  apiKey: '',
  baseUrl: initialPrefs.baseUrl || initialPreset.defaultBaseUrl,
  model: initialPrefs.model || initialPreset.defaultModel,
  lanServerUrl: initialPrefs.lanServerUrl || '',
};

let runtimeApiConfig: RuntimeApiConfig = {
  defaultEngine: 'auto',
  deepseekFlashModel: 'deepseek-chat',
  deepseekProModel: 'deepseek-reasoner',
  compatProviderId: 'env',
  compatModel: standaloneConfig.model,
  requestTimeoutMs: 45000,
  maxRetries: 2,
  enableAutoFailover: true,
};

const listeners = new Set<() => void>();

export function subscribeIosConfig(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function notifyConfigChanged(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getIosStandaloneConfig(): IosStandaloneConfig {
  return { ...standaloneConfig };
}

export function updateIosStandaloneConfig(partial: Partial<IosStandaloneConfig>): IosStandaloneConfig {
  standaloneConfig = {
    ...standaloneConfig,
    ...partial,
  };
  saveNonSecretPrefs(standaloneConfig);
  notifyConfigChanged();
  return getIosStandaloneConfig();
}

export function clearIosApiKeyFromMemory(): void {
  standaloneConfig = { ...standaloneConfig, apiKey: '' };
  notifyConfigChanged();
}

const COMPAT_PROVIDER_PRESETS: CompatProviderPreset[] = [
  {
    id: 'env',
    label: 'iOS 离线直连配置',
    baseUrl: '',
    recommendedModels: ['deepseek-chat', 'gemini-2.5-flash', 'gpt-4o-mini'],
    description: '使用顶部「iOS 离线连接设置」中填入的通道与内存密钥',
  },
  {
    id: 'openai',
    label: 'ChatGPT (OpenAI)',
    baseUrl: 'https://api.openai.com/v1',
    recommendedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1'],
    description: 'OpenAI 官方接口',
  },
  {
    id: 'anthropic',
    label: 'Claude (经 OpenRouter)',
    baseUrl: 'https://openrouter.ai/api/v1',
    recommendedModels: ['anthropic/claude-3.5-sonnet'],
    description: '建议通过 OpenRouter 跨域直连 Claude',
  },
  {
    id: 'doubao',
    label: '豆包 (火山方舟)',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    recommendedModels: ['doubao-seed-1-6-250615'],
    description: '部分区域接口可能受浏览器 CORS 限制，若拦截请切电脑局域网模式',
  },
];

const STAGE_SKILL_ROUTING: Record<TrainingStageId, string[]> = {
  icebreaker: [
    'SKILL.md',
    'references/knowledge/06-吸引约会与关系启动.md',
    'references/practical/实战话术编排器：从一句回复到后续分支.md',
  ],
  shared_interest: [
    'SKILL.md',
    'references/practical/为他人提供情绪价值：温暖且有效的回应指南.md',
    'references/practical/巧妙接话技巧：让沟通更流畅的实用指南.md',
  ],
  playful_spark: [
    'SKILL.md',
    'references/practical/场景感、松弛感与社交校准：从接话到关系推进.md',
    'references/practical/万能夸人的话术技巧：真诚认可的实用指南.md',
  ],
  offline_date: [
    'SKILL.md',
    'references/practical/主动表达、第一次见面与自然接触.md',
    'references/practical/实战话术编排器：从一句回复到后续分支.md',
  ],
  long_term_commitment: [
    'SKILL.md',
    'references/knowledge/07-沟通冲突与修复.md',
    'references/knowledge/11-婚姻家庭与生命周期.md',
  ],
};

function findEmbeddedDoc(relPath: string) {
  return EMBEDDED_SKILL_DOCS.find((d) => d.path === relPath) || null;
}

function loadEmbeddedStageSkillContext(
  stageId: TrainingStageId,
  extraPaths?: string[]
): { contextText: string; loadedDocTitles: string[] } {
  const defaultPaths = STAGE_SKILL_ROUTING[stageId] ?? STAGE_SKILL_ROUTING.icebreaker;
  const merged = Array.from(new Set([...defaultPaths, ...(extraPaths ?? []).slice(0, 2)]));
  const sections: string[] = [];
  const loadedDocTitles: string[] = [];
  for (const p of merged) {
    const doc = findEmbeddedDoc(p);
    if (!doc) continue;
    loadedDocTitles.push(doc.title);
    const trimmed = doc.content.length > 2200 ? `${doc.content.slice(0, 2200)}\n...(已截断保留核心段)` : doc.content;
    sections.push(`=== [goutoujunshi 知识包: ${doc.title}] ===\n${trimmed}`);
  }
  return { contextText: sections.join('\n\n'), loadedDocTitles };
}

function extractJsonBlock(rawText: string): string {
  const trimmed = (rawText || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function getActiveProtocol(): 'openai' | 'gemini' {
  const preset = IOS_DIRECT_PROVIDER_PRESETS.find((p) => p.id === standaloneConfig.providerId);
  return preset?.protocol || 'openai';
}

function getActiveModelLabel(): string {
  const preset = IOS_DIRECT_PROVIDER_PRESETS.find((p) => p.id === standaloneConfig.providerId);
  return standaloneConfig.model.trim() || preset?.defaultModel || 'deepseek-chat';
}

function getActiveBaseUrl(): string {
  const preset = IOS_DIRECT_PROVIDER_PRESETS.find((p) => p.id === standaloneConfig.providerId);
  return (standaloneConfig.baseUrl.trim() || preset?.defaultBaseUrl || '').replace(/\/+$/, '');
}

function buildEngineStatusPayload() {
  const hasKey = Boolean(standaloneConfig.apiKey.trim());
  const protocol = getActiveProtocol();
  const activeModel = getActiveModelLabel();
  const preset = IOS_DIRECT_PROVIDER_PRESETS.find((p) => p.id === standaloneConfig.providerId);
  const isDeepSeek = standaloneConfig.providerId === 'deepseek';
  const isGemini = protocol === 'gemini';

  const engines: EngineOptionInfo[] = [
    {
      id: 'auto',
      label: hasKey ? `iOS 直连 (${preset?.label.split(' ')[0] || '自定义'})` : 'iOS 离线直连（待填密钥）',
      modelName: activeModel,
      description: hasKey
        ? `当前由 iOS 浏览器直接请求 ${preset?.label || '自定义接口'} (${activeModel})`
        : '点击顶部「连接设置」填入 API Key（仅存页面内存），或切换至电脑局域网地址即可开始对话',
      available: hasKey,
      supportsWebSearch: isGemini,
      supportsVideoGeneration: false,
      setupHint: hasKey ? undefined : '点击页面顶部「iOS 离线版 · 连接设置」填入 API Key 后立即启用。',
    },
    {
      id: 'deepseek-flash',
      label: 'DeepSeek 直连',
      modelName: isDeepSeek ? activeModel : 'deepseek-chat',
      description: '支持 iOS Safari 浏览器直接跨域请求',
      available: hasKey && isDeepSeek,
      supportsWebSearch: false,
      supportsVideoGeneration: false,
    },
    {
      id: 'deepseek-v4-pro',
      label: 'DeepSeek 深度推理',
      modelName: 'deepseek-reasoner',
      description: '深度思考模型',
      available: hasKey && isDeepSeek,
      supportsWebSearch: false,
      supportsVideoGeneration: false,
    },
    {
      id: 'gemini-4-hydrogen',
      label: 'Gemini 直连',
      modelName: isGemini ? activeModel : 'gemini-2.5-flash',
      description: '支持 Google Search 联网搜索与浏览器直连',
      available: hasKey && isGemini,
      supportsWebSearch: true,
      supportsVideoGeneration: false,
    },
    {
      id: 'gemini-3.1-flash-lite',
      label: 'Gemini 极速',
      modelName: 'gemini-2.0-flash',
      description: '低延迟极速通道',
      available: hasKey && isGemini,
      supportsWebSearch: true,
      supportsVideoGeneration: false,
    },
    {
      id: 'openai-compat',
      label: preset && !isDeepSeek && !isGemini ? preset.label : 'OpenAI 兼容直连',
      modelName: activeModel,
      description: 'OpenRouter / 硅基流动 / OpenAI / 自定义 CORS 兼容端点',
      available: hasKey && !isDeepSeek && !isGemini,
      supportsWebSearch: false,
      supportsVideoGeneration: false,
    },
  ];

  const secretStatus: ServerSecretStatus = {
    geminiKeyConfigured: hasKey && isGemini,
    deepseekKeyConfigured: hasKey && isDeepSeek,
    deepseekBaseUrlHost: 'api.deepseek.com',
    openaiCompatKeyConfigured: hasKey && !isDeepSeek && !isGemini,
    openaiCompatEnvBaseUrlHost: (() => {
      try {
        return new URL(getActiveBaseUrl()).host;
      } catch {
        return null;
      }
    })(),
    openaiCompatEnvModel: activeModel,
  };

  return {
    engines,
    defaultEngine: runtimeApiConfig.defaultEngine,
    runtimeConfig: runtimeApiConfig,
    secretStatus,
    providerPresets: COMPAT_PROVIDER_PRESETS,
  };
}

async function callDirectLlmJson(
  rawFetch: typeof window.fetch,
  params: {
    systemInstruction: string;
    userPrompt: string;
    enableGeminiSearch?: boolean;
  }
): Promise<{ rawText: string; usedModel: string; sources?: { title: string; uri: string }[] }> {
  const apiKey = standaloneConfig.apiKey.trim();
  if (!apiKey) {
    throw new Error(
      '尚未填写 API Key。请点击页面顶部「连接设置」填入 DeepSeek / Gemini / OpenRouter 密钥（仅存内存，关闭即清除），或切换到电脑局域网后端地址。'
    );
  }

  const protocol = getActiveProtocol();
  const baseUrl = getActiveBaseUrl();
  const model = getActiveModelLabel();
  if (!baseUrl || !model) {
    throw new Error('请在顶部「连接设置」中补全接口地址（Base URL）和模型名称。');
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), runtimeApiConfig.requestTimeoutMs || 45000);

  try {
    if (protocol === 'gemini') {
      const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const body: Record<string, unknown> = {
        systemInstruction: { parts: [{ text: params.systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: params.userPrompt }] }],
        generationConfig: {
          temperature: 0.75,
          ...(params.enableGeminiSearch ? {} : { responseMimeType: 'application/json' }),
        },
      };
      if (params.enableGeminiSearch) {
        body.tools = [{ googleSearch: {} }];
      }

      const res = await rawFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const errMsg = data?.error?.message || `HTTP ${res.status}`;
        throw new Error(`Gemini 接口请求失败：${errMsg}`);
      }

      const parts = data?.candidates?.[0]?.content?.parts ?? [];
      const text = parts.map((p: { text?: string }) => p.text || '').join('').trim();
      const rawChunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: { title: string; uri: string }[] = [];
      for (const chunk of rawChunks) {
        if (chunk?.web?.uri) {
          sources.push({ title: chunk.web.title || chunk.web.uri, uri: chunk.web.uri });
        }
      }
      if (!text) throw new Error('模型返回为空，请点击重试。');
      return { rawText: text, usedModel: model, sources: sources.slice(0, 5) };
    }

    // OpenAI-compatible chat/completions (DeepSeek, OpenRouter, SiliconFlow, OpenAI, Custom)
    const chatUrl = baseUrl.endsWith('/chat/completions')
      ? baseUrl
      : baseUrl.endsWith('/v1')
        ? `${baseUrl}/chat/completions`
        : `${baseUrl}/v1/chat/completions`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (baseUrl.includes('openrouter.ai')) {
      headers['HTTP-Referer'] = 'https://localhost';
      headers['X-Title'] = 'Tongpin iOS Offline';
    }

    const res = await rawFetch(chatUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        temperature: 0.75,
        messages: [
          { role: 'system', content: params.systemInstruction },
          { role: 'user', content: params.userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const errMsg = data?.error?.message || data?.message || `HTTP ${res.status}`;
      throw new Error(`大模型接口返回错误：${errMsg}`);
    }

    const text = data?.choices?.[0]?.message?.content?.trim() || '';
    if (!text) throw new Error('模型未返回有效文本内容，请点击重试。');
    return { rawText: text, usedModel: model };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('请求超时，请检查手机网络或切换更快的模型后重试。');
    }
    if (err instanceof TypeError) {
      throw new Error(
        '网络请求被浏览器拦截（通常是目标 API 未开放 CORS 跨域，或网络不可达）。建议切换为 DeepSeek / OpenRouter / 硅基流动 / Gemini，或在顶部「连接设置」改连自己电脑局域网地址。'
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

function buildGenderCopy(profile?: Partial<UserProfile>) {
  const isFemaleUser = profile?.gender === 'female';
  return {
    isFemaleUser,
    editionLabel: isFemaleUser ? '女生版' : '男生版',
    userRole: isFemaleUser ? '女生' : '男生',
    targetRole: isFemaleUser ? '男生' : '女生',
    targetPronoun: isFemaleUser ? '他' : '她',
    targetGender: (isFemaleUser ? 'male' : 'female') as 'male' | 'female',
  };
}

function summarizeIntel(intelItems?: WebIntelItem[]): { text: string; titles: string[] } {
  const active = (intelItems || []).filter((i) => i.enabledInTraining).slice(0, 4);
  if (active.length === 0) return { text: '（当前无启用的联网情报，优先围绕共同游戏与日常兴趣展开）', titles: [] };
  return {
    titles: active.map((i) => i.topic),
    text: active
      .map((i) => `- [${i.topic}] ${i.summary}；接话切入点：${(i.conversationHooks || []).slice(0, 2).join(' / ')}`)
      .join('\n'),
  };
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

const RANDOM_TWISTS: Omit<RandomEventTwist, 'id'>[] = [
  {
    title: '临时加班/放鸽子预警',
    category: '节奏变化',
    description: '对方突然说临时有事或加班，原本约好的开黑/见面可能要推迟，观察你是否焦虑催促或大度留台阶。',
    challengeGoal: '体贴不施压，顺势给轻松改期方案。',
  },
  {
    title: '轻微吐槽情绪低落',
    category: '情绪考验',
    description: '对方随口抱怨今天排位连跪或工作被坑，心情有点烦躁。',
    challengeGoal: '先共情接住情绪，不急着说教分析对错。',
  },
  {
    title: '轻度调侃试探',
    category: '试探推拉',
    description: '对方带点玩笑口吻打趣你“是不是平时都这么会哄人”或“你是不是只跟同好这么能聊”。',
    challengeGoal: '不卑不亢轻松接梗，保持松弛感。',
  },
  {
    title: '顺势邀约窗口',
    category: '窗口机会',
    description: '对方提到周末刚好有空、或者对某家店/某部电影/某款双人游戏表示好奇。',
    challengeGoal: '自然接住窗口，发出低压力、可退出的轻邀约。',
  },
];

export async function handleStandaloneApiRequest(
  rawFetch: typeof window.fetch,
  urlStr: string,
  init?: RequestInit
): Promise<Response> {
  // Mode 2: Forward directly to user's own PC LAN / Tailscale backend if enabled
  if (standaloneConfig.mode === 'lan_proxy' && standaloneConfig.lanServerUrl.trim()) {
    const base = standaloneConfig.lanServerUrl.trim().replace(/\/+$/, '');
    const targetUrl = `${base}${urlStr.startsWith('/') ? urlStr : `/${urlStr}`}`;
    try {
      return await rawFetch(targetUrl, init);
    } catch {
      return jsonResponse(
        {
          error: `无法连接到你的电脑后端 (${base})。请确认电脑已启动且开启局域网访问（与手机在同一 Wi-Fi 或 Tailscale），或切回「手机直连大模型」模式。`,
        },
        502
      );
    }
  }

  const parsedUrl = new URL(urlStr, 'http://localhost');
  const pathname = parsedUrl.pathname;
  const method = (init?.method || 'GET').toUpperCase();
  let body: Record<string, unknown> = {};
  if (init?.body && typeof init.body === 'string') {
    try {
      body = JSON.parse(init.body) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  try {
    // 1. Engine Status & Config
    if (pathname === '/api/engine/status' && method === 'GET') {
      return jsonResponse(buildEngineStatusPayload());
    }
    if (pathname === '/api/engine/config' && method === 'PUT') {
      runtimeApiConfig = { ...runtimeApiConfig, ...(body as Partial<RuntimeApiConfig>) };
      return jsonResponse(buildEngineStatusPayload());
    }
    if (pathname === '/api/engine/config/reset' && method === 'POST') {
      runtimeApiConfig = {
        defaultEngine: 'auto',
        deepseekFlashModel: 'deepseek-chat',
        deepseekProModel: 'deepseek-reasoner',
        compatProviderId: 'env',
        compatModel: getActiveModelLabel(),
        requestTimeoutMs: 45000,
        maxRetries: 2,
        enableAutoFailover: true,
      };
      return jsonResponse(buildEngineStatusPayload());
    }
    if (pathname === '/api/engine/models' && method === 'GET') {
      const provider = (parsedUrl.searchParams.get('provider') || 'deepseek') as ModelCatalogTarget;
      const presetMap: Record<ModelCatalogTarget, string[]> = {
        deepseek: ['deepseek-chat', 'deepseek-reasoner'],
        gemini: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
        openai: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1'],
        anthropic: ['anthropic/claude-3.5-sonnet', 'anthropic/claude-3.7-sonnet'],
        doubao: ['doubao-seed-1-6-250615'],
        env: [getActiveModelLabel()],
      };
      const result: LiveModelCatalogResult = {
        provider,
        models: (presetMap[provider] || ['deepseek-chat']).map((id) => ({ id, label: id })),
        source: 'fallback',
        sourceLabel: 'iOS 离线版内置推荐列表',
        fetchedAt: new Date().toISOString(),
      };
      return jsonResponse(result);
    }
    if (pathname === '/api/engine/test' && method === 'POST') {
      const start = Date.now();
      try {
        const res = await callDirectLlmJson(rawFetch, {
          systemInstruction: '你是连通性测试助手，只返回合法 JSON：{"pong": true}',
          userPrompt: '请返回 {"pong": true}',
        });
        const result: EngineTestResult = {
          ok: true,
          engineId: (body.engineId as ApiEngineId) || 'auto',
          usedModel: res.usedModel,
          latencyMs: Date.now() - start,
          message: `iOS 浏览器直连成功 (${res.usedModel})`,
          testedAt: new Date().toISOString(),
          keyValid: true,
          modelReachable: true,
        };
        return jsonResponse(result);
      } catch (err) {
        const result: EngineTestResult = {
          ok: false,
          engineId: (body.engineId as ApiEngineId) || 'auto',
          usedModel: getActiveModelLabel(),
          latencyMs: Date.now() - start,
          message: err instanceof Error ? err.message : '直连测试失败',
          testedAt: new Date().toISOString(),
          keyValid: false,
          modelReachable: false,
        };
        return jsonResponse(result);
      }
    }

    // 2. Embedded goutoujunshi Skill Pack (100% Offline!)
    if (pathname === '/api/skill/catalog' && method === 'GET') {
      return jsonResponse({
        installed: EMBEDDED_SKILL_DOCS.length > 0,
        repoSource: 'shengjidaguai-china/goutoujunshi (已完整内置到本 HTML)',
        installPath: 'embedded://skills/goutoujunshi',
        docs: EMBEDDED_SKILL_DOCS.map(({ content: _c, ...summary }) => summary),
      });
    }
    if (pathname === '/api/skill/doc' && method === 'GET') {
      const docPath = parsedUrl.searchParams.get('path') || '';
      const found = findEmbeddedDoc(docPath);
      if (!found) {
        return jsonResponse({ error: '未找到对应的内置知识包文档。' }, 404);
      }
      return jsonResponse({ path: found.path, title: found.title, content: found.content });
    }

    // 3. Built-in 46-entry Hobby Knowledge Base (100% Offline!)
    if (pathname === '/api/hobby-kb/catalog' && method === 'GET') {
      return jsonResponse(getKnowledgeBaseCatalog());
    }
    if (pathname === '/api/privacy/wipe-cache' && method === 'POST') {
      clearLiveFactCache();
      return jsonResponse({ ok: true, cleared: ['hobbyFactCache'], timestamp: new Date().toISOString() });
    }

    // 4. Hobby KB Sync (LLM-grounded in iOS standalone mode due to browser CORS)
    if (pathname === '/api/hobby-kb/sync' && method === 'POST') {
      const topics = Array.isArray(body.topics)
        ? (body.topics as Array<{ name: string; category?: 'game' | 'hobby' }>)
        : [];
      const forceRefresh = Boolean(body.forceRefresh);
      const entries: HobbyKnowledgeEntry[] = [];
      const newlySynced: string[] = [];
      const alreadyCovered: string[] = [];
      const failedTopics: string[] = [];

      for (const t of topics.slice(0, 6)) {
        const cleanName = (t.name || '').trim();
        if (cleanName.length < 2) continue;
        const cat = t.category === 'hobby' ? 'hobby' : 'game';
        const existing = findBuiltInHobbyEntry(cleanName) || (!forceRefresh ? findSyncedHobbyEntry(cleanName) : null);
        if (existing) {
          entries.push(existing);
          alreadyCovered.push(existing.canonicalName);
          continue;
        }
        try {
          const { rawText, sources } = await callDirectLlmJson(rawFetch, {
            systemInstruction:
              '你是严谨的游戏与兴趣事实核查助手。基于客观公开常识整理真实概念、玩家/同好黑话与防混淆提醒，严禁编造。只输出合法 JSON 对象。',
            userPrompt: `请整理关于「${cleanName}」（${cat === 'hobby' ? '生活兴趣' : '游戏作品'}）的核验知识条目，严格输出 JSON：
{"canonicalName":"${cleanName}","aliases":["别名"],"category":"${cat}","modeType":"单机/非对抗|双人/多人合作|竞技对战/排位|MMO/大型多人|抽卡/开放世界/二游|派对/推理/桌游|生活兴趣","coreConcept":"1-2句核心概念","playerSlang":["真实黑话1（简释）","真实黑话2"],"verifiedFacts":"2句准确事实","avoidMistakes":"1句严禁混淆的雷区"}`,
            enableGeminiSearch: getActiveProtocol() === 'gemini',
          });
          const parsed = JSON.parse(extractJsonBlock(rawText)) as Partial<HobbyKnowledgeEntry>;
          const entry: HobbyKnowledgeEntry = {
            canonicalName: parsed.canonicalName || cleanName,
            aliases: Array.isArray(parsed.aliases) ? parsed.aliases : [],
            category: cat,
            modeType: (parsed.modeType as HobbyKnowledgeModeType) || (cat === 'hobby' ? '生活兴趣' : '单机/非对抗'),
            coreConcept: parsed.coreConcept || `${cleanName}相关兴趣领域`,
            playerSlang: Array.isArray(parsed.playerSlang) ? parsed.playerSlang.slice(0, 8) : [],
            verifiedFacts: parsed.verifiedFacts || '请围绕真实体验交流，不编造不熟悉的机制。',
            avoidMistakes: parsed.avoidMistakes || '不确定细节时坦然请教对方，避免张冠李戴。',
            source: 'web_synced',
            sources: sources || [],
            updatedAt: new Date().toISOString(),
          };
          upsertSyncedHobbyEntries([entry]);
          entries.push(entry);
          newlySynced.push(entry.canonicalName);
        } catch {
          failedTopics.push(cleanName);
        }
      }

      return jsonResponse({
        entries,
        newlySynced,
        alreadyCovered,
        failedTopics,
        usedModel: getActiveModelLabel(),
        fallbackTriggered: false,
      });
    }

    // 5. Profile Diagnose
    if (pathname === '/api/profile/diagnose' && method === 'POST') {
      const profile = body.profile as UserProfile;
      const g = buildGenderCopy(profile);
      const customKb = Array.isArray(body.customHobbyKnowledge)
        ? (body.customHobbyKnowledge as HobbyKnowledgeEntry[])
        : undefined;
      const hobbyCtx = await buildVerifiedHobbyContext({
        personaGames: [],
        userGames: profile.favoriteGames || [],
        userInterests: profile.otherHobbies || [],
        customKnowledgeEntries: customKb,
      });
      const { rawText, usedModel } = await callDirectLlmJson(rawFetch, {
        systemInstruction: `你是温和、客观、务实的恋爱沟通教练（基于 goutoujunshi 方法论，${g.editionLabel}）。只输出严格合法的 JSON 对象，不要包含额外文字。`,
        userPrompt: `请为以下用户做背景诊断与四阶段练习路线规划：
昵称：${profile.nickname}（${g.userRole}，${profile.age}岁，${profile.city}，${profile.occupation}，MBTI：${profile.mbti}）
常玩游戏：${(profile.favoriteGames || []).join('、')}
其他爱好：${(profile.otherHobbies || []).join('、')}
社交特质：${(profile.socialTraits || []).join('、')}
核心痛点：${(profile.painPoints || []).join('、')}
理想对象与目标：${profile.idealPartnerTraits} / ${profile.relationshipGoal}
${hobbyCtx}

严格返回 JSON：
{
  "empathyOpening": "2句温暖共情开场",
  "coreStrengths": ["优势1","优势2","优势3"],
  "keyBlindSpots": ["盲点1","盲点2","盲点3"],
  "matchedArchetypes": [{"title":"适配对象类型","reason":"匹配原因","whereToMeet":"相识渠道"}],
  "trainingRoadmap": [{"phase":"阶段名","focus":"核心练法","actionItem":"可落地动作"}],
  "goutoujunshiPrinciples": ["原则1","原则2","原则3"]
}`,
      });
      const parsed = JSON.parse(extractJsonBlock(rawText)) as Omit<ProfileDiagnosis, 'generatedAt'>;
      return jsonResponse({
        diagnosis: { ...parsed, generatedAt: new Date().toISOString() },
        usedModel,
        fallbackTriggered: false,
      });
    }

    // 6. Chat Turn Simulation + Real-time Coach Analysis
    if (pathname === '/api/chat/turn' && method === 'POST') {
      const userProfile = body.userProfile as UserProfile;
      const persona = body.persona as Persona;
      const stageId = (body.stageId as TrainingStageId) || 'icebreaker';
      const stageName = (body.stageName as string) || '阶段一：同好破冰';
      const stageObjective = (body.stageObjective as string) || '建立自然舒适的第一印象';
      const currentAffinity = typeof body.currentAffinity === 'number' ? body.currentAffinity : 40;
      const history = Array.isArray(body.history) ? (body.history as ChatMessage[]) : [];
      const userMessage = String(body.userMessage || '').trim();
      const toneStyle = getToneStyleOption((body.toneStyle as ToneStyleId) || 'default');
      const difficultyBoost = Boolean(body.difficultyBoost);
      const activeTwist = body.activeTwist as RandomEventTwist | null;
      const activeScript = body.activeScript as { title?: string; summary?: string } | null;
      const intel = summarizeIntel(body.intelItems as WebIntelItem[] | undefined);
      const skill = loadEmbeddedStageSkillContext(stageId, body.activeSkillPaths as string[] | undefined);
      const hobbyCtx = await buildVerifiedHobbyContext({
        personaGames: persona.favoriteGames || [],
        personaInterests: persona.otherInterests || [],
        userGames: userProfile.favoriteGames || [],
        userInterests: userProfile.otherHobbies || [],
        userMessage,
        customKnowledgeEntries: body.customHobbyKnowledge as HobbyKnowledgeEntry[] | undefined,
      });
      const g = buildGenderCopy(userProfile);

      const historyText = history
        .slice(-14)
        .map((m) => `${m.role === 'user' ? userProfile.nickname : m.role === 'persona' ? persona.name : '系统'}：${m.text}`)
        .join('\n');

      const { rawText, usedModel } = await callDirectLlmJson(rawFetch, {
        systemInstruction: `你同时承担两个角色：1) 高度拟真的${g.targetRole}模拟对象「${persona.name}」，用真实微信口语（1-3句，绝不油腻、不播音腔）自然回复；2) 温和务实的「狗头军师」恋爱沟通教练，给出逐轮五维评分与3条可直接发送的改写示范。严格只输出合法 JSON 对象。`,
        userPrompt: `【当前演练阶段】${stageName}（目标：${stageObjective}）
${activeScript?.title ? `【当前情景剧本】${activeScript.title}：${activeScript.summary || ''}` : ''}
${activeTwist ? `【当前突发事件考验】${activeTwist.title}：${activeTwist.description}` : ''}
${difficultyBoost ? '【难度增强模式已开启】请让对方更慢热、更有边界感，不轻易给高好感，要求用户表达更真诚有细节。' : ''}
【语调偏好】${toneStyle.label}（${toneStyle.promptDirective}）
【用户画像】${userProfile.nickname}（${g.userRole}，${userProfile.age}岁，${userProfile.occupation}，喜欢：${(userProfile.favoriteGames || []).join('、')}）
【模拟对象】${persona.name}（${g.targetRole}，${persona.age}岁，${persona.occupation}，${persona.mbti}，难度：${persona.difficulty}）
性格：${persona.personalitySummary}；沟通风格：${persona.communicationStyle}
加分点：${(persona.turnOns || []).join('、')}；雷区：${(persona.turnOffs || []).join('、')}
当前好感度：${currentAffinity}/100

${hobbyCtx}
【情报参考】${intel.text}
【狗头军师方法论参考】
${skill.contextText}

【历史对话】
${historyText}
【用户本轮最新消息】
${userProfile.nickname}：${userMessage}

严格输出 JSON（所有字段必填）：
{
  "personaReply": "角色自然微信回复（1-3句）",
  "innerThought": "角色此刻真实内心OS（1-2句）",
  "moodLabel": "4-6字情绪标签",
  "affinityDelta": 3,
  "coachAnalysis": {
    "empathyCheck": "先肯定或接住用户本轮意图",
    "highlight": "做得好的具体细节",
    "mainFix": "最值得优化的一个卡点",
    "factsVsAssumptions": {
      "knownFacts": ["已确认事实"],
      "reasonableInference": ["合理推断"],
      "keyUnknowns": ["待观察未知点"]
    },
    "reciprocitySignal": "积极互惠",
    "dimensionScores": {"humor": 72, "empathy": 78, "topicContinuity": 75, "attraction": 70, "sincerity": 82},
    "betterReplyOptions": [
      {"style":"稳健","text":"示范句1","whyItWorks":"原因","riskAndBranch":"分支应对"},
      {"style":"会撩","text":"示范句2","whyItWorks":"原因","riskAndBranch":"分支应对"},
      {"style":"推进","text":"示范句3","whyItWorks":"原因","riskAndBranch":"分支应对"}
    ],
    "nextWindowAdvice": "针对对方刚回的消息，下一句主策略建议"
  }
}`,
      });

      const parsed = JSON.parse(extractJsonBlock(rawText)) as {
        personaReply: string;
        innerThought: string;
        moodLabel: string;
        affinityDelta: number;
        coachAnalysis: Omit<CoachAnalysis, 'citedSkillDocs' | 'citedIntelTopics'>;
      };
      const clamp = (v: unknown, fb = 65) =>
        Number.isFinite(Number(v)) ? Math.max(0, Math.min(100, Math.round(Number(v)))) : fb;
      const d = (parsed.coachAnalysis?.dimensionScores || {}) as unknown as Record<string, unknown>;
      const delta = Math.max(-12, Math.min(12, Math.round(Number(parsed.affinityDelta) || 0)));
      const newAffinity = Math.max(0, Math.min(100, currentAffinity + delta));
      const validSignals = ['积极互惠', '平稳试探', '礼貌降温', '触发边界'] as const;
      const sig = validSignals.includes(parsed.coachAnalysis?.reciprocitySignal as (typeof validSignals)[number])
        ? parsed.coachAnalysis.reciprocitySignal
        : '平稳试探';

      return jsonResponse({
        personaReply: parsed.personaReply || '嗯嗯，刚看到消息，你继续说呀～',
        innerThought: parsed.innerThought || '感觉聊得还算自然，可以再看看接下来的节奏。',
        moodLabel: parsed.moodLabel || '平静好奇',
        affinityDelta: delta,
        newAffinity,
        coachAnalysis: {
          empathyCheck: parsed.coachAnalysis?.empathyCheck || '本轮互动意图自然，保持松弛节奏。',
          highlight: parsed.coachAnalysis?.highlight || '回应了对方当下话题，没有强行查户口。',
          mainFix: parsed.coachAnalysis?.mainFix || '可以再加一个小细节或轻松反问，让对方更好接话。',
          factsVsAssumptions: parsed.coachAnalysis?.factsVsAssumptions || {
            knownFacts: ['双方正在当前话题互动'],
            reasonableInference: ['对方愿意继续保持礼貌交流'],
            keyUnknowns: ['对方的具体空闲时间与推进意愿'],
          },
          reciprocitySignal: sig,
          dimensionScores: {
            humor: clamp(d.humor, 65),
            empathy: clamp(d.empathy, 70),
            topicContinuity: clamp(d.topicContinuity, 70),
            attraction: clamp(d.attraction, 65),
            sincerity: clamp(d.sincerity, 75),
          },
          betterReplyOptions: Array.isArray(parsed.coachAnalysis?.betterReplyOptions)
            ? parsed.coachAnalysis.betterReplyOptions.slice(0, 3)
            : [],
          nextWindowAdvice: parsed.coachAnalysis?.nextWindowAdvice || '先顺着对方情绪回应，再自然抛一个轻话题。',
          citedSkillDocs: skill.loadedDocTitles,
          citedIntelTopics: intel.titles,
        },
        usedModel,
        fallbackTriggered: false,
      });
    }

    // 7. Reply Assist
    if (pathname === '/api/chat/assist' && method === 'POST') {
      const userProfile = body.userProfile as UserProfile;
      const persona = body.persona as Persona;
      const stageId = (body.stageId as TrainingStageId) || 'icebreaker';
      const stageName = (body.stageName as string) || '阶段一：同好破冰';
      const history = Array.isArray(body.history) ? (body.history as ChatMessage[]) : [];
      const draftHint = typeof body.draftHint === 'string' ? body.draftHint : '';
      const skill = loadEmbeddedStageSkillContext(stageId);
      const hobbyCtx = await buildVerifiedHobbyContext({
        personaGames: persona.favoriteGames || [],
        personaInterests: persona.otherInterests || [],
        userGames: userProfile.favoriteGames || [],
        customKnowledgeEntries: body.customHobbyKnowledge as HobbyKnowledgeEntry[] | undefined,
      });
      const historyText = history.slice(-10).map((m) => `${m.role === 'user' ? userProfile.nickname : persona.name}：${m.text}`).join('\n');

      const { rawText, usedModel } = await callDirectLlmJson(rawFetch, {
        systemInstruction: '你是狗头军师实时话术编排助手。生成3条短小自然、微信口语风格、不油腻的备选回复（稳健、会撩、推进）。严格只输出合法 JSON。',
        userPrompt: `阶段：${stageName}\n对象：${persona.name}（${persona.personalitySummary}）\n${hobbyCtx}\n对话记录：\n${historyText}\n${draftHint ? `用户草稿思路：${draftHint}\n` : ''}
返回 JSON：
{"primaryStrategy":"本轮主策略与一句原因","options":[{"style":"稳健","text":"...","whyItWorks":"...","riskAndBranch":"..."},{"style":"会撩","text":"...","whyItWorks":"...","riskAndBranch":"..."},{"style":"推进","text":"...","whyItWorks":"...","riskAndBranch":"..."}]}`,
      });
      const parsed = JSON.parse(extractJsonBlock(rawText)) as { primaryStrategy: string; options: ReplyOption[] };
      return jsonResponse({
        primaryStrategy: parsed.primaryStrategy || '先接住对方细节，再轻抛一个低压力接球点。',
        options: Array.isArray(parsed.options) ? parsed.options.slice(0, 3) : [],
        citedSkillDocs: skill.loadedDocTitles,
        usedModel,
        fallbackTriggered: false,
      });
    }

    // 8. Smart Icebreakers
    if (pathname === '/api/chat/icebreakers' && method === 'POST') {
      const userProfile = body.userProfile as UserProfile;
      const persona = body.persona as Persona;
      const stageName = (body.stageName as string) || '阶段一：同好破冰';
      const openingMessage = typeof body.openingMessage === 'string' ? body.openingMessage : '';
      const intel = summarizeIntel(body.intelItems as WebIntelItem[] | undefined);
      const matchedGames = (persona.favoriteGames || []).filter((g) => (userProfile.favoriteGames || []).includes(g));
      const hobbyCtx = await buildVerifiedHobbyContext({
        personaGames: persona.favoriteGames || [],
        personaInterests: persona.otherInterests || [],
        userGames: userProfile.favoriteGames || [],
        customKnowledgeEntries: body.customHobbyKnowledge as HobbyKnowledgeEntry[] | undefined,
      });

      const { rawText, usedModel } = await callDirectLlmJson(rawFetch, {
        systemInstruction: '你是自然破冰顾问，结合双方游戏/兴趣和当前开场白给出3条自然不尬的微信破冰开场。严格只输出合法 JSON。',
        userPrompt: `阶段：${stageName}\n对象：${persona.name}（喜欢：${(persona.favoriteGames || []).join('、')} / ${(persona.otherInterests || []).join('、')}）\n开场消息：${openingMessage}\n${hobbyCtx}\n情报：${intel.text}
返回 JSON：
{"suggestions":[{"angleLabel":"同好共鸣","gameHook":"《游戏/兴趣》","text":"破冰话术","whyItFits":"适配原因","citedIntelTopic":""}]}`,
      });
      const parsed = JSON.parse(extractJsonBlock(rawText)) as { suggestions?: SmartIcebreakerSuggestion[] };
      return jsonResponse({
        suggestions: (parsed.suggestions || []).slice(0, 3),
        matchedGames,
        usedIntelTopics: intel.titles,
        usedModel,
        fallbackTriggered: false,
      });
    }

    // 9. Random Scenario / Blindbox
    if (pathname === '/api/chat/random-scenario' && method === 'POST') {
      const mode = body.mode === 'new_opening' ? 'new_opening' : 'full_blindbox';
      const userProfile = body.userProfile as UserProfile;
      const existingPersona = body.existingPersona as Persona | undefined;
      const stageId = (body.stageId as TrainingStageId) || 'icebreaker';
      const stageName = (body.stageName as string) || '阶段一：同好破冰';
      const g = buildGenderCopy(userProfile);

      if (mode === 'new_opening' && existingPersona) {
        const { rawText, usedModel } = await callDirectLlmJson(rawFetch, {
          systemInstruction: `为模拟对象「${existingPersona.name}」生成一段全新的微信开场场景与第一句消息。严格只输出合法 JSON。`,
          userPrompt: `阶段：${stageName}\n对象：${existingPersona.name}（${existingPersona.occupation}，喜欢：${(existingPersona.favoriteGames || []).join('、')}）\n返回 JSON：{"context":"2句背景描述","firstMessage":"对象发的自然第一句微信","moodLabel":"4字情绪","scenarioTag":"4字标签"}`,
        });
        const parsed = JSON.parse(extractJsonBlock(rawText)) as Record<string, string>;
        return jsonResponse({
          stageId,
          context: parsed.context || `刚和「${existingPersona.name}」聊起最近的游戏近况。`,
          firstMessage: parsed.firstMessage || '刚打完一把歇会儿，你今晚打算玩什么呀？',
          moodLabel: parsed.moodLabel || '轻松随性',
          scenarioTag: parsed.scenarioTag || '随机开场',
          usedModel,
          fallbackTriggered: false,
        });
      }

      const { rawText, usedModel } = await callDirectLlmJson(rawFetch, {
        systemInstruction: `生成一位全新的拟真${g.targetRole}游戏同好盲盒角色（使用自然二次元/游戏圈网名）及当前阶段开场白。严格只输出合法 JSON。`,
        userPrompt: `用户是${g.userRole}（${userProfile.age}岁，${userProfile.city}，常玩：${(userProfile.favoriteGames || []).join('、')}），当前阶段：${stageName}。
返回 JSON：
{"name":"网名","age":25,"city":"${userProfile.city}","occupation":"职业","mbti":"INFP","favoriteGames":["游戏1","游戏2"],"otherInterests":["兴趣1","兴趣2"],"personalitySummary":"性格简介","communicationStyle":"聊天风格","turnOns":["加分点1","加分点2"],"turnOffs":["雷区1","雷区2"],"relationshipExpectation":"关系期待","context":"当前开场情景描述","firstMessage":"对方发出的第一句微信","moodLabel":"盲盒初见","scenarioTag":"随机盲盒"}`,
      });
      const p = JSON.parse(extractJsonBlock(rawText)) as Record<string, unknown>;
      const name = String(p.name || '雾岛晴');
      const favGames = Array.isArray(p.favoriteGames) && p.favoriteGames.length > 0
        ? (p.favoriteGames as string[])
        : userProfile.favoriteGames?.slice(0, 2) || ['星露谷物语'];
      const ctx = String(p.context || `在游戏同好群里和「${name}」因共同爱好加上了好友。`);
      const firstMsg = String(p.firstMessage || `哈哈刚看到你也在玩《${favGames[0]}》，最近进度打到哪啦？`);
      const makeOpening = { context: ctx, firstMessage: firstMsg };
      const newPersona: Persona = {
        id: `blindbox-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        gender: g.targetGender,
        name,
        age: Number(p.age) || 25,
        city: String(p.city || userProfile.city || '上海'),
        occupation: String(p.occupation || '视觉设计师'),
        mbti: String(p.mbti || 'ENFP'),
        avatarUrl: '',
        favoriteGames: favGames,
        otherInterests: Array.isArray(p.otherInterests) ? (p.otherInterests as string[]) : ['手冲咖啡', '电影'],
        personalitySummary: String(p.personalitySummary || '慢热但熟了之后很爱分享细节的同好。'),
        communicationStyle: String(p.communicationStyle || '语气温和，喜欢接梗和聊具体生活小事。'),
        turnOns: Array.isArray(p.turnOns) ? (p.turnOns as string[]) : ['情绪稳定', '真诚自然'],
        turnOffs: Array.isArray(p.turnOffs) ? (p.turnOffs as string[]) : ['查户口', '说教'],
        relationshipExpectation: String(p.relationshipExpectation || '希望找到聊得来、能一起放松打游戏和散步的伴侣。'),
        difficulty: '中等真实',
        isCustom: true,
        defaultOpenings: {
          icebreaker: makeOpening,
          shared_interest: makeOpening,
          playful_spark: makeOpening,
          offline_date: makeOpening,
          long_term_commitment: makeOpening,
        },
      };
      return jsonResponse({
        persona: newPersona,
        stageId,
        context: ctx,
        firstMessage: firstMsg,
        moodLabel: String(p.moodLabel || '盲盒初见'),
        scenarioTag: String(p.scenarioTag || '随机盲盒'),
        usedModel,
        fallbackTriggered: false,
      });
    }

    // 10. Random Event Twist
    if (pathname === '/api/chat/random-event' && method === 'POST') {
      const persona = body.persona as Persona;
      const usedTitles = Array.isArray(body.usedTwistTitles) ? (body.usedTwistTitles as string[]) : [];
      const candidates = RANDOM_TWISTS.filter((t) => !usedTitles.includes(t.title));
      const picked = candidates[Math.floor(Math.random() * candidates.length)] || RANDOM_TWISTS[0];
      const { rawText, usedModel } = await callDirectLlmJson(rawFetch, {
        systemInstruction: `扮演「${persona.name}」，把突发事件自然融入1-3句微信消息中。严格只输出合法 JSON。`,
        userPrompt: `突发事件：${picked.title}（${picked.description}）\n角色性格：${persona.personalitySummary}\n返回 JSON：{"personaMessage":"带突发状况的自然微信消息","innerThought":"角色内心OS","moodLabel":"情绪标签"}`,
      });
      const parsed = JSON.parse(extractJsonBlock(rawText)) as Record<string, string>;
      return jsonResponse({
        twist: { id: `twist-${Date.now()}`, ...picked },
        personaMessage: parsed.personaMessage || '哎呀临时有点小插曲，待会再跟你说～',
        innerThought: parsed.innerThought || '看看对方会怎么接住这个突发变化吧。',
        moodLabel: parsed.moodLabel || picked.category,
        usedModel,
        fallbackTriggered: false,
      });
    }

    // 11. Session Debrief
    if (pathname === '/api/chat/debrief' && method === 'POST') {
      const userProfile = body.userProfile as UserProfile;
      const persona = body.persona as Persona;
      const stageName = (body.stageName as string) || '模拟对话演练';
      const scenarioTitle = typeof body.scenarioTitle === 'string' ? body.scenarioTitle : undefined;
      const finalAffinity = typeof body.finalAffinity === 'number' ? body.finalAffinity : 50;
      const history = Array.isArray(body.history) ? (body.history as ChatMessage[]) : [];
      const userTurns = history.filter((m) => m.role === 'user').length;
      const historyText = history.slice(-24).map((m) => `${m.role === 'user' ? userProfile.nickname : persona.name}：${m.text}`).join('\n');

      const { rawText, usedModel } = await callDirectLlmJson(rawFetch, {
        systemInstruction: '你是深度沟通复盘教练，基于完整对话给出客观温暖的复盘总结、亮点原话、卡点改写与实操建议。严格只输出合法 JSON。',
        userPrompt: `对象：${persona.name}，阶段：${stageName}，最终好感度：${finalAffinity}/100\n完整对话：\n${historyText}
严格返回 JSON：
{
  "overallVerdict": "总评（2-3句）",
  "conversationArcSummary": "对话节奏走向概述",
  "highlights": [{"title":"亮点","quote":"用户原话","whyItWorked":"有效原因"}],
  "painPoints": [{"title":"卡点","quote":"原话","issueAnalysis":"问题分析","betterRewrite":"更好改写"}],
  "actionableAdvice": [{"focusArea":"聚焦方向","actionStep":"具体动作","exampleScript":"示范句"}],
  "topGrowthPoints": ["成长点1","成长点2"],
  "recurringHabitsToFix": ["待优化习惯1"],
  "nextRecommendedStage": "下一步推荐练习方向",
  "realLifeHomework": "现实生活一个小练习"
}`,
      });
      const parsed = JSON.parse(extractJsonBlock(rawText)) as Partial<SessionDebrief>;
      const debrief: SessionDebrief = {
        id: `debrief-${Date.now()}`,
        personaName: persona.name,
        stageName,
        scenarioTitle,
        finalAffinity,
        turnsCount: userTurns,
        overallVerdict: parsed.overallVerdict || '本轮演练已完成，整体交流自然真诚。',
        conversationArcSummary: parsed.conversationArcSummary,
        highlights: Array.isArray(parsed.highlights) ? parsed.highlights.slice(0, 4) : undefined,
        painPoints: Array.isArray(parsed.painPoints) ? parsed.painPoints.slice(0, 4) : undefined,
        actionableAdvice: Array.isArray(parsed.actionableAdvice) ? parsed.actionableAdvice.slice(0, 4) : undefined,
        topGrowthPoints: Array.isArray(parsed.topGrowthPoints) ? parsed.topGrowthPoints : ['保持自然接话与情绪共鸣'],
        recurringHabitsToFix: Array.isArray(parsed.recurringHabitsToFix) ? parsed.recurringHabitsToFix : ['注意留出轻松接球点'],
        nextRecommendedStage: parsed.nextRecommendedStage || '巩固当前阶段，尝试开启难度增强挑战',
        realLifeHomework: parsed.realLifeHomework || '本周在真实聊天中练习一次先共情再分享日常细节。',
        createdAt: new Date().toISOString(),
      };
      return jsonResponse({ debrief, usedModel, fallbackTriggered: false });
    }

    // 12. Live Web Intel (Uses Gemini Google Search if Gemini selected; otherwise LLM knowledge synthesis)
    if (pathname === '/api/intel/learn' && method === 'POST') {
      const query = String(body.query || '').trim();
      const category = (body.category as WebIntelItem['category']) || '自定义研习';
      const useGeminiSearch = getActiveProtocol() === 'gemini';
      const { rawText, usedModel, sources } = await callDirectLlmJson(rawFetch, {
        systemInstruction:
          '你是游戏同好与高情商沟通情报研究员。请整理实用、真实、自然的聊天切入点与避坑提示。只输出合法 JSON 对象。',
        userPrompt: `请围绕「${query}」整理一份可用于自然聊天的情报卡片（${
          useGeminiSearch ? '结合最新联网搜索结果' : 'iOS 离线单文件模式：基于模型内置知识整理，请勿虚构不存在的版本号'
        }），返回 JSON：
{"topic":"精炼标题","summary":"2句核心摘要","keyTakeaways":["要点1","要点2","要点3"],"conversationHooks":["自然切入话术1","自然切入话术2"],"avoidMistakes":["避坑点1","避坑点2"]}`,
        enableGeminiSearch: useGeminiSearch,
      });
      const parsed = JSON.parse(extractJsonBlock(rawText)) as Partial<WebIntelItem>;
      const item: WebIntelItem = {
        id: `intel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        topic: parsed.topic || query,
        category,
        summary: parsed.summary || `关于「${query}」的沟通切入点整理。`,
        keyTakeaways: Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways : [],
        conversationHooks: Array.isArray(parsed.conversationHooks) ? parsed.conversationHooks : [],
        avoidMistakes: Array.isArray(parsed.avoidMistakes) ? parsed.avoidMistakes : [],
        sources: sources || [],
        learnedAt: new Date().toISOString(),
        enabledInTraining: true,
      };
      return jsonResponse({ item, usedModel, fallbackTriggered: false });
    }

    return jsonResponse({ error: `iOS 离线单文件版暂未实现接口：${pathname}` }, 404);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'iOS 离线版处理请求时出错，请检查连接设置后重试。' },
      500
    );
  }
}

let fetchInstalled = false;

export function installIosStandaloneFetchInterceptor(): void {
  if (fetchInstalled || typeof window === 'undefined') return;
  fetchInstalled = true;

  // Guard localStorage in case iOS QuickLook / restricted WebView blocks storage access
  try {
    const testKey = '__tongpin_ios_storage_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
  } catch {
    const memStore = new Map<string, string>();
    const fallbackStorage: Storage = {
      get length() {
        return memStore.size;
      },
      clear: () => memStore.clear(),
      getItem: (k: string) => (memStore.has(k) ? memStore.get(k)! : null),
      key: (i: number) => Array.from(memStore.keys())[i] ?? null,
      removeItem: (k: string) => {
        memStore.delete(k);
      },
      setItem: (k: string, v: string) => {
        memStore.set(k, String(v));
      },
    };
    try {
      Object.defineProperty(window, 'localStorage', {
        value: fallbackStorage,
        configurable: true,
      });
    } catch {
      // Best-effort fallback
    }
  }

  const rawFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const urlStr =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.pathname + input.search
          : input.url;

    if (urlStr.startsWith('/api/')) {
      return handleStandaloneApiRequest(rawFetch, urlStr, init);
    }
    return rawFetch(input, init);
  };
}
