import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { ChatMessage } from '../types/training';

interface ConversationRhythmPanelProps {
  messages: ChatMessage[];
  draftText: string;
}

interface RhythmTurnPoint {
  turnLabel: string;
  focus: number;
  anxiety: number;
  charCount: number;
  intervalSec: number;
  lengthRatio: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function countPattern(text: string, regex: RegExp): number {
  const matches = text.match(regex);
  return matches ? matches.length : 0;
}

function evaluateSingleTurn(
  text: string,
  prevPersonaChars: number,
  intervalSec: number,
  recentBurstCount: number
): { focus: number; anxiety: number; lengthRatio: number } {
  const trimmed = text.trim();
  const chars = trimmed.length;
  const safePersonaChars = Math.max(16, prevPersonaChars);
  const lengthRatio = Number((chars / safePersonaChars).toFixed(2));
  const questionCount = countPattern(trimmed, /[?？]/g);
  const exclamationCount = countPattern(trimmed, /[!！]/g);

  // Focus score (0-100): measures thoughtful engagement & balanced message substance
  let focus = 68;
  if (chars >= 14 && chars <= 72) {
    focus += 16;
  } else if (chars >= 8 && chars < 14) {
    focus += 4;
  } else if (chars < 8) {
    focus -= 20;
  } else if (chars > 110) {
    focus -= 6;
  }

  if (intervalSec >= 7 && intervalSec <= 95) {
    focus += 10;
  } else if (intervalSec < 4) {
    focus -= 10;
  } else if (intervalSec > 180) {
    focus -= 12;
  }

  if (lengthRatio >= 0.55 && lengthRatio <= 1.85) {
    focus += 6;
  } else if (lengthRatio < 0.3) {
    focus -= 8;
  }

  // Anxiety score (0-100): measures over-explaining walls of text, rapid-fire rushing, or interrogation
  let anxiety = 24;
  if (chars > 85) {
    anxiety += Math.min(34, Math.round((chars - 85) * 0.55));
  } else if (chars > 65) {
    anxiety += 10;
  }

  if (lengthRatio > 2.2) {
    anxiety += Math.min(20, Math.round((lengthRatio - 2.2) * 14));
  }

  if (intervalSec > 0 && intervalSec < 4.5) {
    anxiety += 18;
  } else if (intervalSec >= 4.5 && intervalSec < 8 && chars > 50) {
    anxiety += 10;
  }

  if (recentBurstCount >= 3) {
    anxiety += 14;
  }

  if (questionCount >= 2) {
    anxiety += Math.min(20, questionCount * 8);
  }

  if (exclamationCount >= 3) {
    anxiety += 8;
  }

  // Slight calming offset for steady moderate pace
  if (chars >= 14 && chars <= 58 && intervalSec >= 10 && intervalSec <= 90 && questionCount <= 1) {
    anxiety -= 8;
  }

  return {
    focus: clamp(focus, 15, 98),
    anxiety: clamp(anxiety, 8, 96),
    lengthRatio,
  };
}

export function ConversationRhythmPanel({
  messages,
  draftText,
}: ConversationRhythmPanelProps) {
  const analysis = useMemo(() => {
    const history: RhythmTurnPoint[] = [];
    const userTimestamps: number[] = [];
    let lastPersonaTextLen = 36;
    let lastPersonaTimeMs: number | null = null;

    for (const msg of messages) {
      if (msg.role === 'persona') {
        lastPersonaTextLen = msg.text.trim().length || 36;
        if (typeof msg.sentAtMs === 'number') {
          lastPersonaTimeMs = msg.sentAtMs;
        }
        continue;
      }

      if (msg.role === 'user') {
        const nowMs = msg.sentAtMs ?? Date.now();
        const intervalSec =
          lastPersonaTimeMs !== null
            ? Math.max(1, Math.round((nowMs - lastPersonaTimeMs) / 1000))
            : 18;

        // Count user turns within last 60 seconds (burst frequency indicator)
        const recentBurstCount = userTimestamps.filter((ts) => nowMs - ts <= 60_000).length + 1;
        userTimestamps.push(nowMs);

        const scores = evaluateSingleTurn(
          msg.text,
          lastPersonaTextLen,
          intervalSec,
          recentBurstCount
        );

        history.push({
          turnLabel: `第${history.length + 1}轮`,
          focus: scores.focus,
          anxiety: scores.anxiety,
          charCount: msg.text.trim().length,
          intervalSec,
          lengthRatio: scores.lengthRatio,
        });
      }
    }

    const totalTurns = history.length;
    const draftChars = draftText.trim().length;

    if (totalTurns === 0) {
      return {
        history,
        latestFocus: null as number | null,
        latestAnxiety: null as number | null,
        avgChars: 0,
        avgIntervalSec: 0,
        msgsPerMin: 0,
        focusTrend: 'flat' as 'up' | 'down' | 'flat',
        anxietyTrend: 'flat' as 'up' | 'down' | 'flat',
        statusLabel: '等待首轮数据',
        statusTone: 'neutral' as 'calm' | 'watch' | 'alert' | 'neutral',
        advice:
          draftChars > 80
            ? `当前输入框已有 ${draftChars} 字，首轮破冰建议精简到 1–2 句（约 20–50 字），避免一上来发长段造成压迫感。`
            : '系统将在你发送回复后，实时结合每轮字数长度、与对方篇幅比以及发言频率，评估专注度与焦虑趋势。',
        draftWarning: draftChars > 80,
      };
    }

    const latest = history[totalTurns - 1];
    const avgChars = Math.round(history.reduce((s, p) => s + p.charCount, 0) / totalTurns);
    const avgIntervalSec = Math.round(history.reduce((s, p) => s + p.intervalSec, 0) / totalTurns);

    let msgsPerMin = 0;
    if (userTimestamps.length >= 2) {
      const spanMin = Math.max(
        0.5,
        (userTimestamps[userTimestamps.length - 1] - userTimestamps[0]) / 60_000
      );
      msgsPerMin = Number((userTimestamps.length / spanMin).toFixed(1));
    } else {
      msgsPerMin = Number((60 / Math.max(15, latest.intervalSec)).toFixed(1));
    }

    // Compare latest turn with previous average
    let focusTrend: 'up' | 'down' | 'flat' = 'flat';
    let anxietyTrend: 'up' | 'down' | 'flat' = 'flat';
    if (totalTurns >= 2) {
      const prevSlice = history.slice(0, -1);
      const prevAvgFocus = prevSlice.reduce((s, p) => s + p.focus, 0) / prevSlice.length;
      const prevAvgAnxiety = prevSlice.reduce((s, p) => s + p.anxiety, 0) / prevSlice.length;
      if (latest.focus - prevAvgFocus >= 5) focusTrend = 'up';
      else if (latest.focus - prevAvgFocus <= -5) focusTrend = 'down';

      if (latest.anxiety - prevAvgAnxiety >= 6) anxietyTrend = 'up';
      else if (latest.anxiety - prevAvgAnxiety <= -6) anxietyTrend = 'down';
    }

    // Live subtle adjustment notice if user is currently typing a very long draft
    const draftWarning = draftChars > 80;

    let statusLabel = '松弛专注';
    let statusTone: 'calm' | 'watch' | 'alert' | 'neutral' = 'calm';
    let advice = '';

    if (latest.anxiety >= 62) {
      statusLabel = '焦虑偏高';
      statusTone = 'alert';
      if (latest.charCount > 80 || latest.lengthRatio > 2.2) {
        advice =
          '近期字数明显多于对方（偏长段输出），容易流露急于解释或用力过猛的紧绷感。下一句建议砍掉一半字数，只留一个轻松接话点。';
      } else if (latest.intervalSec < 5 || msgsPerMin >= 3.5) {
        advice =
          '你的回复频率偏快，容易在还没读清对方情绪前匆忙接话。下一轮先停顿 8–10 秒，抓准对方句尾的感受再自然回应。';
      } else {
        advice =
          '连续提问或语气偏紧导致焦虑值偏高。试着把疑问句改成一句轻松的自身分享，给对话留出呼吸感。';
      }
    } else if (latest.focus < 55) {
      statusLabel = '投入偏低';
      statusTone = 'watch';
      if (latest.charCount < 10) {
        advice =
          '回复字数偏短（少于 10 字），容易让对方误以为你在敷衍或不想聊。建议补上一句具体感受或生活小细节，把球舒服抛回去。';
      } else {
        advice =
          '回复节奏略有起伏，专注度稍有下滑。试着把注意力放回对方刚提到的细节上，顺着她的兴趣多聊半步。';
      }
    } else if (latest.anxiety >= 44) {
      statusLabel = '略显紧绷';
      statusTone = 'watch';
      advice =
        anxietyTrend === 'up'
          ? '焦虑值有小幅抬头，注意保持与对方相近的篇幅长度（目前均字数 ' +
            avgChars +
            ' 字），单句只承载一个轻松意图即可。'
          : '整体互动较认真，但可以稍微卸下“必须聊得很完美”的包袱，用更口语化的短句让氛围松弛下来。';
    } else {
      statusLabel = '松弛专注';
      statusTone = 'calm';
      advice =
        focusTrend === 'up'
          ? '专注度持续走高且焦虑值平稳，当前字数与回复节奏非常舒服，继续保持这种不急不躁的同频状态。'
          : '字数篇幅与回复间隔都很均衡，既认真接住了对话，又没有给对方制造压迫感，节奏掌控很稳。';
    }

    if (draftWarning) {
      advice = `当前草稿已达 ${draftChars} 字，发出前建议精简至 50 字以内，避免长段输出推高焦虑值。`;
    }

    return {
      history,
      latestFocus: latest.focus,
      latestAnxiety: latest.anxiety,
      avgChars,
      avgIntervalSec,
      msgsPerMin,
      focusTrend,
      anxietyTrend,
      statusLabel,
      statusTone,
      advice,
      draftWarning,
    };
  }, [messages, draftText]);

  const trendText = (dir: 'up' | 'down' | 'flat') =>
    dir === 'up' ? '↑' : dir === 'down' ? '↓' : '→';

  const statusColorClass =
    analysis.statusTone === 'calm'
      ? 'text-[#15803D]'
      : analysis.statusTone === 'alert'
      ? 'text-[#C2410C]'
      : analysis.statusTone === 'watch'
      ? 'text-[#B45309]'
      : 'text-[#64748B]';

  return (
    <div className="pt-4 border-t border-[#F1F5F9] space-y-3">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-[#2554C7] shrink-0" />
          <h3 className="text-xs font-semibold text-[#111827]">
            对话节奏监测（专注度 / 焦虑值）
          </h3>
        </div>
        <span className={`text-xs font-medium whitespace-nowrap shrink-0 ${statusColorClass}`}>
          {analysis.statusLabel}
        </span>
      </div>

      {/* Dual Metric Meters */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-2.5 rounded-lg bg-[#FAFBFD] border border-[#F1F5F9] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono-num">
            <span className="text-[#526071]">专注度</span>
            <span className="font-semibold text-[#2554C7]">
              {analysis.latestFocus !== null ? `${analysis.latestFocus}` : '--'}
              {analysis.history.length >= 2 && (
                <span className="ml-1 text-[11px] font-normal text-[#64748B]">
                  {trendText(analysis.focusTrend)}
                </span>
              )}
            </span>
          </div>
          <div className="h-1.5 bg-[#E4E7EC] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#2554C7] rounded-full transition-all duration-300"
              style={{ width: `${analysis.latestFocus ?? 0}%` }}
            />
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-[#FAFBFD] border border-[#F1F5F9] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono-num">
            <span className="text-[#526071]">焦虑值</span>
            <span
              className={`font-semibold ${
                (analysis.latestAnxiety ?? 0) >= 60
                  ? 'text-[#C2410C]'
                  : (analysis.latestAnxiety ?? 0) >= 44
                  ? 'text-[#B45309]'
                  : 'text-[#15803D]'
              }`}
            >
              {analysis.latestAnxiety !== null ? `${analysis.latestAnxiety}` : '--'}
              {analysis.history.length >= 2 && (
                <span className="ml-1 text-[11px] font-normal text-[#64748B]">
                  {trendText(analysis.anxietyTrend)}
                </span>
              )}
            </span>
          </div>
          <div className="h-1.5 bg-[#E4E7EC] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                (analysis.latestAnxiety ?? 0) >= 60
                  ? 'bg-[#D95D39]'
                  : (analysis.latestAnxiety ?? 0) >= 44
                  ? 'bg-[#D97706]'
                  : 'bg-[#15803D]'
              }`}
              style={{ width: `${analysis.latestAnxiety ?? 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Live Rhythm Sparkline when >= 2 turns */}
      {analysis.history.length >= 2 && (
        <div className="h-[112px] w-full rounded-lg bg-[#FAFBFD] border border-[#F1F5F9] pt-2 pr-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={analysis.history} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
              <XAxis
                dataKey="turnLabel"
                tick={{ fontSize: 10, fill: '#64748B' }}
                axisLine={{ stroke: '#E4E7EC' }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 50, 100]}
                tick={{ fontSize: 10, fill: '#94A3B8' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0]?.payload as RhythmTurnPoint | undefined;
                  if (!pt) return null;
                  return (
                    <div className="bg-white border border-[#E4E7EC] rounded-lg shadow-sm px-2.5 py-1.5 text-[11px] font-mono-num space-y-0.5">
                      <div className="font-semibold text-[#111827] font-sans">{pt.turnLabel}</div>
                      <div className="text-[#2554C7]">专注度：{pt.focus}/100</div>
                      <div className="text-[#C2410C]">焦虑值：{pt.anxiety}/100</div>
                      <div className="text-[#64748B]">
                        {pt.charCount} 字 · 间隔 {pt.intervalSec}s
                      </div>
                    </div>
                  );
                }}
              />
              <Line
                type="monotone"
                dataKey="focus"
                name="专注度"
                stroke="#2554C7"
                strokeWidth={2}
                dot={{ r: 2.5, fill: '#2554C7' }}
              />
              <Line
                type="monotone"
                dataKey="anxiety"
                name="焦虑值"
                stroke="#D95D39"
                strokeWidth={1.8}
                strokeDasharray="3 3"
                dot={{ r: 2.5, fill: '#D95D39' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Unboxed Quantitative Telemetry Line */}
      {analysis.history.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#64748B] font-mono-num">
          <span>均字数 {analysis.avgChars} 字</span>
          <span aria-hidden="true">·</span>
          <span>均间隔 {analysis.avgIntervalSec} 秒</span>
          <span aria-hidden="true">·</span>
          <span>节奏 {analysis.msgsPerMin} 条/分</span>
          {draftText.trim().length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className={analysis.draftWarning ? 'text-[#C2410C] font-medium' : ''}>
                草稿 {draftText.trim().length} 字
              </span>
            </>
          )}
        </div>
      )}

      {/* Trend Advice Box */}
      <div
        className={`p-3 rounded-lg border text-xs leading-relaxed flex items-start gap-2 ${
          analysis.draftWarning || analysis.statusTone === 'alert'
            ? 'bg-[#FFF5F2] border-[#FED7AA] text-[#9A3412]'
            : analysis.statusTone === 'calm' && analysis.history.length > 0
            ? 'bg-[#F0FDF4] border-[#DCFCE7] text-[#166534]'
            : 'bg-[#F8FAFC] border-[#E4E7EC] text-[#475569]'
        }`}
      >
        {analysis.draftWarning || analysis.statusTone === 'alert' ? (
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#C2410C]" />
        ) : analysis.statusTone === 'calm' && analysis.history.length > 0 ? (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#15803D]" />
        ) : (
          <Activity className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#2554C7]" />
        )}
        <div>
          <span className="font-semibold">趋势建议：</span>
          {analysis.advice}
        </div>
      </div>
    </div>
  );
}
