import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Heart,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  DYNAMIC_BADGE_CATALOG,
  formatRemainingCountdown,
  getRemainingProgressRatio,
  isDynamicBadgeActive,
} from '../data/dynamicBadges';
import type {
  DynamicBadgeCategory,
  DynamicBadgeId,
  DynamicBadgeRecord,
} from '../types/training';
import {
  DYNAMIC_BADGE_PALETTES,
  DynamicBadgeEmblem,
  type DynamicBadgeEmblemState,
} from './DynamicBadgeEmblem';

interface DynamicBadgeVaultProps {
  records: Record<string, DynamicBadgeRecord>;
  featuredBadgeId: DynamicBadgeId | null;
  onSelectFeaturedBadge: (badgeId: DynamicBadgeId | null) => void;
  onGoToArena: () => void;
}

type VaultStatusFilter = 'all' | 'active' | 'inactive';
type VaultCategoryFilter = 'all' | DynamicBadgeCategory;

const CATEGORY_OPTIONS: VaultCategoryFilter[] = ['all', '搭讪实战', '极高好感', '连续互惠', '双绝复合'];

export function DynamicBadgeVault({
  records,
  featuredBadgeId,
  onSelectFeaturedBadge,
  onGoToArena,
}: DynamicBadgeVaultProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [statusFilter, setStatusFilter] = useState<VaultStatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<VaultCategoryFilter>('all');
  const [selectedBadgeId, setSelectedBadgeId] = useState<DynamicBadgeId>(() => {
    const firstActive = DYNAMIC_BADGE_CATALOG.find((def) =>
      isDynamicBadgeActive(records[def.id], Date.now())
    );
    return featuredBadgeId ?? firstActive?.id ?? DYNAMIC_BADGE_CATALOG[0].id;
  });
  const [previewLockedIds, setPreviewLockedIds] = useState<Record<string, boolean>>({});

  // Live 1-second timer for accurate limited-time countdowns
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const enrichedBadges = useMemo(() => {
    return DYNAMIC_BADGE_CATALOG.map((def) => {
      const record = records[def.id];
      const active = isDynamicBadgeActive(record, nowMs);
      const expired = Boolean(record) && !active;
      const countdown = active && record ? formatRemainingCountdown(record.expiresAt, nowMs) : null;
      const remainingRatio = active
        ? getRemainingProgressRatio(record, def.durationHours, nowMs)
        : 0;
      return {
        def,
        record,
        active,
        expired,
        countdown,
        remainingRatio,
      };
    });
  }, [records, nowMs]);

  const activeBadges = useMemo(
    () => enrichedBadges.filter((item) => item.active),
    [enrichedBadges]
  );

  const totalEverEarned = useMemo(
    () => enrichedBadges.filter((item) => Boolean(item.record)).length,
    [enrichedBadges]
  );

  const activeHonorBonus = useMemo(
    () => activeBadges.reduce((sum, item) => sum + item.def.honorBonus, 0),
    [activeBadges]
  );

  const spotlightItem = useMemo(() => {
    return (
      enrichedBadges.find((item) => item.def.id === selectedBadgeId) ??
      activeBadges[0] ??
      enrichedBadges[0]
    );
  }, [enrichedBadges, selectedBadgeId, activeBadges]);

  const filteredItems = useMemo(() => {
    return enrichedBadges.filter((item) => {
      if (statusFilter === 'active' && !item.active) return false;
      if (statusFilter === 'inactive' && item.active) return false;
      if (categoryFilter !== 'all' && item.def.category !== categoryFilter) return false;
      return true;
    });
  }, [enrichedBadges, statusFilter, categoryFilter]);

  const togglePreview = (id: DynamicBadgeId) => {
    setPreviewLockedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const resolveEmblemState = (
    item: (typeof enrichedBadges)[number],
    allowPreview: boolean
  ): DynamicBadgeEmblemState => {
    if (item.active) return 'active';
    if (allowPreview && previewLockedIds[item.def.id]) return 'preview';
    if (item.expired) return 'expired';
    return 'locked';
  };

  const spotlightPalette = DYNAMIC_BADGE_PALETTES[spotlightItem.def.theme];
  const spotlightState = resolveEmblemState(spotlightItem, true);
  const isSpotlightFeatured =
    spotlightItem.active && featuredBadgeId === spotlightItem.def.id;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Focal Anchor: Dynamic Badge Showcase Stage */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-center gap-4 sm:gap-6 min-w-0 flex-1">
            <div className="relative flex flex-col items-center shrink-0">
              <DynamicBadgeEmblem
                theme={spotlightItem.def.theme}
                state={spotlightState}
                size="xl"
                interactiveTilt
              />
              <span className="mt-1.5 sm:mt-2 text-[11px] font-mono-num text-[#64748B]">
                {spotlightItem.active
                  ? '移动或轻触可微倾观赏'
                  : spotlightState === 'preview'
                  ? '动效预览中 · 尚未点亮'
                  : spotlightItem.expired
                  ? '时效已满 · 可再次演练续期'
                  : '未点亮 · 可开启预览'}
              </span>
            </div>

            <div className="min-w-0 space-y-2.5 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono-num text-[#526071]">
                <span className={`font-semibold ${spotlightPalette.textColor}`}>
                  {spotlightItem.def.rarityLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>{spotlightItem.def.category}</span>
                <span aria-hidden="true">·</span>
                <span>{spotlightItem.def.durationLabel}</span>
                <span aria-hidden="true">·</span>
                <span>+{spotlightItem.def.honorBonus} 限时荣誉</span>
              </div>

              <div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#111827]">
                  {spotlightItem.def.title}
                </h2>
                <p className="mt-1 text-sm text-[#526071] leading-relaxed max-w-2xl">
                  {spotlightItem.def.description}
                </p>
              </div>

              <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#475569]">
                <span>
                  触发条件：
                  <strong className="font-medium text-[#111827]">
                    {spotlightItem.def.requirementText}
                  </strong>
                </span>
              </div>

              {spotlightItem.record && (
                <div className="pt-2 border-t border-[#F1F5F9] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526071]">
                  <span>
                    最近达成：与{' '}
                    <strong className="font-medium text-[#111827]">
                      {spotlightItem.record.lastContext.personaName}
                    </strong>{' '}
                    在「{spotlightItem.record.lastContext.stageName}」
                  </span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">
                    ·
                  </span>
                  <span className="font-mono-num text-[#111827]">
                    {spotlightItem.record.lastProofText}
                  </span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">
                    ·
                  </span>
                  <span className="font-mono-num">
                    累计点亮 {spotlightItem.record.earnCount} 次
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right Status & Countdown Column */}
          <div className="lg:w-72 shrink-0 space-y-3.5 border-t lg:border-t-0 lg:border-l border-[#F1F5F9] pt-4 lg:pt-0 lg:pl-6">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#526071] inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#2554C7]" />
                  限时状态
                </span>
                <span
                  className={`font-medium ${
                    spotlightItem.active
                      ? 'text-[#15803D]'
                      : spotlightItem.expired
                      ? 'text-[#B45309]'
                      : 'text-[#64748B]'
                  }`}
                >
                  {spotlightItem.active
                    ? '生效中'
                    : spotlightItem.expired
                    ? '已过期'
                    : '待解锁'}
                </span>
              </div>

              <div className="text-lg font-semibold text-[#111827] font-mono-num">
                {spotlightItem.active && spotlightItem.countdown
                  ? `剩余 ${spotlightItem.countdown}`
                  : spotlightItem.expired
                  ? '再次达成即可刷新时效'
                  : `解锁后限时 ${spotlightItem.def.durationLabel}`}
              </div>

              <div className="h-1.5 bg-[#E4E7EC] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.round(spotlightItem.remainingRatio * 100)}%`,
                    backgroundColor: spotlightItem.active ? spotlightPalette.primary : '#CBD5E1',
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 text-xs border-t border-[#F1F5F9]">
              <div>
                <div className="text-[#64748B]">当前生效徽章</div>
                <div className="mt-0.5 text-base font-semibold text-[#111827] font-mono-num">
                  {activeBadges.length} / {DYNAMIC_BADGE_CATALOG.length}
                </div>
              </div>
              <div>
                <div className="text-[#64748B]">限时荣誉加成</div>
                <div className="mt-0.5 text-base font-semibold text-[#2554C7] font-mono-num">
                  +{activeHonorBonus}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {spotlightItem.active ? (
                <button
                  type="button"
                  onClick={() =>
                    onSelectFeaturedBadge(isSpotlightFeatured ? null : spotlightItem.def.id)
                  }
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-0 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isSpotlightFeatured
                      ? 'bg-[#EEF3FC] text-[#1D429E] border border-[#BFDBFE]'
                      : 'bg-[#2554C7] hover:bg-[#1E44A5] text-white'
                  }`}
                >
                  {isSpotlightFeatured ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      已在成就中心顶部展示
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      设为成就中心主展示徽章
                    </>
                  )}
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => togglePreview(spotlightItem.def.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#2554C7] hover:text-[#2554C7] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {previewLockedIds[spotlightItem.def.id] ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        停止预览
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        预览动态效果
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onGoToArena}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    去演练解锁
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Summary & Mechanism Guide Strip — horizontal swipe on mobile, 3-col grid on desktop */}
      <section className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 -mx-1 px-1 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:mx-0 md:px-0 md:pb-0 no-scrollbar">
        <div className="w-[260px] shrink-0 snap-start md:w-auto bg-white border border-[#E4E7EC] rounded-xl p-3.5 sm:p-4 flex items-start gap-2.5 sm:gap-3">
          <Heart className="w-4 h-4 text-[#2554C7] mt-0.5 shrink-0" />
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-[#111827]">极高好感度突破触发</div>
            <p className="text-xs text-[#526071] leading-relaxed">
              单场演练最终或峰值好感度达 85 / 92 分，或高难慢热对象突破 80 分，演练结束后自动点亮。
            </p>
          </div>
        </div>
        <div className="w-[260px] shrink-0 snap-start md:w-auto bg-white border border-[#E4E7EC] rounded-xl p-3.5 sm:p-4 flex items-start gap-2.5 sm:gap-3">
          <Flame className="w-4 h-4 text-[#BE123C] mt-0.5 shrink-0" />
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-[#111827]">连续积极互惠连击触发</div>
            <p className="text-xs text-[#526071] leading-relaxed">
              单场演练中连续 3 轮或 5 轮以上收获「积极互惠」信号，结业复盘时立刻授予专属共振动态徽章。
            </p>
          </div>
        </div>
        <div className="w-[260px] shrink-0 snap-start md:w-auto bg-white border border-[#E4E7EC] rounded-xl p-3.5 sm:p-4 flex items-start gap-2.5 sm:gap-3">
          <RotateCcw className="w-4 h-4 text-[#047857] mt-0.5 shrink-0" />
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-[#111827]">限时有效 · 重复达成自动续期</div>
            <p className="text-xs text-[#526071] leading-relaxed">
              每枚动态徽章具备 5～14 天限时流光期；历史已点亮 {totalEverEarned} 枚，再次达成将刷新倒计时并累加荣誉次数。
            </p>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/60 rounded-lg overflow-x-auto no-scrollbar">
          {CATEGORY_OPTIONS.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-[#526071] hover:text-[#111827]'
                }`}
              >
                {cat === 'all' ? '全部类型' : cat}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-3 sm:flex items-center gap-1 p-1 bg-[#E2E8F0]/60 rounded-lg w-full sm:w-auto shrink-0">
          {(
            [
              { id: 'all', label: `全部 (${DYNAMIC_BADGE_CATALOG.length})` },
              { id: 'active', label: `生效 (${activeBadges.length})` },
              {
                id: 'inactive',
                label: `未生效 (${DYNAMIC_BADGE_CATALOG.length - activeBadges.length})`,
              },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2 sm:px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 font-mono-num cursor-pointer ${
                  active
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-[#526071] hover:text-[#111827]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Dynamic Badge Cards Grid */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-xl py-14 px-6 text-center space-y-2">
          <p className="text-sm font-medium text-[#111827]">当前筛选下暂无限时动态徽章</p>
          <p className="text-xs text-[#526071]">
            前往模拟演练场完成一场高好感度或连续积极互惠的对话，即可在演练结束时点亮限时动态徽章。
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onGoToArena}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] rounded-lg transition-colors cursor-pointer"
            >
              前往模拟演练场
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredItems.map((item) => {
            const palette = DYNAMIC_BADGE_PALETTES[item.def.theme];
            const emblemState = resolveEmblemState(item, true);
            const isSelected = spotlightItem.def.id === item.def.id;
            const isFeatured = item.active && featuredBadgeId === item.def.id;

            return (
              <article
                key={item.def.id}
                onClick={() => setSelectedBadgeId(item.def.id)}
                className={`bg-white rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#2554C7] bg-[#FBFDFF]'
                    : item.active
                    ? 'border-[#E4E7EC] hover:border-[#CBD5E1]'
                    : 'border-[#E4E7EC] bg-[#FAFBFD] hover:border-[#CBD5E1]'
                }`}
              >
                <div className="flex items-start gap-4">
                  <DynamicBadgeEmblem
                    theme={item.def.theme}
                    state={emblemState}
                    size="md"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`text-base font-semibold truncate ${
                          item.active ? 'text-[#111827]' : 'text-[#475569]'
                        }`}
                      >
                        {item.def.title}
                      </h3>
                      <span
                        className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                          item.active
                            ? 'text-[#15803D]'
                            : item.expired
                            ? 'text-[#B45309]'
                            : 'text-[#94A3B8]'
                        }`}
                      >
                        {item.active
                          ? '限时生效'
                          : item.expired
                          ? '已过期'
                          : '待解锁'}
                      </span>
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#64748B] font-mono-num">
                      <span>{item.def.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className={item.active ? palette.textColor : 'text-[#64748B]'}>
                        {item.def.rarityLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.def.durationLabel}</span>
                    </div>

                    <p className="mt-2 text-xs text-[#475569] leading-relaxed">
                      {item.def.subtitle}
                    </p>
                  </div>
                </div>

                {/* Condition, Countdown & Actions */}
                <div className="pt-3 border-t border-[#F1F5F9] space-y-2.5">
                  <div className="text-xs text-[#526071] leading-relaxed">
                    条件：{item.def.requirementText}
                  </div>

                  {item.active && item.countdown ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-mono-num">
                        <span className="text-[#526071]">
                          第 {item.record?.earnCount ?? 1} 次点亮 · 剩余时效
                        </span>
                        <span className={`font-semibold ${palette.textColor}`}>
                          {item.countdown}
                        </span>
                      </div>
                      <div className="h-1.5 bg-[#E4E7EC] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.round(item.remainingRatio * 100)}%`,
                            backgroundColor: palette.primary,
                          }}
                        />
                      </div>
                    </div>
                  ) : item.record ? (
                    <div className="text-xs text-[#64748B] font-mono-num">
                      曾累计点亮 {item.record.earnCount} 次 · 最近记录：{item.record.lastProofText}
                    </div>
                  ) : (
                    <div className="text-xs text-[#64748B]">
                      单次演练达标后立即在结业复盘中授予并开启限时流光倒计时
                    </div>
                  )}

                  <div
                    className="flex items-center justify-between gap-2 pt-1 text-xs"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="text-[#64748B] font-mono-num">
                      +{item.def.honorBonus} 限时荣誉
                    </span>

                    {item.active ? (
                      <button
                        type="button"
                        onClick={() =>
                          onSelectFeaturedBadge(isFeatured ? null : item.def.id)
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isFeatured
                            ? 'bg-[#EEF3FC] text-[#1D429E]'
                            : 'text-[#2554C7] hover:bg-[#EEF3FC]'
                        }`}
                      >
                        {isFeatured && <Check className="w-3.5 h-3.5" />}
                        {isFeatured ? '顶部展示中' : '设为顶部展示'}
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => togglePreview(item.def.id)}
                          className="text-xs font-medium text-[#526071] hover:text-[#2554C7] whitespace-nowrap cursor-pointer"
                        >
                          {previewLockedIds[item.def.id] ? '关闭预览' : '预览动效'}
                        </button>
                        <span aria-hidden="true" className="text-[#CBD5E1]">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={onGoToArena}
                          className="text-xs font-medium text-[#2554C7] hover:text-[#1D429E] whitespace-nowrap cursor-pointer"
                        >
                          {item.expired ? '再次续期 →' : '去演练 →'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
