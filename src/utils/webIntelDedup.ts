import type {
  PresetIntelTopic,
  WebIntelCategory,
  WebIntelItem,
  WebIntelSource,
} from '../types/training';

export interface WebIntelCategoryMeta {
  id: WebIntelCategory;
  shortLabel: string;
  description: string;
  badgeClass: string;
  dotClass: string;
  accentTextClass: string;
}

export const CORE_WEB_INTEL_CATEGORIES: Exclude<WebIntelCategory, '自定义研习'>[] = [
  '游戏同好热点',
  '高情商沟通趋势',
  '约会场景灵感',
  '长期婚恋洞察',
];

export const ALL_WEB_INTEL_CATEGORIES: WebIntelCategory[] = [
  ...CORE_WEB_INTEL_CATEGORIES,
  '自定义研习',
];

export const WEB_INTEL_CATEGORY_META: Record<WebIntelCategory, WebIntelCategoryMeta> = {
  游戏同好热点: {
    id: '游戏同好热点',
    shortLabel: '游戏同好',
    description: '联机新作、剧情审美与语音开黑破冰语境',
    badgeClass: 'bg-[#EEF3FC] text-[#1D429E] border-[#C7D8F8]',
    dotClass: 'bg-[#2554C7]',
    accentTextClass: 'text-[#1D429E]',
  },
  高情商沟通趋势: {
    id: '高情商沟通趋势',
    shortLabel: '高情商沟通',
    description: '情绪承接、松弛接话、边界表达与好感信号识别',
    badgeClass: 'bg-[#ECFDF5] text-[#0F766E] border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
    accentTextClass: 'text-[#0F766E]',
  },
  约会场景灵感: {
    id: '约会场景灵感',
    shortLabel: '约会灵感',
    description: '线上破界奔现、特色同好场地与约后自然升温',
    badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    dotClass: 'bg-[#D97706]',
    accentTextClass: 'text-[#B45309]',
  },
  长期婚恋洞察: {
    id: '长期婚恋洞察',
    shortLabel: '长期婚恋',
    description: '爱好与陪伴平衡、冲突修复及未来成家共识',
    badgeClass: 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]',
    dotClass: 'bg-[#7C3AED]',
    accentTextClass: 'text-[#6D28D9]',
  },
  自定义研习: {
    id: '自定义研习',
    shortLabel: '自定义研习',
    description: '你主动检索的个性化城市、游戏或沟通专项课题',
    badgeClass: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
    dotClass: 'bg-[#64748B]',
    accentTextClass: 'text-[#475569]',
  },
};

const STOP_WORDS_REGEX =
  /(?:202\d|当下|近期|最新|热门|实用|如何|怎么|怎样|为什么|关于|以及|还是|避免|提升|建立|攻略|指南|策略|技巧|趋势|方案|灵感|洞察|问题|课题|推荐|建议|话题|聊天|沟通|关系|的|与|和|及|跟|在|对|了|中|里)/gi;

export function normalizeIntelText(raw?: string): string {
  if (!raw) return '';
  return raw
    .toLowerCase()
    .replace(/[《》【】「」『』“”"'()（）[\]、，。！？：；·\-—_/|\s]+/g, '')
    .replace(STOP_WORDS_REGEX, '')
    .trim();
}

function buildBigrams(text: string): Set<string> {
  const grams = new Set<string>();
  if (!text) return grams;
  if (text.length <= 2) {
    grams.add(text);
    return grams;
  }
  for (let i = 0; i < text.length - 1; i++) {
    grams.add(text.slice(i, i + 2));
  }
  return grams;
}

export function computeBigramSimilarity(a: string, b: string): number {
  const normA = normalizeIntelText(a);
  const normB = normalizeIntelText(b);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;
  if (normA.length >= 5 && normB.length >= 5 && (normA.includes(normB) || normB.includes(normA))) {
    const shorter = Math.min(normA.length, normB.length);
    const longer = Math.max(normA.length, normB.length);
    return Math.max(0.72, shorter / longer);
  }
  const gramsA = buildBigrams(normA);
  const gramsB = buildBigrams(normB);
  let overlap = 0;
  for (const g of gramsA) {
    if (gramsB.has(g)) overlap += 1;
  }
  const denom = gramsA.size + gramsB.size;
  const dice = denom === 0 ? 0 : (2 * overlap) / denom;
  const minSize = Math.min(gramsA.size, gramsB.size);
  const overlapCoeff = minSize >= 4 ? overlap / minSize : 0;
  return Math.max(dice, dice * 0.55 + overlapCoeff * 0.45);
}

/**
 * Matches a WebIntelItem back to a structured preset topic (supports both newly tagged items
 * with `presetId` and legacy saved records without `presetId`).
 */
export function matchPresetForIntelItem(
  item: WebIntelItem,
  presets: PresetIntelTopic[]
): PresetIntelTopic | null {
  if (item.presetId) {
    const exact = presets.find((p) => p.id === item.presetId);
    if (exact) return exact;
  }

  const sameCatPresets = presets.filter((p) => p.category === item.category);
  const candidates = sameCatPresets.length > 0 ? sameCatPresets : presets;

  let best: PresetIntelTopic | null = null;
  let bestScore = 0;
  let secondBestScore = 0;

  for (const preset of candidates) {
    let score = 0;
    if (item.sourceQuery) {
      const qSim = computeBigramSimilarity(item.sourceQuery, preset.query);
      score = Math.max(score, qSim);
    }
    const labelSim = computeBigramSimilarity(item.topic, preset.label);
    const querySim = computeBigramSimilarity(item.topic, preset.query);
    const summarySim = computeBigramSimilarity(
      `${item.topic}${item.summary}`,
      `${preset.label}${preset.focusHint}${preset.query}`
    );
    score = Math.max(score, labelSim, querySim * 0.96, summarySim * 0.94);

    if (score > bestScore) {
      secondBestScore = bestScore;
      bestScore = score;
      best = preset;
    } else if (score > secondBestScore) {
      secondBestScore = score;
    }
  }

  // Require clear overlap and separation from runner-up to avoid mis-assigning custom topics
  if (bestScore >= 0.36 && (bestScore >= 0.48 || bestScore - secondBestScore >= 0.08)) {
    return best;
  }
  return null;
}

export function areIntelItemsSimilar(
  a: WebIntelItem,
  b: WebIntelItem,
  presets: PresetIntelTopic[]
): boolean {
  if (a.id === b.id) return true;

  // 1. Explicit or inferred same presetId (never merge two DIFFERENT explicit presetIds)
  if (a.presetId && b.presetId && a.presetId !== b.presetId) {
    return false;
  }
  const presetA = a.presetId || matchPresetForIntelItem(a, presets)?.id;
  const presetB = b.presetId || matchPresetForIntelItem(b, presets)?.id;
  if (presetA && presetB && presetA === presetB) {
    return true;
  }

  // 2. Same or near-identical sourceQuery
  if (a.sourceQuery && b.sourceQuery) {
    if (computeBigramSimilarity(a.sourceQuery, b.sourceQuery) >= 0.65) {
      return true;
    }
  }

  // 3. Exact normalized topic match
  const normTopicA = normalizeIntelText(a.topic);
  const normTopicB = normalizeIntelText(b.topic);
  if (normTopicA && normTopicA === normTopicB) {
    return true;
  }

  // 4. Semantic similarity on topic & summary
  const topicSim = computeBigramSimilarity(a.topic, b.topic);
  if (a.category === b.category) {
    if (topicSim >= 0.42) return true;
    const combinedSim = computeBigramSimilarity(
      `${a.topic}${a.summary}`,
      `${b.topic}${b.summary}`
    );
    if (combinedSim >= 0.42) return true;
  } else if (topicSim >= 0.65) {
    return true;
  }

  return false;
}

function mergeSources(primary: WebIntelSource[], secondary: WebIntelSource[]): WebIntelSource[] {
  const map = new Map<string, WebIntelSource>();
  for (const src of [...primary, ...secondary]) {
    if (src?.uri && !map.has(src.uri)) {
      map.set(src.uri, src);
    }
  }
  return Array.from(map.values()).slice(0, 6);
}

export function mergeIntelItems(newer: WebIntelItem, older: WebIntelItem): WebIntelItem {
  return {
    ...newer,
    presetId: newer.presetId || older.presetId,
    sourceQuery: newer.sourceQuery || older.sourceQuery,
    sources: mergeSources(newer.sources ?? [], older.sources ?? []),
  };
}

/**
 * Inserts or updates a freshly learned intel item while automatically replacing
 * any existing duplicate/overlapping item so the center stays clean and non-redundant.
 */
export function upsertWebIntelItem(
  existing: WebIntelItem[],
  incoming: WebIntelItem,
  presets: PresetIntelTopic[],
  maxItems = 24
): WebIntelItem[] {
  const matchedPreset = matchPresetForIntelItem(incoming, presets);
  let enriched: WebIntelItem = {
    ...incoming,
    presetId: incoming.presetId || matchedPreset?.id,
  };

  const kept: WebIntelItem[] = [];
  for (const item of existing) {
    if (areIntelItemsSimilar(enriched, item, presets)) {
      enriched = mergeIntelItems(enriched, item);
      continue;
    }
    kept.push(item);
  }

  return [enriched, ...kept].slice(0, maxItems);
}

/**
 * Cleans up an existing list of WebIntelItem entries (newest first), merging
 * duplicates and enriching legacy items with matched preset IDs.
 */
export function deduplicateWebIntelItems(
  items: WebIntelItem[],
  presets: PresetIntelTopic[]
): { items: WebIntelItem[]; removedCount: number } {
  if (!Array.isArray(items) || items.length === 0) {
    return { items: [], removedCount: 0 };
  }

  const sorted = [...items].sort((a, b) => {
    const ta = Date.parse(a.learnedAt || '') || 0;
    const tb = Date.parse(b.learnedAt || '') || 0;
    return tb - ta;
  });

  const result: WebIntelItem[] = [];
  let removedCount = 0;

  for (const raw of sorted) {
    const matchedPreset = matchPresetForIntelItem(raw, presets);
    const candidate: WebIntelItem = {
      ...raw,
      presetId: raw.presetId || matchedPreset?.id,
    };

    const existingIdx = result.findIndex((existing) =>
      areIntelItemsSimilar(existing, candidate, presets)
    );
    if (existingIdx >= 0) {
      result[existingIdx] = mergeIntelItems(result[existingIdx], candidate);
      removedCount += 1;
    } else {
      result.push(candidate);
    }
  }

  return { items: result, removedCount };
}

/**
 * Picks the next preset topic for background auto-learning:
 * 1) Prefers an uncovered category first so all 4 pillars get balanced coverage.
 * 2) Otherwise picks an unlearned preset.
 * 3) If all presets are already learned, refreshes only the oldest stale preset (> staleHours).
 * Returns null if all presets are already learned and fresh.
 */
export function pickNextAutoLearnPreset(
  existing: WebIntelItem[],
  presets: PresetIntelTopic[],
  staleHours = 24
): PresetIntelTopic | null {
  if (presets.length === 0) return null;

  const learnedByPresetId = new Map<string, WebIntelItem>();
  for (const item of existing) {
    const matched = matchPresetForIntelItem(item, presets);
    if (matched) {
      const prev = learnedByPresetId.get(matched.id);
      const prevTime = prev ? Date.parse(prev.learnedAt) || 0 : 0;
      const curTime = Date.parse(item.learnedAt) || 0;
      if (!prev || curTime > prevTime) {
        learnedByPresetId.set(matched.id, item);
      }
    }
  }

  // Count how many learned presets each category currently has
  const categoryCounts = new Map<string, number>();
  for (const cat of CORE_WEB_INTEL_CATEGORIES) {
    categoryCounts.set(cat, 0);
  }
  for (const preset of presets) {
    if (learnedByPresetId.has(preset.id)) {
      categoryCounts.set(preset.category, (categoryCounts.get(preset.category) ?? 0) + 1);
    }
  }

  // Pick unlearned presets, prioritizing the category with fewest learned entries
  const unlearned = presets.filter((p) => !learnedByPresetId.has(p.id));
  if (unlearned.length > 0) {
    unlearned.sort(
      (a, b) => (categoryCounts.get(a.category) ?? 0) - (categoryCounts.get(b.category) ?? 0)
    );
    return unlearned[0];
  }

  // All presets learned -> refresh the oldest stale one only
  const staleCutoffMs = Date.now() - staleHours * 60 * 60 * 1000;
  let oldestPreset: PresetIntelTopic | null = null;
  let oldestTime = Infinity;

  for (const preset of presets) {
    const record = learnedByPresetId.get(preset.id);
    const ts = record ? Date.parse(record.learnedAt) || 0 : 0;
    if (ts < staleCutoffMs && ts < oldestTime) {
      oldestTime = ts;
      oldestPreset = preset;
    }
  }

  return oldestPreset;
}
