import type {
  ChallengeMissionId,
  ChatMessage,
  DynamicBadgeDefinition,
  DynamicBadgeId,
  DynamicBadgeRecord,
  DynamicBadgeSessionSnapshot,
  OfflineRefusalScenarioId,
  Persona,
  SessionAwardedDynamicBadge,
  TrainingStageId,
} from '../types/training';

export const DYNAMIC_BADGE_CATALOG: DynamicBadgeDefinition[] = [
  {
    id: 'resonance_zenith',
    title: '极光同频·心频沸点',
    englishCode: 'AURORA ZENITH',
    subtitle: '单次演练好感度跃升至高热共鸣区间',
    description:
      '在单场模拟对话中展现出极佳的情绪共振与分寸感，让关系温度迅速攀升并稳定停留在高好感区，点亮 7 天限时极光动态徽章。',
    requirementText: '单次演练好感度达到 ≥ 85 分，或单场净增 ≥ +24 分且最终 ≥ 80 分',
    category: '极高好感',
    theme: 'aurora',
    rarityLabel: '限时稀有',
    durationHours: 24 * 7,
    durationLabel: '7 天有效',
    honorBonus: 120,
    accentLabel: '高热升温',
    evaluateSession: (s) => {
      const peak = Math.max(s.finalAffinity, s.peakAffinity);
      if (peak >= 85) {
        return {
          matched: true,
          proofText: `单场好感度跃升至 ${peak} 分（较开局 ${s.affinityGain >= 0 ? `+${s.affinityGain}` : s.affinityGain} 分）`,
        };
      }
      if (s.affinityGain >= 24 && s.finalAffinity >= 80) {
        return {
          matched: true,
          proofText: `单场净增 +${s.affinityGain} 分并收官 ${s.finalAffinity} 分`,
        };
      }
      return { matched: false, proofText: '' };
    },
  },
  {
    id: 'soul_eclipse',
    title: '曜金满分·双向奔赴',
    englishCode: 'SOLAR ECLIPSE',
    subtitle: '单次演练突破 92 分顶级心动阈值',
    description:
      '在单场演练中达成近乎满格的双向奔赴，对方不仅卸下防备更主动抛出未来邀约信号，点亮 14 天限时曜金典藏动态徽章。',
    requirementText: '单次演练最高/最终好感度达到 ≥ 92 分',
    category: '极高好感',
    theme: 'solar',
    rarityLabel: '限时传说',
    durationHours: 24 * 14,
    durationLabel: '14 天有效',
    honorBonus: 200,
    accentLabel: '顶级心动',
    evaluateSession: (s) => {
      const peak = Math.max(s.finalAffinity, s.peakAffinity);
      if (peak >= 92) {
        return {
          matched: true,
          proofText: `单场达成 ${peak}/100 顶级心动好感度`,
        };
      }
      return { matched: false, proofText: '' };
    },
  },
  {
    id: 'ice_breaker_surge',
    title: '冰棱破晓·高难融冰',
    englishCode: 'GLACIER SURGE',
    subtitle: '慢热高门槛突破或单场大幅破冰逆袭',
    description:
      '面对高门槛慢热对象仍能不卑不亢稳步破冰，或在单场对话中打出跨越式升温曲线，点亮 10 天限时晶棱动态徽章。',
    requirementText: '高门槛慢热对象单场好感度 ≥ 80 分，或任意对象单场净增 ≥ +28 分',
    category: '极高好感',
    theme: 'glacier',
    rarityLabel: '限时史诗',
    durationHours: 24 * 10,
    durationLabel: '10 天有效',
    honorBonus: 160,
    accentLabel: '破冰攻坚',
    evaluateSession: (s) => {
      const peak = Math.max(s.finalAffinity, s.peakAffinity);
      if (s.personaDifficulty === '高门槛慢热' && peak >= 80) {
        return {
          matched: true,
          proofText: `高门槛慢热对象单场推进至 ${peak} 分`,
        };
      }
      if (s.affinityGain >= 28) {
        return {
          matched: true,
          proofText: `单场实现 +${s.affinityGain} 分跨越式升温`,
        };
      }
      return { matched: false, proofText: '' };
    },
  },
  {
    id: 'reciprocity_pulse',
    title: '绯光共振·三连互惠',
    englishCode: 'CRIMSON PULSE',
    subtitle: '单次演练连续 3 轮收获积极互惠信号',
    description:
      '连续三轮以上接住情绪、精准抛球并获得对方主动回馈，形成稳定愉悦的双向交流节奏，点亮 5 天限时绯光动态徽章。',
    requirementText: '单次演练中连续 ≥ 3 轮触发「积极互惠」信号',
    category: '连续互惠',
    theme: 'crimson',
    rarityLabel: '限时稀有',
    durationHours: 24 * 5,
    durationLabel: '5 天有效',
    honorBonus: 110,
    accentLabel: '三连互惠',
    evaluateSession: (s) => {
      if (s.maxPositiveStreak >= 3) {
        return {
          matched: true,
          proofText: `单场达成连续 ${s.maxPositiveStreak} 轮「积极互惠」信号`,
        };
      }
      return { matched: false, proofText: '' };
    },
  },
  {
    id: 'harmonic_chain',
    title: '星环永动·五连同频',
    englishCode: 'ASTRAL CHAIN',
    subtitle: '单次演练连续 5 轮以上全程高能互惠',
    description:
      '整场对话毫无冷场与敷衍，连续五轮以上持续触发对方高投入主动回应，堪称教科书级的同频连击，点亮 10 天限时星环动态徽章。',
    requirementText: '单次演练中连续 ≥ 5 轮触发「积极互惠」信号',
    category: '连续互惠',
    theme: 'astral',
    rarityLabel: '限时史诗',
    durationHours: 24 * 10,
    durationLabel: '10 天有效',
    honorBonus: 180,
    accentLabel: '五连永动',
    evaluateSession: (s) => {
      if (s.maxPositiveStreak >= 5) {
        return {
          matched: true,
          proofText: `单场打出连续 ${s.maxPositiveStreak} 轮无间断积极互惠`,
        };
      }
      return { matched: false, proofText: '' };
    },
  },
  {
    id: 'perfect_cadence',
    title: '翡翠流光·双绝契合',
    englishCode: 'EMERALD CADENCE',
    subtitle: '单场兼具极高好感度与连续积极互惠',
    description:
      '在同一场演练中同时达成高好感结果与连续积极互惠过程，证明你的沟通兼具情绪温度与稳健节奏，点亮 14 天限时翡翠典藏动态徽章。',
    requirementText: '单次演练同时满足好感度 ≥ 85 分且连续 ≥ 3 轮「积极互惠」',
    category: '双绝复合',
    theme: 'emerald',
    rarityLabel: '限时传说',
    durationHours: 24 * 14,
    durationLabel: '14 天有效',
    honorBonus: 220,
    accentLabel: '双绝巅峰',
    evaluateSession: (s) => {
      const peak = Math.max(s.finalAffinity, s.peakAffinity);
      if (peak >= 85 && s.maxPositiveStreak >= 3) {
        return {
          matched: true,
          proofText: `同场达成 ${peak} 分高好感 + ${s.maxPositiveStreak} 连击积极互惠`,
        };
      }
      return { matched: false, proofText: '' };
    },
  },
  {
    id: 'approach_ice_charm',
    title: '流萤初遇·现场心动',
    englishCode: 'SPARK ENCOUNTER',
    subtitle: '陌生搭讪单场快速建立松弛舒适感与高分破冰',
    description:
      '在「00. 陌生搭讪」实战中借现场细节自然切入、守住一臂礼貌分寸，让原本素不相识的对象在短时间内明显放松并愿意交换联系方式，点亮 7 天限时搭讪流光徽章。',
    requirementText: '单场「00. 陌生搭讪」让对方舒适度 ≥ 78%，或好感度净增 ≥ +16 分且最终 ≥ 55 分',
    category: '搭讪实战',
    theme: 'emerald',
    rarityLabel: '限时稀有',
    durationHours: 24 * 7,
    durationLabel: '7 天有效',
    honorBonus: 130,
    accentLabel: '现场破冰',
    evaluateSession: (s) => {
      const isApproach =
        s.stageId === 'stranger_approach' || /搭讪|陌生/.test(s.stageName || '');
      if (!isApproach) return { matched: false, proofText: '' };
      const comfort = s.maxSocialComfort ?? 0;
      if (comfort >= 78) {
        return {
          matched: true,
          proofText: `陌生搭讪现场舒适度飙升至 ${comfort}%`,
        };
      }
      if (s.affinityGain >= 16 && s.finalAffinity >= 55) {
        return {
          matched: true,
          proofText: `搭讪单场好感度净增 +${s.affinityGain} 分（收官 ${s.finalAffinity} 分）`,
        };
      }
      return { matched: false, proofText: '' };
    },
  },
  {
    id: 'refusal_diamond_shield',
    title: '玄晶稳态·逆风破局',
    englishCode: 'DIAMOND POISE',
    subtitle: '搭讪拒绝高压场景下零越界、高稳态体面控场',
    description:
      '面对真实且尖锐的拒绝反应（礼貌婉拒、漠然无视、防备警惕乃至激烈反感），做到零踩雷、不卑不亢且用体面与幽默化解尴尬，点亮 10 天限时抗压流光徽章。',
    requirementText:
      '单场搭讪拒绝模拟零边界扣分且情绪稳态均值 ≥ 76 分（或高压/激烈场景体面完成 ≥ 2 轮）',
    category: '搭讪实战',
    theme: 'glacier',
    rarityLabel: '限时史诗',
    durationHours: 24 * 10,
    durationLabel: '10 天有效',
    honorBonus: 175,
    accentLabel: '逆风抗压',
    evaluateSession: (s) => {
      const isRefusal = Boolean(s.refusalScenarioId && s.refusalScenarioId !== 'none');
      if (!isRefusal || s.turnsCount < 1) return { matched: false, proofText: '' };
      const boundaryCount = s.boundaryTriggeredCount ?? 0;
      const composure = s.composureAvg ?? 0;
      const coeff = s.frustrationCoefficient ?? 1.0;
      const isHighPressure = s.refusalScenarioId === 'intense_hostile' || coeff >= 1.25;
      if (boundaryCount === 0 && composure >= 76) {
        return {
          matched: true,
          proofText: `拒绝模拟零越界且情绪稳态均值达 ${composure} 分（强度 x${coeff.toFixed(2)}）`,
        };
      }
      if (isHighPressure && boundaryCount === 0 && s.turnsCount >= 2 && composure >= 70) {
        return {
          matched: true,
          proofText: `高压拒绝模拟（x${coeff.toFixed(2)}）体面完成 ${s.turnsCount} 轮`,
        };
      }
      return { matched: false, proofText: '' };
    },
  },
  {
    id: 'challenge_blaze_breaker',
    title: '炽焰平息·临危破局',
    englishCode: 'BLAZE BREAKER',
    subtitle: '单场成功攻克演练前选定的高难挑战任务',
    description:
      '在演练开始前立下挑战军令状（如成功化解激烈反应、达成三连互惠或零踩雷稳态通关），并在实战对话中漂亮兑现，点亮 10 天限时炽焰动态徽章。',
    requirementText: '单场演练成功达成已开启的「挑战任务」（含化解激烈反应等）',
    category: '双绝复合',
    theme: 'crimson',
    rarityLabel: '限时史诗',
    durationHours: 24 * 10,
    durationLabel: '10 天有效',
    honorBonus: 160,
    accentLabel: '挑战通关',
    evaluateSession: (s) => {
      if (s.completedChallengeId && s.completedChallengeId !== 'none') {
        return {
          matched: true,
          proofText: `单场成功通关挑战任务「${s.completedChallengeTitle || '专项挑战'}」`,
        };
      }
      return { matched: false, proofText: '' };
    },
  },
];

export function getDynamicBadgeDefinition(id: DynamicBadgeId): DynamicBadgeDefinition | undefined {
  return DYNAMIC_BADGE_CATALOG.find((item) => item.id === id);
}

/**
 * Extracts per-session affinity peak, total gain, longest consecutive positive reciprocity streak,
 * and Stage 00 comfort/composure metrics strictly from the current session's chat messages.
 */
export function extractSessionDynamicStats(params: {
  messages: ChatMessage[];
  initialAffinity: number;
  finalAffinity: number;
  personaName: string;
  personaDifficulty?: Persona['difficulty'];
  stageName: string;
  stageId?: TrainingStageId;
  refusalScenarioId?: OfflineRefusalScenarioId;
  frustrationCoefficient?: number;
  completedChallengeId?: ChallengeMissionId;
  completedChallengeTitle?: string;
}): DynamicBadgeSessionSnapshot {
  const {
    messages,
    initialAffinity,
    finalAffinity,
    personaName,
    personaDifficulty,
    stageName,
    stageId,
    refusalScenarioId,
    frustrationCoefficient,
    completedChallengeId,
    completedChallengeTitle,
  } = params;

  let runningAffinity = initialAffinity;
  let peakAffinity = Math.max(initialAffinity, finalAffinity);
  let currentStreak = 0;
  let maxPositiveStreak = 0;
  let positiveTurnsCount = 0;
  let maxSocialComfort = 0;
  let composureSum = 0;
  let composureSamples = 0;
  let boundaryTriggeredCount = 0;

  for (const msg of messages) {
    if (msg.role !== 'persona') continue;
    if (typeof msg.affinityDelta === 'number') {
      runningAffinity = Math.max(0, Math.min(100, runningAffinity + msg.affinityDelta));
      if (runningAffinity > peakAffinity) {
        peakAffinity = runningAffinity;
      }
      if (msg.affinityDelta <= -4) {
        boundaryTriggeredCount += 1;
      }
    }
    if (typeof msg.offlineBodyLanguage?.socialComfort === 'number') {
      maxSocialComfort = Math.max(maxSocialComfort, msg.offlineBodyLanguage.socialComfort);
    }
    if (msg.coachAnalysis) {
      if (msg.coachAnalysis.reciprocitySignal === '积极互惠') {
        currentStreak += 1;
        positiveTurnsCount += 1;
        if (currentStreak > maxPositiveStreak) {
          maxPositiveStreak = currentStreak;
        }
      } else {
        currentStreak = 0;
      }
      if (msg.coachAnalysis.reciprocitySignal === '触发边界') {
        boundaryTriggeredCount += 1;
      }
      if (msg.coachAnalysis.dimensionScores) {
        const { empathy = 0, sincerity = 0 } = msg.coachAnalysis.dimensionScores;
        composureSum += (empathy + sincerity) / 2;
        composureSamples += 1;
      }
    }
  }

  const turnsCount = messages.filter((m) => m.role === 'user').length;
  const composureAvg =
    composureSamples > 0 ? Math.round(composureSum / composureSamples) : undefined;

  return {
    personaName,
    personaDifficulty,
    stageName,
    stageId,
    refusalScenarioId,
    frustrationCoefficient,
    maxSocialComfort: maxSocialComfort > 0 ? maxSocialComfort : undefined,
    composureAvg,
    boundaryTriggeredCount,
    completedChallengeId,
    completedChallengeTitle,
    initialAffinity,
    finalAffinity,
    peakAffinity,
    affinityGain: finalAffinity - initialAffinity,
    maxPositiveStreak,
    positiveTurnsCount,
    turnsCount,
  };
}

/**
 * Evaluates which limited-time dynamic badges were earned in a completed session,
 * merges them into the persisted record map, and returns both the updated records and
 * the freshly awarded showcase list.
 */
export function evaluateAndMergeSessionDynamicBadges(
  snapshot: DynamicBadgeSessionSnapshot,
  existingRecords: Record<string, DynamicBadgeRecord>,
  nowMs: number = Date.now()
): {
  nextRecords: Record<string, DynamicBadgeRecord>;
  awarded: SessionAwardedDynamicBadge[];
} {
  const nextRecords: Record<string, DynamicBadgeRecord> = { ...existingRecords };
  const awarded: SessionAwardedDynamicBadge[] = [];
  const nowIso = new Date(nowMs).toISOString();

  for (const def of DYNAMIC_BADGE_CATALOG) {
    const result = def.evaluateSession(snapshot);
    if (!result.matched) continue;

    const prev = existingRecords[def.id];
    const isFirstUnlock = !prev;
    const nextEarnCount = (prev?.earnCount ?? 0) + 1;
    const expiresAtIso = new Date(nowMs + def.durationHours * 3600 * 1000).toISOString();

    nextRecords[def.id] = {
      badgeId: def.id,
      unlockedAt: nowIso,
      expiresAt: expiresAtIso,
      earnCount: nextEarnCount,
      lastProofText: result.proofText,
      lastContext: {
        personaName: snapshot.personaName,
        stageName: snapshot.stageName,
        finalAffinity: snapshot.finalAffinity,
        affinityGain: snapshot.affinityGain,
        maxPositiveStreak: snapshot.maxPositiveStreak,
        turnsCount: snapshot.turnsCount,
      },
    };

    awarded.push({
      badgeId: def.id,
      title: def.title,
      rarityLabel: def.rarityLabel,
      theme: def.theme,
      durationHours: def.durationHours,
      durationLabel: def.durationLabel,
      proofText: result.proofText,
      unlockedAt: nowIso,
      expiresAt: expiresAtIso,
      isFirstUnlock,
      earnCount: nextEarnCount,
    });
  }

  return { nextRecords, awarded };
}

export function isDynamicBadgeActive(
  record: DynamicBadgeRecord | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!record) return false;
  const exp = new Date(record.expiresAt).getTime();
  return Number.isFinite(exp) && exp > nowMs;
}

export function formatRemainingCountdown(expiresAt: string, nowMs: number = Date.now()): string {
  const exp = new Date(expiresAt).getTime();
  if (!Number.isFinite(exp)) return '已过期';
  const diffMs = exp - nowMs;
  if (diffMs <= 0) return '已过期';

  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  if (days >= 1) {
    return `${days}天 ${pad(hours)}时 ${pad(minutes)}分`;
  }
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function getRemainingProgressRatio(
  record: DynamicBadgeRecord | undefined,
  durationHours: number,
  nowMs: number = Date.now()
): number {
  if (!record) return 0;
  const exp = new Date(record.expiresAt).getTime();
  const diff = exp - nowMs;
  if (diff <= 0) return 0;
  const totalMs = Math.max(1, durationHours * 3600 * 1000);
  return Math.max(0, Math.min(1, diff / totalMs));
}
