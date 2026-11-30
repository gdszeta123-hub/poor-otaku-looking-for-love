import type {
  LiveModelCatalogResult,
  LiveModelItem,
  ModelCatalogTarget,
} from '../src/types/training.ts';

interface OpenRouterModelRaw {
  id?: string;
  name?: string;
  created?: number;
  context_length?: number;
}

const CACHE_TTL_MS = 3 * 60 * 1000;
const catalogCache = new Map<
  ModelCatalogTarget,
  { expiresAt: number; data: LiveModelCatalogResult }
>();

let openRouterRawCache: { expiresAt: number; models: OpenRouterModelRaw[] } | null = null;

export function clearModelCatalogCache(): void {
  catalogCache.clear();
  openRouterRawCache = null;
}

const PROVIDER_BASE_URLS: Partial<Record<ModelCatalogTarget, string>> = {
  deepseek: 'https://api.deepseek.com/v1',
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
  doubao: 'https://ark.cn-beijing.volces.com/api/v3',
};

const FALLBACK_MODELS: Record<ModelCatalogTarget, LiveModelItem[]> = {
  deepseek: [
    { id: 'deepseek-flash', label: 'DeepSeek-V4.1-Flash', tag: '高速主力' },
    { id: 'deepseek-v4-pro', label: 'DeepSeek-V4-Pro', tag: '旗舰推理' },
    { id: 'deepseek-chat', label: 'DeepSeek Chat', tag: '官方别名' },
    { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner', tag: '官方别名' },
  ],
  gemini: [
    { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', tag: '主力旗舰' },
    { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite', tag: '极速低延迟' },
    { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', tag: '深度推理' },
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', tag: '高速均衡' },
  ],
  openai: [
    { id: 'gpt-5', label: 'GPT-5', tag: '最新旗舰' },
    { id: 'gpt-5-mini', label: 'GPT-5 Mini', tag: '高速均衡' },
    { id: 'gpt-4.1', label: 'GPT-4.1', tag: '稳定主力' },
    { id: 'o4-mini', label: 'o4-mini', tag: '推理模型' },
  ],
  anthropic: [
    { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5', tag: '高情商对话' },
    { id: 'claude-opus-4-1', label: 'Claude Opus 4.1', tag: '旗舰深度' },
    { id: 'claude-3-7-sonnet-latest', label: 'Claude 3.7 Sonnet', tag: '稳定主力' },
    { id: 'claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku', tag: '极速低延迟' },
  ],
  doubao: [
    { id: 'doubao-seed-1-6-250615', label: '豆包 Seed 1.6', tag: '最新旗舰' },
    { id: 'doubao-seed-1-6-flash-250615', label: '豆包 Seed 1.6 Flash', tag: '极速对话' },
    { id: 'doubao-1-5-pro-32k-250115', label: '豆包 1.5 Pro', tag: '稳定主力' },
  ],
  env: [
    { id: 'deepseek-chat', label: 'DeepSeek Chat', tag: '通用' },
    { id: 'gpt-5', label: 'GPT-5', tag: 'ChatGPT' },
    { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5', tag: 'Claude' },
  ],
};

function isNonChatModel(id: string): boolean {
  const lower = id.toLowerCase();
  return (
    lower.includes('embed') ||
    lower.includes('whisper') ||
    lower.includes('tts') ||
    lower.includes('audio') ||
    lower.includes('speech') ||
    lower.includes('moderation') ||
    lower.includes('dall-e') ||
    lower.includes('imagen') ||
    lower.includes('veo') ||
    lower.includes('flux') ||
    lower.includes('stable-diffusion') ||
    lower.includes('rerank') ||
    lower.includes('aqa') ||
    lower.includes('vision-only') ||
    lower.includes('realtime') ||
    lower.includes('transcribe') ||
    lower.includes(':batch') ||
    lower.includes(':nitro') ||
    lower.includes(':floor') ||
    lower.includes(':exacto') ||
    lower.includes(':free')
  );
}

function formatUnixDate(unixSec?: number): string | undefined {
  if (!unixSec || !Number.isFinite(unixSec)) return undefined;
  try {
    const d = new Date(unixSec * 1000);
    if (Number.isNaN(d.getTime())) return undefined;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  } catch {
    return undefined;
  }
}

async function fetchOpenRouterPublicRaw(): Promise<OpenRouterModelRaw[]> {
  if (openRouterRawCache && openRouterRawCache.expiresAt > Date.now()) {
    return openRouterRawCache.models;
  }
  const resp = await fetch('https://openrouter.ai/api/v1/models', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(9000),
  });
  if (!resp.ok) {
    throw new Error(`公共模型目录返回 ${resp.status}`);
  }
  const json = (await resp.json()) as { data?: OpenRouterModelRaw[] };
  const list = Array.isArray(json.data) ? json.data : [];
  openRouterRawCache = {
    expiresAt: Date.now() + CACHE_TTL_MS,
    models: list,
  };
  return list;
}

async function fetchOpenAICompatModelsEndpoint(
  baseUrl: string,
  apiKey: string,
  isAnthropic: boolean = false
): Promise<LiveModelItem[]> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const endpoint = cleanBase.endsWith('/models') ? cleanBase : `${cleanBase}/models`;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (apiKey) {
    if (isAnthropic) {
      headers['x-api-key'] = apiKey;
      headers['anthropic-version'] = '2023-06-01';
    } else {
      headers.Authorization = `Bearer ${apiKey}`;
    }
  }
  const resp = await fetch(endpoint, {
    method: 'GET',
    headers,
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) {
    throw new Error(`模型列表接口返回 ${resp.status}`);
  }
  const json = (await resp.json()) as {
    data?: Array<{
      id?: string;
      display_name?: string;
      created?: number;
      created_at?: string;
      context_length?: number;
    }>;
  };
  const items = Array.isArray(json.data) ? json.data : [];
  return items
    .filter((m) => typeof m.id === 'string' && m.id.trim().length > 0 && !isNonChatModel(m.id))
    .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))
    .slice(0, 14)
    .map((m) => ({
      id: m.id!.trim(),
      label: m.display_name || m.id!.trim(),
      contextLength: m.context_length,
      createdAt:
        m.created_at?.slice(0, 7) || formatUnixDate(m.created),
      tag: '官方接口',
    }));
}

async function fetchGeminiLiveModels(apiKey: string): Promise<LiveModelItem[]> {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100';
  const resp = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'x-goog-api-key': apiKey,
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) {
    throw new Error(`Gemini Models API 返回 ${resp.status}`);
  }
  const json = (await resp.json()) as {
    models?: Array<{
      name?: string;
      displayName?: string;
      inputTokenLimit?: number;
      supportedGenerationMethods?: string[];
    }>;
  };
  const models = Array.isArray(json.models) ? json.models : [];

  const rankGemini = (id: string): number => {
    const lower = id.toLowerCase();
    let score = 0;
    if (lower.includes('gemini-4')) score += 500;
    else if (lower.includes('gemini-3.5')) score += 450;
    else if (lower.includes('gemini-3.1')) score += 420;
    else if (lower.includes('gemini-3')) score += 400;
    else if (lower.includes('gemini-2.5')) score += 300;
    else if (lower.includes('gemini-2.0')) score += 200;
    if (lower.includes('pro') || lower.includes('hydrogen') || lower.includes('neon')) score += 30;
    if (lower.includes('flash')) score += 20;
    if (lower.includes('exp') || lower.includes('001') || lower.includes('002')) score -= 15;
    return score;
  };

  return models
    .filter((m) => {
      const id = (m.name || '').replace(/^models\//, '');
      const methods = m.supportedGenerationMethods ?? [];
      return (
        id.startsWith('gemini-') &&
        methods.includes('generateContent') &&
        !isNonChatModel(id) &&
        !id.includes('embedding')
      );
    })
    .map((m) => {
      const id = (m.name || '').replace(/^models\//, '');
      return {
        id,
        label: m.displayName || id,
        contextLength: m.inputTokenLimit,
        tag: '官方接口',
      };
    })
    .sort((a, b) => rankGemini(b.id) - rankGemini(a.id))
    .slice(0, 12);
}

function deriveVendorModelsFromCatalog(
  provider: ModelCatalogTarget,
  rawList: OpenRouterModelRaw[]
): LiveModelItem[] {
  const valid = rawList.filter(
    (m) => typeof m.id === 'string' && m.id.length > 0 && !isNonChatModel(m.id)
  );
  const sorted = [...valid].sort((a, b) => (b.created ?? 0) - (a.created ?? 0));

  const mapItem = (
    m: OpenRouterModelRaw,
    transformId?: (id: string) => string
  ): LiveModelItem => {
    const rawId = m.id!;
    const finalId = transformId ? transformId(rawId) : rawId;
    return {
      id: finalId,
      label: (m.name || finalId).replace(/^[^:]+:\s*/, ''),
      contextLength: m.context_length,
      createdAt: formatUnixDate(m.created),
      tag: '最新目录',
    };
  };

  const dedupe = (items: LiveModelItem[]): LiveModelItem[] => {
    const seen = new Set<string>();
    const out: LiveModelItem[] = [];
    for (const item of items) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        out.push(item);
      }
      if (out.length >= 12) break;
    }
    return out;
  };

  switch (provider) {
    case 'gemini': {
      const gemini = sorted.filter((m) => m.id!.toLowerCase().startsWith('google/gemini-'));
      return dedupe(gemini.map((m) => mapItem(m, (id) => id.replace(/^google\//i, ''))));
    }
    case 'deepseek': {
      const ds = sorted.filter((m) => m.id!.toLowerCase().startsWith('deepseek/'));
      return dedupe([
        { id: 'deepseek-flash', label: 'DeepSeek-V4.1-Flash', tag: '高速主力' },
        { id: 'deepseek-v4-pro', label: 'DeepSeek-V4-Pro', tag: '旗舰推理' },
        { id: 'deepseek-chat', label: 'DeepSeek Chat', tag: '官方别名' },
        { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner', tag: '官方别名' },
        ...ds.map((m) => mapItem(m, (id) => id.replace(/^deepseek\//i, ''))),
      ]);
    }
    case 'openai': {
      const openai = sorted.filter((m) => m.id!.toLowerCase().startsWith('openai/'));
      return dedupe(openai.map((m) => mapItem(m, (id) => id.replace(/^openai\//i, ''))));
    }
    case 'anthropic': {
      const claude = sorted.filter((m) => m.id!.toLowerCase().startsWith('anthropic/'));
      return dedupe(claude.map((m) => mapItem(m, (id) => id.replace(/^anthropic\//i, ''))));
    }
    case 'doubao': {
      const doubao = sorted.filter((m) => {
        const lower = m.id!.toLowerCase();
        return lower.startsWith('bytedance') || lower.includes('doubao') || lower.includes('seed');
      });
      const mapped = doubao.map((m) => mapItem(m, (id) => id.replace(/^[^/]+\//, '')));
      return dedupe([
        ...mapped,
        ...FALLBACK_MODELS.doubao,
      ]);
    }
    default: {
      const mixed = sorted.filter((m) => {
        const lower = m.id!.toLowerCase();
        return (
          lower.startsWith('deepseek/') ||
          lower.startsWith('google/gemini-') ||
          lower.startsWith('openai/') ||
          lower.startsWith('anthropic/') ||
          lower.startsWith('bytedance')
        );
      });
      return dedupe(mixed.map((m) => mapItem(m, (id) => id.replace(/^[^/]+\//, ''))));
    }
  }
}

export async function fetchLatestModelsCatalog(
  provider: ModelCatalogTarget,
  forceRefresh: boolean = false
): Promise<LiveModelCatalogResult> {
  if (!forceRefresh) {
    const cached = catalogCache.get(provider);
    if (cached && cached.expiresAt > Date.now()) {
      return { ...cached.data, cached: true };
    }
  }

  const fetchedAt = new Date().toISOString();

  // 1. Try direct official provider /models API if key is configured
  try {
    if (provider === 'gemini' && process.env.GEMINI_API_KEY?.trim()) {
      const live = await fetchGeminiLiveModels(process.env.GEMINI_API_KEY.trim());
      if (live.length > 0) {
        const result: LiveModelCatalogResult = {
          provider,
          models: live,
          source: 'provider_api',
          sourceLabel: '已从 Gemini 官方接口拉取',
          fetchedAt,
        };
        catalogCache.set(provider, { expiresAt: Date.now() + CACHE_TTL_MS, data: result });
        return result;
      }
    }

    if (provider === 'deepseek' && process.env.DEEPSEEK_API_KEY?.trim()) {
      const dsBase = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, '');
      const live = await fetchOpenAICompatModelsEndpoint(dsBase, process.env.DEEPSEEK_API_KEY.trim());
      if (live.length > 0) {
        const result: LiveModelCatalogResult = {
          provider,
          models: live,
          source: 'provider_api',
          sourceLabel: '已从 DeepSeek 官方接口拉取',
          fetchedAt,
        };
        catalogCache.set(provider, { expiresAt: Date.now() + CACHE_TTL_MS, data: result });
        return result;
      }
    }

    const compatKey = process.env.OPENAI_COMPAT_API_KEY?.trim() || '';
    const directBase =
      provider === 'env'
        ? process.env.OPENAI_COMPAT_BASE_URL?.trim() || ''
        : PROVIDER_BASE_URLS[provider] || '';

    if (compatKey && directBase && provider !== 'gemini' && provider !== 'deepseek') {
      const isAnthropicBase =
        provider === 'anthropic' || /anthropic\.com/i.test(directBase);
      const live = await fetchOpenAICompatModelsEndpoint(
        directBase,
        compatKey,
        isAnthropicBase
      );
      if (live.length > 0) {
        const result: LiveModelCatalogResult = {
          provider,
          models: live,
          source: 'provider_api',
          sourceLabel: '已从当前平台官方接口拉取',
          fetchedAt,
        };
        catalogCache.set(provider, { expiresAt: Date.now() + CACHE_TTL_MS, data: result });
        return result;
      }
    }
  } catch {
    // Fall through cleanly to public catalog discovery
  }

  // 2. Public live model catalog sorted newest-first
  try {
    const raw = await fetchOpenRouterPublicRaw();
    const derived = deriveVendorModelsFromCatalog(provider, raw);
    if (derived.length > 0) {
      const result: LiveModelCatalogResult = {
        provider,
        models: derived,
        source: 'openrouter_live',
        sourceLabel: '已同步最新公开模型清单（按发布时间排序）',
        fetchedAt,
      };
      catalogCache.set(provider, { expiresAt: Date.now() + CACHE_TTL_MS, data: result });
      return result;
    }
  } catch {
    // Network restricted fallback
  }

  return {
    provider,
    models: FALLBACK_MODELS[provider] ?? FALLBACK_MODELS.env,
    source: 'fallback',
    sourceLabel: '网络受限，已加载最新预置清单',
    fetchedAt,
  };
}
