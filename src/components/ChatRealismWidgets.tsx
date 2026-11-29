import { useEffect, useRef, useState } from 'react';
import { FileText, Volume2, X } from 'lucide-react';
import {
  CHAT_STICKERS,
  CHAT_STICKER_CATEGORIES,
  findChatStickerById,
  type ChatStickerCategory,
  type ChatStickerItem,
} from '../data/chatStickers';
import type { ChatSticker, ChatVoiceNote, UserGender } from '../types/training';

export function StickerBubble({
  sticker,
  isUser,
}: {
  sticker: ChatSticker;
  isUser: boolean;
}) {
  const catalog = findChatStickerById(sticker.id);
  const bg = catalog?.bgClass ?? (isUser ? 'bg-[#EEF3FC]' : 'bg-white');
  const border = catalog?.borderClass ?? 'border-[#E4E7EC]';
  const text = catalog?.textClass ?? 'text-[#1E293B]';

  return (
    <div
      className={`inline-flex flex-col items-center justify-center px-4 py-3 rounded-2xl border shadow-2xs select-none min-w-[96px] ${bg} ${border}`}
      title={sticker.tone}
    >
      <span className="text-3xl leading-none" role="img" aria-label={sticker.label}>
        {sticker.emoji}
      </span>
      <span className={`mt-1.5 text-xs font-semibold tracking-tight ${text}`}>
        {sticker.label}
      </span>
    </div>
  );
}

export function VoiceMessageBubble({
  voiceNote,
  isUser,
  speakerGender,
  onMarkPlayed,
}: {
  voiceNote: ChatVoiceNote;
  isUser: boolean;
  speakerGender?: UserGender;
  onMarkPlayed?: () => void;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const fallbackTimerRef = useRef<number | null>(null);

  const stopPlayback = () => {
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel errors in restricted WebViews
      }
    }
    setIsPlaying(false);
  };

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, []);

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }

    onMarkPlayed?.();
    setIsPlaying(true);

    let usedSpeech = false;
    if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    ) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(voiceNote.transcript);
        utter.lang = 'zh-CN';
        utter.rate = 1.04;
        utter.pitch = speakerGender === 'male' ? 0.92 : 1.12;
        utter.onend = () => {
          setIsPlaying(false);
          if (fallbackTimerRef.current !== null) {
            window.clearTimeout(fallbackTimerRef.current);
            fallbackTimerRef.current = null;
          }
        };
        utter.onerror = () => {
          setIsPlaying(false);
        };
        window.speechSynthesis.speak(utter);
        usedSpeech = true;
      } catch {
        usedSpeech = false;
      }
    }

    // Safety timer so animation always finishes cleanly even when OS TTS is muted/unavailable
    const ms = Math.max(1800, Math.min(10000, voiceNote.durationSec * 850));
    fallbackTimerRef.current = window.setTimeout(() => {
      if (!usedSpeech) {
        setIsPlaying(false);
      } else {
        setIsPlaying(false);
      }
      fallbackTimerRef.current = null;
    }, ms + 600);
  };

  const widthPx = Math.min(230, Math.max(122, 92 + voiceNote.durationSec * 9));

  return (
    <div className={`flex flex-col gap-1.5 ${isUser ? 'items-end' : 'items-start'}`}>
      <div className={`flex items-center gap-2 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
        <button
          type="button"
          onClick={handleTogglePlay}
          style={{ width: `${widthPx}px` }}
          className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl text-sm transition-colors cursor-pointer ${
            isUser
              ? 'bg-[#2554C7] hover:bg-[#1E44A5] text-white rounded-br-sm'
              : 'bg-white hover:bg-[#F8FAFC] text-[#111827] border border-[#E4E7EC] rounded-bl-sm'
          }`}
          aria-label={isPlaying ? '停止播放语音' : `播放 ${voiceNote.durationSec} 秒语音`}
        >
          <div className={`flex items-center gap-2 min-w-0 ${isUser ? 'flex-row-reverse' : ''}`}>
            <Volume2
              className={`w-4 h-4 shrink-0 ${
                isPlaying ? 'animate-pulse' : ''
              } ${isUser ? 'text-white' : 'text-[#2554C7]'}`}
            />
            <div className="flex items-center gap-[2px] h-4" aria-hidden="true">
              {voiceNote.waveform.slice(0, 10).map((pct, idx) => (
                <span
                  key={idx}
                  className={`w-[2.5px] rounded-full transition-all ${
                    isUser ? 'bg-white/80' : 'bg-[#2554C7]/65'
                  } ${isPlaying ? 'animate-pulse' : ''}`}
                  style={{
                    height: `${Math.max(24, Math.min(100, pct))}%`,
                    animationDelay: `${idx * 70}ms`,
                  }}
                />
              ))}
            </div>
          </div>
          <span
            className={`text-xs font-mono-num font-medium shrink-0 ${
              isUser ? 'text-white/90' : 'text-[#475569]'
            }`}
          >
            {voiceNote.durationSec}"
          </span>
        </button>

        {!isUser && !voiceNote.played && (
          <span
            className="w-2 h-2 rounded-full bg-[#EF4444] shrink-0"
            title="未听语音"
            aria-label="未听语音"
          />
        )}

        <button
          type="button"
          onClick={() => {
            onMarkPlayed?.();
            setShowTranscript((v) => !v);
          }}
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#526071] hover:text-[#1D429E] bg-white hover:bg-[#EEF3FC] border border-[#E4E7EC] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="查看语音转文字内容"
        >
          <FileText className="w-3 h-3" />
          <span>{showTranscript ? '收起' : '转文字'}</span>
        </button>
      </div>

      {showTranscript && (
        <div
          className={`max-w-[280px] md:max-w-[340px] px-3 py-2 rounded-xl text-xs leading-relaxed border ${
            isUser
              ? 'bg-[#EEF3FC] border-[#C7D8F8] text-[#1E3A8A]'
              : 'bg-white border-[#E4E7EC] text-[#334155]'
          }`}
        >
          {voiceNote.transcript}
        </div>
      )}
    </div>
  );
}

export function StickerPickerPopover({
  onSelect,
  onClose,
  disabled,
}: {
  onSelect: (sticker: ChatStickerItem) => void;
  onClose: () => void;
  disabled?: boolean;
}) {
  const [activeCategory, setActiveCategory] = useState<ChatStickerCategory>('日常');
  const visibleStickers = CHAT_STICKERS.filter((s) => s.category === activeCategory);

  return (
    <div className="px-3 py-2.5 md:px-4 md:py-3 bg-white border-t border-[#E4E7EC] space-y-2.5 shrink-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {CHAT_STICKER_CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#2554C7] text-white'
                    : 'bg-[#F1F5F9] text-[#475569] hover:text-[#111827]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-[#64748B] hover:text-[#111827] rounded-md cursor-pointer"
          aria-label="关闭表情包面板"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {visibleStickers.map((sticker) => (
          <button
            key={sticker.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(sticker)}
            className={`flex flex-col items-center justify-center py-2.5 px-1.5 rounded-xl border transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 cursor-pointer ${sticker.bgClass} ${sticker.borderClass}`}
            title={`${sticker.label} · ${sticker.tone}`}
          >
            <span className="text-2xl leading-none">{sticker.emoji}</span>
            <span className={`mt-1 text-[11px] font-medium truncate max-w-full ${sticker.textClass}`}>
              {sticker.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
