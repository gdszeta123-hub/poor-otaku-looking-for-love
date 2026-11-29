import type { ChatSticker } from '../types/training';

export const CHAT_STICKER_CATEGORIES = ['日常', '调侃', '暖心', '游戏'] as const;
export type ChatStickerCategory = (typeof CHAT_STICKER_CATEGORIES)[number];

export interface ChatStickerItem extends ChatSticker {
  category: ChatStickerCategory;
  bgClass: string;
  borderClass: string;
  textClass: string;
}

export const CHAT_STICKERS: ChatStickerItem[] = [
  // 日常
  {
    id: 'peek',
    emoji: '👀',
    label: '暗中观察',
    tone: '好奇试探、轻松探头看对方动静',
    category: '日常',
    bgClass: 'bg-[#F8FAFF]',
    borderClass: 'border-[#C7D8F8]',
    textClass: 'text-[#1D429E]',
  },
  {
    id: 'milktea',
    emoji: '🧋',
    label: '续命奶茶',
    tone: '惬意摸鱼、分享生活小确幸',
    category: '日常',
    bgClass: 'bg-[#FFFBEB]',
    borderClass: 'border-[#FDE68A]',
    textClass: 'text-[#92400E]',
  },
  {
    id: 'roger',
    emoji: '🫡',
    label: '收到收到',
    tone: '爽快配合、带点幽默敬礼感',
    category: '日常',
    bgClass: 'bg-[#F0FDF4]',
    borderClass: 'border-[#BBF7D0]',
    textClass: 'text-[#166534]',
  },
  {
    id: 'blank',
    emoji: '😶‍🌫️',
    label: '大脑放空',
    tone: '轻微卡壳、可爱发呆缓和气氛',
    category: '日常',
    bgClass: 'bg-[#F8FAFC]',
    borderClass: 'border-[#CBD5E1]',
    textClass: 'text-[#475569]',
  },
  // 调侃
  {
    id: 'lol',
    emoji: '😂',
    label: '笑晕了',
    tone: '被对方逗笑、情绪积极捧场',
    category: '调侃',
    bgClass: 'bg-[#FEFCE8]',
    borderClass: 'border-[#FEF08A]',
    textClass: 'text-[#A16207]',
  },
  {
    id: 'stare',
    emoji: '🤨',
    label: '盯——',
    tone: '半开玩笑式怀疑、轻度推拉调侃',
    category: '调侃',
    bgClass: 'bg-[#FFF7ED]',
    borderClass: 'border-[#FED7AA]',
    textClass: 'text-[#C2410C]',
  },
  {
    id: 'runaway',
    emoji: '🏃💨',
    label: '先溜一步',
    tone: '说完俏皮话装作逃跑、活跃氛围',
    category: '调侃',
    bgClass: 'bg-[#F0F9FF]',
    borderClass: 'border-[#BAE6FD]',
    textClass: 'text-[#0369A1]',
  },
  {
    id: 'pofang',
    emoji: '🫠',
    label: '当场融化',
    tone: '被精准戳中、轻松自嘲认输',
    category: '调侃',
    bgClass: 'bg-[#FDF2F8]',
    borderClass: 'border-[#FBCFE8]',
    textClass: 'text-[#BE185D]',
  },
  // 暖心
  {
    id: 'pat',
    emoji: '🫂',
    label: '摸摸头',
    tone: '温柔安慰、接住对方疲惫或委屈',
    category: '暖心',
    bgClass: 'bg-[#FFF1F2]',
    borderClass: 'border-[#FECDD3]',
    textClass: 'text-[#BE123C]',
  },
  {
    id: 'thumbsup',
    emoji: '👍',
    label: '真厉害',
    tone: '真诚点赞认可、毫不油腻地夸奖',
    category: '暖心',
    bgClass: 'bg-[#ECFDF5]',
    borderClass: 'border-[#A7F3D0]',
    textClass: 'text-[#047857]',
  },
  {
    id: 'cheers',
    emoji: '🥂',
    label: '干杯同频',
    tone: '默契共鸣、庆祝聊到一块儿',
    category: '暖心',
    bgClass: 'bg-[#EEF2FF]',
    borderClass: 'border-[#C7D2FE]',
    textClass: 'text-[#3730A3]',
  },
  {
    id: 'goodnight',
    emoji: '🌙',
    label: '早点休息',
    tone: '体贴收线、不粘人且留好印象',
    category: '暖心',
    bgClass: 'bg-[#F5F3FF]',
    borderClass: 'border-[#DDD6FE]',
    textClass: 'text-[#5B21B6]',
  },
  // 游戏
  {
    id: 'carry',
    emoji: '🎮',
    label: '求带躺赢',
    tone: '轻松游戏邀约、放低姿态互动',
    category: '游戏',
    bgClass: 'bg-[#EFF6FF]',
    borderClass: 'border-[#BFDBFE]',
    textClass: 'text-[#1D4ED8]',
  },
  {
    id: 'calm',
    emoji: '🧊',
    label: '稳住别慌',
    tone: '遇事冷静兜底、有松弛感',
    category: '游戏',
    bgClass: 'bg-[#ECFEFF]',
    borderClass: 'border-[#A5F3FC]',
    textClass: 'text-[#0E7490]',
  },
  {
    id: 'gg',
    emoji: '🏆',
    label: '这把稳了',
    tone: '自信乐观、调动双人配合节奏',
    category: '游戏',
    bgClass: 'bg-[#FEFCE8]',
    borderClass: 'border-[#FDE047]',
    textClass: 'text-[#854D0E]',
  },
  {
    id: 'owl',
    emoji: '🦉',
    label: '熬夜冠军',
    tone: '深夜同频吐槽、拉近生活距离',
    category: '游戏',
    bgClass: 'bg-[#F1F5F9]',
    borderClass: 'border-[#CBD5E1]',
    textClass: 'text-[#334155]',
  },
];

export function findChatStickerById(id?: string | null): ChatStickerItem | null {
  if (!id) return null;
  return CHAT_STICKERS.find((s) => s.id === id) ?? null;
}

/**
 * Splits a casual Chinese reply into 1-3 natural WeChat-style short bubbles when the model
 * returns a single multi-sentence string, preserving tone and avoiding tiny fragments.
 */
export function splitReplyIntoNaturalBubbles(rawText: string, explicitBubbles?: string[]): string[] {
  if (Array.isArray(explicitBubbles)) {
    const cleaned = explicitBubbles
      .map((s) => (typeof s === 'string' ? s.trim() : ''))
      .filter((s) => s.length > 0)
      .slice(0, 3);
    if (cleaned.length > 0) return cleaned;
  }

  const trimmed = (rawText || '').trim();
  if (!trimmed) return [];

  // Respect explicit line breaks first
  const lines = trimmed
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length >= 2) {
    return lines.slice(0, 3);
  }

  // Short replies stay as 1 crisp bubble
  if (trimmed.length <= 24) {
    return [trimmed];
  }

  // Split by strong sentence-ending punctuation
  const sentences = trimmed
    .split(/(?<=[。！？!?~～])\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) {
    return [trimmed];
  }

  // Group into 2-3 balanced bubbles (avoiding 1-2 char orphans)
  const bubbles: string[] = [];
  for (const seg of sentences) {
    if (bubbles.length === 0) {
      bubbles.push(seg);
    } else if (seg.length <= 4 && bubbles.length >= 1) {
      bubbles[bubbles.length - 1] += seg;
    } else if (bubbles.length < 3) {
      bubbles.push(seg);
    } else {
      bubbles[bubbles.length - 1] += ` ${seg}`;
    }
  }

  return bubbles.slice(0, 3);
}

/**
 * Estimates a realistic voice message duration in seconds (3s - 18s) from Chinese text length.
 */
export function estimateVoiceDurationSec(text: string): number {
  const cleanLen = text.replace(/\s+/g, '').length;
  return Math.max(3, Math.min(18, Math.round(cleanLen / 4.2) + 1));
}

/**
 * Generates deterministic pseudo-waveform bar heights for a voice message bubble.
 */
export function buildVoiceWaveform(seedText: string, barCount = 12): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < barCount; i++) {
    hash = Math.imul(hash ^ (i + 17), 16777619);
    const normalized = (Math.abs(hash) % 70) + 25; // 25% - 95%
    bars.push(normalized);
  }
  return bars;
}
