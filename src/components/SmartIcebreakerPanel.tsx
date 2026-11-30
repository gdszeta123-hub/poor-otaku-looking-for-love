import { useEffect, useState } from 'react';
import {
  Footprints,
  Gamepad2,
  Globe,
  PenLine,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import type { Persona, SmartIcebreakerSuggestion } from '../types/training';

interface SmartIcebreakerPanelProps {
  persona: Persona;
  suggestions: SmartIcebreakerSuggestion[];
  usedIntelTopics: string[];
  totalIntelCount: number;
  isLoading: boolean;
  error: string | null;
  disabled: boolean;
  isOfflineApproach?: boolean;
  onClose: () => void;
  onRefresh: () => void;
  onFillInput: (text: string) => void;
  onSendDirect: (text: string) => void;
  onOpenIntelView: () => void;
  onSwitchToFastEngine: () => void;
}

export function SmartIcebreakerPanel({
  persona,
  suggestions,
  usedIntelTopics,
  totalIntelCount,
  isLoading,
  error,
  disabled,
  isOfflineApproach = false,
  onClose,
  onRefresh,
  onFillInput,
  onSendDirect,
  onOpenIntelView,
  onSwitchToFastEngine,
}: SmartIcebreakerPanelProps) {
  const [activeMobileIdx, setActiveMobileIdx] = useState(0);
  const displayGames = persona.favoriteGames.slice(0, 2).join(' / ') || '游戏同好';

  useEffect(() => {
    setActiveMobileIdx(0);
  }, [suggestions]);

  const safeMobileIdx = Math.min(activeMobileIdx, Math.max(0, suggestions.length - 1));
  const activeMobileSuggestion = suggestions[safeMobileIdx];

  return (
    <div
      className={`absolute inset-x-0 bottom-0 z-20 px-3.5 py-3 md:px-5 border-t shadow-[0_-12px_28px_rgba(15,23,42,0.12)] space-y-2.5 max-h-[82%] overflow-y-auto ${
        isOfflineApproach
          ? 'bg-white border-[#F3DFC1]'
          : 'bg-white border-[#DBEAFE]'
      }`}
    >
      {/* Compact Single-Row Drawer Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1 flex items-center gap-1.5 text-xs">
          {isOfflineApproach ? (
            <Footprints className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
          ) : (
            <Gamepad2 className="w-3.5 h-3.5 text-[#2554C7] shrink-0" />
          )}
          <span
            className={`font-semibold whitespace-nowrap shrink-0 ${
              isOfflineApproach ? 'text-[#92400E]' : 'text-[#1D429E]'
            }`}
          >
            {isOfflineApproach ? '现场开场白 · 含肢体提示' : '智能破冰语'}
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-[#94A3B8] shrink-0">
            ·
          </span>
          <span className="hidden sm:inline text-[11px] text-[#526071] truncate">
            {persona.name}（{displayGames}）
          </span>
          {usedIntelTopics.length > 0 ? (
            <span className="hidden md:inline text-[11px] text-[#15803D] whitespace-nowrap shrink-0">
              · 已融合 {usedIntelTopics.length} 条情报
            </span>
          ) : totalIntelCount === 0 ? (
            <button
              type="button"
              onClick={onOpenIntelView}
              className="hidden sm:inline-flex items-center gap-0.5 text-[11px] text-[#2554C7] hover:text-[#1D429E] font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3 h-3" />
              补情报
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading || disabled}
            className={`inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium bg-white border disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isOfflineApproach
                ? 'text-[#92400E] border-[#EEDBC0] hover:border-[#B45309] hover:bg-[#FFF7EA]'
                : 'text-[#1D429E] border-[#D0DCF4] hover:border-[#2554C7] hover:bg-[#EEF3FC]'
            }`}
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? '生成中' : '换一批'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-7 h-7 text-[#64748B] hover:text-[#111827] hover:bg-white rounded-md transition-colors shrink-0 cursor-pointer"
            aria-label={isOfflineApproach ? '收起现场开场白' : '收起智能破冰语'}
            title={isOfflineApproach ? '收起现场开场白' : '收起破冰语'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Drawer Content */}
      {isLoading && suggestions.length === 0 ? (
        <div
          className="grid grid-cols-1 md:grid-cols-3 gap-2"
          aria-busy="true"
          aria-label="正在生成三条个性化破冰开场白"
        >
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className={`${
                idx > 0 ? 'hidden md:block' : ''
              } rounded-lg border border-[#E4E7EC] bg-white p-2.5 space-y-2 animate-pulse`}
            >
              <div className="h-3 w-20 bg-[#E2E8F0] rounded" />
              <div className="h-3.5 w-full bg-[#E2E8F0] rounded" />
              <div className="h-3.5 w-4/5 bg-[#EEF2F6] rounded" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs text-[#991B1B] flex flex-wrap items-center justify-between gap-2">
          <span className="leading-relaxed flex-1 min-w-[160px]">{error}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={disabled}
              className="px-2.5 py-1 bg-white border border-[#FCA5A5] text-[#991B1B] hover:bg-[#FEE2E2] rounded-md font-medium whitespace-nowrap cursor-pointer"
            >
              重试
            </button>
            <button
              type="button"
              onClick={onSwitchToFastEngine}
              className="px-2.5 py-1 bg-white border border-[#E4E7EC] text-[#344054] hover:border-[#2554C7] hover:text-[#2554C7] rounded-md font-medium whitespace-nowrap cursor-pointer"
            >
              换通道
            </button>
          </div>
        </div>
      ) : suggestions.length === 0 ? (
        <div className="py-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>
            {isOfflineApproach
              ? `结合现场环境与 ${persona.name} 的同好细节，生成 3 条自然面对面开场白与站位提示。`
              : `根据 ${persona.name} 的游戏画像生成 3 条自然开场破冰话术。`}
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={disabled}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white disabled:bg-[#94A3B8] rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              isOfflineApproach ? 'bg-[#B45309] hover:bg-[#92400E]' : 'bg-[#2554C7] hover:bg-[#1E44A5]'
            }`}
          >
            <RefreshCw className="w-3 h-3" />
            {isOfflineApproach ? '生成现场开场白' : '生成破冰语'}
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Compact Tabbed Single-Card View (< md) */}
          {activeMobileSuggestion && (
            <div className="md:hidden space-y-1.5">
              <div
                className={`grid grid-cols-3 gap-1 p-0.5 rounded-lg ${
                  isOfflineApproach ? 'bg-[#F3E6D3]' : 'bg-[#E8EEF9]'
                }`}
              >
                {suggestions.map((item, idx) => {
                  const active = idx === safeMobileIdx;
                  return (
                    <button
                      key={`tab-${idx}`}
                      type="button"
                      onClick={() => setActiveMobileIdx(idx)}
                      className={`h-7 px-1.5 rounded-md text-[11px] font-medium truncate transition-colors cursor-pointer ${
                        active
                          ? isOfflineApproach
                            ? 'bg-white text-[#92400E] shadow-xs'
                            : 'bg-white text-[#1D429E] shadow-xs'
                          : 'text-[#526071]'
                      }`}
                    >
                      0{idx + 1} {item.angleLabel}
                    </button>
                  );
                })}
              </div>

              <article className="rounded-lg border border-[#E4E7EC] bg-white p-2.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] truncate">
                  <span className="text-[#475569] font-medium truncate">
                    {activeMobileSuggestion.gameHook}
                  </span>
                  {activeMobileSuggestion.citedIntelTopic && (
                    <span className="text-[#15803D] truncate">
                      · 情报：{activeMobileSuggestion.citedIntelTopic}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onFillInput(activeMobileSuggestion.text)}
                  disabled={disabled}
                  className="block w-full text-left text-xs text-[#111827] leading-relaxed active:text-[#1D429E] cursor-pointer disabled:opacity-50"
                >
                  “{activeMobileSuggestion.text}”
                </button>

                {activeMobileSuggestion.bodyLanguageTip && (
                  <div className="rounded-md bg-[#FFF8ED] border border-[#F5E1BE] px-2 py-1 text-[11px] text-[#9A3412] leading-snug">
                    <span className="font-semibold">肢体提示：</span>
                    {activeMobileSuggestion.bodyLanguageTip}
                  </div>
                )}

                <div className="pt-1 border-t border-[#EEF2F6] grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onFillInput(activeMobileSuggestion.text)}
                    disabled={disabled}
                    className="inline-flex items-center justify-center gap-1 h-8 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] active:bg-[#F8FAFC] disabled:opacity-45 rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <PenLine className="w-3 h-3" />
                    <span>填入编辑</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendDirect(activeMobileSuggestion.text)}
                    disabled={disabled}
                    className={`inline-flex items-center justify-center gap-1 h-8 text-xs font-medium text-white disabled:bg-[#94A3B8] rounded-md whitespace-nowrap cursor-pointer ${
                      isOfflineApproach
                        ? 'bg-[#B45309] active:bg-[#92400E]'
                        : 'bg-[#2554C7] active:bg-[#193A8E]'
                    }`}
                  >
                    <Send className="w-3 h-3" />
                    <span>{isOfflineApproach ? '直接开口' : '直接发送'}</span>
                  </button>
                </div>
              </article>
            </div>
          )}

          {/* Desktop Compact 3-Column Grid (md+) */}
          <div className="hidden md:grid md:grid-cols-3 gap-2">
            {suggestions.map((item, idx) => (
              <article
                key={`${idx}-${item.text.slice(0, 16)}`}
                className={`rounded-lg border bg-white transition-colors p-2.5 flex flex-col justify-between gap-2 ${
                  isOfflineApproach
                    ? 'border-[#EEDBC0] hover:border-[#D9A760]'
                    : 'border-[#E4E7EC] hover:border-[#BFD3F8]'
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-1 text-[11px] text-[#64748B] truncate">
                    <span
                      className={`font-mono-num font-semibold shrink-0 ${
                        isOfflineApproach ? 'text-[#B45309]' : 'text-[#2554C7]'
                      }`}
                    >
                      0{idx + 1}
                    </span>
                    <span
                      className={`font-medium shrink-0 ${
                        isOfflineApproach ? 'text-[#92400E]' : 'text-[#1D429E]'
                      }`}
                    >
                      {item.angleLabel}
                    </span>
                    <span aria-hidden="true" className="shrink-0">
                      ·
                    </span>
                    <span className="text-[#475569] truncate" title={item.gameHook}>
                      {item.gameHook}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onFillInput(item.text)}
                    disabled={disabled}
                    className="block w-full text-left text-xs text-[#111827] leading-relaxed hover:text-[#1D429E] transition-colors cursor-pointer disabled:opacity-50"
                    title="点击填入输入框微调"
                  >
                    “{item.text}”
                  </button>

                  {item.bodyLanguageTip && (
                    <p
                      className="rounded-md bg-[#FFF8ED] border border-[#F5E1BE] px-2 py-1 text-[11px] text-[#9A3412] leading-snug"
                      title={item.bodyLanguageTip}
                    >
                      <span className="font-semibold">肢体提示：</span>
                      {item.bodyLanguageTip}
                    </p>
                  )}

                  <p
                    className="text-[11px] text-[#64748B] leading-snug line-clamp-1"
                    title={
                      item.citedIntelTopic
                        ? `${item.whyItFits}（情报：${item.citedIntelTopic}）`
                        : item.whyItFits
                    }
                  >
                    {item.whyItFits}
                  </p>
                </div>

                <div className="pt-1.5 border-t border-[#EEF2F6] flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => onFillInput(item.text)}
                    disabled={disabled}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#2554C7] hover:text-[#2554C7] disabled:opacity-45 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <PenLine className="w-3 h-3" />
                    <span>填入</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendDirect(item.text)}
                    disabled={disabled}
                    className={`inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium text-white disabled:bg-[#94A3B8] rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      isOfflineApproach
                        ? 'bg-[#B45309] hover:bg-[#92400E]'
                        : 'bg-[#2554C7] hover:bg-[#1E44A5]'
                    }`}
                  >
                    <Send className="w-3 h-3" />
                    <span>{isOfflineApproach ? '开口' : '发送'}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
