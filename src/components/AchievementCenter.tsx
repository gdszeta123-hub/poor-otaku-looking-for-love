import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Compass,
  Crown,
  Dices,
  Eye,
  Flame,
  Footprints,
  Heart,
  Hexagon,
  Lock,
  MessageCircle,
  Repeat,
  ShieldCheck,
  Smile,
  Snowflake,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { getEffectiveMetrics, getHonorRank } from '../data/achievements';
import {
  DYNAMIC_BADGE_CATALOG,
  getDynamicBadgeDefinition,
  isDynamicBadgeActive,
} from '../data/dynamicBadges';
import type {
  AchievementCategory,
  AchievementIconKey,
  AchievementTier,
  DynamicBadgeId,
  DynamicBadgeRecord,
  EvaluatedAchievement,
  SessionDebrief,
  TrainingMetrics,
} from '../types/training';
import { CommunicationEvolutionAtlas } from './CommunicationEvolutionAtlas';
import { DynamicBadgeEmblem } from './DynamicBadgeEmblem';
import { DynamicBadgeVault } from './DynamicBadgeVault';

export type AchievementCenterView = 'medals' | 'dynamic' | 'evolution';

interface AchievementCenterProps {
  achievements: EvaluatedAchievement[];
  metrics: TrainingMetrics;
  debriefs: SessionDebrief[];
  dynamicBadges: Record<string, DynamicBadgeRecord>;
  featuredDynamicBadgeId: DynamicBadgeId | null;
  initialView?: AchievementCenterView;
  equippedTitleId: string | null;
  onEquipTitle: (achievementId: string | null) => void;
  onSelectFeaturedDynamicBadge: (badgeId: DynamicBadgeId | null) => void;
  onClearMetrics: () => void;
  onGoToArena: () => void;
}

type StatusFilter = 'all' | 'unlocked' | 'locked';

const CATEGORY_TABS: ('all' | AchievementCategory)[] = [
  'all',
  '线下搭讪',
  '起步破冰',
  '核心能力',
  '临场博弈',
  '探索进阶',
  '长期修成',
];

const TIER_PALETTE: Record<
  AchievementTier,
  {
    outerStart: string;
    outerEnd: string;
    innerBg: string;
    ringStroke: string;
    iconColor: string;
    labelColor: string;
  }
> = {
  bronze: {
    outerStart: '#D97745',
    outerEnd: '#9A4620',
    innerBg: '#FFF7F2',
    ringStroke: '#FDBA74',
    iconColor: '#B45309',
    labelColor: 'text-[#B45309]',
  },
  cobalt: {
    outerStart: '#3B82F6',
    outerEnd: '#1D4ED8',
    innerBg: '#EFF6FF',
    ringStroke: '#93C5FD',
    iconColor: '#1D429E',
    labelColor: 'text-[#2554C7]',
  },
  emerald: {
    outerStart: '#10B981',
    outerEnd: '#047857',
    innerBg: '#ECFDF5',
    ringStroke: '#6EE7B7',
    iconColor: '#047857',
    labelColor: 'text-[#15803D]',
  },
  gold: {
    outerStart: '#EAB308',
    outerEnd: '#A16207',
    innerBg: '#FEFCE8',
    ringStroke: '#FDE047',
    iconColor: '#A16207',
    labelColor: 'text-[#A16207]',
  },
  amethyst: {
    outerStart: '#7C3AED',
    outerEnd: '#4338CA',
    innerBg: '#F5F3FF',
    ringStroke: '#C4B5FD',
    iconColor: '#5B21B6',
    labelColor: 'text-[#6D28D9]',
  },
};

function MedalIcon({
  iconKey,
  className,
}: {
  iconKey: AchievementIconKey;
  className?: string;
}) {
  switch (iconKey) {
    case 'icebreaker':
      return <MessageCircle className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'smile':
      return <Smile className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'clapperboard':
      return <Clapperboard className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'dice':
      return <Dices className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'snowflake':
      return <Snowflake className={className} />;
    case 'hexagon':
      return <Hexagon className={className} />;
    case 'repeat':
      return <Repeat className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'eye':
      return <Eye className={className} />;
    case 'footprints':
      return <Footprints className={className} />;
    default:
      return <BookOpen className={className} />;
  }
}

function MedalEmblem({
  id,
  tier,
  iconKey,
  unlocked,
  size = 'md',
}: {
  id: string;
  tier: AchievementTier;
  iconKey: AchievementIconKey;
  unlocked: boolean;
  size?: 'md' | 'lg';
}) {
  const palette = TIER_PALETTE[tier];
  const gradId = `medal-grad-${id}-${size}`;
  const dim = size === 'lg' ? 76 : 64;
  const iconSize = size === 'lg' ? 'w-7 h-7' : 'w-6 h-6';

  return (
    <div
      className="relative flex items-center justify-center shrink-0 select-none"
      style={{ width: dim, height: dim }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 80 80" width={dim} height={dim} className="block">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={unlocked ? palette.outerStart : '#CBD5E1'} />
            <stop offset="100%" stopColor={unlocked ? palette.outerEnd : '#94A3B8'} />
          </linearGradient>
        </defs>

        {/* Bottom Ribbon Tails */}
        <path
          d="M25 56 L19 76 L31 70 L36 77 L39 58 Z"
          fill={unlocked ? palette.outerEnd : '#CBD5E1'}
          opacity={unlocked ? 0.85 : 0.45}
        />
        <path
          d="M55 56 L61 76 L49 70 L44 77 L41 58 Z"
          fill={unlocked ? palette.outerStart : '#CBD5E1'}
          opacity={unlocked ? 0.9 : 0.45}
        />

        {/* Faceted Outer Crest */}
        <polygon
          points="40,4 50,9 61,11 66,21 73,30 71,41 73,52 64,60 58,69 47,69 40,74 33,69 22,69 16,60 7,52 9,41 7,30 14,21 19,11 30,9"
          fill={`url(#${gradId})`}
          opacity={unlocked ? 1 : 0.55}
        />

        {/* Inner Engraved Ring */}
        <circle
          cx="40"
          cy="39"
          r="24"
          fill={unlocked ? palette.innerBg : '#F8FAFC'}
          stroke={unlocked ? palette.ringStroke : '#E2E8F0'}
          strokeWidth="2.2"
        />

        {/* Subtle Inner Hairline */}
        <circle
          cx="40"
          cy="39"
          r="20"
          fill="none"
          stroke={unlocked ? palette.outerStart : '#CBD5E1'}
          strokeWidth="0.9"
          strokeDasharray="2.5 2.5"
          opacity="0.7"
        />
      </svg>

      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{ paddingBottom: size === 'lg' ? 2 : 1 }}
      >
        {unlocked ? (
          <span style={{ color: palette.iconColor }}>
            <MedalIcon iconKey={iconKey} className={iconSize} />
          </span>
        ) : (
          <Lock className="w-5 h-5 text-[#94A3B8]" />
        )}
      </div>
    </div>
  );
}

export function AchievementCenter({
  achievements,
  metrics,
  debriefs,
  dynamicBadges,
  featuredDynamicBadgeId,
  initialView = 'medals',
  equippedTitleId,
  onEquipTitle,
  onSelectFeaturedDynamicBadge,
  onClearMetrics,
  onGoToArena,
}: AchievementCenterProps) {
  const [activeView, setActiveView] = useState<AchievementCenterView>(initialView);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AchievementCategory>('all');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [mobilePeaksOpen, setMobilePeaksOpen] = useState(false);

  useEffect(() => {
    setActiveView(initialView);
  }, [initialView]);

  const effectiveMetrics = useMemo(
    () => getEffectiveMetrics(metrics, debriefs),
    [metrics, debriefs]
  );

  const unlockedList = useMemo(
    () => achievements.filter((a) => a.progress.unlocked),
    [achievements]
  );

  const activeDynamicBadgeDefs = useMemo(() => {
    const now = Date.now();
    return DYNAMIC_BADGE_CATALOG.filter((def) =>
      isDynamicBadgeActive(dynamicBadges[def.id], now)
    );
  }, [dynamicBadges]);

  const activeDynamicHonorBonus = useMemo(
    () => activeDynamicBadgeDefs.reduce((sum, def) => sum + def.honorBonus, 0),
    [activeDynamicBadgeDefs]
  );

  const activeFeaturedDynamicDef = useMemo(() => {
    const now = Date.now();
    if (featuredDynamicBadgeId && isDynamicBadgeActive(dynamicBadges[featuredDynamicBadgeId], now)) {
      return getDynamicBadgeDefinition(featuredDynamicBadgeId) ?? null;
    }
    return activeDynamicBadgeDefs[0] ?? null;
  }, [featuredDynamicBadgeId, dynamicBadges, activeDynamicBadgeDefs]);

  const boostBonusPoints = effectiveMetrics.difficultyBoostBonusPoints ?? 0;
  const challengeBonusPoints = effectiveMetrics.challengeBonusPoints ?? 0;

  const earnedPoints = useMemo(
    () =>
      unlockedList.reduce((sum, a) => sum + a.points, 0) +
      activeDynamicHonorBonus +
      boostBonusPoints +
      challengeBonusPoints,
    [unlockedList, activeDynamicHonorBonus, boostBonusPoints, challengeBonusPoints]
  );

  const totalPossiblePoints = useMemo(
    () => achievements.reduce((sum, a) => sum + a.points, 0),
    [achievements]
  );

  const honorRank = useMemo(() => getHonorRank(earnedPoints), [earnedPoints]);

  const equippedAchievement = useMemo(() => {
    if (equippedTitleId) {
      const explicit = unlockedList.find((a) => a.id === equippedTitleId);
      if (explicit) return explicit;
    }
    return unlockedList[unlockedList.length - 1] ?? null;
  }, [equippedTitleId, unlockedList]);

  const filteredAchievements = useMemo(() => {
    return achievements.filter((item) => {
      if (statusFilter === 'unlocked' && !item.progress.unlocked) return false;
      if (statusFilter === 'locked' && item.progress.unlocked) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [achievements, statusFilter, categoryFilter]);

  const completionPct =
    achievements.length > 0
      ? Math.round((unlockedList.length / achievements.length) * 100)
      : 0;

  const rankProgressPct = useMemo(() => {
    if (honorRank.nextPoints === null) return 100;
    const span = Math.max(1, honorRank.nextPoints - honorRank.minPoints);
    return Math.min(100, Math.round(((earnedPoints - honorRank.minPoints) / span) * 100));
  }, [honorRank, earnedPoints]);

  const dimensionPeakItems = [
    { label: '幽默感峰值', value: effectiveMetrics.bestDimensionScores.humor, target: 80 },
    { label: '共情力峰值', value: effectiveMetrics.bestDimensionScores.empathy, target: 82 },
    {
      label: '话题延续峰值',
      value: effectiveMetrics.bestDimensionScores.topicContinuity,
      target: 80,
    },
    { label: '吸引力峰值', value: effectiveMetrics.bestDimensionScores.attraction, target: 85 },
    { label: '诚恳度峰值', value: effectiveMetrics.bestDimensionScores.sincerity, target: 85 },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-6">
      {/* Top Showcase Hero Band */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
        <div className="flex items-center gap-3.5 sm:gap-5 min-w-0">
          <div className="shrink-0 scale-90 sm:scale-100 origin-left">
            {activeFeaturedDynamicDef ? (
              <DynamicBadgeEmblem
                theme={activeFeaturedDynamicDef.theme}
                state="active"
                size="lg"
                interactiveTilt
              />
            ) : (
              <MedalEmblem
                id={equippedAchievement ? `hero-${equippedAchievement.id}` : 'hero-default'}
                tier={equippedAchievement ? equippedAchievement.tier : 'cobalt'}
                iconKey={equippedAchievement ? equippedAchievement.iconKey : 'award'}
                unlocked={Boolean(equippedAchievement)}
                size="lg"
              />
            )}
          </div>

          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-medium text-[#2554C7] font-mono-num">
              Lv.{honorRank.level} {honorRank.title} · 荣誉 {earnedPoints}/{totalPossiblePoints}
              {activeDynamicBadgeDefs.length > 0 && (
                <span className="text-[#15803D]">
                  {' '}
                  · 限时 {activeDynamicBadgeDefs.length} 枚 (+{activeDynamicHonorBonus})
                </span>
              )}
              {boostBonusPoints > 0 && (
                <span className="text-[#C2410C]">
                  {' '}
                  · 难度增强 (+{boostBonusPoints})
                </span>
              )}
              {challengeBonusPoints > 0 && (
                <span className="text-[#7C3AED]">
                  {' '}
                  · 挑战任务 (+{challengeBonusPoints})
                </span>
              )}
            </p>
            <h1 className="mt-0.5 sm:mt-1 text-xl sm:text-3xl font-semibold tracking-tight text-[#111827] truncate">
              {equippedAchievement
                ? equippedAchievement.title
                : activeFeaturedDynamicDef
                ? activeFeaturedDynamicDef.title
                : '见习演练生'}
            </h1>
            <p className="mt-1 sm:mt-1.5 text-xs sm:text-sm text-[#526071] leading-relaxed max-w-2xl line-clamp-2 sm:line-clamp-none">
              {activeFeaturedDynamicDef
                ? `限时动态主徽章「${activeFeaturedDynamicDef.title}」生效中 · ${activeFeaturedDynamicDef.subtitle}`
                : equippedAchievement
                ? `${equippedAchievement.subtitle}（属性：${equippedAchievement.attributeTag} · ${equippedAchievement.traitPerk}）`
                : '每次在模拟演练场完成对话、达成高分阈值或连续收获积极互惠，都会点亮对应勋章与限时流光徽章。'}
            </p>
          </div>
        </div>

        <div className="lg:w-80 shrink-0 space-y-2.5 sm:space-y-3 border-t lg:border-t-0 lg:border-l border-[#F1F5F9] pt-3.5 lg:pt-0 lg:pl-6">
          <div className="flex items-baseline justify-between text-xs font-mono-num">
            <span className="text-[#526071]">勋章收集进度</span>
            <span className="font-semibold text-[#111827]">
              {unlockedList.length} / {achievements.length} · {completionPct}%
            </span>
          </div>
          <div className="h-2 bg-[#E4E7EC] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#2554C7] rounded-full transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>

          <div className="flex items-baseline justify-between text-[11px] font-mono-num text-[#64748B]">
            <span className="truncate pr-2">
              {honorRank.nextTitle
                ? `距「${honorRank.nextTitle}」还差 ${Math.max(
                    0,
                    (honorRank.nextPoints ?? earnedPoints) - earnedPoints
                  )} 荣誉值`
                : '已达成最高荣誉段位「传奇恋爱军师」'}
            </span>
            <span className="shrink-0">{rankProgressPct}%</span>
          </div>

          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={onGoToArena}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              前往模拟演练场
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearOpen((v) => !v)}
              disabled={
                effectiveMetrics.totalTurns === 0 &&
                unlockedList.length === 0 &&
                Object.keys(dynamicBadges).length === 0
              }
              className="inline-flex items-center justify-center gap-1 px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-[#526071] bg-white border border-[#D0D5DD] hover:border-[#DC2626] hover:text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="清空本地成就统计与解锁记录"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="sm:hidden">清空</span>
              <span className="hidden sm:inline">清空统计</span>
            </button>
          </div>

          {confirmClearOpen && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] space-y-2 text-xs">
              <p className="text-[#991B1B] leading-relaxed">
                确定重置本地对话行为统计与成就解锁进度？（若需彻底归零，请同时清空历史复盘）
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(false)}
                  className="px-3 py-1.5 sm:py-1 text-xs font-medium text-[#475569] bg-white border border-[#D0D5DD] rounded cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearMetrics();
                    setConfirmClearOpen(false);
                  }}
                  className="px-3 py-1.5 sm:py-1 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded cursor-pointer"
                >
                  确认清空
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Center View Switcher: Full-width 3-col on mobile, inline on desktop */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div
          className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-lg w-full sm:w-auto"
          role="tablist"
          aria-label="成就中心视图切换"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'medals'}
            onClick={() => setActiveView('medals')}
            className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-4 py-2 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeView === 'medals'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#526071] hover:text-[#111827]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#2554C7] shrink-0" />
            <span className="sm:hidden">勋章墙</span>
            <span className="hidden sm:inline">勋章与称号墙</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'dynamic'}
            onClick={() => setActiveView('dynamic')}
            className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-4 py-2 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeView === 'dynamic'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#526071] hover:text-[#111827]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#2554C7] shrink-0" />
            <span className="sm:hidden">限时徽章</span>
            <span className="hidden sm:inline">动态限时徽章</span>
            <span className="hidden sm:inline font-mono-num text-[11px] text-[#64748B]">
              ({activeDynamicBadgeDefs.length}/{DYNAMIC_BADGE_CATALOG.length})
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'evolution'}
            onClick={() => setActiveView('evolution')}
            className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-4 py-2 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeView === 'evolution'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#526071] hover:text-[#111827]'
            }`}
          >
            <Activity className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#2554C7] shrink-0" />
            <span className="sm:hidden">进化图谱</span>
            <span className="hidden sm:inline">沟通进化图谱</span>
            <span className="hidden sm:inline font-mono-num text-[11px] text-[#64748B]">
              ({Math.min(10, debriefs.length)}/10)
            </span>
          </button>
        </div>

        <p className="hidden sm:block text-xs text-[#64748B]">
          {activeView === 'evolution'
            ? '基于过去 10 次演练复盘绘制情感波动与五维能力进化轨迹'
            : activeView === 'dynamic'
            ? '单次演练达成极高好感度或连续积极互惠信号即可点亮限时流光动态徽章'
            : '点亮永久沟通勋章，或切换「动态限时徽章」查看单场高光流光勋章'}
        </p>
      </section>

      {activeView === 'evolution' ? (
        <CommunicationEvolutionAtlas
          debriefs={debriefs}
          metrics={effectiveMetrics}
          onGoToArena={onGoToArena}
        />
      ) : activeView === 'dynamic' ? (
        <DynamicBadgeVault
          records={dynamicBadges}
          featuredBadgeId={featuredDynamicBadgeId}
          onSelectFeaturedBadge={onSelectFeaturedDynamicBadge}
          onGoToArena={onGoToArena}
        />
      ) : (
        <>
          {/* Quantitative Training Metrics Strip — compact 3x2 grid on mobile, 6-col on desktop */}
          <section className="grid grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-4">
            <div className="bg-white border border-[#E4E7EC] rounded-xl p-3 sm:p-4">
              <div className="text-[11px] sm:text-xs text-[#526071] truncate">累计演练</div>
              <div className="mt-1 sm:mt-1.5 text-lg sm:text-2xl font-semibold text-[#111827] font-mono-num">
                {effectiveMetrics.totalTurns}
                <span className="ml-0.5 sm:ml-1 text-[11px] sm:text-xs font-normal text-[#64748B]">轮</span>
              </div>
            </div>

            <div className="bg-white border border-[#E4E7EC] rounded-xl p-3 sm:p-4">
              <div className="text-[11px] sm:text-xs text-[#526071] truncate">最高好感</div>
              <div className="mt-1 sm:mt-1.5 text-lg sm:text-2xl font-semibold text-[#111827] font-mono-num">
                {effectiveMetrics.maxAffinity}
                <span className="ml-0.5 sm:ml-1 text-[11px] sm:text-xs font-normal text-[#64748B]">/100</span>
              </div>
            </div>

            <div className="bg-white border border-[#E4E7EC] rounded-xl p-3 sm:p-4">
              <div className="text-[11px] sm:text-xs text-[#526071] truncate">互惠连击</div>
              <div className="mt-1 sm:mt-1.5 text-lg sm:text-2xl font-semibold text-[#111827] font-mono-num">
                {effectiveMetrics.maxPositiveStreak}
                <span className="ml-0.5 sm:ml-1 text-[11px] sm:text-xs font-normal text-[#64748B]">连</span>
              </div>
            </div>

            <div className="bg-white border border-[#E4E7EC] rounded-xl p-3 sm:p-4">
              <div className="text-[11px] sm:text-xs text-[#526071] truncate">突发考验</div>
              <div className="mt-1 sm:mt-1.5 text-lg sm:text-2xl font-semibold text-[#111827] font-mono-num">
                {effectiveMetrics.twistsHandled}
                <span className="ml-0.5 sm:ml-1 text-[11px] sm:text-xs font-normal text-[#64748B]">次</span>
              </div>
            </div>

            <div className="bg-white border border-[#E4E7EC] rounded-xl p-3 sm:p-4">
              <div className="text-[11px] sm:text-xs text-[#526071] truncate">演练对象</div>
              <div className="mt-1 sm:mt-1.5 text-lg sm:text-2xl font-semibold text-[#111827] font-mono-num">
                {effectiveMetrics.personasPracticed.length}
                <span className="ml-0.5 sm:ml-1 text-[11px] sm:text-xs font-normal text-[#64748B]">位</span>
              </div>
            </div>

            <div className="bg-white border border-[#E4E7EC] rounded-xl p-3 sm:p-4">
              <div className="text-[11px] sm:text-xs text-[#526071] truncate">训练阶段</div>
              <div className="mt-1 sm:mt-1.5 text-lg sm:text-2xl font-semibold text-[#111827] font-mono-num">
                {effectiveMetrics.stagesPracticed.length}
                <span className="ml-0.5 sm:ml-1 text-[11px] sm:text-xs font-normal text-[#64748B]">/6</span>
              </div>
            </div>
          </section>

          {/* Compact Stage 00 Stranger Approach & Refusal Mastery Strip */}
          <section className="bg-white border border-[#E4E7EC] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs">
            <div className="flex items-center gap-2 text-[#111827] font-semibold">
              <Footprints className="w-3.5 h-3.5 text-[#2554C7] shrink-0" />
              <span>00 陌生搭讪与抗挫战绩</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[#526071] font-mono-num">
              <span>
                搭讪对话 <strong className="text-[#111827]">{effectiveMetrics.approachTurns || 0}</strong> 轮
              </span>
              <span>
                最高舒适度 <strong className="text-[#111827]">{effectiveMetrics.approachMaxComfort || 0}%</strong>
              </span>
              <span>
                环境洞察 <strong className="text-[#111827]">{effectiveMetrics.approachEnvObservedCount || 0}</strong> 次
              </span>
              <span>
                拒绝场景 <strong className="text-[#111827]">{(effectiveMetrics.refusalScenariosHandled ?? []).length}/6</strong> 种
              </span>
              <span>
                高压稳态通关 <strong className="text-[#111827]">{effectiveMetrics.intenseRefusalCleared || 0}</strong> 次
              </span>
              <span>
                挑战任务通关 <strong className="text-[#111827]">{effectiveMetrics.challengesCompletedCount || 0}</strong> 次
              </span>
            </div>
          </section>

          {/* 5-Dimension Attribute Peak Breakdown — collapsible on mobile so users reach medals immediately */}
          <section className="bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-5">
            <button
              type="button"
              onClick={() => setMobilePeaksOpen((v) => !v)}
              className="w-full sm:cursor-default text-left flex items-center justify-between gap-2 sm:pb-3.5 sm:border-b border-[#F1F5F9]"
            >
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#111827]">五维沟通属性历史峰值</h2>
                <p className="hidden sm:block text-xs text-[#64748B] mt-0.5">
                  单轮各维度达到对应门槛即可点亮核心能力勋章，五维同轮均 ≥ 78 分解锁传奇「五边形沟通王」
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-mono-num text-[#526071]">
                  <span className="hidden sm:inline">单轮全维均衡最高下限：</span>
                  {effectiveMetrics.bestBalancedMinScore}/78
                </span>
                <span className="sm:hidden text-[#64748B]">
                  {mobilePeaksOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </span>
              </div>
            </button>

            <div
              className={`mt-3.5 sm:mt-4 grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 ${
                mobilePeaksOpen ? 'grid pt-3 border-t border-[#F1F5F9] sm:pt-0 sm:border-t-0' : 'hidden sm:grid'
              }`}
            >
              {dimensionPeakItems.map((dim) => {
                const pct = Math.min(100, Math.round((dim.value / 100) * 100));
                const reached = dim.value >= dim.target;
                return (
                  <div key={dim.label} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-[#344054] font-medium truncate pr-1">{dim.label}</span>
                      <span
                        className={`font-mono-num font-semibold shrink-0 ${
                          reached ? 'text-[#15803D]' : 'text-[#111827]'
                        }`}
                      >
                        {dim.value}
                        <span className="text-[11px] font-normal text-[#64748B]">
                          /{dim.target}
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#E4E7EC] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          reached ? 'bg-[#15803D]' : 'bg-[#2554C7]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Filter Bar */}
          <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/60 rounded-lg overflow-x-auto no-scrollbar">
              {CATEGORY_TABS.map((cat) => {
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
                    {cat === 'all' ? '全部分类' : cat}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 sm:flex items-center gap-1 p-1 bg-[#E2E8F0]/60 rounded-lg w-full sm:w-auto shrink-0">
              {(
                [
                  { id: 'all', label: `全部 (${achievements.length})` },
                  { id: 'unlocked', label: `已解锁 (${unlockedList.length})` },
                  { id: 'locked', label: `待解锁 (${achievements.length - unlockedList.length})` },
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

          {/* Medal Grid */}
          {filteredAchievements.length === 0 ? (
            <div className="bg-white border border-[#E4E7EC] rounded-xl py-12 px-6 text-center">
              <p className="text-sm font-medium text-[#111827]">当前筛选条件下暂无勋章</p>
              <p className="mt-1.5 text-xs text-[#526071]">
                切换筛选条件或回到模拟演练场完成对话即可逐步点亮全部荣誉称号。
              </p>
            </div>
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-5">
              {filteredAchievements.map((item) => {
                const { unlocked, current, target, unit } = item.progress;
                const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
                const isEquipped = unlocked && equippedAchievement?.id === item.id;
                const tierMeta = TIER_PALETTE[item.tier];

                return (
                  <article
                    key={item.id}
                    className={`bg-white rounded-xl border p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4 transition-colors ${
                      isEquipped
                        ? 'border-[#2554C7] bg-[#FBFDFF]'
                        : unlocked
                        ? 'border-[#E4E7EC]'
                        : 'border-[#E4E7EC] bg-[#FAFBFD]'
                    }`}
                  >
                    <div className="flex items-start gap-3.5 sm:gap-4">
                      <MedalEmblem
                        id={item.id}
                        tier={item.tier}
                        iconKey={item.iconKey}
                        unlocked={unlocked}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h2
                            className={`text-sm sm:text-base font-semibold truncate ${
                              unlocked ? 'text-[#111827]' : 'text-[#475569]'
                            }`}
                          >
                            {item.title}
                          </h2>
                          <span
                            className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                              unlocked ? tierMeta.labelColor : 'text-[#94A3B8]'
                            }`}
                          >
                            {unlocked ? '已解锁' : '未解锁'}
                          </span>
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#64748B] font-mono-num">
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.tierLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className={unlocked ? tierMeta.labelColor : 'text-[#64748B]'}>
                            +{item.points} 荣誉值
                          </span>
                        </div>

                        <p className="mt-1.5 sm:mt-2 text-xs text-[#475569] leading-relaxed">
                          {item.description}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#526071]">
                          <span>
                            属性：<strong className="font-medium text-[#111827]">{item.attributeTag}</strong>
                          </span>
                          <span aria-hidden="true" className="text-[#CBD5E1]">
                            |
                          </span>
                          <span className="truncate" title={item.traitPerk}>
                            印记：{item.traitPerk}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Unlock Condition & Progress Bar */}
                    <div className="pt-3 border-t border-[#F1F5F9] space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#526071] truncate" title={item.requirementText}>
                          条件：{item.requirementText}
                        </span>
                        <span className="font-mono-num font-medium text-[#111827] shrink-0">
                          {current}/{target} {unit}
                        </span>
                      </div>

                      <div className="h-1.5 bg-[#E4E7EC] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            unlocked ? 'bg-[#15803D]' : 'bg-[#2554C7]'
                          }`}
                          style={{ width: `${unlocked ? 100 : pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
                        <span className="text-[#64748B] font-mono-num truncate">
                          {unlocked
                            ? item.unlockedAt
                              ? `解锁于 ${new Date(item.unlockedAt).toLocaleDateString('zh-CN')}`
                              : '已达成解锁条件'
                            : `距离解锁还差 ${Math.max(0, target - current)} ${unit}`}
                        </span>

                        {unlocked ? (
                          <button
                            type="button"
                            onClick={() => onEquipTitle(isEquipped ? null : item.id)}
                            className={`inline-flex items-center gap-1 px-3 py-2 sm:px-2.5 sm:py-1 min-h-[38px] sm:min-h-0 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isEquipped
                                ? 'bg-[#EEF3FC] text-[#1D429E]'
                                : 'text-[#2554C7] hover:bg-[#EEF3FC]'
                            }`}
                          >
                            {isEquipped && <Check className="w-3.5 h-3.5" />}
                            {isEquipped ? '当前佩戴中' : '佩戴称号'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={onGoToArena}
                            className="inline-flex items-center px-2 py-2 sm:p-0 min-h-[38px] sm:min-h-0 text-xs font-medium text-[#526071] hover:text-[#2554C7] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            去演练 →
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </>
      )}
    </div>
  );
}
