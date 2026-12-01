import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Compass,
  Copy,
  Download,
  FileText,
  Film,
  Flame,
  Loader2,
  MessageSquareQuote,
  NotebookPen,
  RefreshCw,
  RotateCcw,
  Sparkles,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  DebriefTriggerReason,
  DynamicBadgeSessionSnapshot,
  Persona,
  SessionAwardedDynamicBadge,
  SessionDebrief,
  UserProfile,
} from '../types/training';
import { exportDebriefsAsMarkdown } from '../utils/exportDebriefs';
import { exportSessionDebriefAsPdf } from '../utils/exportSessionDebriefPdf';
import { buildPrivacySafeProfile } from '../utils/privacyGuard';
import { getCategoryStyle } from './PracticeNotesPanel';
import { SessionReplayVideoPanel } from './SessionReplayVideoPanel';
import {
  SessionDynamicBadgeProgressHint,
  SessionDynamicBadgeShowcase,
} from './SessionDynamicBadgeShowcase';

interface DeepDebriefModalProps {
  isOpen: boolean;
  isLoading: boolean;
  error: string | null;
  debrief: SessionDebrief | null;
  messages: ChatMessage[];
  persona?: Persona;
  triggerReason: DebriefTriggerReason;
  personaName: string;
  stageName: string;
  userProfile: UserProfile;
  privacyMaskEnabled?: boolean;
  awardedDynamicBadges?: SessionAwardedDynamicBadge[];
  sessionDynamicSnapshot?: DynamicBadgeSessionSnapshot | null;
  onOpenDynamicBadges?: () => void;
  onClose: () => void;
  onContinueChat: () => void;
  onRestartDrill: () => void;
  onRetry: () => void;
  onSwitchEngine: () => void;
}

type DebriefSectionTab = 'all' | 'highlights' | 'painPoints' | 'advice' | 'replay';

const DIMENSION_LABELS: {
  key: 'humor' | 'empathy' | 'topicContinuity' | 'attraction' | 'sincerity';
  label: string;
}[] = [
  { key: 'humor', label: '幽默感' },
  { key: 'empathy', label: '共情力' },
  { key: 'topicContinuity', label: '话题延续' },
  { key: 'attraction', label: '吸引力' },
  { key: 'sincerity', label: '诚恳度' },
];

function getTriggerLabel(reason: DebriefTriggerReason, turnsCount?: number): string {
  switch (reason) {
    case 'completed_round':
      return `本轮 ${turnsCount ?? 5} 轮演练已完成 · 自动生成深度复盘`;
    case 'affinity_breakthrough':
      return '关系氛围突破高分节点 · 自动生成深度复盘';
    case 'affinity_crisis':
      return '互动遇到降温卡点 · 自动生成针对性救场复盘';
    default:
      return '本轮演练深度复盘摘要';
  }
}

export function DeepDebriefModal({
  isOpen,
  isLoading,
  error,
  debrief,
  messages,
  persona,
  triggerReason,
  personaName,
  stageName,
  userProfile,
  privacyMaskEnabled = false,
  awardedDynamicBadges = [],
  sessionDynamicSnapshot = null,
  onOpenDynamicBadges,
  onClose,
  onContinueChat,
  onRestartDrill,
  onRetry,
  onSwitchEngine,
}: DeepDebriefModalProps) {
  const [activeTab, setActiveTab] = useState<DebriefSectionTab>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportedFlag, setExportedFlag] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfExportedFlag, setPdfExportedFlag] = useState(false);
  const [pdfExportError, setPdfExportError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('all');
    setPdfExportError(null);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard failure in restricted environments
    }
  };

  const handleExportMarkdown = () => {
    if (!debrief) return;
    exportDebriefsAsMarkdown(
      [debrief],
      userProfile,
      `${debrief.personaName}-深度复盘`,
      privacyMaskEnabled
    );
    setExportedFlag(true);
    window.setTimeout(() => setExportedFlag(false), 2400);
  };

  const handleExportPdf = async () => {
    if (!debrief || isExportingPdf) return;
    setIsExportingPdf(true);
    setPdfExportError(null);
    try {
      await exportSessionDebriefAsPdf({
        debrief,
        messages,
        userProfile,
        persona,
        anonymize: privacyMaskEnabled,
      });
      setPdfExportedFlag(true);
      window.setTimeout(() => setPdfExportedFlag(false), 2600);
    } catch (err) {
      setPdfExportError(err instanceof Error ? err.message : 'PDF 导出失败，请重试');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const highlightsCount =
    debrief?.highlights?.length ?? debrief?.topGrowthPoints?.length ?? 0;
  const painPointsCount =
    debrief?.painPoints?.length ?? debrief?.recurringHabitsToFix?.length ?? 0;
  const adviceCount = debrief?.actionableAdvice?.length ?? 0;

  const affinityDeltaTotal =
    debrief && typeof debrief.initialAffinity === 'number'
      ? debrief.finalAffinity - debrief.initialAffinity
      : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deep-debrief-title"
      onClick={() => {
        if (!isLoading) onClose();
      }}
    >
      <div
        className="bg-white border border-[#E4E7EC] rounded-t-2xl sm:rounded-2xl max-w-4xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Editorial Header */}
        <header className="px-4 sm:px-6 py-3.5 sm:py-5 border-b border-[#E4E7EC] bg-[#FAFBFD] flex items-start justify-between gap-3 sm:gap-4 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#2554C7]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{getTriggerLabel(debrief?.triggerReason ?? triggerReason, debrief?.turnsCount)}</span>
            </div>
            <h2
              id="deep-debrief-title"
              className="text-base sm:text-xl font-semibold tracking-tight text-[#111827]"
            >
              与 {debrief?.personaName || personaName} 的对话深度复盘
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B]">
              <span>{debrief?.stageName || stageName}</span>
              {debrief?.scenarioTitle && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>剧本：{debrief.scenarioTitle}</span>
                </>
              )}
              {debrief?.difficultyBoost && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#C2410C]">
                    <Flame className="w-3 h-3" />
                    难度增强模式
                  </span>
                </>
              )}
              {debrief && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">共 {debrief.turnsCount} 轮互动</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">
                    关系温度参考 {debrief.finalAffinity}/100
                    {affinityDeltaTotal !== null && affinityDeltaTotal !== 0 && (
                      <span
                        className={
                          affinityDeltaTotal > 0 ? ' text-[#15803D] ml-1' : ' text-[#C2410C] ml-1'
                        }
                      >
                        ({affinityDeltaTotal > 0 ? `+${affinityDeltaTotal}` : affinityDeltaTotal})
                      </span>
                    )}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#111827] hover:bg-[#EEF2F6] transition-colors shrink-0 cursor-pointer"
            aria-label="关闭深度复盘弹窗"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Sub-navigation Tabs when loaded */}
        {!isLoading && !error && debrief && (
          <div className="px-6 py-2.5 border-b border-[#F1F5F9] bg-white flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1 p-0.5 bg-[#F1F5F9] rounded-lg overflow-x-auto">
              {(
                [
                  { id: 'all', label: '全部摘要' },
                  { id: 'highlights', label: `亮点拆解 (${highlightsCount})` },
                  { id: 'painPoints', label: `痛点与改写 (${painPointsCount})` },
                  { id: 'advice', label: `实操建议 (${adviceCount || 1})` },
                  { id: 'replay', label: '录像回放' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] sm:min-h-0 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#526071] hover:text-[#111827]'
                  }`}
                >
                  {tab.id === 'replay' && <Film className="w-3.5 h-3.5 text-[#2554C7]" />}
                  {tab.label}
                </button>
              ))}
            </div>

            <span className="text-[11px] text-[#64748B] hidden sm:inline">
              聚焦对话亮点、真实痛点与可复用的实操改写，不唯分数论
            </span>
          </div>
        )}

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Immediate Dynamic Limited-Time Badge Showcase upon session completion */}
          {awardedDynamicBadges.length > 0 && (isLoading || Boolean(error) || activeTab === 'all') && (
            <SessionDynamicBadgeShowcase
              awardedBadges={awardedDynamicBadges}
              onViewInAchievementCenter={
                onOpenDynamicBadges
                  ? () => {
                      onClose();
                      onOpenDynamicBadges();
                    }
                  : undefined
              }
            />
          )}

          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#EEF3FC] border border-[#DBEAFE] flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-[#2554C7] animate-spin" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3 className="text-base font-semibold text-[#111827]">
                  正在逐句梳理本次对话，生成深度复盘摘要...
                </h3>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  模型正在提炼你做得好的高光发言、定位容易降温的对话痛点，并结合对方真实内心反馈为你定制同语境更优改写与下一轮实操话术。
                </p>
              </div>
              <div className="w-full max-w-md grid grid-cols-3 gap-2.5 pt-2">
                {['提取高光原话', '拆解卡点根因', '定制实操改写'].map((step) => (
                  <div
                    key={step}
                    className="px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#E4E7EC] text-[11px] text-[#526071] animate-pulse"
                  >
                    {step}
                  </div>
                ))}
              </div>
            </div>
          ) : error ? (
            <div className="py-10 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-11 h-11 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-[#DC2626]" />
              </div>
              <div className="space-y-1 max-w-md">
                <h3 className="text-sm font-semibold text-[#111827]">深度复盘生成遇到异常</h3>
                <p className="text-xs text-[#991B1B] leading-relaxed">{error}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] rounded-lg transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  重新生成复盘
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSwitchEngine();
                    onRetry();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-lg transition-colors cursor-pointer"
                >
                  切换备用通道并重试
                </button>
              </div>
            </div>
          ) : debrief ? (
            <>
              {/* Difficulty Boost Challenge Reward Banner */}
              {activeTab === 'all' && debrief.difficultyBoost && (
                <section
                  className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    debrief.difficultyCleared
                      ? 'bg-[#FFF8F3] border-[#FDBA74]'
                      : 'bg-[#F8FAFC] border-[#E4E7EC]'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        debrief.difficultyCleared
                          ? 'bg-[#FFEDD5] text-[#C2410C]'
                          : 'bg-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {debrief.difficultyCleared ? (
                        <Trophy className="w-4 h-4" />
                      ) : (
                        <Flame className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-semibold text-[#111827]">
                        {debrief.difficultyCleared
                          ? '难度增强挑战通关成功'
                          : '难度增强挑战 · 尚未达通关门槛'}
                      </div>
                      <p className="text-xs text-[#526071] leading-relaxed">
                        {debrief.difficultyCleared
                          ? '你在高防御、高挑战对话下稳住了推进节奏，并推进了「破防攻坚手」勋章进度。'
                          : `单场演练满 3 轮且最终好感度达到 60 以上即可通关并赢得额外成就荣誉分（当前 ${debrief.turnsCount} 轮 / 好感度 ${debrief.finalAffinity}）。`}
                      </p>
                    </div>
                  </div>
                  {debrief.difficultyCleared && (
                    <div className="shrink-0 text-left sm:text-right font-mono-num">
                      <div className="text-base font-bold text-[#C2410C]">
                        {(debrief.achievementBonusPoints ?? 0) > 0
                          ? `+${debrief.achievementBonusPoints} 成就荣誉分`
                          : '奖励已入账'}
                      </div>
                      <div className="text-[11px] text-[#9A3412]">已同步计入成就中心</div>
                    </div>
                  )}
                </section>
              )}

              {/* Band 1: Narrative Verdict & Conversation Arc (Always shown in 'all') */}
              {activeTab === 'all' && (
                <section className="rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#1D429E] uppercase tracking-wider">
                      01 · 对话脉络与深度总评
                    </h3>
                    {debrief.dimensionAverages && (
                      <div className="hidden md:flex items-center gap-3 text-[11px] font-mono-num text-[#475569]">
                        {DIMENSION_LABELS.map((d) => (
                          <span key={d.key}>
                            {d.label}{' '}
                            <strong className="text-[#111827]">
                              {debrief.dimensionAverages![d.key]}
                            </strong>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="text-sm text-[#111827] leading-relaxed font-medium">
                    {debrief.overallVerdict}
                  </p>
                  {debrief.conversationArcSummary && (
                    <p className="text-xs text-[#475569] leading-relaxed pt-2 border-t border-[#DBEAFE]/70">
                      <span className="font-semibold text-[#1E3A8A]">氛围与节奏走势：</span>
                      {debrief.conversationArcSummary}
                    </p>
                  )}
                </section>
              )}

              {/* Compact progress hint if no dynamic badge was unlocked in this session */}
              {activeTab === 'all' &&
                awardedDynamicBadges.length === 0 &&
                sessionDynamicSnapshot && (
                  <SessionDynamicBadgeProgressHint
                    snapshot={sessionDynamicSnapshot}
                    onViewInAchievementCenter={
                      onOpenDynamicBadges
                        ? () => {
                            onClose();
                            onOpenDynamicBadges();
                          }
                        : undefined
                    }
                  />
                )}

              {/* Band 2: Highlights (做得好的地方) */}
              {(activeTab === 'all' || activeTab === 'highlights') && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#15803D]" />
                      <span>做得好的亮点（值得固化为习惯）</span>
                    </h3>
                    <span className="text-xs font-mono-num text-[#15803D]">
                      {highlightsCount} 项高光
                    </span>
                  </div>

                  {debrief.highlights && debrief.highlights.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {debrief.highlights.map((item, idx) => (
                        <article
                          key={idx}
                          className="rounded-xl border border-[#DCFCE7] bg-[#F7FEF9] p-4 space-y-2.5 flex flex-col justify-between"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start gap-2">
                              <span className="font-mono-num text-xs font-semibold text-[#15803D] shrink-0 mt-0.5">
                                0{idx + 1}
                              </span>
                              <h4 className="text-sm font-semibold text-[#14532D] leading-snug">
                                {item.title}
                              </h4>
                            </div>

                            {item.quote && (
                              <div className="pl-3 border-l-2 border-[#86EFAC] text-xs text-[#166534] italic leading-relaxed">
                                “{item.quote}”
                              </div>
                            )}

                            <p className="text-xs text-[#334155] leading-relaxed">
                              <span className="font-semibold text-[#15803D]">为什么有效：</span>
                              {item.whyItWorked}
                            </p>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-[#DCFCE7] bg-[#F7FEF9] p-4">
                      <ul className="space-y-2 text-xs text-[#166534] leading-relaxed">
                        {debrief.topGrowthPoints.map((pt, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="font-mono-num text-[#15803D]">0{i + 1}.</span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              )}

              {/* Band 3: Pain Points & Better Rewrites (痛点与改进空间) */}
              {(activeTab === 'all' || activeTab === 'painPoints') && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#C2410C]" />
                      <span>对话痛点与改进空间（附同语境更优改写）</span>
                    </h3>
                    <span className="text-xs font-mono-num text-[#C2410C]">
                      {painPointsCount} 处可精进
                    </span>
                  </div>

                  {debrief.painPoints && debrief.painPoints.length > 0 ? (
                    <div className="space-y-3.5">
                      {debrief.painPoints.map((item, idx) => {
                        const copyTag = `rewrite-${idx}`;
                        return (
                          <article
                            key={idx}
                            className="rounded-xl border border-[#FED7AA] bg-white overflow-hidden"
                          >
                            <div className="p-4 bg-[#FFFBF7] space-y-2">
                              <div className="flex items-start gap-2">
                                <span className="font-mono-num text-xs font-semibold text-[#C2410C] shrink-0 mt-0.5">
                                  0{idx + 1}
                                </span>
                                <h4 className="text-sm font-semibold text-[#9A3412] leading-snug">
                                  {item.title}
                                </h4>
                              </div>

                              {item.quote && (
                                <div className="pl-3 border-l-2 border-[#FDBA74] text-xs text-[#7C2D12] leading-relaxed">
                                  <span className="font-medium">原话 / 节点：</span>“{item.quote}”
                                </div>
                              )}

                              <p className="text-xs text-[#475569] leading-relaxed">
                                <span className="font-semibold text-[#9A3412]">痛点拆解：</span>
                                {item.issueAnalysis}
                              </p>
                            </div>

                            {item.betterRewrite && (
                              <div className="px-4 py-3 bg-[#F8FAFF] border-t border-[#E4E7EC] flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#2554C7]">
                                    <MessageSquareQuote className="w-3.5 h-3.5 shrink-0" />
                                    <span>同语境更优改写示范</span>
                                  </div>
                                  <p className="text-xs sm:text-sm text-[#111827] font-medium leading-relaxed">
                                    “{item.betterRewrite}”
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => void handleCopy(item.betterRewrite, copyTag)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-[#526071] hover:text-[#2554C7] bg-white border border-[#E4E7EC] hover:border-[#2554C7] rounded-md whitespace-nowrap shrink-0 self-start cursor-pointer transition-colors"
                                >
                                  {copiedId === copyTag ? (
                                    <>
                                      <Check className="w-3 h-3 text-[#15803D]" />
                                      已复制
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      复制改写
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-[#FED7AA] bg-[#FFFBF7] p-4">
                      <ul className="space-y-2 text-xs text-[#9A3412] leading-relaxed">
                        {debrief.recurringHabitsToFix.map((pt, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="font-mono-num text-[#C2410C]">0{i + 1}.</span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              )}

              {/* Band 4: Targeted Actionable Practical Advice (针对性实操建议) */}
              {(activeTab === 'all' || activeTab === 'advice') && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
                      <Compass className="w-4 h-4 text-[#2554C7]" />
                      <span>针对性实操建议（下一轮与现实聊天即刻可用）</span>
                    </h3>
                  </div>

                  {debrief.actionableAdvice && debrief.actionableAdvice.length > 0 && (
                    <div className="grid grid-cols-1 gap-3">
                      {debrief.actionableAdvice.map((tip, idx) => {
                        const copyTag = `script-${idx}`;
                        return (
                          <div
                            key={idx}
                            className="rounded-xl border border-[#E4E7EC] bg-white p-4 space-y-2.5"
                          >
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-[#EEF3FC] text-[#1D429E] font-mono-num text-[11px] font-semibold">
                                行动 0{idx + 1}
                              </span>
                              <h4 className="text-sm font-semibold text-[#111827]">
                                {tip.focusArea}
                              </h4>
                            </div>

                            <p className="text-xs text-[#334155] leading-relaxed">
                              {tip.actionStep}
                            </p>

                            {tip.exampleScript && (
                              <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                <p className="text-xs text-[#1F2937] leading-relaxed">
                                  <span className="font-semibold text-[#2554C7]">实操话术模板：</span>
                                  “{tip.exampleScript}”
                                </p>
                                <button
                                  type="button"
                                  onClick={() => void handleCopy(tip.exampleScript, copyTag)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#526071] hover:text-[#2554C7] bg-white border border-[#E4E7EC] hover:border-[#2554C7] rounded-md whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer transition-colors"
                                >
                                  {copiedId === copyTag ? (
                                    <>
                                      <Check className="w-3 h-3 text-[#15803D]" />
                                      已复制
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      复制话术
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Weekly Real-life Homework & Next Stage */}
                  <div className="rounded-xl border border-[#E4E7EC] bg-[#FAFBFD] p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1">
                      <div className="font-semibold text-[#111827]">本周现实落地小作业</div>
                      <p className="text-[#475569] leading-relaxed">{debrief.realLifeHomework}</p>
                    </div>
                    <div className="space-y-1 md:border-l md:border-[#E4E7EC] md:pl-4">
                      <div className="font-semibold text-[#2554C7] flex items-center gap-1">
                        <span>推荐下一阶段演练重点</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                      <p className="text-[#475569] leading-relaxed">
                        {debrief.nextRecommendedStage}
                      </p>
                    </div>
                  </div>
                </section>
              )}

              {/* Band 5: Linked Session Practice Notes */}
              {activeTab === 'all' && debrief.notes && debrief.notes.length > 0 && (
                <section className="pt-4 border-t border-[#F1F5F9] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#111827] flex items-center gap-1.5">
                      <NotebookPen className="w-3.5 h-3.5 text-[#2554C7]" />
                      本场关联演练笔记（共 {debrief.notes.length} 条）
                    </h3>
                    <span className="text-[11px] text-[#64748B]">已自动随复盘归档</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {debrief.notes.map((note) => {
                      const catStyle = getCategoryStyle(note.category);
                      return (
                        <div
                          key={note.id}
                          className="p-3 rounded-lg bg-[#FAFBFD] border border-[#E4E7EC] space-y-1 text-xs"
                        >
                          <div className="flex items-center gap-2 text-[11px]">
                            <span
                              className={`px-1.5 py-0.5 rounded font-medium border ${catStyle.bg} ${catStyle.border} ${catStyle.text}`}
                            >
                              {note.category}
                            </span>
                            <span className="text-[#64748B] font-mono-num">
                              {note.turnIndex > 0 ? `第 ${note.turnIndex} 轮` : '开场阶段'}
                            </span>
                          </div>
                          {note.linkedMessageText && (
                            <p className="text-[11px] text-[#64748B] leading-relaxed">
                              引用 {note.linkedMessageSpeaker || '对话'}：“{note.linkedMessageText}”
                            </p>
                          )}
                          <p className="text-[#1F2937] leading-relaxed whitespace-pre-wrap">
                            {note.content}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
              {/* Band 6: Interactive Replay Video & Emotional Curve Animation */}
              {activeTab === 'replay' && (
                <SessionReplayVideoPanel
                  debrief={debrief}
                  messages={messages}
                  userProfile={buildPrivacySafeProfile(userProfile, privacyMaskEnabled)}
                  persona={persona}
                />
              )}
            </>
          ) : null}
        </div>

        {/* Sticky Footer */}
        <footer className="px-4 sm:px-6 pt-3 sm:py-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#E4E7EC] bg-[#FAFBFD] flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {debrief && !isLoading && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab(activeTab === 'replay' ? 'all' : 'replay')}
                  title="播放本轮对话的情感波动曲线与关键转折录像回放，并支持合成视频文件下载"
                  className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 min-h-[36px] sm:min-h-0 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'replay'
                      ? 'text-white bg-[#2554C7] border-[#2554C7] hover:bg-[#1E44A5]'
                      : 'text-[#1D429E] bg-[#EEF3FC] border-[#C7D7F7] hover:border-[#2554C7] hover:bg-[#E0EAFA]'
                  }`}
                >
                  <Film className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">{activeTab === 'replay' ? '返回复盘' : '录像回放'}</span>
                  <span className="hidden sm:inline">{activeTab === 'replay' ? '返回文字复盘' : '生成录像回放视频'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleExportPdf()}
                  disabled={isExportingPdf}
                  title="导出包含完整对话实录、五维能力雷达图、亮点痛点与实操建议的结构化 PDF 报告"
                  className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 min-h-[36px] sm:min-h-0 text-xs font-medium text-[#1D429E] bg-[#F5F8FF] border border-[#2554C7] hover:bg-[#E7EFFD] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isExportingPdf ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>生成 PDF...</span>
                    </>
                  ) : pdfExportedFlag ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                      <span>已导出 PDF</span>
                    </>
                  ) : (
                    <>
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span className="sm:hidden">导出 PDF</span>
                      <span className="hidden sm:inline">导出复盘报告 (PDF)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 min-h-[36px] sm:min-h-0 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#2554C7] hover:text-[#2554C7] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {exportedFlag ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                      <span className="sm:hidden">已导出 MD</span>
                      <span className="hidden sm:inline">已导出 Markdown</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span className="sm:hidden">MD</span>
                      <span className="hidden sm:inline">导出 Markdown</span>
                    </>
                  )}
                </button>

                {pdfExportError && (
                  <span className="text-xs text-[#DC2626]">{pdfExportError}</span>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onContinueChat}
              className="px-3 sm:px-3.5 py-2 min-h-[38px] sm:min-h-0 text-xs sm:text-sm font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              继续对话
            </button>
            <button
              type="button"
              onClick={onRestartDrill}
              className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[38px] sm:min-h-0 text-xs sm:text-sm font-medium text-[#1D429E] bg-[#EEF3FC] hover:bg-[#E0EAFA] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              新一轮演练
            </button>
            {debrief && !isLoading && (
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 sm:px-4 py-2 min-h-[38px] sm:min-h-0 text-xs sm:text-sm font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                完成复盘
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
