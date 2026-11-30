import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FolderKanban,
  Globe,
  Layers,
  Loader2,
  PauseCircle,
  RefreshCw,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { PRESET_INTEL_TOPICS_BY_GENDER } from '../data/presets';
import type {
  PresetIntelTopic,
  UserProfile,
  WebIntelCategory,
  WebIntelCurateReport,
  WebIntelItem,
} from '../types/training';
import {
  ALL_WEB_INTEL_CATEGORIES,
  CORE_WEB_INTEL_CATEGORIES,
  WEB_INTEL_CATEGORY_META,
  deduplicateWebIntelItems,
  matchPresetForIntelItem,
} from '../utils/webIntelDedup';
import { sanitizeExternalHttpUrl } from '../utils/privacyGuard';

interface WebIntelCenterProps {
  intelItems: WebIntelItem[];
  userProfile: UserProfile;
  privacyMaskEnabled?: boolean;
  autoLearnEnabled: boolean;
  onToggleAutoLearn: () => void;
  isLearning: boolean;
  learningTargetId?: string | null;
  learningError: string | null;
  isCurating?: boolean;
  lastCurateReport?: WebIntelCurateReport | null;
  onDismissCurateReport?: () => void;
  onCurateIntel?: () => Promise<void>;
  onSwitchToFastEngine: () => void;
  onLearnTopic: (
    query: string,
    category: WebIntelCategory,
    options?: { presetId?: string }
  ) => Promise<void>;
  onDeduplicateIntel?: () => number;
  onToggleIntelEnabled: (id: string) => void;
  onDeleteIntel: (id: string) => void;
  onClearAllIntel: () => void;
}

type FeedFilterCategory = 'all' | WebIntelCategory;
type FeedDisplayMode = 'grouped' | 'timeline';

export function WebIntelCenter({
  intelItems,
  userProfile,
  privacyMaskEnabled = false,
  autoLearnEnabled,
  onToggleAutoLearn,
  isLearning,
  learningTargetId = null,
  learningError,
  isCurating = false,
  lastCurateReport = null,
  onDismissCurateReport,
  onCurateIntel,
  onSwitchToFastEngine,
  onLearnTopic,
  onDeduplicateIntel,
  onToggleIntelEnabled,
  onDeleteIntel,
  onClearAllIntel,
}: WebIntelCenterProps) {
  const [customQuery, setCustomQuery] = useState('');
  const [archiveSearch, setArchiveSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<WebIntelCategory>('游戏同好热点');
  const [activePresetCategory, setActivePresetCategory] =
    useState<Exclude<WebIntelCategory, '自定义研习'>>('游戏同好热点');
  const [feedFilter, setFeedFilter] = useState<FeedFilterCategory>('all');
  const [displayMode, setDisplayMode] = useState<FeedDisplayMode>('grouped');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [dedupNotice, setDedupNotice] = useState<string | null>(null);
  const [expandedIntelIds, setExpandedIntelIds] = useState<Record<string, boolean>>({});
  const isBusy = isLearning || isCurating;

  const activeCount = intelItems.filter((i) => i.enabledInTraining).length;
  const presetTopics = PRESET_INTEL_TOPICS_BY_GENDER[userProfile.gender];

  // Map each preset topic id -> its latest matched learned record (supports legacy records too)
  const learnedByPresetId = useMemo(() => {
    const map = new Map<string, WebIntelItem>();
    for (const item of intelItems) {
      const matched = matchPresetForIntelItem(item, presetTopics);
      if (matched) {
        const prev = map.get(matched.id);
        const prevTs = prev ? Date.parse(prev.learnedAt) || 0 : 0;
        const curTs = Date.parse(item.learnedAt) || 0;
        if (!prev || curTs >= prevTs) {
          map.set(matched.id, item);
        }
      }
    }
    return map;
  }, [intelItems, presetTopics]);

  // Detect any remaining similar/duplicate records so user gets one-click merge feedback
  const detectedDuplicateCount = useMemo(
    () => deduplicateWebIntelItems(intelItems, presetTopics).removedCount,
    [intelItems, presetTopics]
  );

  // Category item counts for filter bar
  const categoryCounts = useMemo(() => {
    const counts: Record<WebIntelCategory, number> = {
      游戏同好热点: 0,
      高情商沟通趋势: 0,
      约会场景灵感: 0,
      长期婚恋洞察: 0,
      自定义研习: 0,
    };
    for (const item of intelItems) {
      if (counts[item.category] !== undefined) {
        counts[item.category] += 1;
      } else {
        counts.自定义研习 += 1;
      }
    }
    return counts;
  }, [intelItems]);

  // Coverage stats per core preset category (x / 3)
  const presetCoverageByCategory = useMemo(() => {
    const stats: Record<
      Exclude<WebIntelCategory, '自定义研习'>,
      { learned: number; total: number }
    > = {
      游戏同好热点: { learned: 0, total: 0 },
      高情商沟通趋势: { learned: 0, total: 0 },
      约会场景灵感: { learned: 0, total: 0 },
      长期婚恋洞察: { learned: 0, total: 0 },
    };
    for (const preset of presetTopics) {
      stats[preset.category].total += 1;
      if (learnedByPresetId.has(preset.id)) {
        stats[preset.category].learned += 1;
      }
    }
    return stats;
  }, [presetTopics, learnedByPresetId]);

  const activeCategoryPresets = useMemo(
    () => presetTopics.filter((p) => p.category === activePresetCategory),
    [presetTopics, activePresetCategory]
  );

  const filteredItems = useMemo(() => {
    const byCategory =
      feedFilter === 'all' ? intelItems : intelItems.filter((item) => item.category === feedFilter);
    const keyword = archiveSearch.trim().toLowerCase();
    if (!keyword) return byCategory;
    return byCategory.filter((item) => {
      const haystack = [
        item.topic,
        item.category,
        item.summary,
        ...item.keyTakeaways,
        ...item.conversationHooks,
        ...item.avoidMistakes,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(keyword);
    });
  }, [intelItems, feedFilter, archiveSearch]);

  const groupedSections = useMemo(() => {
    const categoriesToShow =
      feedFilter === 'all' ? ALL_WEB_INTEL_CATEGORIES : [feedFilter];
    return categoriesToShow
      .map((cat) => ({
        category: cat,
        meta: WEB_INTEL_CATEGORY_META[cat],
        items: filteredItems.filter((item) => item.category === cat),
      }))
      .filter((section) => section.items.length > 0);
  }, [filteredItems, feedFilter]);

  const handleSubmitCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQuery.trim() || isBusy) return;
    await onLearnTopic(customQuery.trim(), selectedCategory);
    setCustomQuery('');
  };

  const handleRunDedup = () => {
    if (!onDeduplicateIntel || isBusy) return;
    const removed = onDeduplicateIntel();
    setDedupNotice(
      removed > 0
        ? `已自动合并 ${removed} 条重复/相似课题，并保留最新检索内容与全部参考来源。`
        : '核验完成：当前收录的课题均相互独立，无重复或高度重叠项。'
    );
  };

  const handleRunSmartCurate = async () => {
    if (!onCurateIntel || isBusy || intelItems.length === 0) return;
    setDedupNotice(null);
    await onCurateIntel();
  };

  const handleLearnPreset = async (preset: PresetIntelTopic) => {
    if (isBusy) return;
    setDedupNotice(null);
    await onLearnTopic(preset.query, preset.category, { presetId: preset.id });
  };

  const handleRefreshItem = async (item: WebIntelItem) => {
    if (isBusy) return;
    const matchedPreset = matchPresetForIntelItem(item, presetTopics);
    const refreshQuery = item.sourceQuery || matchedPreset?.query || item.topic;
    await onLearnTopic(refreshQuery, item.category, {
      presetId: item.presetId || matchedPreset?.id,
    });
  };

  const renderIntelCard = (item: WebIntelItem) => {
    const isExpanded = Boolean(expandedIntelIds[item.id]);
    const matchedPreset = matchPresetForIntelItem(item, presetTopics);
    const meta = WEB_INTEL_CATEGORY_META[item.category] ?? WEB_INTEL_CATEGORY_META.自定义研习;
    const refreshKey = item.presetId || matchedPreset?.id || item.sourceQuery || item.topic;
    const isRefreshingThis = isLearning && learningTargetId === refreshKey;

    return (
      <article
        key={item.id}
        className="bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-5 transition-colors hover:border-[#CBD5E1]"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 pb-3.5 border-b border-[#F1F5F9]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded-md border ${meta.badgeClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                {item.category}
              </span>
              {matchedPreset && (
                <span className="text-[11px] text-[#64748B] truncate max-w-[260px]">
                  对应专题：{matchedPreset.label}
                </span>
              )}
            </div>
            <h3 className="text-base sm:text-lg font-semibold text-[#111827] leading-snug">
              {item.topic}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B] font-mono-num">
              <span>更新于 {new Date(item.learnedAt).toLocaleDateString('zh-CN')}</span>
              <span aria-hidden="true">·</span>
              <span>{item.enabledInTraining ? '已注入模拟教练' : '暂未注入训练'}</span>
              {item.sources.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{item.sources.length} 条来源</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleRefreshItem(item)}
              title="原地联网刷新此课题（自动覆盖旧版，不产生重复条目）"
              className="inline-flex items-center justify-center gap-1 px-2.5 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#2554C7] hover:text-[#2554C7] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              {isRefreshingThis ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCw className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">更新</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleIntelEnabled(item.id)}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                item.enabledInTraining
                  ? 'border-[#15803D]/30 bg-[#F0FDF4] text-[#15803D]'
                  : 'border-[#D0D5DD] bg-white text-[#526071] hover:text-[#111827]'
              }`}
            >
              {item.enabledInTraining ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  训练生效中
                </>
              ) : (
                <>
                  <PauseCircle className="w-3.5 h-3.5" />
                  已暂停注入
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onDeleteIntel(item.id)}
              aria-label="删除此条学习记录"
              className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 p-2 sm:p-1.5 text-[#64748B] hover:text-[#DC2626] border border-[#E4E7EC] sm:border-transparent rounded-lg hover:bg-[#FEF2F2] transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <p className="mt-3 sm:mt-4 text-sm text-[#334155] leading-relaxed">{item.summary}</p>

        {/* Mobile Expand/Collapse Toggle for Detailed Bullets */}
        <button
          type="button"
          onClick={() =>
            setExpandedIntelIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
          }
          className="md:hidden mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2.5 min-h-[42px] text-xs font-medium text-[#2554C7] bg-[#F8FAFF] border border-[#DBEAFE] rounded-lg active:bg-[#EEF3FC] transition-colors cursor-pointer"
        >
          {isExpanded ? (
            <>
              收起趋势、话术与避坑详情
              <ChevronUp className="w-4 h-4" />
            </>
          ) : (
            <>
              查看核心趋势 / 聊天切入点 / 避坑 (
              {item.keyTakeaways.length +
                item.conversationHooks.length +
                item.avoidMistakes.length}{' '}
              条)
              <ChevronDown className="w-4 h-4" />
            </>
          )}
        </button>

        <div
          className={`mt-4 sm:mt-5 grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 pt-4 border-t border-[#F1F5F9] ${
            isExpanded ? 'grid' : 'hidden md:grid'
          }`}
        >
          <div>
            <h4 className="text-xs font-semibold text-[#111827] mb-2">核心趋势洞察</h4>
            <ul className="space-y-1.5 text-sm text-[#475569] leading-relaxed">
              {item.keyTakeaways.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-[#2554C7] select-none">•</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#15803D] mb-2">可直接使用的聊天切入点</h4>
            <ul className="space-y-1.5 text-sm text-[#475569] leading-relaxed">
              {item.conversationHooks.map((hook, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-[#15803D] select-none">•</span>
                  <span>{hook}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#D95D39] mb-2">近期高频避坑提醒</h4>
            <ul className="space-y-1.5 text-sm text-[#475569] leading-relaxed">
              {item.avoidMistakes.map((mistake, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-[#D95D39] select-none">•</span>
                  <span>{mistake}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {item.sources.length > 0 && (
          <div
            className={`mt-4 sm:mt-5 pt-3.5 sm:pt-4 border-t border-[#F1F5F9] ${
              isExpanded ? 'block' : 'hidden md:block'
            }`}
          >
            <div className="text-xs text-[#64748B] mb-2">实时联网参考来源</div>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {item.sources.map((src, idx) => {
                const safeUri = sanitizeExternalHttpUrl(src.uri);
                if (!safeUri) {
                  return (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 text-xs text-[#64748B] max-w-full sm:max-w-xs truncate"
                    >
                      <span className="truncate">{src.title}</span>
                    </span>
                  );
                }
                return (
                  <a
                    key={idx}
                    href={safeUri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#2554C7] hover:underline max-w-full sm:max-w-xs truncate"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span className="truncate">{src.title}</span>
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 lg:gap-4 pb-4 lg:pb-6 border-b border-[#E4E7EC]">
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h1 className="text-xl sm:text-3xl font-semibold tracking-tight text-[#111827]">
              实时联网学习中心
            </h1>
            <span className="lg:hidden text-xs text-[#526071] font-mono-num shrink-0">
              收录 {intelItems.length} · 生效 {activeCount}
            </span>
          </div>
          <p className="hidden sm:block mt-2 text-sm text-[#526071] max-w-2xl leading-relaxed">
            按四大专项体系结构化沉淀当下热门联机游戏、
            {userProfile.gender === 'female' ? '男性心理与互动信号' : '女性玩家关注点'}
            、约会场景灵感与长期婚恋洞察。相同或相似课题自动原地合并更新，杜绝重复冗余，持续注入模拟演练与狗头军师教练。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="hidden lg:block text-xs text-[#526071] font-mono-num">
            <span>已收录 {intelItems.length} 项</span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>训练生效中 {activeCount} 项</span>
          </div>

          <button
            type="button"
            onClick={onToggleAutoLearn}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              autoLearnEnabled
                ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                : 'bg-white border-[#D0D5DD] text-[#344054] hover:bg-[#F9FAFB]'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            {autoLearnEnabled ? '自动联网学习：开' : '自动联网学习：关'}
          </button>

          {onCurateIntel && (
            <button
              type="button"
              disabled={isBusy || intelItems.length === 0}
              onClick={() => void handleRunSmartCurate()}
              title="调用 AI 自动合并重复课题、清理过期或低质量内容、精简提炼要点并重新精准归类"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] disabled:bg-[#94A3B8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {isCurating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>智能梳理中...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>智能梳理</span>
                </>
              )}
            </button>
          )}

          {onDeduplicateIntel && detectedDuplicateCount > 0 && (
            <button
              type="button"
              disabled={isBusy}
              onClick={handleRunDedup}
              title="本地快速合并高度相似的重复卡片（不消耗 API）"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-xs font-medium rounded-lg border bg-[#FFFBEB] border-[#F59E0B] text-[#B45309] hover:bg-[#FEF3C7] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>快速去重 ({detectedDuplicateCount})</span>
            </button>
          )}

          <button
            type="button"
            disabled={isBusy || intelItems.length === 0}
            onClick={() => setConfirmClearOpen((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-[#526071] bg-white border border-[#D0D5DD] hover:border-[#DC2626] hover:text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="sm:hidden">清空</span>
            <span className="hidden sm:inline">清空全部</span>
          </button>
        </div>
      </div>

      {lastCurateReport && (
        <div className="mt-3 sm:mt-4 p-4 rounded-xl bg-white border border-[#C7D8F8] border-l-4 border-l-[#2554C7]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D429E]">
                  <Wand2 className="w-3.5 h-3.5" />
                  AI 智能梳理完成
                </span>
                <span className="text-[11px] text-[#64748B] font-mono-num">
                  {new Date(lastCurateReport.curatedAt).toLocaleTimeString('zh-CN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="mt-1 text-sm text-[#1E293B] leading-relaxed">
                {lastCurateReport.summaryNote}
              </p>
            </div>
            {onDismissCurateReport && (
              <button
                type="button"
                onClick={onDismissCurateReport}
                aria-label="关闭梳理报告"
                className="p-1 text-[#64748B] hover:text-[#111827] rounded-md hover:bg-[#F1F5F9] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-[#F1F5F9]">
            <div className="px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#E4E7EC]">
              <div className="text-[11px] text-[#64748B]">知识库精简</div>
              <div className="mt-0.5 text-sm font-semibold text-[#111827] font-mono-num">
                {lastCurateReport.originalCount} → {lastCurateReport.curatedCount} 条
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#E4E7EC]">
              <div className="text-[11px] text-[#64748B]">合并重复项</div>
              <div className="mt-0.5 text-sm font-semibold text-[#1D429E] font-mono-num">
                {lastCurateReport.mergedCount} 条
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#E4E7EC]">
              <div className="text-[11px] text-[#64748B]">清理低质/过期</div>
              <div className="mt-0.5 text-sm font-semibold text-[#D95D39] font-mono-num">
                {lastCurateReport.prunedCount} 条
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#E4E7EC]">
              <div className="text-[11px] text-[#64748B]">重分类归档</div>
              <div className="mt-0.5 text-sm font-semibold text-[#15803D] font-mono-num">
                {lastCurateReport.recategorizedCount} 条
              </div>
            </div>
          </div>

          {lastCurateReport.actions.length > 0 && (
            <ul className="mt-3 pt-2.5 border-t border-[#F1F5F9] space-y-1 text-xs text-[#475569]">
              {lastCurateReport.actions.map((action, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-[#2554C7] select-none">•</span>
                  <span>{action}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {dedupNotice && (
        <div className="mt-3 sm:mt-4 p-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] flex items-center justify-between gap-3 text-xs text-[#166534]">
          <span>{dedupNotice}</span>
          <button
            type="button"
            onClick={() => setDedupNotice(null)}
            className="text-[#15803D] font-medium hover:underline shrink-0 cursor-pointer"
          >
            知道了
          </button>
        </div>
      )}

      {confirmClearOpen && intelItems.length > 0 && (
        <div className="mt-3 sm:mt-4 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#991B1B]">
            确定清空当前全部 {intelItems.length} 条本地联网学习情报记录？
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmClearOpen(false)}
              className="px-3 py-2 sm:py-1 text-xs font-medium text-[#475569] bg-white border border-[#D0D5DD] rounded-md cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                onClearAllIntel();
                setConfirmClearOpen(false);
              }}
              className="px-3 py-2 sm:py-1 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-md cursor-pointer"
            >
              确认清空
            </button>
          </div>
        </div>
      )}

      {/* Custom Search + Categorized 4x3 Curriculum Presets */}
      <div className="mt-4 sm:mt-6 bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-6">
        <form onSubmit={handleSubmitCustom} className="flex flex-col md:flex-row gap-2.5 sm:gap-3">
          <div className="flex-1 relative">
            <Globe className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={customQuery}
              onChange={(e) => setCustomQuery(e.target.value)}
              placeholder={`搜索新课题，如“${
                !privacyMaskEnabled && userProfile.city ? userProfile.city : '本地'
              }周末游戏同好约会好去处”`}
              className="w-full pl-10 pr-3.5 py-2.5 min-h-[44px] text-base sm:text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2554C7] focus:bg-white transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 md:contents">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as WebIntelCategory)}
              aria-label="情报分类"
              className="px-3 py-2.5 min-h-[44px] text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#2554C7]"
            >
              {ALL_WEB_INTEL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={isBusy || !customQuery.trim()}
              className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] disabled:bg-[#94A3B8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {isLearning && !presetTopics.some((p) => p.id === learningTargetId) ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  学习中...
                </>
              ) : (
                '立即联网学习'
              )}
            </button>
          </div>
        </form>

        {/* Categorized Preset Topics (4 pillars x 3 mutually exclusive topics) */}
        <div className="mt-5 pt-5 border-t border-[#F1F5F9]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-xs sm:text-sm font-semibold text-[#111827]">
                专项课题库（四大分类 · 12 项独立子课题）
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {WEB_INTEL_CATEGORY_META[activePresetCategory].description}；重复点击已收录课题会原地更新，不会产生重复记录。
              </p>
            </div>
          </div>

          {/* 4 Category Switcher Tabs */}
          <div
            role="tablist"
            aria-label="专项课题分类"
            className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3 border-b border-[#F1F5F9] no-scrollbar"
          >
            {CORE_WEB_INTEL_CATEGORIES.map((cat) => {
              const isSelected = activePresetCategory === cat;
              const stats = presetCoverageByCategory[cat];
              const meta = WEB_INTEL_CATEGORY_META[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setActivePresetCategory(cat);
                    setSelectedCategory(cat);
                  }}
                  className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                      : 'bg-white border-[#E4E7EC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#111827]'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />
                  <span>{cat}</span>
                  <span className="font-mono-num text-[11px] opacity-80">
                    {stats.learned}/{stats.total}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 3 Non-overlapping Topics Under Active Category */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {activeCategoryPresets.map((preset) => {
              const existingRecord = learnedByPresetId.get(preset.id);
              const isLoadingThis = isLearning && learningTargetId === preset.id;
              const meta = WEB_INTEL_CATEGORY_META[preset.category];

              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleLearnPreset(preset)}
                  className={`text-left p-3.5 rounded-xl border transition-colors disabled:opacity-60 cursor-pointer flex flex-col justify-between gap-2.5 ${
                    existingRecord
                      ? 'bg-[#FAFCFF] border-[#C7D8F8] hover:border-[#2554C7]'
                      : 'bg-white border-[#E4E7EC] hover:border-[#2554C7] hover:bg-[#F8FAFF]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-semibold ${meta.accentTextClass}`}
                      >
                        {preset.category}
                      </span>
                      {isLoadingThis ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2554C7]">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          检索中
                        </span>
                      ) : existingRecord ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D]">
                          <CheckCircle2 className="w-3 h-3" />
                          已收录 · 点此更新
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#64748B]">待学习</span>
                      )}
                    </div>
                    <div className="mt-1.5 text-sm font-semibold text-[#111827] leading-snug">
                      {preset.label}
                    </div>
                    <p className="mt-1 text-xs text-[#526071] leading-relaxed">
                      {preset.focusHint}
                    </p>
                  </div>

                  {existingRecord && (
                    <div className="pt-2 border-t border-[#E4E7EC]/70 text-[11px] text-[#64748B] font-mono-num flex items-center justify-between">
                      <span>上次更新 {new Date(existingRecord.learnedAt).toLocaleDateString('zh-CN')}</span>
                      <span>{existingRecord.enabledInTraining ? '生效中' : '已暂停'}</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {learningError && (
          <div className="mt-4 p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-sm text-[#991B1B] flex flex-wrap items-center justify-between gap-3">
            <span>{learningError}</span>
            <button
              type="button"
              onClick={onSwitchToFastEngine}
              className="px-3 py-2 sm:py-1.5 text-xs font-medium bg-white border border-[#FCA5A5] text-[#991B1B] hover:bg-[#FEE2E2] rounded-md whitespace-nowrap cursor-pointer"
            >
              一键切换可用备用通道
            </button>
          </div>
        )}
      </div>

      {/* Category Filter + Archive Search + View Mode Toolbar for Learned Archive */}
      {intelItems.length > 0 && (
        <div className="mt-6 flex flex-col gap-3 pb-3 border-b border-[#E4E7EC]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
              <button
                type="button"
                onClick={() => setFeedFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  feedFilter === 'all'
                    ? 'bg-[#111827] border-[#111827] text-white'
                    : 'bg-white border-[#E4E7EC] text-[#475569] hover:text-[#111827]'
                }`}
              >
                全部课题 ({intelItems.length})
              </button>
              {ALL_WEB_INTEL_CATEGORIES.map((cat) => {
                const count = categoryCounts[cat];
                if (count === 0 && feedFilter !== cat) return null;
                const isSelected = feedFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFeedFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                        : 'bg-white border-[#E4E7EC] text-[#475569] hover:text-[#111827]'
                    }`}
                  >
                    {WEB_INTEL_CATEGORY_META[cat].shortLabel} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative flex-1 sm:flex-none sm:w-56">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={archiveSearch}
                  onChange={(e) => setArchiveSearch(e.target.value)}
                  placeholder="检索已收录要点或话术..."
                  aria-label="检索已收录知识库"
                  className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-[#D0D5DD] rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2554C7] transition-colors"
                />
                {archiveSearch && (
                  <button
                    type="button"
                    onClick={() => setArchiveSearch('')}
                    aria-label="清空检索关键词"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {feedFilter === 'all' && (
                <div className="inline-flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setDisplayMode('grouped')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      displayMode === 'grouped'
                        ? 'bg-white text-[#1D429E] shadow-xs'
                        : 'text-[#526071] hover:text-[#111827]'
                    }`}
                  >
                    <FolderKanban className="w-3.5 h-3.5" />
                    按分类归档
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisplayMode('timeline')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      displayMode === 'timeline'
                        ? 'bg-white text-[#1D429E] shadow-xs'
                        : 'text-[#526071] hover:text-[#111827]'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    按时间排序
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Learned Knowledge Feed */}
      <div className="mt-5 sm:mt-6 space-y-6">
        {intelItems.length === 0 ? (
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-8 sm:p-12 text-center">
            <Globe className="w-8 h-8 text-[#94A3B8] mx-auto mb-3" />
            <h2 className="text-base font-semibold text-[#111827]">
              尚未收录实时联网学习包
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-[#526071] max-w-md mx-auto leading-relaxed">
              点击上方四大分类中的任意子课题，或输入你关心的游戏、约会与沟通问题，平台将实时联网检索最新趋势并归类沉淀为教练分析依据。
            </p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-8 text-center">
            <Layers className="w-7 h-7 text-[#94A3B8] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#111827]">
              {archiveSearch.trim()
                ? `未找到包含「${archiveSearch.trim()}」的已收录课题`
                : '当前分类下暂无已收录课题'}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              {archiveSearch.trim()
                ? '可清空检索词，或点击上方「智能梳理」优化知识库标题与分类。'
                : '可直接在上方专项课题库点击对应子课题进行联网学习。'}
            </p>
          </div>
        ) : feedFilter === 'all' && displayMode === 'grouped' ? (
          groupedSections.map((section) => (
            <section key={section.category} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${section.meta.dotClass}`} />
                  <h2 className="text-sm sm:text-base font-semibold text-[#111827]">
                    {section.category}
                  </h2>
                  <span className="text-xs font-mono-num text-[#64748B]">
                    ({section.items.length})
                  </span>
                </div>
                <span className="text-xs text-[#64748B]">{section.meta.description}</span>
              </div>
              <div className="space-y-3.5">{section.items.map(renderIntelCard)}</div>
            </section>
          ))
        ) : (
          <div className="space-y-3.5">{filteredItems.map(renderIntelCard)}</div>
        )}
      </div>
    </div>
  );
}
