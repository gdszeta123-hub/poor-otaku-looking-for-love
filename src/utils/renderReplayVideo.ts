import type { CoachDimensionScores } from '../types/training';
import type { ReplayStep, ReplayTimeline, TurningPointKind } from './replayTimeline';

export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 720;

const FONT_STACK =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Source Han Sans SC", -apple-system, BlinkMacSystemFont, sans-serif';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines?: number
): string[] {
  const clean = (text || '').replace(/\r\n/g, '\n');
  const paragraphs = clean.split('\n');
  const out: string[] = [];

  for (const para of paragraphs) {
    if (!para) {
      out.push('');
      continue;
    }
    let current = '';
    for (const ch of Array.from(para)) {
      const next = current + ch;
      if (ctx.measureText(next).width > maxWidth && current.length > 0) {
        out.push(current);
        current = ch;
      } else {
        current = next;
      }
    }
    if (current) out.push(current);
  }

  if (maxLines && out.length > maxLines) {
    const sliced = out.slice(0, maxLines);
    const last = sliced[maxLines - 1];
    sliced[maxLines - 1] = last.length > 2 ? `${last.slice(0, -1)}…` : `${last}…`;
    return sliced;
  }

  return out.length > 0 ? out : [''];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1.5
) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function getTurningColor(kind?: TurningPointKind): { main: string; bg: string; border: string } {
  switch (kind) {
    case 'surge':
      return { main: '#15803D', bg: '#F0FDF4', border: '#86EFAC' };
    case 'drop':
      return { main: '#C2410C', bg: '#FFF7ED', border: '#FDBA74' };
    case 'twist':
      return { main: '#B45309', bg: '#FFFBEB', border: '#FCD34D' };
    case 'breakthrough':
      return { main: '#2554C7', bg: '#EEF3FC', border: '#93C5FD' };
    default:
      return { main: '#2554C7', bg: '#F8FAFF', border: '#DBEAFE' };
  }
}

function drawEmotionalCurveCard(
  ctx: CanvasRenderingContext2D,
  timeline: ReplayTimeline,
  timeMs: number,
  x: number,
  y: number,
  w: number,
  h: number,
  showAllComplete = false
) {
  drawRoundedRect(ctx, x, y, w, h, 16, '#FFFFFF', '#E4E7EC', 1.5);

  const pts = timeline.curvePoints;
  // Determine interpolated current affinity
  let currentAffinity = timeline.initialAffinity;
  if (showAllComplete) {
    currentAffinity = timeline.finalAffinity;
  } else if (pts.length > 0) {
    for (let i = 0; i < pts.length; i++) {
      if (timeMs >= pts[i].timeMs) {
        currentAffinity = pts[i].affinity;
        if (i + 1 < pts.length && timeMs < pts[i + 1].timeMs) {
          const frac = clamp01(
            (timeMs - pts[i].timeMs) / Math.max(1, pts[i + 1].timeMs - pts[i].timeMs)
          );
          currentAffinity = pts[i].affinity + (pts[i + 1].affinity - pts[i].affinity) * easeOutCubic(frac);
        }
      }
    }
  }
  const roundedNow = Math.round(currentAffinity);
  const deltaFromStart = roundedNow - timeline.initialAffinity;

  // Card header
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = `700 18px ${FONT_STACK}`;
  ctx.fillStyle = '#111827';
  ctx.fillText('实时情感波动曲线', x + 22, y + 18);

  // Live affinity badge on right
  const badgeText = `温度 ${roundedNow}/100${
    deltaFromStart !== 0 ? ` (${deltaFromStart > 0 ? `+${deltaFromStart}` : deltaFromStart})` : ''
  }`;
  ctx.font = `700 15px ${FONT_STACK}`;
  const bw = ctx.measureText(badgeText).width + 24;
  const badgeColor =
    roundedNow >= 70
      ? { bg: '#F0FDF4', text: '#15803D', border: '#BBF7D0' }
      : roundedNow >= 45
      ? { bg: '#EEF3FC', text: '#1D429E', border: '#C7D7F7' }
      : { bg: '#FFF7ED', text: '#C2410C', border: '#FED7AA' };
  drawRoundedRect(ctx, x + w - bw - 20, y + 14, bw, 28, 8, badgeColor.bg, badgeColor.border, 1);
  ctx.fillStyle = badgeColor.text;
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, x + w - bw / 2 - 20, y + 20);
  ctx.textAlign = 'left';

  // Plot region
  const plotX = x + 48;
  const plotY = y + 60;
  const plotW = w - 74;
  const plotH = h - 98;

  // Horizontal grid lines at 20, 40, 60, 80, 100
  const yForVal = (val: number) => plotY + plotH - (clamp01(val / 100) * plotH);
  ctx.font = `500 12px ${FONT_STACK}`;
  for (const val of [20, 40, 60, 80, 100]) {
    const gy = yForVal(val);
    ctx.strokeStyle = val === 60 ? '#CBD5E1' : '#F1F5F9';
    ctx.lineWidth = val === 60 ? 1.2 : 1;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'right';
    ctx.fillText(String(val), plotX - 8, gy - 6);
  }
  ctx.textAlign = 'left';

  if (pts.length < 2) return;

  const xForIdx = (idx: number) => plotX + (idx / (pts.length - 1)) * plotW;

  // Compute animated visible polyline up to timeMs
  const drawCoords: { x: number; y: number; ptIndex: number; turningKind?: TurningPointKind; delta: number }[] = [];
  if (showAllComplete) {
    pts.forEach((pt, idx) => {
      drawCoords.push({
        x: xForIdx(idx),
        y: yForVal(pt.affinity),
        ptIndex: idx,
        turningKind: pt.turningKind,
        delta: pt.delta,
      });
    });
  } else {
    drawCoords.push({
      x: xForIdx(0),
      y: yForVal(pts[0].affinity),
      ptIndex: 0,
      turningKind: pts[0].turningKind,
      delta: pts[0].delta,
    });
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      if (timeMs >= curr.timeMs) {
        drawCoords.push({
          x: xForIdx(i),
          y: yForVal(curr.affinity),
          ptIndex: i,
          turningKind: curr.turningKind,
          delta: curr.delta,
        });
      } else if (timeMs > prev.timeMs) {
        const frac = easeOutCubic((timeMs - prev.timeMs) / Math.max(1, curr.timeMs - prev.timeMs));
        const ix = xForIdx(i - 1) + (xForIdx(i) - xForIdx(i - 1)) * frac;
        const iy = yForVal(prev.affinity + (curr.affinity - prev.affinity) * frac);
        drawCoords.push({ x: ix, y: iy, ptIndex: -1, delta: 0 });
        break;
      } else {
        break;
      }
    }
  }

  // Ghost full trajectory preview (very light dashed guide)
  ctx.save();
  ctx.setLineDash([4, 5]);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  pts.forEach((pt, idx) => {
    const px = xForIdx(idx);
    const py = yForVal(pt.affinity);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.restore();

  // Gradient area fill under active curve
  if (drawCoords.length >= 2) {
    const grad = ctx.createLinearGradient(0, plotY, 0, plotY + plotH);
    grad.addColorStop(0, 'rgba(37, 84, 199, 0.22)');
    grad.addColorStop(1, 'rgba(37, 84, 199, 0.01)');

    ctx.beginPath();
    ctx.moveTo(drawCoords[0].x, plotY + plotH);
    drawCoords.forEach((c) => ctx.lineTo(c.x, c.y));
    ctx.lineTo(drawCoords[drawCoords.length - 1].x, plotY + plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Main active curve stroke
    ctx.beginPath();
    drawCoords.forEach((c, i) => {
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    ctx.strokeStyle = '#2554C7';
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Draw reached turn dots + turning point beacons
  drawCoords.forEach((c, idx) => {
    const isHead = idx === drawCoords.length - 1 && !showAllComplete;
    if (c.turningKind) {
      const tc = getTurningColor(c.turningKind);
      // Glow halo
      ctx.beginPath();
      ctx.arc(c.x, c.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = tc.bg;
      ctx.fill();
      ctx.strokeStyle = tc.main;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = tc.main;
      ctx.fill();

      // Compact delta tag above/below
      const tag =
        c.turningKind === 'surge'
          ? `▲ +${c.delta}`
          : c.turningKind === 'drop'
          ? `▼ ${c.delta}`
          : c.turningKind === 'breakthrough'
          ? '★ 突破'
          : '⚡ 突发';
      ctx.font = `700 12px ${FONT_STACK}`;
      ctx.fillStyle = tc.main;
      ctx.textAlign = 'center';
      ctx.fillText(tag, c.x, c.y < plotY + 26 ? c.y + 15 : c.y - 25);
      ctx.textAlign = 'left';
    } else if (isHead) {
      // Pulsing active playback cursor
      const pulse = 8 + Math.sin(timeMs / 180) * 3;
      ctx.beginPath();
      ctx.arc(c.x, c.y, pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(37, 84, 199, 0.18)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(c.x, c.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#2554C7';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(c.x, c.y, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    } else if (c.ptIndex >= 0) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#2554C7';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });

  // X-axis labels
  ctx.font = `500 12px ${FONT_STACK}`;
  ctx.fillStyle = '#64748B';
  ctx.textAlign = 'center';
  const labelStep = pts.length > 8 ? 2 : 1;
  pts.forEach((pt, idx) => {
    if (idx === 0 || idx === pts.length - 1 || idx % labelStep === 0) {
      ctx.fillText(pt.turnLabel, xForIdx(idx), plotY + plotH + 10);
    }
  });
  ctx.textAlign = 'left';
}

function drawIntroFrame(
  ctx: CanvasRenderingContext2D,
  timeline: ReplayTimeline,
  progress: number
) {
  // Subtle studio background
  const bg = ctx.createLinearGradient(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
  bg.addColorStop(0, '#F8FAFF');
  bg.addColorStop(1, '#EEF3FC');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);

  // Decorative top accent line
  const lineProgress = easeOutCubic(progress * 1.4);
  ctx.fillStyle = '#2554C7';
  ctx.fillRect(0, 0, VIDEO_WIDTH * lineProgress, 7);

  const cardAnim = easeOutCubic(progress * 1.25);
  const offsetY = (1 - cardAnim) * 28;
  ctx.save();
  ctx.globalAlpha = clamp01(cardAnim * 1.2);

  // Central editorial slate card
  const cw = 920;
  const ch = 430;
  const cx = (VIDEO_WIDTH - cw) / 2;
  const cy = (VIDEO_HEIGHT - ch) / 2 + offsetY;
  drawRoundedRect(ctx, cx, cy, cw, ch, 24, '#FFFFFF', '#DBEAFE', 2);

  // Top label
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `600 18px ${FONT_STACK}`;
  ctx.fillStyle = '#2554C7';
  ctx.fillText('同频演练室 · 对话情感波动与关键转折回放', VIDEO_WIDTH / 2, cy + 48);

  // Main title
  ctx.font = `700 44px ${FONT_STACK}`;
  ctx.fillStyle = '#111827';
  ctx.fillText(`与 ${timeline.personaName} 的演练录像回放`, VIDEO_WIDTH / 2, cy + 92);

  // Stage + Scenario subtitle
  const sub = [
    timeline.stageName,
    timeline.scenarioTitle ? `剧本：${timeline.scenarioTitle}` : null,
    timeline.personaMeta,
  ]
    .filter(Boolean)
    .join('  ·  ');
  ctx.font = `400 20px ${FONT_STACK}`;
  ctx.fillStyle = '#64748B';
  ctx.fillText(sub, VIDEO_WIDTH / 2, cy + 160);

  // 3 KPI blocks
  const stats = [
    { label: '互动轮次', value: `${timeline.turnsCount} 轮`, color: '#111827' },
    {
      label: '情感温度走势',
      value: `${timeline.initialAffinity} → ${timeline.finalAffinity}`,
      color: timeline.finalAffinity >= timeline.initialAffinity ? '#15803D' : '#C2410C',
    },
    {
      label: '捕捉关键转折',
      value: `${timeline.turningPoints.length} 个节点`,
      color: '#2554C7',
    },
  ];
  const statW = 240;
  const statGap = 24;
  const startX = VIDEO_WIDTH / 2 - (statW * 3 + statGap * 2) / 2;
  stats.forEach((st, i) => {
    const sx = startX + i * (statW + statGap);
    const sy = cy + 228;
    drawRoundedRect(ctx, sx, sy, statW, 114, 14, '#FAFBFD', '#E4E7EC', 1.5);
    ctx.font = `500 15px ${FONT_STACK}`;
    ctx.fillStyle = '#64748B';
    ctx.fillText(st.label, sx + statW / 2, sy + 22);
    ctx.font = `700 30px ${FONT_STACK}`;
    ctx.fillStyle = st.color;
    ctx.fillText(st.value, sx + statW / 2, sy + 54);
  });

  ctx.restore();
  ctx.textAlign = 'left';
}

function drawOutroFrame(
  ctx: CanvasRenderingContext2D,
  timeline: ReplayTimeline,
  progress: number
) {
  ctx.fillStyle = '#F7F8FA';
  ctx.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
  ctx.fillStyle = '#2554C7';
  ctx.fillRect(0, 0, VIDEO_WIDTH, 6);

  const anim = easeOutCubic(progress * 1.4);
  ctx.save();
  ctx.globalAlpha = clamp01(anim * 1.2);

  // Header
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = `700 30px ${FONT_STACK}`;
  ctx.fillStyle = '#111827';
  ctx.fillText(`复盘定格 · 与 ${timeline.personaName} 的本轮全景总结`, 48, 34);

  ctx.font = `500 16px ${FONT_STACK}`;
  ctx.fillStyle = '#64748B';
  ctx.fillText(
    `${timeline.stageName}  ·  起始温度 ${timeline.initialAffinity} → 最终温度 ${timeline.finalAffinity}/100  ·  共 ${timeline.turnsCount} 轮`,
    48,
    74
  );

  // Left: Complete Emotional Curve
  drawEmotionalCurveCard(ctx, timeline, timeline.totalDurationMs, 48, 116, 620, 326, true);

  // Right: 5-Dimension Mini Bars (or Key Turning Points Summary)
  const rx = 692;
  const ry = 116;
  const rw = VIDEO_WIDTH - rx - 48;
  const rh = 326;
  drawRoundedRect(ctx, rx, ry, rw, rh, 16, '#FFFFFF', '#E4E7EC', 1.5);

  if (timeline.dimensionScores) {
    ctx.font = `700 18px ${FONT_STACK}`;
    ctx.fillStyle = '#111827';
    ctx.fillText('五维沟通表现概览', rx + 24, ry + 20);

    const dims: { key: keyof CoachDimensionScores; label: string }[] = [
      { key: 'humor', label: '幽默感' },
      { key: 'empathy', label: '共情力' },
      { key: 'topicContinuity', label: '话题延续度' },
      { key: 'attraction', label: '吸引力' },
      { key: 'sincerity', label: '诚恳度' },
    ];
    let dy = ry + 62;
    dims.forEach((d) => {
      const score = Math.round(timeline.dimensionScores![d.key] * anim);
      ctx.font = `500 16px ${FONT_STACK}`;
      ctx.fillStyle = '#334155';
      ctx.fillText(d.label, rx + 24, dy);

      ctx.font = `700 16px ${FONT_STACK}`;
      ctx.fillStyle = '#1D429E';
      ctx.textAlign = 'right';
      ctx.fillText(`${score}`, rx + rw - 24, dy);
      ctx.textAlign = 'left';

      const trackW = rw - 48;
      drawRoundedRect(ctx, rx + 24, dy + 24, trackW, 9, 5, '#F1F5F9');
      drawRoundedRect(
        ctx,
        rx + 24,
        dy + 24,
        Math.max(8, (trackW * score) / 100),
        9,
        5,
        score >= 80 ? '#15803D' : score >= 65 ? '#2554C7' : '#D97706'
      );
      dy += 49;
    });
  } else {
    ctx.font = `700 18px ${FONT_STACK}`;
    ctx.fillStyle = '#111827';
    ctx.fillText('关键转折回顾', rx + 24, ry + 20);
    let ty = ry + 62;
    timeline.turningPoints.slice(0, 4).forEach((tp) => {
      const tc = getTurningColor(tp.kind);
      drawRoundedRect(ctx, rx + 24, ty, rw - 48, 52, 10, tc.bg, tc.border, 1);
      ctx.font = `600 15px ${FONT_STACK}`;
      ctx.fillStyle = tc.main;
      ctx.fillText(`第 ${tp.turnNumber} 轮 · ${tp.label}`, rx + 36, ty + 8);
      ctx.font = `400 14px ${FONT_STACK}`;
      ctx.fillStyle = '#334155';
      const lines = wrapLines(ctx, tp.summary, rw - 72, 1);
      ctx.fillText(lines[0], rx + 36, ty + 29);
      ty += 62;
    });
  }

  // Bottom: Overall Verdict Callout
  const bx = 48;
  const by = 466;
  const bw = VIDEO_WIDTH - 96;
  const bh = 204;
  drawRoundedRect(ctx, bx, by, bw, bh, 16, '#F8FAFF', '#DBEAFE', 1.5);
  ctx.font = `700 17px ${FONT_STACK}`;
  ctx.fillStyle = '#1D429E';
  ctx.fillText('深度总评', bx + 28, by + 22);

  ctx.font = `500 20px ${FONT_STACK}`;
  ctx.fillStyle = '#111827';
  const verdictLines = wrapLines(ctx, timeline.overallVerdict, bw - 56, 4);
  let vy = by + 56;
  verdictLines.forEach((line) => {
    ctx.fillText(line, bx + 28, vy);
    vy += 32;
  });

  ctx.restore();
}

export function drawReplayFrame(
  ctx: CanvasRenderingContext2D,
  timeline: ReplayTimeline,
  rawTimeMs: number
) {
  const timeMs = Math.max(0, Math.min(timeline.totalDurationMs, rawTimeMs));

  // 1. Intro slate
  if (timeMs < timeline.introDurationMs) {
    drawIntroFrame(ctx, timeline, timeMs / Math.max(1, timeline.introDurationMs));
    return;
  }

  // 2. Outro summary slate
  if (timeMs >= timeline.outroStartMs) {
    const outroDur = Math.max(1, timeline.totalDurationMs - timeline.outroStartMs);
    drawOutroFrame(ctx, timeline, (timeMs - timeline.outroStartMs) / outroDur);
    return;
  }

  // 3. Main dual-pane animated conversation & emotional curve stage
  ctx.fillStyle = '#F7F8FA';
  ctx.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);

  // Find active step index
  let activeIdx = 0;
  for (let i = 0; i < timeline.steps.length; i++) {
    if (timeMs >= timeline.steps[i].startMs) {
      activeIdx = i;
    } else {
      break;
    }
  }
  const activeStep: ReplayStep | undefined = timeline.steps[activeIdx];
  const stepElapsed = activeStep ? timeMs - activeStep.startMs : 0;
  const stepAnim = activeStep ? easeOutCubic(stepElapsed / 420) : 1;

  // Top Studio Header Bar (64px)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, VIDEO_WIDTH, 64);
  ctx.strokeStyle = '#E4E7EC';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(VIDEO_WIDTH, 64);
  ctx.stroke();

  // Blue progress underline on header
  const totalFrac = clamp01(timeMs / Math.max(1, timeline.totalDurationMs));
  ctx.fillStyle = '#2554C7';
  ctx.fillRect(0, 61, VIDEO_WIDTH * totalFrac, 3);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `700 20px ${FONT_STACK}`;
  ctx.fillStyle = '#111827';
  ctx.fillText(`同频演练室 · 对话录像回放`, 32, 32);

  ctx.font = `500 15px ${FONT_STACK}`;
  ctx.fillStyle = '#64748B';
  ctx.fillText(
    `与 ${timeline.personaName} · ${timeline.stageName}${
      timeline.scenarioTitle ? ` · ${timeline.scenarioTitle}` : ''
    }`,
    316,
    33
  );

  // Right header counter
  const turnText = activeStep
    ? `第 ${Math.max(1, activeStep.turnNumber)} / ${Math.max(1, timeline.turnsCount)} 轮  ·  ${formatClock(timeMs)} / ${formatClock(timeline.totalDurationMs)}`
    : `${formatClock(timeMs)} / ${formatClock(timeline.totalDurationMs)}`;
  ctx.textAlign = 'right';
  ctx.font = `600 15px ${FONT_STACK}`;
  ctx.fillStyle = '#1D429E';
  ctx.fillText(turnText, VIDEO_WIDTH - 32, 32);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // LEFT STAGE (56%): Animated Chat Stream
  const leftX = 32;
  const leftY = 84;
  const leftW = 688;
  const leftH = VIDEO_HEIGHT - 108;
  drawRoundedRect(ctx, leftX, leftY, leftW, leftH, 16, '#FFFFFF', '#E4E7EC', 1.5);

  // Left card mini header
  ctx.font = `600 15px ${FONT_STACK}`;
  ctx.fillStyle = '#64748B';
  ctx.fillText('对话实录动态回放', leftX + 22, leftY + 16);
  if (activeStep?.moodLabel) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1D429E';
    ctx.fillText(`${timeline.personaName}状态：${activeStep.moodLabel}`, leftX + leftW - 22, leftY + 16);
    ctx.textAlign = 'left';
  }
  ctx.strokeStyle = '#F1F5F9';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(leftX + 18, leftY + 46);
  ctx.lineTo(leftX + leftW - 18, leftY + 46);
  ctx.stroke();

  // Render rolling window of visible messages up to activeIdx (latest 4 messages fitted cleanly)
  const visibleSteps = timeline.steps.slice(Math.max(0, activeIdx - 3), activeIdx + 1);
  const streamTop = leftY + 58;
  const streamBottom = leftY + leftH - 18;

  // Pre-measure heights from newest backwards to keep active bubble fully visible
  interface MeasuredBubble {
    step: ReplayStep;
    isNewest: boolean;
    lines: string[];
    osLines: string[];
    height: number;
  }

  const measured: MeasuredBubble[] = [];
  for (let i = visibleSteps.length - 1; i >= 0; i--) {
    const s = visibleSteps[i];
    const isNewest = i === visibleSteps.length - 1;
    const isSystem = s.role === 'system';
    const maxBubbleTextW = isSystem ? leftW - 100 : leftW - 165;
    ctx.font = isSystem ? `500 15px ${FONT_STACK}` : `400 17px ${FONT_STACK}`;
    const lines = wrapLines(ctx, s.text, maxBubbleTextW, isNewest ? 5 : 3);
    ctx.font = `400 14px ${FONT_STACK}`;
    const osLines =
      s.role === 'persona' && s.innerThought && isNewest
        ? wrapLines(ctx, `内心OS：${s.innerThought}`, leftW - 150, 2)
        : [];
    const h = isSystem
      ? lines.length * 23 + (s.twistTitle ? 48 : 28)
      : 26 + lines.length * 26 + 22 + (osLines.length > 0 ? osLines.length * 21 + 18 : 0);

    const usedH = measured.reduce((sum, item) => sum + item.height + 14, 0);
    if (usedH + h <= streamBottom - streamTop || measured.length === 0) {
      measured.unshift({ step: s, isNewest, lines, osLines, height: h });
    }
  }

  let curY = streamTop + 4;
  measured.forEach((item) => {
    const { step: s, isNewest, lines, osLines } = item;
    ctx.save();
    if (isNewest) {
      ctx.globalAlpha = clamp01(stepAnim * 1.15);
      ctx.translate(0, (1 - stepAnim) * 16);
    } else {
      ctx.globalAlpha = 0.86;
    }

    if (s.role === 'system') {
      const boxW = leftW - 56;
      const boxX = leftX + 28;
      const isTwist = Boolean(s.twistTitle);
      const boxH = lines.length * 23 + (isTwist ? 46 : 24);
      drawRoundedRect(
        ctx,
        boxX,
        curY,
        boxW,
        boxH,
        12,
        isTwist ? '#FFF9F2' : '#F1F5F9',
        isTwist ? '#FED7AA' : '#E2E8F0',
        1.2
      );
      let sy = curY + 12;
      if (isTwist) {
        ctx.font = `700 15px ${FONT_STACK}`;
        ctx.fillStyle = '#C2410C';
        ctx.fillText(`⚡ 突发事件卡 · ${s.twistTitle}（${s.twistCategory || '临场考验'}）`, boxX + 18, sy);
        sy += 24;
      }
      ctx.font = `400 15px ${FONT_STACK}`;
      ctx.fillStyle = isTwist ? '#7C2D12' : '#475569';
      lines.forEach((line) => {
        ctx.fillText(line, boxX + 18, sy);
        sy += 23;
      });
      curY += boxH + 14;
    } else {
      const isUser = s.role === 'user';
      // Measure tight bubble width
      ctx.font = `400 17px ${FONT_STACK}`;
      const widestLine = lines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);
      const bubbleW = Math.min(leftW - 120, Math.max(180, widestLine + 36));
      const bubbleH = lines.length * 26 + 22;

      // Speaker metadata line
      ctx.font = `600 13px ${FONT_STACK}`;
      if (isUser) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#1D429E';
        ctx.fillText(`${s.speakerName} · 第 ${s.turnNumber} 轮`, leftX + leftW - 24, curY);
        ctx.textAlign = 'left';
      } else {
        ctx.fillStyle = '#475569';
        const deltaStr =
          s.affinityDelta !== 0
            ? `  ·  好感 ${s.affinityDelta > 0 ? `+${s.affinityDelta}` : s.affinityDelta}`
            : '';
        ctx.fillText(`${s.speakerName}${deltaStr}`, leftX + 68, curY);
      }

      const bubbleY = curY + 22;
      if (isUser) {
        const bx = leftX + leftW - 24 - bubbleW;
        drawRoundedRect(ctx, bx, bubbleY, bubbleW, bubbleH, 14, '#2554C7');
        ctx.font = `400 17px ${FONT_STACK}`;
        ctx.fillStyle = '#FFFFFF';
        let ty = bubbleY + 11;
        lines.forEach((line) => {
          ctx.fillText(line, bx + 18, ty);
          ty += 26;
        });
      } else {
        // Avatar badge
        const ax = leftX + 22;
        ctx.beginPath();
        ctx.arc(ax + 18, bubbleY + 20, 18, 0, Math.PI * 2);
        ctx.fillStyle = '#EEF3FC';
        ctx.fill();
        ctx.strokeStyle = '#C7D7F7';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.font = `700 13px ${FONT_STACK}`;
        ctx.fillStyle = '#1D429E';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(timeline.personaName.slice(0, 2), ax + 18, bubbleY + 20);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        const bx = leftX + 68;
        const borderStroke = s.turningPoint
          ? getTurningColor(s.turningPoint.kind).main
          : '#E4E7EC';
        drawRoundedRect(
          ctx,
          bx,
          bubbleY,
          bubbleW,
          bubbleH,
          14,
          '#FAFBFD',
          borderStroke,
          s.turningPoint ? 2 : 1.5
        );
        ctx.font = `400 17px ${FONT_STACK}`;
        ctx.fillStyle = '#111827';
        let ty = bubbleY + 11;
        lines.forEach((line) => {
          ctx.fillText(line, bx + 18, ty);
          ty += 26;
        });
      }

      let nextY = bubbleY + bubbleH;
      if (osLines.length > 0) {
        nextY += 8;
        const osBoxH = osLines.length * 21 + 14;
        const osW = leftW - 110;
        drawRoundedRect(ctx, leftX + 68, nextY, osW, osBoxH, 10, '#F1F5F9', '#E2E8F0', 1);
        ctx.font = `400 14px ${FONT_STACK}`;
        ctx.fillStyle = '#475569';
        let oy = nextY + 7;
        osLines.forEach((line) => {
          ctx.fillText(line, leftX + 80, oy);
          oy += 21;
        });
        nextY += osBoxH;
      }

      curY = nextY + 14;
    }

    ctx.restore();
  });

  // RIGHT STAGE (44%): Top Emotional Curve + Bottom Turning Point / Coach Spotlight
  const rightX = leftX + leftW + 20;
  const rightW = VIDEO_WIDTH - rightX - 32;
  const curveH = 318;
  drawEmotionalCurveCard(ctx, timeline, timeMs, rightX, leftY, rightW, curveH, false);

  // Bottom Right Card: Turning Point / Coach Real-Time Spotlight
  const spotY = leftY + curveH + 18;
  const spotH = leftH - curveH - 18;
  const activeTp = activeStep?.turningPoint;
  const tc = getTurningColor(activeTp?.kind);

  drawRoundedRect(
    ctx,
    rightX,
    spotY,
    rightW,
    spotH,
    16,
    activeTp ? tc.bg : '#FFFFFF',
    activeTp ? tc.border : '#E4E7EC',
    activeTp ? 2 : 1.5
  );

  let sy = spotY + 20;
  if (activeTp) {
    drawRoundedRect(ctx, rightX + 20, sy, 108, 26, 6, tc.main);
    ctx.font = `700 13px ${FONT_STACK}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText('关键转折点', rightX + 74, sy + 6);
    ctx.textAlign = 'left';

    ctx.font = `700 18px ${FONT_STACK}`;
    ctx.fillStyle = tc.main;
    ctx.fillText(activeTp.label, rightX + 138, sy + 3);
    sy += 38;

    ctx.font = `500 16px ${FONT_STACK}`;
    ctx.fillStyle = '#1E293B';
    const tpLines = wrapLines(ctx, activeTp.summary, rightW - 44, 4);
    tpLines.forEach((line) => {
      ctx.fillText(line, rightX + 22, sy);
      sy += 26;
    });
  } else {
    // Show latest reached coach insight or turning-point overview
    const latestScoredStep = [...timeline.steps.slice(0, activeIdx + 1)]
      .reverse()
      .find((s) => s.coachHighlight || s.coachMainFix);

    ctx.font = `700 17px ${FONT_STACK}`;
    ctx.fillStyle = '#111827';
    ctx.fillText(
      latestScoredStep?.reciprocitySignal
        ? `当轮节奏信号 · ${latestScoredStep.reciprocitySignal}`
        : '本场关键转折观测台',
      rightX + 22,
      sy
    );
    sy += 34;

    if (latestScoredStep) {
      if (latestScoredStep.coachHighlight) {
        ctx.font = `600 14px ${FONT_STACK}`;
        ctx.fillStyle = '#15803D';
        ctx.fillText('亮点捕捉', rightX + 22, sy);
        sy += 22;
        ctx.font = `400 15px ${FONT_STACK}`;
        ctx.fillStyle = '#334155';
        const hlLines = wrapLines(ctx, latestScoredStep.coachHighlight, rightW - 44, 2);
        hlLines.forEach((line) => {
          ctx.fillText(line, rightX + 22, sy);
          sy += 22;
        });
        sy += 10;
      }
      if (latestScoredStep.coachMainFix) {
        ctx.font = `600 14px ${FONT_STACK}`;
        ctx.fillStyle = '#C2410C';
        ctx.fillText('优先精进', rightX + 22, sy);
        sy += 22;
        ctx.font = `400 15px ${FONT_STACK}`;
        ctx.fillStyle = '#334155';
        const fixLines = wrapLines(ctx, latestScoredStep.coachMainFix, rightW - 44, 2);
        fixLines.forEach((line) => {
          ctx.fillText(line, rightX + 22, sy);
          sy += 22;
        });
      }
    } else {
      ctx.font = `400 15px ${FONT_STACK}`;
      ctx.fillStyle = '#64748B';
      const introLines = wrapLines(
        ctx,
        `对话刚开启，右侧曲线将随每一轮互动实时记录好感度起伏与关键转折。`,
        rightW - 44,
        3
      );
      introLines.forEach((line) => {
        ctx.fillText(line, rightX + 22, sy);
        sy += 24;
      });
    }
  }

  // Bottom mini turning point legend inside right card
  if (timeline.turningPoints.length > 0) {
    const legY = spotY + spotH - 34;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rightX + 20, legY - 8);
    ctx.lineTo(rightX + rightW - 20, legY - 8);
    ctx.stroke();

    ctx.font = `500 13px ${FONT_STACK}`;
    ctx.fillStyle = '#64748B';
    const reachedCount = timeline.turningPoints.filter((tp) => timeMs >= tp.timeMs).length;
    ctx.fillText(
      `本场共识别 ${timeline.turningPoints.length} 个关键转折点（已回放 ${reachedCount}/${timeline.turningPoints.length}）`,
      rightX + 22,
      legY
    );
  }
}

export interface RecordedVideoResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
}

function pickSupportedRecorderMime(): { mimeType: string; extension: 'mp4' | 'webm' } {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('当前浏览器不支持 MediaRecorder 视频录制，请直接在上方播放动画回放或更换 Chrome/Edge/Safari。');
  }
  const candidates: { mimeType: string; extension: 'mp4' | 'webm' }[] = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: '', extension: 'webm' };
}

export async function recordReplayVideoBlob(
  timeline: ReplayTimeline,
  onProgress?: (pct: number) => void,
  signal?: AbortSignal
): Promise<RecordedVideoResult> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = VIDEO_WIDTH;
  canvas.height = VIDEO_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('无法初始化视频渲染画布。');
  }

  if (typeof canvas.captureStream !== 'function') {
    throw new Error('当前浏览器不支持 Canvas 视频流录制，请直接在上方预览动画回放。');
  }

  const { mimeType, extension } = pickSupportedRecorderMime();
  const stream = canvas.captureStream(30);
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_200_000 })
    : new MediaRecorder(stream, { videoBitsPerSecond: 3_200_000 });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  return new Promise<RecordedVideoResult>((resolve, reject) => {
    let rafId = 0;
    let settled = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      stream.getTracks().forEach((t) => t.stop());
    };

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    if (signal) {
      signal.addEventListener('abort', () => {
        try {
          if (recorder.state !== 'inactive') recorder.stop();
        } catch {
          // ignore
        }
        fail(new Error('已取消视频录制'));
      });
    }

    recorder.onerror = () => {
      fail(new Error('视频录制过程中发生异常，请重试。'));
    };

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const finalMime = mimeType || 'video/webm';
      const blob = new Blob(chunks, { type: finalMime });
      if (blob.size === 0) {
        reject(new Error('生成的视频数据为空，请重试。'));
        return;
      }
      const url = URL.createObjectURL(blob);
      onProgress?.(100);
      resolve({ blob, url, mimeType: finalMime, extension });
    };

    // Draw initial frame before starting recorder
    drawReplayFrame(ctx, timeline, 0);
    recorder.start(250);
    const startWallMs = performance.now();

    const tick = (now: number) => {
      if (settled) return;
      const elapsed = now - startWallMs;
      const clamped = Math.min(elapsed, timeline.totalDurationMs);
      drawReplayFrame(ctx, timeline, clamped);
      onProgress?.(Math.min(99, Math.round((clamped / Math.max(1, timeline.totalDurationMs)) * 100)));

      if (elapsed >= timeline.totalDurationMs) {
        // Hold final frame briefly so video ends cleanly
        window.setTimeout(() => {
          if (!settled && recorder.state !== 'inactive') {
            recorder.stop();
          }
        }, 160);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}
