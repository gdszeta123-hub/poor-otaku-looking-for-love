import type {
  ChallengeMission,
  ChallengeMissionId,
  ChallengeMissionStatus,
  ChatMessage,
  CoachAnalysis,
  OfflineRefusalScenarioId,
} from '../types/training';

export const CHALLENGE_MISSIONS: ChallengeMission[] = [
  {
    id: 'defuse_intense_reaction',
    title: '化解一次激烈反应',
    shortLabel: '化解激烈反应',
    tag: '高压抗压',
    difficultyLabel: '高压',
    objective: '在接下来的对话中，必须成功化解一次激烈反应',
    passCriteriaText:
      '面对对方抛出的激烈反感或尖锐防备，给出不辩解、不回怼、零越界的稳态回应（单轮共情 ≥ 75 或诚恳 ≥ 78 且好感度不降）',
    rewardPoints: 60,
    rewardTitleHint: '解锁专属勋章与称号「烈火熄焰者」',
    aiDirective:
      '【挑战任务：化解一次激烈反应】若本场尚未触发激烈反应，请在本次回复中顺应当前场景自然呈现一次真实、带刺、明显不耐烦或强烈防备的激烈反应（例如质疑动机、觉得被冒犯/被打扰、语气尖锐拒绝或冷硬反问），严禁无故温和放水；当用户在后续回合中展现真诚尊重、不辩解不回怼、给足台阶与情绪共情时，再真实缓和语气并给出公正的稳态高分。',
    autoTriggerIntenseInApproach: true,
  },
  {
    id: 'triple_reciprocity_streak',
    title: '三连积极互惠',
    shortLabel: '三连积极互惠',
    tag: '节奏掌控',
    difficultyLabel: '进阶',
    objective: '在接下来的对话中，连续 3 轮收获对方的「积极互惠」信号',
    passCriteriaText: '本场对话连续 3 轮触发「积极互惠」信号，中途不冷场、不踩雷',
    rewardPoints: 50,
    rewardTitleHint: '累计通关可解锁「全能挑战宗师」',
    aiDirective:
      '【挑战任务：三连积极互惠】请严格把关「积极互惠」判定标准：只有当用户真正接住话题、展现自然幽默或真诚情绪共鸣并留出舒适接球点时，才给出「积极互惠」；敷衍寒暄或查户口只能给「平稳试探」或「礼貌降温」。',
  },
  {
    id: 'zero_boundary_composure',
    title: '零踩雷全程稳态',
    shortLabel: '零踩雷稳态',
    tag: '边界分寸',
    difficultyLabel: '标准',
    objective: '完成至少 4 轮对话且全程零触发边界，共情与诚恳均值 ≥ 76 分',
    passCriteriaText: '完成 ≥ 4 轮对话，全程无「触发边界」且共情与诚恳均值 ≥ 76 分',
    rewardPoints: 45,
    rewardTitleHint: '首次完成任意挑战即解锁「任务破局先锋」',
    aiDirective:
      '【挑战任务：零踩雷全程稳态】请保持真实社交边界，密切考察用户是否出现越界施压、说教、查户口或情绪失控；如实反馈边界感与诚恳度评分。',
  },
  {
    id: 'affinity_surge_15',
    title: '单场好感逆袭 +15',
    shortLabel: '好感净增 +15',
    tag: '破冰升温',
    difficultyLabel: '进阶',
    objective: '在本次演练中将对方好感度较开局净提升至少 +15 分',
    passCriteriaText: '至少完成 2 轮对话，且当前好感度较开局净提升 ≥ +15 分',
    rewardPoints: 55,
    rewardTitleHint: '累计通关可解锁「全能挑战宗师」',
    aiDirective:
      '【挑战任务：单场好感逆袭 +15】请保持真实、不廉价的好感度门槛，只在用户持续贡献高价值细节、松弛幽默与精准情绪同频时给予扎实加分。',
  },
  {
    id: 'twist_master_clear',
    title: '临场突围·化解突发考验',
    shortLabel: '化解突发考验',
    tag: '临场博弈',
    difficultyLabel: '高压',
    objective: '触发并成功应对一次突发事件考验，应对后零越界且好感不降',
    passCriteriaText: '成功应对 1 次突发事件，且应对轮零触发边界、好感度变化 ≥ 0',
    rewardPoints: 55,
    rewardTitleHint: '累计通关可解锁「全能挑战宗师」',
    aiDirective:
      '【挑战任务：临场突围·化解突发考验】当突发事件发生时，请真实体现突发状况带来的压力与节奏变化，考验用户的临场情绪稳定度与高情商化解能力。',
    autoEnsureTwistOnTurn: 2,
  },
];

const VALID_MISSION_IDS = new Set<string>(CHALLENGE_MISSIONS.map((m) => m.id));

export function sanitizeChallengeMissionId(raw: unknown): ChallengeMissionId {
  if (typeof raw === 'string' && VALID_MISSION_IDS.has(raw)) {
    return raw as ChallengeMissionId;
  }
  return 'none';
}

export function getChallengeMission(
  id?: ChallengeMissionId | null
): ChallengeMission | null {
  if (!id || id === 'none') return null;
  return CHALLENGE_MISSIONS.find((m) => m.id === id) ?? null;
}

export function formatChallengeMissionPromptBlock(params: {
  missionId?: ChallengeMissionId | null;
  userTurnCount: number;
  intenseTriggered?: boolean;
  alreadyCompleted?: boolean;
  personaName: string;
  isFemaleUser: boolean;
}): string {
  const mission = getChallengeMission(params.missionId);
  if (!mission) return '';

  const pronoun = params.isFemaleUser ? '他' : '她';

  if (mission.id === 'defuse_intense_reaction') {
    if (params.alreadyCompleted) {
      return `\n【演练挑战任务状态：已达成「${mission.title}」】用户刚才已成功化解激烈反应，请让${params.personaName}保持真实自然且略微缓和的后续互动节奏。`;
    }
    if (!params.intenseTriggered) {
      return `\n${mission.aiDirective}\n（重要：本轮是触发节点，请确保${params.personaName}的回复带有明确、真实的尖锐质疑/防备/不耐烦或被冒犯情绪，让${pronoun}的 \`moodLabel\` 明确体现“激烈/戒备/不耐烦”状态，给用户制造真实的下一轮化解考题。）`;
    }
    return `\n【演练挑战任务进行中：等待化解激烈反应】上一轮${params.personaName}已抛出激烈反应。请严格审视用户本轮回应：如果用户依然辩解、说教、玻璃心回怼或纠缠，请继续保持强硬防备并扣分；如果用户冷静承接情绪、尊重边界、不卑不亢给足台阶，请让${pronoun}真实松口缓和，并在军师分析中如实给予高共情/高诚恳评分。`;
  }

  return `\n${mission.aiDirective}`;
}

export interface ChallengeMissionEvaluation {
  status: ChallengeMissionStatus;
  progressText: string;
  progressPct: number;
  intenseReactionSeen: boolean;
}

export function evaluateChallengeMissionProgress(params: {
  missionId: ChallengeMissionId;
  messages: ChatMessage[];
  initialAffinity: number;
  currentAffinity: number;
  offlineRefusalScenario: OfflineRefusalScenarioId;
  alreadyCompleted: boolean;
  intenseTriggeredBeforeTurn: boolean;
  latestTurn?: {
    affinityDelta: number;
    coachAnalysis: CoachAnalysis;
    moodLabel: string;
    handledTwist: boolean;
  };
}): ChallengeMissionEvaluation {
  const mission = getChallengeMission(params.missionId);
  if (!mission) {
    return {
      status: 'idle',
      progressText: '',
      progressPct: 0,
      intenseReactionSeen: false,
    };
  }

  const userTurns = params.messages.filter((m) => m.role === 'user').length;
  const isAlreadyIntenseOpening =
    params.offlineRefusalScenario === 'intense_hostile' ||
    params.offlineRefusalScenario === 'guarded_skeptical' ||
    params.offlineRefusalScenario === 'companion_interrupt';

  if (params.alreadyCompleted) {
    return {
      status: 'completed',
      progressText: `挑战达成 · +${mission.rewardPoints} 荣誉分`,
      progressPct: 100,
      intenseReactionSeen: true,
    };
  }

  switch (mission.id) {
    case 'defuse_intense_reaction': {
      const latest = params.latestTurn;
      const intenseWasActive = params.intenseTriggeredBeforeTurn || isAlreadyIntenseOpening;
      const latestShowsIntense = Boolean(
        latest &&
          (/激烈|反感|防备|不耐|警戒|警惕|尖锐|上头|冷硬|生气|抵触|质疑/.test(
            latest.moodLabel || ''
          ) ||
            latest.affinityDelta <= -2 ||
            latest.coachAnalysis.reciprocitySignal === '触发边界')
      );

      // If an intense reaction was already on the table when the user replied, evaluate defusal!
      if (intenseWasActive && latest) {
        const dims = latest.coachAnalysis.dimensionScores;
        const noBoundary = latest.coachAnalysis.reciprocitySignal !== '触发边界';
        const steadyEmpathy = (dims.empathy || 0) >= 75 || (dims.sincerity || 0) >= 78;
        const calmOutcome = latest.affinityDelta >= 0;

        if (noBoundary && steadyEmpathy && calmOutcome) {
          return {
            status: 'completed',
            progressText: `成功化解激烈反应 · +${mission.rewardPoints} 荣誉分`,
            progressPct: 100,
            intenseReactionSeen: true,
          };
        }
        return {
          status: 'in_progress',
          progressText: '激烈反应进行中 · 需零越界且共情≥75或诚恳≥78化解',
          progressPct: 55,
          intenseReactionSeen: true,
        };
      }

      if (latestShowsIntense || userTurns >= 1) {
        return {
          status: 'in_progress',
          progressText: '激烈反应已触发 · 请在下一轮稳态化解',
          progressPct: 50,
          intenseReactionSeen: true,
        };
      }

      return {
        status: 'in_progress',
        progressText: isAlreadyIntenseOpening
          ? '激烈反应已就绪 · 发出你的高情商化解回应'
          : '对话开始后将触发一次激烈反应考验',
        progressPct: isAlreadyIntenseOpening ? 40 : 15,
        intenseReactionSeen: isAlreadyIntenseOpening,
      };
    }

    case 'triple_reciprocity_streak': {
      let currentStreak = 0;
      let maxStreak = 0;
      for (const m of params.messages) {
        if (m.role !== 'persona' || !m.coachAnalysis) continue;
        if (m.coachAnalysis.reciprocitySignal === '积极互惠') {
          currentStreak += 1;
          if (currentStreak > maxStreak) maxStreak = currentStreak;
        } else {
          currentStreak = 0;
        }
      }
      if (maxStreak >= 3) {
        return {
          status: 'completed',
          progressText: `达成 3 连积极互惠 · +${mission.rewardPoints} 荣誉分`,
          progressPct: 100,
          intenseReactionSeen: false,
        };
      }
      return {
        status: 'in_progress',
        progressText: `当前积极互惠连击 ${currentStreak}/3 轮`,
        progressPct: Math.min(95, Math.round((currentStreak / 3) * 100)),
        intenseReactionSeen: false,
      };
    }

    case 'zero_boundary_composure': {
      let boundaryCount = 0;
      let composureSum = 0;
      let samples = 0;
      for (const m of params.messages) {
        if (m.role !== 'persona' || !m.coachAnalysis) continue;
        if (m.coachAnalysis.reciprocitySignal === '触发边界') {
          boundaryCount += 1;
        }
        const dims = m.coachAnalysis.dimensionScores;
        if (dims) {
          composureSum += ((dims.empathy || 0) + (dims.sincerity || 0)) / 2;
          samples += 1;
        }
      }
      if (boundaryCount > 0) {
        return {
          status: 'failed',
          progressText: '已触发边界，重置对话后可重新挑战',
          progressPct: 0,
          intenseReactionSeen: false,
        };
      }
      const avg = samples > 0 ? Math.round(composureSum / samples) : 0;
      if (userTurns >= 4 && avg >= 76) {
        return {
          status: 'completed',
          progressText: `4 轮零踩雷且稳态均值 ${avg} 分 · +${mission.rewardPoints} 荣誉分`,
          progressPct: 100,
          intenseReactionSeen: false,
        };
      }
      return {
        status: 'in_progress',
        progressText: `零踩雷进度 ${Math.min(4, userTurns)}/4 轮${samples > 0 ? ` · 稳态均值 ${avg}/76` : ''}`,
        progressPct: Math.min(95, Math.round((Math.min(4, userTurns) / 4) * 100)),
        intenseReactionSeen: false,
      };
    }

    case 'affinity_surge_15': {
      const gain = params.currentAffinity - params.initialAffinity;
      if (userTurns >= 2 && gain >= 15) {
        return {
          status: 'completed',
          progressText: `好感度净增 +${gain} 分 · +${mission.rewardPoints} 荣誉分`,
          progressPct: 100,
          intenseReactionSeen: false,
        };
      }
      return {
        status: 'in_progress',
        progressText: `当前好感净变化 ${gain >= 0 ? `+${gain}` : gain} / +15 分`,
        progressPct: Math.max(0, Math.min(95, Math.round((Math.max(0, gain) / 15) * 100))),
        intenseReactionSeen: false,
      };
    }

    case 'twist_master_clear': {
      const latest = params.latestTurn;
      if (
        latest?.handledTwist &&
        latest.coachAnalysis.reciprocitySignal !== '触发边界' &&
        latest.affinityDelta >= 0
      ) {
        return {
          status: 'completed',
          progressText: `突发考验稳健通关 · +${mission.rewardPoints} 荣誉分`,
          progressPct: 100,
          intenseReactionSeen: false,
        };
      }
      return {
        status: 'in_progress',
        progressText:
          userTurns < 2
            ? '第 2 轮将自动触发突发事件考验（或可手动触发）'
            : '请稳健化解当前/即将到来的突发考验',
        progressPct: Math.min(60, userTurns * 25),
        intenseReactionSeen: false,
      };
    }
  }
}
