import {
  ArrowRight,
  ChevronRight,
  Compass,
  Flame,
  Info,
  MessageSquare,
  Play,
  Trophy,
  Users,
} from 'lucide-react';
import type {
  ChallengeMission,
  Persona,
  ScenarioScript,
  TrainingStage,
} from '../types/training';
import { AvatarImage } from './AvatarImage';

interface GuidedInitPanelProps {
  persona: Persona;
  stage: TrainingStage;
  activeScript: ScenarioScript | null;
  personasCount: number;
  activeIntelCount: number;
  difficultyBoost: boolean;
  boostRewardPoints: number;
  activeChallengeMission?: ChallengeMission | null;
  disabled?: boolean;
  onFocusPersonaStep: () => void;
  onFocusStageStep: () => void;
  onInspectPersona?: () => void;
  onOpenChallengePicker?: () => void;
  onToggleDifficultyBoost: () => void;
  onStartConversation: () => void;
}

export function GuidedInitPanel({
  persona,
  stage,
  activeScript,
  personasCount,
  activeIntelCount,
  difficultyBoost,
  boostRewardPoints,
  activeChallengeMission = null,
  disabled = false,
  onFocusPersonaStep,
  onFocusStageStep,
  onInspectPersona,
  onOpenChallengePicker,
  onToggleDifficultyBoost,
  onStartConversation,
}: GuidedInitPanelProps) {
  const gamePreview =
    persona.favoriteGames.length > 0
      ? persona.favoriteGames.slice(0, 2).join(' / ')
      : '游戏同好交流';

  return (
    <div className="min-h-full flex items-center justify-center py-2 sm:py-5 px-0.5 sm:px-1">
      <div className="w-full max-w-2xl space-y-3 sm:space-y-4">
        {/* Top Greeting & Current Configuration Summary */}
        <div className="text-center space-y-1 sm:space-y-2">
          <p className="text-[11px] sm:text-xs font-semibold tracking-wider text-[#2554C7]">
            演练初始化引导 · 三步快速开启
          </p>
          <h3 className="text-base sm:text-xl font-semibold text-[#111827] tracking-tight">
            确认对象与阶段，开启同频对话
          </h3>
          <p className="hidden sm:block text-sm text-[#526071] leading-relaxed">
            当前已选：{persona.name}（{persona.mbti}） · 0{stage.order}.{stage.shortName}
            {activeScript ? ` · 剧本：${activeScript.shortTitle}` : ''}
            {difficultyBoost ? ' · 难度增强已开启' : ''}
          </p>
        </div>

        {/* Mobile Compact 3-Step List (< sm) — fits cleanly in one viewport without scrolling */}
        <div className="sm:hidden bg-white border border-[#E4E7EC] rounded-xl divide-y divide-[#F1F5F9] overflow-hidden">
          <button
            type="button"
            onClick={onFocusPersonaStep}
            disabled={disabled}
            className="w-full px-3 py-2.5 flex items-center gap-3 text-left active:bg-[#F8FAFF] disabled:opacity-50 cursor-pointer"
          >
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#EEF3FC] text-[#2554C7] shrink-0">
              <Users className="w-4 h-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-mono-num font-semibold text-[#64748B]">01</span>
                <span className="text-xs font-semibold text-[#111827]">选择演练对象</span>
              </div>
              <div className="mt-0.5 text-[11px] text-[#526071] truncate">
                {persona.name} · {persona.mbti} · {gamePreview}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
          </button>

          <button
            type="button"
            onClick={onFocusStageStep}
            disabled={disabled}
            className="w-full px-3 py-2.5 flex items-center gap-3 text-left active:bg-[#F8FAFF] disabled:opacity-50 cursor-pointer"
          >
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#EEF3FC] text-[#2554C7] shrink-0">
              <Compass className="w-4 h-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-mono-num font-semibold text-[#64748B]">02</span>
                <span className="text-xs font-semibold text-[#111827]">调整演练阶段</span>
              </div>
              <div className="mt-0.5 text-[11px] text-[#526071] leading-snug">
                0{stage.order}. {stage.shortName}
                {activeScript ? ` · ${activeScript.shortTitle}` : ` · ${stage.objective}`}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
          </button>

          <button
            type="button"
            onClick={onStartConversation}
            disabled={disabled}
            className="w-full px-3 py-2.5 flex items-center gap-3 text-left active:bg-[#F8FAFF] disabled:opacity-50 cursor-pointer"
          >
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#2554C7] text-white shrink-0">
              <MessageSquare className="w-4 h-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-mono-num font-semibold text-[#2554C7]">03</span>
                <span className="text-xs font-semibold text-[#111827]">开始对话</span>
              </div>
              <div className="mt-0.5 text-[11px] text-[#526071] truncate">
                自动生成 3 条游戏破冰语并同步开启军师复盘
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#2554C7] shrink-0" />
          </button>
        </div>

        {/* Desktop 3-Column Guided Cards (sm+) */}
        <div className="hidden sm:grid sm:grid-cols-3 gap-3">
          {/* Step 1: Choose Training Persona */}
          <button
            type="button"
            onClick={onFocusPersonaStep}
            disabled={disabled}
            className="group text-left bg-white border border-[#E4E7EC] hover:border-[#2554C7] hover:bg-[#F8FAFF] rounded-xl p-4 transition-colors flex flex-col justify-between gap-3.5 min-h-[164px] cursor-pointer disabled:opacity-50"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#EEF3FC] text-[#2554C7] shrink-0">
                  <Users className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-mono-num font-semibold text-[#64748B]">
                  STEP 01
                </span>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-[#111827] group-hover:text-[#1D429E] transition-colors">
                  选择演练对象
                </h4>
                <div className="mt-2 flex items-center gap-2 min-w-0">
                  <AvatarImage
                    src={persona.avatarUrl}
                    alt={persona.name}
                    fallbackText={persona.name}
                    className="w-6 h-6 rounded-full border border-[#E4E7EC] shrink-0 text-[10px]"
                  />
                  <span className="text-xs font-medium text-[#111827] truncate">
                    {persona.name}
                  </span>
                  <span className="text-[11px] text-[#64748B] shrink-0">
                    · {persona.mbti}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#64748B] leading-relaxed line-clamp-2">
                  常玩 {gamePreview} · 可从 {personasCount} 位角色或随机盲盒中切换
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between gap-2 text-xs font-medium text-[#2554C7]">
              <span>切换或自定义对象</span>
              <div className="flex items-center gap-2">
                {onInspectPersona && (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectPersona();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        onInspectPersona();
                      }
                    }}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#EEF3FC] hover:bg-[#DCE7FB] text-[11px] font-medium text-[#1D429E] transition-colors"
                  >
                    <Info className="w-3 h-3" />
                    资料
                  </span>
                )}
                <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </div>
          </button>

          {/* Step 2: Adjust Relationship Stage */}
          <button
            type="button"
            onClick={onFocusStageStep}
            disabled={disabled}
            className="group text-left bg-white border border-[#E4E7EC] hover:border-[#2554C7] hover:bg-[#F8FAFF] rounded-xl p-4 transition-colors flex flex-col justify-between gap-3.5 min-h-[164px] cursor-pointer disabled:opacity-50"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#EEF3FC] text-[#2554C7] shrink-0">
                  <Compass className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-mono-num font-semibold text-[#64748B]">
                  STEP 02
                </span>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-[#111827] group-hover:text-[#1D429E] transition-colors">
                  调整演练阶段
                </h4>
                <p className="mt-1.5 text-xs font-medium text-[#111827]">
                  0{stage.order}. {stage.shortName}
                </p>
                <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
                  {stage.objective}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between text-xs font-medium text-[#2554C7]">
              <span>调整阶段与剧本</span>
              <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>

          {/* Step 3: Start Conversation */}
          <button
            type="button"
            onClick={onStartConversation}
            disabled={disabled}
            className="group text-left bg-white border border-[#C7D7F7] hover:border-[#2554C7] hover:bg-[#F8FAFF] rounded-xl p-4 transition-colors flex flex-col justify-between gap-3.5 min-h-[164px] cursor-pointer disabled:opacity-50"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#2554C7] text-white shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-mono-num font-semibold text-[#2554C7]">
                  STEP 03
                </span>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-[#111827] group-hover:text-[#1D429E] transition-colors">
                  开始对话
                </h4>
                <p className="mt-1.5 text-xs text-[#64748B] leading-relaxed">
                  进入模拟开场，自动为你推荐 3 条基于游戏爱好的破冰开场白，并同步开启实时军师复盘。
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between text-xs font-semibold text-[#2554C7]">
              <span>立即进入对话</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
        </div>

        {/* Per-Persona Pre-Drill Difficulty Boost Toggle */}
        <div
          className={`rounded-xl border px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-3 transition-colors ${
            difficultyBoost
              ? 'bg-[#FFF8F3] border-[#FDBA74]'
              : 'bg-white border-[#E4E7EC]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 transition-colors ${
                difficultyBoost
                  ? 'bg-[#FFEDD5] text-[#C2410C]'
                  : 'bg-[#F1F5F9] text-[#64748B]'
              }`}
            >
              <Flame className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-xs sm:text-sm font-semibold text-[#111827]">
                  {persona.name} · 难度增强
                </span>
                <span
                  className={`text-[11px] font-mono-num font-medium ${
                    difficultyBoost ? 'text-[#C2410C]' : 'text-[#64748B]'
                  }`}
                >
                  通关奖励 +{boostRewardPoints} 成就分
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#64748B] leading-snug line-clamp-1 sm:line-clamp-none">
                开启后对方回复更具防御性与挑战性，演练满 3 轮且好感度 ≥60 即获额外荣誉分
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={difficultyBoost}
            aria-label={`为 ${persona.name} 切换难度增强模式`}
            disabled={disabled}
            onClick={onToggleDifficultyBoost}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
              difficultyBoost ? 'bg-[#C2410C]' : 'bg-[#CBD5E1]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                difficultyBoost ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Pre-Drill Challenge Mission Quick Selector (visible on both Mobile & Desktop before starting) */}
        {onOpenChallengePicker && (
          <button
            type="button"
            disabled={disabled}
            onClick={onOpenChallengePicker}
            className={`w-full text-left rounded-xl border px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-50 ${
              activeChallengeMission
                ? 'bg-[#FFFBEB] border-[#F59E0B] hover:border-[#D97706]'
                : 'bg-white border-[#E4E7EC] hover:border-[#F59E0B] hover:bg-[#FFFDF7]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                  activeChallengeMission
                    ? 'bg-[#FEF3C7] text-[#B45309]'
                    : 'bg-[#FFFBEB] text-[#D97706]'
                }`}
              >
                <Trophy className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-xs sm:text-sm font-semibold text-[#111827]">
                    {activeChallengeMission
                      ? `挑战任务：${activeChallengeMission.title}`
                      : '演练前设定「挑战任务」（可选）'}
                  </span>
                  <span className="text-[11px] font-mono-num font-medium text-[#B45309]">
                    {activeChallengeMission
                      ? `+${activeChallengeMission.rewardPoints} 荣誉分`
                      : '通关解锁专属称号'}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#64748B] leading-snug line-clamp-1 sm:line-clamp-none">
                  {activeChallengeMission
                    ? activeChallengeMission.objective
                    : '如：在接下来的对话中，成功化解一次激烈反应、稳态破冰或达成双向奔赴'}
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-0.5 text-xs font-medium text-[#B45309] shrink-0 whitespace-nowrap">
              <span>{activeChallengeMission ? '更换' : '去设定'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>
        )}

        {/* Single Dominant Primary CTA + Quiet Helper Copy */}
        <div className="flex flex-col items-center gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={onStartConversation}
            disabled={disabled}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#2554C7] hover:bg-[#1E44A5] active:bg-[#193A8E] disabled:opacity-50 text-sm font-medium text-white transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{difficultyBoost ? '开启难度增强演练' : '开始对话演练'}</span>
          </button>
          <p className="text-[11px] text-[#64748B] text-center">
            也可直接在下方输入首句开始
            {activeIntelCount > 0 ? ` · ${activeIntelCount} 条情报生效中` : ''}
          </p>
        </div>
      </div>
    </div>
  );
}
