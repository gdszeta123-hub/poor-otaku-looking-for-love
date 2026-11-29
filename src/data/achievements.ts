import { TRAINING_STAGES } from './presets';
import type {
  AchievementDefinition,
  EvaluatedAchievement,
  SessionDebrief,
  TrainingMetrics,
  TrainingStageId,
  UserGender,
} from '../types/training';

export const DEFAULT_TRAINING_METRICS: TrainingMetrics = {
  totalTurns: 0,
  maxAffinity: 0,
  maxSingleTurnDelta: 0,
  positiveReciprocityTurns: 0,
  currentPositiveStreak: 0,
  maxPositiveStreak: 0,
  bestDimensionScores: {
    humor: 0,
    empathy: 0,
    topicContinuity: 0,
    attraction: 0,
    sincerity: 0,
  },
  bestBalancedMinScore: 0,
  stagesPracticed: [],
  scriptsPlayed: [],
  personasPracticed: [],
  hardModeMaxAffinity: 0,
  gendersPracticed: [],
  twistsHandled: 0,
  blindboxPlayed: 0,
  difficultyBoostClears: 0,
  difficultyBoostBonusPoints: 0,
  unlockedAt: {},
  equippedTitleId: null,
};

export interface HonorRankInfo {
  level: number;
  title: string;
  minPoints: number;
  nextPoints: number | null;
  nextTitle: string | null;
}

const HONOR_RANK_LADDER: { level: number; title: string; minPoints: number }[] = [
  { level: 1, title: '初探同频', minPoints: 0 },
  { level: 2, title: '松弛破冰者', minPoints: 80 },
  { level: 3, title: '情绪共鸣师', minPoints: 220 },
  { level: 4, title: '节奏掌控者', minPoints: 450 },
  { level: 5, title: '高阶同频大师', minPoints: 780 },
  { level: 6, title: '传奇恋爱军师', minPoints: 1150 },
];

export function getHonorRank(totalPoints: number): HonorRankInfo {
  let currentIdx = 0;
  for (let i = 0; i < HONOR_RANK_LADDER.length; i += 1) {
    if (totalPoints >= HONOR_RANK_LADDER[i].minPoints) {
      currentIdx = i;
    }
  }
  const current = HONOR_RANK_LADDER[currentIdx];
  const next = HONOR_RANK_LADDER[currentIdx + 1] ?? null;
  return {
    level: current.level,
    title: current.title,
    minPoints: current.minPoints,
    nextPoints: next ? next.minPoints : null,
    nextTitle: next ? next.title : null,
  };
}

function resolveStageIdFromName(stageName: string): TrainingStageId | null {
  const normalized = (stageName || '').trim();
  const matched = TRAINING_STAGES.find(
    (s) => s.name === normalized || s.shortName === normalized || normalized.includes(s.shortName)
  );
  if (matched) return matched.id;
  if (/搭讪|陌生|漫展|零号|00/.test(normalized)) return 'stranger_approach';
  if (/破冰/.test(normalized)) return 'icebreaker';
  if (/共鸣|深入/.test(normalized)) return 'shared_interest';
  if (/暧昧|推拉/.test(normalized)) return 'playful_spark';
  if (/约见|约会/.test(normalized)) return 'offline_date';
  if (/长期|婚姻|维护/.test(normalized)) return 'long_term_commitment';
  return null;
}

export function getEffectiveMetrics(
  metrics: TrainingMetrics,
  debriefs: SessionDebrief[]
): TrainingMetrics {
  const debriefTurns = debriefs.reduce((sum, d) => sum + (d.turnsCount || 0), 0);
  const debriefMaxAffinity = debriefs.reduce(
    (max, d) => Math.max(max, d.finalAffinity || 0),
    0
  );
  const stageSet = new Set<TrainingStageId>(metrics.stagesPracticed ?? []);
  const personaSet = new Set<string>(metrics.personasPracticed ?? []);
  debriefs.forEach((d) => {
    const sid = resolveStageIdFromName(d.stageName);
    if (sid) stageSet.add(sid);
    if (d.personaName) personaSet.add(`name:${d.personaName}`);
  });

  const bestDims = {
    ...DEFAULT_TRAINING_METRICS.bestDimensionScores,
    ...(metrics.bestDimensionScores ?? {}),
  };

  const debriefBoostClears = debriefs.filter(
    (d) => d.difficultyBoost && d.difficultyCleared
  ).length;
  const debriefBoostBonus = debriefs.reduce(
    (sum, d) => sum + (d.difficultyBoost && d.achievementBonusPoints ? d.achievementBonusPoints : 0),
    0
  );

  return {
    ...DEFAULT_TRAINING_METRICS,
    ...metrics,
    bestDimensionScores: bestDims,
    bestBalancedMinScore: metrics.bestBalancedMinScore || 0,
    totalTurns: Math.max(metrics.totalTurns || 0, debriefTurns),
    maxAffinity: Math.max(metrics.maxAffinity || 0, debriefMaxAffinity),
    currentPositiveStreak: metrics.currentPositiveStreak || 0,
    maxPositiveStreak: metrics.maxPositiveStreak || 0,
    stagesPracticed: Array.from(stageSet),
    scriptsPlayed: metrics.scriptsPlayed ?? [],
    personasPracticed:
      (metrics.personasPracticed ?? []).length > 0
        ? metrics.personasPracticed
        : Array.from(personaSet),
    hardModeMaxAffinity: metrics.hardModeMaxAffinity || 0,
    gendersPracticed: Array.isArray(metrics.gendersPracticed)
      ? (metrics.gendersPracticed as UserGender[])
      : [],
    difficultyBoostClears: Math.max(metrics.difficultyBoostClears || 0, debriefBoostClears),
    difficultyBoostBonusPoints: Math.max(
      metrics.difficultyBoostBonusPoints || 0,
      debriefBoostBonus
    ),
    unlockedAt: metrics.unlockedAt ?? {},
  };
}

export const ACHIEVEMENT_CATALOG: AchievementDefinition[] = [
  {
    id: 'first_spark',
    title: '初次同频',
    subtitle: '勇敢发出第一句自然对话',
    description: '走出观望与内耗，在模拟训练场完成首次真实互动，迈出建立同频连接的第一步。',
    requirementText: '累计完成 1 轮有效模拟对话',
    category: '起步破冰',
    tier: 'bronze',
    tierLabel: '入门勋章',
    points: 20,
    attributeTag: '行动力',
    traitPerk: '破冰起步 · 告别沉默观望',
    iconKey: 'sparkles',
    evaluate: (metrics, debriefs) => {
      const eff = getEffectiveMetrics(metrics, debriefs);
      const target = 1;
      return {
        current: Math.min(target, eff.totalTurns),
        target,
        unit: '轮',
        unlocked: eff.totalTurns >= target,
      };
    },
  },
  {
    id: 'icebreaker_master',
    title: '破冰达人',
    subtitle: '轻松迈出自然开口的第一步',
    description: '告别紧张与查户口，能够用自然松弛的方式与同好开启有来有回的对话。',
    requirementText: '累计完成 3 轮有效模拟对话',
    category: '起步破冰',
    tier: 'bronze',
    tierLabel: '入门勋章',
    points: 30,
    attributeTag: '破冰力',
    traitPerk: '自然开场 · 降低初见防御',
    iconKey: 'icebreaker',
    evaluate: (metrics, debriefs) => {
      const eff = getEffectiveMetrics(metrics, debriefs);
      const target = 3;
      const current = Math.min(target, eff.totalTurns);
      return {
        current,
        target,
        unit: '轮',
        unlocked: eff.totalTurns >= target,
      };
    },
  },
  {
    id: 'topic_controller',
    title: '话题掌控者',
    subtitle: '接得住球，也抛得出自然钩子',
    description: '懂得顺着情绪与细节延续话题，不把天聊死，也不让对方感到盘问压力。',
    requirementText: '单轮「话题延续度」达到 80 分，或累计完成 12 轮对话',
    category: '核心能力',
    tier: 'emerald',
    tierLabel: '进阶勋章',
    points: 60,
    attributeTag: '话题延续',
    traitPerk: '顺势延展 · 杜绝查户口冷场',
    iconKey: 'compass',
    evaluate: (metrics, debriefs) => {
      const eff = getEffectiveMetrics(metrics, debriefs);
      const dimVal = eff.bestDimensionScores.topicContinuity || 0;
      const byTurns = eff.totalTurns >= 12;
      const byScore = dimVal >= 80;
      if (byScore || dimVal > 0) {
        return {
          current: Math.min(80, dimVal),
          target: 80,
          unit: '分',
          unlocked: byScore || byTurns,
        };
      }
      return {
        current: Math.min(12, eff.totalTurns),
        target: 12,
        unit: '轮',
        unlocked: byTurns,
      };
    },
  },
  {
    id: 'empathy_healer',
    title: '情绪暖流捕手',
    subtitle: '先接住感受，再谈问题与游戏',
    description: '敏锐察觉对方的疲惫、开心与小委屈，用温暖共情赢得双向互惠信任。',
    requirementText: '单轮「共情力」达到 82 分，或累计收获 5 次积极互惠',
    category: '核心能力',
    tier: 'cobalt',
    tierLabel: '进阶勋章',
    points: 60,
    attributeTag: '共情力',
    traitPerk: '情绪托底 · 快速建立安全感',
    iconKey: 'heart',
    evaluate: (metrics, debriefs) => {
      const eff = getEffectiveMetrics(metrics, debriefs);
      const empVal = eff.bestDimensionScores.empathy || 0;
      const unlocked = empVal >= 82 || eff.positiveReciprocityTurns >= 5;
      return {
        current: Math.min(82, empVal),
        target: 82,
        unit: '分',
        unlocked,
      };
    },
  },
  {
    id: 'humor_spark',
    title: '松弛感幽默师',
    subtitle: '不油腻、不尬聊，自带愉悦氛围',
    description: '能用轻快自嘲与巧妙调侃化解冷场，让对方觉得和你聊天特别放松有趣。',
    requirementText: '单轮「幽默感」评估达到 80 分',
    category: '核心能力',
    tier: 'cobalt',
    tierLabel: '进阶勋章',
    points: 60,
    attributeTag: '幽默感',
    traitPerk: '轻松调侃 · 化解尴尬气氛',
    iconKey: 'smile',
    evaluate: (metrics, debriefs) => {
      const eff = getEffectiveMetrics(metrics, debriefs);
      const humorVal = eff.bestDimensionScores.humor || 0;
      return {
        current: Math.min(80, humorVal),
        target: 80,
        unit: '分',
        unlocked: humorVal >= 80,
      };
    },
  },
  {
    id: 'sincere_gentleman',
    title: '真诚同频派',
    subtitle: '拒绝套路操控，靠真心赢得好感',
    description: '恪守平等、尊重与可退出原则，把游戏爱好者的踏实真诚转化为独特魅力。',
    requirementText: '单轮「诚恳度」评估达到 85 分',
    category: '核心能力',
    tier: 'emerald',
    tierLabel: '进阶勋章',
    points: 65,
    attributeTag: '诚恳度',
    traitPerk: '去套路感 · 赢得长期信赖',
    iconKey: 'shield',
    evaluate: (metrics, debriefs) => {
      const eff = getEffectiveMetrics(metrics, debriefs);
      const sincerityVal = eff.bestDimensionScores.sincerity || 0;
      return {
        current: Math.min(85, sincerityVal),
        target: 85,
        unit: '分',
        unlocked: sincerityVal >= 85,
      };
    },
  },
  {
    id: 'hot_streak_master',
    title: '心动连击王',
    subtitle: '连续多轮打出高质量正向回应',
    description: '稳定把握对话节奏与情绪张力，连续三轮以上收获对方主动抛球与积极互惠。',
    requirementText: '单场对话中连续 3 轮触发「积极互惠」信号',
    category: '核心能力',
    tier: 'gold',
    tierLabel: '大师勋章',
    points: 100,
    attributeTag: '节奏连击',
    traitPerk: '高频正向 · 持续拉升默契',
    iconKey: 'flame',
    evaluate: (metrics) => {
      const streak = metrics.maxPositiveStreak || 0;
      return {
        current: Math.min(3, streak),
        target: 3,
        unit: '连击',
        unlocked: streak >= 3,
      };
    },
  },
  {
    id: 'pentagon_ace',
    title: '五边形沟通王',
    subtitle: '幽默、共情、延续、吸引、诚恳全无短板',
    description: '在单轮回复中实现五维沟通雷达全面高分，做到有梗、有温度、有钩子且边界清晰。',
    requirementText: '单轮五维评估全部达到 78 分及以上',
    category: '核心能力',
    tier: 'amethyst',
    tierLabel: '传奇勋章',
    points: 180,
    attributeTag: '全维均衡',
    traitPerk: '五维全能 · 教科书级高情商回复',
    iconKey: 'hexagon',
    evaluate: (metrics) => {
      const bestMin = metrics.bestBalancedMinScore || 0;
      return {
        current: Math.min(78, bestMin),
        target: 78,
        unit: '分',
        unlocked: bestMin >= 78,
      };
    },
  },
  {
    id: 'single_turn_burst',
    title: '高光破局手',
    subtitle: '一句话精准戳中心巴，瞬间升温',
    description: '捕捉到关键情绪窗口并给出恰如其分的回击或暖心表达，单轮实现好感大幅跃升。',
    requirementText: '单轮对话实现好感度净增 ≥ +8 分',
    category: '临场博弈',
    tier: 'cobalt',
    tierLabel: '进阶勋章',
    points: 55,
    attributeTag: '爆发魅力',
    traitPerk: '精准破局 · 抓住升温窗口',
    iconKey: 'star',
    evaluate: (metrics) => {
      const delta = metrics.maxSingleTurnDelta || 0;
      return {
        current: Math.min(8, Math.max(0, delta)),
        target: 8,
        unit: '分',
        unlocked: delta >= 8,
      };
    },
  },
  {
    id: 'twist_survivor',
    title: '临场救场王',
    subtitle: '面对冷场、改期与试探稳如泰山',
    description: '在突发状况下保持情绪稳定，不自乱阵脚、不施压纠缠，体面化解考验。',
    requirementText: '成功应对 2 次随机突发事件卡考验',
    category: '临场博弈',
    tier: 'cobalt',
    tierLabel: '进阶勋章',
    points: 65,
    attributeTag: '抗压稳态',
    traitPerk: '情绪稳定 · 从容接住意外变化',
    iconKey: 'zap',
    evaluate: (metrics) => {
      const count = metrics.twistsHandled || 0;
      return {
        current: Math.min(2, count),
        target: 2,
        unit: '次',
        unlocked: count >= 2,
      };
    },
  },
  {
    id: 'deep_strategist',
    title: '深情博弈家',
    subtitle: '张弛有度，既有边界又有温度',
    description: '能在暧昧升温与关系推进中把握分寸，兼顾真诚表达与恰到好处的吸引力。',
    requirementText: '演练好感度达到 82 分，或单轮「吸引力」达到 85 分',
    category: '临场博弈',
    tier: 'gold',
    tierLabel: '大师勋章',
    points: 110,
    attributeTag: '吸引力',
    traitPerk: '进退自如 · 拿捏暧昧分寸感',
    iconKey: 'crown',
    evaluate: (metrics, debriefs) => {
      const eff = getEffectiveMetrics(metrics, debriefs);
      const affinityVal = eff.maxAffinity || 0;
      const attrVal = eff.bestDimensionScores.attraction || 0;
      const unlocked = affinityVal >= 82 || attrVal >= 85;
      return {
        current: Math.min(82, Math.max(affinityVal, Math.round((attrVal / 85) * 82))),
        target: 82,
        unit: '分',
        unlocked,
      };
    },
  },
  {
    id: 'ice_melter',
    title: '慢热融冰者',
    subtitle: '用耐心与分寸融化高门槛防备心',
    description: '面对「高门槛慢热」难度对象时不急躁、不讨好，凭稳定质感逐步赢得信任与好感。',
    requirementText: '与「高门槛慢热」难度对象将好感度推进至 75 分',
    category: '临场博弈',
    tier: 'gold',
    tierLabel: '大师勋章',
    points: 120,
    attributeTag: '高难攻坚',
    traitPerk: '不卑不亢 · 稳步打动慢热对象',
    iconKey: 'snowflake',
    evaluate: (metrics) => {
      const val = metrics.hardModeMaxAffinity || 0;
      return {
        current: Math.min(75, val),
        target: 75,
        unit: '分',
        unlocked: val >= 75,
      };
    },
  },
  {
    id: 'hardcore_challenger',
    title: '破防攻坚手',
    subtitle: '在高防御挑战下依然稳住气场通关',
    description: '开启演练对象的「难度增强」开关，在对方更具防备与挑剔的对话考验中沉着化解并顺利通关。',
    requirementText: '在「难度增强」模式下完成 1 次通关演练（≥3轮且好感度≥60）',
    category: '临场博弈',
    tier: 'gold',
    tierLabel: '大师勋章',
    points: 90,
    attributeTag: '高难攻坚',
    traitPerk: '破除防御 · 额外荣誉分加成',
    iconKey: 'flame',
    evaluate: (metrics, debriefs) => {
      const eff = getEffectiveMetrics(metrics, debriefs);
      const count = eff.difficultyBoostClears || 0;
      return {
        current: Math.min(1, count),
        target: 1,
        unit: '次',
        unlocked: count >= 1,
      };
    },
  },
  {
    id: 'script_explorer',
    title: '沉浸剧本玩家',
    subtitle: '从线上开黑到线下约见游刃有余',
    description: '在不同恋爱场景剧本中反复实战打磨，积累可迁移到现实的社交直觉。',
    requirementText: '在 3 个不同情景剧本中完成对话演练',
    category: '探索进阶',
    tier: 'bronze',
    tierLabel: '入门勋章',
    points: 40,
    attributeTag: '场景适应',
    traitPerk: '多场景迁移 · 告别单一套路',
    iconKey: 'clapperboard',
    evaluate: (metrics) => {
      const count = (metrics.scriptsPlayed ?? []).length;
      return {
        current: Math.min(3, count),
        target: 3,
        unit: '个',
        unlocked: count >= 3,
      };
    },
  },
  {
    id: 'blindbox_adventurer',
    title: '盲盒奇遇家',
    subtitle: '面对未知性格也能秒速找到共振点',
    description: '敢于跳出舒适区，通过随机盲盒邂逅全新设定的人物并顺畅推进对话。',
    requirementText: '与随机盲盒人物累计完成 3 轮对话',
    category: '探索进阶',
    tier: 'bronze',
    tierLabel: '入门勋章',
    points: 40,
    attributeTag: '盲盒探索',
    traitPerk: '即兴应变 · 快速读懂陌生人设',
    iconKey: 'dice',
    evaluate: (metrics) => {
      const count = metrics.blindboxPlayed || 0;
      return {
        current: Math.min(3, count),
        target: 3,
        unit: '轮',
        unlocked: count >= 3,
      };
    },
  },
  {
    id: 'social_butterfly',
    title: '百变适配官',
    subtitle: '无论直球、慢热还是毒舌都能聊得来',
    description: '与多种截然不同性格与职业背景的对象展开过真实演练，沟通弹性显著增强。',
    requirementText: '与 4 位不同演练对象开展过有效对话',
    category: '探索进阶',
    tier: 'emerald',
    tierLabel: '进阶勋章',
    points: 65,
    attributeTag: '对象适配',
    traitPerk: '因人施策 · 灵活调整表达频段',
    iconKey: 'users',
    evaluate: (metrics, debriefs) => {
      const eff = getEffectiveMetrics(metrics, debriefs);
      const count = eff.personasPracticed.length;
      return {
        current: Math.min(4, count),
        target: 4,
        unit: '位',
        unlocked: count >= 4,
      };
    },
  },
  {
    id: 'dual_perspective',
    title: '换位洞察者',
    subtitle: '体验双版本视角，读懂异性真实心态',
    description: '同时体验过男生版与女生版模拟训练，真正从对方视角理解好感建立与边界心理。',
    requirementText: '分别在男生版与女生版均完成过演练对话',
    category: '探索进阶',
    tier: 'cobalt',
    tierLabel: '进阶勋章',
    points: 70,
    attributeTag: '双视角洞察',
    traitPerk: '换位思考 · 看懂另一半的顾虑',
    iconKey: 'repeat',
    evaluate: (metrics) => {
      const count = (metrics.gendersPracticed ?? []).length;
      return {
        current: Math.min(2, count),
        target: 2,
        unit: '版',
        unlocked: count >= 2,
      };
    },
  },
  {
    id: 'stage_allrounder',
    title: '全阶段通关者',
    subtitle: '打通从同好破冰到长期关系的完整路径',
    description: '完整演练过全部 5 个渐进式关系阶段，具备长线经营亲密关系的全局视野。',
    requirementText: '在全部 5 个训练阶段均完成过演练对话',
    category: '长期修成',
    tier: 'gold',
    tierLabel: '典藏勋章',
    points: 130,
    attributeTag: '全周期掌控',
    traitPerk: '长线视角 · 兼顾破冰与婚恋维护',
    iconKey: 'award',
    evaluate: (metrics, debriefs) => {
      const eff = getEffectiveMetrics(metrics, debriefs);
      const count = eff.stagesPracticed.length;
      return {
        current: Math.min(5, count),
        target: 5,
        unit: '阶',
        unlocked: count >= 5,
      };
    },
  },
  {
    id: 'debrief_scholar',
    title: '复盘精进学者',
    subtitle: '每一次复盘都在加速现实脱单',
    description: '养成总结对话得失与完成现实作业的习惯，让沟通能力持续复利增长。',
    requirementText: '累计生成 3 份演练复盘报告（或单场复盘最终好感度 ≥ 85）',
    category: '长期修成',
    tier: 'gold',
    tierLabel: '典藏勋章',
    points: 120,
    attributeTag: '复盘沉淀',
    traitPerk: '刻意练习 · 把模拟转化为现实行动',
    iconKey: 'book',
    evaluate: (_metrics, debriefs) => {
      const highScoreDebrief = debriefs.some((d) => (d.finalAffinity || 0) >= 85);
      const count = debriefs.length;
      return {
        current: highScoreDebrief ? 3 : Math.min(3, count),
        target: 3,
        unit: '份',
        unlocked: count >= 3 || highScoreDebrief,
      };
    },
  },
  {
    id: 'veteran_conversationalist',
    title: '百炼对话家',
    subtitle: '量变引发质变，松弛感已成为肌肉记忆',
    description: '在持续的刻意练习中打磨出自然稳定的表达节奏，面对真实约会也能游刃有余。',
    requirementText: '累计完成 30 轮有效模拟演练对话',
    category: '长期修成',
    tier: 'gold',
    tierLabel: '典藏勋章',
    points: 140,
    attributeTag: '持久耐力',
    traitPerk: '肌肉记忆 · 表达从容自然',
    iconKey: 'trophy',
    evaluate: (metrics, debriefs) => {
      const eff = getEffectiveMetrics(metrics, debriefs);
      const target = 30;
      return {
        current: Math.min(target, eff.totalTurns),
        target,
        unit: '轮',
        unlocked: eff.totalTurns >= target,
      };
    },
  },
  {
    id: 'soulmate_resonance',
    title: '满频共鸣传奇',
    subtitle: '双向奔赴的顶级同频默契',
    description: '用真诚、幽默与清晰边界彻底打动对方，将一段模拟演练推进至近乎满分的双向奔赴。',
    requirementText: '将任意演练对象的好感度推进至 92 分及以上',
    category: '长期修成',
    tier: 'amethyst',
    tierLabel: '传奇勋章',
    points: 200,
    attributeTag: '终极同频',
    traitPerk: '双向奔赴 · 达成最高亲密共振',
    iconKey: 'crown',
    evaluate: (metrics, debriefs) => {
      const eff = getEffectiveMetrics(metrics, debriefs);
      const target = 92;
      return {
        current: Math.min(target, eff.maxAffinity || 0),
        target,
        unit: '分',
        unlocked: (eff.maxAffinity || 0) >= target,
      };
    },
  },
];

export function evaluateAchievements(
  metrics: TrainingMetrics,
  debriefs: SessionDebrief[]
): EvaluatedAchievement[] {
  return ACHIEVEMENT_CATALOG.map((def) => {
    const progress = def.evaluate(metrics, debriefs);
    const storedUnlock = metrics.unlockedAt?.[def.id] ?? null;
    return {
      ...def,
      progress: {
        ...progress,
        unlocked: progress.unlocked || Boolean(storedUnlock),
      },
      unlockedAt: storedUnlock,
    };
  });
}
