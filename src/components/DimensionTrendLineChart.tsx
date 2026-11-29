import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, TrendingUp } from 'lucide-react';
import { TRAINING_STAGES } from '../data/presets';
import type { CoachDimensionScores, SessionDebrief } from '../types/training';

interface DimensionTrendLineChartProps {
  debriefs: SessionDebrief[];
  onGoToArena: () => void;
}

type TrackedDimensionKey = 'humor' | 'empathy' | 'emotionalGuidance';

interface DimensionSeriesConfig {
  key: TrackedDimensionKey;
  label: string;
  subtitle: string;
  color: string;
}

const TRACKED_DIMENSIONS: DimensionSeriesConfig[] = [
  {
    key: 'humor',
    label: '幽默',
    subtitle: '轻松破冰与趣梗调侃',
    color: '#D97706',
  },
  {
    key: 'empathy',
    label: '同理心',
    subtitle: '情绪共鸣与自然承接',
    color: '#15803D',
  },
  {
    key: 'emotionalGuidance',
    label: '情绪引导',
    subtitle: '氛围带动与话题推进',
    color: '#2554C7',
  },
];

interface SessionDimensionPoint {
  sessionIndex: number;
  xLabel: string;
  dateLabel: string;
  personaName: string;
  stageShortName: string;
  turnsCount: number;
  finalAffinity: number;
  humor: number;
  empathy: number;
  emotionalGuidance: number;
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function deriveEmotionalGuidance(scores: CoachDimensionScores): number {
  const attraction = Number.isFinite(scores.attraction) ? scores.attraction : 0;
  const continuity = Number.isFinite(scores.topicContinuity) ? scores.topicContinuity : 0;
  return clampScore(attraction * 0.6 + continuity * 0.4);
}

function formatShortDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getMonth() + 1}/${dt.getDate()}`;
}

function resolveStageShortName(stageName: string): string {
  const normalized = (stageName || '').trim();
  const matched = TRAINING_STAGES.find(
    (s) => s.name === normalized || s.shortName === normalized || normalized.includes(s.shortName)
  );
  return matched?.shortName ?? (normalized || '模拟演练');
}

export function DimensionTrendLineChart({
  debriefs,
  onGoToArena,
}: DimensionTrendLineChartProps) {
  const [visibleKeys, setVisibleKeys] = useState<Record<TrackedDimensionKey, boolean>>({
    humor: true,
    empathy: true,
    emotionalGuidance: true,
  });

  const toggleDimension = (key: TrackedDimensionKey) => {
    setVisibleKeys((prev) => {
      const activeCount = Object.values(prev).filter(Boolean).length;
      if (prev[key] && activeCount === 1) {
        return prev;
      }
      return { ...prev, [key]: !prev[key] };
    });
  };

  // Take the most recent 10 sessions that have dimension scores, ordered chronologically (oldest -> newest)
  const chartData = useMemo<SessionDimensionPoint[]>(() => {
    const withDimensions = [...debriefs]
      .filter((item) => Boolean(item.dimensionAverages))
      .sort((a, b) => {
        const ta = new Date(a.createdAt).getTime();
        const tb = new Date(b.createdAt).getTime();
        if (Number.isNaN(ta) || Number.isNaN(tb)) return 0;
        return ta - tb;
      })
      .slice(-10);

    return withDimensions.map((item, idx) => {
      const dims = item.dimensionAverages!;
      const shortDate = formatShortDate(item.createdAt);
      return {
        sessionIndex: idx + 1,
        xLabel: shortDate ? `第${idx + 1}场 (${shortDate})` : `第${idx + 1}场`,
        dateLabel: new Date(item.createdAt).toLocaleString('zh-CN', {
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }),
        personaName: item.personaName,
        stageShortName: resolveStageShortName(item.stageName),
        turnsCount: item.turnsCount,
        finalAffinity: item.finalAffinity,
        humor: clampScore(dims.humor),
        empathy: clampScore(dims.empathy),
        emotionalGuidance: deriveEmotionalGuidance(dims),
      };
    });
  }, [debriefs]);

  const dimensionStats = useMemo(() => {
    return TRACKED_DIMENSIONS.map((dim) => {
      if (chartData.length === 0) {
        return {
          ...dim,
          latest: null as number | null,
          average: null as number | null,
          delta: null as number | null,
        };
      }
      const values = chartData.map((row) => row[dim.key]);
      const latest = values[values.length - 1];
      const average = Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
      const delta = values.length >= 2 ? latest - values[0] : null;
      return { ...dim, latest, average, delta };
    });
  }, [chartData]);

  const hasDimensionData = chartData.length > 0;

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-7">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#F1F5F9]">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-semibold text-[#111827]">
            03. 近 10 场核心维度趋势折线图
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#526071]">
            <span>追踪「幽默」「同理心」「情绪引导」波动变化</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              已采集 {chartData.length}/10 场
            </span>
          </div>
        </div>

        {/* Interactive Legend Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {TRACKED_DIMENSIONS.map((dim) => {
            const active = visibleKeys[dim.key];
            return (
              <button
                key={dim.key}
                type="button"
                onClick={() => toggleDimension(dim.key)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white border-[#CBD5E1] text-[#111827]'
                    : 'bg-[#F8FAFC] border-[#E4E7EC] text-[#94A3B8] hover:text-[#475569]'
                }`}
              >
                <span
                  className="inline-block w-2.5 h-0.5 rounded-full shrink-0"
                  style={{ backgroundColor: active ? dim.color : '#CBD5E1' }}
                  aria-hidden="true"
                />
                <span>{dim.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-Column Tabular Dimension Progress Summary */}
      <div className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-3">
        {dimensionStats.map((stat) => {
          const active = visibleKeys[stat.key];
          return (
            <div
              key={stat.key}
              className={`rounded-lg border px-3 py-2.5 transition-opacity ${
                active
                  ? 'bg-[#FAFBFD] border-[#E4E7EC]'
                  : 'bg-[#FAFBFD] border-[#F1F5F9] opacity-55'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-medium text-[#344054] truncate">{stat.label}</span>
                <span
                  className="inline-block w-2.5 h-0.5 rounded-full shrink-0"
                  style={{ backgroundColor: stat.color }}
                  aria-hidden="true"
                />
              </div>
              <div className="mt-1 flex items-baseline gap-1.5 font-mono-num">
                <span className="text-lg sm:text-xl font-semibold text-[#111827]">
                  {stat.latest !== null ? stat.latest : '--'}
                </span>
                {stat.delta !== null && (
                  <span
                    className={`text-[11px] font-medium ${
                      stat.delta > 0
                        ? 'text-[#15803D]'
                        : stat.delta < 0
                          ? 'text-[#C2410C]'
                          : 'text-[#64748B]'
                    }`}
                  >
                    {stat.delta > 0 ? `+${stat.delta}` : stat.delta}
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[11px] text-[#64748B] font-mono-num truncate">
                {stat.average !== null ? `近${chartData.length}场均值 ${stat.average}` : stat.subtitle}
              </div>
            </div>
          );
        })}
      </div>

      {/* Recharts LineChart Canvas */}
      <div className="mt-4 h-[260px] w-full">
        {!hasDimensionData ? (
          <div className="h-full flex flex-col items-center justify-center text-center bg-[#FAFBFD] rounded-lg border border-dashed border-[#E4E7EC] px-4 space-y-2">
            <TrendingUp className="w-5 h-5 text-[#2554C7]" />
            <div className="space-y-1 max-w-md">
              <p className="text-sm font-medium text-[#111827]">
                {debriefs.length > 0
                  ? '历史复盘尚未包含三维细分得分'
                  : '完成演练复盘后自动绘制近 10 场能力波动曲线'}
              </p>
              <p className="text-xs text-[#64748B] leading-relaxed">
                每完成一场对话演练并生成深度复盘，系统将自动记录你在「幽默」「同理心」「情绪引导」三个维度的表现并绘入折线图。
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToArena}
              className="mt-1 inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium text-[#2554C7] bg-[#EEF3FC] hover:bg-[#E0EAFA] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              前往演练场开始训练
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 14, right: 16, left: -14, bottom: 4 }}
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
              <ReferenceLine y={60} stroke="#CBD5E1" strokeDasharray="4 4" />
              <ReferenceLine y={80} stroke="#BBF7D0" strokeDasharray="4 4" />
              <Tooltip
                cursor={{ stroke: '#CBD5E1', strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const point = payload[0]?.payload as SessionDimensionPoint | undefined;
                  if (!point) return null;
                  return (
                    <div className="bg-white border border-[#E4E7EC] rounded-lg shadow-sm px-3.5 py-2.5 text-xs space-y-1.5 min-w-[180px]">
                      <div>
                        <div className="font-semibold text-[#111827]">
                          第 {point.sessionIndex} 场 · 与 {point.personaName}
                        </div>
                        <div className="text-[11px] text-[#64748B] font-mono-num">
                          {point.stageShortName} · {point.turnsCount} 轮 · {point.dateLabel}
                        </div>
                      </div>
                      <div className="pt-1 border-t border-[#F1F5F9] space-y-1 font-mono-num">
                        {TRACKED_DIMENSIONS.map((dim) => (
                          <div
                            key={dim.key}
                            className="flex items-center justify-between gap-4"
                          >
                            <span className="inline-flex items-center gap-1.5 text-[#475569] font-sans">
                              <span
                                className="inline-block w-2 h-2 rounded-full"
                                style={{ backgroundColor: dim.color }}
                              />
                              {dim.label}
                            </span>
                            <span className="font-semibold text-[#111827]">
                              {point[dim.key]}/100
                            </span>
                          </div>
                        ))}
                        <div className="pt-1 border-t border-[#F1F5F9] flex items-center justify-between gap-4 text-[#64748B]">
                          <span className="font-sans">最终好感</span>
                          <span className="font-semibold text-[#2554C7]">
                            {point.finalAffinity}/100
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              {visibleKeys.humor && (
                <Line
                  type="monotone"
                  dataKey="humor"
                  name="幽默"
                  stroke="#D97706"
                  strokeWidth={2.2}
                  dot={{ r: 3.8, fill: '#D97706', stroke: '#FFFFFF', strokeWidth: 1.8 }}
                  activeDot={{ r: 5.5, fill: '#D97706', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              )}
              {visibleKeys.empathy && (
                <Line
                  type="monotone"
                  dataKey="empathy"
                  name="同理心"
                  stroke="#15803D"
                  strokeWidth={2.2}
                  dot={{ r: 3.8, fill: '#15803D', stroke: '#FFFFFF', strokeWidth: 1.8 }}
                  activeDot={{ r: 5.5, fill: '#15803D', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              )}
              {visibleKeys.emotionalGuidance && (
                <Line
                  type="monotone"
                  dataKey="emotionalGuidance"
                  name="情绪引导"
                  stroke="#2554C7"
                  strokeWidth={2.4}
                  dot={{ r: 3.8, fill: '#2554C7', stroke: '#FFFFFF', strokeWidth: 1.8 }}
                  activeDot={{ r: 5.5, fill: '#2554C7', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {hasDimensionData && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
          <span>提示：点击上方维度按钮可单独聚焦某一条曲线，悬停节点查看单场详情</span>
          <span className="font-mono-num text-[#94A3B8]">
            参考虚线：60 稳健线 / 80 进阶线
          </span>
        </div>
      )}
    </div>
  );
}
