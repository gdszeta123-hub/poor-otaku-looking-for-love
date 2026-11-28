import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  Film,
  Info,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Video,
  Zap,
} from 'lucide-react';
import type { ChatMessage, Persona, SessionDebrief, UserProfile } from '../types/training';
import {
  buildReplayTimeline,
  type ReplayTurningPoint,
  type TurningPointKind,
} from '../utils/replayTimeline';
import {
  drawReplayFrame,
  recordReplayVideoBlob,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  type RecordedVideoResult,
} from '../utils/renderReplayVideo';

interface SessionReplayVideoPanelProps {
  debrief: SessionDebrief;
  messages: ChatMessage[];
  userProfile: UserProfile;
  persona?: Persona;
}

const SPEED_OPTIONS = [0.75, 1, 1.5] as const;

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function getTurningBadgeStyle(kind: TurningPointKind): {
  bg: string;
  border: string;
  text: string;
  dot: string;
  icon: 'up' | 'down' | 'twist' | 'star';
} {
  switch (kind) {
    case 'surge':
      return {
        bg: 'bg-[#F0FDF4]',
        border: 'border-[#BBF7D0]',
        text: 'text-[#15803D]',
        dot: 'bg-[#15803D]',
        icon: 'up',
      };
    case 'drop':
      return {
        bg: 'bg-[#FFF7ED]',
        border: 'border-[#FED7AA]',
        text: 'text-[#C2410C]',
        dot: 'bg-[#C2410C]',
        icon: 'down',
      };
    case 'twist':
      return {
        bg: 'bg-[#FFFBEB]',
        border: 'border-[#FDE68A]',
        text: 'text-[#B45309]',
        dot: 'bg-[#D97706]',
        icon: 'twist',
      };
    case 'breakthrough':
      return {
        bg: 'bg-[#EEF3FC]',
        border: 'border-[#C7D7F7]',
        text: 'text-[#1D429E]',
        dot: 'bg-[#2554C7]',
        icon: 'star',
      };
  }
}

export function SessionReplayVideoPanel({
  debrief,
  messages,
  userProfile,
  persona,
}: SessionReplayVideoPanelProps) {
  const timeline = useMemo(
    () => buildReplayTimeline({ debrief, messages, userProfile, persona }),
    [debrief, messages, userProfile, persona]
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number>(0);
  const lastFrameWallRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<(typeof SPEED_OPTIONS)[number]>(1);
  const [viewMode, setViewMode] = useState<'canvas' | 'video'>('canvas');

  const [isRecording, setIsRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [recordedVideo, setRecordedVideo] = useState<RecordedVideoResult | null>(null);
  const [downloadedFlag, setDownloadedFlag] = useState(false);

  // Reset playback state if timeline changes
  useEffect(() => {
    setCurrentTimeMs(0);
    setIsPlaying(true);
    setViewMode('canvas');
    setRecordError(null);
  }, [timeline]);

  // Revoke object URL on unmount or replacement
  useEffect(() => {
    return () => {
      if (recordedVideo?.url) {
        URL.revokeObjectURL(recordedVideo.url);
      }
    };
  }, [recordedVideo]);

  // Cancel any in-flight recording on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Draw canvas whenever currentTimeMs or viewMode changes
  useEffect(() => {
    if (viewMode !== 'canvas') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawReplayFrame(ctx, timeline, currentTimeMs);
  }, [timeline, currentTimeMs, viewMode]);

  // Playback animation loop
  useEffect(() => {
    if (!isPlaying || viewMode !== 'canvas') {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    lastFrameWallRef.current = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(100, Math.max(0, now - lastFrameWallRef.current));
      lastFrameWallRef.current = now;

      setCurrentTimeMs((prev) => {
        const next = prev + dt * playbackRate;
        if (next >= timeline.totalDurationMs) {
          setIsPlaying(false);
          return timeline.totalDurationMs;
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, playbackRate, timeline.totalDurationMs, viewMode]);

  const handleTogglePlay = () => {
    if (viewMode !== 'canvas') {
      setViewMode('canvas');
    }
    if (!isPlaying && currentTimeMs >= timeline.totalDurationMs - 40) {
      setCurrentTimeMs(0);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const handleRestart = () => {
    setViewMode('canvas');
    setCurrentTimeMs(0);
    setIsPlaying(true);
  };

  const handleJumpToTurningPoint = (tp: ReplayTurningPoint) => {
    setViewMode('canvas');
    setCurrentTimeMs(tp.timeMs);
    setIsPlaying(true);
  };

  const handleRecordVideo = async () => {
    if (isRecording) return;
    setRecordError(null);
    setRecordProgress(0);
    setIsRecording(true);
    setIsPlaying(false);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await recordReplayVideoBlob(
        timeline,
        (pct) => setRecordProgress(pct),
        controller.signal
      );
      setRecordedVideo((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return result;
      });
      setViewMode('video');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '视频合成失败，请稍后重试。';
      if (msg !== '已取消视频录制') {
        setRecordError(msg);
      }
    } finally {
      setIsRecording(false);
      abortRef.current = null;
    }
  };

  const handleCancelRecording = () => {
    abortRef.current?.abort();
  };

  const handleDownloadVideo = () => {
    if (!recordedVideo) return;
    const safeName = (timeline.personaName || '演练对象').replace(/[\\/:*?"<>|\s]+/g, '-');
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `同频演练室-录像回放-${safeName}-${dateStr}.${recordedVideo.extension}`;

    const a = document.createElement('a');
    a.href = recordedVideo.url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setDownloadedFlag(true);
    window.setTimeout(() => setDownloadedFlag(false), 2400);
  };

  // Identify currently active turning point for highlight state
  const activeTurningPointId = useMemo(() => {
    const active = [...timeline.turningPoints]
      .reverse()
      .find((tp) => currentTimeMs >= tp.timeMs && currentTimeMs <= tp.timeMs + 3400);
    return active?.id ?? null;
  }, [timeline.turningPoints, currentTimeMs]);

  const progressPct = Math.min(
    100,
    Math.max(0, (currentTimeMs / Math.max(1, timeline.totalDurationMs)) * 100)
  );

  return (
    <section className="space-y-4">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
            <Film className="w-4 h-4 text-[#2554C7]" />
            <span>对话录像回放与情感曲线动画</span>
          </h3>
          <p className="text-xs text-[#64748B]">
            16:9 高清动态回放本轮对话、实时情感温度曲线与 {timeline.turningPoints.length} 个关键转折节点，支持一键合成视频文件保存。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {recordedVideo && (
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F1F5F9] border border-[#E4E7EC]">
              <button
                type="button"
                onClick={() => setViewMode('canvas')}
                className={`px-2.5 py-1.5 min-h-[36px] sm:min-h-0 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  viewMode === 'canvas'
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-[#526071] hover:text-[#111827]'
                }`}
              >
                互动动画
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setViewMode('video');
                }}
                className={`px-2.5 py-1.5 min-h-[36px] sm:min-h-0 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  viewMode === 'video'
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-[#526071] hover:text-[#111827]'
                }`}
              >
                成品视频 (.{recordedVideo.extension})
              </button>
            </div>
          )}

          {isRecording ? (
            <button
              type="button"
              onClick={handleCancelRecording}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-[#C2410C] bg-[#FFF7ED] border border-[#FED7AA] hover:bg-[#FFEDD5] rounded-lg transition-colors cursor-pointer"
            >
              取消合成 ({recordProgress}%)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleRecordVideo()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] rounded-lg transition-colors cursor-pointer"
            >
              <Video className="w-3.5 h-3.5" />
              {recordedVideo ? '重新合成视频' : '合成可下载录像视频'}
            </button>
          )}

          {recordedVideo && !isRecording && (
            <button
              type="button"
              onClick={handleDownloadVideo}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] hover:bg-[#DCFCE7] rounded-lg transition-colors cursor-pointer"
            >
              {downloadedFlag ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  已开始下载
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  下载视频 (.{recordedVideo.extension})
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Recording Progress Bar */}
      {isRecording && (
        <div className="rounded-xl border border-[#DBEAFE] bg-[#F8FAFF] p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#1D429E] flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              正在逐帧合成 1280×720 高清录像视频（请保持当前窗口开启）...
            </span>
            <span className="font-mono-num font-semibold text-[#2554C7]">{recordProgress}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#E0EAFA] overflow-hidden">
            <div
              className="h-full bg-[#2554C7] transition-all duration-150"
              style={{ width: `${recordProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Recording Error */}
      {recordError && (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 flex items-start gap-2 text-xs text-[#991B1B]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
          <span>{recordError}</span>
        </div>
      )}

      {/* Main 16:9 Stage Viewport */}
      <div className="rounded-xl border border-[#E4E7EC] bg-[#F7F8FA] overflow-hidden shadow-xs">
        {viewMode === 'video' && recordedVideo ? (
          <video
            key={recordedVideo.url}
            src={recordedVideo.url}
            controls
            playsInline
            autoPlay
            className="w-full aspect-video block bg-black"
          />
        ) : (
          <div className="relative">
            <canvas
              ref={canvasRef}
              width={VIDEO_WIDTH}
              height={VIDEO_HEIGHT}
              onClick={handleTogglePlay}
              className="w-full aspect-video block bg-[#F7F8FA] cursor-pointer"
            />
          </div>
        )}

        {/* Interactive Scrubber & Playback Controls (shown in Canvas mode) */}
        {viewMode === 'canvas' && (
          <div className="px-3.5 sm:px-4 py-3 bg-white border-t border-[#E4E7EC] space-y-2.5">
            {/* Timeline track with turning point beacons */}
            <div className="relative pt-1 pb-0.5">
              <input
                type="range"
                min={0}
                max={Math.max(1, timeline.totalDurationMs)}
                step={50}
                value={Math.round(currentTimeMs)}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentTimeMs(Number(e.target.value));
                }}
                aria-label="录像回放进度条"
                className="w-full h-2 accent-[#2554C7] cursor-pointer"
              />
              {/* Turning point marker dots below slider */}
              {timeline.turningPoints.length > 0 && (
                <div className="relative h-2.5 mt-0.5 pointer-events-none">
                  {timeline.turningPoints.map((tp) => {
                    const leftPct = Math.min(
                      98,
                      Math.max(2, (tp.timeMs / Math.max(1, timeline.totalDurationMs)) * 100)
                    );
                    const style = getTurningBadgeStyle(tp.kind);
                    return (
                      <span
                        key={tp.id}
                        title={`${tp.label}（${formatClock(tp.timeMs)}）`}
                        className={`absolute top-0.5 -translate-x-1/2 w-2 h-2 rounded-full ${style.dot} ring-2 ring-white`}
                        style={{ left: `${leftPct}%` }}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* Control Buttons Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] rounded-lg transition-colors cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      暂停
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      {progressPct >= 99 ? '重播' : '播放'}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-[#344054] bg-[#F8FAFC] border border-[#E4E7EC] hover:border-[#2554C7] hover:text-[#2554C7] rounded-lg transition-colors cursor-pointer"
                  title="从头播放"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  重头
                </button>

                <span className="font-mono-num text-xs text-[#64748B] ml-1">
                  {formatClock(currentTimeMs)} / {formatClock(timeline.totalDurationMs)}
                </span>
              </div>

              {/* Speed Switcher */}
              <div className="flex items-center gap-1">
                <span className="text-[11px] text-[#64748B] mr-1 hidden sm:inline">倍速</span>
                {SPEED_OPTIONS.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setPlaybackRate(rate)}
                    className={`px-2.5 py-1.5 min-h-[38px] sm:min-h-0 text-xs font-mono-num font-medium rounded-md border transition-colors cursor-pointer ${
                      playbackRate === rate
                        ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                        : 'bg-white border-[#E4E7EC] text-[#526071] hover:text-[#111827]'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Key Turning Points Quick-Jump Cards */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold text-[#111827]">
            关键转折点快捷定位（点击跳转至该瞬间）
          </h4>
          <span className="text-[11px] font-mono-num text-[#64748B]">
            情感温度 {timeline.initialAffinity} → {timeline.finalAffinity}/100
          </span>
        </div>

        {timeline.turningPoints.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {timeline.turningPoints.map((tp) => {
              const style = getTurningBadgeStyle(tp.kind);
              const isCurrent = activeTurningPointId === tp.id;
              return (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => handleJumpToTurningPoint(tp)}
                  className={`text-left p-3 rounded-xl border transition-all cursor-pointer min-h-[44px] ${
                    isCurrent
                      ? `${style.bg} ${style.border} ring-2 ring-[#2554C7]/25`
                      : `bg-white border-[#E4E7EC] hover:${style.border} hover:bg-[#FAFBFD]`
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${style.text}`}
                    >
                      {style.icon === 'up' && <TrendingUp className="w-3.5 h-3.5 shrink-0" />}
                      {style.icon === 'down' && <TrendingDown className="w-3.5 h-3.5 shrink-0" />}
                      {style.icon === 'twist' && <Zap className="w-3.5 h-3.5 shrink-0" />}
                      {style.icon === 'star' && <Sparkles className="w-3.5 h-3.5 shrink-0" />}
                      <span>{tp.label}</span>
                    </span>
                    <span className="font-mono-num text-[11px] text-[#64748B] shrink-0">
                      第 {tp.turnNumber} 轮 · {formatClock(tp.timeMs)}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed line-clamp-2">
                    {tp.summary}
                  </p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-[#E4E7EC] bg-[#FAFBFD] px-4 py-3 text-xs text-[#64748B] leading-relaxed">
            本场互动节奏平稳，未出现剧烈升降温拐点（温度由 {timeline.initialAffinity} 平滑过渡至{' '}
            {timeline.finalAffinity}）。可直接点击播放或拖动进度条浏览每轮对白与曲线变化。
          </div>
        )}
      </div>

      {/* Concise Engine Video Capability Explanation */}
      <div className="rounded-xl border border-[#E4E7EC] bg-[#FAFBFD] px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-[#64748B] leading-relaxed">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#2554C7]" />
        <span>
          模型视频能力说明：当前已接入的 DeepSeek、OpenAI 兼容及免费 Gemini 文本通道均无原生视频生成能力（原生 Gemini 视频模型需计费密钥）。因此本回放由内置「高清数据动画录像引擎」本地实时渲染合成，兼容全部通道、零额外费用，且能逐字精准呈现中文对话、情感曲线与关键转折。
        </span>
      </div>
    </section>
  );
}
