import type {
  ChatMessage,
  CoachDimensionScores,
  Persona,
  SessionDebrief,
  UserProfile,
} from '../types/training';

export type TurningPointKind = 'surge' | 'drop' | 'twist' | 'breakthrough';

export interface ReplayTurningPoint {
  id: string;
  stepIndex: number;
  turnNumber: number;
  kind: TurningPointKind;
  label: string;
  delta: number;
  affinityAfter: number;
  summary: string;
  timeMs: number;
}

export interface ReplayStep {
  index: number;
  messageId: string;
  role: 'user' | 'persona' | 'system';
  speakerName: string;
  text: string;
  timestamp: string;
  turnNumber: number;
  innerThought?: string;
  moodLabel?: string;
  affinityBefore: number;
  affinityAfter: number;
  affinityDelta: number;
  reciprocitySignal?: string;
  coachHighlight?: string;
  coachMainFix?: string;
  twistTitle?: string;
  twistCategory?: string;
  twistGoal?: string;
  turningPoint?: ReplayTurningPoint;
  startMs: number;
  endMs: number;
  durationMs: number;
}

export interface ReplayCurvePoint {
  stepIndex: number;
  turnLabel: string;
  affinity: number;
  delta: number;
  timeMs: number;
  turningKind?: TurningPointKind;
}

export interface ReplayTimeline {
  personaName: string;
  personaMeta: string;
  userName: string;
  stageName: string;
  scenarioTitle?: string;
  initialAffinity: number;
  finalAffinity: number;
  turnsCount: number;
  overallVerdict: string;
  dimensionScores: CoachDimensionScores | null;
  steps: ReplayStep[];
  curvePoints: ReplayCurvePoint[];
  turningPoints: ReplayTurningPoint[];
  introDurationMs: number;
  outroStartMs: number;
  totalDurationMs: number;
}

function clampAffinity(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

function computeDimensionScores(
  debrief: SessionDebrief,
  messages: ChatMessage[]
): CoachDimensionScores | null {
  if (debrief.dimensionAverages) return debrief.dimensionAverages;
  const scored = messages
    .map((m) => m.coachAnalysis?.dimensionScores)
    .filter((s): s is CoachDimensionScores => Boolean(s));
  if (scored.length === 0) return null;
  const avg = (key: keyof CoachDimensionScores) =>
    Math.round(scored.reduce((sum, item) => sum + item[key], 0) / scored.length);
  return {
    humor: avg('humor'),
    empathy: avg('empathy'),
    topicContinuity: avg('topicContinuity'),
    attraction: avg('attraction'),
    sincerity: avg('sincerity'),
  };
}

export function buildReplayTimeline(params: {
  debrief: SessionDebrief;
  messages: ChatMessage[];
  userProfile: UserProfile;
  persona?: Persona;
}): ReplayTimeline {
  const { debrief, messages, userProfile, persona } = params;
  const userName = userProfile.nickname?.trim() || '我';
  const personaName = debrief.personaName || persona?.name || '对方';
  const personaMeta = persona
    ? `${persona.age}岁 · ${persona.occupation} · ${persona.mbti}`
    : debrief.stageName;

  // Estimate starting affinity cleanly
  const totalDeltaFromMsgs = messages.reduce(
    (sum, m) => sum + (typeof m.affinityDelta === 'number' ? m.affinityDelta : 0),
    0
  );
  const initialAffinity =
    typeof debrief.initialAffinity === 'number'
      ? clampAffinity(debrief.initialAffinity)
      : clampAffinity(debrief.finalAffinity - totalDeltaFromMsgs);

  const introDurationMs = 2200;
  let cursorMs = introDurationMs;
  let currentAffinity = initialAffinity;
  let turnNumber = 0;

  const steps: ReplayStep[] = [];
  const curvePoints: ReplayCurvePoint[] = [
    {
      stepIndex: -1,
      turnLabel: '开场',
      affinity: initialAffinity,
      delta: 0,
      timeMs: introDurationMs,
    },
  ];

  // Filter out empty messages and cap ultra-long sessions nicely while keeping all key turns
  const validMessages = messages.filter((m) => Boolean(m.text && m.text.trim()));

  validMessages.forEach((msg, rawIdx) => {
    const isSystem = msg.role === 'system';
    const isUser = msg.role === 'user';
    if (isUser) turnNumber += 1;

    const delta = !isSystem && !isUser && typeof msg.affinityDelta === 'number'
      ? msg.affinityDelta
      : 0;
    const affinityBefore = currentAffinity;
    const affinityAfter = clampAffinity(currentAffinity + delta);
    currentAffinity = affinityAfter;

    // Smart duration so the short video stays punchy (12-30s) yet readable
    const textLen = msg.text.length;
    let durationMs = 2200;
    if (isSystem) {
      durationMs = msg.twistEvent ? 2600 : 1800;
    } else if (isUser) {
      durationMs = Math.min(2600, Math.max(1700, 1450 + textLen * 18));
    } else {
      const hasNotableShift = Math.abs(delta) >= 4;
      durationMs = Math.min(
        3400,
        Math.max(2200, 1850 + textLen * 18 + (hasNotableShift ? 450 : 0))
      );
    }

    const startMs = cursorMs;
    const endMs = startMs + durationMs;
    cursorMs = endMs;

    const step: ReplayStep = {
      index: rawIdx,
      messageId: msg.id,
      role: msg.role,
      speakerName: isSystem
        ? msg.twistEvent
          ? '突发事件卡'
          : '场景背景'
        : isUser
        ? userName
        : personaName,
      text: msg.text.trim(),
      timestamp: msg.timestamp || '',
      turnNumber,
      innerThought: msg.innerThought,
      moodLabel: msg.moodLabel,
      affinityBefore,
      affinityAfter,
      affinityDelta: delta,
      reciprocitySignal: msg.coachAnalysis?.reciprocitySignal,
      coachHighlight: msg.coachAnalysis?.highlight,
      coachMainFix: msg.coachAnalysis?.mainFix,
      twistTitle: msg.twistEvent?.title,
      twistCategory: msg.twistEvent?.category,
      twistGoal: msg.twistEvent?.challengeGoal,
      startMs,
      endMs,
      durationMs,
    };

    steps.push(step);

    // Record curve node whenever persona replies (with or without delta) or twist triggers
    if (msg.role === 'persona' && turnNumber > 0) {
      curvePoints.push({
        stepIndex: rawIdx,
        turnLabel: `第${turnNumber}轮`,
        affinity: affinityAfter,
        delta,
        timeMs: startMs + Math.round(durationMs * 0.45),
      });
    }
  });

  // Ensure the final curve point reflects debrief.finalAffinity accurately
  if (curvePoints.length > 1) {
    const lastPt = curvePoints[curvePoints.length - 1];
    lastPt.affinity = debrief.finalAffinity;
  } else {
    curvePoints.push({
      stepIndex: Math.max(0, steps.length - 1),
      turnLabel: '终盘',
      affinity: debrief.finalAffinity,
      delta: debrief.finalAffinity - initialAffinity,
      timeMs: Math.max(introDurationMs + 1000, cursorMs - 400),
    });
  }

  // Detect Key Turning Points (升温峰值 / 降温卡点 / 突发事件 / 高分突破)
  const turningPoints: ReplayTurningPoint[] = [];
  const personaSteps = steps.filter((s) => s.role === 'persona' && s.turnNumber > 0);

  // 1. Biggest positive surge (>= +3)
  let bestSurge: ReplayStep | null = null;
  for (const s of personaSteps) {
    if (s.affinityDelta >= 3 && (!bestSurge || s.affinityDelta > bestSurge.affinityDelta)) {
      bestSurge = s;
    }
  }
  if (bestSurge) {
    const tp: ReplayTurningPoint = {
      id: `tp-surge-${bestSurge.index}`,
      stepIndex: bestSurge.index,
      turnNumber: bestSurge.turnNumber,
      kind: 'surge',
      label: `升温峰值 +${bestSurge.affinityDelta}`,
      delta: bestSurge.affinityDelta,
      affinityAfter: bestSurge.affinityAfter,
      summary:
        bestSurge.coachHighlight ||
        debrief.highlights?.[0]?.title ||
        `${personaName}情绪明显升温（${bestSurge.moodLabel || '积极互惠'}）`,
      timeMs: bestSurge.startMs,
    };
    bestSurge.turningPoint = tp;
    turningPoints.push(tp);
  }

  // 2. Biggest negative drop (<= -2)
  let worstDrop: ReplayStep | null = null;
  for (const s of personaSteps) {
    if (s.affinityDelta <= -2 && (!worstDrop || s.affinityDelta < worstDrop.affinityDelta)) {
      worstDrop = s;
    }
  }
  if (worstDrop && !worstDrop.turningPoint) {
    const tp: ReplayTurningPoint = {
      id: `tp-drop-${worstDrop.index}`,
      stepIndex: worstDrop.index,
      turnNumber: worstDrop.turnNumber,
      kind: 'drop',
      label: `降温卡点 ${worstDrop.affinityDelta}`,
      delta: worstDrop.affinityDelta,
      affinityAfter: worstDrop.affinityAfter,
      summary:
        worstDrop.coachMainFix ||
        debrief.painPoints?.[0]?.title ||
        `此处互动出现阻力（${worstDrop.moodLabel || '礼貌降温'}）`,
      timeMs: worstDrop.startMs,
    };
    worstDrop.turningPoint = tp;
    turningPoints.push(tp);
  }

  // 3. Twist events
  for (const s of steps) {
    if (s.role === 'system' && s.twistTitle) {
      const tp: ReplayTurningPoint = {
        id: `tp-twist-${s.index}`,
        stepIndex: s.index,
        turnNumber: Math.max(1, s.turnNumber),
        kind: 'twist',
        label: `突发考验 · ${s.twistTitle}`,
        delta: 0,
        affinityAfter: s.affinityAfter,
        summary: s.twistGoal || s.text,
        timeMs: s.startMs,
      };
      s.turningPoint = tp;
      turningPoints.push(tp);
    }
  }

  // 4. Breakthrough crossing 70+ if not already marked
  const breakthroughStep = personaSteps.find(
    (s) => s.affinityBefore < 70 && s.affinityAfter >= 70 && !s.turningPoint
  );
  if (breakthroughStep) {
    const tp: ReplayTurningPoint = {
      id: `tp-breakthrough-${breakthroughStep.index}`,
      stepIndex: breakthroughStep.index,
      turnNumber: breakthroughStep.turnNumber,
      kind: 'breakthrough',
      label: `氛围突破 ${breakthroughStep.affinityAfter}分`,
      delta: breakthroughStep.affinityDelta,
      affinityAfter: breakthroughStep.affinityAfter,
      summary:
        breakthroughStep.coachHighlight ||
        '关系温度突破高分节点，双方进入自然默契的推进窗口',
      timeMs: breakthroughStep.startMs,
    };
    breakthroughStep.turningPoint = tp;
    turningPoints.push(tp);
  }

  // Sort turning points chronologically & attach markers to curve points
  turningPoints.sort((a, b) => a.timeMs - b.timeMs);
  for (const tp of turningPoints) {
    const matchingCurve = curvePoints.find((cp) => cp.stepIndex === tp.stepIndex);
    if (matchingCurve) {
      matchingCurve.turningKind = tp.kind;
    }
  }

  const outroDurationMs = 2800;
  const outroStartMs = cursorMs;
  const totalDurationMs = outroStartMs + outroDurationMs;

  return {
    personaName,
    personaMeta,
    userName,
    stageName: debrief.stageName,
    scenarioTitle: debrief.scenarioTitle,
    initialAffinity,
    finalAffinity: debrief.finalAffinity,
    turnsCount: debrief.turnsCount,
    overallVerdict: debrief.overallVerdict,
    dimensionScores: computeDimensionScores(debrief, messages),
    steps,
    curvePoints,
    turningPoints,
    introDurationMs,
    outroStartMs,
    totalDurationMs,
  };
}
