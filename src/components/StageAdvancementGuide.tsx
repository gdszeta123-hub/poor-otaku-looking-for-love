import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
} from 'lucide-react';
import { TRAINING_STAGES } from '../data/presets';
import type { TrainingStage, TrainingStageId } from '../types/training';

interface StageAdvancementGuideProps {
  currentStage: TrainingStage;
  disabled?: boolean;
  onSelectStage: (stageId: TrainingStageId) => void;
}

export function StageAdvancementGuide({
  currentStage,
  disabled = false,
  onSelectStage,
}: StageAdvancementGuideProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const currentIndex = Math.max(
    0,
    TRAINING_STAGES.findIndex((s) => s.id === currentStage.id)
  );
  const progressPercent =
    TRAINING_STAGES.length > 1
      ? (currentIndex / (TRAINING_STAGES.length - 1)) * 100
      : 0;

  return (
    <section
      aria-label="阶段进阶指南"
      className="rounded-xl border border-[#DCE6F9] bg-[#F8FAFF] overflow-hidden"
    >
      {/* Compact Header + Journey Position */}
      <div className="px-3.5 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Compass className="w-4 h-4 text-[#2554C7] shrink-0" />
            <h3 className="text-xs font-semibold text-[#111827] whitespace-nowrap">
              阶段进阶指南
            </h3>
            <span
              className={`font-mono-num text-[11px] font-medium px-1.5 py-0.5 rounded whitespace-nowrap ${
                currentStage.order === 0
                  ? 'text-[#B45309] bg-[#FEF3C7]'
                  : 'text-[#2554C7] bg-[#EEF3FC]'
              }`}
            >
              {currentStage.order === 0
                ? '特别前哨 · 00站'
                : `第 ${currentStage.order}/5 站`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#526071] hover:text-[#2554C7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-expanded={isExpanded}
          >
            <span>{isExpanded ? '收起心法' : '展开心法'}</span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* 6-Stage Love Journey Stepper (Special 00 + 01~05) */}
        <div className="pt-0.5">
          <div className="relative px-1">
            {/* Connecting track */}
            <div
              aria-hidden="true"
              className="absolute top-[11px] left-4 right-4 h-[2px] bg-[#DCE6F9] rounded-full"
            />
            <div
              aria-hidden="true"
              className="absolute top-[11px] left-4 h-[2px] bg-[#2554C7] rounded-full transition-all duration-300"
              style={{ width: `calc((100% - 2rem) * ${progressPercent / 100})` }}
            />

            <div className="relative grid grid-cols-6 gap-1">
              {TRAINING_STAGES.map((st, idx) => {
                const isCurrent = st.id === currentStage.id;
                const isPassed = idx < currentIndex;
                const isZero = st.order === 0;
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelectStage(st.id)}
                    title={`${st.name}：${st.journeyPhaseLabel}`}
                    className="group flex flex-col items-center gap-1 focus:outline-none cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-mono-num font-semibold border transition-all ${
                        isCurrent
                          ? isZero
                            ? 'bg-[#D97706] border-[#D97706] text-white ring-4 ring-[#D97706]/15'
                            : 'bg-[#2554C7] border-[#2554C7] text-white ring-4 ring-[#2554C7]/15'
                          : isPassed
                            ? 'bg-[#EEF3FC] border-[#2554C7] text-[#2554C7] group-hover:bg-[#DCE7FA]'
                            : isZero
                              ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#B45309] group-hover:bg-[#FEF3C7]'
                              : 'bg-white border-[#CBD5E1] text-[#94A3B8] group-hover:border-[#2554C7] group-hover:text-[#2554C7]'
                      }`}
                    >
                      {isPassed ? <Check className="w-3 h-3" /> : isZero ? '00' : st.order}
                    </span>
                    <span
                      className={`text-[11px] leading-tight whitespace-nowrap transition-colors ${
                        isCurrent
                          ? isZero
                            ? 'font-semibold text-[#B45309]'
                            : 'font-semibold text-[#1D429E]'
                          : isPassed
                            ? 'font-medium text-[#475569] group-hover:text-[#1D429E]'
                            : 'text-[#64748B] group-hover:text-[#111827]'
                      }`}
                    >
                      {st.journeyLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#475569] bg-white/80 border border-[#E6EEFB] rounded-lg px-2.5 py-1.5">
            <span className="truncate">
              <strong className="font-semibold text-[#1D429E]">{currentStage.shortName}</strong>
              <span className="mx-1 text-[#CBD5E1]">·</span>
              <span>{currentStage.journeyPhaseLabel}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Expandable Core Mindsets & Advancement Criteria */}
      {isExpanded && (
        <div className="px-3.5 pb-3.5 pt-2.5 bg-white border-t border-[#E6EEFB] space-y-2.5">
          {/* Objective */}
          <p className="text-xs text-[#344054] leading-relaxed">
            <span className="font-semibold text-[#111827]">本阶段目标：</span>
            {currentStage.objective}
          </p>

          {/* 3 Core Mindsets */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[#526071]">核心心法要点</div>
            <ul className="space-y-1.5">
              {currentStage.coreMindsets.map((item, idx) => (
                <li
                  key={item.title}
                  className="rounded-lg bg-[#FAFBFD] border border-[#EEF2F6] px-2.5 py-2 flex items-start gap-2"
                >
                  <span className="font-mono-num text-[11px] font-semibold text-[#2554C7] mt-0.5 shrink-0">
                    0{idx + 1}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-semibold text-[#111827] leading-snug">
                      {item.title}
                    </div>
                    <p className="text-[11px] text-[#526071] leading-relaxed">{item.tip}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Avoid Trap & Next Stage Signal */}
          <div className="pt-1 space-y-1.5 text-[11px] leading-relaxed">
            <div className="flex items-start gap-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-1.5 text-[#92400E]">
              <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
              <span>
                <strong className="font-semibold">易踩雷区：</strong>
                {currentStage.avoidTrap}
              </span>
            </div>
            <div className="flex items-start gap-1.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] px-2.5 py-1.5 text-[#166534]">
              <ArrowRight className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
              <span>
                <strong className="font-semibold">进阶信号：</strong>
                {currentStage.nextStageSignal}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
