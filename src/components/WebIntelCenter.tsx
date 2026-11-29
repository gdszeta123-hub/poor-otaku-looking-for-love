import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  Trash2,
  CheckCircle2,
  PauseCircle,
} from 'lucide-react';
import { PRESET_INTEL_TOPICS_BY_GENDER } from '../data/presets';
import type { UserProfile, WebIntelItem } from '../types/training';

interface WebIntelCenterProps {
  intelItems: WebIntelItem[];
  userProfile: UserProfile;
  privacyMaskEnabled?: boolean;
  autoLearnEnabled: boolean;
  onToggleAutoLearn: () => void;
  isLearning: boolean;
  learningError: string | null;
  onSwitchToFastEngine: () => void;
  onLearnTopic: (query: string, category: WebIntelItem['category']) => Promise<void>;
  onToggleIntelEnabled: (id: string) => void;
  onDeleteIntel: (id: string) => void;
  onClearAllIntel: () => void;
}

export function WebIntelCenter({
  intelItems,
  userProfile,
  privacyMaskEnabled = false,
  autoLearnEnabled,
  onToggleAutoLearn,
  isLearning,
  learningError,
  onSwitchToFastEngine,
  onLearnTopic,
  onToggleIntelEnabled,
  onDeleteIntel,
  onClearAllIntel,
}: WebIntelCenterProps) {
  const [customQuery, setCustomQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<WebIntelItem['category']>('游戏同好热点');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [expandedIntelIds, setExpandedIntelIds] = useState<Record<string, boolean>>({});

  const activeCount = intelItems.filter((i) => i.enabledInTraining).length;
  const presetTopics = PRESET_INTEL_TOPICS_BY_GENDER[userProfile.gender];

  const handleSubmitCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQuery.trim() || isLearning) return;
    await onLearnTopic(customQuery.trim(), selectedCategory);
    setCustomQuery('');
  };

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8">
      {/* Header — compact on mobile, full editorial on desktop */}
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
            通过实时联网搜索 API 持续吸收当下热门联机游戏、{userProfile.gender === 'female' ? '男性心理与互动信号' : '女性玩家关注点'}、约会地点灵感与婚恋沟通趋势，并自动注入模拟演练与狗头军师分析引擎，保持训练内容的时效性。
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <div className="hidden lg:block text-xs text-[#526071] font-mono-num">
            <span>已收录 {intelItems.length} 条</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>训练生效中 {activeCount} 条</span>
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

          <button
            type="button"
            disabled={intelItems.length === 0}
            onClick={() => setConfirmClearOpen((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-[#526071] bg-white border border-[#D0D5DD] hover:border-[#DC2626] hover:text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="sm:hidden">清空</span>
            <span className="hidden sm:inline">清空全部记录</span>
          </button>
        </div>
      </div>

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

      {/* Custom Search & Preset Learning Triggers */}
      <div className="mt-4 sm:mt-6 bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-6">
        <form onSubmit={handleSubmitCustom} className="flex flex-col md:flex-row gap-2.5 sm:gap-3">
          <div className="flex-1 relative">
            <Globe className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={customQuery}
              onChange={(e) => setCustomQuery(e.target.value)}
              placeholder={`搜索新课题，如“${!privacyMaskEnabled && userProfile.city ? userProfile.city : '本地'}周末游戏同好约会好去处”`}
              className="w-full pl-10 pr-3.5 py-2.5 min-h-[44px] text-base sm:text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2554C7] focus:bg-white transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 md:contents">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as WebIntelItem['category'])}
              aria-label="情报分类"
              className="px-3 py-2.5 min-h-[44px] text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#2554C7]"
            >
              <option value="游戏同好热点">游戏同好热点</option>
              <option value="高情商沟通趋势">高情商沟通趋势</option>
              <option value="约会场景灵感">约会场景灵感</option>
              <option value="长期婚恋洞察">长期婚恋洞察</option>
              <option value="自定义研习">自定义研习</option>
            </select>

            <button
              type="submit"
              disabled={isLearning || !customQuery.trim()}
              className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] disabled:bg-[#94A3B8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {isLearning ? (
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

        {/* Preset Quick-Learn Topics — horizontal swipe strip on mobile, 4-col grid on desktop */}
        <div className="mt-4 sm:mt-5 pt-4 sm:pt-5 border-t border-[#F1F5F9]">
          <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
            <p className="text-xs font-medium text-[#526071]">
              一键定向更新时效学习包
              <span className="hidden sm:inline">（自动结合你档案中的游戏爱好与城市）</span>
            </p>
            <span className="sm:hidden text-[11px] text-[#94A3B8]">左右滑动</span>
          </div>
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 -mx-1 px-1 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3 sm:overflow-visible sm:mx-0 sm:px-0 sm:pb-0 no-scrollbar">
            {presetTopics.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={isLearning}
                onClick={() => onLearnTopic(preset.query, preset.category)}
                className="w-[216px] shrink-0 snap-start sm:w-auto text-left p-3 sm:p-3.5 min-h-[72px] rounded-lg border border-[#E4E7EC] hover:border-[#2554C7] hover:bg-[#F8FAFF] active:bg-[#EEF3FC] transition-colors disabled:opacity-60 cursor-pointer"
              >
                <div className="text-[11px] sm:text-xs text-[#2554C7] font-medium">{preset.category}</div>
                <div className="mt-1 text-xs sm:text-sm font-medium text-[#111827] leading-snug line-clamp-2">
                  {preset.label}
                </div>
              </button>
            ))}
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

      {/* Learned Knowledge Feed */}
      <div className="mt-5 sm:mt-8 space-y-3.5 sm:space-y-5">
        {intelItems.length === 0 ? (
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-8 sm:p-12 text-center">
            <Globe className="w-8 h-8 text-[#94A3B8] mx-auto mb-3" />
            <h2 className="text-base font-semibold text-[#111827]">
              尚未收录实时联网学习包
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-[#526071] max-w-md mx-auto leading-relaxed">
              点击上方任意推荐课题，或输入你关心的游戏、约会与沟通问题，平台将实时联网检索最新趋势并提炼为教练分析依据。
            </p>
          </div>
        ) : (
          intelItems.map((item) => {
            const isExpanded = Boolean(expandedIntelIds[item.id]);
            return (
              <article
                key={item.id}
                className="bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 pb-3.5 sm:pb-4 border-b border-[#F1F5F9]">
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-semibold text-[#111827] leading-snug">
                      {item.topic}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B] font-mono-num">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(item.learnedAt).toLocaleDateString('zh-CN')}</span>
                      <span className="hidden sm:inline" aria-hidden="true">·</span>
                      <span className="hidden sm:inline">
                        {item.enabledInTraining ? '已注入模拟教练' : '暂未注入训练'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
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
                      查看核心趋势 / 聊天切入点 / 避坑 ({item.keyTakeaways.length + item.conversationHooks.length + item.avoidMistakes.length} 条)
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
                    <h3 className="text-xs font-semibold text-[#111827] mb-2">核心趋势洞察</h3>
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
                    <h3 className="text-xs font-semibold text-[#15803D] mb-2">可直接使用的聊天切入点</h3>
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
                    <h3 className="text-xs font-semibold text-[#D95D39] mb-2">近期高频避坑提醒</h3>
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
                      {item.sources.map((src, idx) => (
                        <a
                          key={idx}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#2554C7] hover:underline max-w-full sm:max-w-xs truncate"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{src.title}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
