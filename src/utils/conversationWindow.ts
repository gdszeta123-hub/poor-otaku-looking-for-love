import type { ChatMessage, ConversationRollingSummary } from '../types/training';

/**
 * Sliding-window conversation summarization thresholds.
 * - Triggers automatically once a single practice session exceeds 20 user turns
 *   (or 24 dialog messages in multi-bubble chats).
 * - Always preserves the most recent 12 dialog messages verbatim so persona voice,
 *   immediacy, and turn-by-turn coaching stay crisp while earlier turns are folded
 *   into a compact structured summary.
 */
export const SLIDING_SUMMARY_ENABLED_STORAGE_KEY = 'tongpin_sliding_summary_enabled_v1';
export const SLIDING_SUMMARY_TRIGGER_TURNS = 20;
export const SLIDING_SUMMARY_TRIGGER_MESSAGES = 24;
export const SLIDING_RECENT_WINDOW_MESSAGES = 12;
export const SLIDING_RESUMMARIZE_STEP_MESSAGES = 8;
export const SLIDING_MANUAL_MIN_EARLY_MESSAGES = 4;

export interface SlidingWindowPlan {
  dialogMessages: ChatMessage[];
  totalUserTurns: number;
  recentWindowStartIdx: number;
  unsummarizedEarlyMessages: ChatMessage[];
  alreadySummarizedCount: number;
  alreadySummarizedTurns: number;
  nextLastSummarizedMessageId: string | null;
  nextSummarizedMessageCount: number;
  nextSummarizedTurnCount: number;
  shouldAutoSummarize: boolean;
  canManualSummarize: boolean;
}

function isDialogMessage(msg: ChatMessage): boolean {
  return (msg.role === 'user' || msg.role === 'persona') && !msg.isRecalledNotice;
}

export function computeSlidingWindowPlan(
  messages: ChatMessage[],
  currentSummary: ConversationRollingSummary | null
): SlidingWindowPlan {
  const dialogMessages = messages.filter(isDialogMessage);
  const totalUserTurns = dialogMessages.filter((m) => m.role === 'user').length;
  const recentWindowStartIdx = Math.max(0, dialogMessages.length - SLIDING_RECENT_WINDOW_MESSAGES);

  let summarizedBoundaryIdx = -1;
  if (currentSummary?.lastSummarizedMessageId) {
    summarizedBoundaryIdx = dialogMessages.findIndex(
      (m) => m.id === currentSummary.lastSummarizedMessageId
    );
  }

  const alreadySummarizedCount =
    summarizedBoundaryIdx >= 0
      ? summarizedBoundaryIdx + 1
      : currentSummary?.summarizedMessageCount ?? 0;
  const alreadySummarizedTurns =
    summarizedBoundaryIdx >= 0
      ? dialogMessages.slice(0, summarizedBoundaryIdx + 1).filter((m) => m.role === 'user').length
      : currentSummary?.summarizedTurnCount ?? 0;

  const sliceStart = summarizedBoundaryIdx >= 0 ? summarizedBoundaryIdx + 1 : 0;
  const unsummarizedEarlyMessages =
    recentWindowStartIdx > sliceStart
      ? dialogMessages.slice(sliceStart, recentWindowStartIdx)
      : [];

  const lastEarly =
    unsummarizedEarlyMessages.length > 0
      ? unsummarizedEarlyMessages[unsummarizedEarlyMessages.length - 1]
      : null;

  const nextSummarizedMessageCount =
    unsummarizedEarlyMessages.length > 0
      ? recentWindowStartIdx
      : alreadySummarizedCount;
  const nextSummarizedTurnCount =
    unsummarizedEarlyMessages.length > 0
      ? dialogMessages.slice(0, recentWindowStartIdx).filter((m) => m.role === 'user').length
      : alreadySummarizedTurns;

  const hasReachedInitialThreshold =
    totalUserTurns >= SLIDING_SUMMARY_TRIGGER_TURNS ||
    dialogMessages.length >= SLIDING_SUMMARY_TRIGGER_MESSAGES;

  const shouldAutoSummarize =
    unsummarizedEarlyMessages.length > 0 &&
    (currentSummary
      ? unsummarizedEarlyMessages.length >= SLIDING_RESUMMARIZE_STEP_MESSAGES
      : hasReachedInitialThreshold);

  const canManualSummarize =
    unsummarizedEarlyMessages.length >= SLIDING_MANUAL_MIN_EARLY_MESSAGES;

  return {
    dialogMessages,
    totalUserTurns,
    recentWindowStartIdx,
    unsummarizedEarlyMessages,
    alreadySummarizedCount,
    alreadySummarizedTurns,
    nextLastSummarizedMessageId: lastEarly?.id ?? currentSummary?.lastSummarizedMessageId ?? null,
    nextSummarizedMessageCount,
    nextSummarizedTurnCount,
    shouldAutoSummarize,
    canManualSummarize,
  };
}

/**
 * Returns the compact recent window of messages to transmit to LLM endpoints.
 * When a rolling summary exists, messages already folded into `summary` are omitted
 * (while preserving the initial opening scene context and the recent verbatim tail).
 */
export function buildSlidingWindowHistory(
  messages: ChatMessage[],
  summary: ConversationRollingSummary | null,
  maxRecentMessages = SLIDING_RECENT_WINDOW_MESSAGES + 2
): ChatMessage[] {
  if (!summary?.lastSummarizedMessageId) {
    return messages;
  }

  const boundaryIdx = messages.findIndex((m) => m.id === summary.lastSummarizedMessageId);
  if (boundaryIdx < 0) {
    return messages.slice(-maxRecentMessages);
  }

  const initialSceneContext = messages.find((m) => m.role === 'system' && !m.twistEvent);
  const afterBoundary = messages.slice(boundaryIdx + 1);
  const trimmedTail =
    afterBoundary.length > maxRecentMessages
      ? afterBoundary.slice(-maxRecentMessages)
      : afterBoundary;

  if (
    initialSceneContext &&
    !trimmedTail.some((m) => m.id === initialSceneContext.id)
  ) {
    return [initialSceneContext, ...trimmedTail];
  }
  return trimmedTail;
}

export function sanitizeConversationSummary(
  raw: unknown
): ConversationRollingSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<ConversationRollingSummary>;
  const summaryText = typeof obj.summaryText === 'string' ? obj.summaryText.trim().slice(0, 420) : '';
  if (!summaryText) return null;

  const cleanList = (arr: unknown, maxItems: number, maxLen: number): string[] =>
    Array.isArray(arr)
      ? arr
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .slice(0, maxItems)
          .map((item) => item.trim().slice(0, maxLen))
      : [];

  return {
    summaryText,
    keyFacts: cleanList(obj.keyFacts, 6, 90),
    emotionalArc:
      typeof obj.emotionalArc === 'string' ? obj.emotionalArc.trim().slice(0, 180) : '',
    openThreads: cleanList(obj.openThreads, 4, 90),
    avoidNotes: cleanList(obj.avoidNotes, 3, 90),
    summarizedMessageCount:
      typeof obj.summarizedMessageCount === 'number' && Number.isFinite(obj.summarizedMessageCount)
        ? Math.max(0, Math.min(999, Math.round(obj.summarizedMessageCount)))
        : 0,
    summarizedTurnCount:
      typeof obj.summarizedTurnCount === 'number' && Number.isFinite(obj.summarizedTurnCount)
        ? Math.max(0, Math.min(999, Math.round(obj.summarizedTurnCount)))
        : 0,
    lastSummarizedMessageId:
      typeof obj.lastSummarizedMessageId === 'string'
        ? obj.lastSummarizedMessageId.slice(0, 80)
        : '',
    updatedAt:
      typeof obj.updatedAt === 'string' ? obj.updatedAt.slice(0, 40) : new Date().toISOString(),
    usedModel: typeof obj.usedModel === 'string' ? obj.usedModel.slice(0, 64) : undefined,
  };
}

export function formatConversationSummaryBlock(
  summary: ConversationRollingSummary | null | undefined
): string {
  if (!summary || !summary.summaryText.trim()) return '';
  const lines: string[] = [
    `【早期对话关键信息摘要（滑动窗口记忆 · 已压缩前 ${summary.summarizedTurnCount} 轮 / ${summary.summarizedMessageCount} 条消息）】`,
    `- 脉络总览：${summary.summaryText}`,
  ];
  if (summary.keyFacts.length > 0) {
    lines.push(`- 双方已提及的关键事实与约定：${summary.keyFacts.join('；')}`);
  }
  if (summary.emotionalArc) {
    lines.push(`- 前期情绪与关系走势：${summary.emotionalArc}`);
  }
  if (summary.openThreads.length > 0) {
    lines.push(`- 未完话题/可继续延展的钩子：${summary.openThreads.join('；')}`);
  }
  if (summary.avoidNotes.length > 0) {
    lines.push(`- 已暴露的边界/雷区提醒：${summary.avoidNotes.join('；')}`);
  }
  lines.push('（请保持与上述早期记忆一致，不重复已问过的基础问题，也不要编造未发生过的约定。）');
  return `${lines.join('\n')}\n\n`;
}
