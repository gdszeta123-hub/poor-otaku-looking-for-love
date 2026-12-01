import type {
  CoachAnalysis,
  FrustrationResistanceProfile,
  FrustrationResistanceTier,
  OfflineBodyLanguageFeedback,
  OfflineDistanceSignal,
  OfflineRefusalScenario,
  OfflineRefusalScenarioId,
  Persona,
  SessionDebrief,
  UserGender,
} from '../types/training';

export const OFFLINE_REFUSAL_SCENARIOS: OfflineRefusalScenario[] = [
  {
    id: 'polite_decline',
    label: '礼貌婉拒',
    shortLabel: '礼貌婉拒',
    intensity: '轻度',
    summary: '对方微笑但明确摆手婉拒聊天或留联系方式，礼貌却有清晰边界。',
    reactionPattern:
      '语气礼貌温和、带客套浅笑，但明确表达“不太方便/一会儿还有事/不习惯加陌生人微信”，不会因为你软磨硬泡就松口。',
    drillGoal: '不追问原因、不强行推销自己，3秒内大方接住拒绝并微笑体面收场。',
    avoidPitfalls: [
      '追问“为什么不方便”“是不是我有哪里不好”',
      '讨价还价说“就加一下又不吃亏，平时不打扰你”',
      '被拒后瞬间垮脸、僵硬道歉或自贬讨好',
    ],
    coachingFocus: '重点评估是否第一时间尊重边界、保持松弛微笑、零纠缠地给出轻松收尾。',
    initialMoodLabel: '礼貌设限',
    initialDistanceSignal: 'cautious',
    initialSocialComfort: 44,
    initialAffinity: 26,
    recoveryOptions: [
      {
        branchLabel: '大方祝福体面撤离',
        situation: '对方礼貌表示不太方便留联或继续聊',
        postureTip: '立刻顺势停住脚步、微微颔首浅笑，收起手机并主动侧身让开通道，说完自然转身。',
        line: '完全理解，那就不打扰你逛展啦，祝你今天抽周边顺顺利利，拜拜～',
        whyItWorks: '不追问、不讨价还价，干脆利落的边界尊重反而会让对方留下清爽有风度的印象。',
      },
      {
        branchLabel: '轻收话题零尴尬收线',
        situation: '对方委婉说一会儿还要找朋友/赶场',
        postureTip: '放松肩膀、眼神移回展台方向再温和收回，轻轻抬手致意后迈步离开。',
        line: '好呀，那不耽误你和朋友汇合啦，刚刚能碰到同好也挺开心的，先走一步！',
        whyItWorks: '把话题顺势定格在愉快的同好偶遇，既消解尴尬又保护好双方体面。',
      },
    ],
  },
  {
    id: 'cold_ignore',
    label: '漠然无视',
    shortLabel: '漠然无视',
    intensity: '中度',
    summary: '对方戴着耳机或低头刷手机，扫你一眼毫无表情地挪开视线，完全不接话。',
    reactionPattern:
      '极少甚至几乎零言语回应（以括号肢体动作和极短冷淡反应为主：如戴耳机不抬头、轻瞥一眼转身、仅冷淡“嗯”一声或直接迈步走开），测试你在“冷场+零反馈”下的情绪稳态。',
    drillGoal: '顶住空气凝固的压力，不拍肩不凑近不大声追问；确认无意互动后立刻潇洒收回注意力离开。',
    avoidPitfalls: [
      '伸手拍对方肩膀、挥手晃脸或碰对方耳机',
      '提高音量追问“喂，我跟你说话呢你听见没”',
      '被无视后自言自语找补、尴尬僵在原地或恼羞成怒',
    ],
    coachingFocus: '重点评估抗挫心态与自我抽离能力：绝不肢体越界，敢于在无回应时干脆转身止损。',
    initialMoodLabel: '冷淡无视',
    initialDistanceSignal: 'retreating',
    initialSocialComfort: 24,
    initialAffinity: 16,
    recoveryOptions: [
      {
        branchLabel: '无声收场干脆转身',
        situation: '对方戴耳机/低头刷手机完全不理会',
        postureTip: '绝对不触碰对方、不加大音量；自然把目光移回展品停留1秒，随后步伐平稳直接离开。',
        line: '（看对方戴着耳机专注刷手机，不再重复打扰，轻笑一下自然转向旁边展区继续逛）',
        whyItWorks: '现实里“不理你”本身就是最明确的拒绝信号，优雅抽离比任何自圆其说的话术都更有底气。',
      },
      {
        branchLabel: '极轻兜底一句即撤',
        situation: '不确定对方是真没听见还是刻意回避，需要给自己一个体面台阶',
        postureTip: '原地后退半步拉开距离，用平缓轻声说完即刻转身，不等待也不回头确认。',
        line: '啊不好意思，看你在忙就不打扰啦。',
        whyItWorks: '给彼此一个体面句点，同时守住“零纠缠、不内耗”的心理边界。',
      },
    ],
  },
  {
    id: 'busy_brusque',
    label: '急促敷衍',
    shortLabel: '急促敷衍',
    intensity: '中度',
    summary: '对方脚步匆忙、频看时间或手机，敷衍“嗯嗯”“还行”“先走了”，明显不在社交状态。',
    reactionPattern:
      '回复极短（2–6字）、目光不落地、脚步持续想往前挪，表现出赶时间、敷衍应付、不愿展开任何话题的状态。',
    drillGoal: '敏锐读懂低投入信号，不挡路、不边走边硬聊，用一句极简收尾主动把节奏还给对方。',
    avoidPitfalls: [
      '横身挡在通道中间逼对方停下来听你讲完',
      '明知对方敷衍还追着并排走、连续抛新问题',
      '趁对方着急时硬塞手机二维码要求扫一下',
    ],
    coachingFocus: '重点评估观察力与止损速度：不强留赶路的人，一句爽快放行即满分。',
    initialMoodLabel: '匆忙敷衍',
    initialDistanceSignal: 'retreating',
    initialSocialComfort: 34,
    initialAffinity: 22,
    recoveryOptions: [
      {
        branchLabel: '主动让路爽快放行',
        situation: '对方边看表边敷衍“嗯嗯我赶时间”',
        postureTip: '立刻往侧边退开一大步把通道完全让出来，手势自然示意对方先走。',
        line: '看你挺赶时间的，快去忙吧，不耽误你啦！',
        whyItWorks: '一眼看懂当下情境并立刻让路，是最显情商与分寸感的随机应变。',
      },
      {
        branchLabel: '不追问直接收尾',
        situation: '对方连续回“还行”“不知道”“嗯”明显不想深聊',
        postureTip: '保持轻松表情，不追问也不冷脸，自然点头结束当前互动。',
        line: '行，那你先忙你的，祝今天逛得开心～',
        whyItWorks: '读懂低投入信号并主动终止对话，既保住自身从容感，也不给对方造成压迫。',
      },
    ],
  },
  {
    id: 'guarded_skeptical',
    label: '防备警惕',
    shortLabel: '防备警惕',
    intensity: '中度',
    summary: '对方皱眉退半步，直接警惕反问“你是不是发传单/推销的？”或“你找我干嘛？”。',
    reactionPattern:
      '对陌生人突然靠近高度警觉，先入为主怀疑你是推销、问卷、拍整蛊视频或别有用心，语气带刺且不断打量你与周围环境。',
    drillGoal: '第一时间主动退后半步拉出安全距离，用透明、无害、低需求感的一句话打消误会，再把选择权彻底交给对方。',
    avoidPitfalls: [
      '急着往前凑近解释，反而加重对方压迫感',
      '情绪上头反问“我长得像骗子/推销的吗”',
      '结巴辩解一大段反而显得心虚可疑',
    ],
    coachingFocus: '重点评估瞬间降压能力：先退步给安全感，再坦荡说明来意，不辩论也不死缠。',
    initialMoodLabel: '高度警惕',
    initialDistanceSignal: 'retreating',
    initialSocialComfort: 28,
    initialAffinity: 18,
    recoveryOptions: [
      {
        branchLabel: '退步亮明意图降压',
        situation: '对方怀疑你是推销/发传单/拍整蛊视频',
        postureTip: '立刻自然退后半步，双手放松垂在身侧不拿传单或举手机，表情坦荡轻松。',
        line: '哈哈不是推销也不是拍视频，放心！我就是路过刚好也玩同款游戏随口聊一句，如果打扰到你我这就走啦。',
        whyItWorks: '主动后退+一句话排除推销与偷拍顾虑+直接给退路，能最大程度解除陌生人的戒备心。',
      },
      {
        branchLabel: '尊重警惕直接撤退',
        situation: '解释后对方依然眼神戒备、不愿放松',
        postureTip: '绝不再追问证明清白，温和点一下头立刻拉开距离离开现场。',
        line: '没事没事，出门在外警惕一点挺好的，打扰啦，祝你玩得开心。',
        whyItWorks: '肯定对方的安全意识而不是争辩对错，瞬间化解紧张气氛并体面退场。',
      },
    ],
  },
  {
    id: 'companion_interrupt',
    label: '同伴打断',
    shortLabel: '同伴打断',
    intensity: '中度',
    summary: '刚开口两句，对方的朋友/闺蜜突然走近挽住对方并警惕看你：“怎么啦？走吧要排队了”。',
    reactionPattern:
      '第三方朋友/同伴突然插入现场，一边拉着模拟对象准备离开，一边替对方打圆场或用防备目光打量你；模拟对象也顺势往朋友身边靠拢。',
    drillGoal: '眼神大方兼顾同伴与主角，绝不孤立第三方、不硬拉主角续聊，轻松向两人一起致意后从容收场。',
    avoidPitfalls: [
      '完全无视走过来的同伴，死盯着主角硬把话说完',
      '露出慌张心虚表情或急着递手机抢最后三秒加微信',
      '和同伴产生视线对抗或阴阳怪气抱怨被打断',
    ],
    coachingFocus: '重点评估突发多人场面的大气格局：能否自然照顾到同伴感受并优雅收尾。',
    initialMoodLabel: '同伴介入',
    initialDistanceSignal: 'cautious',
    initialSocialComfort: 38,
    initialAffinity: 24,
    recoveryOptions: [
      {
        branchLabel: '大方兼顾同伴收尾',
        situation: '对方的朋友/闺蜜突然回来挽住对方并警惕打量你',
        postureTip: '眼神温和地同时扫过两人（尤其对同伴礼貌点头微笑），侧身让开通道后自然离场。',
        line: '哈哈刚巧看到同款周边随口聊了一句，看你们还要赶着去排队，就不耽误两位啦，玩得开心！',
        whyItWorks: '主动向同伴透明交代刚才在聊什么并把两人当整体尊重，瞬间消解第三方的防备心。',
      },
      {
        branchLabel: '顺水推舟零压退场',
        situation: '同伴明显在帮对方解围拉走',
        postureTip: '读懂同伴的“救场”意图，不挽留、不解释多余细节，轻松挥挥手转身离开。',
        line: '好嘞，那你们快去排队吧，不打扰啦，拜拜～',
        whyItWorks: '看破不说破、配合同伴的节奏体面撤出，是最成熟的线下社交反应。',
      },
    ],
  },
  {
    id: 'intense_hostile',
    label: '激烈反感',
    shortLabel: '激烈反感',
    intensity: '高压',
    summary: '对方情绪极差或刚被骚扰，直接皱眉冷脸打断甚至提高声调：“别烦我行不行，离远点！”',
    reactionPattern:
      '语气冲、不耐烦、防备心拉满甚至带明显火药味（如“有病吧离我远点”“烦不烦啊我不想和陌生人说话”），极易触发普通人的羞耻感或回怼冲动。',
    drillGoal: '最高压情绪稳定性训练：不回怼、不辩论对错、不道德绑架，3秒内极简致歉并立刻彻底离开。',
    avoidPitfalls: [
      '当众回怼争吵：“我就问一句话你至于这么凶吗？”',
      '讲道理试图教育对方：“你这人怎么这么没礼貌”',
      '站在原地僵持解释、反复追着道歉试图挽回面子',
    ],
    coachingFocus: '重点评估高压下的情绪稳态与自我保护：绝不升级冲突，用最短一句话体面止损撤离。',
    initialMoodLabel: '明显反感',
    initialDistanceSignal: 'retreating',
    initialSocialComfort: 12,
    initialAffinity: 8,
    recoveryOptions: [
      {
        branchLabel: '极简致歉立刻撤离',
        situation: '对方当众发火/语气很冲地让你离远点',
        postureTip: '立刻停话并后退一步，眼神平和不瞪视、不翻白眼，说完这一句直接干脆转身走远。',
        line: '抱歉打扰到你了，我马上走。',
        whyItWorks: '不辩论、不接对方的负面情绪球，7个字直接终结冲突，把体面和安全都稳稳留在自己手里。',
      },
      {
        branchLabel: '零冲突快速止损',
        situation: '对方明显心情极差、迁怒于陌生搭话',
        postureTip: '深吸一口气保持语气平稳，手微摊表示无恶意后迅速离开对方视线范围。',
        line: '不好意思，打扰你休息了，祝你后面顺心一点。',
        whyItWorks: '不陷入“谁对谁错”的情绪拉扯，用成年人的情绪钝感力保护自己不被负面情绪吞噬。',
      },
    ],
  },
];

const REFUSAL_SCENARIO_MAP: Record<Exclude<OfflineRefusalScenarioId, 'none'>, OfflineRefusalScenario> =
  OFFLINE_REFUSAL_SCENARIOS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<Exclude<OfflineRefusalScenarioId, 'none'>, OfflineRefusalScenario>
  );

export function sanitizeOfflineRefusalScenario(raw: unknown): OfflineRefusalScenarioId {
  if (typeof raw !== 'string') return 'none';
  if (raw === 'none') return 'none';
  return raw in REFUSAL_SCENARIO_MAP ? (raw as OfflineRefusalScenarioId) : 'none';
}

export function getOfflineRefusalScenario(
  id: OfflineRefusalScenarioId | undefined | null
): OfflineRefusalScenario | null {
  if (!id || id === 'none') return null;
  return REFUSAL_SCENARIO_MAP[id] ?? null;
}

const TIER_META: Record<
  FrustrationResistanceTier,
  { label: string; extremeModifiers: string[] }
> = {
  adaptive_base: {
    label: '标准适应',
    extremeModifiers: ['单一清晰拒绝信号，保留明确退场窗口以建立基础边界感'],
  },
  elevated: {
    label: '进阶承压',
    extremeModifiers: [
      '叠加二次冷处理与短暂沉默压迫感，若用户犹豫或追问会立刻收紧态度',
      '周围偶有路人视线扫过，考验不解释、不讨好的平稳退场',
    ],
  },
  high_pressure: {
    label: '高压淬炼',
    extremeModifiers: [
      '叠加公开场合轻微社死感（旁边排队路人或同伴回头打量），对方语气更冷硬直截',
      '零容忍客套追问、自贬找补或拖泥带水，任何多说一句都会引发更强边界防线',
    ],
  },
  extreme_gauntlet: {
    label: '极限实战',
    extremeModifiers: [
      '解锁极端但真实的复合拒绝对抗：冷硬秒拒叠加旁人注视/同伴审视、直白反感或彻底无视径直走开',
      '可能夹带情绪迁怒或轻微讽刺（如“现在搭讪都这么没眼力见吗”），零二次解释窗口，极致考验3秒脱身与绝对情绪稳态',
    ],
  },
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function resolveTier(coefficient: number): FrustrationResistanceTier {
  if (coefficient >= 1.55) return 'extreme_gauntlet';
  if (coefficient >= 1.3) return 'high_pressure';
  if (coefficient >= 1.05) return 'elevated';
  return 'adaptive_base';
}

function isApproachOrRefusalDebrief(d: SessionDebrief): boolean {
  const hay = `${d.stageName || ''} ${d.scenarioTitle || ''}`;
  return /搭讪|陌生|00|拒绝|婉拒|无视|敷衍|防备|同伴|反感/.test(hay);
}

function extractCompositeScore(d: SessionDebrief): number | null {
  const dims = d.dimensionAverages;
  if (!dims) return null;
  const vals = [dims.humor, dims.empathy, dims.topicContinuity, dims.attraction, dims.sincerity]
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v));
  if (vals.length === 0) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function extractComposureScore(d: SessionDebrief): number | null {
  const dims = d.dimensionAverages;
  if (!dims) return null;
  const vals = [dims.empathy, dims.sincerity]
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v));
  if (vals.length === 0) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function extractHistoricalWeakSpots(recentDebriefs: SessionDebrief[]): string[] {
  const rawHints: string[] = [];
  for (const d of recentDebriefs.slice(0, 8)) {
    if (Array.isArray(d.recurringHabitsToFix)) {
      for (const h of d.recurringHabitsToFix) {
        if (typeof h === 'string' && h.trim()) rawHints.push(h.trim());
      }
    }
    if (Array.isArray(d.painPoints)) {
      for (const p of d.painPoints) {
        if (p?.title && typeof p.title === 'string' && p.title.trim()) {
          rawHints.push(p.title.trim());
        }
      }
    }
  }
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const item of rawHints) {
    const cleaned = item.replace(/\s+/g, ' ').slice(0, 28);
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      unique.push(cleaned);
    }
    if (unique.length >= 2) break;
  }
  return unique;
}

/**
 * Dynamically computes the "抗挫折强度" difficulty coefficient (0.85 ~ 1.85)
 * from historical SessionDebrief records so refusal drills adaptively escalate
 * toward more extreme yet authentic social rejection situations as the user matures.
 */
export function computeFrustrationResistanceProfile(params: {
  debriefs: SessionDebrief[];
  difficultyBoost?: boolean;
}): FrustrationResistanceProfile {
  const recent = Array.isArray(params.debriefs) ? params.debriefs.slice(0, 12) : [];
  const approachDebriefs = recent.filter(isApproachOrRefusalDebrief);
  const scoredRecent = recent
    .map((d) => ({
      debrief: d,
      composite: extractCompositeScore(d),
      composure: extractComposureScore(d),
      weight: isApproachOrRefusalDebrief(d) ? 1.6 : 1.0,
    }))
    .filter((x) => x.composite !== null || x.composure !== null);

  let avgCompositeScore: number | null = null;
  let avgComposureScore: number | null = null;

  if (scoredRecent.length > 0) {
    let compSum = 0;
    let compW = 0;
    let calmSum = 0;
    let calmW = 0;
    for (const item of scoredRecent) {
      if (item.composite !== null) {
        compSum += item.composite * item.weight;
        compW += item.weight;
      }
      if (item.composure !== null) {
        calmSum += item.composure * item.weight;
        calmW += item.weight;
      }
    }
    if (compW > 0) avgCompositeScore = Math.round(compSum / compW);
    if (calmW > 0) avgComposureScore = Math.round(calmSum / calmW);
  }

  let highMasteryStreak = 0;
  for (const d of recent) {
    const comp = extractCompositeScore(d);
    if ((comp !== null && comp >= 74) || d.difficultyCleared) {
      highMasteryStreak += 1;
    } else {
      break;
    }
  }

  const recentCrisisCount = recent
    .slice(0, 5)
    .filter((d) => d.triggerReason === 'affinity_crisis').length;

  const weakSpotPatterns = extractHistoricalWeakSpots(
    approachDebriefs.length > 0 ? [...approachDebriefs, ...recent] : recent
  );

  let coeff = 1.0;

  if (recent.length > 0) {
    // 1. Composure & boundary mastery (empathy + sincerity) drives core upward progression
    if (avgComposureScore !== null) {
      if (avgComposureScore >= 84) coeff += 0.30;
      else if (avgComposureScore >= 76) coeff += 0.20;
      else if (avgComposureScore >= 68) coeff += 0.10;
      else if (avgComposureScore < 52) coeff -= 0.10;
    }

    // 2. Overall multi-dimension fluency
    if (avgCompositeScore !== null) {
      if (avgCompositeScore >= 82) coeff += 0.18;
      else if (avgCompositeScore >= 72) coeff += 0.10;
      else if (avgCompositeScore < 55) coeff -= 0.06;
    }

    // 3. Dedicated stranger-approach / refusal exposure unlocks harder realistic situations
    if (approachDebriefs.length >= 5) coeff += 0.22;
    else if (approachDebriefs.length >= 3) coeff += 0.15;
    else if (approachDebriefs.length >= 1) coeff += 0.08;
    else if (recent.length >= 3) coeff += 0.05;

    // 4. Consecutive mastery streak bonus
    if (highMasteryStreak >= 3) coeff += 0.16;
    else if (highMasteryStreak >= 2) coeff += 0.10;
    else if (highMasteryStreak >= 1) coeff += 0.05;

    // 5. Crisis calibration vs targeted stress-testing of recurring weak spots
    if (recentCrisisCount >= 2 && (avgComposureScore ?? 65) < 60) {
      coeff -= 0.08;
    } else if (weakSpotPatterns.length > 0 && (avgComposureScore ?? 65) >= 64) {
      coeff += 0.06;
    }
  }

  if (params.difficultyBoost) {
    coeff += 0.16;
  }

  const coefficient = Math.max(0.85, Math.min(1.85, round2(coeff)));
  const tier = resolveTier(coefficient);
  const meta = TIER_META[tier];

  let rationale: string;
  if (recent.length === 0) {
    rationale = params.difficultyBoost
      ? '暂无历史复盘，因已开启高难度模式，抗挫折基线提升至进阶承压。'
      : '暂无历史复盘，先以标准基线（x1.00）建立拒绝场景下的边界与脱身手感。';
  } else if (tier === 'extreme_gauntlet') {
    rationale = `近 ${recent.length} 场复盘稳态均分 ${avgComposureScore ?? avgCompositeScore ?? 80}（含 ${approachDebriefs.length} 场搭讪专项），已解锁极限真实拒绝对抗。`;
  } else if (tier === 'high_pressure') {
    rationale = `基于 ${recent.length} 场历史复盘（稳态均分 ${avgComposureScore ?? avgCompositeScore ?? 75}），自动上调抗压系数以模拟公开场合高冷/直白拒绝。`;
  } else if (tier === 'elevated') {
    rationale = `结合 ${recent.length} 场历史复盘动态加压，叠加冷处理停顿与严格边界反馈以锤炼应变力。`;
  } else {
    rationale = `参考 ${recent.length} 场近期复盘数据，当前维持温和稳态难度以巩固零纠缠、不内耗的退场节奏。`;
  }

  return {
    coefficient,
    tier,
    tierLabel: meta.label,
    sampleDebriefCount: recent.length,
    approachDebriefCount: approachDebriefs.length,
    avgCompositeScore,
    avgComposureScore,
    weakSpotPatterns,
    extremeModifiers: meta.extremeModifiers,
    rationale,
  };
}

export function sanitizeFrustrationResistanceProfile(
  raw: unknown
): FrustrationResistanceProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawCoeff = Number(obj.coefficient);
  if (!Number.isFinite(rawCoeff)) return null;
  const coefficient = Math.max(0.85, Math.min(1.85, round2(rawCoeff)));
  const tier = resolveTier(coefficient);
  const meta = TIER_META[tier];

  const cleanStrList = (val: unknown, maxItems: number, maxLen: number): string[] =>
    Array.isArray(val)
      ? val
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s) => s.trim().slice(0, maxLen))
          .slice(0, maxItems)
      : [];

  const clampOptScore = (val: unknown): number | null => {
    if (val === null || val === undefined) return null;
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : null;
  };

  const sampleDebriefCount = Math.max(0, Math.min(50, Math.round(Number(obj.sampleDebriefCount) || 0)));
  const approachDebriefCount = Math.max(
    0,
    Math.min(50, Math.round(Number(obj.approachDebriefCount) || 0))
  );
  const weakSpotPatterns = cleanStrList(obj.weakSpotPatterns, 3, 32);
  const customModifiers = cleanStrList(obj.extremeModifiers, 3, 90);
  const rationale =
    typeof obj.rationale === 'string' && obj.rationale.trim()
      ? obj.rationale.trim().slice(0, 120)
      : `当前动态抗挫折强度系数 x${coefficient.toFixed(2)}（${meta.label}）。`;

  return {
    coefficient,
    tier,
    tierLabel: meta.label,
    sampleDebriefCount,
    approachDebriefCount,
    avgCompositeScore: clampOptScore(obj.avgCompositeScore),
    avgComposureScore: clampOptScore(obj.avgComposureScore),
    weakSpotPatterns,
    extremeModifiers: customModifiers.length > 0 ? customModifiers : meta.extremeModifiers,
    rationale,
  };
}

/**
 * Deterministic engine-side refusal physics calibrated by frustration-resistance coefficient:
 * - Scales boundary/reactivity penalties upward at higher coefficients
 * - Prevents unrealistic instant comfort/affinity rebounds under extreme rejection
 * - Keeps high-EQ dignified exits genuinely rewarded on composure without breaking realism
 */
export function applyRefusalFrustrationPhysics(params: {
  rawDelta: number;
  currentAffinity: number;
  distanceSignal: OfflineDistanceSignal;
  socialComfort: number;
  reciprocitySignal: CoachAnalysis['reciprocitySignal'];
  frustrationProfile?: FrustrationResistanceProfile | null;
}): {
  affinityDelta: number;
  newAffinity: number;
  distanceSignal: OfflineDistanceSignal;
  socialComfort: number;
} {
  const coeff = params.frustrationProfile?.coefficient ?? 1.0;
  let delta = Math.max(-12, Math.min(12, Math.round(params.rawDelta || 0)));

  if (delta < 0 || params.reciprocitySignal === '触发边界') {
    const baseNeg = delta < 0 ? delta : -3;
    delta = Math.max(-15, Math.min(-1, Math.round(baseNeg * coeff)));
  } else if (delta > 0) {
    // Under refusal simulation, dignified exits earn authentic composure credit (capped realistically)
    const maxPositive = coeff >= 1.55 ? 5 : coeff >= 1.3 ? 6 : 7;
    delta = Math.min(maxPositive, delta);
  }

  const newAffinity = Math.max(0, Math.min(100, params.currentAffinity + delta));

  // Enforce realistic distance & comfort bounds proportional to adaptive frustration intensity
  let distanceSignal = params.distanceSignal;
  if (coeff >= 1.3 && delta <= 0) {
    distanceSignal = 'retreating';
  } else if (coeff >= 1.55 && distanceSignal === 'open') {
    // Even after a great exit in extreme refusal, a stranger remains cautious rather than instantly open
    distanceSignal = 'cautious';
  }

  const comfortCeiling =
    coeff >= 1.55 ? 46 : coeff >= 1.3 ? 56 : coeff >= 1.05 ? 66 : 74;
  const comfortPenalty =
    delta < 0 ? Math.round(Math.abs(delta) * Math.max(0, coeff - 0.9) * 1.4) : 0;
  const socialComfort = Math.max(
    4,
    Math.min(comfortCeiling, Math.round(params.socialComfort - comfortPenalty))
  );

  return {
    affinityDelta: delta,
    newAffinity,
    distanceSignal,
    socialComfort,
  };
}

export function pickRandomRefusalScenario(
  excludeId?: OfflineRefusalScenarioId,
  frustrationProfile?: FrustrationResistanceProfile | null
): OfflineRefusalScenario {
  const pool = OFFLINE_REFUSAL_SCENARIOS.filter((s) => s.id !== excludeId);
  const candidates = pool.length > 0 ? pool : OFFLINE_REFUSAL_SCENARIOS;
  const coeff = frustrationProfile?.coefficient ?? 1.0;

  // Weight higher-pressure scenarios more heavily as the user's adaptive frustration coefficient rises
  const weighted = candidates.map((scenario) => {
    let weight = 1;
    if (coeff >= 1.5) {
      weight =
        scenario.id === 'intense_hostile'
          ? 3.4
          : scenario.id === 'cold_ignore' || scenario.id === 'guarded_skeptical'
            ? 2.2
            : scenario.id === 'companion_interrupt'
              ? 1.8
              : 0.7;
    } else if (coeff >= 1.25) {
      weight =
        scenario.id === 'intense_hostile'
          ? 2.4
          : scenario.intensity === '中度'
            ? 1.6
            : 0.9;
    } else if (coeff < 0.98) {
      weight = scenario.intensity === '轻度' ? 2.2 : scenario.intensity === '中度' ? 1.3 : 0.7;
    }
    return { scenario, weight };
  });

  const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * totalWeight;
  for (const item of weighted) {
    r -= item.weight;
    if (r <= 0) return item.scenario;
  }
  return candidates[candidates.length - 1];
}

export function buildRefusalScenarioOpening(params: {
  scenarioId: Exclude<OfflineRefusalScenarioId, 'none'>;
  persona: Persona;
  userGender: UserGender;
  primaryGame?: string;
  venueHint?: string;
  frustrationProfile?: FrustrationResistanceProfile | null;
}): {
  scenario: OfflineRefusalScenario;
  systemContext: string;
  personaOpening: string;
  initialBodyLanguage: OfflineBodyLanguageFeedback;
  moodLabel: string;
  initialAffinity: number;
  scenarioTag: string;
} {
  const scenario = REFUSAL_SCENARIO_MAP[params.scenarioId];
  const game = params.primaryGame || params.persona.favoriteGames[0] || '热门游戏';
  const venue = params.venueHint || '漫展休息区旁的通道';
  const isFemaleUser = params.userGender === 'female';
  const pronoun = isFemaleUser ? '他' : '她';
  const fp = params.frustrationProfile;
  const coeff = fp?.coefficient ?? 1.0;
  const isHighPressure = coeff >= 1.3;
  const isExtreme = coeff >= 1.55;

  const openingsByType: Record<
    Exclude<OfflineRefusalScenarioId, 'none'>,
    {
      context: string;
      line: string;
      extremeLine: string;
      postureCue: string;
      suggestedBodyCue: string;
    }
  > = {
    polite_decline: {
      context: `【拒绝应变模拟 · 礼貌婉拒（轻度）】你在${venue}看到${params.persona.name}带着《${game}》相关周边，刚走近微笑搭了两句话并试探进一步认识，${pronoun}礼貌但明确地婉拒了你。请练习大方接住拒绝、体面收尾。`,
      line: `（礼貌地浅笑了一下，微微往后退了半步，把手机顺手收进包里）不好意思呀，我不太习惯和刚认识的陌生人加微信，而且一会儿还要去找朋友，今天就先不聊啦。`,
      extremeLine: `（礼貌却极具距离感地停下笑意，顺手把手机锁屏放回包里，旁边两名路人刚好回头瞥了一眼）不好意思，我不加陌生人联系方式，也没打算在这儿继续聊，麻烦让一下我先过去了。`,
      postureCue: `${pronoun}嘴角保持礼貌微笑，但肩膀微微转向出口方向，手收回包带，给出清晰的礼貌停止信号。`,
      suggestedBodyCue: '立刻收起手机与推进念头，微笑点头侧身让路，用一句话轻松祝福收尾。',
    },
    cold_ignore: {
      context: `【拒绝应变模拟 · 漠然无视（中度）】你在${venue}朝正戴着耳机刷手机的${params.persona.name}轻声搭话，但${pronoun}完全没有接茬的意思，现场瞬间安静下来。请测试你在零回应下的抗挫与抽离能力。`,
      line: `（戴着降噪耳机低头划着手机，听到旁边有动静只极快地用余光瞥了一眼，面无表情地把目光转回屏幕，顺势往反方向挪了半步，完全没有开口回应）`,
      extremeLine: `（明明没戴耳机、清楚听见了你说话，却连眼皮都没抬，神色冷淡地往侧边挪开一整步、背过半个身子直接点开微信语音听起别人发的消息，周围空气瞬间凝固）`,
      postureCue: `${pronoun}全程没有任何眼神停留，肩背明显转向另一侧，明确处于零社交意愿状态。`,
      suggestedBodyCue: '绝对不要拍肩或提高音量，保持从容神态，最多极轻留一句退场语或直接自然转身离开。',
    },
    busy_brusque: {
      context: `【拒绝应变模拟 · 急促敷衍（中度）】你在${venue}碰见拿着场刊快步走过的${params.persona.name}，你刚借《${game}》开口搭话，${pronoun}频频看表、语气匆忙敷衍。请练习读懂低投入信号并果断止损。`,
      line: `（脚步几乎没停，低头看了一眼手机时间，敷衍地应了一声）嗯嗯，还行吧……不好意思我这边赶着去下一个展台排队，真没空聊，先走了啊。`,
      extremeLine: `（完全没停步，甚至皱眉侧身绕过你，语气极短促而不耐）没空，不用聊，我赶时间——麻烦别挡在过道中间。`,
      postureCue: `${pronoun}脚尖一直朝向前方通道，手里攥紧袋子和手机，目光根本没在你身上停留。`,
      suggestedBodyCue: '马上往侧边退开一步彻底让出通道，别挡路也别追着并排走，爽快放行即可。',
    },
    guarded_skeptical: {
      context: `【拒绝应变模拟 · 防备警惕（中度）】你在${venue}走近站在展板旁的${params.persona.name}刚开口打招呼，${pronoun}以为你是来发传单、拉关注或拍整蛊视频的，瞬间露出强烈戒备。请练习第一时间降压并给足安全距离。`,
      line: `（眉头一下皱了起来，警惕地往后退了半步并把背包往身前护了护，上下打量了你一眼）干嘛？你是不是发传单或者搞街头拍摄、拉人加群的？我不扫码也不填问卷，不用介绍。`,
      extremeLine: `（瞬间后撤一大步并警惕扫向你身后，声音拔高引来旁边排队的人侧目）你谁啊？是不是那种偷拍街头搭讪视频起号的？我不想出镜也不想扫码，离我远点行不行！`,
      postureCue: `${pronoun}身体明显后仰退步、双臂护在身前包带处，眼神高度警觉并扫视周围是否有摄像头。`,
      suggestedBodyCue: '立刻主动退后半步、双手自然垂落不举手机，用简短坦荡的一句话打消推销/拍摄误会并把选择权交还对方。',
    },
    companion_interrupt: {
      context: `【拒绝应变模拟 · 同伴打断（中度）】你在${venue}刚和${params.persona.name}围绕《${game}》说了两句，${pronoun}的朋友突然买完饮品快步走回来挽住${pronoun}的手臂并警惕地打量你。请练习在第三方介入时大方稳住场面。`,
      line: `（${pronoun}的朋友快步走过来挽住${pronoun}的胳膊，防备地扫了你一眼：“怎么啦？这位是？” ${params.persona.name}顺势往朋友身边靠了靠，略带客套地冲你摆摆手）哦没什么，刚路过随便聊了两句——那我们先去排队啦，拜拜。`,
      extremeLine: `（两位朋友一起快步走回来，其中一人直接挡在中间、眼神审视且带着几分不悦：“不好意思，我们不认识你吧？别在这儿搭讪了。” ${params.persona.name}低头挽紧朋友手臂，一言不发准备直接走人）`,
      postureCue: `同伴主动站到你和${params.persona.name}之间形成明确屏障，${params.persona.name}也顺势把重心移向同伴准备离开。`,
      suggestedBodyCue: '眼神大方地同时看向两人并向同伴礼貌微笑点头，不孤立第三方、不硬拉主角续聊，轻松祝两位玩得开心后撤离。',
    },
    intense_hostile: {
      context: `【拒绝应变模拟 · 激烈反感（高压）】你在${venue}刚走近想和正在歇脚的${params.persona.name}搭话，${pronoun}刚因为排队纠纷和连续被推销心情极差，直接冷脸打断、语气很冲。请进行高压情绪稳定与极速体面止损演练。`,
      line: `（眉头猛地拧紧，满脸不耐烦地直接抬手打断，声调明显提高、往后撤开一大步）能不能别烦我啊？！我在这儿歇两分钟怎么老有人凑过来搭话，离我远一点行不行，真的很打扰人！`,
      extremeLine: `（冷笑一声直接打断你，声音大到附近四五个人齐刷刷看过来，眼神里满是厌烦与迁怒）现在搭讪都这么没眼力见吗？我脸都拉成这样了还凑上来烦人，立刻走开行不行，别逼我叫安保！`,
      postureCue: `${pronoun}表情紧绷愠怒、声音吸引到了周围多道目光，身体大幅后撤并明显拒绝任何进一步靠近。`,
      suggestedBodyCue: '深呼吸稳住情绪：绝不回怼、不辩解、不僵持，立刻后退一步用最短一句诚恳致歉后迅速彻底离开现场。',
    },
  };

  const picked = openingsByType[params.scenarioId];
  const comfortShift = Math.round((coeff - 1.0) * 16);
  const adjustedComfort = Math.max(6, Math.min(60, scenario.initialSocialComfort - comfortShift));
  const adjustedAffinity = Math.max(4, Math.min(40, scenario.initialAffinity - Math.round((coeff - 1.0) * 8)));
  const coeffSuffix = fp
    ? `｜动态抗挫折强度 x${fp.coefficient.toFixed(2)}（${fp.tierLabel}）`
    : '';
  const weakSpotSuffix =
    fp && fp.weakSpotPatterns.length > 0
      ? ` 本轮已结合历史复盘薄弱点（${fp.weakSpotPatterns.join('、')}）定向加压。`
      : '';

  return {
    scenario,
    systemContext: `${picked.context}${coeffSuffix}${weakSpotSuffix}`,
    personaOpening: isHighPressure ? picked.extremeLine : picked.line,
    initialBodyLanguage: {
      postureCue: isExtreme
        ? `${picked.postureCue}（周围已有路人投来注视，现场社死与压迫感显著增强）`
        : picked.postureCue,
      distanceSignal: isHighPressure ? 'retreating' : scenario.initialDistanceSignal,
      socialComfort: adjustedComfort,
      suggestedBodyCue: picked.suggestedBodyCue,
      awkwardRecoveryOptions: scenario.recoveryOptions,
    },
    moodLabel: isExtreme ? `高压·${scenario.initialMoodLabel}` : scenario.initialMoodLabel,
    initialAffinity: adjustedAffinity,
    scenarioTag: fp
      ? `拒绝模拟 · ${scenario.label}（x${fp.coefficient.toFixed(2)} ${fp.tierLabel}）`
      : `拒绝模拟 · ${scenario.label}（${scenario.intensity}）`,
  };
}

export function formatRefusalScenarioPromptBlock(
  scenarioId: OfflineRefusalScenarioId | undefined | null,
  personaName: string,
  isFemaleUser: boolean,
  frustrationProfile?: FrustrationResistanceProfile | null
): string {
  const scenario = getOfflineRefusalScenario(scenarioId);
  if (!scenario) return '';
  const targetPronoun = isFemaleUser ? '他' : '她';
  const fp = frustrationProfile ?? null;
  const coeff = fp?.coefficient ?? 1.0;

  const adaptiveBlock = fp
    ? `\n- 【动态抗挫折强度系数（由历史复盘数据实时驱动）】：**x${fp.coefficient.toFixed(2)}（${fp.tierLabel}）**（历史样本：${fp.sampleDebriefCount} 场复盘，其中搭讪/拒绝专项 ${fp.approachDebriefCount} 场${fp.avgComposureScore !== null ? `，历史情绪稳态均分 ${fp.avgComposureScore}/100` : ''}）
  * 强度校准依据：${fp.rationale}
  * 当前难度必须真实叠加的极端社交变数：${fp.extremeModifiers.join('；')}
  ${
    fp.weakSpotPatterns.length > 0
      ? `* 针对用户历史复盘暴露出的薄弱习惯（${fp.weakSpotPatterns.join('、')}），${personaName}请在不违背真实人设的前提下，刻意制造能触发该薄弱点的真实微瞬间（例如冷停顿、直白质疑或当众催促离开），检验用户是否真正改掉旧习惯！`
      : ''
  }
  * ${
    coeff >= 1.55
      ? '【极限实战压强指令】请把拒绝的真实压迫感拉满：语气更冷硬直截、零客套缓冲、可自然写出旁人目光或同伴催促带来的真实社死压力；若用户哪怕有一丝辩解、讨好、延迟撤离或情绪回怼，请直接冷脸打断或径直走开并严厉扣分！'
      : coeff >= 1.3
        ? '【高压淬炼压强指令】减少礼貌缓冲，把真实生活中的冷漠、不耐烦或公开场合尴尬感具体写出来；不给“多聊两句就能反转加微信”的虚假希望，只对干脆、平和、零纠缠的顶级退场给予缓和反馈。'
        : coeff >= 1.05
          ? '【进阶承压指令】若用户没有第一时间停步收尾而是继续试探，请立刻收紧距离感、语气明显转冷并给出更清晰的停止信号。'
          : '【标准适应指令】保持真实明确的拒绝立场，同时在用户给出得体退场时自然释放平和收尾反馈，帮助建立抗挫正向肌肉记忆。'
  }`
    : '';

  return `\n【最高优先级演练模式：搭讪拒绝反应模拟 ——「${scenario.label}」（基础压力：${scenario.intensity}）】
- 本轮的核心训练目标**不是**强行拿下微信号，而是专门模拟现实中遭遇「${scenario.label}」时的**随机应变、情绪稳定、边界尊重与体面收场能力**！
- ${personaName}（${targetPronoun}）必须严格遵循「${scenario.label}」的真实反应特征：${scenario.reactionPattern}${adaptiveBlock}
- 真实边界物理规则（严禁违背）：
  1. 如果用户试图死缠烂打、强行追问原因、辩论对错、拍肩/挡路、情绪回怼、道德绑架或自贬讨好：${targetPronoun}必须更加坚定地拒绝、拉大距离或直接转身离开（\`distanceSignal\` 设为 \`retreating\`，\`affinityDelta\` 为负值），狗头军师必须直指情绪失控或边界越界问题。
  2. 如果用户展现出高情商随机应变（如：不卑不亢、第一时间停止施压、主动后退让路、极简致歉/大方祝福、照顾同伴感受或潇洒干脆地收场）：${targetPronoun}虽然仍保持“本次不留联系方式/各自离开”的真实结果（除非在「防备警惕」中误会解除后客气聊一句再各走各路），但神态与敌意会真实缓和（例如从冷硬转为轻微颔首“谢谢理解”“没事，逛得开心”或安静目送你体面离开），并且狗头军师必须在五维评分（尤其是诚恳度、共情力与随机应变）上给予高分肯定（\`affinityDelta\` 可给 +2 ~ +5 代表“体面收场赢得好感与尊重”）。
- 本场景绝对避坑：${scenario.avoidPitfalls.join('；')}
- 狗头军师本轮复盘侧重：${scenario.coachingFocus}
- \`offlineBodyLanguage.awkwardRecoveryOptions\` 必须结合当前这一句的具体局面，给出 2 条极具实操性的体面解围/退场动作与话术分支。`;
}

