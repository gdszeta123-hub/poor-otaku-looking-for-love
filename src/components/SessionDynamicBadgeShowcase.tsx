import { useEffect, useState } from 'react';
import { ArrowRight, Clock, Sparkles } from 'lucide-react';
import { formatRemainingCountdown } from '../data/dynamicBadges';
import type {
  DynamicBadgeSessionSnapshot,
  SessionAwardedDynamicBadge,
} from '../types/training';
import { DYNAMIC_BADGE_PALETTES, DynamicBadgeEmblem } from './DynamicBadgeEmblem';

interface SessionDynamicBadgeShowcaseProps {
  awardedBadges: SessionAwardedDynamicBadge[];
  onViewInAchievementCenter?: () => void;
}

export function SessionDynamicBadgeShowcase({
  awardedBadges,
  onViewInAchievementCenter,
}: SessionDynamicBadgeShowcaseProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (awardedBadges.length === 0) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [awardedBadges.length]);

  if (awardedBadges.length === 0) return null;

  return (
    <section
      aria-label="本场演练解锁的限时动态徽章"
      className="rounded-xl border border-[#C7D7F7] bg-[#F8FAFF] p-5 space-y-4 badge-reveal-pop"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DBEAFE]">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1D429E]">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>
              演练高光嘉奖 · 解锁 {awardedBadges.length} 枚限时动态徽章
            </span>
          </div>
          <p className="text-xs text-[#526071]">
            凭借本场出色的好感度跃升或连续积极互惠信号，以下动态徽章已存入你的成就中心并开启流光倒计时
          </p>
        </div>

        {onViewInAchievementCenter && (
          <button
            type="button"
            onClick={onViewInAchievementCenter}
            className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] sm:min-h-0 text-xs font-medium text-[#1D429E] bg-white border border-[#C7D7F7] hover:border-[#2554C7] hover:bg-[#EEF3FC] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            前往成就中心佩戴
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div
        className={`grid grid-cols-1 ${
          awardedBadges.length > 1 ? 'md:grid-cols-2' : ''
        } gap-4`}
      >
        {awardedBadges.map((badge, index) => {
          const palette = DYNAMIC_BADGE_PALETTES[badge.theme];
          const remaining = formatRemainingCountdown(badge.expiresAt, nowMs);

          return (
            <div
              key={badge.badgeId}
              className="rounded-xl bg-white border border-[#E4E7EC] p-4 flex items-center gap-4 badge-reveal-pop"
              style={{ animationDelay: `${index * 90}ms` }}
            >
              <DynamicBadgeEmblem
                theme={badge.theme}
                state="active"
                size="lg"
                interactiveTilt
              />

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-mono-num text-[#64748B]">
                  <span className={`font-semibold ${palette.textColor}`}>
                    {badge.rarityLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#15803D] font-medium">
                    {badge.isFirstUnlock
                      ? '首次点亮'
                      : `时效已刷新 (第 ${badge.earnCount} 次)`}
                  </span>
                </div>

                <h4 className="text-base font-semibold text-[#111827] leading-snug">
                  {badge.title}
                </h4>

                <p className="text-xs text-[#334155] leading-relaxed">
                  达成依据：{badge.proofText}
                </p>

                <div className="pt-1 flex items-center gap-1.5 text-[11px] font-mono-num text-[#526071]">
                  <Clock className="w-3.5 h-3.5 text-[#2554C7] shrink-0" />
                  <span>限时 {badge.durationLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className={`font-semibold ${palette.textColor}`}>
                    剩余 {remaining}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface SessionDynamicBadgeProgressHintProps {
  snapshot: DynamicBadgeSessionSnapshot;
  onViewInAchievementCenter?: () => void;
}

export function SessionDynamicBadgeProgressHint({
  snapshot,
  onViewInAchievementCenter,
}: SessionDynamicBadgeProgressHintProps) {
  const peak = Math.max(snapshot.finalAffinity, snapshot.peakAffinity);
  const affinityGap = Math.max(0, 85 - peak);
  const streakGap = Math.max(0, 3 - snapshot.maxPositiveStreak);

  return (
    <div className="rounded-xl border border-[#E4E7EC] bg-[#FAFBFD] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
      <div className="text-[#475569] leading-relaxed">
        <span className="font-medium text-[#111827]">限时动态徽章进度：</span>
        <span className="font-mono-num">
          本场峰值好感 {peak}/85 分
          {affinityGap > 0 ? `（差 ${affinityGap} 分）` : ''} · 最长积极互惠连击{' '}
          {snapshot.maxPositiveStreak}/3 轮
          {streakGap > 0 ? `（差 ${streakGap} 轮）` : ''}
        </span>
      </div>
      {onViewInAchievementCenter && (
        <button
          type="button"
          onClick={onViewInAchievementCenter}
          className="text-xs font-medium text-[#2554C7] hover:text-[#1D429E] whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          查看全部限时徽章 →
        </button>
      )}
    </div>
  );
}
