import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowRight,
  Award,
  Layers,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { TRAINING_STAGES } from '../data/presets';
import type { CoachDimensionScores, SessionDebrief, TrainingMetrics } from '../types/training';

interface CommunicationEvolutionAtlasProps {
  debriefs: SessionDebrief[];
  metrics: TrainingMetrics;
  onGoToArena: () => void;
}

type DimensionKey = keyof CoachDimensionScores;

interface DimensionMeta {
  key: DimensionKey;
  label: string;
  shortLabel: string;
  color: string;
}

const DIMENSIONS: DimensionMeta[] = [
  { key: 'humor', label: '幽默感', shortLabel: '幽默', color: '#D97706' },
  { key: 'empathy', label: '共情力', shortLabel: '共情', color: '#15803D' },
  { key: 'topicContinuity', label: '话题延续度', shortLabel: '延续', color: '#2554C7' },
  { key: 'attraction', label: '吸引力', shortLabel: '吸引', color: '#7C3AED' },
  { key: 'sincerity', label: '诚恳度', shortLabel: '诚恳', color: '#0F766E' },
];

interface MasteryStage {
  id: string;
  label: string;
  minScore: number;
  maxScore: number;
  desc: string;
}

const MASTERY_LADDER: MasteryStage[] = [
  { id: 'novice', label: '破冰新手', minScore: 0, maxScore: 49, desc: '建立基础表达与边界意识' },
  { id: 'starter', label: '稳定起步', minScore: 50, maxScore: 64, desc: '能自然接话，减少尴尬冷场' },
  { id: 'fluent', label: '同频进阶', minScore: 65, maxScore: 76, desc: '共鸣流畅，双向互惠稳定' },
  { id: 'proficient', label: '高阶控场', minScore: 77, maxScore: 86, desc: '懂节奏推拉与情绪托底' },
  { id: 'master', label: '沟通高手', minScore: 87, maxScore: 100, desc: '五维均衡，从容推进关系' },
];

interface EvolutionDataPoint {
  id: string;
  seq: number;
  xLabel: string;
  shortDate: string;
  fullDate: string;
  personaName: string;
  stageShort: string;
  stageFull: string;
  scenarioTitle?: string;
  turnsCount: number;
  initialAffinity: number;
  hasExactInitial: boolean;
  finalAffinity: number;
  emotionDelta: number;
  humor: number | null;
  empathy: number | null;
  topicContinuity: number | null;
  attraction: number | null;
  sincerity: number | null;
  dimensionAvg: number | null;
  compositeScore: number;
  masteryStage: MasteryStage;
  overallVerdict: string;
}

function getMasteryStage(score: number): MasteryStage {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  return (
    MASTERY_LADDER.find((s) => clamped >= s.minScore && clamped <= s.maxScore) ??
    MASTERY_LADDER[0]
  );
}

function resolveStageShort(stageName: string): string {
  const normalized = (stageName || '').trim();
  const exact = TRAINING_STAGES.find(
    (s) => s.name === normalized || s.shortName === normalized || normalized.includes(s.shortName)
  );
  if (exact) return exact.shortName;
  return normalized.length > 6 ? `${normalized.slice(0, 6)}…` : normalized || '综合演练';
}

function formatShortDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getMonth() + 1}/${dt.getDate()}`;
}

function formatFullDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '时间未知';
  return dt.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function calcDimensionAverage(scores?: CoachDimensionScores): number | null {
  if (!scores) return null;
  const vals = [
    scores.humor,
    scores.empathy,
    scores.topicContinuity,
    scores.attraction,
    scores.sincerity,
  ];
  if (vals.some((v) => typeof v !== 'number' || Number.isNaN(v))) return null;
  return Math.round(vals.reduce((sum, v) => sum + v, 0) / vals.length);
}

export function CommunicationEvolutionAtlas({
  debriefs,
  metrics,
  onGoToArena,
}: CommunicationEvolutionAtlasProps) {
  const [visibleDims, setVisibleDims] = useState<Record<DimensionKey, boolean>>({
    humor: true,
    empathy: true,
    topicContinuity: true,
    attraction: true,
    sincerity: true,
  });
  const [showCompositeLine, setShowCompositeLine] = useState(true);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  // Build chronological series of the latest 10 completed sessions
  const recentSessions = useMemo<EvolutionDataPoint[]>(() => {
    const sorted = [...debriefs].sort((a, b) => {
      const ta = new Date(a.createdAt).getTime();
      const tb = new Date(b.createdAt).getTime();
      if (Number.isNaN(ta) || Number.isNaN(tb)) return 0;
      return ta - tb;
    });

    const lastTen = sorted.slice(-10);
    return lastTen.map((item, idx) => {
      const hasExactInitial = typeof item.initialAffinity === 'number';
      const initialAffinity = hasExactInitial
        ? Math.max(0, Math.min(100, Math.round(item.initialAffinity!)))
        : Math.max(20, Math.min(55, Math.round(item.finalAffinity - 8)));
      const finalAffinity = Math.max(0, Math.min(100, Math.round(item.finalAffinity)));
      const emotionDelta = finalAffinity - initialAffinity;
      const dimAvg = calcDimensionAverage(item.dimensionAverages);
      const compositeScore =
        dimAvg !== null ? Math.round(dimAvg * 0.65 + finalAffinity * 0.35) : finalAffinity;
      const shortDate = formatShortDate(item.createdAt);

      return {
        id: item.id,
        seq: idx + 1,
        xLabel: shortDate ? `第${idx + 1}次 ${shortDate}` : `第${idx + 1}次`,
        shortDate,
        fullDate: formatFullDate(item.createdAt),
        personaName: item.personaName,
        stageShort: resolveStageShort(item.stageName),
        stageFull: item.stageName,
        scenarioTitle: item.scenarioTitle,
        turnsCount: item.turnsCount,
        initialAffinity,
        hasExactInitial,
        finalAffinity,
        emotionDelta,
        humor: item.dimensionAverages ? Math.round(item.dimensionAverages.humor) : null,
        empathy: item.dimensionAverages ? Math.round(item.dimensionAverages.empathy) : null,
        topicContinuity: item.dimensionAverages
          ? Math.round(item.dimensionAverages.topicContinuity)
          : null,
        attraction: item.dimensionAverages ? Math.round(item.dimensionAverages.attraction) : null,
        sincerity: item.dimensionAverages ? Math.round(item.dimensionAverages.sincerity) : null,
        dimensionAvg: dimAvg,
        compositeScore,
        masteryStage: getMasteryStage(compositeScore),
        overallVerdict: item.overallVerdict,
      };
    });
  }, [debriefs]);

  const summary = useMemo(() => {
    if (recentSessions.length === 0) {
      return {
        count: 0,
        startStage: MASTERY_LADDER[0],
        currentStage: MASTERY_LADDER[0],
        firstAffinity: null as number | null,
        latestAffinity: null as number | null,
        affinityShift: null as number | null,
        avgEmotionSwing: null as number | null,
        maxSwingSession: null as EvolutionDataPoint | null,
        dimSessionCount: 0,
        fastestGrowthDim: null as { label: string; delta: number; latest: number } | null,
        weakestCurrentDim: null as { key: DimensionKey; label: string; latest: number } | null,
      };
    }

    const first = recentSessions[0];
    const latest = recentSessions[recentSessions.length - 1];
    const affinityShift =
      recentSessions.length >= 2 ? latest.finalAffinity - first.finalAffinity : null;
    const avgEmotionSwing =
      Math.round(
        (recentSessions.reduce((sum, s) => sum + s.emotionDelta, 0) / recentSessions.length) * 10
      ) / 10;

    const maxSwingSession = recentSessions.reduce((best, cur) =>
      cur.emotionDelta > best.emotionDelta ? cur : best
    );

    const withDims = recentSessions.filter((s) => s.dimensionAvg !== null);
    let fastestGrowthDim: { label: string; delta: number; latest: number } | null = null;
    let weakestCurrentDim: { key: DimensionKey; label: string; latest: number } | null = null;

    if (withDims.length >= 1) {
      const latestDimSession = withDims[withDims.length - 1];
      for (const dim of DIMENSIONS) {
        const latestVal = latestDimSession[dim.key];
        if (latestVal === null) continue;
        if (!weakestCurrentDim || latestVal < weakestCurrentDim.latest) {
          weakestCurrentDim = { key: dim.key, label: dim.label, latest: latestVal };
        }
      }
    }

    if (withDims.length >= 2) {
      const firstDim = withDims[0];
      const latestDim = withDims[withDims.length - 1];
      for (const dim of DIMENSIONS) {
        const startVal = firstDim[dim.key];
        const endVal = latestDim[dim.key];
        if (startVal === null || endVal === null) continue;
        const delta = endVal - startVal;
        if (!fastestGrowthDim || delta > fastestGrowthDim.delta) {
          fastestGrowthDim = { label: dim.label, delta, latest: endVal };
        }
      }
    }

    return {
      count: recentSessions.length,
      startStage: first.masteryStage,
      currentStage: latest.masteryStage,
      firstAffinity: first.finalAffinity,
      latestAffinity: latest.finalAffinity,
      affinityShift,
      avgEmotionSwing,
      maxSwingSession,
      dimSessionCount: withDims.length,
      fastestGrowthDim,
      weakestCurrentDim,
    };
  }, [recentSessions]);

  const activeSession = useMemo(() => {
    if (recentSessions.length === 0) return null;
    if (selectedSessionId) {
      return recentSessions.find((s) => s.id === selectedSessionId) ?? recentSessions[recentSessions.length - 1];
    }
    return recentSessions[recentSessions.length - 1];
  }, [recentSessions, selectedSessionId]);

  const toggleDimension = (key: DimensionKey) => {
    setVisibleDims((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // Ensure at least one series stays visible
      const anyActive = Object.values(next).some(Boolean) || showCompositeLine;
      return anyActive ? next : prev;
    });
  };

  const handleSelectAllDims = () => {
    setVisibleDims({
      humor: true,
      empathy: true,
      topicContinuity: true,
      attraction: true,
      sincerity: true,
    });
    setShowCompositeLine(true);
  };

  const handleFocusWeakestDim = () => {
    if (!summary.weakestCurrentDim) return;
    const focusKey = summary.weakestCurrentDim.key;
    setVisibleDims({
      humor: focusKey === 'humor',
      empathy: focusKey === 'empathy',
      topicContinuity: focusKey === 'topicContinuity',
      attraction: focusKey === 'attraction',
      sincerity: focusKey === 'sincerity',
    });
    setShowCompositeLine(true);
  };

  const currentStageIndex = MASTERY_LADDER.findIndex((s) => s.id === summary.currentStage.id);
  const startStageIndex = MASTERY_LADDER.findIndex((s) => s.id === summary.startStage.id);

  // Empty State when user has not completed any debrief yet
  if (recentSessions.length === 0) {
    return (
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#F1F5F9]">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[#111827] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#2554C7]" />
              沟通进化图谱（近 10 次演练追踪）
            </h2>
            <p className="text-xs text-[#64748B] leading-relaxed">
              自动汇总最近 10 次演练复盘的「情感温度起伏」与「五维能力得分走势」，见证从破冰新手到沟通高手的真实跃迁。
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToArena}
            className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] sm:min-h-0 sm:py-2 text-xs font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            前往完成首次演练复盘
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 5-Stage Growth Ladder Preview */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-[#526071]">
            <span className="font-medium text-[#111827]">从新手到高手 · 沟通段位阶梯</span>
            <span className="font-mono-num">已采集 0 / 10 次演练复盘</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {MASTERY_LADDER.map((tier, idx) => (
              <div
                key={tier.id}
                className={`p-3.5 rounded-lg border ${
                  idx === 0
                    ? 'border-[#2554C7] bg-[#F8FAFF]'
                    : 'border-[#E4E7EC] bg-[#FAFBFD]'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono-num">
                  <span className={idx === 0 ? 'font-semibold text-[#1D429E]' : 'text-[#64748B]'}>
                    0{idx + 1} · {tier.label}
                  </span>
                  <span className="text-[11px] text-[#64748B]">
                    {tier.minScore}–{tier.maxScore}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-[#64748B] leading-relaxed">{tier.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#FAFBFD] py-10 px-6 text-center space-y-2">
          <p className="text-sm font-medium text-[#111827]">
            暂无可绘制的演练复盘数据
          </p>
          <p className="text-xs text-[#64748B] max-w-lg mx-auto leading-relaxed">
            在模拟演练场完成任意一轮对话并生成「深度复盘」后，系统将自动在此绘制你的情感波动曲线与五维沟通得分变化轨迹（当前累计已对话{' '}
            <span className="font-mono-num font-medium text-[#111827]">{metrics.totalTurns}</span>{' '}
            轮）。
          </p>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Band 1: Novice-to-Master Progression Ladder + 4 Key Evolution KPIs */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[#F1F5F9]">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-semibold text-[#111827] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#2554C7]" />
              沟通进化图谱 · 从新手到高手的成长轨迹
            </h2>
            <p className="text-xs text-[#64748B]">
              追踪最近{' '}
              <span className="font-mono-num font-medium text-[#111827]">{summary.count}</span> 次（最多 10 次）对话演练的情感温度起伏与五维沟通得分演化
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#526071] font-mono-num">
            <span>当前综合段位：</span>
            <strong className="text-sm font-semibold text-[#1D429E]">
              {summary.currentStage.label}
            </strong>
            <span aria-hidden="true">·</span>
            <span>综合分 {recentSessions[recentSessions.length - 1].compositeScore}/100</span>
          </div>
        </div>

        {/* 5-Stage Horizontal Evolution Ladder */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {MASTERY_LADDER.map((stage, idx) => {
            const isCurrent = idx === currentStageIndex;
            const isReached = idx <= currentStageIndex;
            const isStart = idx === startStageIndex && summary.count >= 2 && startStageIndex !== currentStageIndex;

            return (
              <div
                key={stage.id}
                className={`rounded-lg border p-3 transition-colors ${
                  isCurrent
                    ? 'border-[#2554C7] bg-[#F8FAFF]'
                    : isReached
                    ? 'border-[#BBF7D0] bg-[#F7FEF9]'
                    : 'border-[#E4E7EC] bg-[#FAFBFD]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-xs">
                  <span
                    className={`font-semibold ${
                      isCurrent
                        ? 'text-[#1D429E]'
                        : isReached
                        ? 'text-[#15803D]'
                        : 'text-[#64748B]'
                    }`}
                  >
                    0{idx + 1}. {stage.label}
                  </span>
                  <span className="font-mono-num text-[11px] text-[#64748B]">
                    {stage.minScore}+
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#526071] leading-snug">{stage.desc}</p>
                <div className="mt-2 text-[11px] font-medium">
                  {isCurrent ? (
                    <span className="text-[#2554C7]">当前所处段位</span>
                  ) : isStart ? (
                    <span className="text-[#64748B]">近 10 次起点</span>
                  ) : isReached ? (
                    <span className="text-[#15803D]">已跨越</span>
                  ) : (
                    <span className="text-[#94A3B8]">待突破</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* 4 Quantitative Growth Summary Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-1 border-t border-[#F1F5F9]">
          <div className="pt-3">
            <div className="text-xs text-[#64748B]">首末情感温度变化</div>
            <div className="mt-1 flex items-baseline gap-2 font-mono-num">
              <span className="text-xl font-semibold text-[#111827]">
                {summary.firstAffinity} → {summary.latestAffinity}
              </span>
              {summary.affinityShift !== null && (
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-semibold ${
                    summary.affinityShift >= 0 ? 'text-[#15803D]' : 'text-[#C2410C]'
                  }`}
                >
                  {summary.affinityShift >= 0 ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5" />
                  )}
                  {summary.affinityShift >= 0 ? `+${summary.affinityShift}` : summary.affinityShift}
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px] text-[#64748B]">
              {summary.count >= 2 ? `对比近 ${summary.count} 次首场与最新场` : '再完成 1 次即可对比跨度'}
            </div>
          </div>

          <div className="pt-3">
            <div className="text-xs text-[#64748B]">场均情感净升温</div>
            <div className="mt-1 flex items-baseline gap-1.5 font-mono-num">
              <span
                className={`text-xl font-semibold ${
                  (summary.avgEmotionSwing ?? 0) >= 0 ? 'text-[#15803D]' : 'text-[#C2410C]'
                }`}
              >
                {(summary.avgEmotionSwing ?? 0) >= 0
                  ? `+${summary.avgEmotionSwing}`
                  : summary.avgEmotionSwing}
              </span>
              <span className="text-xs text-[#64748B]">分 / 场</span>
            </div>
            <div className="mt-0.5 text-[11px] text-[#64748B]">
              单场最高升温{' '}
              <span className="font-mono-num text-[#111827]">
                {summary.maxSwingSession
                  ? `${summary.maxSwingSession.emotionDelta >= 0 ? '+' : ''}${summary.maxSwingSession.emotionDelta} 分`
                  : '--'}
              </span>
            </div>
          </div>

          <div className="pt-3">
            <div className="text-xs text-[#64748B]">成长最快沟通维度</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-semibold text-[#111827]">
                {summary.fastestGrowthDim ? summary.fastestGrowthDim.label : '待累积对比'}
              </span>
              {summary.fastestGrowthDim && (
                <span
                  className={`font-mono-num text-xs font-semibold ${
                    summary.fastestGrowthDim.delta >= 0 ? 'text-[#15803D]' : 'text-[#C2410C]'
                  }`}
                >
                  {summary.fastestGrowthDim.delta >= 0
                    ? `+${summary.fastestGrowthDim.delta}`
                    : summary.fastestGrowthDim.delta}{' '}
                  分
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px] text-[#64748B] font-mono-num">
              {summary.fastestGrowthDim
                ? `最新得分 ${summary.fastestGrowthDim.latest}/100`
                : `需至少 2 次含五维评分的复盘`}
            </div>
          </div>

          <div className="pt-3">
            <div className="text-xs text-[#64748B]">当前最值得精进项</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-semibold text-[#1D429E]">
                {summary.weakestCurrentDim ? summary.weakestCurrentDim.label : '五维均衡采集'}
              </span>
              {summary.weakestCurrentDim && (
                <span className="font-mono-num text-xs text-[#526071]">
                  {summary.weakestCurrentDim.latest}/100
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px] text-[#64748B]">
              {summary.weakestCurrentDim
                ? '可在下方五维曲线一键聚焦追踪'
                : '完成深度复盘后自动定位短板'}
            </div>
          </div>
        </div>
      </section>

      {/* Band 2: Chart 1 — Emotional Fluctuation & Affinity Trajectory (Past 10 Sessions) */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#F1F5F9]">
          <div>
            <h3 className="text-base font-semibold text-[#111827] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#2554C7]" />
              01. 过去 10 次演练情感波动与温度曲线
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              左轴展示每场演练的开场温度与最终温度（0–100），右轴柱形呈现单场净升温/降温幅度（Δ），虚线标示新手到高手的段位门槛。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 bg-[#2554C7]" aria-hidden="true" />
              最终情感温度
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-3 h-0 border-t-2 border-dashed border-[#94A3B8]"
                aria-hidden="true"
              />
              开场初始温度
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#15803D]/70" aria-hidden="true" />
              单场升温 / 降温波动
            </span>
          </div>
        </div>

        <div className="h-[300px] sm:h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={recentSessions}
              margin={{ top: 16, right: 16, left: -12, bottom: 4 }}
              onClick={(state) => {
                const payload = (state as { activePayload?: { payload?: EvolutionDataPoint }[] })
                  ?.activePayload?.[0]?.payload;
                if (payload?.id) setSelectedSessionId(payload.id);
              }}
            >
              <defs>
                <linearGradient id="evolutionAffinityArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2554C7" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#2554C7" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
              <XAxis
                dataKey="xLabel"
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={{ stroke: '#E4E7EC' }}
                tickLine={false}
              />
              <YAxis
                yAxisId="affinity"
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="delta"
                orientation="right"
                domain={[-35, 55]}
                tick={{ fontSize: 11, fill: '#94A3B8' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => (v > 0 ? `+${v}` : `${v}`)}
              />
              <ReferenceLine
                yAxisId="affinity"
                y={50}
                stroke="#CBD5E1"
                strokeDasharray="4 4"
                label={{ value: '起步 50', position: 'insideTopLeft', fontSize: 10, fill: '#94A3B8' }}
              />
              <ReferenceLine
                yAxisId="affinity"
                y={65}
                stroke="#93C5FD"
                strokeDasharray="4 4"
                label={{ value: '进阶 65', position: 'insideTopLeft', fontSize: 10, fill: '#3B82F6' }}
              />
              <ReferenceLine
                yAxisId="affinity"
                y={80}
                stroke="#86EFAC"
                strokeDasharray="4 4"
                label={{ value: '高手 80', position: 'insideTopLeft', fontSize: 10, fill: '#15803D' }}
              />
              <Tooltip
                cursor={{ stroke: '#CBD5E1', strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0]?.payload as EvolutionDataPoint | undefined;
                  if (!pt) return null;
                  return (
                    <div className="bg-white border border-[#E4E7EC] rounded-lg shadow-md px-3.5 py-2.5 text-xs space-y-1.5 max-w-[260px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#111827]">
                          第 {pt.seq} 次 · 与 {pt.personaName}
                        </span>
                        <span className="font-mono-num text-[11px] text-[#2554C7] font-medium">
                          {pt.masteryStage.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        {pt.stageShort}
                        {pt.scenarioTitle ? ` · ${pt.scenarioTitle}` : ''} · {pt.fullDate}
                      </div>
                      <div className="pt-1 border-t border-[#F1F5F9] space-y-0.5 font-mono-num text-[#334155]">
                        <div className="flex justify-between gap-4">
                          <span>最终情感温度</span>
                          <strong className="text-[#2554C7]">{pt.finalAffinity} / 100</strong>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span>{pt.hasExactInitial ? '开场初始温度' : '估算初始温度'}</span>
                          <span>{pt.initialAffinity} / 100</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span>单场情感波动</span>
                          <strong
                            className={
                              pt.emotionDelta >= 0 ? 'text-[#15803D]' : 'text-[#C2410C]'
                            }
                          >
                            {pt.emotionDelta >= 0 ? `+${pt.emotionDelta}` : pt.emotionDelta} 分
                          </strong>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span>互动轮次</span>
                          <span>{pt.turnsCount} 轮</span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                yAxisId="delta"
                dataKey="emotionDelta"
                name="单场情感波动"
                barSize={22}
                radius={[4, 4, 0, 0]}
                opacity={0.72}
              >
                {recentSessions.map((entry) => (
                  <Cell
                    key={entry.id}
                    fill={entry.emotionDelta >= 0 ? '#16A34A' : '#EA580C'}
                  />
                ))}
              </Bar>
              <Line
                yAxisId="affinity"
                type="monotone"
                dataKey="initialAffinity"
                name="开场初始温度"
                stroke="#94A3B8"
                strokeWidth={1.6}
                strokeDasharray="4 4"
                dot={{ r: 3, fill: '#94A3B8', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                activeDot={{ r: 5, fill: '#64748B', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
              <Area
                yAxisId="affinity"
                type="monotone"
                dataKey="finalAffinity"
                name="最终情感温度"
                stroke="#2554C7"
                strokeWidth={2.5}
                fill="url(#evolutionAffinityArea)"
                dot={{ r: 4.5, fill: '#2554C7', stroke: '#FFFFFF', strokeWidth: 2 }}
                activeDot={{ r: 6.5, fill: '#2554C7', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {recentSessions.length === 1 && (
          <p className="text-xs text-[#64748B]">
            当前已完成第 1 次演练采集，再完成 1 次演练复盘即可连成趋势曲线，系统自动保留并追踪最近 10 次成长轨迹。
          </p>
        )}
      </section>

      {/* Band 3: Chart 2 — 5-Dimension Communication Scores Evolution */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-[#F1F5F9]">
          <div>
            <h3 className="text-base font-semibold text-[#111827] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#2554C7]" />
              02. 五维沟通能力得分演化曲线
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              对比幽默感、共情力、话题延续度、吸引力与诚恳度在近 10 次演练中的曲线变化，可自由勾选对比特定维度。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {DIMENSIONS.map((dim) => {
              const active = visibleDims[dim.key];
              return (
                <button
                  key={dim.key}
                  type="button"
                  onClick={() => toggleDimension(dim.key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white border-[#CBD5E1] text-[#111827] shadow-2xs'
                      : 'bg-[#F8FAFC] border-[#E4E7EC] text-[#94A3B8] hover:text-[#475569]'
                  }`}
                >
                  <span
                    className="w-2.5 h-0.5 rounded-full shrink-0"
                    style={{ backgroundColor: active ? dim.color : '#CBD5E1' }}
                    aria-hidden="true"
                  />
                  {dim.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setShowCompositeLine((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                showCompositeLine
                  ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                  : 'bg-[#F8FAFC] border-[#E4E7EC] text-[#94A3B8] hover:text-[#475569]'
              }`}
            >
              五维均分
            </button>

            <button
              type="button"
              onClick={handleSelectAllDims}
              className="px-2.5 py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium text-[#526071] hover:text-[#2554C7] transition-colors whitespace-nowrap cursor-pointer"
            >
              全部显示
            </button>

            {summary.weakestCurrentDim && (
              <button
                type="button"
                onClick={handleFocusWeakestDim}
                className="px-2.5 py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium text-[#2554C7] hover:text-[#1D429E] transition-colors whitespace-nowrap cursor-pointer"
              >
                聚焦短板（{summary.weakestCurrentDim.label}）
              </button>
            )}
          </div>
        </div>

        {summary.dimSessionCount === 0 ? (
          <div className="rounded-lg border border-dashed border-[#E4E7EC] bg-[#FAFBFD] py-10 px-6 text-center space-y-1.5">
            <p className="text-sm font-medium text-[#111827]">
              历史记录中暂未采集到五维细分得分
            </p>
            <p className="text-xs text-[#64748B]">
              新完成的演练复盘会自动记录幽默感、共情力、话题延续度、吸引力与诚恳度五维均值，并实时绘入此曲线。
            </p>
          </div>
        ) : (
          <div className="h-[300px] sm:h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={recentSessions}
                margin={{ top: 16, right: 16, left: -12, bottom: 4 }}
                onClick={(state) => {
                  const payload = (state as { activePayload?: { payload?: EvolutionDataPoint }[] })
                    ?.activePayload?.[0]?.payload;
                  if (payload?.id) setSelectedSessionId(payload.id);
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                <XAxis
                  dataKey="xLabel"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#E4E7EC' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine
                  y={65}
                  stroke="#CBD5E1"
                  strokeDasharray="4 4"
                  label={{ value: '进阶 65', position: 'insideTopRight', fontSize: 10, fill: '#94A3B8' }}
                />
                <ReferenceLine
                  y={80}
                  stroke="#86EFAC"
                  strokeDasharray="4 4"
                  label={{ value: '高手达标 80', position: 'insideTopRight', fontSize: 10, fill: '#15803D' }}
                />
                <Tooltip
                  cursor={{ stroke: '#CBD5E1', strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const pt = payload[0]?.payload as EvolutionDataPoint | undefined;
                    if (!pt) return null;
                    return (
                      <div className="bg-white border border-[#E4E7EC] rounded-lg shadow-md px-3.5 py-2.5 text-xs space-y-1.5 min-w-[200px]">
                        <div className="font-semibold text-[#111827]">
                          第 {pt.seq} 次 · 与 {pt.personaName}（{pt.stageShort}）
                        </div>
                        {pt.dimensionAvg === null ? (
                          <div className="text-[#64748B]">该场次未记录五维细分得分</div>
                        ) : (
                          <div className="space-y-1 font-mono-num pt-1 border-t border-[#F1F5F9]">
                            {DIMENSIONS.map((d) => {
                              const val = pt[d.key];
                              return (
                                <div key={d.key} className="flex items-center justify-between gap-4">
                                  <span className="inline-flex items-center gap-1.5 text-[#475569]">
                                    <span
                                      className="w-2 h-2 rounded-full"
                                      style={{ backgroundColor: d.color }}
                                    />
                                    {d.label}
                                  </span>
                                  <strong className="text-[#111827]">
                                    {val !== null ? `${val}` : '--'}
                                  </strong>
                                </div>
                              );
                            })}
                            <div className="pt-1 mt-1 border-t border-[#F1F5F9] flex items-center justify-between gap-4 text-[#1D429E] font-semibold">
                              <span>五维综合均分</span>
                              <span>{pt.dimensionAvg} / 100</span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                {DIMENSIONS.map((dim) =>
                  visibleDims[dim.key] ? (
                    <Line
                      key={dim.key}
                      type="monotone"
                      dataKey={dim.key}
                      name={dim.label}
                      stroke={dim.color}
                      strokeWidth={2}
                      connectNulls
                      dot={{ r: 3.5, fill: dim.color, stroke: '#FFFFFF', strokeWidth: 1.5 }}
                      activeDot={{ r: 5.5, fill: dim.color, stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                  ) : null
                )}
                {showCompositeLine && (
                  <Line
                    type="monotone"
                    dataKey="dimensionAvg"
                    name="五维均分"
                    stroke="#111827"
                    strokeWidth={2.4}
                    strokeDasharray="5 3"
                    connectNulls
                    dot={{ r: 4, fill: '#111827', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                    activeDot={{ r: 6, fill: '#111827', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Band 4: Past 10 Sessions Evolution Milestone Ledger */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F1F5F9]">
          <div>
            <h3 className="text-base font-semibold text-[#111827] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#2554C7]" />
              03. 近 10 次演练进化里程碑明细
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              点击任意场次行可查看该场深度总评，对照曲线定位关键突破节点。
            </p>
          </div>
          <span className="text-xs font-mono-num text-[#64748B]">
            按时间正序呈现 · 共 {recentSessions.length} 场
          </span>
        </div>

        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E7EC] text-[#64748B]">
                <th className="py-2.5 pr-3 font-medium whitespace-nowrap">场次</th>
                <th className="py-2.5 px-3 font-medium whitespace-nowrap">对象与阶段</th>
                <th className="py-2.5 px-3 font-medium whitespace-nowrap text-right">情感温度</th>
                <th className="py-2.5 px-3 font-medium whitespace-nowrap text-right">净波动</th>
                <th className="py-2.5 px-3 font-medium whitespace-nowrap text-right">五维均分</th>
                <th className="py-2.5 px-3 font-medium whitespace-nowrap">段位评定</th>
                <th className="py-2.5 pl-3 font-medium whitespace-nowrap text-right">时间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {recentSessions.map((item) => {
                const isSelected = activeSession?.id === item.id;
                return (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedSessionId(item.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#F5F8FF]' : 'hover:bg-[#FAFBFD]'
                    }`}
                  >
                    <td className="py-2.5 pr-3 font-mono-num font-semibold text-[#111827] whitespace-nowrap">
                      #{item.seq}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-medium text-[#111827]">{item.personaName}</span>
                      <span className="mx-1.5 text-[#CBD5E1]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#526071]">{item.stageShort}</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-right text-[#334155] whitespace-nowrap">
                      {item.initialAffinity} →{' '}
                      <strong className="text-[#111827]">{item.finalAffinity}</strong>
                    </td>
                    <td
                      className={`py-2.5 px-3 font-mono-num font-semibold text-right whitespace-nowrap ${
                        item.emotionDelta >= 0 ? 'text-[#15803D]' : 'text-[#C2410C]'
                      }`}
                    >
                      {item.emotionDelta >= 0 ? `+${item.emotionDelta}` : item.emotionDelta}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-right text-[#111827] whitespace-nowrap">
                      {item.dimensionAvg !== null ? `${item.dimensionAvg}` : '--'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-medium text-[#1D429E]">{item.masteryStage.label}</span>
                    </td>
                    <td className="py-2.5 pl-3 font-mono-num text-right text-[#64748B] whitespace-nowrap">
                      {item.fullDate}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Selected Session Verdict Footer Note */}
        {activeSession && (
          <div className="pt-3 border-t border-[#F1F5F9] flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs">
            <div className="space-y-1 min-w-0">
              <div className="font-semibold text-[#111827]">
                第 {activeSession.seq} 次演练复盘摘录 · 与 {activeSession.personaName}（
                {activeSession.stageFull}）
              </div>
              <p className="text-[#475569] leading-relaxed">{activeSession.overallVerdict}</p>
            </div>
            <div className="font-mono-num text-[11px] text-[#64748B] shrink-0">
              综合评定 {activeSession.compositeScore}/100 · {activeSession.masteryStage.label}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
