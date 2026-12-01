import { useEffect } from 'react';
import {
  Briefcase,
  Check,
  Gamepad2,
  Heart,
  MapPin,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import type { Persona, PersonalityTraitId, TraitTriggerFeedback } from '../types/training';
import { resolvePersonaTraits } from '../data/personalityTraits';
import { AvatarImage } from './AvatarImage';
import { PersonalityTraitIconStrip } from './PersonalityTraitWidgets';

interface PersonaProfileModalProps {
  persona: Persona | null;
  isCurrentlySelected: boolean;
  activeFeedback?: TraitTriggerFeedback | null;
  onClose: () => void;
  onSelectPersona?: (personaId: string) => void;
  onInspectTrait?: (traitId: PersonalityTraitId) => void;
}

export function PersonaProfileModal({
  persona,
  isCurrentlySelected,
  activeFeedback,
  onClose,
  onSelectPersona,
  onInspectTrait,
}: PersonaProfileModalProps) {
  useEffect(() => {
    if (!persona) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [persona, onClose]);

  if (!persona) return null;

  const traits = resolvePersonaTraits(persona);
  const isMale = persona.gender === 'male';
  const pronoun = isMale ? '他' : '她';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="persona-profile-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[88dvh] bg-white rounded-t-2xl sm:rounded-2xl border border-[#E4E7EC] shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <AvatarImage
              src={persona.avatarUrl}
              alt={persona.name}
              fallbackText={persona.name}
              className="w-12 h-12 rounded-full border border-[#E4E7EC] shrink-0 text-sm"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="persona-profile-modal-title"
                  className="text-base font-semibold text-[#111827] truncate"
                >
                  {persona.name}
                </h2>
                <span className="text-xs font-mono-num font-medium text-[#2554C7] bg-[#EEF3FC] px-2 py-0.5 rounded">
                  {persona.mbti}
                </span>
                <span className="text-xs font-medium text-[#526071] bg-[#F1F5F9] px-2 py-0.5 rounded">
                  {persona.difficulty}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#64748B]">
                <span>{persona.age} 岁</span>
                {persona.city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {persona.city}
                  </span>
                )}
                {persona.occupation && (
                  <span className="inline-flex items-center gap-1 truncate">
                    <Briefcase className="w-3 h-3 shrink-0" />
                    {persona.occupation}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-1 rounded-lg text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] transition-colors shrink-0 cursor-pointer"
            aria-label="关闭对象档案"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Personality Traits */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#344054]">性格属性标签</div>
            <PersonalityTraitIconStrip
              traits={traits}
              activeFeedback={isCurrentlySelected ? activeFeedback : null}
              variant="card"
              onSelectTrait={(traitId) => onInspectTrait?.(traitId)}
            />
          </div>

          {/* Summary & Communication Style */}
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E6ECF5] p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111827]">
              <MessageSquare className="w-3.5 h-3.5 text-[#2554C7] shrink-0" />
              <span>性格画像与沟通节奏</span>
            </div>
            <p className="text-xs text-[#334155] leading-relaxed">{persona.personalitySummary}</p>
            <p className="text-xs text-[#526071] leading-relaxed pt-1 border-t border-[#E6ECF5]">
              <strong className="font-medium text-[#344054]">聊天习惯：</strong>
              {persona.communicationStyle}
            </p>
          </div>

          {/* Games & Hobbies */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#E4E7EC] p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111827]">
                <Gamepad2 className="w-3.5 h-3.5 text-[#2554C7] shrink-0" />
                <span>常玩的游戏</span>
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                {persona.favoriteGames.length > 0 ? persona.favoriteGames.join(' · ') : '暂无标注'}
              </p>
            </div>
            <div className="rounded-xl border border-[#E4E7EC] p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111827]">
                <Sparkles className="w-3.5 h-3.5 text-[#2554C7] shrink-0" />
                <span>日常兴趣爱好</span>
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                {persona.otherInterests.length > 0
                  ? persona.otherInterests.join(' · ')
                  : '暂无标注'}
              </p>
            </div>
          </div>

          {/* TurnOns & TurnOffs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#F0FDF4]/60 border border-[#BBF7D0] p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                <Heart className="w-3.5 h-3.5 shrink-0" />
                <span>加分信号</span>
              </div>
              <ul className="space-y-1 text-xs text-[#334155] leading-relaxed">
                {persona.turnOns.map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl bg-[#FFF7ED]/70 border border-[#FED7AA] p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C2410C]">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>高频雷区</span>
              </div>
              <ul className="space-y-1 text-xs text-[#334155] leading-relaxed">
                {persona.turnOffs.map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Relationship Expectation */}
          {persona.relationshipExpectation && (
            <div className="text-xs text-[#475569] leading-relaxed px-1">
              <span className="font-semibold text-[#111827]">{pronoun}的关系期待：</span>
              <span>{persona.relationshipExpectation}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#E4E7EC] bg-[#FAFBFD] flex items-center justify-end gap-2.5 shrink-0">
          {!isCurrentlySelected && onSelectPersona && (
            <button
              type="button"
              onClick={() => {
                onSelectPersona(persona.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] rounded-lg transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              切换为当前演练对象
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 min-h-[40px] text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#94A3B8] rounded-lg transition-colors cursor-pointer"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}
