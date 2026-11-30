import { jsPDF } from 'jspdf';
import { getGoalLabelForGender } from '../data/presets';
import { buildPrivacySafeProfile, sanitizeTextForPrivacy } from './privacyGuard';
import type { SessionDebrief, UserProfile } from '../types/training';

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

function computeSummaryStats(debriefs: SessionDebrief[]) {
  const count = debriefs.length;
  const totalTurns = debriefs.reduce((sum, item) => sum + (item.turnsCount || 0), 0);
  const avgAffinity =
    count > 0
      ? Math.round(debriefs.reduce((sum, item) => sum + (item.finalAffinity || 0), 0) / count)
      : 0;
  return { count, totalTurns, avgAffinity };
}

export function buildDebriefsMarkdown(
  debriefs: SessionDebrief[],
  profile: UserProfile,
  scopeLabel?: string,
  anonymize = false
): string {
  const safeProfile = buildPrivacySafeProfile(profile, anonymize);
  const { count, totalTurns, avgAffinity } = computeSummaryStats(debriefs);
  const exportedAt = formatReadableTime(new Date().toISOString());
  const titleSuffix = scopeLabel ? `（${scopeLabel}）` : '';
  const nicknameDisplay = anonymize ? '匿名学员' : safeProfile.nickname || '学员';
  const cityDisplay = anonymize ? '城市已匿名' : safeProfile.city || '未填写城市';

  const lines: string[] = [
    `# 同频演练室 · 历史演练复盘档案${titleSuffix}`,
    '',
    `> 导出时间：${exportedAt}${anonymize ? ' · 已匿名脱敏' : ''}`,
    '',
    '## 学员档案概况',
    '',
    `- **昵称**：${nicknameDisplay}（${safeProfile.gender === 'female' ? '女 · 女生版' : '男 · 男生版'} · ${cityDisplay} · ${safeProfile.mbti || 'MBTI 未填'}）`,
    `- **情感目标**：${getGoalLabelForGender(safeProfile.relationshipGoal, safeProfile.gender)}`,
    `- **常玩游戏**：${safeProfile.favoriteGames.length > 0 ? safeProfile.favoriteGames.join('、') : '未填写'}`,
    `- **存档统计**：共 ${count} 次复盘 · 平均最终好感度 ${avgAffinity}/100 · 累计 ${totalTurns} 轮有效对话`,
    '',
    '---',
    '',
  ];

  debriefs.forEach((item, index) => {
    const seq = String(index + 1).padStart(2, '0');
    lines.push(`## ${seq}. 与 ${item.personaName} · ${item.stageName}`);
    lines.push('');
    lines.push(
      `- **复盘时间**：${formatReadableTime(item.createdAt)} | **最终好感度**：${item.finalAffinity}/100 | **对话轮次**：${item.turnsCount} 轮`
    );
    lines.push(`- **推荐下一阶段**：${item.nextRecommendedStage || '按当前节奏巩固'}`);
    lines.push('');
    lines.push('### 整体表现与对话脉络');
    lines.push('');
    lines.push(item.overallVerdict || '暂无评价');
    if (item.conversationArcSummary) {
      lines.push('');
      lines.push(`**对话走势**：${item.conversationArcSummary}`);
    }
    lines.push('');

    if (item.highlights && item.highlights.length > 0) {
      lines.push('### 亮点拆解（做得好的地方）');
      lines.push('');
      item.highlights.forEach((h, i) => {
        lines.push(`${i + 1}. **${h.title}**`);
        if (h.quote) lines.push(`   - 对话原话：“${h.quote}”`);
        lines.push(`   - 起效解析：${h.whyItWorked}`);
      });
      lines.push('');
    } else if (item.topGrowthPoints && item.topGrowthPoints.length > 0) {
      lines.push('### 本次做得好的亮点');
      lines.push('');
      item.topGrowthPoints.forEach((point) => {
        lines.push(`- ${point}`);
      });
      lines.push('');
    }

    if (item.painPoints && item.painPoints.length > 0) {
      lines.push('### 痛点剖析与更优改写');
      lines.push('');
      item.painPoints.forEach((p, i) => {
        lines.push(`${i + 1}. **${p.title}**`);
        if (p.quote) lines.push(`   - 原话/场景：“${p.quote}”`);
        lines.push(`   - 痛点分析：${p.issueAnalysis}`);
        if (p.betterRewrite) lines.push(`   - 更优改写：“${p.betterRewrite}”`);
      });
      lines.push('');
    } else if (item.recurringHabitsToFix && item.recurringHabitsToFix.length > 0) {
      lines.push('### 需要持续修正的高频习惯');
      lines.push('');
      item.recurringHabitsToFix.forEach((habit) => {
        lines.push(`- ${habit}`);
      });
      lines.push('');
    }

    if (item.actionableAdvice && item.actionableAdvice.length > 0) {
      lines.push('### 针对性实操建议');
      lines.push('');
      item.actionableAdvice.forEach((tip, i) => {
        lines.push(`${i + 1}. **[${tip.focusArea}]** ${tip.actionStep}`);
        if (tip.exampleScript) {
          lines.push(`   > 实操话术模板：“${tip.exampleScript}”`);
        }
      });
      lines.push('');
    }

    lines.push('### 本周现实行动作业');
    lines.push('');
    lines.push(`> ${item.realLifeHomework || '暂无'}`);
    lines.push('');

    if (item.notes && item.notes.length > 0) {
      lines.push(`### 关联演练笔记（${item.notes.length} 条）`);
      lines.push('');
      item.notes.forEach((note) => {
        const turnTag = note.turnIndex > 0 ? `第 ${note.turnIndex} 轮` : '开场阶段';
        lines.push(`- **[${note.category} · ${turnTag}]** ${note.content}`);
        if (note.linkedMessageText) {
          lines.push(
            `  > 引用 ${note.linkedMessageSpeaker || '对话'}：“${note.linkedMessageText}”`
          );
        }
      });
      lines.push('');
    }

    if (index < debriefs.length - 1) {
      lines.push('---');
      lines.push('');
    }
  });

  return lines.join('\n');
}

export function exportDebriefsAsMarkdown(
  debriefs: SessionDebrief[],
  profile: UserProfile,
  scopeLabel?: string,
  anonymize = false
): string {
  const rawMarkdown = buildDebriefsMarkdown(debriefs, profile, scopeLabel, anonymize);
  const markdown = anonymize ? sanitizeTextForPrivacy(rawMarkdown) : rawMarkdown;
  const dateTag = formatDateTag();
  const suffix = scopeLabel ? `-${sanitizeFileSegment(scopeLabel)}` : '';
  const filename = `同频演练室-复盘档案${suffix}-${dateTag}.md`;
  // Prepend UTF-8 BOM so Windows Notepad / Excel / editors detect Chinese encoding cleanly
  const blob = new Blob(['\uFEFF', markdown], { type: 'text/markdown;charset=utf-8' });
  triggerBlobDownload(blob, filename);
  return filename;
}

// Crisp A4 Canvas-to-PDF renderer with full CJK font support (no external font bundle or html2canvas oklch issues)
const PAGE_WIDTH = 1240;
const PAGE_HEIGHT = 1754;
const MARGIN_X = 88;
const MARGIN_TOP = 88;
const MARGIN_BOTTOM = 96;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const FONT_STACK =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Source Han Sans SC", -apple-system, BlinkMacSystemFont, sans-serif';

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

export async function exportDebriefsAsPdf(
  debriefs: SessionDebrief[],
  profile: UserProfile,
  scopeLabel?: string,
  anonymize = false
): Promise<string> {
  const safeProfile = buildPrivacySafeProfile(profile, anonymize);
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }

  const canvases: HTMLCanvasElement[] = [];
  let canvas!: HTMLCanvasElement;
  let ctx!: CanvasRenderingContext2D;
  let y = MARGIN_TOP;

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

    if (isFirstPage) {
      ctx.fillStyle = '#2554C7';
      ctx.fillRect(MARGIN_X, 56, CONTENT_WIDTH, 4);
      y = MARGIN_TOP;
    } else {
      ctx.font = `500 18px ${FONT_STACK}`;
      ctx.fillStyle = '#94A3B8';
      ctx.fillText('同频演练室 · 历史演练复盘档案', MARGIN_X, 46);
      ctx.strokeStyle = '#E4E7EC';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, 76);
      ctx.lineTo(PAGE_WIDTH - MARGIN_X, 76);
      ctx.stroke();
      y = 98;
    }

    canvases.push(canvas);
  };

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > PAGE_HEIGHT - MARGIN_BOTTOM) {
      createPage(false);
    }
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

  const drawRule = (color = '#E4E7EC') => {
    ensureSpace(24);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y + 8);
    ctx.lineTo(PAGE_WIDTH - MARGIN_X, y + 8);
    ctx.stroke();
    y += 24;
  };

  const drawRoundedRect = (
    x: number,
    rectY: number,
    w: number,
    h: number,
    radius: number,
    fillColor: string,
    strokeColor: string
  ) => {
    ctx.beginPath();
    ctx.moveTo(x + radius, rectY);
    ctx.lineTo(x + w - radius, rectY);
    ctx.quadraticCurveTo(x + w, rectY, x + w, rectY + radius);
    ctx.lineTo(x + w, rectY + h - radius);
    ctx.quadraticCurveTo(x + w, rectY + h, x + w - radius, rectY + h);
    ctx.lineTo(x + radius, rectY + h);
    ctx.quadraticCurveTo(x, rectY + h, x, rectY + h - radius);
    ctx.lineTo(x, rectY + radius);
    ctx.quadraticCurveTo(x, rectY, x + radius, rectY);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };

  // Start Page 1
  createPage(true);

  const { count, totalTurns, avgAffinity } = computeSummaryStats(debriefs);
  const exportedAt = formatReadableTime(new Date().toISOString());

  // Header block
  drawWrappedText('同频演练室 · 历史演练复盘档案', {
    font: `700 38px ${FONT_STACK}`,
    color: '#111827',
    lineHeight: 50,
  });
  y += 4;
  drawWrappedText(
    `${scopeLabel ? `归档范围：${scopeLabel} · ` : ''}导出时间：${exportedAt}`,
    {
      font: `400 20px ${FONT_STACK}`,
      color: '#64748B',
      lineHeight: 30,
    }
  );
  y += 18;

  // Profile summary box
  const nicknameDisplay = anonymize ? '匿名学员' : safeProfile.nickname || '学员';
  const cityDisplay = anonymize ? '城市已匿名' : safeProfile.city || '未填写城市';
  const profileLines = [
    `学员档案：${nicknameDisplay} · ${safeProfile.gender === 'female' ? '女生版' : '男生版'} · ${cityDisplay} · ${safeProfile.mbti || 'MBTI 未填'} · 目标：${getGoalLabelForGender(safeProfile.relationshipGoal, safeProfile.gender)}`,
    `常玩游戏：${safeProfile.favoriteGames.length > 0 ? safeProfile.favoriteGames.join(' / ') : '未填写'}`,
    `存档统计：共 ${count} 次历史复盘 · 平均最终好感度 ${avgAffinity}/100 · 累计 ${totalTurns} 轮对话`,
  ];
  ctx.font = `400 21px ${FONT_STACK}`;
  const wrappedProfileLines = profileLines.flatMap((line) =>
    wrapCanvasText(ctx, line, CONTENT_WIDTH - 48)
  );
  const summaryBoxHeight = wrappedProfileLines.length * 32 + 36;
  ensureSpace(summaryBoxHeight + 24);
  drawRoundedRect(MARGIN_X, y, CONTENT_WIDTH, summaryBoxHeight, 12, '#F7F8FA', '#E4E7EC');
  let boxY = y + 20;
  ctx.font = `400 21px ${FONT_STACK}`;
  ctx.fillStyle = '#334155';
  for (const line of wrappedProfileLines) {
    ctx.fillText(line, MARGIN_X + 24, boxY);
    boxY += 32;
  }
  y += summaryBoxHeight + 30;

  // Each debrief record
  debriefs.forEach((item, index) => {
    // Keep heading + metadata + first block together
    ensureSpace(170);

    const seq = String(index + 1).padStart(2, '0');
    drawWrappedText(`${seq}. 与 ${item.personaName} · ${item.stageName}`, {
      font: `700 28px ${FONT_STACK}`,
      color: '#111827',
      lineHeight: 40,
    });

    drawWrappedText(
      `复盘时间：${formatReadableTime(item.createdAt)}   ·   最终好感度：${item.finalAffinity}/100   ·   对话轮次：${item.turnsCount} 轮`,
      {
        font: `500 20px ${FONT_STACK}`,
        color: '#2554C7',
        lineHeight: 32,
      }
    );
    y += 10;

    // Overall verdict
    drawWrappedText('整体表现评价', {
      font: `600 22px ${FONT_STACK}`,
      color: '#1E293B',
      lineHeight: 32,
    });
    drawWrappedText(item.overallVerdict || '暂无评价', {
      font: `400 21px ${FONT_STACK}`,
      color: '#334155',
      lineHeight: 34,
    });
    y += 12;

    // Top growth points
    if (item.topGrowthPoints && item.topGrowthPoints.length > 0) {
      ensureSpace(66);
      drawWrappedText('本次做得好的亮点', {
        font: `600 22px ${FONT_STACK}`,
        color: '#15803D',
        lineHeight: 32,
      });
      item.topGrowthPoints.forEach((pt) => {
        drawWrappedText(`•  ${pt}`, {
          font: `400 21px ${FONT_STACK}`,
          color: '#334155',
          lineHeight: 33,
          x: MARGIN_X + 12,
        });
      });
      y += 12;
    }

    // Recurring habits to fix
    if (item.recurringHabitsToFix && item.recurringHabitsToFix.length > 0) {
      ensureSpace(66);
      drawWrappedText('需要持续修正的高频习惯', {
        font: `600 22px ${FONT_STACK}`,
        color: '#C2410C',
        lineHeight: 32,
      });
      item.recurringHabitsToFix.forEach((habit) => {
        drawWrappedText(`•  ${habit}`, {
          font: `400 21px ${FONT_STACK}`,
          color: '#334155',
          lineHeight: 33,
          x: MARGIN_X + 12,
        });
      });
      y += 12;
    }

    // Next recommended stage & homework callout box
    const homeworkText = maybeMask(`本周现实作业：${item.realLifeHomework || '暂无'}`);
    const nextStageText = maybeMask(`推荐下一阶段：${item.nextRecommendedStage || '按当前节奏巩固'}`);
    ctx.font = `500 21px ${FONT_STACK}`;
    const wrappedNext = wrapCanvasText(ctx, nextStageText, CONTENT_WIDTH - 48);
    const wrappedHw = wrapCanvasText(ctx, homeworkText, CONTENT_WIDTH - 48);
    const calloutHeight = (wrappedNext.length + wrappedHw.length) * 32 + 34;

    ensureSpace(calloutHeight + 20);
    drawRoundedRect(MARGIN_X, y, CONTENT_WIDTH, calloutHeight, 10, '#F0FDF4', '#BBF7D0');
    let calloutY = y + 18;
    ctx.font = `500 21px ${FONT_STACK}`;
    ctx.fillStyle = '#1E293B';
    for (const line of wrappedNext) {
      ctx.fillText(line, MARGIN_X + 24, calloutY);
      calloutY += 32;
    }
    ctx.fillStyle = '#15803D';
    for (const line of wrappedHw) {
      ctx.fillText(line, MARGIN_X + 24, calloutY);
      calloutY += 32;
    }
    y += calloutHeight + 20;

    // Associated Practice Notes (if any)
    if (item.notes && item.notes.length > 0) {
      ensureSpace(72);
      drawWrappedText(`关联演练笔记（${item.notes.length} 条）`, {
        font: `600 22px ${FONT_STACK}`,
        color: '#1D429E',
        lineHeight: 32,
      });
      item.notes.forEach((note) => {
        const turnTag = note.turnIndex > 0 ? `第 ${note.turnIndex} 轮` : '开场阶段';
        drawWrappedText(`[${note.category} · ${turnTag}]  ${note.content}`, {
          font: `400 20px ${FONT_STACK}`,
          color: '#334155',
          lineHeight: 32,
          x: MARGIN_X + 12,
        });
        if (note.linkedMessageText) {
          drawWrappedText(
            `引用 ${note.linkedMessageSpeaker || '对话'}：“${note.linkedMessageText}”`,
            {
              font: `400 18px ${FONT_STACK}`,
              color: '#64748B',
              lineHeight: 28,
              x: MARGIN_X + 28,
            }
          );
        }
      });
      y += 14;
    }

    if (index < debriefs.length - 1) {
      drawRule('#E4E7EC');
      y += 10;
    }
  });

  // Stamp page numbers on every page
  const totalPages = canvases.length;
  canvases.forEach((pageCanvas, idx) => {
    const pCtx = pageCanvas.getContext('2d');
    if (!pCtx) return;
    pCtx.textBaseline = 'top';
    pCtx.strokeStyle = '#F1F5F9';
    pCtx.lineWidth = 1;
    pCtx.beginPath();
    pCtx.moveTo(MARGIN_X, PAGE_HEIGHT - 68);
    pCtx.lineTo(PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 68);
    pCtx.stroke();

    pCtx.font = `400 18px ${FONT_STACK}`;
    pCtx.fillStyle = '#94A3B8';
    pCtx.fillText('基于 goutoujunshi 基础学习包 · 仅供个人沟通复盘存档', MARGIN_X, PAGE_HEIGHT - 54);

    const pageLabel = `第 ${idx + 1} / ${totalPages} 页`;
    const labelWidth = pCtx.measureText(pageLabel).width;
    pCtx.fillText(pageLabel, PAGE_WIDTH - MARGIN_X - labelWidth, PAGE_HEIGHT - 54);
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
  const suffix = scopeLabel ? `-${sanitizeFileSegment(scopeLabel)}` : '';
  const filename = `同频演练室-复盘档案${suffix}-${dateTag}.pdf`;
  doc.save(filename);
  return filename;
}
