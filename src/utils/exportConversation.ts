import { getGoalLabelForGender } from '../data/presets';
import { buildPrivacySafeProfile, sanitizeTextForPrivacy } from './privacyGuard';
import type {
  ChatMessage,
  CoachDimensionScores,
  Persona,
  PracticeNote,
  ScenarioScript,
  TrainingStage,
  UserProfile,
} from '../types/training';

export interface ConversationExportParams {
  userProfile: UserProfile;
  persona: Persona;
  stage: TrainingStage;
  messages: ChatMessage[];
  affinity: number;
  currentMood: string;
  activeScript: ScenarioScript | null;
  scenarioTag: string | null;
  includeCoachNotes?: boolean;
  anonymize?: boolean;
  practiceNotes?: PracticeNote[];
}

function formatDateTag(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}${m}${d}-${hh}${mm}`;
}

function formatReadableTime(date = new Date()): string {
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function sanitizeFileSegment(raw: string): string {
  return raw
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function computeAverageDimensions(messages: ChatMessage[]): {
  count: number;
  average: CoachDimensionScores | null;
  latest: CoachDimensionScores | null;
} {
  const list = messages
    .map((m) => m.coachAnalysis?.dimensionScores)
    .filter((d): d is CoachDimensionScores => Boolean(d));

  if (list.length === 0) {
    return { count: 0, average: null, latest: null };
  }

  const sum = list.reduce(
    (acc, cur) => ({
      humor: acc.humor + cur.humor,
      empathy: acc.empathy + cur.empathy,
      topicContinuity: acc.topicContinuity + cur.topicContinuity,
      attraction: acc.attraction + cur.attraction,
      sincerity: acc.sincerity + cur.sincerity,
    }),
    { humor: 0, empathy: 0, topicContinuity: 0, attraction: 0, sincerity: 0 }
  );

  return {
    count: list.length,
    average: {
      humor: Math.round(sum.humor / list.length),
      empathy: Math.round(sum.empathy / list.length),
      topicContinuity: Math.round(sum.topicContinuity / list.length),
      attraction: Math.round(sum.attraction / list.length),
      sincerity: Math.round(sum.sincerity / list.length),
    },
    latest: list[list.length - 1],
  };
}

export function buildConversationMarkdown(params: ConversationExportParams): string {
  const {
    userProfile,
    persona,
    stage,
    messages,
    affinity,
    currentMood,
    activeScript,
    scenarioTag,
    includeCoachNotes = true,
    anonymize = false,
    practiceNotes = [],
  } = params;

  const safeProfile = buildPrivacySafeProfile(userProfile, anonymize);
  const exportedAt = formatReadableTime();
  const userTurnCount = messages.filter((m) => m.role === 'user').length;
  const userName = anonymize ? '我' : safeProfile.nickname?.trim() || '我';
  const cityDisplay = anonymize ? '城市已匿名' : safeProfile.city || '未填城市';
  const dimStats = computeAverageDimensions(messages);

  const lines: string[] = [
    `# 同频演练室 · 对话演练复盘记录`,
    '',
    `> 导出时间：${exportedAt} · 演练模式：${activeScript ? `情景剧本「${activeScript.title}」` : scenarioTag || '自由演练'}${anonymize ? ' · 已匿名脱敏' : ''}`,
    '',
    '## 一、演练档案与当前进度',
    '',
    `- **学员信息**：${anonymize ? '匿名学员' : userName}（${safeProfile.gender === 'female' ? '女 · 女生版' : '男 · 男生版'} · ${cityDisplay} · ${safeProfile.mbti || 'MBTI 未填'} · 目标：${getGoalLabelForGender(safeProfile.relationshipGoal, safeProfile.gender)}）`,
    `- **演练对象**：${persona.name}（${persona.age}岁 · ${persona.occupation} · ${persona.mbti} · 难度：${persona.difficulty}）`,
    `- **对方常玩游戏**：${persona.favoriteGames.length > 0 ? persona.favoriteGames.join(' / ') : '未填写'}`,
    `- **训练阶段**：0${stage.order}. ${stage.name}`,
    `- **阶段目标**：${stage.objective}`,
    `- **当前进展**：好感度 **${affinity}/100** · 对方状态：${currentMood} · 已进行 **${userTurnCount}** 轮有效互动`,
  ];

  if (activeScript) {
    lines.push(`- **剧本场景**：${activeScript.location}（${activeScript.atmosphere}）`);
    lines.push(`- **剧本演练重点**：${activeScript.coachingTip}`);
  }

  lines.push('');

  if (includeCoachNotes && dimStats.average && dimStats.latest) {
    lines.push('## 二、五维沟通表现汇总');
    lines.push('');
    lines.push('| 评估维度 | 本轮最新得分 | 会话平均得分 |');
    lines.push('| --- | ---: | ---: |');
    lines.push(`| 幽默感 | ${dimStats.latest.humor} | ${dimStats.average.humor} |`);
    lines.push(`| 共情力 | ${dimStats.latest.empathy} | ${dimStats.average.empathy} |`);
    lines.push(`| 话题延续度 | ${dimStats.latest.topicContinuity} | ${dimStats.average.topicContinuity} |`);
    lines.push(`| 吸引力 | ${dimStats.latest.attraction} | ${dimStats.average.attraction} |`);
    lines.push(`| 诚恳度 | ${dimStats.latest.sincerity} | ${dimStats.average.sincerity} |`);
    lines.push('');
  }

  lines.push(includeCoachNotes && dimStats.average ? '## 三、对话逐字稿与复盘笔记' : '## 二、对话逐字稿');
  lines.push('');

  let turnIndex = 0;

  for (const msg of messages) {
    if (msg.role === 'system') {
      if (msg.twistEvent) {
        lines.push(`### [突发事件卡 · ${msg.timestamp}] ${msg.twistEvent.title}（${msg.twistEvent.category}）`);
        lines.push('');
        lines.push(`> ${msg.twistEvent.description}`);
        lines.push(`> 考验要点：${msg.twistEvent.challengeGoal}`);
        lines.push('');
      } else {
        lines.push(`> **[场景背景 · ${msg.timestamp}]** ${msg.text}`);
        lines.push('');
      }
      continue;
    }

    if (msg.role === 'user') {
      turnIndex += 1;
      lines.push(`### 第 ${turnIndex} 轮 · ${userName}（${msg.timestamp}）`);
      lines.push('');
      lines.push(msg.text);
      lines.push('');
      continue;
    }

    // Persona message
    const metaParts: string[] = [msg.timestamp];
    if (msg.moodLabel) metaParts.push(`状态：${msg.moodLabel}`);
    if (typeof msg.affinityDelta === 'number' && msg.affinityDelta !== 0) {
      metaParts.push(`好感 ${msg.affinityDelta > 0 ? `+${msg.affinityDelta}` : msg.affinityDelta}`);
    }

    lines.push(`**${persona.name}**（${metaParts.join(' · ')}）：`);
    lines.push('');
    lines.push(msg.text);
    lines.push('');

    if (includeCoachNotes && msg.innerThought) {
      lines.push(`> **对方内心 OS**：${msg.innerThought}`);
      lines.push('');
    }

    if (includeCoachNotes && msg.coachAnalysis) {
      const c = msg.coachAnalysis;
      const d = c.dimensionScores;
      lines.push(`#### 狗头军师即时点评（互惠信号：${c.reciprocitySignal}）`);
      lines.push('');
      lines.push(
        `- **五维得分**：幽默感 ${d.humor} · 共情力 ${d.empathy} · 话题延续度 ${d.topicContinuity} · 吸引力 ${d.attraction} · 诚恳度 ${d.sincerity}`
      );
      lines.push(`- **情绪反馈**：${c.empathyCheck}`);
      lines.push(`- **本句亮点**：${c.highlight}`);
      lines.push(`- **最值得改的点**：${c.mainFix}`);

      if (c.factsVsAssumptions.knownFacts.length > 0) {
        lines.push(`- **已知事实**：${c.factsVsAssumptions.knownFacts.join('；')}`);
      }
      if (c.factsVsAssumptions.reasonableInference.length > 0) {
        lines.push(`- **合理推测**：${c.factsVsAssumptions.reasonableInference.join('；')}`);
      }
      if (c.factsVsAssumptions.keyUnknowns.length > 0) {
        lines.push(`- **关键未知**：${c.factsVsAssumptions.keyUnknowns.join('；')}`);
      }

      if (c.betterReplyOptions.length > 0) {
        lines.push('- **更优示范表达**：');
        for (const opt of c.betterReplyOptions) {
          lines.push(`  - **[${opt.style}]** “${opt.text}” — 有效原因：${opt.whyItWorks}；后续分支：${opt.riskAndBranch}`);
        }
      }

      lines.push(`- **下一句行动建议**：${c.nextWindowAdvice}`);
      if (c.citedSkillDocs.length > 0) {
        lines.push(`- **引用基础包**：${c.citedSkillDocs.join(' · ')}`);
      }
      lines.push('');
    }

    lines.push('---');
    lines.push('');
  }

  if (practiceNotes.length > 0) {
    lines.push(
      includeCoachNotes && dimStats.average
        ? '## 四、我的演练笔记与复盘批注'
        : '## 三、我的演练笔记与复盘批注'
    );
    lines.push('');
    for (const note of practiceNotes) {
      const turnLabel = note.turnIndex > 0 ? `第 ${note.turnIndex} 轮` : '开场阶段';
      const timeStr = new Date(note.createdAt).toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      lines.push(`- **[${note.category} · ${turnLabel} · ${timeStr}]** ${note.content}`);
      if (note.linkedMessageText) {
        lines.push(
          `  > 引用 ${note.linkedMessageSpeaker || '对话'}：“${note.linkedMessageText}”`
        );
      }
    }
    lines.push('');
  }

  const output = lines.join('\n').trimEnd() + '\n';
  return anonymize ? sanitizeTextForPrivacy(output) : output;
}

export function buildConversationPlainText(params: ConversationExportParams): string {
  const {
    userProfile,
    persona,
    stage,
    messages,
    affinity,
    currentMood,
    activeScript,
    scenarioTag,
    includeCoachNotes = true,
    anonymize = false,
    practiceNotes = [],
  } = params;

  const safeProfile = buildPrivacySafeProfile(userProfile, anonymize);
  const exportedAt = formatReadableTime();
  const userTurnCount = messages.filter((m) => m.role === 'user').length;
  const userName = anonymize ? '我' : safeProfile.nickname?.trim() || '我';
  const cityDisplay = anonymize ? '城市已匿名' : safeProfile.city || '未填城市';
  const dimStats = computeAverageDimensions(messages);

  const lines: string[] = [
    '============================================================',
    '同频演练室 · 对话演练复盘记录',
    '============================================================',
    `导出时间：${exportedAt}${anonymize ? '（已匿名脱敏）' : ''}`,
    `演练模式：${activeScript ? `情景剧本「${activeScript.title}」` : scenarioTag || '自由演练'}`,
    `学员信息：${anonymize ? '匿名学员' : userName}（${safeProfile.gender === 'female' ? '女 · 女生版' : '男 · 男生版'} · ${cityDisplay} · ${safeProfile.mbti || 'MBTI 未填'} · 目标：${getGoalLabelForGender(safeProfile.relationshipGoal, safeProfile.gender)}）`,
    `演练对象：${persona.name}（${persona.age}岁 · ${persona.occupation} · ${persona.mbti} · 难度：${persona.difficulty}）`,
    `常玩游戏：${persona.favoriteGames.length > 0 ? persona.favoriteGames.join(' / ') : '未填写'}`,
    `训练阶段：0${stage.order}. ${stage.name}`,
    `阶段目标：${stage.objective}`,
    `当前进展：好感度 ${affinity}/100 · 对方状态：${currentMood} · 已进行 ${userTurnCount} 轮有效互动`,
  ];

  if (activeScript) {
    lines.push(`剧本场景：${activeScript.location}（${activeScript.atmosphere}）`);
    lines.push(`演练重点：${activeScript.coachingTip}`);
  }

  if (includeCoachNotes && dimStats.average && dimStats.latest) {
    lines.push('');
    lines.push('------------------------------------------------------------');
    lines.push('五维沟通表现汇总（最新 / 平均）');
    lines.push('------------------------------------------------------------');
    lines.push(`  幽默感：    ${dimStats.latest.humor} / ${dimStats.average.humor}`);
    lines.push(`  共情力：    ${dimStats.latest.empathy} / ${dimStats.average.empathy}`);
    lines.push(`  话题延续度：${dimStats.latest.topicContinuity} / ${dimStats.average.topicContinuity}`);
    lines.push(`  吸引力：    ${dimStats.latest.attraction} / ${dimStats.average.attraction}`);
    lines.push(`  诚恳度：    ${dimStats.latest.sincerity} / ${dimStats.average.sincerity}`);
  }

  lines.push('');
  lines.push('------------------------------------------------------------');
  lines.push(includeCoachNotes ? '对话逐字稿与复盘笔记' : '对话逐字稿');
  lines.push('------------------------------------------------------------');
  lines.push('');

  let turnIndex = 0;

  for (const msg of messages) {
    if (msg.role === 'system') {
      if (msg.twistEvent) {
        lines.push(`[突发事件卡 ${msg.timestamp}] ${msg.twistEvent.title}（${msg.twistEvent.category}）`);
        lines.push(`  事件说明：${msg.twistEvent.description}`);
        lines.push(`  考验要点：${msg.twistEvent.challengeGoal}`);
        lines.push('');
      } else {
        lines.push(`[场景背景 ${msg.timestamp}] ${msg.text}`);
        lines.push('');
      }
      continue;
    }

    if (msg.role === 'user') {
      turnIndex += 1;
      lines.push(`[第 ${turnIndex} 轮 | ${msg.timestamp}] ${userName}：`);
      lines.push(`  ${msg.text}`);
      lines.push('');
      continue;
    }

    const metaParts: string[] = [msg.timestamp];
    if (msg.moodLabel) metaParts.push(`状态：${msg.moodLabel}`);
    if (typeof msg.affinityDelta === 'number' && msg.affinityDelta !== 0) {
      metaParts.push(`好感 ${msg.affinityDelta > 0 ? `+${msg.affinityDelta}` : msg.affinityDelta}`);
    }

    lines.push(`[${metaParts.join(' · ')}] ${persona.name}：`);
    lines.push(`  ${msg.text}`);

    if (includeCoachNotes && msg.innerThought) {
      lines.push(`  (对方内心OS) ${msg.innerThought}`);
    }

    if (includeCoachNotes && msg.coachAnalysis) {
      const c = msg.coachAnalysis;
      const d = c.dimensionScores;
      lines.push('');
      lines.push(`  [狗头军师点评 · ${c.reciprocitySignal}]`);
      lines.push(
        `  - 五维得分：幽默感 ${d.humor} / 共情力 ${d.empathy} / 话题延续度 ${d.topicContinuity} / 吸引力 ${d.attraction} / 诚恳度 ${d.sincerity}`
      );
      lines.push(`  - 情绪反馈：${c.empathyCheck}`);
      lines.push(`  - 本句亮点：${c.highlight}`);
      lines.push(`  - 最值得改：${c.mainFix}`);
      if (c.factsVsAssumptions.knownFacts.length > 0) {
        lines.push(`  - 已知事实：${c.factsVsAssumptions.knownFacts.join('；')}`);
      }
      if (c.factsVsAssumptions.reasonableInference.length > 0) {
        lines.push(`  - 合理推测：${c.factsVsAssumptions.reasonableInference.join('；')}`);
      }
      if (c.factsVsAssumptions.keyUnknowns.length > 0) {
        lines.push(`  - 关键未知：${c.factsVsAssumptions.keyUnknowns.join('；')}`);
      }
      if (c.betterReplyOptions.length > 0) {
        lines.push('  - 更优示范表达：');
        for (const opt of c.betterReplyOptions) {
          lines.push(`    * [${opt.style}] "${opt.text}"`);
          lines.push(`      原因：${opt.whyItWorks} | 后续分支：${opt.riskAndBranch}`);
        }
      }
      lines.push(`  - 下句建议：${c.nextWindowAdvice}`);
    }

    lines.push('');
    lines.push('............................................................');
    lines.push('');
  }

  if (practiceNotes.length > 0) {
    lines.push('------------------------------------------------------------');
    lines.push(`我的演练笔记与复盘批注（共 ${practiceNotes.length} 条）`);
    lines.push('------------------------------------------------------------');
    for (const note of practiceNotes) {
      const turnLabel = note.turnIndex > 0 ? `第 ${note.turnIndex} 轮` : '开场阶段';
      lines.push(`[${note.category} | ${turnLabel}] ${note.content}`);
      if (note.linkedMessageText) {
        lines.push(`  (引用 ${note.linkedMessageSpeaker || '对话'}) "${note.linkedMessageText}"`);
      }
    }
    lines.push('');
  }

  const output = lines.join('\n').trimEnd() + '\n';
  return anonymize ? sanitizeTextForPrivacy(output) : output;
}

export function exportConversationAsMarkdown(params: ConversationExportParams): string {
  const content = buildConversationMarkdown(params);
  const personaPart = sanitizeFileSegment(params.persona.name) || '对话对象';
  const stagePart = sanitizeFileSegment(params.activeScript?.shortTitle || params.stage.shortName);
  const filename = `同频演练室-${personaPart}-${stagePart}-${formatDateTag()}.md`;
  const blob = new Blob(['\uFEFF', content], { type: 'text/markdown;charset=utf-8' });
  triggerBlobDownload(blob, filename);
  return filename;
}

export function exportConversationAsText(params: ConversationExportParams): string {
  const content = buildConversationPlainText(params);
  const personaPart = sanitizeFileSegment(params.persona.name) || '对话对象';
  const stagePart = sanitizeFileSegment(params.activeScript?.shortTitle || params.stage.shortName);
  const filename = `同频演练室-${personaPart}-${stagePart}-${formatDateTag()}.txt`;
  const blob = new Blob(['\uFEFF', content], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, filename);
  return filename;
}
