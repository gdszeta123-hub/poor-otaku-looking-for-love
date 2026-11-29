import { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, TrendingUp } from 'lucide-react';
import { TRAINING_STAGES } from '../data/presets';
import type { SessionDebrief, TrainingStageId } from '../types/training';

interface DebriefTrendChartProps {
  debriefs: SessionDebrief[];
  selfScoreBaseline: number;
  onGoToArena: () => void;
}

type ChartViewMode = 'by_stage' | 'timeline';

interface StageMetricPoint {
  stageId: TrainingStageId;
  stageLabel: string;
  fullName: string;
  avgScore: number | null;
  bestScore: number | null;
  latestScore: number | null;
  sessions: number;
}

interface TimelineMetricPoint {
  indexLabel: string;
  dateLabel: string;
  personaName: string;
  stageShortName: string;
  stageFullName: string;
  score: number;
  turnsCount: number;
}

function resolveStageId(stageName: string): TrainingStageId | null {
  const normalized = (stageName || '').trim();
  const exact = TRAINING_STAGES.find(
    (s) => s.name === normalized || s.shortName === normalized || normalized.includes(s.shortName)
  );
  if (exact) return exact.id;
  if (/搭讪|陌生|漫展|零号|00/.test(normalized)) return 'stranger_approach';
  if (/破冰/.test(normalized)) return 'icebreaker';
  if (/共鸣|深入|兴趣/.test(normalized)) return 'shared_interest';
  if (/暧昧|推拉|升温/.test(normalized)) return 'playful_spark';
  if (/约见|约会|线下/.test(normalized)) return 'offline_date';
  if (/长期|婚姻|维护|关系/.test(normalized)) return 'long_term_commitment';
  return null;
}

function formatShortDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getMonth() + 1}/${dt.getDate()}`;
}

export function DebriefTrendChart({
  debriefs,
  selfScoreBaseline,
  onGoToArena,
}: DebriefTrendChartProps) {
  const [viewMode, setViewMode] = useState<ChartViewMode>('by_stage');
  const [stageFilter, setStageFilter] = useState<TrainingStageId | 'all'>('all');

  // Chronological oldest -> newest for trend progression
  const chronologicalDebriefs = useMemo(() => {
    return [...debriefs].sort((a, b) => {
      const ta = new Date(a.createdAt).getTime();
      const tb = new Date(b.createdAt).getTime();
      if (Number.isNaN(ta) || Number.isNaN(tb)) return 0;
      return ta - tb;
    });
  }, [debriefs]);

  const stageSeries = useMemo<StageMetricPoint[]>(() => {
    return TRAINING_STAGES.map((st) => {
      const matched = chronologicalDebriefs.filter((d) => resolveStageId(d.stageName) === st.id);
      if (matched.length === 0) {
        return {
          stageId: st.id,
          stageLabel: st.shortName,
          fullName: st.name,
          avgScore: null,
          bestScore: null,
          latestScore: null,
          sessions: 0,
        };
      }
      const scores = matched.map((m) => m.finalAffinity);
      const avgScore = Math.round(scores.reduce((sum, v) => sum + v, 0) / scores.length);
      const bestScore = Math.max(...scores);
      const latestScore = scores[scores.length - 1];
      return {
        stageId: st.id,
        stageLabel: st.shortName,
        fullName: st.name,
        avgScore,
        bestScore,
        latestScore,
        sessions: matched.length,
      };
    });
  }, [chronologicalDebriefs]);

  const timelineSeries = useMemo<TimelineMetricPoint[]>(() => {
    const filtered =
      stageFilter === 'all'
        ? chronologicalDebriefs
        : chronologicalDebriefs.filter((d) => resolveStageId(d.stageName) === stageFilter);

    return filtered.map((item, idx) => {
      const stageId = resolveStageId(item.stageName);
      const stageMeta = TRAINING_STAGES.find((s) => s.id === stageId);
      const shortDate = formatShortDate(item.createdAt);
      return {
        indexLabel: shortDate ? `#${idx + 1} (${shortDate})` : `#${idx + 1}`,
        dateLabel: new Date(item.createdAt).toLocaleString('zh-CN', {
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }),
        personaName: item.personaName,
        stageShortName: stageMeta?.shortName ?? item.stageName,
        stageFullName: item.stageName,
        score: item.finalAffinity,
        turnsCount: item.turnsCount,
      };
    });
  }, [chronologicalDebriefs, stageFilter]);

  const stats = useMemo(() => {
    const coveredStages = stageSeries.filter((s) => s.sessions > 0).length;
    if (chronologicalDebriefs.length === 0) {
      return {
        coveredStages,
        overallAvg: null as number | null,
        progressDelta: null as number | null,
      };
    }
    const overallAvg = Math.round(
      chronologicalDebriefs.reduce((sum, d) => sum + d.finalAffinity, 0) /
        chronologicalDebriefs.length
    );
    const progressDelta =
      chronologicalDebriefs.length >= 2
        ? chronologicalDebriefs[chronologicalDebriefs.length - 1].finalAffinity -
          chronologicalDebriefs[0].finalAffinity
        : null;

    return { coveredStages, overallAvg, progressDelta };
  }, [chronologicalDebriefs, stageSeries]);

  const hasData = debriefs.length > 0;

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 sm:p-7">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F1F5F9]">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-[#111827]">
            04. 各训练阶段沟通得分趋势
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#526071] font-mono-num">
            <span>已覆盖阶段 {stats.coveredStages}/5</span>
            <span aria-hidden="true">·</span>
            <span>
              综合均分 {stats.overallAvg !== null ? `${stats.overallAvg}/100` : '待采集'}
            </span>
            {stats.progressDelta !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    stats.progressDelta >= 0 ? 'text-[#15803D] font-medium' : 'text-[#C2410C] font-medium'
                  }
                >
                  首末变化 {stats.progressDelta >= 0 ? `+${stats.progressDelta}` : stats.progressDelta} 分
                </span>
              </>
            )}
          </div>
        </div>

        {/* View Mode Segmented Control */}
        <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('by_stage')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'by_stage'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#526071] hover:text-[#111827]'
            }`}
          >
            按阶段分布
          </button>
          <button
            type="button"
            onClick={() => setViewMode('timeline')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'timeline'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#526071] hover:text-[#111827]'
            }`}
          >
            按时间推移
          </button>
        </div>
      </div>

      {/* Optional Stage Filter when in Timeline mode */}
      {viewMode === 'timeline' && hasData && (
        <div className="mt-3.5 flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setStageFilter('all')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              stageFilter === 'all'
                ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                : 'bg-white border-[#E4E7EC] text-[#526071] hover:text-[#111827]'
            }`}
          >
            全部阶段
          </button>
          {TRAINING_STAGES.map((st) => {
            const active = stageFilter === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setStageFilter(st.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                    : 'bg-white border-[#E4E7EC] text-[#526071] hover:text-[#111827]'
                }`}
              >
                {st.shortName}
              </button>
            );
          })}
        </div>
      )}

      {/* Legend Line (clean unboxed text) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3 h-0.5 bg-[#2554C7]" aria-hidden="true" />
            {viewMode === 'by_stage' ? '阶段平均得分' : '单次演练得分'}
          </span>
          {viewMode === 'by_stage' && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-3 h-0 border-t-2 border-dashed border-[#15803D]"
                aria-hidden="true"
              />
              阶段最高得分
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 font-mono-num">
            <span
              className="inline-block w-3 h-0 border-t border-dashed border-[#94A3B8]"
              aria-hidden="true"
            />
            初始主观基线 ({selfScoreBaseline})
          </span>
        </div>
        <span className="font-mono-num text-[11px] text-[#94A3B8]">分值区间 0–100</span>
      </div>

      {/* Responsive Recharts Canvas */}
      <div className="mt-3 h-[250px] w-full">
        {viewMode === 'timeline' && hasData && timelineSeries.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center bg-[#FAFBFD] rounded-lg border border-dashed border-[#E4E7EC] px-4">
            <p className="text-sm font-medium text-[#111827]">该阶段暂无历史复盘记录</p>
            <p className="mt-1 text-xs text-[#64748B]">
              可切换“全部阶段”查看完整趋势，或前往模拟训练场演练该阶段。
            </p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {viewMode === 'by_stage' ? (
              <ComposedChart
                data={stageSeries}
                margin={{ top: 14, right: 16, left: -14, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="stageAvgGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2554C7" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#2554C7" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                <XAxis
                  dataKey="stageLabel"
                  tick={{ fontSize: 12, fill: '#475569' }}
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
                  y={selfScoreBaseline}
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                />
                <Tooltip
                  cursor={{ stroke: '#CBD5E1', strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const point = payload[0]?.payload as StageMetricPoint | undefined;
                    if (!point) return null;
                    return (
                      <div className="bg-white border border-[#E4E7EC] rounded-lg shadow-sm px-3 py-2 text-xs space-y-1">
                        <div className="font-semibold text-[#111827]">{point.fullName}</div>
                        {point.sessions === 0 ? (
                          <div className="text-[#64748B]">尚未完成该阶段演练复盘</div>
                        ) : (
                          <div className="space-y-0.5 font-mono-num text-[#475569]">
                            <div>
                              平均得分：<span className="font-semibold text-[#2554C7]">{point.avgScore}/100</span>
                            </div>
                            <div>
                              最高得分：<span className="font-semibold text-[#15803D]">{point.bestScore}/100</span>
                            </div>
                            <div>
                              最近一次：<span className="text-[#111827]">{point.latestScore}/100</span>
                            </div>
                            <div>累计复盘：{point.sessions} 次</div>
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="avgScore"
                  name="阶段平均得分"
                  stroke="#2554C7"
                  strokeWidth={2.2}
                  fill="url(#stageAvgGradient)"
                  connectNulls
                  dot={{ r: 4, fill: '#2554C7', stroke: '#FFFFFF', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#2554C7', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
                <Line
                  type="monotone"
                  dataKey="bestScore"
                  name="阶段最高得分"
                  stroke="#15803D"
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                  connectNulls
                  dot={{ r: 3.5, fill: '#15803D', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                  activeDot={{ r: 5, fill: '#15803D', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </ComposedChart>
            ) : (
              <ComposedChart
                data={timelineSeries}
                margin={{ top: 14, right: 16, left: -14, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="timelineScoreGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2554C7" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#2554C7" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                <XAxis
                  dataKey="indexLabel"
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
                  y={selfScoreBaseline}
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                />
                <Tooltip
                  cursor={{ stroke: '#CBD5E1', strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const point = payload[0]?.payload as TimelineMetricPoint | undefined;
                    if (!point) return null;
                    return (
                      <div className="bg-white border border-[#E4E7EC] rounded-lg shadow-sm px-3 py-2 text-xs space-y-1">
                        <div className="font-semibold text-[#111827]">
                          与 {point.personaName} · {point.stageShortName}
                        </div>
                        <div className="space-y-0.5 font-mono-num text-[#475569]">
                          <div>
                            最终得分：<span className="font-semibold text-[#2554C7]">{point.score}/100</span>
                          </div>
                          <div>有效轮次：{point.turnsCount} 轮</div>
                          <div className="text-[#64748B]">{point.dateLabel}</div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  name="演练最终得分"
                  stroke="#2554C7"
                  strokeWidth={2.2}
                  fill="url(#timelineScoreGradient)"
                  dot={{ r: 4, fill: '#2554C7', stroke: '#FFFFFF', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#2554C7', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        )}
      </div>

      {/* Honest guidance strip when no debriefs recorded yet */}
      {!hasData && (
        <div className="mt-3 pt-3 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2 text-xs text-[#526071]">
          <div className="inline-flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#2554C7] shrink-0" />
            <span>
              当前仅显示你的初始主观基线（{selfScoreBaseline} 分），完成演练复盘后将自动绘制各阶段真实成长曲线。
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToArena}
            className="inline-flex items-center gap-1 font-medium text-[#2554C7] hover:text-[#1D429E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            去完成首次演练
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
