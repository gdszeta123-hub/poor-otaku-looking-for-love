import { useMemo } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { CoachDimensionScores } from '../types/training';

interface PerformanceRadarChartProps {
  latestScores: CoachDimensionScores | null;
  historyScores: CoachDimensionScores[];
}

interface RadarDatum {
  key: keyof CoachDimensionScores;
  subject: string;
  latest: number;
  average: number;
}

const DIMENSIONS: { key: keyof CoachDimensionScores; label: string }[] = [
  { key: 'humor', label: '幽默感' },
  { key: 'empathy', label: '共情力' },
  { key: 'topicContinuity', label: '话题延续度' },
  { key: 'attraction', label: '吸引力' },
  { key: 'sincerity', label: '诚恳度' },
];

export function PerformanceRadarChart({
  latestScores,
  historyScores,
}: PerformanceRadarChartProps) {
  const hasEvaluations = latestScores !== null && historyScores.length > 0;
  const showSessionAvg = historyScores.length >= 2;

  const chartData = useMemo<RadarDatum[]>(() => {
    return DIMENSIONS.map((dim) => {
      const latestVal = latestScores ? Math.max(0, Math.min(100, latestScores[dim.key] ?? 0)) : 0;
      const avgVal =
        historyScores.length > 0
          ? Math.round(
              historyScores.reduce(
                (sum, item) => sum + Math.max(0, Math.min(100, item[dim.key] ?? 0)),
                0
              ) / historyScores.length
            )
          : 0;
      return {
        key: dim.key,
        subject: dim.label,
        latest: latestVal,
        average: avgVal,
      };
    });
  }, [latestScores, historyScores]);

  const latestComposite = useMemo(() => {
    if (!hasEvaluations) return null;
    const sum = chartData.reduce((acc, item) => acc + item.latest, 0);
    return Math.round(sum / chartData.length);
  }, [chartData, hasEvaluations]);

  return (
    <div className="space-y-2.5">
      {/* Header & Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold text-[#111827]">
            五维对话表现雷达
          </h3>
          {latestComposite !== null && (
            <span className="text-xs text-[#2554C7] font-mono-num font-semibold">
              · 综合 {latestComposite}/100
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#2554C7]/25 border border-[#2554C7]" aria-hidden="true" />
            本轮得分
          </span>
          {showSessionAvg && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-0 border-t-2 border-dashed border-[#15803D]" aria-hidden="true" />
              本场均值 ({historyScores.length}轮)
            </span>
          )}
        </div>
      </div>

      {/* Radar Chart Container */}
      <div className="relative h-[220px] w-full rounded-lg bg-[#FAFBFD] border border-[#F1F5F9]">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="72%" data={chartData}>
            <PolarGrid stroke="#E2E8F0" />
            <PolarAngleAxis
              dataKey="subject"
              tick={{ fill: '#334155', fontSize: 11, fontWeight: 500 }}
            />
            <PolarRadiusAxis
              angle={90}
              domain={[0, 100]}
              tickCount={5}
              tick={{ fill: '#94A3B8', fontSize: 10 }}
              axisLine={false}
            />
            {hasEvaluations && (
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const row = payload[0]?.payload as RadarDatum | undefined;
                  if (!row) return null;
                  return (
                    <div className="bg-white border border-[#E4E7EC] rounded-lg shadow-sm px-3 py-2 text-xs space-y-0.5 font-mono-num">
                      <div className="font-semibold text-[#111827] font-sans">{row.subject}</div>
                      <div className="text-[#2554C7]">本轮：{row.latest}/100</div>
                      {showSessionAvg && (
                        <div className="text-[#15803D]">本场均值：{row.average}/100</div>
                      )}
                    </div>
                  );
                }}
              />
            )}
            {showSessionAvg && (
              <Radar
                name="本场均值"
                dataKey="average"
                stroke="#15803D"
                strokeWidth={1.6}
                strokeDasharray="4 3"
                fill="#15803D"
                fillOpacity={0.08}
              />
            )}
            {hasEvaluations && (
              <Radar
                name="本轮得分"
                dataKey="latest"
                stroke="#2554C7"
                strokeWidth={2}
                fill="#2554C7"
                fillOpacity={0.22}
                dot={{ r: 3, fill: '#2554C7', stroke: '#FFFFFF', strokeWidth: 1.5 }}
              />
            )}
          </RadarChart>
        </ResponsiveContainer>

        {!hasEvaluations && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="px-3 py-1.5 rounded-md bg-white/90 border border-[#E4E7EC] text-[11px] text-[#64748B]">
              发出首轮回复后实时绘制五维评估
            </span>
          </div>
        )}
      </div>

      {/* Compact Numeric Readout Strip */}
      <div className="grid grid-cols-5 gap-1.5 text-center pt-0.5">
        {chartData.map((dim) => {
          const val = dim.latest;
          const shortSubject = dim.subject === '话题延续度' ? '延续度' : dim.subject;
          const scoreColor = !hasEvaluations
            ? 'text-[#94A3B8]'
            : val >= 75
            ? 'text-[#15803D]'
            : val >= 55
            ? 'text-[#2554C7]'
            : 'text-[#C2410C]';
          return (
            <div key={dim.key} className="py-1.5 px-1 rounded-md bg-[#F8FAFC] border border-[#F1F5F9]">
              <div className="text-[11px] text-[#526071] whitespace-nowrap">
                <span className="sm:hidden">{shortSubject}</span>
                <span className="hidden sm:inline">{dim.subject}</span>
              </div>
              <div className={`mt-0.5 text-xs font-semibold font-mono-num ${scoreColor}`}>
                {hasEvaluations ? val : '--'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
