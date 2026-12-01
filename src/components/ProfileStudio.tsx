import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Dices,
  ExternalLink,
  FileDown,
  FileText,
  Globe,
  Loader2,
  NotebookPen,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Target,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  COMMON_GAME_TAGS,
  COMMON_PAIN_POINTS_BY_GENDER,
  DEFAULT_FEMALE_PROFILE,
  DEFAULT_MALE_PROFILE,
  HERO_SCENE_IMAGE,
  getDefaultProfileForGender,
} from '../data/presets';
import {
  generateRandomUserNickname,
  isAutoOrLegacyNickname,
} from '../data/randomIdentity';
import type {
  HobbyKnowledgeEntry,
  ProfileDiagnosis,
  RelationshipGoal,
  SessionDebrief,
  UserGender,
  UserProfile,
} from '../types/training';
import {
  exportDebriefsAsMarkdown,
  exportDebriefsAsPdf,
} from '../utils/exportDebriefs';
import {
  createBlankUserProfile,
  isUserProfileNonEmpty,
  sanitizeExternalHttpUrl,
} from '../utils/privacyGuard';
import { DebriefTrendChart } from './DebriefTrendChart';
import { DimensionTrendLineChart } from './DimensionTrendLineChart';
import { getCategoryStyle } from './PracticeNotesPanel';

interface ProfileStudioProps {
  profile: UserProfile;
  diagnosis: ProfileDiagnosis | null;
  debriefs: SessionDebrief[];
  customPersonasCount: number;
  intelItemsCount: number;
  pinnedSkillsCount: number;
  totalMetricsTurns: number;
  privacyMaskEnabled: boolean;
  builtInHobbyEntries: HobbyKnowledgeEntry[];
  customHobbyKnowledge: HobbyKnowledgeEntry[];
  syncingHobbyTopics: string[];
  hobbySyncError: string | null;
  isDiagnosing: boolean;
  diagnoseError: string | null;
  onTogglePrivacyMask: () => void;
  onSyncCustomHobbies: (
    topics: Array<{ name: string; category: 'game' | 'hobby' }>,
    forceRefresh?: boolean
  ) => Promise<void> | void;
  onSwitchToFastEngine: () => void;
  onUpdateProfile: (next: UserProfile) => void;
  onClearProfile: (clearedProfile: UserProfile) => void;
  onClearDiagnosis: () => void;
  onDeleteDebrief: (id: string) => void;
  onClearDebriefs: () => void;
  onRestoreDebriefs: (snapshot: SessionDebrief[]) => void;
  onClearCustomPersonas: () => void;
  onClearIntel: () => void;
  onClearPinnedSkills: () => void;
  onClearMetrics: () => void;
  onClearAllPrivacyData: () => Promise<void> | void;
  onRestoreProfileSnapshot: (
    restoredProfile: UserProfile,
    restoredDiagnosis: ProfileDiagnosis | null
  ) => void;
  onRunDiagnosis: (profileToUse: UserProfile) => Promise<void>;
  onGoToArena: () => void;
}

function getGoalOptions(
  gender: UserGender
): { id: RelationshipGoal; label: string; desc: string }[] {
  const isFemale = gender === 'female';
  return [
    {
      id: 'natural_chat',
      label: '建立自然交流',
      desc: isFemale
        ? '减少试探与内耗，能松弛大方地和有好感的男生聊得有来有回'
        : '摆脱紧张、查户口与冷场，能轻松和异性聊得有来有回',
    },
    {
      id: 'gamer_girlfriend',
      label: '找到同好异性',
      desc: '结识喜欢游戏或尊重爱好的异性，建立双向好感并顺利约会脱单',
    },
    {
      id: 'serious_marriage',
      label: '走向稳定婚姻',
      desc: '奔着长期关系与成家规划，兼顾个人爱好与伴侣情绪默契',
    },
  ];
}

const MBTI_OPTIONS = [
  'INTP', 'INTJ', 'INFP', 'INFJ',
  'ISTP', 'ISTJ', 'ISFP', 'ISFJ',
  'ENTP', 'ENTJ', 'ENFP', 'ENFJ',
  'ESTP', 'ESTJ', 'ESFP', 'ESFJ',
  '暂不确定',
];

export function ProfileStudio({
  profile,
  diagnosis,
  debriefs,
  customPersonasCount,
  intelItemsCount,
  pinnedSkillsCount,
  totalMetricsTurns,
  privacyMaskEnabled,
  builtInHobbyEntries,
  customHobbyKnowledge,
  syncingHobbyTopics,
  hobbySyncError,
  isDiagnosing,
  diagnoseError,
  onTogglePrivacyMask,
  onSyncCustomHobbies,
  onSwitchToFastEngine,
  onUpdateProfile,
  onClearProfile,
  onClearDiagnosis,
  onDeleteDebrief,
  onClearDebriefs,
  onRestoreDebriefs,
  onClearCustomPersonas,
  onClearIntel,
  onClearPinnedSkills,
  onClearMetrics,
  onClearAllPrivacyData,
  onRestoreProfileSnapshot,
  onRunDiagnosis,
  onGoToArena,
}: ProfileStudioProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [mobileTab, setMobileTab] = useState<'edit' | 'diagnosis' | 'history'>('edit');
  const [customGame, setCustomGame] = useState('');
  const [customHobby, setCustomHobby] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmClearDebriefsOpen, setConfirmClearDebriefsOpen] = useState(false);
  const [confirmClearAllPrivacyOpen, setConfirmClearAllPrivacyOpen] = useState(false);
  const [clearedDebriefsSnapshot, setClearedDebriefsSnapshot] = useState<SessionDebrief[] | null>(
    null
  );
  const [privacyClearedFeedback, setPrivacyClearedFeedback] = useState<string | null>(null);
  const [clearedSnapshot, setClearedSnapshot] = useState<{
    profile: UserProfile;
    diagnosis: ProfileDiagnosis | null;
  } | null>(null);
  const [showAllDebriefs, setShowAllDebriefs] = useState(false);
  const [expandedNoteIds, setExpandedNoteIds] = useState<Record<string, boolean>>({});
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportingItemId, setExportingItemId] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const handleConfirmClearProfile = () => {
    setClearedSnapshot({ profile: draft, diagnosis });
    const cleared: UserProfile = {
      gender: draft.gender,
      nickname: '',
      age: 0,
      city: '',
      occupation: '',
      mbti: '暂不确定',
      selfScore: 50,
      favoriteGames: [],
      otherHobbies: [],
      gamingHoursPerWeek: '',
      socialTraits: [],
      painPoints: [],
      idealPartnerTraits: '',
      relationshipGoal: 'natural_chat',
      additionalBackground: '',
    };
    setDraft(cleared);
    setCustomGame('');
    setCustomHobby('');
    setConfirmClearOpen(false);
    onClearProfile(cleared);
  };

  const handleUndoClearProfile = () => {
    if (!clearedSnapshot) return;
    setDraft(clearedSnapshot.profile);
    onRestoreProfileSnapshot(clearedSnapshot.profile, clearedSnapshot.diagnosis);
    setClearedSnapshot(null);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleFillDefaultSample = () => {
    const sample = getDefaultProfileForGender(draft.gender);
    setDraft(sample);
    onUpdateProfile(sample);
    setClearedSnapshot(null);
    setConfirmClearOpen(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleSelectGender = (nextGender: UserGender) => {
    if (draft.gender === nextGender) return;
    const prevDefault = draft.gender === 'female' ? DEFAULT_FEMALE_PROFILE : DEFAULT_MALE_PROFILE;
    const nextDefault = getDefaultProfileForGender(nextGender);
    const sameArray = (a: string[], b: string[]) =>
      a.length === b.length && a.every((v, i) => v === b[i]);

    const updated: UserProfile = {
      ...draft,
      gender: nextGender,
      nickname: isAutoOrLegacyNickname(draft.nickname)
        ? generateRandomUserNickname(nextGender, draft.nickname)
        : draft.nickname,
      occupation:
        draft.occupation === prevDefault.occupation ? nextDefault.occupation : draft.occupation,
      socialTraits: sameArray(draft.socialTraits, prevDefault.socialTraits)
        ? nextDefault.socialTraits
        : draft.socialTraits,
      painPoints: sameArray(draft.painPoints, prevDefault.painPoints)
        ? nextDefault.painPoints
        : draft.painPoints,
      idealPartnerTraits:
        draft.idealPartnerTraits === prevDefault.idealPartnerTraits
          ? nextDefault.idealPartnerTraits
          : draft.idealPartnerTraits,
      additionalBackground:
        draft.additionalBackground === prevDefault.additionalBackground
          ? nextDefault.additionalBackground
          : draft.additionalBackground,
    };

    setDraft(updated);
    onUpdateProfile(updated);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  const goalOptions = getGoalOptions(draft.gender);
  const painPointChoices = COMMON_PAIN_POINTS_BY_GENDER[draft.gender];
  const isFemaleUser = draft.gender === 'female';

  const [inspectedHobbyName, setInspectedHobbyName] = useState<string | null>(null);
  const [showKbDrawer, setShowKbDrawer] = useState<boolean>(false);

  const normalizeKbKey = (raw: string) =>
    raw
      .trim()
      .toLowerCase()
      .replace(/[《》【】\[\]()（）·・\s\-_:：/\\]+/g, '');

  const findKnowledgeEntryForTopic = (topic: string): HobbyKnowledgeEntry | null => {
    const trimmed = topic.trim();
    if (!trimmed) return null;
    const lower = trimmed.toLowerCase();
    const norm = normalizeKbKey(trimmed);
    const matches = (entry: HobbyKnowledgeEntry) => {
      const cLower = entry.canonicalName.toLowerCase();
      const cNorm = normalizeKbKey(entry.canonicalName);
      if (
        lower.includes(cLower) ||
        (cNorm.length >= 2 && norm.includes(cNorm)) ||
        (norm.length >= 2 && cNorm.includes(norm))
      ) {
        return true;
      }
      return entry.aliases.some((a) => {
        const aLower = a.toLowerCase();
        const aNorm = normalizeKbKey(a);
        return (
          lower.includes(aLower) ||
          (aNorm.length >= 2 && norm.includes(aNorm)) ||
          (norm.length >= 2 && aNorm === norm)
        );
      });
    };
    return (
      builtInHobbyEntries.find(matches) ??
      customHobbyKnowledge.find(matches) ??
      null
    );
  };

  const getUncoveredDraftTopics = (targetProfile: UserProfile) => {
    const topics: Array<{ name: string; category: 'game' | 'hobby' }> = [];
    for (const g of targetProfile.favoriteGames) {
      if (g.trim().length >= 2 && !findKnowledgeEntryForTopic(g)) {
        topics.push({ name: g.trim(), category: 'game' });
      }
    }
    for (const h of targetProfile.otherHobbies) {
      if (h.trim().length >= 2 && !findKnowledgeEntryForTopic(h)) {
        topics.push({ name: h.trim(), category: 'hobby' });
      }
    }
    return topics;
  };

  const toggleItem = (list: string[], item: string): string[] =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

  const handleAddCustomGame = () => {
    const trimmed = customGame.trim();
    if (!trimmed) return;
    if (!draft.favoriteGames.includes(trimmed)) {
      const nextDraft = { ...draft, favoriteGames: [...draft.favoriteGames, trimmed] };
      setDraft(nextDraft);
      if (!findKnowledgeEntryForTopic(trimmed)) {
        setShowKbDrawer(true);
        setInspectedHobbyName(trimmed);
        void onSyncCustomHobbies([{ name: trimmed, category: 'game' }], false);
      }
    }
    setCustomGame('');
  };

  const handleAddCustomHobby = () => {
    const trimmed = customHobby.trim();
    if (!trimmed) return;
    if (!draft.otherHobbies.includes(trimmed)) {
      const nextDraft = { ...draft, otherHobbies: [...draft.otherHobbies, trimmed] };
      setDraft(nextDraft);
      if (!findKnowledgeEntryForTopic(trimmed)) {
        setShowKbDrawer(true);
        setInspectedHobbyName(trimmed);
        void onSyncCustomHobbies([{ name: trimmed, category: 'hobby' }], false);
      }
    }
    setCustomHobby('');
  };

  const handleSaveOnly = () => {
    onUpdateProfile(draft);
    const uncovered = getUncoveredDraftTopics(draft);
    if (uncovered.length > 0) {
      setShowKbDrawer(true);
      void onSyncCustomHobbies(uncovered, false);
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleSaveAndDiagnose = async () => {
    onUpdateProfile(draft);
    const uncovered = getUncoveredDraftTopics(draft);
    if (uncovered.length > 0) {
      setShowKbDrawer(true);
      await onSyncCustomHobbies(uncovered, false);
    }
    await onRunDiagnosis(draft);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileTab('diagnosis');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const showTemporaryFeedback = (type: 'success' | 'error', message: string) => {
    setExportFeedback({ type, message });
    window.setTimeout(() => {
      setExportFeedback((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  };

  const handleExportMarkdown = (targetDebriefs: SessionDebrief[], scopeLabel?: string) => {
    if (targetDebriefs.length === 0) return;
    try {
      const filename = exportDebriefsAsMarkdown(
        targetDebriefs,
        draft,
        scopeLabel,
        privacyMaskEnabled
      );
      showTemporaryFeedback(
        'success',
        `已导出${privacyMaskEnabled ? '脱敏 ' : ' '}Markdown：${filename}`
      );
    } catch (err) {
      showTemporaryFeedback(
        'error',
        err instanceof Error ? err.message : '导出 Markdown 失败，请重试。'
      );
    }
  };

  const handleExportPdf = async (
    targetDebriefs: SessionDebrief[],
    scopeLabel?: string,
    itemId?: string
  ) => {
    if (targetDebriefs.length === 0 || isExportingPdf) return;
    setIsExportingPdf(true);
    setExportingItemId(itemId ?? null);
    try {
      const filename = await exportDebriefsAsPdf(
        targetDebriefs,
        draft,
        scopeLabel,
        privacyMaskEnabled
      );
      showTemporaryFeedback(
        'success',
        `已导出${privacyMaskEnabled ? '脱敏 ' : ' '}PDF：${filename}`
      );
    } catch (err) {
      showTemporaryFeedback(
        'error',
        err instanceof Error ? err.message : '导出 PDF 失败，请重试。'
      );
    } finally {
      setIsExportingPdf(false);
      setExportingItemId(null);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-8">
      {/* Compact Mobile Header + 3-Tab Switcher (replaces tall editorial hero on phones) */}
      <section className="lg:hidden bg-white border border-[#E4E7EC] rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold text-[#111827] truncate">
                {draft.nickname || '新建个人档案'}
              </h1>
              <span className="text-[11px] font-medium text-[#2554C7] shrink-0">
                {isFemaleUser ? '女生版' : '男生版'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#64748B] font-mono-num truncate">
              {draft.city || '城市待填'} · {draft.mbti} · 复盘 {debriefs.length} 次
            </p>
          </div>

          <button
            type="button"
            onClick={onGoToArena}
            className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] text-xs font-medium text-white bg-[#2554C7] active:bg-[#1E44A5] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            去演练
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div
          className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-lg"
          role="tablist"
          aria-label="档案模块切换"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'edit'}
            onClick={() => setMobileTab('edit')}
            className={`py-2 min-h-[44px] text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              mobileTab === 'edit'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#526071]'
            }`}
          >
            我的档案
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'diagnosis'}
            onClick={() => setMobileTab('diagnosis')}
            className={`py-2 min-h-[44px] text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              mobileTab === 'diagnosis'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#526071]'
            }`}
          >
            军师诊断{diagnosis ? ' · 已生成' : ''}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'history'}
            onClick={() => setMobileTab('history')}
            className={`py-2 min-h-[44px] text-xs font-medium rounded-md transition-colors whitespace-nowrap font-mono-num cursor-pointer ${
              mobileTab === 'history'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#526071]'
            }`}
          >
            复盘/隐私 ({debriefs.length})
          </button>
        </div>
      </section>

      {/* Desktop Editorial 2-Column Intro Split */}
      <section className="hidden lg:grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#2554C7]">
              狗头军师首次建档 · 个性化脱单训练基线
            </p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-[#111827] leading-snug">
              先如实了解你自己，才能把喜欢游戏的特质变成真实吸引力
            </h1>
            <p className="mt-3 text-sm text-[#526071] leading-relaxed">
              遵循开源 goutoujunshi 技能包的建档框架，系统不会把你的游戏爱好当成缺点，而是结合你的作息、MBTI、常玩作品、真实卡点与婚恋期待，定制专属对话演练与现实破冰路线。
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526071] font-mono-num">
              <span>当前版本：{isFemaleUser ? '女生版（模拟男性对象）' : '男生版（模拟女性对象）'}</span>
              <span aria-hidden="true">·</span>
              <span>档案：{draft.nickname || '未填写'}</span>
              <span aria-hidden="true">·</span>
              <span>{draft.city || '未填写城市'}</span>
              <span aria-hidden="true">·</span>
              <span>{draft.mbti}</span>
              <span aria-hidden="true">·</span>
              <span>已完成演练复盘 {debriefs.length} 次</span>
            </div>

            <button
              type="button"
              onClick={onGoToArena}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2554C7] hover:text-[#1D429E] whitespace-nowrap cursor-pointer"
            >
              直接进入演练场
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-[#E4E7EC] min-h-[220px] bg-[#E2E8F0]">
          <img
            src={HERO_SCENE_IMAGE}
            alt="阳光咖啡馆木桌上整齐摆放的双人游戏手柄、手冲咖啡与笔记本"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex flex-col justify-end p-6 text-white">
            <p className="text-xs text-white/85">同频训练目标</p>
            <p className="mt-1 text-base font-medium leading-snug">
              从线上联机破冰到线下松弛约会，找到能一起打游戏也能共度余生的人
            </p>
          </div>
        </div>
      </section>

      {/* Main Split: Left Profile Editor Form / Right AI Diagnosis & Roadmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
        {/* Left: Background Form */}
        <section
          className={`lg:col-span-6 bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-7 space-y-5 sm:space-y-6 ${
            mobileTab === 'edit' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3.5 sm:pb-4">
            <h2 className="text-base sm:text-lg font-semibold text-[#111827]">01. 完善你的个人背景档案</h2>
            <div className="flex items-center gap-2">
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D] whitespace-nowrap">
                  <Check className="w-3.5 h-3.5" />
                  已保存
                </span>
              )}
              <button
                type="button"
                onClick={() => setConfirmClearOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium text-[#526071] bg-white border border-[#D0D5DD] hover:border-[#DC2626] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="一键清空当前个人档案表单与专属诊断报告"
              >
                <Trash2 className="w-3.5 h-3.5" />
                清空
              </button>
            </div>
          </div>

          {confirmClearOpen && (
            <div className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#991B1B] leading-relaxed">
                确定一键清空当前个人档案与军师诊断报告？（历史演练复盘与成就勋章将保留）
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-md whitespace-nowrap cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleConfirmClearProfile}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-md whitespace-nowrap cursor-pointer"
                >
                  确认清空
                </button>
              </div>
            </div>
          )}

          {clearedSnapshot && !confirmClearOpen && (
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E4E7EC] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#475569]">
                已清空个人档案与旧诊断，你可以重新填写自己的真实信息。
              </span>
              <div className="flex items-center gap-3 shrink-0 text-xs">
                <button
                  type="button"
                  onClick={handleUndoClearProfile}
                  className="inline-flex items-center gap-1 font-medium text-[#2554C7] hover:text-[#1D429E] whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  撤销清空
                </button>
                <span aria-hidden="true" className="text-[#CBD5E1]">
                  ·
                </span>
                <button
                  type="button"
                  onClick={handleFillDefaultSample}
                  className="font-medium text-[#526071] hover:text-[#111827] whitespace-nowrap cursor-pointer"
                >
                  填入默认示例
                </button>
              </div>
            </div>
          )}

          {/* Step 0: Gender & Edition Selector */}
          <div className="space-y-2.5 pb-4 border-b border-[#F1F5F9]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#111827]">
                你的性别（自动切换专属演练版本与随机匹配对象）
              </span>
              <span className="text-xs text-[#2554C7] font-medium whitespace-nowrap">
                {isFemaleUser ? '当前：女生版' : '当前：男生版'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => handleSelectGender('male')}
                className={`text-left p-3 sm:p-3.5 min-h-[48px] rounded-lg border transition-colors cursor-pointer ${
                  !isFemaleUser
                    ? 'border-[#2554C7] bg-[#EEF3FC]'
                    : 'border-[#E4E7EC] bg-white hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`text-sm font-semibold ${
                      !isFemaleUser ? 'text-[#1D429E]' : 'text-[#111827]'
                    }`}
                  >
                    <span className="sm:hidden">男生版</span>
                    <span className="hidden sm:inline">我是男生 · 男生版</span>
                  </span>
                  {!isFemaleUser && <Check className="w-4 h-4 text-[#2554C7] shrink-0" />}
                </div>
                <p className="hidden sm:block mt-1 text-xs text-[#526071] leading-relaxed">
                  匹配随机生成与自定义女性对象，重点演练破冰自然度、去说教感、情绪价值与线下约会推进。
                </p>
                <p className="sm:hidden mt-0.5 text-[11px] text-[#526071]">模拟女性对象</p>
              </button>

              <button
                type="button"
                onClick={() => handleSelectGender('female')}
                className={`text-left p-3 sm:p-3.5 min-h-[48px] rounded-lg border transition-colors cursor-pointer ${
                  isFemaleUser
                    ? 'border-[#2554C7] bg-[#EEF3FC]'
                    : 'border-[#E4E7EC] bg-white hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`text-sm font-semibold ${
                      isFemaleUser ? 'text-[#1D429E]' : 'text-[#111827]'
                    }`}
                  >
                    <span className="sm:hidden">女生版</span>
                    <span className="hidden sm:inline">我是女生 · 女生版</span>
                  </span>
                  {isFemaleUser && <Check className="w-4 h-4 text-[#2554C7] shrink-0" />}
                </div>
                <p className="hidden sm:block mt-1 text-xs text-[#526071] leading-relaxed">
                  匹配随机生成与自定义男性对象，重点演练松弛表达、识别真诚信号、边界沟通与双向推进。
                </p>
                <p className="sm:hidden mt-0.5 text-[11px] text-[#526071]">模拟男性对象</p>
              </button>
            </div>
          </div>

          {/* Basic Info Grid — crisp 2-col on mobile & desktop, 44px touch height, 16px mobile font to prevent iOS zoom */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="block">
              <div className="flex items-center justify-between gap-1.5">
                <label htmlFor="profile-nickname-input" className="text-xs font-medium text-[#344054]">
                  网名 / 称呼
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      nickname: generateRandomUserNickname(prev.gender, prev.nickname),
                    }))
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2554C7] hover:text-[#1D429E] whitespace-nowrap cursor-pointer"
                  title="随机生成一个新昵称"
                >
                  <Dices className="w-3 h-3" />
                  随机昵称
                </button>
              </div>
              <input
                id="profile-nickname-input"
                type="text"
                value={draft.nickname}
                placeholder="输入昵称或点上方随机"
                onChange={(e) => setDraft({ ...draft, nickname: e.target.value })}
                className="mt-1.5 w-full px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-base sm:text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
              />
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[#344054]">年龄</span>
              <input
                type="number"
                min={18}
                max={55}
                value={draft.age > 0 ? draft.age : ''}
                placeholder="例如：25"
                onChange={(e) => {
                  const val = e.target.value.trim();
                  setDraft({ ...draft, age: val === '' ? 0 : Number(val) || 0 });
                }}
                className="mt-1.5 w-full px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-base sm:text-sm font-mono-num bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#344054]">所在城市</span>
              <input
                type="text"
                value={draft.city}
                placeholder="上海 / 杭州"
                onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                className="mt-1.5 w-full px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-base sm:text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#344054]">MBTI 类型</span>
              <select
                value={draft.mbti}
                onChange={(e) => setDraft({ ...draft, mbti: e.target.value })}
                className="mt-1.5 w-full px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-base sm:text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
              >
                {MBTI_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <label className="block col-span-2 sm:col-span-1">
              <span className="text-xs font-medium text-[#344054]">职业 / 专业方向</span>
              <input
                type="text"
                value={draft.occupation}
                placeholder={isFemaleUser ? '例如：视觉设计师 / 运营' : '例如：后端工程师 / 建筑设计'}
                onChange={(e) => setDraft({ ...draft, occupation: e.target.value })}
                className="mt-1.5 w-full px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-base sm:text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
              />
            </label>

            <label className="block col-span-2 sm:col-span-1">
              <span className="text-xs font-medium text-[#344054]">每周游戏时长与作息</span>
              <input
                type="text"
                value={draft.gamingHoursPerWeek}
                placeholder="例如：工作日晚上 1-2 小时，周末较多"
                onChange={(e) => setDraft({ ...draft, gamingHoursPerWeek: e.target.value })}
                className="mt-1.5 w-full px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-base sm:text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
              />
            </label>
          </div>

          {/* Subjective Self-Score Slider */}
          <div className="pt-2">
            <div className="flex items-center justify-between">
              <label htmlFor="self-score-slider" className="text-xs font-medium text-[#344054]">
                当前异性沟通主观自信度（仅作当下主观基线，非个人价值评判）
              </label>
              <span className="text-sm font-semibold text-[#2554C7] font-mono-num">
                {draft.selfScore} / 100
              </span>
            </div>
            <input
              id="self-score-slider"
              type="range"
              min={10}
              max={95}
              value={draft.selfScore}
              onChange={(e) => setDraft({ ...draft, selfScore: Number(e.target.value) })}
              className="mt-2 w-full accent-[#2554C7] cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-[#64748B] font-mono-num mt-1">
              <span>10 · 容易紧张社恐</span>
              <span>50 · 熟了才放得开</span>
              <span>95 · 表达松弛自然</span>
            </div>
          </div>

          {/* Relationship Goal */}
          <div className="pt-2 border-t border-[#F1F5F9]">
            <span className="block text-xs font-medium text-[#344054] mb-2.5">
              阶段性情感目标
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {goalOptions.map((opt) => {
                const active = draft.relationshipGoal === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, relationshipGoal: opt.id })}
                    className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#2554C7] bg-[#EEF3FC]'
                        : 'border-[#E4E7EC] bg-white hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className={`text-sm font-medium ${active ? 'text-[#1D429E]' : 'text-[#111827]'}`}>
                      {opt.label}
                    </div>
                    <p className="mt-1 text-xs text-[#526071] leading-relaxed">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Favorite Games Selector */}
          <div className="pt-2 border-t border-[#F1F5F9]">
            <span className="block text-xs font-medium text-[#344054] mb-2.5">
              常玩与擅长的游戏作品（点击选择或手动补充）
            </span>
            <div className="flex flex-wrap gap-2">
              {Array.from(new Set([...COMMON_GAME_TAGS, ...draft.favoriteGames])).map((game) => {
                const active = draft.favoriteGames.includes(game);
                return (
                  <button
                    key={game}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        favoriteGames: toggleItem(draft.favoriteGames, game),
                      })
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#2554C7] border-[#2554C7] text-white'
                        : 'bg-white border-[#D0D5DD] text-[#344054] hover:border-[#94A3B8]'
                    }`}
                  >
                    {game}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={customGame}
                onChange={(e) => setCustomGame(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomGame();
                  }
                }}
                placeholder="补充其他常玩游戏（如：只狼、FF14、云顶之弈）"
                className="flex-1 px-3 py-1.5 text-xs bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
              />
              <button
                type="button"
                onClick={handleAddCustomGame}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                添加
              </button>
            </div>
          </div>

          {/* Other Hobbies */}
          <div className="pt-2 border-t border-[#F1F5F9]">
            <span className="block text-xs font-medium text-[#344054] mb-2">
              游戏之外的生活兴趣（用于线下约会拓展话题）
            </span>
            <div className="flex flex-wrap gap-2 mb-2.5">
              {draft.otherHobbies.map((hobby) => (
                <button
                  key={hobby}
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      otherHobbies: draft.otherHobbies.filter((h) => h !== hobby),
                    })
                  }
                  className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#F1F5F9] text-[#1E293B] hover:bg-[#E2E8F0] transition-colors cursor-pointer"
                  title="点击移除"
                >
                  {hobby} ×
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customHobby}
                onChange={(e) => setCustomHobby(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomHobby();
                  }
                }}
                placeholder="添加生活兴趣（如：撸猫、做饭、羽毛球、听播客）"
                className="flex-1 px-3 py-1.5 text-xs bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
              />
              <button
                type="button"
                onClick={handleAddCustomHobby}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                添加
              </button>
            </div>
          </div>

          {/* Verified Game & Hobby Knowledge Base + Player Slang Live Sync Inspector */}
          {(() => {
            const allSelectedTopics: Array<{ name: string; category: 'game' | 'hobby' }> = [
              ...draft.favoriteGames.map((name) => ({ name, category: 'game' as const })),
              ...draft.otherHobbies.map((name) => ({ name, category: 'hobby' as const })),
            ];
            const uncoveredTopics = allSelectedTopics.filter(
              (t) => t.name.trim().length >= 2 && !findKnowledgeEntryForTopic(t.name)
            );
            const activeTopicName =
              inspectedHobbyName && allSelectedTopics.some((t) => t.name === inspectedHobbyName)
                ? inspectedHobbyName
                : allSelectedTopics[0]?.name ?? null;
            const activeEntry = activeTopicName ? findKnowledgeEntryForTopic(activeTopicName) : null;
            const activeTopicObj = allSelectedTopics.find((t) => t.name === activeTopicName) ?? null;
            const isSyncingActive = Boolean(
              activeTopicName && syncingHobbyTopics.includes(activeTopicName)
            );

            return (
              <div className="p-3.5 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowKbDrawer((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D429E] cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>游戏与兴趣知识库 · 玩家用词核验</span>
                    <span className="font-mono-num text-[11px] font-normal text-[#475569]">
                      （内置 {builtInHobbyEntries.length} 项 · 联网入库 {customHobbyKnowledge.length} 项）
                    </span>
                    {showKbDrawer ? (
                      <ChevronUp className="w-3.5 h-3.5 text-[#64748B]" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    {syncingHobbyTopics.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#2554C7] font-medium">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        联网核验「{syncingHobbyTopics[0]}」中...
                      </span>
                    )}
                    {uncoveredTopics.length > 0 && syncingHobbyTopics.length === 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowKbDrawer(true);
                          void onSyncCustomHobbies(uncoveredTopics, false);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Globe className="w-3 h-3" />
                        联网更新 {uncoveredTopics.length} 项新增兴趣
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-[11px] text-[#526071] leading-relaxed">
                  内置游戏与兴趣均已配备准确基础概念、玩家/同好交流用词及避坑规则；你手动新补充任何游戏或爱好时，系统会自动联网检索并写入知识库，防止聊天出现幻觉或外行错误。
                </p>

                {hobbySyncError && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[11px] text-[#991B1B]">
                    {hobbySyncError}
                  </div>
                )}

                {showKbDrawer && allSelectedTopics.length > 0 && (
                  <div className="pt-2 border-t border-[#DBEAFE] space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {allSelectedTopics.map((topic) => {
                        const entry = findKnowledgeEntryForTopic(topic.name);
                        const isSyncing = syncingHobbyTopics.includes(topic.name);
                        const isSelected = activeTopicName === topic.name;
                        return (
                          <button
                            key={`${topic.category}-${topic.name}`}
                            type="button"
                            onClick={() => setInspectedHobbyName(topic.name)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#2554C7] border-[#2554C7] text-white'
                                : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#2554C7]'
                            }`}
                          >
                            {isSyncing ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  entry?.source === 'builtin'
                                    ? isSelected
                                      ? 'bg-[#86EFAC]'
                                      : 'bg-[#16A34A]'
                                    : entry?.source === 'web_synced'
                                      ? isSelected
                                        ? 'bg-[#93C5FD]'
                                        : 'bg-[#2554C7]'
                                      : isSelected
                                        ? 'bg-[#FDE68A]'
                                        : 'bg-[#D97706]'
                                }`}
                              />
                            )}
                            <span>{topic.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    {activeTopicObj && (
                      <div className="p-3 rounded-lg bg-white border border-[#E4E7EC] space-y-2 text-xs">
                        {isSyncingActive ? (
                          <div className="flex items-center gap-2 text-[#2554C7] py-2">
                            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                            <span>
                              正在联网检索「{activeTopicObj.name}」的基础玩法、真实设定与玩家/同好交流用词...
                            </span>
                          </div>
                        ) : activeEntry ? (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-[#111827]">
                                  {activeEntry.canonicalName}
                                </span>
                                <span className="px-1.5 py-0.5 text-[10px] rounded bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">
                                  {activeEntry.modeType}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 text-[10px] rounded font-medium ${
                                    activeEntry.source === 'web_synced'
                                      ? 'bg-[#EEF3FC] text-[#1D429E]'
                                      : 'bg-[#F0FDF4] text-[#15803D]'
                                  }`}
                                >
                                  {activeEntry.source === 'web_synced' ? '已联网核验入库' : '内置权威词条'}
                                </span>
                              </div>
                              {activeEntry.source === 'web_synced' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onSyncCustomHobbies([activeTopicObj], true)
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] text-[#2554C7] hover:text-[#1D429E] cursor-pointer"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  重新联网核验
                                </button>
                              )}
                            </div>

                            <p className="text-[#334155] leading-relaxed">
                              <span className="font-medium text-[#111827]">基础概念：</span>
                              {activeEntry.coreConcept}
                            </p>

                            {activeEntry.playerSlang.length > 0 && (
                              <div className="space-y-1">
                                <div className="text-[11px] font-medium text-[#111827]">
                                  玩家 / 同好常用交流用词：
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {activeEntry.playerSlang.map((term, idx) => (
                                    <span
                                      key={idx}
                                      className="px-2 py-0.5 text-[11px] rounded bg-[#F8FAFC] border border-[#E2E8F0] text-[#334155]"
                                    >
                                      {term}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            <p className="text-[11px] text-[#475569] leading-relaxed">
                              <span className="font-medium text-[#111827]">核心事实：</span>
                              {activeEntry.verifiedFacts}
                            </p>
                            <p className="text-[11px] text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-md px-2.5 py-1.5 leading-relaxed">
                              <span className="font-medium">防幻觉避坑：</span>
                              {activeEntry.avoidMistakes}
                            </p>

                            {activeEntry.sources && activeEntry.sources.length > 0 && (
                              <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#64748B]">
                                <span>联网参考：</span>
                                {activeEntry.sources.slice(0, 3).map((src, idx) => {
                                  const safeUri = sanitizeExternalHttpUrl(src.uri);
                                  if (!safeUri) {
                                    return (
                                      <span
                                        key={idx}
                                        className="inline-flex items-center gap-0.5 text-[#64748B] max-w-[180px] truncate"
                                      >
                                        <span className="truncate">{src.title}</span>
                                      </span>
                                    );
                                  }
                                  return (
                                    <a
                                      key={idx}
                                      href={safeUri}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 text-[#2554C7] hover:underline max-w-[180px] truncate"
                                    >
                                      <span className="truncate">{src.title}</span>
                                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                    </a>
                                  );
                                })}
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2 py-1">
                            <span className="text-[#92400E]">
                              「{activeTopicObj.name}」为新补充项，尚未联网入库。
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void onSyncCustomHobbies([activeTopicObj], false)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] rounded-md cursor-pointer"
                            >
                              <Globe className="w-3 h-3" />
                              立即联网核验
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Communication Pain Points */}
          <div className="pt-2 border-t border-[#F1F5F9]">
            <span className="block text-xs font-medium text-[#344054] mb-2.5">
              目前最想解决的沟通痛点
            </span>
            <div className="flex flex-wrap gap-2">
              {Array.from(new Set([...painPointChoices, ...draft.painPoints])).map((pain) => {
                const active = draft.painPoints.includes(pain);
                return (
                  <button
                    key={pain}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        painPoints: toggleItem(draft.painPoints, pain),
                      })
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FFF5F2] border-[#D95D39] text-[#B84321]'
                        : 'bg-white border-[#D0D5DD] text-[#344054] hover:border-[#94A3B8]'
                    }`}
                  >
                    {pain}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ideal Partner & Freeform Background */}
          <div className="space-y-4 pt-2 border-t border-[#F1F5F9]">
            <label className="block">
              <span className="text-xs font-medium text-[#344054]">
                {isFemaleUser ? '期待找到怎样的男性伴侣' : '期待找到怎样的女性伴侣'}
              </span>
              <textarea
                rows={2}
                value={draft.idealPartnerTraits}
                placeholder={
                  isFemaleUser
                    ? '例如：情绪稳定、尊重边界、有共同游戏或生活话题'
                    : '例如：真诚好沟通、能理解或一起分享游戏与生活节奏'
                }
                onChange={(e) => setDraft({ ...draft, idealPartnerTraits: e.target.value })}
                className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white resize-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#344054]">其他个人背景 / 近期经历补充</span>
              <textarea
                rows={2}
                value={draft.additionalBackground}
                placeholder="可填写近期遇到的聊天困惑、约会经历或想重点提升的场景"
                onChange={(e) => setDraft({ ...draft, additionalBackground: e.target.value })}
                className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white resize-none"
              />
            </label>
          </div>

          {diagnoseError && (
            <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-sm text-[#991B1B] flex flex-wrap items-center justify-between gap-3">
              <span>{diagnoseError}</span>
              <button
                type="button"
                onClick={onSwitchToFastEngine}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-[#FCA5A5] text-[#991B1B] hover:bg-[#FEE2E2] rounded-md whitespace-nowrap cursor-pointer"
              >
                一键切换可用备用通道
              </button>
            </div>
          )}

          {/* Actions */}
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 pt-2">
            <button
              type="button"
              onClick={handleSaveAndDiagnose}
              disabled={isDiagnosing}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 min-h-[46px] sm:min-h-0 text-sm font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] disabled:bg-[#94A3B8] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {isDiagnosing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  正在结合知识包诊断...
                </>
              ) : (
                '保存并生成军师专属诊断'
              )}
            </button>

            <button
              type="button"
              onClick={handleSaveOnly}
              className="px-4 py-3 sm:py-2.5 min-h-[44px] sm:min-h-0 text-sm font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              仅保存档案
            </button>
          </div>
        </section>

        {/* Right: Personalized Diagnosis Report & Training History */}
        <section
          className={`lg:col-span-6 space-y-4 sm:space-y-6 ${
            mobileTab === 'edit' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div
            className={`bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-7 ${
              mobileTab === 'diagnosis' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3.5 sm:pb-4">
              <h2 className="text-base sm:text-lg font-semibold text-[#111827]">
                02. 狗头军师专属诊断与成长路线
              </h2>
              {diagnosis && (
                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-[#64748B] font-mono-num">
                    {new Date(diagnosis.generatedAt).toLocaleDateString('zh-CN')}
                  </span>
                  <button
                    type="button"
                    onClick={onClearDiagnosis}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:py-1 text-xs sm:text-[11px] font-medium text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] border border-[#E4E7EC] hover:border-[#FECACA] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    title="清空这份 AI 诊断报告"
                  >
                    <Trash2 className="w-3 h-3" />
                    清空
                  </button>
                </div>
              )}
            </div>

            {!diagnosis ? (
              <div className="py-10 sm:py-12 text-center space-y-3">
                <Compass className="w-8 h-8 text-[#94A3B8] mx-auto" />
                <div>
                  <p className="text-sm font-medium text-[#111827]">尚未生成你的专属诊断报告</p>
                  <p className="mt-1.5 text-xs text-[#526071] max-w-sm mx-auto leading-relaxed">
                    完善个人背景后点击「保存并生成军师专属诊断」，系统将融合知识包与实时联网情报，为你拆解优势、盲区与同频结识渠道。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileTab('edit')}
                  className="lg:hidden inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-medium text-white bg-[#2554C7] active:bg-[#1E44A5] rounded-lg cursor-pointer"
                >
                  去完善档案并生成诊断
                </button>
              </div>
            ) : (
              <div className="mt-5 space-y-6">
                <p className="text-sm text-[#1F2937] leading-relaxed bg-[#F7F8FA] p-4 rounded-lg border border-[#E4E7EC]">
                  {diagnosis.empathyOpening}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-xs font-semibold text-[#15803D] flex items-center gap-1.5 mb-2.5">
                      <UserCheck className="w-3.5 h-3.5" />
                      你的核心婚恋优势
                    </h3>
                    <ul className="space-y-2 text-sm text-[#334155]">
                      {diagnosis.coreStrengths.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 leading-relaxed">
                          <span className="text-[#15803D]">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-[#D95D39] flex items-center gap-1.5 mb-2.5">
                      <Target className="w-3.5 h-3.5" />
                      优先修正的沟通盲区
                    </h3>
                    <ul className="space-y-2 text-sm text-[#334155]">
                      {diagnosis.keyBlindSpots.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 leading-relaxed">
                          <span className="text-[#D95D39]">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Matched Archetypes */}
                <div className="pt-5 border-t border-[#F1F5F9]">
                  <h3 className="text-sm font-semibold text-[#111827] mb-3">
                    高匹配度同好异性画像与结识场景
                  </h3>
                  <div className="divide-y divide-[#F1F5F9]">
                    {diagnosis.matchedArchetypes.map((arch, idx) => (
                      <div key={idx} className="py-3 first:pt-0 last:pb-0">
                        <div className="text-sm font-medium text-[#111827]">{arch.title}</div>
                        <p className="mt-1 text-xs text-[#475569] leading-relaxed">{arch.reason}</p>
                        <p className="mt-1 text-xs text-[#2554C7]">
                          推荐结识渠道：{arch.whereToMeet}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Training Roadmap */}
                <div className="pt-5 border-t border-[#F1F5F9]">
                  <h3 className="text-sm font-semibold text-[#111827] mb-3">
                    四阶段能力进阶路线
                  </h3>
                  <div className="space-y-3">
                    {diagnosis.trainingRoadmap.map((step, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E4E7EC]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-[#111827]">{step.phase}</span>
                          <span className="text-xs text-[#2554C7]">{step.focus}</span>
                        </div>
                        <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                          落地动作：{step.actionItem}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Goutoujunshi Iron Rules */}
                <div className="pt-5 border-t border-[#F1F5F9]">
                  <h3 className="text-xs font-semibold text-[#526071] mb-2">
                    goutoujunshi 军师定制铁律
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#334155]">
                    {diagnosis.goutoujunshiPrinciples.map((rule, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-relaxed">
                        <span className="font-mono-num text-[#2554C7]">0{idx + 1}.</span>
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          {/* History Tab Group on Mobile (Trend Chart + Debriefs + Privacy Center) */}
          <div
            className={`space-y-4 sm:space-y-6 ${
              mobileTab === 'history' ? 'block' : 'hidden lg:block'
            }`}
          >
          {/* Past 10 Sessions Core Dimension Trend Line Chart (Recharts) */}
          <DimensionTrendLineChart
            debriefs={debriefs}
            onGoToArena={onGoToArena}
          />

          {/* Stage Score Trend Visualization (Recharts) */}
          <DebriefTrendChart
            debriefs={debriefs}
            selfScoreBaseline={draft.selfScore}
            onGoToArena={onGoToArena}
          />

          {/* Past Session Debriefs & Offline Archive Export */}
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-7">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 sm:pb-4 border-b border-[#F1F5F9]">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-semibold text-[#111827]">
                  05. 历史演练复盘档案
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B] font-mono-num">
                  共 {debriefs.length} 条记录 · 支持导出 MD / PDF
                </p>
              </div>

              <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleExportMarkdown(debriefs)}
                  disabled={debriefs.length === 0}
                  className="inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#2554C7] hover:text-[#2554C7] disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title={
                    debriefs.length === 0
                      ? '完成至少 1 次演练复盘后即可导出'
                      : '将全部历史复盘导出为 Markdown 文件'
                  }
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">导 MD</span>
                  <span className="hidden sm:inline">导出 Markdown</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleExportPdf(debriefs)}
                  disabled={debriefs.length === 0 || isExportingPdf}
                  className="inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title={
                    debriefs.length === 0
                      ? '完成至少 1 次演练复盘后即可导出'
                      : '将全部历史复盘排版导出为 A4 PDF 文件'
                  }
                >
                  {isExportingPdf && !exportingItemId ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <FileDown className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="sm:hidden">导 PDF</span>
                  <span className="hidden sm:inline">导出 PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmClearDebriefsOpen((v) => !v)}
                  disabled={debriefs.length === 0}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium text-[#526071] bg-white border border-[#D0D5DD] hover:border-[#DC2626] hover:text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="一键清空所有历史演练复盘与关联演练笔记"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">清空</span>
                  <span className="hidden sm:inline">清空历史复盘</span>
                </button>
              </div>
            </div>

            {confirmClearDebriefsOpen && debriefs.length > 0 && (
              <div className="mt-3 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#991B1B] leading-relaxed">
                  确定一键清空全部 {debriefs.length} 条历史演练复盘档案（含关联演练笔记）？清空后可立即撤销或重新积累。
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmClearDebriefsOpen(false)}
                    className="px-2.5 py-1 text-xs font-medium text-[#475569] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-md cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setClearedDebriefsSnapshot([...debriefs]);
                      setConfirmClearDebriefsOpen(false);
                      onClearDebriefs();
                    }}
                    className="px-3 py-1 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-md cursor-pointer"
                  >
                    确认清空全部复盘
                  </button>
                </div>
              </div>
            )}

            {clearedDebriefsSnapshot && debriefs.length === 0 && (
              <div className="mt-3 p-3 rounded-lg bg-[#F8FAFC] border border-[#E4E7EC] flex flex-wrap items-center justify-between gap-3 text-xs text-[#475569]">
                <span>已清空 {clearedDebriefsSnapshot.length} 条历史演练复盘记录。</span>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreDebriefs(clearedDebriefsSnapshot);
                    setClearedDebriefsSnapshot(null);
                  }}
                  className="inline-flex items-center gap-1 font-medium text-[#2554C7] hover:text-[#1D429E] whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  撤销清空
                </button>
              </div>
            )}

            {exportFeedback && (
              <div
                className={`mt-3 px-3.5 py-2 rounded-lg text-xs border flex items-center gap-2 ${
                  exportFeedback.type === 'success'
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                {exportFeedback.type === 'success' && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{exportFeedback.message}</span>
              </div>
            )}

            {debriefs.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-medium text-[#111827]">暂无历史演练复盘记录</p>
                <p className="mt-1.5 text-xs text-[#526071] max-w-sm mx-auto leading-relaxed">
                  在模拟训练场完成对话并点击“结束并生成复盘”后，每次成长记录都会自动沉淀到这里，并支持一键导出为 Markdown 或 PDF 线下复盘。
                </p>
              </div>
            ) : (
              <>
                <div className="mt-4 divide-y divide-[#F1F5F9]">
                  {(showAllDebriefs ? debriefs : debriefs.slice(0, 5)).map((item) => {
                    const isItemPdfLoading = isExportingPdf && exportingItemId === item.id;
                    const singleScope = `${item.personaName}-${item.stageName}`;
                    return (
                      <div key={item.id} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#111827]">
                            与 {item.personaName} · {item.stageName}
                          </span>
                          <span className="text-xs text-[#526071] font-mono-num">
                            好感度 {item.finalAffinity}/100 · {item.turnsCount} 轮对话 ·{' '}
                            {new Date(item.createdAt).toLocaleDateString('zh-CN')}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                          {item.overallVerdict}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs text-[#15803D] min-w-0 flex-1">
                            现实作业：{item.realLifeHomework}
                          </p>
                          <div className="flex items-center gap-3 shrink-0 text-xs">
                            {item.notes && item.notes.length > 0 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedNoteIds((prev) => ({
                                      ...prev,
                                      [item.id]: !prev[item.id],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1 text-[#2554C7] hover:text-[#1D429E] font-medium transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  <NotebookPen className="w-3.5 h-3.5" />
                                  {expandedNoteIds[item.id]
                                    ? `收起笔记 (${item.notes.length})`
                                    : `演练笔记 (${item.notes.length})`}
                                </button>
                                <span aria-hidden="true" className="text-[#CBD5E1]">
                                  ·
                                </span>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => handleExportMarkdown([item], singleScope)}
                              className="text-[#526071] hover:text-[#2554C7] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              单条 MD
                            </button>
                            <span aria-hidden="true" className="text-[#CBD5E1]">
                              ·
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleExportPdf([item], singleScope, item.id)}
                              disabled={isExportingPdf}
                              className="inline-flex items-center gap-1 text-[#526071] hover:text-[#2554C7] disabled:opacity-45 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              {isItemPdfLoading && <Loader2 className="w-3 h-3 animate-spin" />}
                              单条 PDF
                            </button>
                            <span aria-hidden="true" className="text-[#CBD5E1]">
                              ·
                            </span>
                            <button
                              type="button"
                              onClick={() => onDeleteDebrief(item.id)}
                              className="text-[#94A3B8] hover:text-[#DC2626] transition-colors whitespace-nowrap cursor-pointer"
                              title="删除此条复盘记录"
                            >
                              删除
                            </button>
                          </div>
                        </div>

                        {item.notes && item.notes.length > 0 && expandedNoteIds[item.id] && (
                          <div className="mt-3 p-3 rounded-lg bg-[#FAFBFD] border border-[#E4E7EC] space-y-2">
                            <div className="text-[11px] font-semibold text-[#344054]">
                              关联演练笔记（{item.notes.length} 条）
                            </div>
                            <div className="space-y-2">
                              {item.notes.map((note) => {
                                const catStyle = getCategoryStyle(note.category);
                                return (
                                  <div
                                    key={note.id}
                                    className="p-2.5 rounded-md bg-white border border-[#E4E7EC] space-y-1 text-xs"
                                  >
                                    <div className="flex items-center gap-2 text-[11px]">
                                      <span
                                        className={`px-1.5 py-0.5 rounded font-medium border ${catStyle.bg} ${catStyle.border} ${catStyle.text}`}
                                      >
                                        {note.category}
                                      </span>
                                      <span className="text-[#64748B] font-mono-num">
                                        {note.turnIndex > 0 ? `第 ${note.turnIndex} 轮` : '开场阶段'}
                                      </span>
                                    </div>
                                    {note.linkedMessageText && (
                                      <p className="text-[11px] text-[#64748B] leading-relaxed">
                                        引用 {note.linkedMessageSpeaker || '对话'}：“
                                        {note.linkedMessageText}”
                                      </p>
                                    )}
                                    <p className="text-[#1F2937] leading-relaxed whitespace-pre-wrap">
                                      {note.content}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {debriefs.length > 5 && (
                  <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex justify-center">
                    <button
                      type="button"
                      onClick={() => setShowAllDebriefs((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#2554C7] hover:text-[#1D429E] whitespace-nowrap cursor-pointer"
                    >
                      {showAllDebriefs ? (
                        <>
                          收起部分记录
                          <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          展开全部历史记录（共 {debriefs.length} 条）
                          <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
          {/* 05. Local Privacy Data Control Center */}
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-7 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 sm:pb-4 border-b border-[#F1F5F9]">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-[#111827] flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#DC2626] shrink-0" />
                  05. 本地隐私防护与彻底清理中心
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  所有个人档案、对话复盘、演练笔记与统计数据均仅存储在你的浏览器本地，服务端不保存个人数据。
                </p>
              </div>

              <button
                type="button"
                onClick={() => setConfirmClearAllPrivacyOpen((v) => !v)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-1.5 min-h-[42px] sm:min-h-0 text-xs font-medium text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                一键彻底清空全部隐私数据
              </button>
            </div>

            {/* Privacy Mask Switch for AI Requests & Exported Files */}
            <button
              type="button"
              role="switch"
              aria-checked={privacyMaskEnabled}
              onClick={onTogglePrivacyMask}
              className={`w-full px-3.5 py-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                privacyMaskEnabled
                  ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]'
                  : 'bg-[#FAFBFD] border-[#E4E7EC] text-[#344054] hover:border-[#CBD5E1]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>AI 请求与导出文件匿名脱敏</span>
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed opacity-90">
                  {privacyMaskEnabled
                    ? '已开启：发送至外部大模型及导出 Markdown/PDF 时自动隐藏真实昵称、城市、职业和精确年龄（手机号/邮箱/证件号/微信号始终自动屏蔽）。'
                    : '未开启：仅自动屏蔽手机号、邮箱、证件号与微信号；开启后将一并隐藏真实昵称、城市与职业。'}
                </p>
              </div>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  privacyMaskEnabled ? 'bg-[#16A34A]' : 'bg-[#CBD5E1]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                    privacyMaskEnabled ? 'translate-x-4.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>

            {confirmClearAllPrivacyOpen && (
              <div className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#991B1B] leading-relaxed">
                  确定彻底清空全部隐私数据？将一并清除个人档案、AI 诊断、全部历史复盘与笔记、当前演练对话、自定义对象、成就统计、联网情报、置顶文档、浏览器本地/会话缓存及服务端临时缓存（清空后不可恢复）。
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmClearAllPrivacyOpen(false)}
                    className="px-2.5 py-1 text-xs font-medium text-[#475569] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-md cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onClearAllPrivacyData();
                      setClearedSnapshot(null);
                      setClearedDebriefsSnapshot(null);
                      setCustomGame('');
                      setCustomHobby('');
                      setConfirmClearAllPrivacyOpen(false);
                      setPrivacyClearedFeedback(
                        '已彻底清空全部个人档案、复盘记录、浏览器本地/会话存储及服务端临时缓存。'
                      );
                      window.setTimeout(() => setPrivacyClearedFeedback(null), 4000);
                    }}
                    className="px-3 py-1 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-md cursor-pointer"
                  >
                    确认彻底清空
                  </button>
                </div>
              </div>
            )}

            {privacyClearedFeedback && (
              <div className="px-3.5 py-2 rounded-lg text-xs bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] flex items-center gap-2">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{privacyClearedFeedback}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                {
                  label: '个人档案与 AI 诊断报告',
                  countText: `${isUserProfileNonEmpty(profile) ? '已填写档案' : '档案已清空'} · ${
                    diagnosis ? '含诊断报告' : '无报告'
                  }`,
                  disabled: !isUserProfileNonEmpty(profile) && !diagnosis,
                  onClear: () => {
                    const blank = createBlankUserProfile(draft.gender);
                    setDraft(blank);
                    setClearedSnapshot(null);
                    setCustomGame('');
                    setCustomHobby('');
                    onClearProfile(blank);
                    setPrivacyClearedFeedback('已彻底清空个人档案与 AI 诊断报告。');
                    window.setTimeout(() => setPrivacyClearedFeedback(null), 2600);
                  },
                },
                {
                  label: '历史演练复盘与笔记',
                  countText: `${debriefs.length} 条记录`,
                  disabled: debriefs.length === 0,
                  onClear: () => {
                    setClearedDebriefsSnapshot(null);
                    onClearDebriefs();
                    setPrivacyClearedFeedback('已清空历史演练复盘档案。');
                    window.setTimeout(() => setPrivacyClearedFeedback(null), 2600);
                  },
                },
                {
                  label: '自定义 / 盲盒模拟对象',
                  countText: `${customPersonasCount} 位对象`,
                  disabled: customPersonasCount === 0,
                  onClear: () => {
                    onClearCustomPersonas();
                    setPrivacyClearedFeedback('已清空全部自定义与盲盒模拟对象。');
                    window.setTimeout(() => setPrivacyClearedFeedback(null), 2600);
                  },
                },
                {
                  label: '成就进度与对话行为统计',
                  countText: `累计 ${totalMetricsTurns} 轮`,
                  disabled: totalMetricsTurns === 0,
                  onClear: () => {
                    onClearMetrics();
                    setPrivacyClearedFeedback('已重置成就进度与行为统计。');
                    window.setTimeout(() => setPrivacyClearedFeedback(null), 2600);
                  },
                },
                {
                  label: '实时联网学习情报记录',
                  countText: `${intelItemsCount} 条记录`,
                  disabled: intelItemsCount === 0,
                  onClear: () => {
                    onClearIntel();
                    setPrivacyClearedFeedback('已清空全部联网学习记录。');
                    window.setTimeout(() => setPrivacyClearedFeedback(null), 2600);
                  },
                },
                {
                  label: '已置顶军师知识包文档',
                  countText: `${pinnedSkillsCount} 篇置顶`,
                  disabled: pinnedSkillsCount === 0,
                  onClear: () => {
                    onClearPinnedSkills();
                    setPrivacyClearedFeedback('已清空所有已置顶知识包文档。');
                    window.setTimeout(() => setPrivacyClearedFeedback(null), 2600);
                  },
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="px-3.5 py-2.5 rounded-lg bg-[#FAFBFD] border border-[#E4E7EC] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[#111827] truncate">{row.label}</div>
                    <div className="text-[11px] font-mono-num text-[#64748B]">{row.countText}</div>
                  </div>
                  <button
                    type="button"
                    disabled={row.disabled}
                    onClick={row.onClear}
                    className="px-3 py-2 sm:px-2.5 sm:py-1 min-h-[38px] sm:min-h-0 text-xs sm:text-[11px] font-medium text-[#526071] bg-white border border-[#D0D5DD] hover:border-[#DC2626] hover:text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-40 disabled:cursor-not-allowed rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    清空
                  </button>
                </div>
              ))}
            </div>
          </div>
          </div>
        </section>
      </div>
    </div>
  );
}
