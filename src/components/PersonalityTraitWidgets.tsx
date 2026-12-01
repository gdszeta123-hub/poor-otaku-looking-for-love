import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Info,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  PERSONALITY_TRAITS,
  getPersonalityTrait,
  type PersonalityTraitDefinition,
  type PersonalityTraitIconKey,
} from '../data/personalityTraits';
import type {
  PersonalityTraitId,
  TraitTriggerFeedback,
} from '../types/training';

/**
 * Bespoke 24x24 geometric duotone SVG emblems tailored for each personality trait.
 * Uses currentColor + subtle tinted fill accents so every icon inherits its badge palette cleanly.
 */
export function TraitVisualIcon({
  iconKey,
  className = 'w-3.5 h-3.5',
}: {
  iconKey: PersonalityTraitIconKey;
  className?: string;
}) {
  const sharedProps = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.85,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    className,
  };

  switch (iconKey) {
    case 'haughty_tsundere':
      // 傲娇：微扬傲慢眉眼 + 轻哼傲娇气场图标
      return (
        <svg {...sharedProps}>
          {/* Upturned cat-ear haughty crown / head frame */}
          <path
            d="M4.5 9.2L6.2 4.4L10 7.2C11.3 6.8 12.7 6.8 14 7.2L17.8 4.4L19.5 9.2C20.2 10.7 20.4 12.4 20 14.2C19.3 17.5 16.1 19.8 12 19.8C7.9 19.8 4.7 17.5 4 14.2C3.6 12.4 3.8 10.7 4.5 9.2Z"
            fill="currentColor"
            fillOpacity="0.14"
          />
          {/* Haughty angled eyebrows / sharp side-glance eyes */}
          <path d="M7.8 11.4L10.4 12.4" />
          <path d="M16.2 11.4L13.6 12.4" />
          {/* Smug upturned pout / smirk */}
          <path d="M10.2 15.6C11.1 15 12.3 15 13.7 15.8" />
          {/* Tiny huff / puff accent */}
          <path d="M20.4 4.8L21.8 3.6" />
          <path d="M21.2 7.2L22.4 6.9" />
        </svg>
      );

    case 'regal_crown':
      // 御姐：优雅三峰王冠 + 宝石徽章
      return (
        <svg {...sharedProps}>
          <path
            d="M3.5 17.5L5.2 8.2L9.4 12L12 5.6L14.6 12L18.8 8.2L20.5 17.5H3.5Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M4.5 20H19.5" />
          <circle cx="12" cy="4.2" r="1.1" fill="currentColor" stroke="none" />
          <path d="M12 13.6L13.2 14.8L12 16L10.8 14.8L12 13.6Z" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'shy_shell':
      // 社恐：安全保护壳 / 躲在护盾后的安静微表情
      return (
        <svg {...sharedProps}>
          <path
            d="M12 3.6C7.3 3.6 4.2 6.8 4.2 11.6V16.8C4.2 18.4 5.4 19.6 7 19.6H17C18.6 19.6 19.8 18.4 19.8 16.8V11.6C19.8 6.8 16.7 3.6 12 3.6Z"
            fill="currentColor"
            fillOpacity="0.13"
          />
          {/* Protective inner arch */}
          <path d="M7.4 19.4V13.4C7.4 10.8 9.4 8.8 12 8.8C14.6 8.8 16.6 10.8 16.6 13.4V19.4" />
          {/* Quiet shy closed-eye arcs */}
          <path d="M9.6 13.8C10 14.3 10.6 14.3 11 13.8" />
          <path d="M13 13.8C13.4 14.3 14 14.3 14.4 13.8" />
          <path d="M11.3 16.4H12.7" />
        </svg>
      );

    case 'esports_pad':
      // 电竞直男：电竞手柄 + 战术准星元素
      return (
        <svg {...sharedProps}>
          <path
            d="M6.6 8.2H17.4C19.3 8.2 20.8 9.7 21 11.6L21.5 16.1C21.7 17.8 20.4 19.2 18.8 19.2C17.8 19.2 16.9 18.7 16.4 17.8L15.1 15.6H8.9L7.6 17.8C7.1 18.7 6.2 19.2 5.2 19.2C3.6 19.2 2.3 17.8 2.5 16.1L3 11.6C3.2 9.7 4.7 8.2 6.6 8.2Z"
            fill="currentColor"
            fillOpacity="0.15"
          />
          {/* D-pad */}
          <path d="M7.5 11.1V13.9" />
          <path d="M6.1 12.5H8.9" />
          {/* Action buttons */}
          <circle cx="15.3" cy="11.5" r="0.95" fill="currentColor" stroke="none" />
          <circle cx="17.2" cy="13.2" r="0.95" fill="currentColor" stroke="none" />
          {/* Top tactical signal / headset wire */}
          <path d="M12 5V8.2" />
          <path d="M9.8 5.4H14.2" />
        </svg>
      );

    case 'warm_sprout':
      // 治愈系：暖阳托举的心形嫩芽
      return (
        <svg {...sharedProps}>
          <path
            d="M12 19.5C12 14.2 12 11.6 12 11.6C12 7.8 15 5.2 19 5.4C19 9.5 16.4 12.4 12.4 12.4"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path
            d="M12 14.6C8.2 14.6 5.4 12 5.4 8.2C9.2 8.2 11.8 10.6 12 14.2"
            fill="currentColor"
            fillOpacity="0.12"
          />
          <path d="M12 19.6V11.8" />
          <path d="M7.2 19.6H16.8" />
          <path d="M12 3.2V4.5" />
          <path d="M8.5 4.6L9.4 5.5" />
          <path d="M15.5 4.6L14.6 5.5" />
        </svg>
      );

    case 'witty_spark':
      // 毒舌乐子人：带犀利闪电火花的吐槽气泡
      return (
        <svg {...sharedProps}>
          <path
            d="M4.5 6.8C4.5 5.3 5.7 4.2 7.2 4.2H16.8C18.3 4.2 19.5 5.3 19.5 6.8V14.2C19.5 15.7 18.3 16.8 16.8 16.8H11.2L7 20V16.8C5.6 16.7 4.5 15.6 4.5 14.2V6.8Z"
            fill="currentColor"
            fillOpacity="0.14"
          />
          {/* Sharp witty spark bolt */}
          <path d="M12.8 7L10 10.9H12.3L11.2 14.2L14.3 10.1H12L12.8 7Z" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'steady_anchor':
      // 慢热务实：稳重精密锚点图标
      return (
        <svg {...sharedProps}>
          <circle cx="12" cy="5.8" r="2.2" fill="currentColor" fillOpacity="0.16" />
          <path d="M12 8V19.6" />
          <path d="M8.2 10.8H15.8" />
          <path d="M5.2 14.2C5.6 17.6 8.4 19.8 12 19.8C15.6 19.8 18.4 17.6 18.8 14.2" />
          <path d="M4.2 15.2L5.2 14L6.6 14.8" />
          <path d="M19.8 15.2L18.8 14L17.4 14.8" />
        </svg>
      );

    case 'radiant_sun':
      // 阳光显眼包：灿烂太阳星芒图标
      return (
        <svg {...sharedProps}>
          <circle cx="12" cy="12" r="4.4" fill="currentColor" fillOpacity="0.18" />
          <path d="M12 3.2V5.3" />
          <path d="M12 18.7V20.8" />
          <path d="M3.2 12H5.3" />
          <path d="M18.7 12H20.8" />
          <path d="M5.8 5.8L7.3 7.3" />
          <path d="M16.7 16.7L18.2 18.2" />
          <path d="M18.2 5.8L16.7 7.3" />
          <path d="M7.3 16.7L5.8 18.2" />
          <path d="M10.4 12.6C10.9 13.3 13.1 13.3 13.6 12.6" />
        </svg>
      );

    case 'logic_chip':
      // 理性极客：精密芯片与逻辑核心节点
      return (
        <svg {...sharedProps}>
          <rect
            x="6.5"
            y="6.5"
            width="11"
            height="11"
            rx="2.2"
            fill="currentColor"
            fillOpacity="0.14"
          />
          {/* Inner logic diamond/hexagon */}
          <path d="M12 9.2L14.5 10.6V13.4L12 14.8L9.5 13.4V10.6L12 9.2Z" />
          {/* Circuit pins */}
          <path d="M9.5 3.8V6.5" />
          <path d="M14.5 3.8V6.5" />
          <path d="M9.5 17.5V20.2" />
          <path d="M14.5 17.5V20.2" />
          <path d="M3.8 9.5H6.5" />
          <path d="M3.8 14.5H6.5" />
          <path d="M17.5 9.5H20.2" />
          <path d="M17.5 14.5H20.2" />
        </svg>
      );

    case 'clingy_hearts':
      // 粘人反差萌：紧贴双心反差萌徽章
      return (
        <svg {...sharedProps}>
          <path
            d="M10.6 18.6C10.6 18.6 4.4 14.7 4.4 9.9C4.4 7.8 6 6.2 8 6.2C9.2 6.2 10.1 6.8 10.6 7.7C11.1 6.8 12 6.2 13.2 6.2C15.2 6.2 16.8 7.8 16.8 9.9C16.8 14.7 10.6 18.6 10.6 18.6Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path
            d="M15.8 18.2C15.8 18.2 19.8 15.7 19.8 12.7C19.8 11.4 18.8 10.4 17.6 10.4C16.9 10.4 16.2 10.8 15.8 11.4"
            fill="currentColor"
            fillOpacity="0.1"
          />
          <circle cx="18.6" cy="6.6" r="1" fill="currentColor" stroke="none" />
        </svg>
      );

    default:
      return <Info className={className} />;
  }
}

export type TraitStripVariant = 'compact' | 'badge' | 'card';

/**
 * Badge-style personality trait cards/badges with consistent per-trait color palettes
 * and bespoke SVG emblems. Supports compact (mobile/focus), badge (chat header), and card (sidebar).
 */
export function PersonalityTraitIconStrip({
  traits,
  activeFeedback,
  compact = false,
  singleLine = false,
  variant,
  onSelectTrait,
}: {
  traits: PersonalityTraitDefinition[];
  activeFeedback?: TraitTriggerFeedback | null;
  compact?: boolean;
  singleLine?: boolean;
  variant?: TraitStripVariant;
  onSelectTrait: (traitId: PersonalityTraitId) => void;
}) {
  if (traits.length === 0) return null;

  const resolvedVariant: TraitStripVariant = variant ?? (compact ? 'compact' : 'badge');

  if (resolvedVariant === 'card') {
    return (
      <div
        className="grid grid-cols-1 gap-2"
        role="group"
        aria-label="演练对象性格标签卡片"
      >
        {traits.map((trait) => {
          const isTriggered = activeFeedback?.traitId === trait.id;
          const triggeredPolarity = isTriggered ? activeFeedback?.polarity : null;
          const stateRing =
            triggeredPolarity === 'resonated'
              ? 'ring-2 ring-[#15803D]/40'
              : triggeredPolarity === 'clashed'
                ? 'ring-2 ring-[#DC2626]/40'
                : '';

          return (
            <button
              key={trait.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectTrait(trait.id);
              }}
              title={`${trait.label}：${trait.shortDesc}（点击查看触发规则或编辑标签）`}
              aria-label={`性格标签卡片：${trait.label}，${trait.shortDesc}`}
              className={`group w-full text-left flex items-center gap-2.5 p-2.5 rounded-xl border transition-[transform,border-color,background-color] duration-150 cursor-pointer hover:brightness-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2554C7] ${trait.bgClass} ${trait.borderClass} ${stateRing}`}
            >
              <span
                className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center shrink-0 ${trait.iconBoxClass}`}
              >
                <TraitVisualIcon iconKey={trait.iconKey} className="w-[18px] h-[18px]" />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-semibold truncate ${trait.textClass}`}>
                    {trait.label}
                  </span>
                  {isTriggered && activeFeedback ? (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-mono-num tabular-nums font-semibold whitespace-nowrap shrink-0 ${
                        triggeredPolarity === 'resonated'
                          ? 'text-[#15803D]'
                          : triggeredPolarity === 'clashed'
                            ? 'text-[#DC2626]'
                            : 'text-[#475569]'
                      }`}
                    >
                      <span>
                        {triggeredPolarity === 'resonated'
                          ? '契合'
                          : triggeredPolarity === 'clashed'
                            ? '反制'
                            : '试探'}
                      </span>
                      <span>{activeFeedback.alignmentScore}%</span>
                    </span>
                  ) : (
                    <ChevronRight
                      className={`w-3.5 h-3.5 opacity-45 group-hover:opacity-85 group-hover:translate-x-0.5 transition-[opacity,transform] duration-150 shrink-0 ${trait.textClass}`}
                    />
                  )}
                </div>
                <p className={`mt-0.5 text-[11px] leading-snug truncate ${trait.subtextClass}`}>
                  {trait.shortDesc}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center ${singleLine ? 'flex-nowrap' : 'flex-wrap'} ${
        resolvedVariant === 'compact' ? 'gap-1.5' : 'gap-2'
      }`}
      role="group"
      aria-label="演练对象性格标签"
    >
      {traits.map((trait) => {
        const isTriggered = activeFeedback?.traitId === trait.id;
        const triggeredPolarity = isTriggered ? activeFeedback?.polarity : null;
        const stateRing =
          triggeredPolarity === 'resonated'
            ? 'ring-2 ring-[#15803D]/45 scale-[1.02]'
            : triggeredPolarity === 'clashed'
              ? 'ring-2 ring-[#DC2626]/45 scale-[1.02]'
              : '';

        if (resolvedVariant === 'compact') {
          return (
            <button
              key={trait.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectTrait(trait.id);
              }}
              title={`${trait.label}：${trait.shortDesc}（点击查看触发规则或编辑标签）`}
              aria-label={`性格标签：${trait.label}${
                triggeredPolarity === 'resonated'
                  ? '（当前语气契合触发）'
                  : triggeredPolarity === 'clashed'
                    ? '（当前触发反制）'
                    : ''
              }`}
              className={`inline-flex items-center gap-1 pl-0.5 pr-1.5 py-0.5 border rounded-md transition-[transform,opacity,background-color,border-color] duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2554C7] text-[11px] font-semibold ${trait.bgClass} ${trait.borderClass} ${trait.textClass} ${stateRing}`}
            >
              <span
                className={`w-4 h-4 rounded-[4px] border inline-flex items-center justify-center shrink-0 ${trait.iconBoxClass}`}
              >
                <TraitVisualIcon iconKey={trait.iconKey} className="w-2.5 h-2.5" />
              </span>
              <span>{trait.label}</span>
            </button>
          );
        }

        // Default 'badge' variant: structured Badge-style visual mini-card for chat headers
        return (
          <button
            key={trait.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectTrait(trait.id);
            }}
            title={`${trait.label}：${trait.shortDesc}（点击查看触发规则或编辑标签）`}
            aria-label={`性格标签：${trait.label}${
              triggeredPolarity === 'resonated'
                ? '（当前语气契合触发）'
                : triggeredPolarity === 'clashed'
                  ? '（当前触发反制）'
                  : ''
            }`}
            className={`group inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 border rounded-lg transition-[transform,opacity,background-color,border-color] duration-150 whitespace-nowrap shrink-0 cursor-pointer hover:brightness-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2554C7] ${trait.bgClass} ${trait.borderClass} ${trait.textClass} ${stateRing}`}
          >
            <span
              className={`w-5 h-5 rounded-md border inline-flex items-center justify-center shrink-0 ${trait.iconBoxClass}`}
            >
              <TraitVisualIcon iconKey={trait.iconKey} className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs font-semibold leading-none">{trait.label}</span>
            {isTriggered && activeFeedback && (
              <span
                className={`ml-0.5 pl-1.5 border-l border-current/20 text-[11px] font-mono-num tabular-nums font-semibold leading-none ${
                  triggeredPolarity === 'resonated'
                    ? 'text-[#15803D]'
                    : triggeredPolarity === 'clashed'
                      ? 'text-[#DC2626]'
                      : 'text-[#475569]'
                }`}
              >
                {activeFeedback.alignmentScore}%
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Dynamic trait-triggered interactive feedback strip rendered inside the chat stream
 * whenever user tone resonates or clashes with one of the persona's personality traits.
 */
export function TraitFeedbackBanner({
  feedback,
  onInspectTrait,
}: {
  feedback: TraitTriggerFeedback;
  onInspectTrait?: (traitId: PersonalityTraitId) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const trait = getPersonalityTrait(feedback.traitId);
  const isResonated = feedback.polarity === 'resonated';
  const isClashed = feedback.polarity === 'clashed';

  const containerTone = isResonated
    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#14532D]'
    : isClashed
      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'
      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155]';

  const dividerTone = isResonated
    ? 'border-[#BBF7D0]/80'
    : isClashed
      ? 'border-[#FECACA]/80'
      : 'border-[#E2E8F0]';

  const statusText = isResonated ? '语气契合' : isClashed ? '触发反制' : '平稳试探';
  const statusAccent = isResonated
    ? 'text-[#15803D]'
    : isClashed
      ? 'text-[#DC2626]'
      : 'text-[#475569]';

  const deltaLabel =
    typeof feedback.bonusAffinityDelta === 'number' && feedback.bonusAffinityDelta !== 0
      ? feedback.bonusAffinityDelta > 0
        ? `+${feedback.bonusAffinityDelta}`
        : String(feedback.bonusAffinityDelta)
      : null;

  return (
    <div className={`w-full max-w-[440px] rounded-xl border text-xs ${containerTone}`}>
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer"
        title={expanded ? '收起性格触发备注' : '展开查看性格触发详情与语气识别'}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <span
            className={`w-4 h-4 rounded-[4px] border inline-flex items-center justify-center shrink-0 ${
              trait ? trait.iconBoxClass : 'bg-[#F1F5F9] border-[#CBD5E1] text-[#475569]'
            }`}
          >
            <TraitVisualIcon
              iconKey={trait?.iconKey ?? 'haughty_tsundere'}
              className="w-2.5 h-2.5 shrink-0"
            />
          </span>
          <span className="font-semibold whitespace-nowrap shrink-0">{feedback.traitLabel}</span>
          <span aria-hidden="true" className="text-[#94A3B8] shrink-0">
            ·
          </span>
          <span className="truncate opacity-90">{feedback.triggerTitle}</span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-mono-num tabular-nums shrink-0">
          <span className={`inline-flex items-center gap-0.5 font-sans font-medium ${statusAccent}`}>
            {isResonated ? (
              <CheckCircle2 className="w-3 h-3 shrink-0" />
            ) : isClashed ? (
              <AlertTriangle className="w-3 h-3 shrink-0" />
            ) : (
              <Info className="w-3 h-3 shrink-0" />
            )}
            <span>{feedback.alignmentScore}%</span>
          </span>
          {deltaLabel && <span className={`font-semibold ${statusAccent}`}>{deltaLabel}</span>}
          <ChevronDown
            className={`w-3.5 h-3.5 opacity-65 transition-transform duration-150 shrink-0 ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {expanded && (
        <div className={`px-3 pb-2.5 pt-2 border-t ${dividerTone} space-y-1.5 leading-relaxed`}>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] font-mono-num tabular-nums">
            <span className={`font-sans font-medium ${statusAccent}`}>
              {statusText} · 配合度 {feedback.alignmentScore}%
              {deltaLabel ? ` · 标签修正 ${deltaLabel}` : ''}
            </span>
            {onInspectTrait && (
              <button
                type="button"
                onClick={() => onInspectTrait(feedback.traitId)}
                className="font-sans font-medium text-[#2554C7] hover:text-[#1D429E] cursor-pointer whitespace-nowrap"
              >
                查看「{feedback.traitLabel}」条件 →
              </button>
            )}
          </div>
          <p className="text-xs leading-relaxed opacity-90">{feedback.feedbackEffect}</p>
          {feedback.userToneRead && (
            <div className="text-[11px] opacity-75">语气识别：{feedback.userToneRead}</div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Interactive Trait Inspector & Live Trait Editor panel anchored cleanly in the chat viewport.
 */
export function TraitInspectorPanel({
  personaName,
  activeTraits,
  focusedTraitId,
  hasOverride,
  lastFeedback,
  onToggleTrait,
  onResetTraits,
  onClose,
}: {
  personaName: string;
  activeTraits: PersonalityTraitDefinition[];
  focusedTraitId?: PersonalityTraitId | null;
  hasOverride: boolean;
  lastFeedback?: TraitTriggerFeedback | null;
  onToggleTrait: (traitId: PersonalityTraitId) => void;
  onResetTraits: () => void;
  onClose: () => void;
}) {
  const activeIdSet = new Set(activeTraits.map((t) => t.id));

  return (
    <div className="px-4 py-3.5 bg-[#FAFBFD] border-b border-[#E4E7EC] space-y-3 shrink-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <SlidersHorizontal className="w-4 h-4 text-[#2554C7] shrink-0" />
          <h3 className="text-xs font-semibold text-[#111827] truncate">
            {personaName} 的性格标签卡片（已选 {activeTraits.length}/3）
          </h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {hasOverride && (
            <button
              type="button"
              onClick={onResetTraits}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#475569] hover:text-[#111827] bg-white border border-[#E4E7EC] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              恢复默认
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#64748B] hover:text-[#111827] rounded-md cursor-pointer"
            aria-label="收起性格标签面板"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Active trait visual badge-style cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {activeTraits.map((trait) => {
          const isFocused = focusedTraitId === trait.id;
          const isRecentlyTriggered = lastFeedback?.traitId === trait.id;
          return (
            <div
              key={trait.id}
              className={`rounded-xl border p-3 space-y-2 transition-colors ${trait.bgClass} ${
                isFocused
                  ? `ring-2 ${trait.activeRingClass} ${trait.borderClass}`
                  : trait.borderClass
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg border inline-flex items-center justify-center shrink-0 ${trait.iconBoxClass}`}
                  >
                    <TraitVisualIcon iconKey={trait.iconKey} className="w-4 h-4 shrink-0" />
                  </span>
                  <span className={`text-xs font-semibold truncate ${trait.textClass}`}>
                    {trait.label}
                  </span>
                </div>
                {isRecentlyTriggered && lastFeedback && (
                  <span
                    className={`text-[11px] font-mono-num tabular-nums font-semibold whitespace-nowrap shrink-0 ${
                      lastFeedback.polarity === 'resonated'
                        ? 'text-[#15803D]'
                        : lastFeedback.polarity === 'clashed'
                          ? 'text-[#DC2626]'
                          : 'text-[#475569]'
                    }`}
                  >
                    上轮 {lastFeedback.alignmentScore}%
                  </span>
                )}
              </div>
              <p className={`text-[11px] leading-relaxed ${trait.subtextClass}`}>
                {trait.shortDesc}
              </p>
              <div className="pt-2 border-t border-black/6 space-y-1 text-[11px] leading-snug">
                <div className="text-[#15803D]">
                  <span className="font-semibold">契合语气：</span>
                  {trait.resonantTones}
                </div>
                <div className="text-[#B91C1C]">
                  <span className="font-semibold">易踩雷点：</span>
                  {trait.clashTones}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live toggle selector for customizing current persona's traits */}
      <div className="pt-2 border-t border-[#E4E7EC]/80 space-y-2">
        <div className="text-[11px] text-[#64748B]">
          点击切换性格标签组合（1～3 个），下一句对话立即按新标签属性触发专属交互反馈：
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PERSONALITY_TRAITS.map((trait) => {
            const selected = activeIdSet.has(trait.id);
            const atLimit = !selected && activeTraits.length >= 3;
            const cannotRemoveLast = selected && activeTraits.length <= 1;
            return (
              <button
                key={trait.id}
                type="button"
                disabled={atLimit || cannotRemoveLast}
                onClick={() => onToggleTrait(trait.id)}
                className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  selected
                    ? `${trait.bgClass} ${trait.borderClass} ${trait.textClass}`
                    : 'bg-white border-[#E4E7EC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#111827]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md border inline-flex items-center justify-center shrink-0 ${
                    selected
                      ? trait.iconBoxClass
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B]'
                  }`}
                >
                  <TraitVisualIcon iconKey={trait.iconKey} className="w-3.5 h-3.5 shrink-0" />
                </span>
                <span>{trait.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
