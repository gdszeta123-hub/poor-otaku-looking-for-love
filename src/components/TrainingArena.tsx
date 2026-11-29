import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clapperboard,
  Clock,
  CornerUpLeft,
  Dices,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileCode2,
  FileText,
  Flame,
  Gamepad2,
  Globe,
  Heart,
  HelpCircle,
  LifeBuoy,
  Lightbulb,
  Loader2,
  MapPin,
  Maximize2,
  Mic,
  Minimize2,
  NotebookPen,
  Plus,
  RotateCcw,
  Send,
  Shuffle,
  SlidersHorizontal,
  Smile,
  TrendingDown,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import {
  TONE_STYLE_OPTIONS,
  TRAINING_STAGES,
  getScenarioScriptsForGender,
  getScenarioScriptsForStage,
  getTargetGender,
  getToneStyleOption,
  resolveScriptOpening,
} from '../data/presets';
import { extractSessionDynamicStats } from '../data/dynamicBadges';
import {
  buildVoiceWaveform,
  estimateVoiceDurationSec,
  findChatStickerById,
  splitReplyIntoNaturalBubbles,
  type ChatStickerItem,
} from '../data/chatStickers';
import {
  PERSONALITY_TRAITS,
  resolvePersonaTraits,
} from '../data/personalityTraits';
import type {
  ApiEngineId,
  ChatMessage,
  ChatReplyReference,
  CoachAnalysis,
  CoachDimensionScores,
  DebriefTriggerReason,
  DynamicBadgeSessionSnapshot,
  HobbyKnowledgeEntry,
  OfflineApproachPhaseId,
  OfflineBodyLanguageFeedback,
  Persona,
  PersonaReplyDelayStyle,
  PersonalityTraitId,
  PracticeNote,
  PracticeNoteCategory,
  RandomEventTwist,
  ReplyOption,
  ScenarioScript,
  SessionAwardedDynamicBadge,
  SessionDebrief,
  SmartIcebreakerResult,
  SmartIcebreakerSuggestion,
  ToneStyleId,
  TrainingStageId,
  TraitTriggerFeedback,
  UserGender,
  UserProfile,
  WebIntelItem,
} from '../types/training';
import { AvatarImage } from './AvatarImage';
import {
  StickerBubble,
  StickerPickerPopover,
  VoiceMessageBubble,
} from './ChatRealismWidgets';
import {
  AwkwardRescueDrawer,
  OfflineApproachFlowBar,
  OfflineBodyLanguageCard,
  OfflineSceneObservationCard,
} from './OfflineApproachWidgets';
import {
  PersonalityTraitIconStrip,
  TraitFeedbackBanner,
  TraitInspectorPanel,
  TraitVisualIcon,
} from './PersonalityTraitWidgets';
import { PerformanceRadarChart } from './PerformanceRadarChart';
import { ConversationRhythmPanel } from './ConversationRhythmPanel';
import { DeepDebriefModal } from './DeepDebriefModal';
import { GuidedInitPanel } from './GuidedInitPanel';
import { SmartIcebreakerPanel } from './SmartIcebreakerPanel';
import { StageAdvancementGuide } from './StageAdvancementGuide';
import {
  PracticeNotesPanel,
  type QuotedMessageDraft,
} from './PracticeNotesPanel';
import {
  exportConversationAsMarkdown,
  exportConversationAsText,
} from '../utils/exportConversation';
import {
  DIFFICULTY_BOOST_STORAGE_KEY,
  SHOW_CHAT_AFFINITY_STORAGE_KEY,
  buildPrivacySafeProfile,
} from '../utils/privacyGuard';
import { useViewportLayout, type ViewportMode } from '../hooks/useViewportLayout';

const ROUND_TARGET_TURNS = 5;
const REALISTIC_PACING_STORAGE_KEY = 'tongpin_realistic_pacing_v1';

async function parseApiJson<T>(res: Response, fallbackError: string): Promise<T & { error?: string }> {
  const rawText = await res.text();
  if (!rawText || !rawText.trim()) {
    throw new Error(fallbackError);
  }
  const trimmed = rawText.trim();
  if (trimmed.startsWith('<')) {
    throw new Error('后端接口暂时返回了非 JSON 页面（服务可能正在更新），请稍候 1 秒后重试。');
  }
  try {
    return JSON.parse(trimmed) as T & { error?: string };
  } catch {
    throw new Error(fallbackError);
  }
}

function computeAverageDimensions(
  historyMessages: ChatMessage[]
): CoachDimensionScores | undefined {
  const scores = historyMessages
    .map((m) => m.coachAnalysis?.dimensionScores)
    .filter((d): d is CoachDimensionScores => Boolean(d));
  if (scores.length === 0) return undefined;
  const avg = (key: keyof CoachDimensionScores) =>
    Math.round(scores.reduce((sum, s) => sum + s[key], 0) / scores.length);
  return {
    humor: avg('humor'),
    empathy: avg('empathy'),
    topicContinuity: avg('topicContinuity'),
    attraction: avg('attraction'),
    sincerity: avg('sincerity'),
  };
}

interface TrainingArenaProps {
  userProfile: UserProfile;
  personas: Persona[];
  selectedPersonaId: string;
  selectedStageId: TrainingStageId;
  intelItems: WebIntelItem[];
  pinnedSkillPaths: string[];
  customHobbyKnowledge?: HobbyKnowledgeEntry[];
  apiEngine: ApiEngineId;
  viewportMode?: ViewportMode;
  hiddenPresetCount: number;
  privacyMaskEnabled?: boolean;
  onSyncCustomHobbies?: (
    topics: Array<{ name: string; category: 'game' | 'hobby' }>,
    forceRefresh?: boolean
  ) => Promise<void> | void;
  onSwitchGender: (gender: UserGender) => void;
  onSwitchToFastEngine: () => void;
  onEngineResponse: (usedModel?: string, fallbackTriggered?: boolean) => void;
  onSelectPersona: (personaId: string) => void;
  onSelectStage: (stageId: TrainingStageId) => void;
  onAddCustomPersona: (persona: Persona) => void;
  onDeletePersona: (personaId: string) => void;
  onRestorePersona: (persona: Persona) => void;
  onRestoreAllPresets: () => void;
  personaTraitOverrides?: Record<string, PersonalityTraitId[]>;
  onUpdatePersonaTraits?: (personaId: string, traits: PersonalityTraitId[] | null) => void;
  onSaveDebrief: (debrief: SessionDebrief) => void;
  onRecordTurnPerformance: (payload: {
    stageId: TrainingStageId;
    personaId: string;
    personaDifficulty: Persona['difficulty'];
    userGender: UserProfile['gender'];
    newAffinity: number;
    affinityDelta: number;
    dimensionScores: CoachDimensionScores;
    reciprocitySignal: CoachAnalysis['reciprocitySignal'];
    handledTwist: boolean;
    scriptId: string | null;
    isBlindboxPersona: boolean;
    difficultyBoost?: boolean;
  }) => void;
  onEvaluateSessionDynamicBadges: (
    snapshot: DynamicBadgeSessionSnapshot
  ) => SessionAwardedDynamicBadge[];
  onOpenDynamicBadges: () => void;
  onOpenIntelView: () => void;
  resetSignal: number;
}

function getInitialAffinity(stageId: TrainingStageId): number {
  switch (stageId) {
    case 'stranger_approach':
      return 26;
    case 'icebreaker':
      return 38;
    case 'shared_interest':
      return 50;
    case 'playful_spark':
      return 62;
    case 'offline_date':
      return 70;
    case 'long_term_commitment':
      return 78;
    default:
      return 45;
  }
}

function getEffectiveInitialAffinity(stageId: TrainingStageId, difficultyBoost: boolean): number {
  const base = getInitialAffinity(stageId);
  const floor = stageId === 'stranger_approach' ? 18 : 25;
  return difficultyBoost ? Math.max(floor, base - 6) : base;
}

export function TrainingArena({
  userProfile,
  personas,
  selectedPersonaId,
  selectedStageId,
  intelItems,
  pinnedSkillPaths,
  customHobbyKnowledge = [],
  apiEngine,
  viewportMode: viewportModeProp,
  hiddenPresetCount,
  privacyMaskEnabled = false,
  onSyncCustomHobbies,
  onSwitchGender,
  onSwitchToFastEngine,
  onEngineResponse,
  onSelectPersona,
  onSelectStage,
  onAddCustomPersona,
  onDeletePersona,
  onRestorePersona,
  onRestoreAllPresets,
  personaTraitOverrides,
  onUpdatePersonaTraits,
  onSaveDebrief,
  onRecordTurnPerformance,
  onEvaluateSessionDynamicBadges,
  onOpenDynamicBadges,
  onOpenIntelView,
  resetSignal,
}: TrainingArenaProps) {
  const detectedViewport = useViewportLayout();
  const viewportMode = viewportModeProp ?? detectedViewport.viewportMode;
  const isMobileViewport = viewportMode === 'mobile';
  const persona = personas.find((p) => p.id === selectedPersonaId) ?? personas[0];
  const stage = TRAINING_STAGES.find((s) => s.id === selectedStageId) ?? TRAINING_STAGES[0];
  const isOfflineApproachStage = stage.id === 'stranger_approach';
  const activePersonaTraits = resolvePersonaTraits(persona);
  const hasPersonaTraitOverride = Boolean(personaTraitOverrides?.[persona.id]?.length);
  const activeIntelCount = intelItems.filter((i) => i.enabledInTraining).length;
  const isFemaleUser = userProfile.gender === 'female';
  const targetRoleLabel = isFemaleUser ? '男性' : '女性';
  const targetPronoun = isFemaleUser ? '他' : '她';
  const scenarioScripts = getScenarioScriptsForGender(userProfile.gender);
  const stageScenarioScripts = getScenarioScriptsForStage(userProfile.gender, stage.id);
  const outboundProfile = buildPrivacySafeProfile(userProfile, privacyMaskEnabled);

  const buildInitialMessages = (targetPersona: Persona, targetStageId: TrainingStageId): ChatMessage[] => {
    const opening = targetPersona.defaultOpenings[targetStageId] ?? targetPersona.defaultOpenings.icebreaker;
    const isMaleOfflineOpening = targetStageId === 'stranger_approach' && !isFemaleUser;
    return [
      {
        id: `sys-${Date.now()}`,
        role: 'system',
        text: opening.context,
        timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      },
      {
        id: `open-${Date.now() + 1}`,
        role: 'persona',
        text: opening.firstMessage,
        isSceneObservation: isMaleOfflineOpening,
        moodLabel:
          targetStageId === 'stranger_approach'
            ? isFemaleUser
              ? '礼貌搭话'
              : '未主动搭话'
            : '自然开启对话',
        timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        sentAtMs: Date.now(),
      },
    ];
  };

  const [difficultyBoostMap, setDifficultyBoostMap] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(DIFFICULTY_BOOST_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });
  const isDifficultyBoosted = Boolean(difficultyBoostMap[persona.id]);
  const boostRewardPoints = persona.difficulty === '高门槛慢热' ? 75 : 50;
  const difficultyBoostMapRef = useRef<Record<string, boolean>>(difficultyBoostMap);
  difficultyBoostMapRef.current = difficultyBoostMap;

  useEffect(() => {
    try {
      const hasAnyBoost = Object.values(difficultyBoostMap).some(Boolean);
      if (!hasAnyBoost) {
        localStorage.removeItem(DIFFICULTY_BOOST_STORAGE_KEY);
      } else {
        localStorage.setItem(DIFFICULTY_BOOST_STORAGE_KEY, JSON.stringify(difficultyBoostMap));
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [difficultyBoostMap]);

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    buildInitialMessages(persona, stage.id)
  );
  const [affinity, setAffinity] = useState<number>(() =>
    getEffectiveInitialAffinity(stage.id, Boolean(difficultyBoostMap[persona.id]))
  );
  const [lastDelta, setLastDelta] = useState<number | null>(null);
  const [currentMood, setCurrentMood] = useState<string>('自然开启对话');
  const [latestCoach, setLatestCoach] = useState<CoachAnalysis | null>(null);
  const [showInnerThought, setShowInnerThought] = useState<boolean>(true);
  const [showAffinity, setShowAffinity] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SHOW_CHAT_AFFINITY_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      if (!showAffinity) {
        localStorage.removeItem(SHOW_CHAT_AFFINITY_STORAGE_KEY);
      } else {
        localStorage.setItem(SHOW_CHAT_AFFINITY_STORAGE_KEY, 'true');
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [showAffinity]);

  const [isFocusMode, setIsFocusMode] = useState<boolean>(false);

  useEffect(() => {
    const root = document.documentElement;
    if (isFocusMode) {
      root.classList.add('arena-focus-mode');
    } else {
      root.classList.remove('arena-focus-mode');
    }
    return () => {
      root.classList.remove('arena-focus-mode');
    };
  }, [isFocusMode]);

  useEffect(() => {
    if (!isFocusMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFocusMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFocusMode]);

  const handleToggleFocusMode = () => {
    setIsFocusMode((prev) => {
      const next = !prev;
      if (next) {
        setDrillStarted(true);
        setMobileTab('chat');
        setShowExportMenu(false);
        setShowMobileSetupSheet(false);
        setShowMobileToolsSheet(false);
        setIsIcebreakerOpen(false);
        setIsStickerPickerOpen(false);
        window.requestAnimationFrame(() => {
          composerInputRef.current?.focus();
        });
      }
      return next;
    });
  };

  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Realistic two-person chat states: multi-bubble burst, quote-reply, stickers/voice, busy-pause pacing
  const [realisticPacingEnabled, setRealisticPacingEnabled] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(REALISTIC_PACING_STORAGE_KEY);
      return stored === null ? true : stored === 'true';
    } catch {
      return true;
    }
  });
  const [isBurstTyping, setIsBurstTyping] = useState(false);
  const [typingHintText, setTypingHintText] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<ChatReplyReference | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [isStickerPickerOpen, setIsStickerPickerOpen] = useState(false);
  const [isVoiceComposerMode, setIsVoiceComposerMode] = useState(false);
  const [busyPauseState, setBusyPauseState] = useState<{
    reason: string;
    remainingSec: number;
    pendingUserMsgId: string;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(REALISTIC_PACING_STORAGE_KEY, String(realisticPacingEnabled));
    } catch {
      // Ignore storage quota errors
    }
  }, [realisticPacingEnabled]);

  // Scenario script, tone style & random generation elements state
  const [toneStyle, setToneStyle] = useState<ToneStyleId>('default');
  const [activeScriptId, setActiveScriptId] = useState<string | null>(null);
  const [scenarioTag, setScenarioTag] = useState<string | null>(null);
  const [activeTwist, setActiveTwist] = useState<RandomEventTwist | null>(null);
  const [usedTwistTitles, setUsedTwistTitles] = useState<string[]>([]);
  const [autoTwistEnabled, setAutoTwistEnabled] = useState<boolean>(true);
  const [isGeneratingScenario, setIsGeneratingScenario] = useState<boolean>(false);
  const [scenarioLoadingMode, setScenarioLoadingMode] = useState<'blindbox' | 'opening' | null>(
    null
  );
  const [isTriggeringTwist, setIsTriggeringTwist] = useState<boolean>(false);
  const openingAbortRef = useRef<AbortController | null>(null);
  const openingRequestSeqRef = useRef<number>(0);
  const recentScriptOpeningsRef = useRef<Record<string, string[]>>({});

  const activeScript: ScenarioScript | null =
    stageScenarioScripts.find((s) => s.id === activeScriptId) ?? null;
  const activeToneOption = getToneStyleOption(toneStyle);

  // Keep activeScriptId consistent when stage or user gender changes externally
  useEffect(() => {
    if (!activeScriptId) return;
    const belongsToStage = stageScenarioScripts.some((s) => s.id === activeScriptId);
    if (!belongsToStage) {
      setActiveScriptId(stageScenarioScripts[0]?.id ?? null);
    }
  }, [stage.id, userProfile.gender, activeScriptId, stageScenarioScripts]);

  // Coach Reply Assist Drawer
  const [isAssisting, setIsAssisting] = useState(false);
  const [assistResult, setAssistResult] = useState<{
    primaryStrategy: string;
    options: ReplyOption[];
  } | null>(null);

  // Coach Panel active tab for better reply styles & fact breakdown
  const [activeRightTab, setActiveRightTab] = useState<'coach' | 'notes'>('coach');
  const [mobileTab, setMobileTab] = useState<'chat' | 'coach' | 'notes'>('chat');
  const [hasUnreadCoach, setHasUnreadCoach] = useState(false);
  const [showMobileSetupSheet, setShowMobileSetupSheet] = useState(false);
  const [showMobileToolsSheet, setShowMobileToolsSheet] = useState(false);
  const [sessionNotes, setSessionNotes] = useState<PracticeNote[]>([]);
  const [quotedNoteDraft, setQuotedNoteDraft] = useState<QuotedMessageDraft | null>(null);
  const [activeOptionStyle, setActiveOptionStyle] = useState<'稳健' | '会撩' | '推进'>('稳健');
  const [activeFactTab, setActiveFactTab] = useState<'facts' | 'inference' | 'unknowns'>('facts');

  // Modals (Custom persona & Deep Debrief summary)
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [showDebriefModal, setShowDebriefModal] = useState(false);
  const [debriefModal, setDebriefModal] = useState<SessionDebrief | null>(null);
  const [debriefMessages, setDebriefMessages] = useState<ChatMessage[]>([]);
  const [debriefError, setDebriefError] = useState<string | null>(null);
  const [debriefTriggerReason, setDebriefTriggerReason] =
    useState<DebriefTriggerReason>('manual');
  const [isDebriefing, setIsDebriefing] = useState(false);
  const [sessionAwardedDynamicBadges, setSessionAwardedDynamicBadges] = useState<
    SessionAwardedDynamicBadge[]
  >([]);
  const [sessionDynamicSnapshot, setSessionDynamicSnapshot] =
    useState<DynamicBadgeSessionSnapshot | null>(null);

  // Custom persona form state
  const [customName, setCustomName] = useState('');
  const [customAge, setCustomAge] = useState(25);
  const [customOccupation, setCustomOccupation] = useState('');
  const [customMbti, setCustomMbti] = useState('INFP');
  const [customGames, setCustomGames] = useState('');
  const [customStyle, setCustomStyle] = useState('');
  const [customTraits, setCustomTraits] = useState<PersonalityTraitId[]>([
    'tsundere',
    'warm_healer',
  ]);
  const [lastDeletedPersona, setLastDeletedPersona] = useState<Persona | null>(null);

  // Personality Trait Tag Inspector & Dynamic Trigger State
  const [isTraitInspectorOpen, setIsTraitInspectorOpen] = useState(false);
  const [focusedTraitId, setFocusedTraitId] = useState<PersonalityTraitId | null>(null);
  const [lastTraitFeedback, setLastTraitFeedback] = useState<TraitTriggerFeedback | null>(null);

  // Stage 00 Offline Approach: Three-phase flow (环境观察 / 话题启动 / 礼貌撤离), body-language feedback & awkwardness rescue drawer state
  const [offlineApproachPhase, setOfflineApproachPhase] =
    useState<OfflineApproachPhaseId>('observe');
  const [isAwkwardRescueOpen, setIsAwkwardRescueOpen] = useState(false);
  const [latestOfflineBodyLanguage, setLatestOfflineBodyLanguage] =
    useState<OfflineBodyLanguageFeedback | null>(null);

  useEffect(() => {
    if (isOfflineApproachStage) {
      setIsStickerPickerOpen(false);
      setIsVoiceComposerMode(false);
      setOfflineApproachPhase('observe');
    } else {
      setIsAwkwardRescueOpen(false);
      setLatestOfflineBodyLanguage(null);
      setOfflineApproachPhase('observe');
    }
  }, [isOfflineApproachStage]);

  const handleOpenTraitInspector = (traitId: PersonalityTraitId) => {
    setFocusedTraitId(traitId);
    setIsTraitInspectorOpen((prev) => (prev && focusedTraitId === traitId ? false : true));
  };

  const handleTogglePersonaTrait = (traitId: PersonalityTraitId) => {
    if (!onUpdatePersonaTraits) return;
    const currentIds = activePersonaTraits.map((t) => t.id);
    let nextIds: PersonalityTraitId[];
    if (currentIds.includes(traitId)) {
      if (currentIds.length <= 1) return;
      nextIds = currentIds.filter((id) => id !== traitId);
    } else {
      if (currentIds.length >= 3) return;
      nextIds = [...currentIds, traitId];
    }
    onUpdatePersonaTraits(persona.id, nextIds);
  };

  const handleResetPersonaTraits = () => {
    onUpdatePersonaTraits?.(persona.id, null);
  };

  // Export transcript dropdown state
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [includeCoachNotes, setIncludeCoachNotes] = useState(true);
  const [anonymizeExport, setAnonymizeExport] = useState<boolean>(privacyMaskEnabled);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  useEffect(() => {
    setAnonymizeExport(privacyMaskEnabled);
  }, [privacyMaskEnabled]);

  // Cold-start Smart Icebreaker Recommendations & Guided Initialization state
  const [drillStarted, setDrillStarted] = useState(false);
  const [highlightedStep, setHighlightedStep] = useState<'persona' | 'stage' | null>(null);
  const [icebreakerSuggestions, setIcebreakerSuggestions] = useState<SmartIcebreakerSuggestion[]>(
    []
  );
  const [icebreakerIntelTopics, setIcebreakerIntelTopics] = useState<string[]>([]);
  const [isLoadingIcebreakers, setIsLoadingIcebreakers] = useState(false);
  const [icebreakerError, setIcebreakerError] = useState<string | null>(null);
  const [isIcebreakerOpen, setIsIcebreakerOpen] = useState(false);

  const chatStreamRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);
  messagesRef.current = messages;
  const deliverySessionRef = useRef<number>(0);
  const deliveryTimersRef = useRef<number[]>([]);
  const skipBusyPauseRef = useRef<(() => void) | null>(null);
  const highlightMsgTimerRef = useRef<number | null>(null);
  const prevMessageCountRef = useRef<number>(messages.length);
  const prevLastMessageIdRef = useRef<string | null>(messages[messages.length - 1]?.id ?? null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const personaRowRef = useRef<HTMLDivElement | null>(null);
  const stageRowRef = useRef<HTMLDivElement | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const prevResetSignalRef = useRef<number>(resetSignal);
  const icebreakerAbortRef = useRef<AbortController | null>(null);
  const icebreakerCacheRef = useRef<Map<string, SmartIcebreakerResult>>(new Map());
  const undoTimerRef = useRef<number | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const exportFeedbackTimerRef = useRef<number | null>(null);
  const hasAutoDebriefedRef = useRef<boolean>(false);
  const hasAwardedBoostBonusRef = useRef<boolean>(false);
  const sessionInitialAffinityRef = useRef<number>(
    getEffectiveInitialAffinity(stage.id, Boolean(difficultyBoostMap[persona.id]))
  );
  const lastEvaluatedBadgeKeyRef = useRef<string | null>(null);
  const pendingBlindboxMetaRef = useRef<{
    personaId: string;
    moodLabel: string;
    scenarioTag: string;
  } | null>(null);

  const scheduleDeliveryTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      deliveryTimersRef.current = deliveryTimersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    deliveryTimersRef.current.push(id);
    return id;
  }, []);

  const cancelPendingDelivery = useCallback(() => {
    deliverySessionRef.current += 1;
    for (const id of deliveryTimersRef.current) {
      window.clearTimeout(id);
    }
    deliveryTimersRef.current = [];
    if (skipBusyPauseRef.current) {
      const resolver = skipBusyPauseRef.current;
      skipBusyPauseRef.current = null;
      resolver();
    }
    setIsBurstTyping(false);
    setTypingHintText(null);
    setBusyPauseState(null);
  }, []);

  const handleQuoteReplyMessage = (msg: ChatMessage) => {
    let rawSnippet = msg.text;
    if (msg.messageType === 'sticker' && msg.sticker) {
      rawSnippet = `[表情包：${msg.sticker.emoji} ${msg.sticker.label}]`;
    } else if (msg.messageType === 'voice' && msg.voiceNote) {
      rawSnippet = `[语音 ${msg.voiceNote.durationSec}"] ${msg.voiceNote.transcript}`;
    }
    const clean = rawSnippet.replace(/\s+/g, ' ').trim();
    const textPreview = clean.length > 44 ? `${clean.slice(0, 44)}...` : clean;
    setReplyTarget({
      messageId: msg.id,
      senderName: msg.role === 'user' ? userProfile.nickname || '我' : persona.name,
      textPreview,
    });
    window.requestAnimationFrame(() => {
      composerInputRef.current?.focus();
    });
  };

  const handleJumpToMessage = (messageId: string) => {
    const container = chatStreamRef.current;
    if (!container) return;
    const nodes = container.querySelectorAll<HTMLElement>('[data-chat-msg-id]');
    let targetEl: HTMLElement | null = null;
    for (let i = 0; i < nodes.length; i += 1) {
      if (nodes[i].dataset.chatMsgId === messageId) {
        targetEl = nodes[i];
        break;
      }
    }
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMessageId(messageId);
      if (highlightMsgTimerRef.current !== null) {
        window.clearTimeout(highlightMsgTimerRef.current);
      }
      highlightMsgTimerRef.current = window.setTimeout(() => {
        setHighlightedMessageId(null);
        highlightMsgTimerRef.current = null;
      }, 1700);
    }
  };

  const handleMarkVoicePlayed = (messageId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.voiceNote && !m.voiceNote.played
          ? { ...m, voiceNote: { ...m.voiceNote, played: true } }
          : m
      )
    );
  };

  useEffect(() => {
    return () => {
      cancelPendingDelivery();
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      if (exportFeedbackTimerRef.current !== null) {
        window.clearTimeout(exportFeedbackTimerRef.current);
      }
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      if (highlightMsgTimerRef.current !== null) {
        window.clearTimeout(highlightMsgTimerRef.current);
      }
      if (icebreakerAbortRef.current) {
        icebreakerAbortRef.current.abort();
      }
    };
  }, [cancelPendingDelivery]);

  useEffect(() => {
    if (!showExportMenu) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setShowExportMenu(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showExportMenu]);

  const handleExportConversation = (format: 'md' | 'txt') => {
    const params = {
      userProfile,
      persona,
      stage,
      messages,
      affinity,
      currentMood,
      activeScript,
      scenarioTag,
      includeCoachNotes,
      anonymize: anonymizeExport,
      practiceNotes: sessionNotes,
    };

    if (format === 'md') {
      exportConversationAsMarkdown(params);
      setExportFeedback('已导出 Markdown');
    } else {
      exportConversationAsText(params);
      setExportFeedback('已导出纯文本');
    }

    setShowExportMenu(false);
    if (exportFeedbackTimerRef.current !== null) {
      window.clearTimeout(exportFeedbackTimerRef.current);
    }
    exportFeedbackTimerRef.current = window.setTimeout(() => {
      setExportFeedback(null);
      exportFeedbackTimerRef.current = null;
    }, 3000);
  };

  const handleRequestDeletePersona = (target: Persona) => {
    if (personas.length <= 1 || isBusy) return;
    onDeletePersona(target.id);
    setLastDeletedPersona(target);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    undoTimerRef.current = window.setTimeout(() => {
      setLastDeletedPersona(null);
      undoTimerRef.current = null;
    }, 5500);
  };

  const handleUndoDeletePersona = () => {
    if (!lastDeletedPersona) return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    onRestorePersona(lastDeletedPersona);
    setLastDeletedPersona(null);
  };


  const buildRandomizedScriptFallback = (
    script: ScenarioScript,
    targetPersona: Persona,
    recentOpenings: string[]
  ): { context: string; firstMessage: string; moodLabel: string; scenarioTag: string } => {
    const resolved = resolveScriptOpening(script, targetPersona, userProfile);
    const favGame = targetPersona.favoriteGames[0] || userProfile.favoriteGames[0] || '最近在玩的游戏';
    const favHobby = targetPersona.otherInterests[0] || '咖啡';

    const variantCandidates: Array<{ context: string; firstMessage: string; moodLabel: string }> =
      script.recommendedStageId === 'stranger_approach'
        ? isFemaleUser
          ? [
              {
                context: resolved.context,
                firstMessage: resolved.firstMessage,
                moodLabel: resolved.moodLabel,
              },
              {
                context: `【${script.location}】${script.summary}（此时气氛偏向「${script.atmosphere}」）`,
                firstMessage: `（保持一臂礼貌距离朝你笑了笑）打扰一下，刚看你包上有《${favGame}》的挂件，你也是专门冲着今天这个主题区来的吗？`,
                moodLabel: '礼貌主动',
              },
              {
                context: `【${script.location}】现场正处于短暂空档，旁边的${targetPersona.name}自然地朝你打了声招呼。`,
                firstMessage: `（顺着展区方向轻轻比了一下，语气松弛礼貌）你好呀，我看这边排队挺久的，你前面逛完其它展位了吗？`,
                moodLabel: '轻松友善',
              },
            ]
          : [
              {
                context: resolved.context,
                firstMessage: resolved.firstMessage,
                moodLabel: resolved.moodLabel,
              },
              {
                context: `【${script.location}】${script.summary}（此时气氛偏向「${script.atmosphere}」）`,
                firstMessage: `（正安静翻看手里与《${favGame}》相关的周边和导览页，余光留意到身旁有人经过，只是礼貌往旁边稍微让出半步空间，并未主动开口）`,
                moodLabel: '专注放松 · 未主动搭话',
              },
              {
                context: `【${script.location}】现场人流略微放缓，${targetPersona.name}正停在展区一侧短暂歇脚。`,
                firstMessage: `（单手拿着饮品靠在休息区旁看着不远处的活动人群，神情松弛但没有看手机赶时间，暂时还没有注意到你）`,
                moodLabel: '放松歇脚 · 待你开启',
              },
            ]
        : [
            {
              context: resolved.context,
              firstMessage: resolved.firstMessage,
              moodLabel: resolved.moodLabel,
            },
            {
              context: `【${script.location}】${script.summary}（此时气氛偏向「${script.atmosphere}」）`,
              firstMessage: `刚在「${script.location}」这边缓口气，突然刷到和《${favGame}》有关的梗差点笑出声，你这会儿方便聊两句吗？`,
              moodLabel: '随性切入',
            },
            {
              context: `【${script.location}】正好赶上一个轻松的空档，${targetPersona.name}顺手给你发来一条近况消息。`,
              firstMessage: `刚刚差点犯了个小乌龙哈哈，正好想到之前聊过的${favHobby}，你今天节奏忙不忙？`,
              moodLabel: '轻松调侃',
            },
            {
              context: `【${script.location}】${targetPersona.name}在「${script.title}」场景里刚腾出手，带点试探地先开了口。`,
              firstMessage: `感觉今天时间过得好快，你现在是在摸鱼还是刚忙完？要不顺手救个场陪我聊五块钱的`,
              moodLabel: '自然试探',
            },
          ];

    const freshPool = variantCandidates.filter((v) => !recentOpenings.includes(v.firstMessage));
    const picked =
      freshPool.length > 0
        ? freshPool[Math.floor(Math.random() * freshPool.length)]
        : variantCandidates[Math.floor(Math.random() * variantCandidates.length)];

    return {
      ...picked,
      scenarioTag: `${script.title} · 随机开场`,
    };
  };

  const resetSessionTransientState = (startAff: number) => {
    cancelPendingDelivery();
    setAffinity(startAff);
    sessionInitialAffinityRef.current = startAff;
    hasAutoDebriefedRef.current = false;
    hasAwardedBoostBonusRef.current = false;
    lastEvaluatedBadgeKeyRef.current = null;
    setSessionAwardedDynamicBadges([]);
    setSessionDynamicSnapshot(null);
    setShowDebriefModal(false);
    setDebriefModal(null);
    setDebriefMessages([]);
    setDebriefError(null);
    setLastDelta(null);
    setActiveTwist(null);
    setUsedTwistTitles([]);
    setLatestCoach(null);
    setAssistResult(null);
    setChatError(null);
    setInputText('');
    setReplyTarget(null);
    setHighlightedMessageId(null);
    setIsStickerPickerOpen(false);
    setIsVoiceComposerMode(false);
    setIsTraitInspectorOpen(false);
    setFocusedTraitId(null);
    setLastTraitFeedback(null);
    setOfflineApproachPhase('observe');
    setIsAwkwardRescueOpen(false);
    setLatestOfflineBodyLanguage(null);
    setSessionNotes([]);
    setQuotedNoteDraft(null);
  };

  const generateRandomOpeningForTarget = async (params: {
    targetScript: ScenarioScript | null;
    targetPersona: Persona;
    targetStageId: TrainingStageId;
    targetStageName: string;
    currentOpeningText?: string;
    fallbackToLocalOnError?: boolean;
  }) => {
    const {
      targetScript,
      targetPersona,
      targetStageId,
      targetStageName,
      currentOpeningText,
      fallbackToLocalOnError = Boolean(targetScript),
    } = params;

    if (openingAbortRef.current) {
      openingAbortRef.current.abort();
    }
    const controller = new AbortController();
    openingAbortRef.current = controller;
    const reqSeq = ++openingRequestSeqRef.current;

    const historyKey = targetScript
      ? `script::${targetPersona.id}::${targetScript.id}`
      : `free::${targetPersona.id}::${targetStageId}`;
    const prevList = recentScriptOpeningsRef.current[historyKey] ?? [];
    const personaBoosted = Boolean(difficultyBoostMapRef.current[targetPersona.id]);
    const startAff = getEffectiveInitialAffinity(targetStageId, personaBoosted);

    resetSessionTransientState(startAff);
    setIsGeneratingScenario(true);
    setScenarioLoadingMode('opening');

    if (targetScript) {
      const nowStr = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
      setCurrentMood(targetScript.initialMood);
      setScenarioTag(targetScript.title);
      setMessages([
        {
          id: `sys-script-loading-${Date.now()}`,
          role: 'system',
          text: `【${targetScript.location} · ${targetScript.title}】${targetScript.summary}`,
          timestamp: nowStr,
        },
      ]);
    }

    try {
      const res = await fetch('/api/chat/random-scenario', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          mode: 'new_opening',
          userProfile: outboundProfile,
          existingPersona: targetPersona,
          stageId: targetStageId,
          stageName: targetStageName,
          activeScript: targetScript
            ? {
                title: targetScript.title,
                location: targetScript.location,
                atmosphere: targetScript.atmosphere,
                summary: targetScript.summary,
                coachingTip: targetScript.coachingTip,
              }
            : null,
          previousOpening: currentOpeningText || prevList[prevList.length - 1],
          previousOpenings: prevList.slice(-5),
          intelItems,
          customHobbyKnowledge,
          apiEngine,
        }),
      });
      const data = await parseApiJson<{
        context: string;
        firstMessage: string;
        moodLabel?: string;
        scenarioTag?: string;
        usedModel?: string;
        fallbackTriggered?: boolean;
      }>(res, '生成随机开场失败，请稍后重试。');

      if (reqSeq !== openingRequestSeqRef.current) return;

      if (!res.ok) {
        throw new Error(data.error || '生成随机开场失败，请稍后重试。');
      }

      onEngineResponse(data.usedModel, data.fallbackTriggered);

      const nextHistory = Array.from(new Set([...prevList, data.firstMessage.trim()])).slice(-5);
      recentScriptOpeningsRef.current[historyKey] = nextHistory;

      const nowStr = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
      const isMaleOfflineOpening = targetStageId === 'stranger_approach' && !isFemaleUser;
      setMessages([
        {
          id: `sys-rand-${Date.now()}`,
          role: 'system',
          text: data.context,
          timestamp: nowStr,
        },
        {
          id: `open-rand-${Date.now() + 1}`,
          role: 'persona',
          text: data.firstMessage,
          isSceneObservation: isMaleOfflineOpening,
          moodLabel: data.moodLabel || targetScript?.initialMood || '随性开场',
          timestamp: nowStr,
          sentAtMs: Date.now(),
        },
      ]);
      setCurrentMood(data.moodLabel || targetScript?.initialMood || '随性开场');
      setScenarioTag(
        data.scenarioTag || (targetScript ? `${targetScript.title} · 随机开场` : '随机开场')
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (reqSeq !== openingRequestSeqRef.current) return;

      if (fallbackToLocalOnError && targetScript) {
        const fb = buildRandomizedScriptFallback(targetScript, targetPersona, prevList);
        recentScriptOpeningsRef.current[historyKey] = Array.from(
          new Set([...prevList, fb.firstMessage])
        ).slice(-5);
        const nowStr = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        const isMaleOfflineOpening = targetStageId === 'stranger_approach' && !isFemaleUser;
        setMessages([
          {
            id: `sys-script-fb-${Date.now()}`,
            role: 'system',
            text: fb.context,
            timestamp: nowStr,
          },
          {
            id: `open-script-fb-${Date.now() + 1}`,
            role: 'persona',
            text: fb.firstMessage,
            isSceneObservation: isMaleOfflineOpening,
            moodLabel: fb.moodLabel,
            timestamp: nowStr,
            sentAtMs: Date.now(),
          },
        ]);
        setCurrentMood(fb.moodLabel);
        setScenarioTag(fb.scenarioTag);
      } else {
        setChatError(err instanceof Error ? err.message : '生成随机开场异常');
      }
    } finally {
      if (reqSeq === openingRequestSeqRef.current) {
        setIsGeneratingScenario(false);
        setScenarioLoadingMode(null);
      }
    }
  };

  // Reset conversation when persona, stage, activeScriptId, or explicit resetSignal changes
  useEffect(() => {
    const isExplicitReset = prevResetSignalRef.current !== resetSignal;
    if (isExplicitReset) {
      prevResetSignalRef.current = resetSignal;
      setDrillStarted(false);
      icebreakerCacheRef.current.clear();
      setIcebreakerSuggestions([]);
      setIcebreakerIntelTopics([]);
      setIcebreakerError(null);
      setLastDeletedPersona(null);
      try {
        if (!localStorage.getItem(DIFFICULTY_BOOST_STORAGE_KEY)) {
          difficultyBoostMapRef.current = {};
          setDifficultyBoostMap({});
        }
        if (!localStorage.getItem(SHOW_CHAT_AFFINITY_STORAGE_KEY)) {
          setShowAffinity(false);
        }
      } catch {
        // Ignore storage errors
      }
    }

    const pendingMeta =
      pendingBlindboxMetaRef.current?.personaId === persona.id
        ? pendingBlindboxMetaRef.current
        : null;
    if (pendingMeta) {
      pendingBlindboxMetaRef.current = null;
      setDrillStarted(true);
    }

    const personaBoosted = Boolean(difficultyBoostMapRef.current[persona.id]);
    const scriptObj = stageScenarioScripts.find((s) => s.id === activeScriptId) ?? null;
    if (scriptObj && !pendingMeta) {
      const effectiveStage =
        TRAINING_STAGES.find((s) => s.id === scriptObj.recommendedStageId) ?? stage;
      void generateRandomOpeningForTarget({
        targetScript: scriptObj,
        targetPersona: persona,
        targetStageId: effectiveStage.id,
        targetStageName: effectiveStage.name,
        fallbackToLocalOnError: true,
      });
      return;
    }

    if (openingAbortRef.current) {
      openingAbortRef.current.abort();
      openingAbortRef.current = null;
      openingRequestSeqRef.current += 1;
      setIsGeneratingScenario(false);
      setScenarioLoadingMode(null);
    }

    const initialMsgs = buildInitialMessages(persona, stage.id);
    if (pendingMeta && initialMsgs[1]) {
      initialMsgs[1] = { ...initialMsgs[1], moodLabel: pendingMeta.moodLabel };
    }

    const startAff = getEffectiveInitialAffinity(stage.id, personaBoosted);
    setMessages(initialMsgs);
    resetSessionTransientState(startAff);
    setCurrentMood(pendingMeta?.moodLabel || '自然开启对话');
    setScenarioTag(pendingMeta?.scenarioTag || null);
  }, [persona.id, stage.id, activeScriptId, resetSignal]);

  useEffect(() => {
    const latestMessageId = messages[messages.length - 1]?.id ?? null;
    const isNewMessageAdded =
      messages.length > prevMessageCountRef.current ||
      (latestMessageId !== null && latestMessageId !== prevLastMessageIdRef.current);

    prevMessageCountRef.current = messages.length;
    prevLastMessageIdRef.current = latestMessageId;

    const shouldScroll =
      isNewMessageAdded ||
      isSending ||
      isBurstTyping ||
      Boolean(busyPauseState) ||
      isGeneratingScenario ||
      isTriggeringTwist ||
      isFocusMode ||
      mobileTab === 'chat';

    if (!shouldScroll) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior =
      isNewMessageAdded && !prefersReducedMotion ? 'smooth' : 'auto';

    let rafId2 = 0;
    const rafId1 = window.requestAnimationFrame(() => {
      rafId2 = window.requestAnimationFrame(() => {
        const container = chatStreamRef.current;
        if (container) {
          if (typeof container.scrollTo === 'function') {
            container.scrollTo({ top: container.scrollHeight, behavior });
          } else {
            container.scrollTop = container.scrollHeight;
          }
          return;
        }
        chatEndRef.current?.scrollIntoView({ behavior, block: 'end' });
      });
    });

    return () => {
      window.cancelAnimationFrame(rafId1);
      if (rafId2) window.cancelAnimationFrame(rafId2);
    };
  }, [
    messages,
    isSending,
    isBurstTyping,
    busyPauseState,
    isGeneratingScenario,
    isTriggeringTwist,
    isFocusMode,
    mobileTab,
  ]);

  const userTurnCount = messages.filter((m) => m.role === 'user').length;
  const sessionDimensionHistory = messages
    .map((m) => m.coachAnalysis?.dimensionScores)
    .filter((d): d is CoachDimensionScores => Boolean(d));
  const isBusy = isSending || isGeneratingScenario || isTriggeringTwist || isBurstTyping;

  // Keep starting affinity aligned when toggling Difficulty Boost before the first user message
  useEffect(() => {
    if (userTurnCount !== 0) return;
    const targetStageId = activeScript ? activeScript.recommendedStageId : stage.id;
    const nextAff = getEffectiveInitialAffinity(targetStageId, isDifficultyBoosted);
    setAffinity(nextAff);
    sessionInitialAffinityRef.current = nextAff;
  }, [isDifficultyBoosted, userTurnCount, activeScript, stage.id]);

  const handleTogglePersonaDifficultyBoost = (targetPersonaId: string) => {
    if (isBusy) return;
    if (targetPersonaId === persona.id && userTurnCount > 0) return;
    setDifficultyBoostMap((prev) => ({
      ...prev,
      [targetPersonaId]: !prev[targetPersonaId],
    }));
  };

  const intelSignature = intelItems
    .map((item) => `${item.id}:${item.enabledInTraining ? 1 : 0}`)
    .join('|');
  const openingContextText =
    messages.find((m) => m.role === 'system' && !m.twistEvent)?.text ?? '';
  const openingPersonaText = messages.find((m) => m.role === 'persona')?.text ?? '';
  const icebreakerCacheKey = `${persona.id}::${stage.id}::${activeScriptId ?? 'free'}::${toneStyle}::${isDifficultyBoosted ? 'boost' : 'std'}::${privacyMaskEnabled ? 'anon' : 'full'}::${intelSignature}::${openingPersonaText.slice(0, 32)}`;

  const fetchSmartIcebreakers = useCallback(
    async (options?: { forceRefresh?: boolean }) => {
      const forceRefresh = Boolean(options?.forceRefresh);
      if (!forceRefresh) {
        const cached = icebreakerCacheRef.current.get(icebreakerCacheKey);
        if (cached && cached.suggestions.length > 0) {
          setIcebreakerSuggestions(cached.suggestions);
          setIcebreakerIntelTopics(cached.usedIntelTopics);
          setIcebreakerError(null);
          setIsLoadingIcebreakers(false);
          return;
        }
      }

      if (icebreakerAbortRef.current) {
        icebreakerAbortRef.current.abort();
      }
      const controller = new AbortController();
      icebreakerAbortRef.current = controller;
      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 32000);

      setIsLoadingIcebreakers(true);
      setIcebreakerError(null);
      if (forceRefresh) {
        setIsIcebreakerOpen(true);
      }

      try {
        const res = await fetch('/api/chat/icebreakers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            userProfile: outboundProfile,
            persona,
            stageId: stage.id,
            stageName: stage.name,
            openingContext: openingContextText || undefined,
            openingMessage: openingPersonaText || undefined,
            activeScript: activeScript
              ? {
                  title: activeScript.title,
                  location: activeScript.location,
                  atmosphere: activeScript.atmosphere,
                  coachingTip: activeScript.coachingTip,
                }
              : null,
            intelItems,
            apiEngine,
            toneStyle,
            difficultyBoost: isDifficultyBoosted,
            customHobbyKnowledge,
            previousOpeners: forceRefresh
              ? icebreakerSuggestions.map((item) => item.text)
              : undefined,
          }),
        });
        const data = await parseApiJson<SmartIcebreakerResult>(
          res,
          '智能破冰语生成失败，请稍后重试。'
        );
        if (controller.signal.aborted && !timedOut) return;
        if (!res.ok) {
          throw new Error(data.error || '智能破冰语生成失败，请稍后重试。');
        }
        onEngineResponse(data.usedModel, data.fallbackTriggered);
        const nextSuggestions = Array.isArray(data.suggestions) ? data.suggestions : [];
        const nextIntelTopics = Array.isArray(data.usedIntelTopics) ? data.usedIntelTopics : [];
        setIcebreakerSuggestions(nextSuggestions);
        setIcebreakerIntelTopics(nextIntelTopics);
        icebreakerCacheRef.current.set(icebreakerCacheKey, {
          suggestions: nextSuggestions,
          matchedGames: Array.isArray(data.matchedGames) ? data.matchedGames : [],
          usedIntelTopics: nextIntelTopics,
          usedModel: data.usedModel,
          fallbackTriggered: data.fallbackTriggered,
        });
      } catch (err) {
        if (controller.signal.aborted && !timedOut) return;
        setIcebreakerError(
          timedOut
            ? '智能破冰语生成超时，请点击「重试」或「换通道」切换至极速模型。'
            : err instanceof Error
            ? err.message
            : '智能破冰语推荐暂时不可用，请重试。'
        );
      } finally {
        window.clearTimeout(timeoutId);
        if (!controller.signal.aborted || timedOut) {
          setIsLoadingIcebreakers(false);
        }
      }
    },
    [
      icebreakerCacheKey,
      outboundProfile,
      persona,
      stage.id,
      stage.name,
      openingContextText,
      openingPersonaText,
      activeScript,
      intelItems,
      customHobbyKnowledge,
      apiEngine,
      toneStyle,
      isDifficultyBoosted,
      icebreakerSuggestions,
      onEngineResponse,
    ]
  );

  // Auto-generate personalized gaming icebreakers in the background during cold-start (kept closed by default to avoid crowding chat)
  useEffect(() => {
    if (!drillStarted || userTurnCount !== 0 || isGeneratingScenario) return;
    setIsIcebreakerOpen(false);

    const cached = icebreakerCacheRef.current.get(icebreakerCacheKey);
    if (cached && cached.suggestions.length > 0) {
      setIcebreakerSuggestions(cached.suggestions);
      setIcebreakerIntelTopics(cached.usedIntelTopics);
      setIcebreakerError(null);
      setIsLoadingIcebreakers(false);
      return;
    }

    setIcebreakerSuggestions([]);
    setIcebreakerError(null);
    setIsLoadingIcebreakers(true);
    const timer = window.setTimeout(() => {
      void fetchSmartIcebreakers({ forceRefresh: false });
    }, 220);

    return () => {
      window.clearTimeout(timer);
      if (icebreakerAbortRef.current) {
        icebreakerAbortRef.current.abort();
      }
    };
  }, [drillStarted, icebreakerCacheKey, userTurnCount, isGeneratingScenario, apiEngine]);

  const handleFocusGuideStep = (step: 'persona' | 'stage') => {
    if (isMobileViewport) {
      setShowMobileSetupSheet(true);
      return;
    }
    setHighlightedStep(step);
    const targetNode = step === 'persona' ? personaRowRef.current : stageRowRef.current;
    targetNode?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedStep(null);
      highlightTimerRef.current = null;
    }, 1800);
  };

  const handleStartGuidedDrill = () => {
    if (messages.length === 0 && !isGeneratingScenario) {
      if (activeScript) {
        const effectiveStage =
          TRAINING_STAGES.find((s) => s.id === activeScript.recommendedStageId) ?? stage;
        void generateRandomOpeningForTarget({
          targetScript: activeScript,
          targetPersona: persona,
          targetStageId: effectiveStage.id,
          targetStageName: effectiveStage.name,
          fallbackToLocalOnError: true,
        });
      } else {
        setMessages(buildInitialMessages(persona, stage.id));
      }
    }
    setDrillStarted(true);
    window.requestAnimationFrame(() => {
      composerInputRef.current?.focus();
    });
  };

  const handleFillIcebreaker = (text: string) => {
    setDrillStarted(true);
    setInputText(text);
    setIsIcebreakerOpen(false);
    window.requestAnimationFrame(() => {
      composerInputRef.current?.focus();
    });
  };

  const handleToggleIcebreakerDrawer = () => {
    setIsIcebreakerOpen((prev) => {
      const next = !prev;
      if (next) {
        setAssistResult(null);
        if (!isLoadingIcebreakers && (icebreakerSuggestions.length === 0 || icebreakerError)) {
          void fetchSmartIcebreakers({ forceRefresh: Boolean(icebreakerError) });
        }
      }
      return next;
    });
  };

  const handleChangeStage = (nextStageId: TrainingStageId) => {
    if (isSending || isTriggeringTwist) return;
    if (nextStageId === stage.id) return;
    if (activeScriptId !== null) {
      const nextStageScripts = getScenarioScriptsForStage(userProfile.gender, nextStageId);
      setActiveScriptId(nextStageScripts[0]?.id ?? null);
    } else {
      setActiveScriptId(null);
    }
    onSelectStage(nextStageId);
  };

  const handleSelectScript = (script: ScenarioScript | null) => {
    if (isSending || isTriggeringTwist) return;
    if (!script) {
      if (openingAbortRef.current) {
        openingAbortRef.current.abort();
        openingAbortRef.current = null;
      }
      setActiveScriptId(null);
      return;
    }
    setDrillStarted(true);
    if (script.id === activeScriptId && stage.id === script.recommendedStageId) {
      const currentFirstPersonaMsg = messages.find((m) => m.role === 'persona')?.text;
      const effectiveStage =
        TRAINING_STAGES.find((s) => s.id === script.recommendedStageId) ?? stage;
      void generateRandomOpeningForTarget({
        targetScript: script,
        targetPersona: persona,
        targetStageId: effectiveStage.id,
        targetStageName: effectiveStage.name,
        currentOpeningText: currentFirstPersonaMsg,
        fallbackToLocalOnError: true,
      });
      return;
    }
    setActiveScriptId(script.id);
    if (stage.id !== script.recommendedStageId) {
      onSelectStage(script.recommendedStageId);
    }
  };

  const handleResetDrill = () => {
    if (activeScript) {
      const currentFirstPersonaMsg = messages.find((m) => m.role === 'persona')?.text;
      const effectiveStage =
        TRAINING_STAGES.find((s) => s.id === activeScript.recommendedStageId) ?? stage;
      setDrillStarted(true);
      void generateRandomOpeningForTarget({
        targetScript: activeScript,
        targetPersona: persona,
        targetStageId: effectiveStage.id,
        targetStageName: effectiveStage.name,
        currentOpeningText: currentFirstPersonaMsg,
        fallbackToLocalOnError: true,
      });
      return;
    }
    const startAff = getEffectiveInitialAffinity(stage.id, isDifficultyBoosted);
    setMessages(buildInitialMessages(persona, stage.id));
    resetSessionTransientState(startAff);
    setCurrentMood('自然开启对话');
    setScenarioTag(null);
    setDrillStarted(false);
  };

  const handleRandomBlindbox = async () => {
    if (isBusy) return;
    setDrillStarted(true);
    setIsGeneratingScenario(true);
    setScenarioLoadingMode('blindbox');
    setChatError(null);
    setAssistResult(null);
    try {
      const res = await fetch('/api/chat/random-scenario', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'full_blindbox',
          userProfile: outboundProfile,
          stageId: stage.id,
          stageName: stage.name,
          intelItems,
          customHobbyKnowledge,
          apiEngine,
        }),
      });
      const data = await parseApiJson<{
        persona?: Persona;
        moodLabel?: string;
        scenarioTag?: string;
        usedModel?: string;
        fallbackTriggered?: boolean;
      }>(res, '随机盲盒对象生成失败，请稍后重试。');
      if (!res.ok) {
        throw new Error(data.error || '随机盲盒对象生成失败，请稍后重试。');
      }
      onEngineResponse(data.usedModel, data.fallbackTriggered);
      if (data.persona) {
        setActiveScriptId(null);
        pendingBlindboxMetaRef.current = {
          personaId: data.persona.id,
          moodLabel: data.moodLabel || '盲盒开局',
          scenarioTag: data.scenarioTag || '随机盲盒',
        };
        onAddCustomPersona(data.persona);
        onSelectPersona(data.persona.id);
        const blindboxTopics = [
          ...(data.persona.favoriteGames || []).map((name) => ({ name, category: 'game' as const })),
          ...(data.persona.otherInterests || []).map((name) => ({ name, category: 'hobby' as const })),
        ];
        if (blindboxTopics.length > 0 && onSyncCustomHobbies) {
          void onSyncCustomHobbies(blindboxTopics);
        }
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : '随机盲盒生成异常');
    } finally {
      setIsGeneratingScenario(false);
      setScenarioLoadingMode(null);
    }
  };

  const handleRandomOpening = async () => {
    if (isSending || isTriggeringTwist) return;
    setDrillStarted(true);
    const currentFirstPersonaMsg = messages.find((m) => m.role === 'persona')?.text;
    const effectiveStage = activeScript
      ? TRAINING_STAGES.find((s) => s.id === activeScript.recommendedStageId) ?? stage
      : stage;
    await generateRandomOpeningForTarget({
      targetScript: activeScript,
      targetPersona: persona,
      targetStageId: effectiveStage.id,
      targetStageName: effectiveStage.name,
      currentOpeningText: currentFirstPersonaMsg,
      fallbackToLocalOnError: false,
    });
  };

  const handleTriggerRandomEvent = async (overrideHistory?: ChatMessage[]) => {
    if (isTriggeringTwist || isGeneratingScenario) return;
    setDrillStarted(true);
    const baseHistory = overrideHistory ?? messages;
    setIsTriggeringTwist(true);
    setChatError(null);
    setAssistResult(null);
    try {
      const res = await fetch('/api/chat/random-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userProfile: outboundProfile,
          persona,
          stageId: stage.id,
          stageName: stage.name,
          history: baseHistory,
          usedTwistTitles,
          apiEngine,
          customHobbyKnowledge,
        }),
      });
      const data = await parseApiJson<{
        twist: RandomEventTwist;
        personaMessage: string;
        innerThought?: string;
        moodLabel: string;
        usedModel?: string;
        fallbackTriggered?: boolean;
      }>(res, '触发随机突发事件失败');
      if (!res.ok) {
        throw new Error(data.error || '触发随机突发事件失败');
      }
      onEngineResponse(data.usedModel, data.fallbackTriggered);

      const nowStr = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
      const twistNoticeMsg: ChatMessage = {
        id: `sys-twist-${Date.now()}`,
        role: 'system',
        text: data.twist.description,
        twistEvent: data.twist,
        timestamp: nowStr,
      };
      const twistPersonaMsg: ChatMessage = {
        id: `persona-twist-${Date.now() + 1}`,
        role: 'persona',
        text: data.personaMessage,
        innerThought: data.innerThought,
        moodLabel: data.moodLabel,
        timestamp: nowStr,
        sentAtMs: Date.now(),
      };

      setMessages((prev) => [...prev, twistNoticeMsg, twistPersonaMsg]);
      setActiveTwist(data.twist);
      setCurrentMood(data.moodLabel);
      setUsedTwistTitles((prev) =>
        prev.includes(data.twist.title) ? prev : [...prev, data.twist.title]
      );
    } catch (err) {
      setChatError(err instanceof Error ? err.message : '触发突发事件异常');
    } finally {
      setIsTriggeringTwist(false);
    }
  };

  const handleSendMessage = async (
    overrideTextOrOptions?:
      | string
      | {
          overrideText?: string;
          sticker?: ChatStickerItem;
          forceVoice?: boolean;
          offlinePhase?: OfflineApproachPhaseId;
        }
  ) => {
    if (isBusy) return;

    const options =
      typeof overrideTextOrOptions === 'string'
        ? { overrideText: overrideTextOrOptions }
        : overrideTextOrOptions ?? {};

    const chosenSticker = options.sticker ?? null;
    const isVoiceSend = !chosenSticker && Boolean(options.forceVoice || isVoiceComposerMode);
    const rawText =
      typeof options.overrideText === 'string' ? options.overrideText : inputText;
    const trimmed = chosenSticker
      ? `[发送了表情包：${chosenSticker.emoji} ${chosenSticker.label}（${chosenSticker.tone}）]`
      : rawText.trim();
    if (!trimmed) return;

    const effectiveOfflinePhase: OfflineApproachPhaseId | undefined = isOfflineApproachStage
      ? options.offlinePhase ?? (offlineApproachPhase === 'observe' ? 'initiate' : offlineApproachPhase)
      : undefined;
    if (isOfflineApproachStage && effectiveOfflinePhase && effectiveOfflinePhase !== offlineApproachPhase) {
      setOfflineApproachPhase(effectiveOfflinePhase);
    }

    const wasDoubleText = Boolean(busyPauseState);
    if (wasDoubleText) {
      cancelPendingDelivery();
    }
    const sessionId = ++deliverySessionRef.current;

    const userMessageType: 'text' | 'sticker' | 'voice' = chosenSticker
      ? 'sticker'
      : isVoiceSend
        ? 'voice'
        : 'text';
    const activeReplyTarget = replyTarget;
    const nowMs = Date.now();
    const nowLabel = new Date(nowMs).toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: ChatMessage = {
      id: `user-${nowMs}`,
      role: 'user',
      text: trimmed,
      messageType: userMessageType,
      sticker: chosenSticker
        ? {
            id: chosenSticker.id,
            emoji: chosenSticker.emoji,
            label: chosenSticker.label,
            tone: chosenSticker.tone,
          }
        : undefined,
      voiceNote: isVoiceSend
        ? {
            durationSec: estimateVoiceDurationSec(trimmed),
            transcript: trimmed,
            waveform: buildVoiceWaveform(trimmed),
            played: true,
          }
        : undefined,
      replyTo: activeReplyTarget ?? undefined,
      deliveryStatus: realisticPacingEnabled ? 'sent' : 'read',
      timestamp: nowLabel,
      sentAtMs: nowMs,
    };

    const baseHistory = messagesRef.current;
    const nextHistory = [...baseHistory, userMsg];
    setDrillStarted(true);
    setMessages(nextHistory);
    if (!chosenSticker) {
      setInputText('');
    }
    setReplyTarget(null);
    setIsStickerPickerOpen(false);
    setIsVoiceComposerMode(false);
    setAssistResult(null);
    setChatError(null);
    setIsSending(true);

    if (realisticPacingEnabled) {
      scheduleDeliveryTimer(() => {
        if (deliverySessionRef.current !== sessionId) return;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === userMsg.id && m.deliveryStatus === 'sent'
              ? { ...m, deliveryStatus: 'read' }
              : m
          )
        );
      }, 420);
    }

    const waitDeliveryMs = (ms: number) =>
      new Promise<boolean>((resolve) => {
        scheduleDeliveryTimer(() => {
          resolve(deliverySessionRef.current === sessionId);
        }, ms);
      });

    try {
      const res = await fetch('/api/chat/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userProfile: outboundProfile,
          persona,
          stageId: stage.id,
          stageName: stage.name,
          stageObjective: stage.objective,
          currentAffinity: affinity,
          history: baseHistory,
          userMessage: trimmed,
          replyTo: activeReplyTarget,
          userMessageType,
          wasDoubleTextDuringBusy: wasDoubleText,
          offlineApproachPhase: effectiveOfflinePhase,
          intelItems,
          activeSkillPaths: pinnedSkillPaths,
          apiEngine,
          activeTwist,
          toneStyle,
          difficultyBoost: isDifficultyBoosted,
          customHobbyKnowledge,
          activeScript: activeScript
            ? {
                title: activeScript.title,
                location: activeScript.location,
                atmosphere: activeScript.atmosphere,
                coachingTip: activeScript.coachingTip,
              }
            : null,
        }),
      });
      const data = await parseApiJson<{
        personaReply: string;
        personaReplyBubbles?: string[];
        recalledDraft?: string | null;
        sendAsVoice?: boolean;
        personaStickerId?: string | null;
        replyDelayStyle?: PersonaReplyDelayStyle;
        busyReason?: string | null;
        innerThought: string;
        moodLabel: string;
        affinityDelta: number;
        newAffinity: number;
        traitFeedback?: TraitTriggerFeedback;
        offlineBodyLanguage?: OfflineBodyLanguageFeedback;
        coachAnalysis: CoachAnalysis;
        usedModel?: string;
        fallbackTriggered?: boolean;
      }>(res, '发送对话失败，请稍后重试。');
      if (!res.ok) {
        throw new Error(data.error || '发送对话失败，请稍后重试。');
      }

      if (deliverySessionRef.current !== sessionId) return;
      onEngineResponse(data.usedModel, data.fallbackTriggered);

      const nextUserTurns = baseHistory.filter((m) => m.role === 'user').length + 1;
      const shouldBusyPause =
        !isOfflineApproachStage &&
        realisticPacingEnabled &&
        !wasDoubleText &&
        (data.replyDelayStyle === 'busy_pause' ||
          (isDifficultyBoosted && nextUserTurns % 3 === 2) ||
          (data.coachAnalysis.reciprocitySignal === '礼貌降温' && nextUserTurns >= 2));

      if (shouldBusyPause) {
        const pauseTotalSec = data.replyDelayStyle === 'busy_pause' ? 5 : 4;
        const pauseReason =
          (data.busyReason && data.busyReason.trim()) || '手头临时有点事，忙完回你';

        setMessages((prev) =>
          prev.map((m) => (m.id === userMsg.id ? { ...m, deliveryStatus: 'busy_later' } : m))
        );
        setIsSending(false);
        setBusyPauseState({
          reason: pauseReason,
          remainingSec: pauseTotalSec,
          pendingUserMsgId: userMsg.id,
        });

        await new Promise<void>((resolve) => {
          let remaining = pauseTotalSec;
          let resolved = false;
          const finish = () => {
            if (resolved) return;
            resolved = true;
            if (skipBusyPauseRef.current === finish) {
              skipBusyPauseRef.current = null;
            }
            resolve();
          };
          skipBusyPauseRef.current = finish;

          const tick = () => {
            if (resolved || deliverySessionRef.current !== sessionId) {
              finish();
              return;
            }
            remaining -= 1;
            if (remaining <= 0) {
              finish();
              return;
            }
            setBusyPauseState((prev) =>
              prev && prev.pendingUserMsgId === userMsg.id
                ? { ...prev, remainingSec: remaining }
                : prev
            );
            scheduleDeliveryTimer(tick, 1000);
          };

          scheduleDeliveryTimer(tick, 1000);
        });

        if (deliverySessionRef.current !== sessionId) return;
        setBusyPauseState(null);
      } else {
        setIsSending(false);
      }

      // Mark user message as read once persona starts responding
      setMessages((prev) =>
        prev.map((m) => (m.id === userMsg.id ? { ...m, deliveryStatus: 'read' } : m))
      );

      setIsBurstTyping(true);
      const deliveredExtras: ChatMessage[] = [];

      // Feature 1B: Occasional realistic recall-and-resend beat (WeChat stages only)
      const cleanRecalledDraft =
        !isOfflineApproachStage &&
        realisticPacingEnabled &&
        typeof data.recalledDraft === 'string'
          ? data.recalledDraft.trim()
          : '';
      if (cleanRecalledDraft.length >= 2) {
        const draftId = `persona-draft-${Date.now()}`;
        const draftMsg: ChatMessage = {
          id: draftId,
          role: 'persona',
          text: cleanRecalledDraft,
          messageType: 'text',
          timestamp: new Date().toLocaleTimeString('zh-CN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          sentAtMs: Date.now(),
        };
        setMessages((prev) => [...prev, draftMsg]);
        const stillActiveAfterDraft = await waitDeliveryMs(1150);
        if (!stillActiveAfterDraft) return;

        const recallNotice: ChatMessage = {
          id: `sys-recall-${Date.now()}`,
          role: 'system',
          text: `${persona.name} 撤回了一条消息`,
          isRecalledNotice: true,
          timestamp: new Date().toLocaleTimeString('zh-CN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          sentAtMs: Date.now(),
        };
        setMessages((prev) => prev.map((m) => (m.id === draftId ? recallNotice : m)));
        deliveredExtras.push(recallNotice);
        setTypingHintText(`${persona.name} 正在重新输入...`);
        const stillActiveAfterRecall = await waitDeliveryMs(680);
        if (!stillActiveAfterRecall) return;
        setTypingHintText(null);
      }

      // Feature 1A & 3: Natural short multi-bubble burst + optional simulated voice note
      const rawBubbles = isOfflineApproachStage
        ? [data.personaReply]
        : splitReplyIntoNaturalBubbles(data.personaReply, data.personaReplyBubbles);
      const bubbles = rawBubbles.length > 0 ? rawBubbles : [data.personaReply];
      const useVoiceForPrimary = !isOfflineApproachStage && Boolean(data.sendAsVoice);
      const personaSticker = isOfflineApproachStage
        ? null
        : findChatStickerById(data.personaStickerId);

      for (let i = 0; i < bubbles.length; i += 1) {
        if (i > 0) {
          setTypingHintText(`${persona.name} 正在输入下一句...`);
          const delayMs = realisticPacingEnabled
            ? Math.min(1080, Math.max(620, bubbles[i].length * 30))
            : 160;
          const ok = await waitDeliveryMs(delayMs);
          if (!ok) return;
          setTypingHintText(null);
        }

        const isLastTextBubble = i === bubbles.length - 1;
        const isVoiceBubble = i === 0 && useVoiceForPrimary;
        const bubbleText = bubbles[i];
        const bubbleMsg: ChatMessage = {
          id: `persona-${Date.now()}-${i}`,
          role: 'persona',
          text: bubbleText,
          messageType: isVoiceBubble ? 'voice' : 'text',
          voiceNote: isVoiceBubble
            ? {
                durationSec: estimateVoiceDurationSec(bubbleText),
                transcript: bubbleText,
                waveform: buildVoiceWaveform(bubbleText),
                played: false,
              }
            : undefined,
          isBurstContinuation: i > 0,
          innerThought: isLastTextBubble ? data.innerThought : undefined,
          moodLabel: isLastTextBubble ? data.moodLabel : undefined,
          affinityDelta: isLastTextBubble ? data.affinityDelta : undefined,
          traitFeedback: isLastTextBubble ? data.traitFeedback : undefined,
          offlineBodyLanguage:
            isLastTextBubble && isOfflineApproachStage ? data.offlineBodyLanguage : undefined,
          coachAnalysis: isLastTextBubble ? data.coachAnalysis : undefined,
          timestamp: new Date().toLocaleTimeString('zh-CN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          sentAtMs: Date.now(),
        };
        setMessages((prev) => [...prev, bubbleMsg]);
        deliveredExtras.push(bubbleMsg);
      }

      // Feature 3: Optional persona sticker follow-up
      if (personaSticker) {
        const stickerWaitOk = await waitDeliveryMs(realisticPacingEnabled ? 460 : 120);
        if (!stickerWaitOk) return;
        const stickerMsg: ChatMessage = {
          id: `persona-sticker-${Date.now()}`,
          role: 'persona',
          text: `[表情包：${personaSticker.emoji} ${personaSticker.label}]`,
          messageType: 'sticker',
          sticker: {
            id: personaSticker.id,
            emoji: personaSticker.emoji,
            label: personaSticker.label,
            tone: personaSticker.tone,
          },
          isBurstContinuation: true,
          timestamp: new Date().toLocaleTimeString('zh-CN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          sentAtMs: Date.now(),
        };
        setMessages((prev) => [...prev, stickerMsg]);
        deliveredExtras.push(stickerMsg);
      }

      if (deliverySessionRef.current !== sessionId) return;
      setIsBurstTyping(false);
      setTypingHintText(null);

      const updatedMessages = [
        ...nextHistory.map((m) =>
          m.id === userMsg.id ? { ...m, deliveryStatus: 'read' as const } : m
        ),
        ...deliveredExtras,
      ];

      setAffinity(data.newAffinity);
      setLastDelta(data.affinityDelta);
      setCurrentMood(data.moodLabel);
      setLastTraitFeedback(data.traitFeedback ?? null);
      setLatestOfflineBodyLanguage(
        isOfflineApproachStage ? (data.offlineBodyLanguage ?? null) : null
      );
      setLatestCoach(data.coachAnalysis);
      setActiveOptionStyle('稳健');
      setHasUnreadCoach(true);

      const resolvedTwist = Boolean(activeTwist);
      if (resolvedTwist) {
        setActiveTwist(null);
      }

      onRecordTurnPerformance({
        stageId: stage.id,
        personaId: persona.id,
        personaDifficulty: persona.difficulty,
        userGender: userProfile.gender,
        newAffinity: data.newAffinity,
        affinityDelta: data.affinityDelta,
        dimensionScores: data.coachAnalysis.dimensionScores,
        reciprocitySignal: data.coachAnalysis.reciprocitySignal,
        handledTwist: resolvedTwist,
        scriptId: activeScriptId,
        isBlindboxPersona: persona.id.startsWith('blindbox-'),
        difficultyBoost: isDifficultyBoosted,
      });

      // Auto-open Deep Debrief Summary modal when completing a full round or hitting a major affinity turning point
      if (!hasAutoDebriefedRef.current) {
        if (nextUserTurns >= ROUND_TARGET_TURNS) {
          hasAutoDebriefedRef.current = true;
          void handleGenerateDebrief({
            historyOverride: updatedMessages,
            finalAffinityOverride: data.newAffinity,
            triggerReason: 'completed_round',
          });
          return;
        }
        if (data.newAffinity >= 85 && nextUserTurns >= 2) {
          hasAutoDebriefedRef.current = true;
          void handleGenerateDebrief({
            historyOverride: updatedMessages,
            finalAffinityOverride: data.newAffinity,
            triggerReason: 'affinity_breakthrough',
          });
          return;
        }
        if (data.newAffinity <= 20 && nextUserTurns >= 2) {
          hasAutoDebriefedRef.current = true;
          void handleGenerateDebrief({
            historyOverride: updatedMessages,
            finalAffinityOverride: data.newAffinity,
            triggerReason: 'affinity_crisis',
          });
          return;
        }
      }

      // Automatically trigger a surprise random twist on turns 3 and 6 when auto-twist mode is on
      if (autoTwistEnabled && !resolvedTwist && (nextUserTurns === 3 || nextUserTurns === 6)) {
        void handleTriggerRandomEvent(updatedMessages);
      }
      return;
    } catch (err) {
      if (deliverySessionRef.current === sessionId) {
        setChatError(err instanceof Error ? err.message : '网络请求异常');
        setIsSending(false);
        setIsBurstTyping(false);
        setTypingHintText(null);
        setBusyPauseState(null);
      }
    }
  };

  const handleRequestAssist = async () => {
    if (isAssisting || isSending) return;
    setDrillStarted(true);
    setIsAssisting(true);
    setChatError(null);
    try {
      const res = await fetch('/api/chat/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userProfile: outboundProfile,
          persona,
          stageId: stage.id,
          stageName: stage.name,
          history: messages,
          draftHint: inputText.trim() || undefined,
          intelItems,
          apiEngine,
          toneStyle,
          difficultyBoost: isDifficultyBoosted,
          customHobbyKnowledge,
          offlineApproachPhase: isOfflineApproachStage ? offlineApproachPhase : undefined,
        }),
      });
      const data = await parseApiJson<{
        primaryStrategy: string;
        options: ReplyOption[];
        usedModel?: string;
        fallbackTriggered?: boolean;
      }>(res, '获取军师话术灵感失败');
      if (!res.ok) throw new Error(data.error || '获取军师话术灵感失败');
      onEngineResponse(data.usedModel, data.fallbackTriggered);
      setAssistResult({
        primaryStrategy: data.primaryStrategy,
        options: data.options,
      });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : '获取灵感失败');
    } finally {
      setIsAssisting(false);
    }
  };

  const handleGenerateDebrief = async (options?: {
    historyOverride?: ChatMessage[];
    finalAffinityOverride?: number;
    triggerReason?: DebriefTriggerReason;
  }) => {
    const targetHistory = options?.historyOverride ?? messages;
    const turns = targetHistory.filter((m) => m.role === 'user').length;
    if (isDebriefing || turns < 1) return;

    const resolvedAffinity = options?.finalAffinityOverride ?? affinity;
    const reason = options?.triggerReason ?? 'manual';

    const dynamicSnapshot = extractSessionDynamicStats({
      messages: targetHistory,
      initialAffinity: sessionInitialAffinityRef.current,
      finalAffinity: resolvedAffinity,
      personaName: persona.name,
      personaDifficulty: persona.difficulty,
      stageName: stage.name,
    });
    setSessionDynamicSnapshot(dynamicSnapshot);

    const evalKey = `${persona.id}:${stage.id}:${turns}:${resolvedAffinity}:${dynamicSnapshot.maxPositiveStreak}`;
    let awardedForSession = sessionAwardedDynamicBadges;
    if (lastEvaluatedBadgeKeyRef.current !== evalKey) {
      lastEvaluatedBadgeKeyRef.current = evalKey;
      awardedForSession = onEvaluateSessionDynamicBadges(dynamicSnapshot);
      setSessionAwardedDynamicBadges(awardedForSession);
    }

    setDebriefTriggerReason(reason);
    setDebriefError(null);
    setDebriefModal(null);
    setDebriefMessages([...targetHistory]);
    setShowDebriefModal(true);
    setIsDebriefing(true);
    setChatError(null);

    try {
      const res = await fetch('/api/chat/debrief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userProfile: outboundProfile,
          persona,
          stageName: stage.name,
          scenarioTitle: activeScript?.title || scenarioTag || undefined,
          finalAffinity: resolvedAffinity,
          history: targetHistory,
          notes: sessionNotes.map((n) => ({
            category: n.category,
            content: n.content,
            turnIndex: n.turnIndex,
          })),
          apiEngine,
          difficultyBoost: isDifficultyBoosted,
        }),
      });
      const data = await parseApiJson<{
        debrief: SessionDebrief;
        usedModel?: string;
        fallbackTriggered?: boolean;
      }>(res, '生成深度复盘报告失败');
      if (!res.ok) throw new Error(data.error || '生成深度复盘报告失败');
      onEngineResponse(data.usedModel, data.fallbackTriggered);

      const difficultyCleared = isDifficultyBoosted && turns >= 3 && resolvedAffinity >= 60;
      const computedBonusPoints = difficultyCleared
        ? resolvedAffinity >= 80 || persona.difficulty === '高门槛慢热'
          ? 75
          : 50
        : 0;
      const shouldCreditBonus =
        difficultyCleared && computedBonusPoints > 0 && !hasAwardedBoostBonusRef.current;
      if (shouldCreditBonus) {
        hasAwardedBoostBonusRef.current = true;
      }

      const enrichedDebrief: SessionDebrief = {
        ...(data.debrief as SessionDebrief),
        initialAffinity: sessionInitialAffinityRef.current,
        dimensionAverages: computeAverageDimensions(targetHistory),
        triggerReason: reason,
        notes: sessionNotes.length > 0 ? [...sessionNotes] : undefined,
        unlockedDynamicBadges: awardedForSession.length > 0 ? awardedForSession : undefined,
        difficultyBoost: isDifficultyBoosted || undefined,
        difficultyCleared: isDifficultyBoosted ? difficultyCleared : undefined,
        achievementBonusPoints: shouldCreditBonus ? computedBonusPoints : 0,
      };
      onSaveDebrief(enrichedDebrief);
      setDebriefModal(enrichedDebrief);
    } catch (err) {
      setDebriefError(err instanceof Error ? err.message : '深度复盘生成异常，请稍后重试');
    } finally {
      setIsDebriefing(false);
    }
  };

  const handleAddNote = (noteInput: Omit<PracticeNote, 'id' | 'createdAt'>) => {
    const newNote: PracticeNote = {
      ...noteInput,
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setSessionNotes((prev) => [newNote, ...prev]);
  };

  const handleUpdateNote = (id: string, content: string, category: PracticeNoteCategory) => {
    setSessionNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, content, category } : n))
    );
  };

  const handleDeleteNote = (id: string) => {
    setSessionNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const handleAnnotateMessage = (msg: ChatMessage, msgTurnIndex: number) => {
    const isUserMsg = msg.role === 'user';
    setQuotedNoteDraft({
      speaker: isUserMsg
        ? privacyMaskEnabled
          ? '匿名学员'
          : userProfile.nickname?.trim() || '我'
        : persona.name,
      text: msg.text,
      turnIndex: msgTurnIndex,
      suggestedCategory: isUserMsg ? '复盘批注' : '心理预测',
    });
    setActiveRightTab('notes');
    setMobileTab('notes');
  };

  const handleCreateCustomPersona = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const gameList = customGames
      .split(/[,，、\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const games = gameList.length > 0 ? gameList : userProfile.favoriteGames.slice(0, 3);
    const firstGame = games[0] || '最近热门的联机游戏';
    const newPersona: Persona = {
      id: `custom-${Date.now()}`,
      gender: getTargetGender(userProfile.gender),
      name: customName.trim(),
      age: customAge,
      city: privacyMaskEnabled ? '' : userProfile.city,
      occupation: customOccupation.trim() || (isFemaleUser ? '产品设计师 / 工程师' : '自由职业 / 设计师'),
      mbti: customMbti,
      avatarUrl: '',
      favoriteGames: games,
      otherInterests: ['咖啡', '电影', '美食探店'],
      personalitySummary:
        customStyle.trim() || '真诚有主见，喜欢轻松平等的交流氛围，期待遇到能聊得来的游戏同好。',
      communicationStyle: '自然直接，重视情绪价值与互相尊重，反感油腻套路和敷衍。',
      turnOns: ['真诚分享生活', '聊游戏轻松自然不施压', '情绪稳定有分寸感'],
      turnOffs: isFemaleUser
        ? ['冷战让人猜心思', '过度敷衍应付', '缺乏边界感']
        : ['连环查户口', '过度卑微讨好', '缺乏倾听'],
      relationshipExpectation: '希望从同好朋友自然发展成长期稳定的恋爱伴侣。',
      difficulty: '中等真实',
      personalityTraits:
        customTraits.length > 0 ? customTraits : [isFemaleUser ? 'esports_straight' : 'tsundere'],
      isCustom: true,
      defaultOpenings: {
        stranger_approach: {
          context: `【线下漫展/游戏展 · 陌生初遇】周末线下活动的《${firstGame}》周边摊位旁，你们素不相识、没有任何联系方式。${targetPronoun}正站在展台边看刚买到的周边挂件和场刊。`,
          firstMessage: isFemaleUser
            ? `（手里拿着《${firstGame}》展台的无料袋，保持一臂礼貌距离朝你自然笑了一下开口）打扰一下，我看你刚从那边试玩区出来，里面现在排得久吗？`
            : `（手里拿着《${firstGame}》的展台无料袋，安静地抬头看了一眼前面弯弯曲曲的试玩长队，神情放松但尚未注意到身旁的你，没有主动开口）`,
        },
        icebreaker: {
          context: `你们因为都玩《${firstGame}》在同好群里聊得不错，刚加上微信。`,
          firstMessage: `你好呀！刚在群里看到你也在玩《${firstGame}》，平时一般晚上什么时候上线呀？`,
        },
        shared_interest: {
          context: `认识一周多，平时会聊《${firstGame}》和工作日常。今晚${targetPronoun}给你发了消息。`,
          firstMessage: `今天忙完终于能歇口气了，本来想打两把《${firstGame}》，结果发现队友都不在。你今晚有空吗？`,
        },
        playful_spark: {
          context: '最近几天互动越来越多，气氛轻松愉快，适合自然拉近距离。',
          firstMessage: `说实话，跟你一起玩《${firstGame}》比我之前单排开心多了，怎么感觉你平时看着挺安静，关键时候还挺靠谱的。`,
        },
        offline_date: {
          context: '线上默契已经很足，适合顺势提出一个低压力、可退出的线下见面方案。',
          firstMessage: '这周末天气预报说挺暖和的，一直待在家里打游戏感觉都要发霉了，准备出去透透气。',
        },
        long_term_commitment: {
          context: '你们已经确定关系交往一段时间，开始认真聊起长期相处与未来节奏。',
          firstMessage: '我觉得咱俩现在相处特别舒服，不过认真问你一下，你觉得两个人长久在一起，最重要的三件事是什么呀？',
        },
      },
    };
    onAddCustomPersona(newPersona);
    onSelectPersona(newPersona.id);
    if (gameList.length > 0 && onSyncCustomHobbies) {
      void onSyncCustomHobbies(
        gameList.map((name) => ({ name, category: 'game' as const })),
        false
      );
    }
    setShowCustomModal(false);
    setCustomName('');
    setCustomOccupation('');
    setCustomGames('');
    setCustomStyle('');
  };

  const reciprocityMeta = (signal: CoachAnalysis['reciprocitySignal']) => {
    switch (signal) {
      case '积极互惠':
        return {
          textColor: 'text-[#15803D]',
          bgColor: 'bg-[#F0FDF4]',
          borderColor: 'border-[#BBF7D0]',
          Icon: CheckCircle2,
        };
      case '平稳试探':
        return {
          textColor: 'text-[#2554C7]',
          bgColor: 'bg-[#EEF3FC]',
          borderColor: 'border-[#BFDBFE]',
          Icon: HelpCircle,
        };
      case '礼貌降温':
        return {
          textColor: 'text-[#B45309]',
          bgColor: 'bg-[#FFFBEB]',
          borderColor: 'border-[#FDE68A]',
          Icon: TrendingDown,
        };
      default:
        return {
          textColor: 'text-[#DC2626]',
          bgColor: 'bg-[#FEF2F2]',
          borderColor: 'border-[#FECACA]',
          Icon: AlertTriangle,
        };
    }
  };

  const selectedBetterOption =
    latestCoach?.betterReplyOptions.find((o) => o.style === activeOptionStyle) ??
    latestCoach?.betterReplyOptions[0];

  return (
    <div className="arena-root-container w-full max-w-[1440px] mx-auto px-0 md:px-4 lg:px-8 py-0 md:py-4 lg:py-5 flex-1 min-h-0 md:flex-none flex flex-col md:block md:space-y-4 overflow-hidden md:overflow-visible">
      {/* Mobile Compact Header + Underline 3-Tab Switcher (< md) */}
      <div data-arena-mobile-header className="md:hidden bg-white border-b border-[#E4E7EC] shrink-0">
        <div className="px-3 py-1 flex items-center justify-between gap-2">
          <div className="min-h-[40px] flex items-start gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setShowMobileSetupSheet(true)}
              aria-label={`查看或切换演练对象 ${persona.name}`}
              className="mt-0.5 rounded-full shrink-0 active:opacity-80 cursor-pointer"
            >
              <AvatarImage
                src={persona.avatarUrl}
                alt={persona.name}
                fallbackText={persona.name}
                className="w-8 h-8 rounded-full border border-[#E4E7EC]"
              />
            </button>
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setShowMobileSetupSheet(true)}
                className="w-full text-left active:opacity-80 cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-[#111827] truncate">
                    {persona.name}
                  </span>
                  {showAffinity && (
                    <span className="text-[11px] font-mono-num font-semibold text-[#2554C7] shrink-0">
                      好感 {affinity}
                      {lastDelta !== null && lastDelta !== 0 && (
                        <span className={lastDelta > 0 ? 'text-[#15803D]' : 'text-[#DC2626]'}>
                          ({lastDelta > 0 ? `+${lastDelta}` : lastDelta})
                        </span>
                      )}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#64748B] truncate">
                  0{stage.order}.{stage.shortName}
                  {isDifficultyBoosted ? ' · 难度增强' : ''}
                  {activeScript ? ` · ${activeScript.shortTitle}` : ''}
                  {toneStyle !== 'default' ? ` · ${activeToneOption.label}` : ''}
                </div>
              </button>
              <div className="mt-1">
                <PersonalityTraitIconStrip
                  traits={activePersonaTraits}
                  activeFeedback={lastTraitFeedback}
                  variant="compact"
                  onSelectTrait={handleOpenTraitInspector}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={showAffinity}
              aria-label={showAffinity ? '隐藏好感数值' : '显示好感数值'}
              title={showAffinity ? '点击隐藏好感数值' : '点击显示好感数值'}
              onClick={() => setShowAffinity((v) => !v)}
              className={`inline-flex items-center justify-center gap-1 px-2 h-8 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showAffinity
                  ? 'border-[#2554C7] bg-[#EEF3FC] text-[#1D429E]'
                  : 'border-[#E4E7EC] bg-[#F8FAFC] text-[#64748B]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${showAffinity ? 'fill-[#2554C7] text-[#2554C7]' : ''}`} />
              <span>{showAffinity ? '显好感' : '藏好感'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleFocusMode}
              aria-pressed={isFocusMode}
              aria-label="进入专注模式"
              title="专注模式：隐藏导航栏与侧边栏，全屏沉浸对话"
              className="inline-flex items-center justify-center gap-1 px-2 h-8 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] text-[11px] font-medium text-[#344054] active:bg-[#EEF3FC] active:border-[#2554C7] active:text-[#1D429E] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>专注</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMobileSetupSheet(true)}
              className="inline-flex items-center justify-center gap-1 px-2.5 h-8 rounded-lg border border-[#D0DCF4] bg-[#F5F8FF] text-xs font-medium text-[#1D429E] active:bg-[#E7EFFD] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>切换对象</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="px-3 grid grid-cols-3 border-t border-[#F1F5F9]">
          <button
            type="button"
            onClick={() => setMobileTab('chat')}
            className={`relative h-9 text-xs font-medium transition-colors cursor-pointer ${
              mobileTab === 'chat' ? 'text-[#2554C7]' : 'text-[#64748B]'
            }`}
          >
            对话演练
            {mobileTab === 'chat' && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#2554C7] rounded-full"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileTab('coach');
              setActiveRightTab('coach');
              setHasUnreadCoach(false);
            }}
            className={`relative h-9 text-xs font-medium transition-colors cursor-pointer ${
              mobileTab === 'coach' ? 'text-[#2554C7]' : 'text-[#64748B]'
            }`}
          >
            军师分析
            {hasUnreadCoach && mobileTab !== 'coach' && (
              <span className="ml-1 inline-block text-[10px] font-semibold text-[#2554C7]">·新</span>
            )}
            {mobileTab === 'coach' && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#2554C7] rounded-full"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileTab('notes');
              setActiveRightTab('notes');
            }}
            className={`relative h-9 text-xs font-medium transition-colors cursor-pointer ${
              mobileTab === 'notes' ? 'text-[#2554C7]' : 'text-[#64748B]'
            }`}
          >
            笔记{sessionNotes.length > 0 ? ` (${sessionNotes.length})` : ''}
            {mobileTab === 'notes' && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#2554C7] rounded-full"
              />
            )}
          </button>
        </div>
      </div>

      {/* Desktop & Tablet Workspace Control Strip: Persona + 5 Progressive Stages + Scripts */}
      <section data-arena-control-strip className="hidden md:block bg-white border border-[#E4E7EC] rounded-xl p-3.5 lg:p-4 space-y-3">
        {/* Row 1: Gender Edition Switcher + Persona Switcher */}
        <div
          ref={personaRowRef}
          className={`flex flex-wrap items-center justify-between gap-2.5 lg:gap-3 rounded-lg transition-all ${
            highlightedStep === 'persona'
              ? 'ring-2 ring-[#2554C7]/40 bg-[#F8FAFF] p-2 -m-2'
              : ''
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div
              className="inline-flex items-center gap-0.5 p-0.5 bg-[#F1F5F9] rounded-lg shrink-0 mr-1"
              role="group"
              aria-label="切换男女演练版本"
            >
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  if (userProfile.gender !== 'male') {
                    setActiveScriptId(null);
                    onSwitchGender('male');
                  }
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                  !isFemaleUser
                    ? 'bg-white text-[#1D429E] shadow-xs'
                    : 'text-[#526071] hover:text-[#111827]'
                }`}
                title="男生版：匹配女性演练对象与专属剧本"
              >
                男生版
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  if (userProfile.gender !== 'female') {
                    setActiveScriptId(null);
                    onSwitchGender('female');
                  }
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                  isFemaleUser
                    ? 'bg-white text-[#1D429E] shadow-xs'
                    : 'text-[#526071] hover:text-[#111827]'
                }`}
                title="女生版：匹配男性演练对象与专属剧本"
              >
                女生版
              </button>
            </div>

            <span className="text-xs font-medium text-[#526071] whitespace-nowrap shrink-0 mr-0.5">
              {targetRoleLabel}对象
            </span>
            {personas.map((p) => {
              const isSelected = p.id === persona.id;
              const isPersonaBoosted = Boolean(difficultyBoostMap[p.id]);
              const isBoostLocked = isSelected && userTurnCount > 0;
              const canDelete = personas.length > 1;
              return (
                <div
                  key={p.id}
                  className={`inline-flex items-center rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? isPersonaBoosted
                        ? 'bg-[#FFF8F3] border-[#EA580C] text-[#9A3412]'
                        : 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                      : 'bg-white border-[#E4E7EC] text-[#344054] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPersona(p.id)}
                    className="inline-flex items-center gap-2 py-1.5 pl-3 pr-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <AvatarImage
                      src={p.avatarUrl}
                      alt={p.name}
                      fallbackText={p.name}
                      className="w-5 h-5 rounded-full text-[10px] shrink-0"
                    />
                    <span>{p.name}</span>
                    <span className="text-[#64748B] font-normal">· {p.mbti}</span>
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isPersonaBoosted}
                    aria-label={`${p.name} 难度增强开关`}
                    disabled={isBusy || isBoostLocked}
                    onClick={() => handleTogglePersonaDifficultyBoost(p.id)}
                    title={
                      isBoostLocked
                        ? '演练已开始，重置对话后可调整难度增强'
                        : isPersonaBoosted
                        ? `${p.name} 已开启难度增强（点击关闭）`
                        : `为 ${p.name} 开启难度增强（回复更具防御性与挑战性，通关奖励额外成就分）`
                    }
                    className={`p-1 rounded transition-colors shrink-0 ${
                      isBoostLocked
                        ? 'opacity-45 cursor-not-allowed'
                        : 'cursor-pointer'
                    } ${
                      isPersonaBoosted
                        ? 'text-[#C2410C] bg-[#FFEDD5]'
                        : 'text-[#94A3B8] hover:text-[#C2410C] hover:bg-[#FFF7ED]'
                    } ${canDelete ? 'mr-0.5' : 'mr-1.5'}`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleRequestDeletePersona(p)}
                      disabled={isBusy}
                      className="mr-1.5 p-1 rounded text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                      aria-label={`删除演练对象 ${p.name}`}
                      title={`删除演练对象 ${p.name}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}

            {/* Active Persona Explicit Difficulty Boost Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={isDifficultyBoosted}
              disabled={isBusy || userTurnCount > 0}
              onClick={() => handleTogglePersonaDifficultyBoost(persona.id)}
              title={
                userTurnCount > 0
                  ? '本轮对话已开始，难度增强状态已锁定；重置对话后可重新切换'
                  : `为 ${persona.name} 切换难度增强：开启后对方更具防御性与挑战性，满 3 轮且好感度 ≥60 通关奖励 +${boostRewardPoints} 成就分`
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                userTurnCount > 0 ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'
              } ${
                isDifficultyBoosted
                  ? 'bg-[#FFF8F3] border-[#FDBA74] text-[#C2410C]'
                  : 'bg-white border-[#E4E7EC] text-[#526071] hover:border-[#FDBA74] hover:text-[#C2410C]'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>难度增强</span>
              <span className="font-mono-num text-[11px]">
                {isDifficultyBoosted ? `开 · +${boostRewardPoints}分` : '关'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleRandomBlindbox}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C7D7F7] bg-[#F5F8FF] text-xs font-medium text-[#1D429E] hover:bg-[#E7EFFD] hover:border-[#2554C7] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={`随机生成一位全新的${targetRoleLabel}同好角色与突发开场`}
            >
              {scenarioLoadingMode === 'blindbox' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Shuffle className="w-3.5 h-3.5" />
              )}
              随机{targetRoleLabel}盲盒
            </button>

            <button
              type="button"
              onClick={() => setShowCustomModal(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-dashed border-[#CBD5E1] text-xs font-medium text-[#526071] hover:text-[#2554C7] hover:border-[#2554C7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              自定义对象
            </button>

            {hiddenPresetCount > 0 && (
              <button
                type="button"
                onClick={onRestoreAllPresets}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#526071] hover:text-[#2554C7] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={`恢复已移除的 ${hiddenPresetCount} 位默认演练对象`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                恢复默认对象
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenIntelView}
            className="inline-flex items-center gap-1.5 text-xs text-[#526071] hover:text-[#2554C7] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>联网学习生效中：{activeIntelCount} 条情报</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {lastDeletedPersona && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg bg-[#F8FAFC] border border-[#E4E7EC] text-xs text-[#475569]">
            <span>已删除演练对象「{lastDeletedPersona.name}」</span>
            <button
              type="button"
              onClick={handleUndoDeletePersona}
              className="font-medium text-[#2554C7] hover:text-[#1D429E] whitespace-nowrap cursor-pointer"
            >
              撤销删除
            </button>
          </div>
        )}

        {/* Row 2: Special Stage 00 + 5 Progressive Relationship Stages + Random Opening Trigger */}
        <div
          ref={stageRowRef}
          className={`pt-3 border-t border-[#F1F5F9] flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-lg transition-all ${
            highlightedStep === 'stage'
              ? 'ring-2 ring-[#2554C7]/40 bg-[#F8FAFF] px-2 pb-2 -mx-2'
              : ''
          }`}
        >
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg overflow-x-auto shrink-0">
            {TRAINING_STAGES.map((st) => {
              const isSelected = st.id === stage.id;
              const isZero = st.order === 0;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleChangeStage(st.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? isZero
                        ? 'bg-white text-[#B45309] shadow-xs ring-1 ring-[#F59E0B]/30'
                        : 'bg-white text-[#111827] shadow-xs'
                      : isZero
                        ? 'text-[#B45309] hover:bg-white/70'
                        : 'text-[#526071] hover:text-[#111827]'
                  }`}
                >
                  {isZero && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    0{st.order}. {st.shortName}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-3 min-w-0">
            <p className="text-xs text-[#526071] truncate max-w-md" title={stage.objective}>
              {scenarioTag ? `当前情境：${scenarioTag} · ` : ''}
              本阶段目标：{stage.objective}
            </p>
            <button
              type="button"
              onClick={handleRandomOpening}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#2554C7] hover:text-[#2554C7] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={
                activeScript
                  ? `保留「${activeScript.shortTitle}」剧本主题，随机刷新一段全新开场剧情`
                  : '保留当前对象与阶段，随机刷新一个全新的突发开场'
              }
            >
              {scenarioLoadingMode === 'opening' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Dices className="w-3.5 h-3.5" />
              )}
              {activeScript ? '换个剧本开场' : '换个随机开场'}
            </button>
          </div>
        </div>

        {/* Row 3: Stage-Matched Immersive Preset Scenario Scripts */}
        <div className="pt-3 border-t border-[#F1F5F9] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526071] whitespace-nowrap shrink-0 mr-1">
              <Clapperboard className="w-3.5 h-3.5 text-[#2554C7]" />
              <span>情景剧本</span>
              <span className="text-[11px] text-[#2554C7] bg-[#EEF3FC] px-1.5 py-0.5 rounded">
                {stage.shortName}专属
              </span>
            </span>

            <button
              type="button"
              onClick={() => handleSelectScript(null)}
              disabled={isBusy}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeScriptId === null
                  ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                  : 'bg-white border-[#E4E7EC] text-[#526071] hover:border-[#CBD5E1] hover:text-[#111827]'
              }`}
            >
              自由演练
            </button>

            {stageScenarioScripts.map((script) => {
              const isSelected = activeScriptId === script.id;
              return (
                <button
                  key={script.id}
                  type="button"
                  onClick={() => handleSelectScript(script)}
                  disabled={isBusy}
                  title={`${script.location} — ${script.summary}`}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                      : 'bg-white border-[#E4E7EC] text-[#344054] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {script.shortTitle}
                </button>
              );
            })}
          </div>

          {activeScript ? (
            <div className="flex items-center gap-2.5 min-w-0 self-start sm:self-auto">
              <span
                className="hidden xl:inline text-[11px] text-[#64748B] truncate max-w-[260px]"
                title={`${activeScript.location} · ${activeScript.summary}`}
              >
                {activeScript.location}
              </span>
              <button
                type="button"
                onClick={() => handleSelectScript(null)}
                disabled={isBusy}
                className="text-xs font-medium text-[#526071] hover:text-[#2554C7] whitespace-nowrap shrink-0 cursor-pointer"
              >
                退出剧本
              </button>
            </div>
          ) : null}
        </div>
      </section>

      {/* Main Responsive Two-Zone Sandbox Layout (Media-Query Grid / Flex Reflow) */}
      <div className="arena-sandbox-grid" data-viewport={viewportMode}>
        {/* PRIMARY CONTENT ZONE: Live Simulated Conversation Stage */}
        <section
          className={`arena-main-stage ${
            mobileTab === 'chat' ? 'flex' : 'hidden'
          } md:flex flex-1 min-h-0 bg-white md:border md:border-[#E4E7EC] md:rounded-xl flex-col overflow-hidden`}
        >
          {/* Minimal Immersive Focus Mode Top Bar (Shown via CSS only when Focus Mode is active) */}
          <div className="arena-focus-topbar items-center justify-between gap-2 px-3.5 pb-2 border-b border-[#E4E7EC]/80 bg-white/95 backdrop-blur-sm shrink-0">
            <div className="flex items-center gap-2 min-w-0 overflow-hidden">
              <AvatarImage
                src={persona.avatarUrl}
                alt={persona.name}
                fallbackText={persona.name}
                className="w-7 h-7 rounded-full border border-[#E4E7EC] shrink-0"
              />
              <span className="text-sm font-semibold text-[#111827] truncate">{persona.name}</span>
              <div className="hidden sm:flex items-center shrink-0">
                <PersonalityTraitIconStrip
                  traits={activePersonaTraits}
                  activeFeedback={lastTraitFeedback}
                  variant="compact"
                  onSelectTrait={handleOpenTraitInspector}
                />
              </div>
              {activeScript && (
                <span className="text-xs text-[#64748B] truncate">· {activeScript.shortTitle}</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleToggleFocusMode}
              className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-[#D0DCF4] bg-[#F5F8FF] hover:bg-[#E7EFFD] text-xs font-medium text-[#1D429E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="退出专注模式（Esc）"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>退出专注</span>
            </button>
          </div>

          {/* Desktop & Tablet Persona Info & Affinity Header */}
          <div data-arena-chat-header className="hidden md:flex px-4 lg:px-5 py-3 lg:py-3.5 border-b border-[#E4E7EC] flex-wrap items-center justify-between gap-2.5 lg:gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <AvatarImage
                src={persona.avatarUrl}
                alt={`${persona.name}的头像`}
                fallbackText={persona.name}
                className="w-11 h-11 rounded-full border border-[#E4E7EC] shrink-0"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-[#111827] truncate">
                    {persona.name}
                  </h2>
                  <span className="text-xs text-[#526071] whitespace-nowrap">
                    {persona.age}岁 · {persona.occupation} · {persona.mbti}
                  </span>
                  {isDifficultyBoosted && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#C2410C] whitespace-nowrap">
                      <Flame className="w-3.5 h-3.5" />
                      难度增强
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  <PersonalityTraitIconStrip
                    traits={activePersonaTraits}
                    activeFeedback={lastTraitFeedback}
                    variant="badge"
                    onSelectTrait={handleOpenTraitInspector}
                  />
                  <span className="text-xs text-[#64748B] truncate">
                    常玩：{persona.favoriteGames.slice(0, 3).join(' / ')} · 状态：{currentMood}
                    {toneStyle !== 'default' ? ` · 语调：${activeToneOption.label}` : ''}
                  </span>
                </div>
              </div>
            </div>

            {/* Live Affinity Meter (Toggleable) + Inner Thought Toggle + Export Transcript */}
            <div className="flex items-center gap-2.5 shrink-0">
              {showAffinity && (
                <div className="w-32">
                  <div className="flex items-center justify-between text-xs font-mono-num">
                    <span className="text-[#526071]">好感度</span>
                    <span className="font-semibold text-[#111827]">
                      {affinity}/100
                      {lastDelta !== null && lastDelta !== 0 && (
                        <span
                          className={`ml-1 ${
                            lastDelta > 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                          }`}
                        >
                          ({lastDelta > 0 ? `+${lastDelta}` : lastDelta})
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 bg-[#E4E7EC] rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        affinity >= 70
                          ? 'bg-[#15803D]'
                          : affinity >= 45
                          ? 'bg-[#2554C7]'
                          : 'bg-[#D95D39]'
                      }`}
                      style={{ width: `${affinity}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                role="switch"
                aria-checked={showAffinity}
                onClick={() => setShowAffinity((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showAffinity
                    ? 'bg-[#EEF3FC] border-[#C7D7F7] text-[#1D429E]'
                    : 'bg-[#F7F8FA] border-[#E4E7EC] text-[#475569] hover:text-[#111827] hover:bg-[#EEF2F6]'
                }`}
                title="切换是否在聊天界面显示好感数值与单轮好感波动"
              >
                <Heart className={`w-3.5 h-3.5 ${showAffinity ? 'fill-[#2554C7] text-[#2554C7]' : ''}`} />
                <span>好感数值</span>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    showAffinity ? 'bg-[#2554C7]' : 'bg-[#CBD5E1]'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform ${
                      showAffinity ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowInnerThought((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#111827] bg-[#F7F8FA] hover:bg-[#EEF2F6] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="切换是否显示对方的真实内心想法"
              >
                {showInnerThought ? (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    内心OS
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    隐藏OS
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleToggleFocusMode}
                aria-pressed={isFocusMode}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#344054] hover:text-[#1D429E] bg-[#F7F8FA] hover:bg-[#EEF3FC] border border-[#E4E7EC] hover:border-[#C7D7F7] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="进入专注模式：隐藏顶部导航与侧边栏，全屏沉浸演练（Esc 退出）"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>专注模式</span>
              </button>

              <div className="relative" ref={exportMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowExportMenu((v) => !v)}
                  disabled={messages.length === 0}
                  aria-expanded={showExportMenu}
                  aria-haspopup="menu"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 ${
                    exportFeedback
                      ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                      : showExportMenu
                      ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                      : 'bg-white border-[#E4E7EC] text-[#344054] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                  title="将当前对话演练导出为纯文本或 Markdown 复盘文件"
                >
                  {exportFeedback ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      {exportFeedback}
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      导出对话
                      <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
                    </>
                  )}
                </button>

                {showExportMenu && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-1.5 w-64 bg-white border border-[#E4E7EC] rounded-xl shadow-lg p-2 z-30 space-y-1"
                  >
                    <div className="px-2.5 py-1.5 border-b border-[#F1F5F9]">
                      <div className="text-xs font-semibold text-[#111827]">导出当前对话记录</div>
                      <div className="mt-0.5 text-[11px] text-[#64748B] font-mono-num">
                        共 {messages.length} 条记录 · {userTurnCount} 轮互动
                      </div>
                    </div>

                    <label className="flex items-center gap-2 px-2.5 py-2 text-xs text-[#344054] hover:bg-[#F8FAFC] rounded-lg cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={includeCoachNotes}
                        onChange={(e) => setIncludeCoachNotes(e.target.checked)}
                        className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2554C7] focus:ring-[#2554C7]"
                      />
                      <span>附带内心OS与军师逐轮点评</span>
                    </label>

                    <label className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-[#344054] hover:bg-[#F8FAFC] rounded-lg cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={anonymizeExport}
                        onChange={(e) => setAnonymizeExport(e.target.checked)}
                        className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2554C7] focus:ring-[#2554C7]"
                      />
                      <span>匿名脱敏导出（隐藏昵称与城市）</span>
                    </label>

                    <div className="pt-1 border-t border-[#F1F5F9] space-y-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleExportConversation('md')}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left rounded-lg hover:bg-[#EEF3FC] transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileCode2 className="w-4 h-4 text-[#2554C7] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[#111827] group-hover:text-[#1D429E]">
                              导出为 Markdown
                            </div>
                            <div className="text-[11px] text-[#64748B] truncate">
                              含结构标题与五维表格，适合笔记复盘
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono-num text-[#64748B] shrink-0">.md</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleExportConversation('txt')}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left rounded-lg hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-[#475569] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[#111827]">
                              导出为纯文本
                            </div>
                            <div className="text-[11px] text-[#64748B] truncate">
                              排版清爽无语法符号，通用易读
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono-num text-[#64748B] shrink-0">.txt</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Personality Trait Inspector & Live Editor */}
          {isTraitInspectorOpen && (
            <TraitInspectorPanel
              personaName={persona.name}
              activeTraits={activePersonaTraits}
              focusedTraitId={focusedTraitId}
              hasOverride={hasPersonaTraitOverride}
              lastFeedback={lastTraitFeedback}
              onToggleTrait={handleTogglePersonaTrait}
              onResetTraits={handleResetPersonaTraits}
              onClose={() => setIsTraitInspectorOpen(false)}
            />
          )}

          {/* Immersive Scenario Script Atmosphere Strip */}
          {activeScript && (
            <div data-arena-script-strip className="px-3.5 py-2 md:px-5 md:py-2.5 bg-[#F8FAFF] border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs shrink-0">
              <div className="flex items-center gap-x-1.5 text-[#1D429E] min-w-0">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="font-semibold truncate">{activeScript.title}</span>
                <span aria-hidden="true" className="text-[#94A3B8] hidden sm:inline">
                  ·
                </span>
                <span className="text-[#475569] hidden sm:inline truncate">{activeScript.location}</span>
              </div>
              <span className="hidden sm:inline text-[#64748B] truncate max-w-xs" title={activeScript.atmosphere}>
                {activeScript.atmosphere}
              </span>
            </div>
          )}

          {/* Stage 00 Dedicated Three-Phase Preset Drill Flow (环境观察 → 话题启动 → 礼貌撤离) */}
          {drillStarted && isOfflineApproachStage && (
            <OfflineApproachFlowBar
              activePhase={offlineApproachPhase}
              onSelectPhase={(phase) => setOfflineApproachPhase(phase)}
              userGender={userProfile.gender}
              scriptId={activeScriptId}
              contextText={openingContextText}
              primaryGame={persona.favoriteGames[0] || userProfile.favoriteGames[0] || '热门游戏'}
              userTurnCount={userTurnCount}
              latestBodyLanguage={latestOfflineBodyLanguage}
              disabled={isBusy}
              onFillInput={(text) => {
                setInputText(text);
                window.requestAnimationFrame(() => composerInputRef.current?.focus());
              }}
              onSendDirect={(text, targetPhase) => {
                void handleSendMessage({
                  overrideText: text,
                  offlinePhase: targetPhase,
                });
              }}
            />
          )}

          {/* Chat Message Stream or Guided Initialization Panel */}
          <div
            ref={chatStreamRef}
            data-arena-message-stream
            className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3.5 md:px-5 md:py-5 space-y-3.5 md:space-y-4 bg-[#FAFBFD]"
          >
            {(!drillStarted && userTurnCount === 0 && !isGeneratingScenario && !isTriggeringTwist) ||
            (messages.length === 0 && !isGeneratingScenario && !isTriggeringTwist) ? (
              <GuidedInitPanel
                persona={persona}
                stage={stage}
                activeScript={activeScript}
                personasCount={personas.length}
                activeIntelCount={activeIntelCount}
                difficultyBoost={isDifficultyBoosted}
                boostRewardPoints={boostRewardPoints}
                disabled={isBusy}
                onFocusPersonaStep={() => handleFocusGuideStep('persona')}
                onFocusStageStep={() => handleFocusGuideStep('stage')}
                onToggleDifficultyBoost={() => handleTogglePersonaDifficultyBoost(persona.id)}
                onStartConversation={handleStartGuidedDrill}
              />
            ) : (
              <>
                {(() => {
                  let runningTurn = 0;
                  return messages.map((msg) => {
                    if (msg.role === 'system') {
                      if (msg.isRecalledNotice) {
                        return (
                          <div key={msg.id} className="text-center py-0.5">
                            <span className="inline-block text-[11px] text-[#94A3B8] bg-[#F1F5F9]/85 px-2.5 py-0.5 rounded-md">
                              {msg.text}
                            </span>
                          </div>
                        );
                      }

                      if (msg.twistEvent) {
                        return (
                          <div key={msg.id} className="py-1 flex justify-center">
                            <div className="w-full max-w-lg rounded-xl bg-[#FFF9F2] border border-[#FED7AA] px-4 py-3 text-left space-y-1">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C2410C]">
                                <Zap className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  突发事件卡 · {msg.twistEvent.title} · {msg.twistEvent.category}
                                </span>
                              </div>
                              <p className="text-xs text-[#7C2D12] leading-relaxed">
                                {msg.twistEvent.description}
                              </p>
                              <p className="text-[11px] text-[#9A3412] leading-relaxed">
                                考验要点：{msg.twistEvent.challengeGoal}
                              </p>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div key={msg.id} className="text-center py-1">
                          <p className="inline-block text-xs text-[#64748B] bg-[#F1F5F9] px-3.5 py-1.5 rounded-lg max-w-lg leading-relaxed">
                            场景背景：{msg.text}
                          </p>
                        </div>
                      );
                    }

                    const isUser = msg.role === 'user';
                    if (!isUser && msg.isSceneObservation && isOfflineApproachStage) {
                      return (
                        <OfflineSceneObservationCard
                          key={msg.id}
                          personaName={persona.name}
                          avatarUrl={persona.avatarUrl}
                          observationText={msg.text}
                          moodLabel={msg.moodLabel}
                          timestamp={msg.timestamp}
                          onAdvanceToInitiate={
                            offlineApproachPhase === 'observe'
                              ? () => setOfflineApproachPhase('initiate')
                              : undefined
                          }
                        />
                      );
                    }
                    if (isUser) {
                      runningTurn += 1;
                    }
                    const turnSnapshot = runningTurn;
                    const isHighlighted = highlightedMessageId === msg.id;
                    const showAvatar = !isUser && !msg.isBurstContinuation;

                    return (
                      <div
                        key={msg.id}
                        data-chat-msg-id={msg.id}
                        className={`flex flex-col transition-all rounded-xl ${
                          isUser ? 'items-end' : 'items-start'
                        } ${msg.isBurstContinuation ? '-mt-1.5' : ''} ${
                          isHighlighted ? 'ring-2 ring-[#2554C7]/55 bg-[#EEF3FC]/60 p-1.5 -m-1.5' : ''
                        }`}
                      >
                        <div
                          className={`flex items-end gap-2 md:gap-2.5 max-w-[90%] md:max-w-[85%] ${
                            isUser ? 'flex-row-reverse' : 'flex-row'
                          }`}
                        >
                          {!isUser &&
                            (showAvatar ? (
                              <AvatarImage
                                src={persona.avatarUrl}
                                alt={persona.name}
                                fallbackText={persona.name}
                                className="w-8 h-8 rounded-full border border-[#E4E7EC] shrink-0"
                              />
                            ) : (
                              <div className="w-8 shrink-0" aria-hidden="true" />
                            ))}

                          <div className={`flex flex-col gap-1 ${isUser ? 'items-end' : 'items-start'}`}>
                            {msg.replyTo && (
                              <button
                                type="button"
                                onClick={() => handleJumpToMessage(msg.replyTo!.messageId)}
                                className={`max-w-[260px] md:max-w-[320px] text-left px-2.5 py-1.5 rounded-xl border-l-2 text-[11px] leading-snug transition-colors cursor-pointer ${
                                  isUser
                                    ? 'bg-[#EEF3FC] border-[#2554C7] text-[#334155] hover:bg-[#E0EAFA]'
                                    : 'bg-[#F1F5F9] border-[#94A3B8] text-[#475569] hover:bg-[#E2E8F0]'
                                }`}
                                title="点击定位到被引用的原消息"
                              >
                                <span className="font-semibold text-[#1D429E] mr-1">
                                  回复 {msg.replyTo.senderName}：
                                </span>
                                <span className="line-clamp-1">{msg.replyTo.textPreview}</span>
                              </button>
                            )}

                            {msg.messageType === 'sticker' && msg.sticker ? (
                              <StickerBubble sticker={msg.sticker} isUser={isUser} />
                            ) : msg.messageType === 'voice' && msg.voiceNote ? (
                              <VoiceMessageBubble
                                voiceNote={msg.voiceNote}
                                isUser={isUser}
                                speakerGender={isUser ? userProfile.gender : persona.gender}
                                onMarkPlayed={() => handleMarkVoicePlayed(msg.id)}
                              />
                            ) : (
                              <div
                                className={`px-3.5 py-2.5 md:px-4 rounded-2xl text-[15px] md:text-sm leading-relaxed ${
                                  isUser
                                    ? 'bg-[#2554C7] text-white rounded-br-sm'
                                    : 'bg-white text-[#111827] border border-[#E4E7EC] rounded-bl-sm'
                                }`}
                              >
                                {msg.text}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Optional Trait Trigger Feedback, Inner Thought, Read Receipt & Actions */}
                        <div
                          className={`mt-1.5 flex flex-col gap-1 max-w-[85%] ${
                            isUser ? 'items-end' : 'items-start pl-10'
                          }`}
                        >
                          {!isUser && msg.traitFeedback && (
                            <TraitFeedbackBanner
                              feedback={msg.traitFeedback}
                              onInspectTrait={handleOpenTraitInspector}
                            />
                          )}
                          {!isUser && isOfflineApproachStage && msg.offlineBodyLanguage && (
                            <OfflineBodyLanguageCard
                              feedback={msg.offlineBodyLanguage}
                              disabled={isBusy}
                              onFillInput={(text) => {
                                setInputText(text);
                                window.requestAnimationFrame(() => composerInputRef.current?.focus());
                              }}
                              onSendDirect={(text) => {
                                void handleSendMessage(text);
                              }}
                            />
                          )}
                          {!isUser && showInnerThought && msg.innerThought && (
                            <div
                              data-arena-focus-hide
                              className="text-xs text-[#475569] bg-[#F1F5F9] px-3 py-1.5 rounded-lg leading-relaxed"
                            >
                              <span className="font-medium text-[#1D429E]">内心OS：</span>
                              {msg.innerThought}
                            </div>
                          )}
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#94A3B8] font-mono-num">
                            <span>{msg.timestamp}</span>
                            {isUser &&
                              !isOfflineApproachStage &&
                              realisticPacingEnabled &&
                              msg.deliveryStatus && (
                                <span
                                  className={`font-sans ${
                                    msg.deliveryStatus === 'busy_later'
                                      ? 'text-[#B45309] font-medium'
                                      : msg.deliveryStatus === 'read'
                                        ? 'text-[#2554C7]'
                                        : 'text-[#94A3B8]'
                                  }`}
                                >
                                  ·{' '}
                                  {msg.deliveryStatus === 'sent'
                                    ? '已送达'
                                    : msg.deliveryStatus === 'busy_later'
                                      ? '已读 · 暂时在忙'
                                      : '已读'}
                                </span>
                              )}
                            {!isUser && msg.moodLabel && (
                              <span data-arena-focus-hide className="inline-flex items-center gap-2">
                                <span aria-hidden="true">·</span>
                                <span>{msg.moodLabel}</span>
                              </span>
                            )}
                            {!isUser &&
                              showAffinity &&
                              typeof msg.affinityDelta === 'number' &&
                              msg.affinityDelta !== 0 && (
                                <span
                                  data-arena-focus-hide
                                  className="inline-flex items-center gap-2"
                                >
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={
                                      msg.affinityDelta > 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                                    }
                                  >
                                    好感{' '}
                                    {msg.affinityDelta > 0
                                      ? `+${msg.affinityDelta}`
                                      : msg.affinityDelta}
                                  </span>
                                </span>
                              )}
                            <span className="inline-flex items-center gap-2">
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => handleQuoteReplyMessage(msg)}
                                className="inline-flex items-center gap-1 min-h-[36px] md:min-h-0 px-1.5 md:px-0 -my-1.5 md:my-0 text-[#64748B] hover:text-[#2554C7] transition-colors cursor-pointer font-sans"
                                title="引用这条消息进行针对性回复"
                              >
                                <CornerUpLeft className="w-3.5 h-3.5 md:w-3 md:h-3" />
                                回复
                              </button>
                            </span>
                            <span data-arena-focus-hide className="inline-flex items-center gap-2">
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => handleAnnotateMessage(msg, turnSnapshot)}
                                className="inline-flex items-center gap-1 min-h-[36px] md:min-h-0 px-1.5 md:px-0 -my-1.5 md:my-0 text-[#64748B] hover:text-[#2554C7] transition-colors cursor-pointer font-sans"
                                title="引用该句记入演练笔记"
                              >
                                <NotebookPen className="w-3.5 h-3.5 md:w-3 md:h-3" />
                                批注
                              </button>
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  });
                })()}
              </>
            )}

            {(isSending || isBurstTyping) && (
              <div className="flex items-center gap-2.5 text-xs text-[#64748B] pl-1">
                <Loader2 className="w-4 h-4 animate-spin text-[#2554C7]" />
                <span>
                  {typingHintText
                    ? typingHintText
                    : isOfflineApproachStage
                      ? `${persona.name} 正在现场回应，狗头军师同步评估肢体与分寸中...`
                      : isBurstTyping
                        ? `${persona.name} 正在连发消息...`
                        : `${persona.name} 正在输入回复，狗头军师同步复盘中...`}
                </span>
              </div>
            )}

            {busyPauseState && !isSending && !isBurstTyping && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
                <div className="flex items-center gap-2 min-w-0">
                  <Clock className="w-4 h-4 text-[#D97706] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-medium truncate">
                      {persona.name} 已读 · {busyPauseState.reason}（约{' '}
                      <span className="font-mono-num">{busyPauseState.remainingSec}s</span> 后回复）
                    </div>
                    <div className="text-[11px] text-[#B45309]">
                      可稳住静候，也可直接发消息测试「已读未回时追发」的真实反应
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => skipBusyPauseRef.current?.()}
                  className="px-2.5 py-1 text-[11px] font-semibold text-[#92400E] bg-white hover:bg-[#FEF3C7] border border-[#F59E0B]/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  跳过等待
                </button>
              </div>
            )}

            {isGeneratingScenario && (
              <div className="flex items-center gap-2.5 text-xs text-[#1D429E] pl-1">
                <Loader2 className="w-4 h-4 animate-spin text-[#2554C7]" />
                <span>
                  {scenarioLoadingMode === 'blindbox'
                    ? '正在随机抽取全新异性同好盲盒与专属开场...'
                    : activeScript
                      ? `正在为「${activeScript.shortTitle}」随机生成全新开场白...`
                      : `正在为 ${persona.name} 随机生成新的突发开场...`}
                </span>
              </div>
            )}

            {isTriggeringTwist && (
              <div className="flex items-center gap-2.5 text-xs text-[#C2410C] pl-1">
                <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" />
                <span>正在抽取随机突发事件卡，对方情绪与节奏发生变化...</span>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Toggleable Compact Smart Icebreaker Drawer (cold-start turn 0 only) */}
          {drillStarted && userTurnCount === 0 && !isGeneratingScenario && isIcebreakerOpen && (
            <SmartIcebreakerPanel
              persona={persona}
              suggestions={icebreakerSuggestions}
              usedIntelTopics={icebreakerIntelTopics}
              totalIntelCount={intelItems.length}
              isLoading={isLoadingIcebreakers}
              error={icebreakerError}
              disabled={isBusy}
              isOfflineApproach={isOfflineApproachStage}
              onClose={() => setIsIcebreakerOpen(false)}
              onRefresh={() => void fetchSmartIcebreakers({ forceRefresh: true })}
              onFillInput={handleFillIcebreaker}
              onSendDirect={(text) => {
                setIsIcebreakerOpen(false);
                void handleSendMessage(text);
              }}
              onOpenIntelView={onOpenIntelView}
              onSwitchToFastEngine={() => {
                onSwitchToFastEngine();
                setIcebreakerError(null);
              }}
            />
          )}

          {/* Stage 00 Exclusive: Awkwardness Rescue Logic Branch Drawer */}
          {isOfflineApproachStage && isAwkwardRescueOpen && (
            <AwkwardRescueDrawer
              latestFeedback={latestOfflineBodyLanguage}
              disabled={isBusy}
              onClose={() => setIsAwkwardRescueOpen(false)}
              onFillInput={(text) => {
                setInputText(text);
                setIsAwkwardRescueOpen(false);
                window.requestAnimationFrame(() => composerInputRef.current?.focus());
              }}
              onSendDirect={(text) => {
                setIsAwkwardRescueOpen(false);
                void handleSendMessage(text);
              }}
            />
          )}

          {/* Optional Assist Drawer (goutoujunshi 实战话术编排器) */}
          {assistResult && (
            <div className="px-3.5 py-3 md:px-5 md:py-3.5 bg-[#F8FAFF] border-t border-[#DBEAFE] space-y-2.5 shrink-0 max-h-[42%] overflow-y-auto">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-medium text-[#1D429E]">
                  军师本轮主策略：{assistResult.primaryStrategy}
                </div>
                <button
                  type="button"
                  onClick={() => setAssistResult(null)}
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 -mr-2 md:mr-0 text-[#64748B] hover:text-[#111827] cursor-pointer"
                  aria-label="关闭灵感提示"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {assistResult.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setInputText(opt.text);
                      setAssistResult(null);
                    }}
                    className="min-h-[44px] text-left p-3 md:p-2.5 bg-white border border-[#E4E7EC] hover:border-[#2554C7] rounded-xl md:rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-[#2554C7]">
                      {opt.style}版 · 点击填入修改
                    </div>
                    <p className="mt-1 text-xs text-[#111827] leading-relaxed">{opt.text}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {chatError && (
            <div className="px-3.5 py-2.5 md:px-5 bg-[#FEF2F2] border-t border-[#FECACA] text-xs text-[#991B1B] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span>{chatError}</span>
              <button
                type="button"
                onClick={() => {
                  onSwitchToFastEngine();
                  setChatError(null);
                }}
                className="px-3 min-h-[44px] md:min-h-0 md:py-1 bg-white border border-[#FCA5A5] text-[#991B1B] hover:bg-[#FEE2E2] rounded-lg md:rounded-md font-medium whitespace-nowrap cursor-pointer"
              >
                切换备用通道
              </button>
            </div>
          )}

          {/* Desktop Tone Style Selector Strip */}
          <div data-arena-tone-strip className="hidden md:flex px-4 py-2 bg-[#FAFBFD] border-t border-[#E4E7EC] flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#526071] whitespace-nowrap shrink-0 mr-0.5">
                <SlidersHorizontal className="w-3 h-3 text-[#2554C7]" />
                语调风格
              </span>
              {TONE_STYLE_OPTIONS.map((opt) => {
                const active = toneStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setToneStyle(opt.id)}
                    title={opt.shortDesc}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                        : 'bg-white border-[#E4E7EC] text-[#526071] hover:border-[#CBD5E1] hover:text-[#111827]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <span
              className="text-[11px] text-[#64748B] truncate max-w-[230px]"
              title={activeToneOption.shortDesc}
            >
              {activeToneOption.shortDesc}
            </span>
          </div>

          {/* Optional Sticker Picker Popover */}
          {isStickerPickerOpen && (
            <StickerPickerPopover
              disabled={isBusy}
              onClose={() => setIsStickerPickerOpen(false)}
              onSelect={(sticker) => {
                void handleSendMessage({ sticker });
              }}
            />
          )}

          {/* Composer Footer (Single compact bar on mobile, full toolbar on desktop) */}
          <div data-arena-composer-footer className="px-2.5 py-2 md:p-4 bg-white border-t border-[#E4E7EC] space-y-2 md:space-y-2.5 shrink-0">
            {/* Active Quote-Reply Preview Strip */}
            {replyTarget && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#F1F5F9] border-l-2 border-[#2554C7] text-xs">
                <div className="min-w-0 truncate text-[#334155]">
                  <span className="font-semibold text-[#1D429E] mr-1">
                    回复 {replyTarget.senderName}：
                  </span>
                  <span>{replyTarget.textPreview}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyTarget(null)}
                  className="p-0.5 text-[#64748B] hover:text-[#111827] shrink-0 cursor-pointer"
                  aria-label="取消引用回复"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Active Voice-Message Composer Banner */}
            {isVoiceComposerMode && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#EEF3FC] border border-[#C7D8F8] text-xs text-[#1D429E]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Mic className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    模拟语音条模式：输入文字后将作为带波形与朗读的语音气泡发送
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsVoiceComposerMode(false)}
                  className="px-1.5 py-0.5 text-[11px] font-medium hover:underline shrink-0 cursor-pointer"
                >
                  切回文字
                </button>
              </div>
            )}

            <div data-arena-composer-toolbar className="hidden md:flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {drillStarted && userTurnCount === 0 && !isGeneratingScenario && (
                  <button
                    type="button"
                    onClick={handleToggleIcebreakerDrawer}
                    disabled={isBusy}
                    aria-expanded={isIcebreakerOpen}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                      isIcebreakerOpen
                        ? 'bg-[#2554C7] border-[#2554C7] text-white'
                        : 'bg-[#F8FAFF] border-[#C7D8F8] text-[#1D429E] hover:bg-[#EEF3FC] hover:border-[#2554C7]'
                    }`}
                    title={isIcebreakerOpen ? '收起智能破冰语抽屉' : '展开 3 条个性化游戏破冰语'}
                  >
                    {isLoadingIcebreakers ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Gamepad2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isOfflineApproachStage ? '现场开场白' : '破冰语'}
                      {icebreakerSuggestions.length > 0 && (
                        <span className={`ml-1 font-mono-num text-[11px] ${isIcebreakerOpen ? 'text-white/85' : 'text-[#2554C7]'}`}>
                          ({icebreakerSuggestions.length})
                        </span>
                      )}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsIcebreakerOpen(false);
                    void handleRequestAssist();
                  }}
                  disabled={isAssisting || isBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D429E] bg-[#EEF3FC] hover:bg-[#E0EAFA] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isAssisting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Lightbulb className="w-3.5 h-3.5" />
                  )}
                  军师代拟灵感
                </button>

                <button
                  type="button"
                  onClick={() => void handleTriggerRandomEvent()}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#C2410C] bg-[#FFF5EB] hover:bg-[#FFEDD5] border border-[#FED7AA] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  title="立即向当前聊天注入一张随机突发事件考验卡"
                >
                  {isTriggeringTwist ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Zap className="w-3.5 h-3.5" />
                  )}
                  抽突发事件卡
                </button>

                <button
                  type="button"
                  onClick={() => setAutoTwistEnabled((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    autoTwistEnabled
                      ? 'bg-[#F8FAFC] border-[#CBD5E1] text-[#1E293B]'
                      : 'bg-white border-[#E4E7EC] text-[#64748B]'
                  }`}
                  title="开启后会在对话第 3、6 轮自动触发随机突发状况"
                >
                  自动突发：{autoTwistEnabled ? '开' : '关'}
                </button>

                {isOfflineApproachStage ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsIcebreakerOpen(false);
                      setIsAwkwardRescueOpen((v) => !v);
                    }}
                    aria-expanded={isAwkwardRescueOpen}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      isAwkwardRescueOpen
                        ? 'bg-[#B45309] border-[#B45309] text-white'
                        : 'bg-[#FFFBF5] border-[#F3DFC1] text-[#92400E] hover:bg-[#FFF3E0] hover:border-[#B45309]'
                    }`}
                    title="遇到冷场、加微信犹豫或被婉拒时，一键展开现场肢体配合与解围分支"
                  >
                    <LifeBuoy className="w-3.5 h-3.5" />
                    尴尬救急
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setRealisticPacingEnabled((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      realisticPacingEnabled
                        ? 'bg-[#EEF3FC] border-[#C7D8F8] text-[#1D429E]'
                        : 'bg-white border-[#E4E7EC] text-[#64748B]'
                    }`}
                    title="开启后模拟分段气泡连发、撤回重发、已读状态与偶尔忙完再回节奏"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    真实节奏：{realisticPacingEnabled ? '开' : '关'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleResetDrill}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#526071] hover:text-[#111827] hover:bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  重置本轮
                </button>
              </div>

              <div className="flex items-center gap-2">
                {debriefModal && !showDebriefModal && (
                  <button
                    type="button"
                    onClick={() => setShowDebriefModal(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1D429E] bg-[#EEF3FC] hover:bg-[#E0EAFA] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    查看深度复盘
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleGenerateDebrief({ triggerReason: 'manual' })}
                  disabled={userTurnCount < 1 || isDebriefing || isBusy}
                  title={`每满 ${ROUND_TARGET_TURNS} 轮将自动弹出深度复盘，也可随时手动结束并生成`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#344054] border border-[#D0D5DD] hover:border-[#2554C7] hover:text-[#2554C7] hover:bg-[#F8FAFF] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isDebriefing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileCheck2 className="w-3.5 h-3.5" />
                  )}
                  <span>
                    完成本轮 · 深度复盘
                    <span className="ml-1 font-mono-num text-[11px] text-[#64748B]">
                      ({Math.min(userTurnCount, ROUND_TARGET_TURNS)}/{ROUND_TARGET_TURNS})
                    </span>
                  </span>
                </button>
              </div>
            </div>

            <div className="flex items-end gap-1.5 md:gap-2">
              {/* Mobile-only compact inline quick-tool buttons (replaces the bulky 5-button strip) */}
              {drillStarted && userTurnCount === 0 && !isGeneratingScenario && (
                <button
                  type="button"
                  data-arena-mobile-aux-btn
                  onClick={handleToggleIcebreakerDrawer}
                  disabled={isBusy}
                  aria-expanded={isIcebreakerOpen}
                  className={`md:hidden relative inline-flex items-center justify-center w-10 h-11 rounded-xl border shrink-0 cursor-pointer disabled:opacity-50 ${
                    isIcebreakerOpen
                      ? 'bg-[#2554C7] border-[#2554C7] text-white'
                      : 'bg-[#F8FAFF] border-[#C7D8F8] text-[#1D429E] active:bg-[#EEF3FC]'
                  }`}
                  aria-label={isIcebreakerOpen ? '收起智能破冰语' : '打开智能破冰语'}
                  title="智能破冰语"
                >
                  {isLoadingIcebreakers ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Gamepad2 className="w-4 h-4" />
                  )}
                  {!isIcebreakerOpen && icebreakerSuggestions.length > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#2554C7]" />
                  )}
                </button>
              )}
              <button
                type="button"
                data-arena-mobile-aux-btn
                onClick={() => {
                  setIsIcebreakerOpen(false);
                  void handleRequestAssist();
                }}
                disabled={isAssisting || isBusy}
                className="md:hidden inline-flex items-center justify-center w-10 h-11 rounded-xl bg-[#EEF3FC] text-[#1D429E] active:bg-[#DCE7FA] disabled:opacity-50 shrink-0 cursor-pointer"
                aria-label="军师代拟灵感"
                title="军师代拟灵感"
              >
                {isAssisting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Lightbulb className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                data-arena-mobile-aux-btn
                onClick={() => setShowMobileToolsSheet(true)}
                className={`md:hidden relative inline-flex items-center justify-center w-10 h-11 rounded-xl border shrink-0 cursor-pointer ${
                  toneStyle !== 'default' || activeTwist
                    ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                    : 'bg-[#F8FAFC] border-[#E4E7EC] text-[#475569] active:bg-[#EEF2F6]'
                }`}
                aria-label="打开演练工具箱（突发、复盘、语调、导出）"
                title="演练工具箱"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>

              {/* Stage 00: Mobile Awkward Rescue button; Stages 01-05: WeChat Sticker & Voice Note buttons */}
              {isOfflineApproachStage ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsIcebreakerOpen(false);
                    setIsAwkwardRescueOpen((v) => !v);
                  }}
                  disabled={isBusy}
                  aria-expanded={isAwkwardRescueOpen}
                  className={`md:hidden inline-flex items-center justify-center w-10 h-11 rounded-xl border shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                    isAwkwardRescueOpen
                      ? 'bg-[#B45309] border-[#B45309] text-white'
                      : 'bg-[#FFFBF5] border-[#F3DFC1] text-[#92400E] active:bg-[#FFF3E0]'
                  }`}
                  aria-label="打开尴尬救急应对分支"
                  title="尴尬救急"
                >
                  <LifeBuoy className="w-4 h-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setIsStickerPickerOpen((v) => !v)}
                    disabled={isBusy}
                    className={`inline-flex items-center justify-center w-10 h-11 md:w-10 md:h-[44px] rounded-xl md:rounded-lg border shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                      isStickerPickerOpen
                        ? 'bg-[#2554C7] border-[#2554C7] text-white'
                        : 'bg-[#F8FAFC] border-[#E4E7EC] text-[#475569] hover:text-[#1D429E] hover:border-[#C7D8F8] hover:bg-[#EEF3FC]'
                    }`}
                    aria-label="打开表情包面板"
                    title="发送表情包"
                  >
                    <Smile className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsVoiceComposerMode((v) => !v);
                      setIsStickerPickerOpen(false);
                      window.requestAnimationFrame(() => composerInputRef.current?.focus());
                    }}
                    disabled={isBusy}
                    className={`inline-flex items-center justify-center w-10 h-11 md:w-10 md:h-[44px] rounded-xl md:rounded-lg border shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                      isVoiceComposerMode
                        ? 'bg-[#2554C7] border-[#2554C7] text-white'
                        : 'bg-[#F8FAFC] border-[#E4E7EC] text-[#475569] hover:text-[#1D429E] hover:border-[#C7D8F8] hover:bg-[#EEF3FC]'
                    }`}
                    aria-label={isVoiceComposerMode ? '关闭模拟语音条模式' : '切换为模拟语音条发送'}
                    title={isVoiceComposerMode ? '当前为模拟语音条模式（点击切回文字）' : '发送模拟语音条'}
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                </>
              )}

              <textarea
                ref={composerInputRef}
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder={
                  isOfflineApproachStage
                    ? activeTwist
                      ? `面对现场突发「${activeTwist.title}」，你准备怎么自然应对...`
                      : `输入你在现场准备对 ${persona.name} 自然说出的话（留意上方肢体信号与距离感）...`
                    : isVoiceComposerMode
                      ? `输入要发给 ${persona.name} 的模拟语音内容...`
                      : busyPauseState
                        ? `${persona.name} 暂时在忙，可静候或输入追发测试反应...`
                        : replyTarget
                          ? `针对「${replyTarget.textPreview}」回复 ${persona.name}...`
                          : activeTwist
                            ? `应对「${activeTwist.title}」，回复 ${persona.name}...`
                            : `回复 ${persona.name}...`
                }
                className="flex-1 min-h-[44px] max-h-[96px] md:min-h-[56px] md:max-h-[108px] px-3 py-2.5 text-[15px] md:text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-xl md:rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2554C7] focus:bg-white resize-none leading-snug"
              />
              <button
                type="button"
                onClick={() => void handleSendMessage()}
                disabled={isBusy || !inputText.trim()}
                className="inline-flex items-center justify-center gap-1 md:gap-1.5 px-3.5 md:px-5 min-w-[60px] md:min-w-[72px] h-11 md:min-h-[44px] text-sm font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] active:bg-[#193A8E] disabled:bg-[#94A3B8] rounded-xl md:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                {!isOfflineApproachStage && isVoiceComposerMode ? (
                  <Mic className="w-4 h-4" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">
                  {isOfflineApproachStage
                    ? '说出'
                    : isVoiceComposerMode
                      ? '发语音'
                      : '发送'}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* SIDEBAR ZONE: Goutoujunshi Real-Time Coach Deck & Practice Notes (Auto-reflows below chat on tablet, tabbed on mobile, 5fr sidebar on desktop) */}
        <aside
          className={`arena-sidebar-deck ${
            mobileTab !== 'chat' ? 'flex' : 'hidden'
          } md:flex flex-1 min-h-0 bg-white md:border md:border-[#E4E7EC] md:rounded-xl overflow-y-auto flex-col`}
        >
          <div className="hidden md:block px-4 lg:px-5 py-3.5 border-b border-[#E4E7EC] space-y-2 sticky top-0 bg-white/95 backdrop-blur-xs z-10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 bg-[#F1F5F9] rounded-lg">
                <button
                  type="button"
                  onClick={() => setActiveRightTab('coach')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activeRightTab === 'coach'
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#526071] hover:text-[#111827]'
                  }`}
                >
                  狗头军师分析台
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRightTab('notes')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activeRightTab === 'notes'
                      ? 'bg-white text-[#2554C7] shadow-xs'
                      : 'text-[#526071] hover:text-[#111827]'
                  }`}
                >
                  <NotebookPen className="w-3.5 h-3.5" />
                  <span>演练笔记</span>
                  {sessionNotes.length > 0 && (
                    <span className="font-mono-num text-[11px] text-[#2554C7]">
                      ({sessionNotes.length})
                    </span>
                  )}
                </button>
              </div>

              {activeRightTab === 'coach' && latestCoach && (
                <div className="shrink-0">
                  {(() => {
                    const meta = reciprocityMeta(latestCoach.reciprocitySignal);
                    const Icon = meta.Icon;
                    return (
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium ${meta.bgColor} ${meta.borderColor} ${meta.textColor}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {latestCoach.reciprocitySignal}
                      </span>
                    );
                  })()}
                </div>
              )}
            </div>
            <p className="text-xs text-[#64748B]">
              {activeRightTab === 'coach'
                ? '基于 goutoujunshi Skill · 实时拆解情绪、事实与推进节奏'
                : '随时记录个人心得、对方心理反馈预判或复盘批注，自动关联至复盘报告'}
            </p>
          </div>

          <div className="p-3.5 md:p-5 space-y-4 md:space-y-5 flex-1">
            {activeRightTab === 'notes' ? (
              <PracticeNotesPanel
                notes={sessionNotes}
                currentTurnCount={userTurnCount}
                personaName={persona.name}
                quotedDraft={quotedNoteDraft}
                onClearQuotedDraft={() => setQuotedNoteDraft(null)}
                onAddNote={handleAddNote}
                onUpdateNote={handleUpdateNote}
                onDeleteNote={handleDeleteNote}
                onClearAllNotes={() => {
                  setSessionNotes([]);
                  setQuotedNoteDraft(null);
                }}
              />
            ) : (
              <>
            {activeTwist && (
              <div className="p-3.5 rounded-lg bg-[#FFF9F2] border border-[#FED7AA] space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C2410C]">
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span>当前待应对突发考验：{activeTwist.title}</span>
                </div>
                <p className="text-xs text-[#9A3412] leading-relaxed">
                  {activeTwist.challengeGoal}
                </p>
                <p className="text-[11px] text-[#B45309]">
                  发出你的下一条回复后，狗头军师将重点评估你的临场化解能力。
                </p>
              </div>
            )}

            {/* Real-Time Stage Advancement Guide & Love Journey Position */}
            <StageAdvancementGuide
              currentStage={stage}
              disabled={isBusy}
              onSelectStage={handleChangeStage}
            />

            {/* Responsive Grid: Side-by-side on Tablet (md), stacked on Mobile & Desktop Sidebar */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-3.5 md:gap-4">
              {/* Live 5-Dimension Communication Radar Chart */}
              <PerformanceRadarChart
                latestScores={latestCoach?.dimensionScores ?? null}
                historyScores={sessionDimensionHistory}
              />

              {/* Live Focus & Anxiety Rhythm Monitor */}
              <ConversationRhythmPanel messages={messages} draftText={inputText} />
            </div>

            {!latestCoach ? (
              /* Pre-turn Briefing: Persona Insights + Loaded Goutoujunshi Focus */
              <div className="space-y-5">
                {isDifficultyBoosted && (
                  <div className="p-3.5 rounded-lg bg-[#FFF8F3] border border-[#FDBA74] space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C2410C]">
                      <Flame className="w-3.5 h-3.5 shrink-0" />
                      <span>难度增强已开启 · 高防御实战模拟</span>
                    </div>
                    <p className="text-xs text-[#7C2D12] leading-relaxed">
                      {persona.name} 当前戒备心更高、对敷衍和套路会直接冷处理。坚持 ≥3 轮且最终好感度 ≥60 通关，可额外赢取 +{boostRewardPoints} 成就荣誉分。
                    </p>
                  </div>
                )}

                {activeScript && (
                  <div className="p-3.5 rounded-lg bg-[#F8FAFF] border border-[#DBEAFE] space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1D429E]">
                      <Clapperboard className="w-3.5 h-3.5 shrink-0" />
                      <span>情景剧本演练重点：{activeScript.title}</span>
                    </div>
                    <p className="text-xs text-[#334155] leading-relaxed">
                      {activeScript.coachingTip}
                    </p>
                  </div>
                )}

                <div>
                  <h3 className="text-xs font-semibold text-[#2554C7]">本阶段军师训练要点</h3>
                  <p className="mt-1.5 text-sm text-[#1F2937] leading-relaxed">
                    {stage.goutoujunshiFocus}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#F1F5F9]">
                  <h3 className="text-xs font-semibold text-[#111827] mb-2">
                    对方档案观察（{persona.name} · {persona.difficulty}）
                  </h3>
                  <div className="mb-3">
                    <PersonalityTraitIconStrip
                      traits={activePersonaTraits}
                      activeFeedback={lastTraitFeedback}
                      variant="card"
                      onSelectTrait={handleOpenTraitInspector}
                    />
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    {persona.personalitySummary}
                  </p>
                  <p className="mt-2 text-xs text-[#475569] leading-relaxed">
                    沟通节奏：{persona.communicationStyle}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#F1F5F9]">
                  <div>
                    <h4 className="text-xs font-semibold text-[#15803D] mb-1.5">加分信号</h4>
                    <ul className="space-y-1 text-xs text-[#475569]">
                      {persona.turnOns.map((item, idx) => (
                        <li key={idx}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-[#D95D39] mb-1.5">高频雷区</h4>
                    <ul className="space-y-1 text-xs text-[#475569]">
                      {persona.turnOffs.map((item, idx) => (
                        <li key={idx}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#F1F5F9]">
                  <h3 className="text-xs font-semibold text-[#526071] mb-2 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    当前已挂载的基础学习包
                  </h3>
                  <ul className="space-y-1 text-xs text-[#475569] font-mono-num">
                    {Array.from(new Set([...stage.recommendedSkillFiles, ...pinnedSkillPaths])).map(
                      (file, idx) => (
                        <li key={idx} className="truncate">
                          · {file}
                        </li>
                      )
                    )}
                  </ul>
                  <p className="mt-3 text-xs text-[#64748B] leading-relaxed">
                    发出你的第一条回复后，这里将即时呈现：一句亮点、优先修正卡点、事实/推测拆分、五维评分及三版更优替代表达。
                  </p>
                </div>
              </div>
            ) : (
              /* Live Post-Turn Goutoujunshi Analysis */
              <div className="space-y-5">
                {/* 1. Empathy Check + Highlight & Main Fix */}
                <div className="space-y-3">
                  <p className="text-sm text-[#1F2937] leading-relaxed">
                    {latestCoach.empathyCheck}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-3 pt-2">
                    <div className="p-3.5 rounded-lg bg-[#F0FDF4] border border-[#DCFCE7]">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                        <TrendingUp className="w-3.5 h-3.5" />
                        本句亮点
                      </div>
                      <p className="mt-1 text-xs text-[#166534] leading-relaxed">
                        {latestCoach.highlight}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-lg bg-[#FFF5F2] border border-[#FED7AA]">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C2410C]">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        最值得改的一个点
                      </div>
                      <p className="mt-1 text-xs text-[#9A3412] leading-relaxed">
                        {latestCoach.mainFix}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 2. Facts vs Assumptions vs Unknowns */}
                <div className="pt-4 border-t border-[#F1F5F9]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <h3 className="text-xs font-semibold text-[#111827]">
                      事实与推测拆分（避免盲目脑补）
                    </h3>
                    <div className="flex items-center gap-1 p-0.5 bg-[#F1F5F9] rounded-md">
                      {(
                        [
                          { id: 'facts', label: '已知事实' },
                          { id: 'inference', label: '合理推测' },
                          { id: 'unknowns', label: '关键未知' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveFactTab(tab.id)}
                          className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                            activeFactTab === tab.id
                              ? 'bg-white text-[#111827] shadow-xs'
                              : 'text-[#64748B] hover:text-[#111827]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <ul className="space-y-1.5 text-xs text-[#475569] leading-relaxed">
                    {(activeFactTab === 'facts'
                      ? latestCoach.factsVsAssumptions.knownFacts
                      : activeFactTab === 'inference'
                      ? latestCoach.factsVsAssumptions.reasonableInference
                      : latestCoach.factsVsAssumptions.keyUnknowns
                    ).map((line, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-[#2554C7]">•</span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 4. Three Calibrated Better Replies */}
                {latestCoach.betterReplyOptions.length > 0 && (
                  <div className="pt-4 border-t border-[#F1F5F9]">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <h3 className="text-xs font-semibold text-[#111827]">
                        更优示范表达对比
                      </h3>
                      <div className="flex items-center gap-1 p-0.5 bg-[#F1F5F9] rounded-md">
                        {latestCoach.betterReplyOptions.map((opt) => (
                          <button
                            key={opt.style}
                            type="button"
                            onClick={() => setActiveOptionStyle(opt.style)}
                            className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                              activeOptionStyle === opt.style
                                ? 'bg-white text-[#2554C7] shadow-xs'
                                : 'text-[#64748B] hover:text-[#111827]'
                            }`}
                          >
                            {opt.style}
                          </button>
                        ))}
                      </div>
                    </div>

                    {selectedBetterOption && (
                      <div className="p-3.5 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC] space-y-2">
                        <p className="text-sm text-[#111827] font-medium leading-relaxed">
                          “{selectedBetterOption.text}”
                        </p>
                        <p className="text-xs text-[#475569] leading-relaxed">
                          <span className="font-medium text-[#111827]">为什么有效：</span>
                          {selectedBetterOption.whyItWorks}
                        </p>
                        <p className="text-xs text-[#64748B] leading-relaxed">
                          <span className="font-medium text-[#344054]">后续分支：</span>
                          {selectedBetterOption.riskAndBranch}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* 5. Next Turn Advice & Citations */}
                <div className="pt-4 border-t border-[#F1F5F9] space-y-2.5">
                  <div>
                    <h3 className="text-xs font-semibold text-[#2554C7]">下一句行动建议</h3>
                    <p className="mt-1 text-xs text-[#334155] leading-relaxed">
                      {latestCoach.nextWindowAdvice}
                    </p>
                  </div>

                  <div className="text-[11px] text-[#64748B] pt-2 border-t border-[#F1F5F9] space-y-1">
                    <div>
                      调用基础包：{latestCoach.citedSkillDocs.join(' · ') || 'SKILL.md'}
                    </div>
                    {latestCoach.citedIntelTopics.length > 0 && (
                      <div>
                        融合联网情报：{latestCoach.citedIntelTopics.join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Modal 1: Create Custom Gamer Persona */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E4E7EC] rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
              <h3 className="text-base font-semibold text-[#111827]">
                创建自定义模拟{targetRoleLabel}对象
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="text-[#64748B] hover:text-[#111827] cursor-pointer"
                aria-label="关闭窗口"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomPersona} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-[#344054]">对方称呼 / 代号</span>
                  <input
                    required
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder={isFemaleUser ? '例如：程宇、阿辰' : '例如：小舟、阿宁'}
                    className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#344054]">年龄</span>
                  <input
                    type="number"
                    min={18}
                    max={45}
                    value={customAge}
                    onChange={(e) => setCustomAge(Number(e.target.value) || 25)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono-num bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-[#344054]">职业</span>
                  <input
                    type="text"
                    value={customOccupation}
                    onChange={(e) => setCustomOccupation(e.target.value)}
                    placeholder={isFemaleUser ? '例如：算法工程师、建筑师' : '例如：插画设计师、高中老师'}
                    className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#344054]">MBTI</span>
                  <input
                    type="text"
                    value={customMbti}
                    onChange={(e) => setCustomMbti(e.target.value.toUpperCase())}
                    placeholder="INFP"
                    className="mt-1 w-full px-3 py-2 text-sm font-mono-num bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#344054]">
                  {targetPronoun}喜欢的游戏（逗号分隔，默认匹配你常玩的游戏）
                </span>
                <input
                  type="text"
                  value={customGames}
                  onChange={(e) => setCustomGames(e.target.value)}
                  placeholder="例如：怪物猎人、双人成行、星露谷"
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
                />
              </label>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#344054]">性格标签（选 1～3 个）</span>
                  <span className="text-[11px] font-mono-num text-[#64748B]">
                    已选 {customTraits.length}/3
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {PERSONALITY_TRAITS.map((trait) => {
                    const selected = customTraits.includes(trait.id);
                    const atLimit = !selected && customTraits.length >= 3;
                    return (
                      <button
                        key={trait.id}
                        type="button"
                        disabled={atLimit}
                        onClick={() => {
                          setCustomTraits((prev) =>
                            prev.includes(trait.id)
                              ? prev.length > 1
                                ? prev.filter((id) => id !== trait.id)
                                : prev
                              : prev.length < 3
                                ? [...prev, trait.id]
                                : prev
                          );
                        }}
                        title={trait.shortDesc}
                        className={`flex items-center gap-2 p-1.5 text-left rounded-lg border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          selected
                            ? `${trait.bgClass} ${trait.borderClass} ${trait.textClass}`
                            : 'bg-[#F7F8FA] border-[#E4E7EC] text-[#475569] hover:bg-white hover:border-[#CBD5E1]'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-md border inline-flex items-center justify-center shrink-0 ${
                            selected
                              ? trait.iconBoxClass
                              : 'bg-white border-[#E2E8F0] text-[#64748B]'
                          }`}
                        >
                          <TraitVisualIcon iconKey={trait.iconKey} className="w-3.5 h-3.5 shrink-0" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">{trait.label}</div>
                          <div
                            className={`text-[10px] truncate ${
                              selected ? trait.subtextClass : 'text-[#64748B]'
                            }`}
                          >
                            {trait.shortDesc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#344054]">性格特点与互动难点</span>
                <textarea
                  rows={2}
                  value={customStyle}
                  onChange={(e) => setCustomStyle(e.target.value)}
                  placeholder={
                    isFemaleUser
                      ? '例如：平时工作忙回复偏简短，偏理性慢热，不擅长主动表达情绪'
                      : '例如：说话偏简短慢热，喜欢安静看剧情，不太爱接冷笑话'
                  }
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white resize-none"
                />
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCustomModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-lg cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] rounded-lg cursor-pointer"
                >
                  创建并开始演练
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet 1: Persona, Stage & Scenario Script Switcher */}
      {showMobileSetupSheet && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-black/45 backdrop-blur-[2px] flex items-end"
          onClick={() => setShowMobileSetupSheet(false)}
        >
          <div
            className="w-full max-h-[85dvh] bg-white rounded-t-3xl flex flex-col overflow-hidden pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-2.5 pb-2 px-4 border-b border-[#F1F5F9] shrink-0">
              <div className="w-10 h-1 bg-[#CBD5E1] rounded-full mx-auto mb-2.5" />
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#111827]">切换演练对象与剧本</h3>
                <button
                  type="button"
                  onClick={() => setShowMobileSetupSheet(false)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#64748B] active:bg-[#F1F5F9] cursor-pointer"
                  aria-label="关闭切换面板"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {/* Gender Edition */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#526071]">演练版本</div>
                <div className="grid grid-cols-2 gap-2 p-1 bg-[#F1F5F9] rounded-xl">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      if (userProfile.gender !== 'male') {
                        setActiveScriptId(null);
                        onSwitchGender('male');
                      }
                    }}
                    className={`min-h-[44px] text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                      !isFemaleUser ? 'bg-white text-[#1D429E] shadow-xs' : 'text-[#526071]'
                    }`}
                  >
                    男生版（女性对象）
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      if (userProfile.gender !== 'female') {
                        setActiveScriptId(null);
                        onSwitchGender('female');
                      }
                    }}
                    className={`min-h-[44px] text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                      isFemaleUser ? 'bg-white text-[#1D429E] shadow-xs' : 'text-[#526071]'
                    }`}
                  >
                    女生版（男性对象）
                  </button>
                </div>
              </div>

              {/* Persona Grid */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#526071]">
                    选择{targetRoleLabel}对象
                  </span>
                  {hiddenPresetCount > 0 && (
                    <button
                      type="button"
                      onClick={onRestoreAllPresets}
                      className="min-h-[44px] px-2 inline-flex items-center text-xs font-medium text-[#2554C7] cursor-pointer"
                    >
                      恢复默认对象
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {personas.map((p) => {
                    const isSelected = p.id === persona.id;
                    const isPersonaBoosted = Boolean(difficultyBoostMap[p.id]);
                    const isBoostLocked = isSelected && userTurnCount > 0;
                    const canDelete = personas.length > 1;
                    return (
                      <div
                        key={p.id}
                        className={`flex flex-col rounded-xl border transition-colors overflow-hidden ${
                          isSelected
                            ? isPersonaBoosted
                              ? 'bg-[#FFF8F3] border-[#EA580C] text-[#9A3412]'
                              : 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                            : 'bg-white border-[#E4E7EC] text-[#344054]'
                        }`}
                      >
                        <div className="flex items-center">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectPersona(p.id);
                              setShowMobileSetupSheet(false);
                            }}
                            className="flex-1 min-w-0 min-h-[48px] flex items-center gap-2 px-2.5 py-2 text-left cursor-pointer"
                          >
                            <AvatarImage
                              src={p.avatarUrl}
                              alt={p.name}
                              fallbackText={p.name}
                              className="w-7 h-7 rounded-full shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{p.name}</div>
                              <div className="text-[11px] text-[#64748B] truncate">
                                {p.mbti} · {p.age}岁
                              </div>
                            </div>
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleRequestDeletePersona(p)}
                              disabled={isBusy}
                              className="min-w-[36px] min-h-[44px] inline-flex items-center justify-center text-[#94A3B8] active:text-[#DC2626] shrink-0 cursor-pointer"
                              aria-label={`删除 ${p.name}`}
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isPersonaBoosted}
                          disabled={isBusy || isBoostLocked}
                          onClick={() => handleTogglePersonaDifficultyBoost(p.id)}
                          className={`w-full px-2.5 py-1.5 border-t flex items-center justify-between text-[11px] font-medium transition-colors ${
                            isBoostLocked
                              ? 'opacity-50 cursor-not-allowed'
                              : 'cursor-pointer'
                          } ${
                            isPersonaBoosted
                              ? 'border-[#FED7AA] bg-[#FFEDD5]/70 text-[#C2410C]'
                              : 'border-[#F1F5F9] bg-[#FAFBFD] text-[#64748B]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1">
                            <Flame className="w-3 h-3" />
                            难度增强
                          </span>
                          <span className="font-mono-num">
                            {isBoostLocked
                              ? isPersonaBoosted
                                ? '已锁定(开)'
                                : '已锁定'
                              : isPersonaBoosted
                              ? '开启'
                              : '关闭'}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setShowMobileSetupSheet(false);
                      void handleRandomBlindbox();
                    }}
                    className="h-11 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#C7D7F7] bg-[#F5F8FF] text-xs font-semibold text-[#1D429E] active:bg-[#E7EFFD] disabled:opacity-50 cursor-pointer"
                  >
                    <Shuffle className="w-4 h-4" />
                    随机{targetRoleLabel}盲盒
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileSetupSheet(false);
                      setShowCustomModal(true);
                    }}
                    className="h-11 inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#CBD5E1] text-xs font-medium text-[#344054] active:bg-[#F8FAFC] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    自定义对象
                  </button>
                </div>
              </div>

              {/* Special Stage 00 + 5 Relationship Stages */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#526071]">关系推进阶段</div>
                  <span className="text-[11px] text-[#64748B]">切换阶段会同步更新下方剧本</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {TRAINING_STAGES.map((st) => {
                    const isSelected = st.id === stage.id;
                    const isZero = st.order === 0;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleChangeStage(st.id)}
                        className={`h-11 px-3 rounded-xl border text-xs font-medium text-left transition-colors flex items-center gap-1.5 cursor-pointer ${
                          isSelected
                            ? isZero
                              ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#B45309]'
                              : 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                            : isZero
                              ? 'bg-[#FFFBEB]/50 border-[#FDE68A] text-[#B45309]'
                              : 'bg-white border-[#E4E7EC] text-[#344054]'
                        }`}
                      >
                        {isZero && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          0{st.order}. {st.shortName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Stage-Specific Scenario Scripts */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#526071]">
                    情景剧本 · {stage.shortName}专属
                  </div>
                  <span className="text-[11px] text-[#2554C7]">
                    共 {stageScenarioScripts.length} 个情境
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectScript(null);
                      setShowMobileSetupSheet(false);
                    }}
                    className={`h-11 px-3 rounded-xl border text-xs font-medium text-left cursor-pointer ${
                      activeScriptId === null
                        ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                        : 'bg-white border-[#E4E7EC] text-[#344054]'
                    }`}
                  >
                    自由演练（按阶段）
                  </button>
                  {stageScenarioScripts.map((script) => {
                    const isSelected = activeScriptId === script.id;
                    return (
                      <button
                        key={script.id}
                        type="button"
                        onClick={() => {
                          handleSelectScript(script);
                          setShowMobileSetupSheet(false);
                        }}
                        className={`h-11 px-3 rounded-xl border text-xs font-medium text-left truncate cursor-pointer ${
                          isSelected
                            ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                            : 'bg-white border-[#E4E7EC] text-[#344054]'
                        }`}
                      >
                        {script.shortTitle}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Intel Shortcut */}
              <button
                type="button"
                onClick={() => {
                  setShowMobileSetupSheet(false);
                  onOpenIntelView();
                }}
                className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] border border-[#E4E7EC] flex items-center justify-between text-xs text-[#475569] cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-[#2554C7]" />
                  联网学习生效中：{activeIntelCount} 条情报
                </span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet 2: Tone Style, Exports & Drill Controls */}
      {showMobileToolsSheet && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-black/45 backdrop-blur-[2px] flex items-end"
          onClick={() => setShowMobileToolsSheet(false)}
        >
          <div
            className="w-full max-h-[82dvh] bg-white rounded-t-3xl flex flex-col overflow-hidden pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-2.5 pb-2 px-4 border-b border-[#F1F5F9] shrink-0">
              <div className="w-10 h-1 bg-[#CBD5E1] rounded-full mx-auto mb-2.5" />
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#111827]">语调风格与演练工具</h3>
                <button
                  type="button"
                  onClick={() => setShowMobileToolsSheet(false)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#64748B] active:bg-[#F1F5F9] cursor-pointer"
                  aria-label="关闭工具面板"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {/* Mobile Quick Actions (relocated from main chat screen to keep chat clean) */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#526071]">本轮演练操作</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setShowMobileToolsSheet(false);
                      void handleTriggerRandomEvent();
                    }}
                    className="h-11 px-3 rounded-xl border border-[#FED7AA] bg-[#FFF5EB] text-xs font-medium text-[#C2410C] inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {isTriggeringTwist ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Zap className="w-4 h-4" />
                    )}
                    抽突发事件卡
                  </button>
                  <button
                    type="button"
                    disabled={userTurnCount < 1 || isDebriefing || isBusy}
                    onClick={() => {
                      setShowMobileToolsSheet(false);
                      void handleGenerateDebrief({ triggerReason: 'manual' });
                    }}
                    className="h-11 px-3 rounded-xl border border-[#C7D7F7] bg-[#F5F8FF] text-xs font-medium text-[#1D429E] inline-flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
                  >
                    {isDebriefing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FileCheck2 className="w-4 h-4" />
                    )}
                    深度复盘 ({Math.min(userTurnCount, ROUND_TARGET_TURNS)}/{ROUND_TARGET_TURNS})
                  </button>
                </div>
                {debriefModal && !showDebriefModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileToolsSheet(false);
                      setShowDebriefModal(true);
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-[#EEF3FC] text-xs font-medium text-[#1D429E] cursor-pointer"
                  >
                    查看本轮深度复盘报告
                  </button>
                )}
              </div>

              {/* Tone Style */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#526071]">对方回复语调风格</div>
                <div className="space-y-1.5">
                  {TONE_STYLE_OPTIONS.map((opt) => {
                    const active = toneStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setToneStyle(opt.id);
                          setShowMobileToolsSheet(false);
                        }}
                        className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                          active
                            ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                            : 'bg-white border-[#E4E7EC] text-[#344054]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold">{opt.label}</div>
                          <div className="text-[11px] text-[#64748B] mt-0.5">{opt.shortDesc}</div>
                        </div>
                        {active && <Check className="w-4 h-4 shrink-0 text-[#2554C7]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={showAffinity}
                  onClick={() => setShowAffinity((v) => !v)}
                  className={`col-span-2 h-11 px-3.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 cursor-pointer ${
                    showAffinity
                      ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                      : 'bg-white border-[#E4E7EC] text-[#526071]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Heart className={`w-4 h-4 ${showAffinity ? 'fill-[#2554C7] text-[#2554C7]' : ''}`} />
                    显示好感数值（含每轮增减）
                  </span>
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                      showAffinity ? 'bg-[#2554C7]' : 'bg-[#CBD5E1]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                        showAffinity ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowInnerThought((v) => !v)}
                  className={`h-11 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    showInnerThought
                      ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                      : 'bg-white border-[#E4E7EC] text-[#526071]'
                  }`}
                >
                  {showInnerThought ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  内心OS：{showInnerThought ? '开' : '关'}
                </button>
                <button
                  type="button"
                  onClick={() => setAutoTwistEnabled((v) => !v)}
                  className={`h-11 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    autoTwistEnabled
                      ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                      : 'bg-white border-[#E4E7EC] text-[#526071]'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  自动突发：{autoTwistEnabled ? '开' : '关'}
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={realisticPacingEnabled}
                  onClick={() => setRealisticPacingEnabled((v) => !v)}
                  className={`col-span-2 h-11 px-3.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 cursor-pointer ${
                    realisticPacingEnabled
                      ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                      : 'bg-white border-[#E4E7EC] text-[#526071]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    真实节奏（连发气泡 · 撤回重发 · 忙完再回）
                  </span>
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                      realisticPacingEnabled ? 'bg-[#2554C7]' : 'bg-[#CBD5E1]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                        realisticPacingEnabled ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Export & Session Actions */}
              <div className="space-y-2 pt-2 border-t border-[#F1F5F9]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#526071]">导出与会话操作</span>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#475569]">
                      <input
                        type="checkbox"
                        checked={includeCoachNotes}
                        onChange={(e) => setIncludeCoachNotes(e.target.checked)}
                        className="rounded border-[#CBD5E1] text-[#2554C7]"
                      />
                      含军师点评
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#475569]">
                      <input
                        type="checkbox"
                        checked={anonymizeExport}
                        onChange={(e) => setAnonymizeExport(e.target.checked)}
                        className="rounded border-[#CBD5E1] text-[#2554C7]"
                      />
                      匿名脱敏
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleExportConversation('md');
                      setShowMobileToolsSheet(false);
                    }}
                    className="h-11 px-3 rounded-xl border border-[#E4E7EC] bg-white text-xs font-medium text-[#111827] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileCode2 className="w-4 h-4 text-[#2554C7]" />
                    导出 Markdown
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleExportConversation('txt');
                      setShowMobileToolsSheet(false);
                    }}
                    className="h-11 px-3 rounded-xl border border-[#E4E7EC] bg-white text-xs font-medium text-[#111827] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#475569]" />
                    导出纯文本
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setShowMobileToolsSheet(false);
                      void handleRandomOpening();
                    }}
                    className="h-11 px-3 rounded-xl border border-[#D0D5DD] bg-white text-xs font-medium text-[#344054] inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Dices className="w-4 h-4" />
                    {activeScript ? '换个剧本开场' : '换个随机开场'}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setShowMobileToolsSheet(false);
                      handleResetDrill();
                    }}
                    className="h-11 px-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs font-medium text-[#B91C1C] inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    重置本轮对话
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Deep Session Debrief Summary */}
      <DeepDebriefModal
        isOpen={showDebriefModal}
        isLoading={isDebriefing}
        error={debriefError}
        debrief={debriefModal}
        messages={debriefMessages.length > 0 ? debriefMessages : messages}
        persona={persona}
        triggerReason={debriefTriggerReason}
        personaName={persona.name}
        stageName={stage.name}
        userProfile={userProfile}
        privacyMaskEnabled={privacyMaskEnabled}
        awardedDynamicBadges={sessionAwardedDynamicBadges}
        sessionDynamicSnapshot={sessionDynamicSnapshot}
        onOpenDynamicBadges={onOpenDynamicBadges}
        onClose={() => setShowDebriefModal(false)}
        onContinueChat={() => setShowDebriefModal(false)}
        onRestartDrill={() => {
          setShowDebriefModal(false);
          handleResetDrill();
        }}
        onRetry={() => void handleGenerateDebrief({ triggerReason: debriefTriggerReason })}
        onSwitchEngine={onSwitchToFastEngine}
      />
    </div>
  );
}
