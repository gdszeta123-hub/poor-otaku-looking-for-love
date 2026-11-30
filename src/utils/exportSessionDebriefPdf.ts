import { jsPDF } from 'jspdf';
import { getGoalLabelForGender } from '../data/presets';
import { buildPrivacySafeProfile, sanitizeTextForPrivacy } from './privacyGuard';
import type {
  ChatMessage,
  CoachDimensionScores,
  Persona,
  SessionDebrief,
  UserProfile,
} from '../types/training';

export interface ExportSessionDebriefPdfParams {
  debrief: SessionDebrief;
  messages: ChatMessage[];
  userProfile: UserProfile;
  persona?: Persona;
  anonymize?: boolean;
}

const PAGE_WIDTH = 1240;
const PAGE_HEIGHT = 1754;
const MARGIN_X = 84;
const MARGIN_TOP = 84;
const MARGIN_BOTTOM = 94;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const FONT_STACK =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Source Han Sans SC", -apple-system, BlinkMacSystemFont, sans-serif';

const RADAR_DIMENSIONS: {
  key: keyof CoachDimensionScores;
  label: string;
}[] = [
  { key: 'humor', label: '幽默感' },
  { key: 'empathy', label: '共情力' },
  { key: 'topicContinuity', label: '话题延续度' },
  { key: 'attraction', label: '吸引力' },
  { key: 'sincerity', label: '诚恳度' },
];

function formatDateTag(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatReadableTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('zh-CN', {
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
    .slice(0, 32);
}

function resolveDimensionScores(
  debrief: SessionDebrief,
  messages: ChatMessage[]
): CoachDimensionScores | null {
  if (debrief.dimensionAverages) {
    return debrief.dimensionAverages;
  }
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

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const normalized = (text || '').replace(/\r\n/g, '\n');
  const paragraphs = normalized.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const char of Array.from(para)) {
      const candidate = current + char;
      if (ctx.measureText(candidate).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = char;
      } else {
        current = candidate;
      }
    }
    if (current) {
      lines.push(current);
    }
  }

  return lines.length > 0 ? lines : [''];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  rectY: number,
  w: number,
  h: number,
  radius: number,
  fillColor: string,
  strokeColor?: string,
  lineWidth = 1.5
) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, rectY);
  ctx.lineTo(x + w - r, rectY);
  ctx.quadraticCurveTo(x + w, rectY, x + w, rectY + r);
  ctx.lineTo(x + w, rectY + h - r);
  ctx.quadraticCurveTo(x + w, rectY + h, x + w - r, rectY + h);
  ctx.lineTo(x + r, rectY + h);
  ctx.quadraticCurveTo(x, rectY + h, x, rectY + h - r);
  ctx.lineTo(x, rectY + r);
  ctx.quadraticCurveTo(x, rectY, x + r, rectY);
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawPentagonRadarChart(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radius: number,
  scores: CoachDimensionScores
) {
  const count = RADAR_DIMENSIONS.length;
  const angleFor = (idx: number) => -Math.PI / 2 + (idx * Math.PI * 2) / count;

  // Draw 5 concentric pentagon rings (20, 40, 60, 80, 100)
  for (let ring = 5; ring >= 1; ring--) {
    const r = (radius * ring) / 5;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const a = angleFor(i);
      const px = centerX + Math.cos(a) * r;
      const py = centerY + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = ring % 2 === 1 ? '#FAFBFD' : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = ring === 5 ? '#CBD5E1' : '#E2E8F0';
    ctx.lineWidth = ring === 5 ? 1.6 : 1.1;
    ctx.stroke();
  }

  // Draw radial spokes from center to vertices
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < count; i++) {
    const a = angleFor(i);
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(centerX + Math.cos(a) * radius, centerY + Math.sin(a) * radius);
    ctx.stroke();
  }

  // Scale tick marks along top axis
  ctx.font = `500 13px ${FONT_STACK}`;
  ctx.fillStyle = '#94A3B8';
  ctx.textBaseline = 'middle';
  for (const pct of [20, 60, 100]) {
    const tickY = centerY - (radius * pct) / 100;
    ctx.fillText(String(pct), centerX + 6, tickY);
  }

  // Draw data polygon
  const dataPoints = RADAR_DIMENSIONS.map((dim, i) => {
    const val = Math.max(0, Math.min(100, scores[dim.key] || 0));
    const r = (radius * val) / 100;
    const a = angleFor(i);
    return {
      x: centerX + Math.cos(a) * r,
      y: centerY + Math.sin(a) * r,
      val,
      label: dim.label,
      angle: a,
    };
  });

  ctx.beginPath();
  dataPoints.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(37, 84, 199, 0.20)';
  ctx.fill();
  ctx.strokeStyle = '#2554C7';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Draw vertex dots
  dataPoints.forEach((pt) => {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#2554C7';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  });

  // Draw vertex axis labels + numeric values
  ctx.textBaseline = 'middle';
  dataPoints.forEach((pt, i) => {
    const labelRadius = radius + 30;
    const lx = centerX + Math.cos(pt.angle) * labelRadius;
    const ly = centerY + Math.sin(pt.angle) * labelRadius;

    let align: CanvasTextAlign = 'center';
    if (i === 1 || i === 2) align = 'left';
    if (i === 3 || i === 4) align = 'right';

    ctx.textAlign = align;
    ctx.font = `600 18px ${FONT_STACK}`;
    ctx.fillStyle = '#1E293B';
    const verticalOffset = i === 0 ? -12 : i === 2 || i === 3 ? 4 : -4;
    ctx.fillText(pt.label, lx, ly + verticalOffset);

    ctx.font = `700 17px ${FONT_STACK}`;
    ctx.fillStyle = '#2554C7';
    ctx.fillText(`${pt.val}`, lx, ly + verticalOffset + 22);
  });

  // Reset alignment defaults
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
}

function getScoreTier(score: number): { label: string; color: string; bg: string } {
  if (score >= 80) return { label: '表现突出', color: '#15803D', bg: '#DCFCE7' };
  if (score >= 65) return { label: '表现稳健', color: '#1D429E', bg: '#DBEAFE' };
  return { label: '重点提升', color: '#C2410C', bg: '#FFEDD5' };
}

export async function exportSessionDebriefAsPdf({
  debrief,
  messages,
  userProfile,
  persona,
  anonymize = false,
}: ExportSessionDebriefPdfParams): Promise<string> {
  const safeProfile = buildPrivacySafeProfile(userProfile, anonymize);
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }

  const canvases: HTMLCanvasElement[] = [];
  let canvas!: HTMLCanvasElement;
  let ctx!: CanvasRenderingContext2D;
  let y = MARGIN_TOP;

  const runningHeaderTitle = `同频演练室 · 深度演练复盘报告（与 ${debrief.personaName} · ${debrief.stageName}）`;

  const createPage = (isFirstPage: boolean) => {
    canvas = document.createElement('canvas');
    canvas.width = PAGE_WIDTH;
    canvas.height = PAGE_HEIGHT;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('当前浏览器不支持 Canvas 渲染，无法生成 PDF。');
    }
    ctx = context;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    if (isFirstPage) {
      ctx.fillStyle = '#2554C7';
      ctx.fillRect(MARGIN_X, 52, CONTENT_WIDTH, 5);
      y = MARGIN_TOP;
    } else {
      ctx.font = `500 17px ${FONT_STACK}`;
      ctx.fillStyle = '#64748B';
      ctx.fillText(runningHeaderTitle, MARGIN_X, 44);
      ctx.strokeStyle = '#E4E7EC';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, 74);
      ctx.lineTo(PAGE_WIDTH - MARGIN_X, 74);
      ctx.stroke();
      y = 96;
    }

    canvases.push(canvas);
  };

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > PAGE_HEIGHT - MARGIN_BOTTOM) {
      createPage(false);
    }
  };

  const drawSectionTitle = (num: string, title: string, accentColor = '#2554C7') => {
    ensureSpace(64);
    drawRoundedRect(ctx, MARGIN_X, y + 2, 42, 30, 7, accentColor);
    ctx.font = `700 17px ${FONT_STACK}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(num, MARGIN_X + 21, y + 8);
    ctx.textAlign = 'left';

    ctx.font = `700 26px ${FONT_STACK}`;
    ctx.fillStyle = '#111827';
    ctx.fillText(title, MARGIN_X + 54, y + 2);

    ctx.strokeStyle = '#E4E7EC';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y + 42);
    ctx.lineTo(PAGE_WIDTH - MARGIN_X, y + 42);
    ctx.stroke();
    y += 56;
  };

  const maybeMask = (value: string) => (anonymize ? sanitizeTextForPrivacy(value) : value);

  const drawWrappedText = (
    text: string,
    opts: {
      font: string;
      color: string;
      lineHeight: number;
      x?: number;
      maxWidth?: number;
    }
  ) => {
    const x = opts.x ?? MARGIN_X;
    const maxWidth = opts.maxWidth ?? CONTENT_WIDTH - (x - MARGIN_X);
    ctx.font = opts.font;
    const lines = wrapCanvasText(ctx, maybeMask(text), maxWidth);
    for (const line of lines) {
      ensureSpace(opts.lineHeight);
      ctx.font = opts.font;
      ctx.fillStyle = opts.color;
      ctx.fillText(line, x, y);
      y += opts.lineHeight;
    }
  };

  // Start Page 1
  createPage(true);

  const exportedAt = formatReadableTime(new Date().toISOString());
  const dimensionScores = resolveDimensionScores(debrief, messages);
  const avgDimensionScore = dimensionScores
    ? Math.round(
        (dimensionScores.humor +
          dimensionScores.empathy +
          dimensionScores.topicContinuity +
          dimensionScores.attraction +
          dimensionScores.sincerity) /
          5
      )
    : null;

  const affinityDelta =
    typeof debrief.initialAffinity === 'number'
      ? debrief.finalAffinity - debrief.initialAffinity
      : null;

  // Report Masthead
  ctx.font = `600 17px ${FONT_STACK}`;
  ctx.fillStyle = '#2554C7';
  ctx.fillText('同频演练室 · 线下复盘归档报告', MARGIN_X, y);
  y += 28;

  drawWrappedText(`与 ${debrief.personaName} 的深度演练复盘文档`, {
    font: `700 38px ${FONT_STACK}`,
    color: '#111827',
    lineHeight: 50,
  });
  y += 4;

  const metaSubtitleParts = [
    `阶段：${debrief.stageName}`,
    debrief.scenarioTitle ? `剧本：${debrief.scenarioTitle}` : null,
    `复盘时间：${formatReadableTime(debrief.createdAt)}`,
    `导出时间：${exportedAt}`,
  ].filter(Boolean);

  drawWrappedText(metaSubtitleParts.join('   ·   '), {
    font: `400 18px ${FONT_STACK}`,
    color: '#64748B',
    lineHeight: 28,
  });
  y += 18;

  // 4-Column KPI Summary Strip
  const kpiGap = 16;
  const kpiWidth = (CONTENT_WIDTH - kpiGap * 3) / 4;
  const kpiHeight = 96;
  ensureSpace(kpiHeight + 24);

  const personaDesc = persona
    ? `${persona.age}岁 · ${persona.mbti} · ${persona.difficulty}`
    : debrief.stageName;
  const affinityValueStr =
    affinityDelta !== null && affinityDelta !== 0
      ? `${debrief.finalAffinity}/100 (${affinityDelta > 0 ? `+${affinityDelta}` : affinityDelta})`
      : `${debrief.finalAffinity}/100`;

  const kpiCards = [
    {
      label: '演练对象',
      value: debrief.personaName,
      sub: personaDesc,
      accent: '#111827',
    },
    {
      label: '有效互动轮次',
      value: `${debrief.turnsCount} 轮`,
      sub: `学员：${anonymize ? '匿名学员' : safeProfile.nickname || '我'}`,
      accent: '#111827',
    },
    {
      label: '最终关系温度',
      value: affinityValueStr,
      sub:
        affinityDelta !== null
          ? `起始好感 ${debrief.initialAffinity} → 最终 ${debrief.finalAffinity}`
          : '本轮互动最终温度参考',
      accent: affinityDelta !== null && affinityDelta < 0 ? '#C2410C' : '#2554C7',
    },
    {
      label: '五维综合均分',
      value: avgDimensionScore !== null ? `${avgDimensionScore} / 100` : '暂无评分',
      sub: avgDimensionScore !== null ? getScoreTier(avgDimensionScore).label : '含完整定性复盘',
      accent: avgDimensionScore !== null && avgDimensionScore >= 80 ? '#15803D' : '#1D429E',
    },
  ];

  kpiCards.forEach((card, idx) => {
    const cx = MARGIN_X + idx * (kpiWidth + kpiGap);
    drawRoundedRect(ctx, cx, y, kpiWidth, kpiHeight, 12, '#FAFBFD', '#E4E7EC', 1.5);
    ctx.font = `500 15px ${FONT_STACK}`;
    ctx.fillStyle = '#64748B';
    ctx.fillText(card.label, cx + 18, y + 14);

    ctx.font = `700 23px ${FONT_STACK}`;
    ctx.fillStyle = card.accent;
    ctx.fillText(card.value, cx + 18, y + 38);

    ctx.font = `400 14px ${FONT_STACK}`;
    ctx.fillStyle = '#64748B';
    const subLines = wrapCanvasText(ctx, card.sub, kpiWidth - 36);
    ctx.fillText(subLines[0] || '', cx + 18, y + 68);
  });
  y += kpiHeight + 16;

  // Compact trainee info line
  const pdfNickname = anonymize ? '匿名学员' : safeProfile.nickname || '学员';
  const pdfCity = anonymize ? '城市已匿名' : safeProfile.city || '城市未填';
  drawWrappedText(
    `学员档案：${pdfNickname}（${safeProfile.gender === 'female' ? '女生版' : '男生版'} · ${pdfCity} · ${safeProfile.mbti || 'MBTI未填'} · 情感目标：${getGoalLabelForGender(safeProfile.relationshipGoal, safeProfile.gender)}）`,
    {
      font: `400 16px ${FONT_STACK}`,
      color: '#64748B',
      lineHeight: 26,
    }
  );
  y += 22;

  // =========================================================================
  // SECTION 01 · 对话脉络与深度总评
  // =========================================================================
  drawSectionTitle('01', '对话脉络与深度总评', '#2554C7');

  ctx.font = `500 20px ${FONT_STACK}`;
  const verdictLines = wrapCanvasText(ctx, debrief.overallVerdict || '暂无总评', CONTENT_WIDTH - 48);
  ctx.font = `400 19px ${FONT_STACK}`;
  const arcLines = debrief.conversationArcSummary
    ? wrapCanvasText(
        ctx,
        `氛围与节奏走势：${debrief.conversationArcSummary}`,
        CONTENT_WIDTH - 48
      )
    : [];

  const verdictBoxHeight =
    verdictLines.length * 32 + (arcLines.length > 0 ? arcLines.length * 30 + 26 : 0) + 40;
  ensureSpace(verdictBoxHeight + 16);
  drawRoundedRect(ctx, MARGIN_X, y, CONTENT_WIDTH, verdictBoxHeight, 12, '#F8FAFF', '#DBEAFE', 1.5);

  let innerY = y + 20;
  ctx.font = `500 20px ${FONT_STACK}`;
  ctx.fillStyle = '#111827';
  for (const line of verdictLines) {
    ctx.fillText(line, MARGIN_X + 24, innerY);
    innerY += 32;
  }

  if (arcLines.length > 0) {
    innerY += 8;
    ctx.strokeStyle = '#DBEAFE';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X + 24, innerY);
    ctx.lineTo(MARGIN_X + CONTENT_WIDTH - 24, innerY);
    ctx.stroke();
    innerY += 16;

    ctx.font = `400 19px ${FONT_STACK}`;
    ctx.fillStyle = '#334155';
    for (const line of arcLines) {
      ctx.fillText(line, MARGIN_X + 24, innerY);
      innerY += 30;
    }
  }
  y += verdictBoxHeight + 28;

  // =========================================================================
  // SECTION 02 · 五维能力雷达图与评分维度数据
  // =========================================================================
  if (dimensionScores) {
    drawSectionTitle('02', '五维能力雷达图与维度评估数据', '#1D429E');

    const radarBlockHeight = 420;
    ensureSpace(radarBlockHeight + 24);
    drawRoundedRect(
      ctx,
      MARGIN_X,
      y,
      CONTENT_WIDTH,
      radarBlockHeight,
      14,
      '#FFFFFF',
      '#E4E7EC',
      1.5
    );

    // Left Half: Vector Pentagon Radar Chart
    const radarCenterX = MARGIN_X + 268;
    const radarCenterY = y + 216;
    drawPentagonRadarChart(ctx, radarCenterX, radarCenterY, 134, dimensionScores);

    // Vertical divider
    const dividerX = MARGIN_X + 542;
    ctx.strokeStyle = '#F1F5F9';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(dividerX, y + 28);
    ctx.lineTo(dividerX, y + radarBlockHeight - 28);
    ctx.stroke();

    // Right Half: 5-Dimension Score Breakdown Bars + Strongest/Weakest Callout
    const rightX = dividerX + 34;
    const rightWidth = MARGIN_X + CONTENT_WIDTH - rightX - 28;
    let barY = y + 32;

    ctx.font = `600 19px ${FONT_STACK}`;
    ctx.fillStyle = '#111827';
    ctx.fillText('各维度量化得分明细（满分 100）', rightX, barY);
    barY += 36;

    const sortedDims = [...RADAR_DIMENSIONS].sort(
      (a, b) => dimensionScores[b.key] - dimensionScores[a.key]
    );
    const strongest = sortedDims[0];
    const weakest = sortedDims[sortedDims.length - 1];

    RADAR_DIMENSIONS.forEach((dim) => {
      const score = Math.max(0, Math.min(100, dimensionScores[dim.key]));
      const tier = getScoreTier(score);

      ctx.font = `500 18px ${FONT_STACK}`;
      ctx.fillStyle = '#334155';
      ctx.fillText(dim.label, rightX, barY);

      // Tier pill
      const pillW = 82;
      const pillX = rightX + rightWidth - pillW - 76;
      drawRoundedRect(ctx, pillX, barY - 2, pillW, 24, 6, tier.bg);
      ctx.font = `600 13px ${FONT_STACK}`;
      ctx.fillStyle = tier.color;
      ctx.textAlign = 'center';
      ctx.fillText(tier.label, pillX + pillW / 2, barY + 3);
      ctx.textAlign = 'left';

      // Numeric score
      ctx.font = `700 18px ${FONT_STACK}`;
      ctx.fillStyle = '#111827';
      ctx.textAlign = 'right';
      ctx.fillText(`${score} 分`, rightX + rightWidth, barY);
      ctx.textAlign = 'left';

      // Progress track + bar
      const trackY = barY + 28;
      drawRoundedRect(ctx, rightX, trackY, rightWidth, 10, 5, '#F1F5F9');
      const fillW = Math.max(10, (rightWidth * score) / 100);
      drawRoundedRect(
        ctx,
        rightX,
        trackY,
        fillW,
        10,
        5,
        score >= 80 ? '#15803D' : score >= 65 ? '#2554C7' : '#D97706'
      );

      barY += 54;
    });

    // Insight strip at bottom of right half
    barY += 6;
    drawRoundedRect(ctx, rightX, barY, rightWidth, 64, 10, '#F8FAFC', '#E2E8F0', 1);
    ctx.font = `500 15px ${FONT_STACK}`;
    ctx.fillStyle = '#15803D';
    ctx.fillText(
      `核心优势：${strongest.label}（${dimensionScores[strongest.key]} 分）`,
      rightX + 16,
      barY + 12
    );
    ctx.fillStyle = '#C2410C';
    ctx.fillText(
      `优先补强：${weakest.label}（${dimensionScores[weakest.key]} 分）`,
      rightX + 16,
      barY + 38
    );

    y += radarBlockHeight + 30;
  }

  // =========================================================================
  // SECTION 03 · 亮点拆解（做得好的地方）
  // =========================================================================
  const hasHighlights =
    (debrief.highlights && debrief.highlights.length > 0) ||
    (debrief.topGrowthPoints && debrief.topGrowthPoints.length > 0);

  if (hasHighlights) {
    drawSectionTitle('03', '亮点拆解（值得固化的沟通优势）', '#15803D');

    if (debrief.highlights && debrief.highlights.length > 0) {
      debrief.highlights.forEach((item, idx) => {
        ctx.font = `700 20px ${FONT_STACK}`;
        const titleLines = wrapCanvasText(
          ctx,
          `0${idx + 1}. ${item.title}`,
          CONTENT_WIDTH - 48
        );
        ctx.font = `400 18px ${FONT_STACK}`;
        const quoteLines = item.quote
          ? wrapCanvasText(ctx, `原话：“${item.quote}”`, CONTENT_WIDTH - 66)
          : [];
        const whyLines = wrapCanvasText(
          ctx,
          `为什么有效：${item.whyItWorked}`,
          CONTENT_WIDTH - 48
        );

        const cardH =
          titleLines.length * 30 +
          (quoteLines.length > 0 ? quoteLines.length * 27 + 14 : 0) +
          whyLines.length * 29 +
          38;
        ensureSpace(cardH + 14);

        drawRoundedRect(ctx, MARGIN_X, y, CONTENT_WIDTH, cardH, 12, '#F7FEF9', '#BBF7D0', 1.5);
        let cy = y + 18;

        ctx.font = `700 20px ${FONT_STACK}`;
        ctx.fillStyle = '#14532D';
        for (const line of titleLines) {
          ctx.fillText(line, MARGIN_X + 24, cy);
          cy += 30;
        }

        if (quoteLines.length > 0) {
          cy += 4;
          const qStartY = cy;
          ctx.fillStyle = '#4ADE80';
          ctx.fillRect(MARGIN_X + 24, qStartY + 2, 4, quoteLines.length * 27 - 4);
          ctx.font = `400 18px ${FONT_STACK}`;
          ctx.fillStyle = '#166534';
          for (const line of quoteLines) {
            ctx.fillText(line, MARGIN_X + 38, cy);
            cy += 27;
          }
          cy += 8;
        }

        ctx.font = `400 18px ${FONT_STACK}`;
        ctx.fillStyle = '#334155';
        for (const line of whyLines) {
          ctx.fillText(line, MARGIN_X + 24, cy);
          cy += 29;
        }

        y += cardH + 14;
      });
    } else {
      debrief.topGrowthPoints.forEach((pt, idx) => {
        drawWrappedText(`0${idx + 1}. ${pt}`, {
          font: `400 19px ${FONT_STACK}`,
          color: '#166534',
          lineHeight: 31,
          x: MARGIN_X + 12,
        });
      });
    }
    y += 14;
  }

  // =========================================================================
  // SECTION 04 · 痛点剖析、更优改写与针对性实操建议
  // =========================================================================
  drawSectionTitle('04', '痛点剖析、同语境改写与实操建议', '#C2410C');

  // 4A. Pain points
  if (debrief.painPoints && debrief.painPoints.length > 0) {
    debrief.painPoints.forEach((item, idx) => {
      ctx.font = `700 20px ${FONT_STACK}`;
      const titleLines = wrapCanvasText(
        ctx,
        `痛点 0${idx + 1} · ${item.title}`,
        CONTENT_WIDTH - 48
      );
      ctx.font = `400 18px ${FONT_STACK}`;
      const quoteLines = item.quote
        ? wrapCanvasText(ctx, `原话 / 节点：“${item.quote}”`, CONTENT_WIDTH - 66)
        : [];
      const analysisLines = wrapCanvasText(
        ctx,
        `痛点拆解：${item.issueAnalysis}`,
        CONTENT_WIDTH - 48
      );
      const rewriteLines = item.betterRewrite
        ? wrapCanvasText(ctx, `同语境更优改写：“${item.betterRewrite}”`, CONTENT_WIDTH - 68)
        : [];

      const topH =
        titleLines.length * 30 +
        (quoteLines.length > 0 ? quoteLines.length * 27 + 12 : 0) +
        analysisLines.length * 29 +
        30;
      const rewriteH = rewriteLines.length > 0 ? rewriteLines.length * 29 + 26 : 0;
      const totalCardH = topH + rewriteH + 12;

      ensureSpace(totalCardH + 16);
      drawRoundedRect(ctx, MARGIN_X, y, CONTENT_WIDTH, totalCardH, 12, '#FFFBF7', '#FED7AA', 1.5);

      let cy = y + 18;
      ctx.font = `700 20px ${FONT_STACK}`;
      ctx.fillStyle = '#9A3412';
      for (const line of titleLines) {
        ctx.fillText(line, MARGIN_X + 24, cy);
        cy += 30;
      }

      if (quoteLines.length > 0) {
        cy += 4;
        ctx.fillStyle = '#FB923C';
        ctx.fillRect(MARGIN_X + 24, cy + 2, 4, quoteLines.length * 27 - 4);
        ctx.font = `400 18px ${FONT_STACK}`;
        ctx.fillStyle = '#7C2D12';
        for (const line of quoteLines) {
          ctx.fillText(line, MARGIN_X + 38, cy);
          cy += 27;
        }
        cy += 8;
      }

      ctx.font = `400 18px ${FONT_STACK}`;
      ctx.fillStyle = '#475569';
      for (const line of analysisLines) {
        ctx.fillText(line, MARGIN_X + 24, cy);
        cy += 29;
      }

      if (rewriteLines.length > 0) {
        cy += 8;
        drawRoundedRect(
          ctx,
          MARGIN_X + 18,
          cy,
          CONTENT_WIDTH - 36,
          rewriteH - 4,
          9,
          '#EEF3FC',
          '#C7D7F7',
          1
        );
        let ry = cy + 12;
        ctx.font = `500 18px ${FONT_STACK}`;
        ctx.fillStyle = '#1D429E';
        for (const line of rewriteLines) {
          ctx.fillText(line, MARGIN_X + 34, ry);
          ry += 29;
        }
      }

      y += totalCardH + 16;
    });
  } else if (debrief.recurringHabitsToFix && debrief.recurringHabitsToFix.length > 0) {
    debrief.recurringHabitsToFix.forEach((habit, idx) => {
      drawWrappedText(`0${idx + 1}. ${habit}`, {
        font: `400 19px ${FONT_STACK}`,
        color: '#9A3412',
        lineHeight: 31,
        x: MARGIN_X + 12,
      });
    });
    y += 12;
  }

  // 4B. Actionable Practical Advice
  if (debrief.actionableAdvice && debrief.actionableAdvice.length > 0) {
    ensureSpace(54);
    drawWrappedText('针对性实操建议（下一轮与现实聊天即刻可用）', {
      font: `700 21px ${FONT_STACK}`,
      color: '#1D429E',
      lineHeight: 34,
    });
    y += 6;

    debrief.actionableAdvice.forEach((tip, idx) => {
      ctx.font = `700 19px ${FONT_STACK}`;
      const headLines = wrapCanvasText(
        ctx,
        `行动 0${idx + 1} · ${tip.focusArea}`,
        CONTENT_WIDTH - 48
      );
      ctx.font = `400 18px ${FONT_STACK}`;
      const stepLines = wrapCanvasText(ctx, tip.actionStep, CONTENT_WIDTH - 48);
      const scriptLines = tip.exampleScript
        ? wrapCanvasText(ctx, `实操话术模板：“${tip.exampleScript}”`, CONTENT_WIDTH - 68)
        : [];

      const cardH =
        headLines.length * 29 +
        stepLines.length * 29 +
        (scriptLines.length > 0 ? scriptLines.length * 28 + 30 : 0) +
        34;
      ensureSpace(cardH + 14);

      drawRoundedRect(ctx, MARGIN_X, y, CONTENT_WIDTH, cardH, 12, '#FFFFFF', '#E4E7EC', 1.5);
      let cy = y + 16;

      ctx.font = `700 19px ${FONT_STACK}`;
      ctx.fillStyle = '#111827';
      for (const line of headLines) {
        ctx.fillText(line, MARGIN_X + 24, cy);
        cy += 29;
      }

      ctx.font = `400 18px ${FONT_STACK}`;
      ctx.fillStyle = '#334155';
      for (const line of stepLines) {
        ctx.fillText(line, MARGIN_X + 24, cy);
        cy += 29;
      }

      if (scriptLines.length > 0) {
        cy += 8;
        drawRoundedRect(
          ctx,
          MARGIN_X + 18,
          cy,
          CONTENT_WIDTH - 36,
          scriptLines.length * 28 + 20,
          8,
          '#F7F8FA',
          '#E2E8F0',
          1
        );
        let sy = cy + 10;
        ctx.font = `500 18px ${FONT_STACK}`;
        ctx.fillStyle = '#1E293B';
        for (const line of scriptLines) {
          ctx.fillText(line, MARGIN_X + 34, sy);
          sy += 28;
        }
      }

      y += cardH + 14;
    });
  }

  // 4C. Real-life homework + Next recommended stage callout
  ctx.font = `400 18px ${FONT_STACK}`;
  const hwLines = wrapCanvasText(
    ctx,
    `本周现实落地小作业：${debrief.realLifeHomework || '暂无'}`,
    CONTENT_WIDTH - 48
  );
  const nextLines = wrapCanvasText(
    ctx,
    `推荐下一阶段演练重点：${debrief.nextRecommendedStage || '按当前节奏巩固'}`,
    CONTENT_WIDTH - 48
  );
  const footerBoxH = (hwLines.length + nextLines.length) * 29 + 42;
  ensureSpace(footerBoxH + 24);
  drawRoundedRect(ctx, MARGIN_X, y, CONTENT_WIDTH, footerBoxH, 12, '#F0FDF4', '#BBF7D0', 1.5);

  let fy = y + 18;
  ctx.font = `500 18px ${FONT_STACK}`;
  ctx.fillStyle = '#15803D';
  for (const line of hwLines) {
    ctx.fillText(line, MARGIN_X + 24, fy);
    fy += 29;
  }
  fy += 6;
  ctx.fillStyle = '#1D429E';
  for (const line of nextLines) {
    ctx.fillText(line, MARGIN_X + 24, fy);
    fy += 29;
  }
  y += footerBoxH + 30;

  // =========================================================================
  // SECTION 05 · 本场完整对话实录
  // =========================================================================
  if (messages.length > 0) {
    drawSectionTitle('05', `本场完整对话实录（共 ${messages.length} 条记录）`, '#334155');

    const userLabel = anonymize ? '我' : safeProfile.nickname?.trim() || '我';
    let turnCounter = 0;

    messages.forEach((msg) => {
      if (msg.role === 'system') {
        if (msg.twistEvent) {
          ctx.font = `600 17px ${FONT_STACK}`;
          const twistHead = wrapCanvasText(
            ctx,
            `突发事件卡 · ${msg.twistEvent.title}（${msg.twistEvent.category}）`,
            CONTENT_WIDTH - 48
          );
          ctx.font = `400 17px ${FONT_STACK}`;
          const twistBody = wrapCanvasText(
            ctx,
            `${msg.twistEvent.description}（考验要点：${msg.twistEvent.challengeGoal}）`,
            CONTENT_WIDTH - 48
          );
          const boxH = twistHead.length * 26 + twistBody.length * 26 + 26;
          ensureSpace(boxH + 12);
          drawRoundedRect(ctx, MARGIN_X, y, CONTENT_WIDTH, boxH, 10, '#FFF9F2', '#FED7AA', 1.2);
          let ty = y + 12;
          ctx.font = `600 17px ${FONT_STACK}`;
          ctx.fillStyle = '#C2410C';
          for (const line of twistHead) {
            ctx.fillText(line, MARGIN_X + 22, ty);
            ty += 26;
          }
          ctx.font = `400 17px ${FONT_STACK}`;
          ctx.fillStyle = '#7C2D12';
          for (const line of twistBody) {
            ctx.fillText(line, MARGIN_X + 22, ty);
            ty += 26;
          }
          y += boxH + 12;
        } else {
          ctx.font = `400 17px ${FONT_STACK}`;
          const bgLines = wrapCanvasText(ctx, `场景背景：${msg.text}`, CONTENT_WIDTH - 44);
          const boxH = bgLines.length * 26 + 22;
          ensureSpace(boxH + 12);
          drawRoundedRect(ctx, MARGIN_X, y, CONTENT_WIDTH, boxH, 10, '#F1F5F9', '#E2E8F0', 1);
          let by = y + 11;
          ctx.font = `400 17px ${FONT_STACK}`;
          ctx.fillStyle = '#475569';
          for (const line of bgLines) {
            ctx.fillText(line, MARGIN_X + 22, by);
            by += 26;
          }
          y += boxH + 12;
        }
        return;
      }

      const isUser = msg.role === 'user';
      if (isUser) turnCounter += 1;

      const speakerMetaParts = [
        isUser ? `${userLabel}（第 ${turnCounter} 轮）` : debrief.personaName,
        msg.timestamp,
        !isUser && msg.moodLabel ? `状态：${msg.moodLabel}` : null,
        !isUser && typeof msg.affinityDelta === 'number' && msg.affinityDelta !== 0
          ? `好感 ${msg.affinityDelta > 0 ? `+${msg.affinityDelta}` : msg.affinityDelta}`
          : null,
      ].filter(Boolean);

      ctx.font = `400 18px ${FONT_STACK}`;
      const textLines = wrapCanvasText(ctx, msg.text, CONTENT_WIDTH - 56);

      ctx.font = `400 16px ${FONT_STACK}`;
      const osLines =
        !isUser && msg.innerThought
          ? wrapCanvasText(ctx, `内心OS：${msg.innerThought}`, CONTENT_WIDTH - 68)
          : [];

      const coachNoteLines: string[] = [];
      if (!isUser && msg.coachAnalysis) {
        const ds = msg.coachAnalysis.dimensionScores;
        const scoreLine = `军师点评 [${msg.coachAnalysis.reciprocitySignal}] · 幽默 ${ds.humor} / 共情 ${ds.empathy} / 延续 ${ds.topicContinuity} / 吸引 ${ds.attraction} / 诚恳 ${ds.sincerity}`;
        coachNoteLines.push(...wrapCanvasText(ctx, scoreLine, CONTENT_WIDTH - 68));
        if (msg.coachAnalysis.highlight) {
          coachNoteLines.push(
            ...wrapCanvasText(ctx, `亮点：${msg.coachAnalysis.highlight}`, CONTENT_WIDTH - 68)
          );
        }
        if (msg.coachAnalysis.mainFix) {
          coachNoteLines.push(
            ...wrapCanvasText(ctx, `改进：${msg.coachAnalysis.mainFix}`, CONTENT_WIDTH - 68)
          );
        }
      }

      const cardH =
        28 + // header
        textLines.length * 28 +
        (osLines.length > 0 ? osLines.length * 24 + 10 : 0) +
        (coachNoteLines.length > 0 ? coachNoteLines.length * 24 + 14 : 0) +
        24;

      // If a single turn is reasonably sized, keep it intact on one page
      if (cardH <= PAGE_HEIGHT - MARGIN_BOTTOM - 120) {
        ensureSpace(cardH + 12);
        drawRoundedRect(
          ctx,
          MARGIN_X,
          y,
          CONTENT_WIDTH,
          cardH,
          10,
          isUser ? '#F8FAFF' : '#FFFFFF',
          isUser ? '#DBEAFE' : '#E4E7EC',
          1.2
        );
        // Left speaker accent stripe
        ctx.fillStyle = isUser ? '#2554C7' : '#94A3B8';
        ctx.fillRect(MARGIN_X, y + 10, 4, cardH - 20);

        let cy = y + 12;
        ctx.font = `600 16px ${FONT_STACK}`;
        ctx.fillStyle = isUser ? '#1D429E' : '#334155';
        ctx.fillText(speakerMetaParts.join('  ·  '), MARGIN_X + 24, cy);
        cy += 28;

        ctx.font = `400 18px ${FONT_STACK}`;
        ctx.fillStyle = '#111827';
        for (const line of textLines) {
          ctx.fillText(line, MARGIN_X + 24, cy);
          cy += 28;
        }

        if (osLines.length > 0) {
          cy += 6;
          ctx.font = `400 16px ${FONT_STACK}`;
          ctx.fillStyle = '#475569';
          for (const line of osLines) {
            ctx.fillText(line, MARGIN_X + 34, cy);
            cy += 24;
          }
        }

        if (coachNoteLines.length > 0) {
          cy += 8;
          ctx.strokeStyle = '#F1F5F9';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(MARGIN_X + 24, cy - 3);
          ctx.lineTo(MARGIN_X + CONTENT_WIDTH - 24, cy - 3);
          ctx.stroke();

          ctx.font = `400 15px ${FONT_STACK}`;
          ctx.fillStyle = '#1D429E';
          for (const line of coachNoteLines) {
            ctx.fillText(line, MARGIN_X + 34, cy);
            cy += 24;
          }
        }

        y += cardH + 12;
      } else {
        // Ultra-long message fallback: flow cleanly across page breaks
        drawWrappedText(speakerMetaParts.join('  ·  '), {
          font: `600 16px ${FONT_STACK}`,
          color: isUser ? '#1D429E' : '#334155',
          lineHeight: 28,
        });
        drawWrappedText(msg.text, {
          font: `400 18px ${FONT_STACK}`,
          color: '#111827',
          lineHeight: 28,
          x: MARGIN_X + 16,
        });
        y += 12;
      }
    });

    y += 16;
  }

  // =========================================================================
  // SECTION 06 · 关联演练笔记 (Optional)
  // =========================================================================
  if (debrief.notes && debrief.notes.length > 0) {
    drawSectionTitle('06', `本场关联演练笔记（共 ${debrief.notes.length} 条）`, '#1D429E');

    debrief.notes.forEach((note) => {
      const turnTag = note.turnIndex > 0 ? `第 ${note.turnIndex} 轮` : '开场阶段';
      ctx.font = `600 17px ${FONT_STACK}`;
      const metaLine = `[${note.category} · ${turnTag}]`;
      ctx.font = `400 17px ${FONT_STACK}`;
      const quoteLines = note.linkedMessageText
        ? wrapCanvasText(
            ctx,
            `引用 ${note.linkedMessageSpeaker || '对话'}：“${note.linkedMessageText}”`,
            CONTENT_WIDTH - 48
          )
        : [];
      const contentLines = wrapCanvasText(ctx, note.content, CONTENT_WIDTH - 48);

      const boxH =
        28 + (quoteLines.length > 0 ? quoteLines.length * 25 + 6 : 0) + contentLines.length * 27 + 24;
      ensureSpace(boxH + 12);
      drawRoundedRect(ctx, MARGIN_X, y, CONTENT_WIDTH, boxH, 10, '#FAFBFD', '#E4E7EC', 1.2);

      let ny = y + 12;
      ctx.font = `600 16px ${FONT_STACK}`;
      ctx.fillStyle = '#1D429E';
      ctx.fillText(metaLine, MARGIN_X + 22, ny);
      ny += 26;

      if (quoteLines.length > 0) {
        ctx.font = `400 16px ${FONT_STACK}`;
        ctx.fillStyle = '#64748B';
        for (const line of quoteLines) {
          ctx.fillText(line, MARGIN_X + 22, ny);
          ny += 25;
        }
        ny += 4;
      }

      ctx.font = `400 18px ${FONT_STACK}`;
      ctx.fillStyle = '#1F2937';
      for (const line of contentLines) {
        ctx.fillText(line, MARGIN_X + 22, ny);
        ny += 27;
      }

      y += boxH + 12;
    });
  }

  // Stamp page footers on all pages
  const totalPages = canvases.length;
  canvases.forEach((pageCanvas, idx) => {
    const pCtx = pageCanvas.getContext('2d');
    if (!pCtx) return;
    pCtx.textBaseline = 'top';
    pCtx.textAlign = 'left';
    pCtx.strokeStyle = '#F1F5F9';
    pCtx.lineWidth = 1;
    pCtx.beginPath();
    pCtx.moveTo(MARGIN_X, PAGE_HEIGHT - 66);
    pCtx.lineTo(PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 66);
    pCtx.stroke();

    pCtx.font = `400 16px ${FONT_STACK}`;
    pCtx.fillStyle = '#94A3B8';
    pCtx.fillText(
      '同频演练室 · 个人沟通深度复盘离线存档（基于 goutoujunshi 基础学习包）',
      MARGIN_X,
      PAGE_HEIGHT - 52
    );

    const pageLabel = `第 ${idx + 1} / ${totalPages} 页`;
    pCtx.textAlign = 'right';
    pCtx.fillText(pageLabel, PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 52);
    pCtx.textAlign = 'left';
  });

  // Assemble A4 PDF document
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  canvases.forEach((pageCanvas, idx) => {
    if (idx > 0) {
      doc.addPage('a4', 'portrait');
    }
    const imgData = pageCanvas.toDataURL('image/jpeg', 0.92);
    doc.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  });

  const dateTag = formatDateTag();
  const safePersona = sanitizeFileSegment(debrief.personaName || '演练对象');
  const filename = `同频演练室-深度复盘-${safePersona}-${dateTag}.pdf`;
  doc.save(filename);
  return filename;
}
