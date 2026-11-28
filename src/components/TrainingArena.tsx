import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clapperboard,
  Dices,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileCode2,
  FileText,
  Globe,
  HelpCircle,
  Lightbulb,
  Loader2,
  MapPin,
  MoreHorizontal,
  NotebookPen,
  Plus,
  RotateCcw,
  Send,
  Shuffle,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import {
  TONE_STYLE_OPTIONS,
  TRAINING_STAGES,
  getScenarioScriptsForGender,
  getTargetGender,
  getToneStyleOption,
  resolveScriptOpening,
} from '../data/presets';
import { extractSessionDynamicStats } from '../data/dynamicBadges';
import type {
  ApiEngineId,
  ChatMessage,
  CoachAnalysis,
  CoachDimensionScores,
  DebriefTriggerReason,
  DynamicBadgeSessionSnapshot,
  Persona,
  PracticeNote,
  PracticeNoteCategory,
  RandomEventTwist,
  ReplyOption,
  ScenarioScript,
  SessionAwardedDynamicBadge,
  SessionDebrief,
  ToneStyleId,
  TrainingStageId,
  UserGender,
  UserProfile,
  WebIntelItem,
} from '../types/training';
import { AvatarImage } from './AvatarImage';
import { PerformanceRadarChart } from './PerformanceRadarChart';
import { ConversationRhythmPanel } from './ConversationRhythmPanel';
import { DeepDebriefModal } from './DeepDebriefModal';
import {
  PracticeNotesPanel,
  type QuotedMessageDraft,
} from './PracticeNotesPanel';
import {
  exportConversationAsMarkdown,
  exportConversationAsText,
} from '../utils/exportConversation';

const ROUND_TARGET_TURNS = 5;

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
  apiEngine: ApiEngineId;
  hiddenPresetCount: number;
  onSwitchGender: (gender: UserGender) => void;
  onSwitchToFastEngine: () => void;
  onEngineResponse: (usedModel?: string, fallbackTriggered?: boolean) => void;
  onSelectPersona: (personaId: string) => void;
  onSelectStage: (stageId: TrainingStageId) => void;
  onAddCustomPersona: (persona: Persona) => void;
  onDeletePersona: (personaId: string) => void;
  onRestorePersona: (persona: Persona) => void;
  onRestoreAllPresets: () => void;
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

export function TrainingArena({
  userProfile,
  personas,
  selectedPersonaId,
  selectedStageId,
  intelItems,
  pinnedSkillPaths,
  apiEngine,
  hiddenPresetCount,
  onSwitchGender,
  onSwitchToFastEngine,
  onEngineResponse,
  onSelectPersona,
  onSelectStage,
  onAddCustomPersona,
  onDeletePersona,
  onRestorePersona,
  onRestoreAllPresets,
  onSaveDebrief,
  onRecordTurnPerformance,
  onEvaluateSessionDynamicBadges,
  onOpenDynamicBadges,
  onOpenIntelView,
  resetSignal,
}: TrainingArenaProps) {
  const persona = personas.find((p) => p.id === selectedPersonaId) ?? personas[0];
  const stage = TRAINING_STAGES.find((s) => s.id === selectedStageId) ?? TRAINING_STAGES[0];
  const activeIntelCount = intelItems.filter((i) => i.enabledInTraining).length;
  const isFemaleUser = userProfile.gender === 'female';
  const targetRoleLabel = isFemaleUser ? '男性' : '女性';
  const targetPronoun = isFemaleUser ? '他' : '她';
  const scenarioScripts = getScenarioScriptsForGender(userProfile.gender);

  const buildInitialMessages = (targetPersona: Persona, targetStageId: TrainingStageId): ChatMessage[] => {
    const opening = targetPersona.defaultOpenings[targetStageId] ?? targetPersona.defaultOpenings.icebreaker;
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
        moodLabel: '自然开启对话',
        timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        sentAtMs: Date.now(),
      },
    ];
  };

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    buildInitialMessages(persona, stage.id)
  );
  const [affinity, setAffinity] = useState<number>(() => getInitialAffinity(stage.id));
  const [lastDelta, setLastDelta] = useState<number | null>(null);
  const [currentMood, setCurrentMood] = useState<string>('自然开启对话');
  const [latestCoach, setLatestCoach] = useState<CoachAnalysis | null>(null);
  const [showInnerThought, setShowInnerThought] = useState<boolean>(true);

  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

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

  const activeScript: ScenarioScript | null =
    scenarioScripts.find((s) => s.id === activeScriptId) ?? null;
  const activeToneOption = getToneStyleOption(toneStyle);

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
  const [lastDeletedPersona, setLastDeletedPersona] = useState<Persona | null>(null);

  // Export transcript dropdown state
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [includeCoachNotes, setIncludeCoachNotes] = useState(true);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const exportFeedbackTimerRef = useRef<number | null>(null);
  const hasAutoDebriefedRef = useRef<boolean>(false);
  const sessionInitialAffinityRef = useRef<number>(getInitialAffinity(stage.id));
  const lastEvaluatedBadgeKeyRef = useRef<string | null>(null);
  const pendingBlindboxMetaRef = useRef<{
    personaId: string;
    moodLabel: string;
    scenarioTag: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      if (exportFeedbackTimerRef.current !== null) {
        window.clearTimeout(exportFeedbackTimerRef.current);
      }
    };
  }, []);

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

  const buildScriptMessages = (script: ScenarioScript, targetPersona: Persona): ChatMessage[] => {
    const resolved = resolveScriptOpening(script, targetPersona, userProfile);
    const nowStr = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    return [
      {
        id: `sys-script-${Date.now()}`,
        role: 'system',
        text: resolved.context,
        timestamp: nowStr,
      },
      {
        id: `open-script-${Date.now() + 1}`,
        role: 'persona',
        text: resolved.firstMessage,
        moodLabel: resolved.moodLabel,
        timestamp: nowStr,
        sentAtMs: Date.now(),
      },
    ];
  };

  // Reset conversation when persona, stage, activeScriptId, or explicit resetSignal changes
  useEffect(() => {
    const pendingMeta =
      pendingBlindboxMetaRef.current?.personaId === persona.id
        ? pendingBlindboxMetaRef.current
        : null;
    if (pendingMeta) {
      pendingBlindboxMetaRef.current = null;
    }

    const scriptObj = scenarioScripts.find((s) => s.id === activeScriptId) ?? null;
    if (scriptObj && !pendingMeta) {
      const startAff = getInitialAffinity(scriptObj.recommendedStageId);
      setMessages(buildScriptMessages(scriptObj, persona));
      setAffinity(startAff);
      sessionInitialAffinityRef.current = startAff;
      hasAutoDebriefedRef.current = false;
      lastEvaluatedBadgeKeyRef.current = null;
      setSessionAwardedDynamicBadges([]);
      setSessionDynamicSnapshot(null);
      setShowDebriefModal(false);
      setDebriefModal(null);
      setDebriefMessages([]);
      setDebriefError(null);
      setLastDelta(null);
      setCurrentMood(scriptObj.initialMood);
      setScenarioTag(scriptObj.title);
      setActiveTwist(null);
      setUsedTwistTitles([]);
      setLatestCoach(null);
      setAssistResult(null);
      setChatError(null);
      setInputText('');
      setSessionNotes([]);
      setQuotedNoteDraft(null);
      return;
    }

    const initialMsgs = buildInitialMessages(persona, stage.id);
    if (pendingMeta && initialMsgs[1]) {
      initialMsgs[1] = { ...initialMsgs[1], moodLabel: pendingMeta.moodLabel };
    }

    const startAff = getInitialAffinity(stage.id);
    setMessages(initialMsgs);
    setAffinity(startAff);
    sessionInitialAffinityRef.current = startAff;
    hasAutoDebriefedRef.current = false;
    lastEvaluatedBadgeKeyRef.current = null;
    setSessionAwardedDynamicBadges([]);
    setSessionDynamicSnapshot(null);
    setShowDebriefModal(false);
    setDebriefModal(null);
    setDebriefMessages([]);
    setDebriefError(null);
    setLastDelta(null);
    setCurrentMood(pendingMeta?.moodLabel || '自然开启对话');
    setScenarioTag(pendingMeta?.scenarioTag || null);
    setActiveTwist(null);
    setUsedTwistTitles([]);
    setLatestCoach(null);
    setAssistResult(null);
    setChatError(null);
    setInputText('');
    setSessionNotes([]);
    setQuotedNoteDraft(null);
  }, [persona.id, stage.id, activeScriptId, resetSignal]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending, isGeneratingScenario, isTriggeringTwist]);

  const userTurnCount = messages.filter((m) => m.role === 'user').length;
  const sessionDimensionHistory = messages
    .map((m) => m.coachAnalysis?.dimensionScores)
    .filter((d): d is CoachDimensionScores => Boolean(d));
  const isBusy = isSending || isGeneratingScenario || isTriggeringTwist;

  const handleSelectScript = (script: ScenarioScript | null) => {
    if (isBusy) return;
    if (!script) {
      setActiveScriptId(null);
      return;
    }
    setActiveScriptId(script.id);
    if (stage.id !== script.recommendedStageId) {
      onSelectStage(script.recommendedStageId);
    }
  };

  const handleResetDrill = () => {
    if (activeScript) {
      const startAff = getInitialAffinity(activeScript.recommendedStageId);
      setMessages(buildScriptMessages(activeScript, persona));
      setAffinity(startAff);
      sessionInitialAffinityRef.current = startAff;
      setCurrentMood(activeScript.initialMood);
      setScenarioTag(activeScript.title);
    } else {
      const startAff = getInitialAffinity(stage.id);
      setMessages(buildInitialMessages(persona, stage.id));
      setAffinity(startAff);
      sessionInitialAffinityRef.current = startAff;
      setCurrentMood('自然开启对话');
      setScenarioTag(null);
    }
    hasAutoDebriefedRef.current = false;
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
    setSessionNotes([]);
    setQuotedNoteDraft(null);
  };

  const handleRandomBlindbox = async () => {
    if (isBusy) return;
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
          userProfile,
          stageId: stage.id,
          stageName: stage.name,
          intelItems,
          apiEngine,
        }),
      });
      const data = await res.json();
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
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : '随机盲盒生成异常');
    } finally {
      setIsGeneratingScenario(false);
      setScenarioLoadingMode(null);
    }
  };

  const handleRandomOpening = async () => {
    if (isBusy) return;
    setIsGeneratingScenario(true);
    setScenarioLoadingMode('opening');
    setChatError(null);
    setAssistResult(null);
    try {
      const currentFirstPersonaMsg = messages.find((m) => m.role === 'persona')?.text;
      const res = await fetch('/api/chat/random-scenario', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'new_opening',
          userProfile,
          existingPersona: persona,
          stageId: stage.id,
          stageName: stage.name,
          activeScript: activeScript
            ? {
                title: activeScript.title,
                location: activeScript.location,
                atmosphere: activeScript.atmosphere,
                summary: activeScript.summary,
                coachingTip: activeScript.coachingTip,
              }
            : null,
          previousOpening: currentFirstPersonaMsg,
          intelItems,
          apiEngine,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '生成随机开场失败，请稍后重试。');
      }
      onEngineResponse(data.usedModel, data.fallbackTriggered);

      // Keep activeScriptId intact so script-mode random openings are NOT clobbered by the reset useEffect
      const startAff = getInitialAffinity(
        activeScript ? activeScript.recommendedStageId : stage.id
      );
      const nowStr = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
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
          moodLabel: data.moodLabel || '随性开场',
          timestamp: nowStr,
          sentAtMs: Date.now(),
        },
      ]);
      setAffinity(startAff);
      sessionInitialAffinityRef.current = startAff;
      hasAutoDebriefedRef.current = false;
      lastEvaluatedBadgeKeyRef.current = null;
      setSessionAwardedDynamicBadges([]);
      setSessionDynamicSnapshot(null);
      setShowDebriefModal(false);
      setDebriefModal(null);
      setDebriefMessages([]);
      setDebriefError(null);
      setLastDelta(null);
      setCurrentMood(data.moodLabel || '随性开场');
      setScenarioTag(
        data.scenarioTag || (activeScript ? `${activeScript.title} · 新开场` : '随机开场')
      );
      setActiveTwist(null);
      setUsedTwistTitles([]);
      setLatestCoach(null);
      setSessionNotes([]);
      setQuotedNoteDraft(null);
      setInputText('');
    } catch (err) {
      setChatError(err instanceof Error ? err.message : '生成随机开场异常');
    } finally {
      setIsGeneratingScenario(false);
      setScenarioLoadingMode(null);
    }
  };

  const handleTriggerRandomEvent = async (overrideHistory?: ChatMessage[]) => {
    if (isTriggeringTwist || isGeneratingScenario) return;
    const baseHistory = overrideHistory ?? messages;
    setIsTriggeringTwist(true);
    setChatError(null);
    setAssistResult(null);
    try {
      const res = await fetch('/api/chat/random-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userProfile,
          persona,
          stageId: stage.id,
          stageName: stage.name,
          history: baseHistory,
          usedTwistTitles,
          apiEngine,
        }),
      });
      const data = await res.json();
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

  const handleSendMessage = async () => {
    const trimmed = inputText.trim();
    if (!trimmed || isBusy) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      sentAtMs: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText('');
    setAssistResult(null);
    setChatError(null);
    setIsSending(true);

    try {
      const res = await fetch('/api/chat/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userProfile,
          persona,
          stageId: stage.id,
          stageName: stage.name,
          stageObjective: stage.objective,
          currentAffinity: affinity,
          history: messages,
          userMessage: trimmed,
          intelItems,
          activeSkillPaths: pinnedSkillPaths,
          apiEngine,
          activeTwist,
          toneStyle,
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
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '发送对话失败，请稍后重试。');
      }

      onEngineResponse(data.usedModel, data.fallbackTriggered);

      const personaMsg: ChatMessage = {
        id: `persona-${Date.now()}`,
        role: 'persona',
        text: data.personaReply,
        innerThought: data.innerThought,
        moodLabel: data.moodLabel,
        affinityDelta: data.affinityDelta,
        coachAnalysis: data.coachAnalysis,
        timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        sentAtMs: Date.now(),
      };

      const updatedMessages = [...nextHistory, personaMsg];
      setMessages(updatedMessages);
      setAffinity(data.newAffinity);
      setLastDelta(data.affinityDelta);
      setCurrentMood(data.moodLabel);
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
      });

      const nextUserTurns = userTurnCount + 1;
      setIsSending(false);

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
      setChatError(err instanceof Error ? err.message : '网络请求异常');
    } finally {
      setIsSending(false);
    }
  };

  const handleRequestAssist = async () => {
    if (isAssisting || isSending) return;
    setIsAssisting(true);
    setChatError(null);
    try {
      const res = await fetch('/api/chat/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userProfile,
          persona,
          stageId: stage.id,
          stageName: stage.name,
          history: messages,
          draftHint: inputText.trim() || undefined,
          intelItems,
          apiEngine,
          toneStyle,
        }),
      });
      const data = await res.json();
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
          userProfile,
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
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '生成深度复盘报告失败');
      onEngineResponse(data.usedModel, data.fallbackTriggered);

      const enrichedDebrief: SessionDebrief = {
        ...(data.debrief as SessionDebrief),
        initialAffinity: sessionInitialAffinityRef.current,
        dimensionAverages: computeAverageDimensions(targetHistory),
        triggerReason: reason,
        notes: sessionNotes.length > 0 ? [...sessionNotes] : undefined,
        unlockedDynamicBadges: awardedForSession.length > 0 ? awardedForSession : undefined,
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
      speaker: isUserMsg ? userProfile.nickname?.trim() || '我' : persona.name,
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
      city: userProfile.city,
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
      isCustom: true,
      defaultOpenings: {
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
    <div className="w-full max-w-[1440px] mx-auto px-0 md:px-4 lg:px-8 py-0 md:py-4 lg:py-5 flex-1 min-h-0 md:flex-none flex flex-col md:block md:space-y-4 overflow-hidden md:overflow-visible">
      {/* Mobile Compact Header + 3-Tab Switcher (< md) */}
      <div className="md:hidden bg-white border-b border-[#E4E7EC] shrink-0">
        <div className="px-3 py-1.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowMobileSetupSheet(true)}
            className="min-h-[44px] flex items-center gap-2.5 min-w-0 flex-1 text-left active:opacity-80 cursor-pointer"
          >
            <AvatarImage
              src={persona.avatarUrl}
              alt={persona.name}
              fallbackText={persona.name}
              className="w-9 h-9 rounded-full border border-[#E4E7EC] shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-semibold text-[#111827] truncate">
                  {persona.name}
                </span>
                <span className="text-[11px] font-mono-num font-semibold text-[#2554C7] shrink-0">
                  好感 {affinity}
                  {lastDelta !== null && lastDelta !== 0 && (
                    <span className={lastDelta > 0 ? 'text-[#15803D]' : 'text-[#DC2626]'}>
                      ({lastDelta > 0 ? `+${lastDelta}` : lastDelta})
                    </span>
                  )}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
              </div>
              <div className="text-[11px] text-[#64748B] truncate">
                0{stage.order}.{stage.shortName} · {activeScript ? activeScript.shortTitle : '自由演练'}
                {toneStyle !== 'default' ? ` · ${activeToneOption.label}` : ''}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleRandomOpening}
              disabled={isBusy}
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] text-[#344054] active:bg-[#EEF3FC] disabled:opacity-50 cursor-pointer"
              aria-label={activeScript ? '换个剧本开场' : '换个随机开场'}
              title={activeScript ? '换个剧本开场' : '换个随机开场'}
            >
              {scenarioLoadingMode === 'opening' ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#2554C7]" />
              ) : (
                <Dices className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowMobileSetupSheet(true)}
              className="inline-flex items-center justify-center gap-1 px-3 min-h-[44px] rounded-xl border border-[#C7D7F7] bg-[#F5F8FF] text-xs font-medium text-[#1D429E] active:bg-[#E7EFFD] whitespace-nowrap cursor-pointer"
            >
              对象·剧本
            </button>
          </div>
        </div>

        <div className="px-3 pb-2 grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => setMobileTab('chat')}
            className={`min-h-[44px] text-xs font-medium rounded-xl transition-colors cursor-pointer ${
              mobileTab === 'chat'
                ? 'bg-[#2554C7] text-white'
                : 'bg-[#F1F5F9] text-[#526071]'
            }`}
          >
            对话演练
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileTab('coach');
              setActiveRightTab('coach');
              setHasUnreadCoach(false);
            }}
            className={`relative min-h-[44px] text-xs font-medium rounded-xl transition-colors cursor-pointer ${
              mobileTab === 'coach'
                ? 'bg-[#2554C7] text-white'
                : 'bg-[#F1F5F9] text-[#526071]'
            }`}
          >
            军师分析
            {hasUnreadCoach && mobileTab !== 'coach' && (
              <span className="ml-1 inline-block text-[10px] font-semibold text-[#2554C7]">·新</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileTab('notes');
              setActiveRightTab('notes');
            }}
            className={`min-h-[44px] text-xs font-medium rounded-xl transition-colors cursor-pointer ${
              mobileTab === 'notes'
                ? 'bg-[#2554C7] text-white'
                : 'bg-[#F1F5F9] text-[#526071]'
            }`}
          >
            演练笔记{sessionNotes.length > 0 ? ` (${sessionNotes.length})` : ''}
          </button>
        </div>
      </div>

      {/* Desktop Workspace Control Strip: Persona + 5 Progressive Stages + Scripts */}
      <section className="hidden md:block bg-white border border-[#E4E7EC] rounded-xl p-4 space-y-3.5">
        {/* Row 1: Gender Edition Switcher + Persona Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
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
              const canDelete = personas.length > 1;
              return (
                <div
                  key={p.id}
                  className={`inline-flex items-center rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                      : 'bg-white border-[#E4E7EC] text-[#344054] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPersona(p.id)}
                    className={`inline-flex items-center gap-2 py-1.5 cursor-pointer whitespace-nowrap ${
                      canDelete ? 'pl-3 pr-1.5' : 'px-3'
                    }`}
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

        {/* Row 2: 5 Progressive Relationship Stages + Random Opening Trigger */}
        <div className="pt-3 border-t border-[#F1F5F9] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg overflow-x-auto shrink-0">
            {TRAINING_STAGES.map((st) => {
              const isSelected = st.id === stage.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setActiveScriptId(null);
                    onSelectStage(st.id);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#526071] hover:text-[#111827]'
                  }`}
                >
                  0{st.order}. {st.shortName}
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

        {/* Row 3: Immersive Preset Scenario Scripts */}
        <div className="pt-3 border-t border-[#F1F5F9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526071] whitespace-nowrap shrink-0 mr-1">
              <Clapperboard className="w-3.5 h-3.5 text-[#2554C7]" />
              情景剧本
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

            {scenarioScripts.map((script) => {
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

          {activeScript && (
            <button
              type="button"
              onClick={() => handleSelectScript(null)}
              disabled={isBusy}
              className="text-xs font-medium text-[#526071] hover:text-[#2554C7] whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              退出剧本
            </button>
          )}
        </div>
      </section>

      {/* Main Two-Zone Interactive Sandbox Layout */}
      <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-12 md:gap-4 lg:gap-5 md:items-start">
        {/* LEFT ZONE (60%): Live Simulated Conversation Stage */}
        <section
          className={`${
            mobileTab === 'chat' ? 'flex' : 'hidden'
          } md:flex md:col-span-7 flex-1 min-h-0 bg-white md:border md:border-[#E4E7EC] md:rounded-xl flex-col md:h-[680px] lg:h-[700px] overflow-hidden`}
        >
          {/* Desktop Persona Info & Affinity Header */}
          <div className="hidden md:flex px-4 lg:px-5 py-3.5 lg:py-4 border-b border-[#E4E7EC] flex-wrap items-center justify-between gap-3 lg:gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <AvatarImage
                src={persona.avatarUrl}
                alt={`${persona.name}的头像`}
                fallbackText={persona.name}
                className="w-11 h-11 rounded-full border border-[#E4E7EC] shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-[#111827] truncate">
                    {persona.name}
                  </h2>
                  <span className="text-xs text-[#526071] whitespace-nowrap">
                    {persona.age}岁 · {persona.occupation} · {persona.mbti}
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-[#64748B] truncate">
                  常玩：{persona.favoriteGames.join(' / ')} · 状态：{currentMood}
                  {toneStyle !== 'default' ? ` · 语调：${activeToneOption.label}` : ''}
                </div>
              </div>
            </div>

            {/* Live Affinity Meter + Inner Thought Toggle + Export Transcript */}
            <div className="flex items-center gap-3 shrink-0">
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

          {/* Immersive Scenario Script Atmosphere Strip */}
          {activeScript && (
            <div className="px-3.5 py-2 md:px-5 md:py-2.5 bg-[#F8FAFF] border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs shrink-0">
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

          {/* Chat Message Stream */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3.5 md:px-5 md:py-5 space-y-3.5 md:space-y-4 bg-[#FAFBFD]">
            {(() => {
              let runningTurn = 0;
              return messages.map((msg) => {
                if (msg.role === 'system') {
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
                if (isUser) {
                  runningTurn += 1;
                }
                const turnSnapshot = runningTurn;

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`flex items-end gap-2 md:gap-2.5 max-w-[90%] md:max-w-[85%] ${
                        isUser ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      {!isUser && (
                        <AvatarImage
                          src={persona.avatarUrl}
                          alt={persona.name}
                          fallbackText={persona.name}
                          className="w-8 h-8 rounded-full border border-[#E4E7EC] shrink-0"
                        />
                      )}
                      <div
                        className={`px-3.5 py-2.5 md:px-4 rounded-2xl text-[15px] md:text-sm leading-relaxed ${
                          isUser
                            ? 'bg-[#2554C7] text-white rounded-br-sm'
                            : 'bg-white text-[#111827] border border-[#E4E7EC] rounded-bl-sm'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>

                    {/* Optional Inner Thought & Timestamp */}
                    <div
                      className={`mt-1.5 flex flex-col gap-1 max-w-[80%] ${
                        isUser ? 'items-end' : 'items-start pl-10'
                      }`}
                    >
                      {!isUser && showInnerThought && msg.innerThought && (
                        <div className="text-xs text-[#475569] bg-[#F1F5F9] px-3 py-1.5 rounded-lg leading-relaxed">
                          <span className="font-medium text-[#1D429E]">内心OS：</span>
                          {msg.innerThought}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#94A3B8] font-mono-num">
                        <span>{msg.timestamp}</span>
                        {!isUser && msg.moodLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{msg.moodLabel}</span>
                          </>
                        )}
                        {!isUser && typeof msg.affinityDelta === 'number' && msg.affinityDelta !== 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                msg.affinityDelta > 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                              }
                            >
                              好感 {msg.affinityDelta > 0 ? `+${msg.affinityDelta}` : msg.affinityDelta}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => handleAnnotateMessage(msg, turnSnapshot)}
                          className="inline-flex items-center gap-1 min-h-[44px] md:min-h-0 px-2 md:px-0 -my-2 md:my-0 text-[#64748B] hover:text-[#2554C7] transition-colors cursor-pointer font-sans"
                          title="引用该句记入演练笔记"
                        >
                          <NotebookPen className="w-3.5 h-3.5 md:w-3 md:h-3" />
                          批注
                        </button>
                      </div>
                    </div>
                  </div>
                );
              });
            })()}

            {isSending && (
              <div className="flex items-center gap-2.5 text-xs text-[#64748B] pl-1">
                <Loader2 className="w-4 h-4 animate-spin text-[#2554C7]" />
                <span>{persona.name} 正在输入回复，狗头军师同步复盘中...</span>
              </div>
            )}

            {isGeneratingScenario && (
              <div className="flex items-center gap-2.5 text-xs text-[#1D429E] pl-1">
                <Loader2 className="w-4 h-4 animate-spin text-[#2554C7]" />
                <span>
                  {scenarioLoadingMode === 'blindbox'
                    ? '正在随机抽取全新异性同好盲盒与专属开场...'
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
          <div className="hidden md:flex px-4 py-2 bg-[#FAFBFD] border-t border-[#E4E7EC] flex-wrap items-center justify-between gap-2 shrink-0">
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

          {/* Mobile Thumb-Zone Compact Quick Action Strip (< md) */}
          <div className="md:hidden px-2.5 py-1.5 bg-[#FAFBFD] border-t border-[#E4E7EC] grid grid-cols-5 gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleRequestAssist}
              disabled={isAssisting || isBusy}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] rounded-xl bg-[#EEF3FC] text-[#1D429E] text-xs font-medium active:bg-[#DCE7FA] disabled:opacity-50 cursor-pointer"
            >
              {isAssisting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Lightbulb className="w-3.5 h-3.5" />
              )}
              <span>灵感</span>
            </button>
            <button
              type="button"
              onClick={() => void handleTriggerRandomEvent()}
              disabled={isBusy}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] rounded-xl bg-[#FFF5EB] border border-[#FED7AA] text-[#C2410C] text-xs font-medium active:bg-[#FFEDD5] disabled:opacity-50 cursor-pointer"
            >
              {isTriggeringTwist ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Zap className="w-3.5 h-3.5" />
              )}
              <span>突发</span>
            </button>
            <button
              type="button"
              onClick={() => setShowMobileToolsSheet(true)}
              className={`inline-flex items-center justify-center gap-1 min-h-[44px] rounded-xl border text-xs font-medium cursor-pointer ${
                toneStyle !== 'default'
                  ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                  : 'bg-white border-[#E4E7EC] text-[#344054]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>语调</span>
            </button>
            <button
              type="button"
              onClick={() => void handleGenerateDebrief({ triggerReason: 'manual' })}
              disabled={userTurnCount < 1 || isDebriefing || isBusy}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] rounded-xl bg-white border border-[#E4E7EC] text-[#344054] text-xs font-medium disabled:opacity-45 cursor-pointer"
            >
              {isDebriefing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileCheck2 className="w-3.5 h-3.5" />
              )}
              <span className="font-mono-num">
                {Math.min(userTurnCount, ROUND_TARGET_TURNS)}/{ROUND_TARGET_TURNS}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowMobileToolsSheet(true)}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] rounded-xl bg-white border border-[#E4E7EC] text-[#344054] text-xs font-medium active:bg-[#F1F5F9] cursor-pointer"
              aria-label="更多演练工具与导出"
            >
              <MoreHorizontal className="w-4 h-4" />
              <span>更多</span>
            </button>
          </div>

          {/* Composer Footer (Pinned at bottom) */}
          <div className="px-2.5 py-2 md:p-4 bg-white border-t border-[#E4E7EC] md:space-y-2.5 shrink-0">
            <div className="hidden md:flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRequestAssist}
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

            <div className="flex items-end gap-2 md:gap-2.5">
              <textarea
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder={
                  activeTwist
                    ? `应对「${activeTwist.title}」，回复 ${persona.name}...`
                    : `回复 ${persona.name}...`
                }
                className="flex-1 min-h-[48px] max-h-[108px] md:min-h-[56px] px-3.5 py-3 md:py-2.5 text-[16px] md:text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-xl md:rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2554C7] focus:bg-white resize-none leading-snug"
              />
              <button
                type="button"
                onClick={handleSendMessage}
                disabled={isBusy || !inputText.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 md:px-5 min-w-[72px] min-h-[48px] md:min-h-[44px] text-sm font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] active:bg-[#193A8E] disabled:bg-[#94A3B8] rounded-xl md:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
                <span>发送</span>
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT ZONE (40%): Goutoujunshi Real-Time Coach Deck & Practice Notes */}
        <aside
          className={`${
            mobileTab !== 'chat' ? 'flex' : 'hidden'
          } md:flex md:col-span-5 flex-1 min-h-0 bg-white md:border md:border-[#E4E7EC] md:rounded-xl md:h-[680px] lg:h-[700px] overflow-y-auto flex-col`}
        >
          <div className="hidden md:block px-4 lg:px-5 py-3.5 border-b border-[#E4E7EC] space-y-2.5 sticky top-0 bg-white/95 backdrop-blur-xs z-10">
            <div className="flex items-center justify-between gap-2">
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

          <div className="p-5 space-y-5 flex-1">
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

            {/* Live 5-Dimension Communication Radar Chart */}
            <PerformanceRadarChart
              latestScores={latestCoach?.dimensionScores ?? null}
              historyScores={sessionDimensionHistory}
            />

            {/* Live Focus & Anxiety Rhythm Monitor */}
            <ConversationRhythmPanel messages={messages} draftText={inputText} />

            {!latestCoach ? (
              /* Pre-turn Briefing: Persona Insights + Loaded Goutoujunshi Focus */
              <div className="space-y-5">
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

                  <div className="grid grid-cols-1 gap-3 pt-2">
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
                  <div className="flex items-center justify-between gap-2 mb-2.5">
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
                          className={`px-2 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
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
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <h3 className="text-xs font-semibold text-[#111827]">
                        更优示范表达对比
                      </h3>
                      <div className="flex items-center gap-1 p-0.5 bg-[#F1F5F9] rounded-md">
                        {latestCoach.betterReplyOptions.map((opt) => (
                          <button
                            key={opt.style}
                            type="button"
                            onClick={() => setActiveOptionStyle(opt.style)}
                            className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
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
                    const canDelete = personas.length > 1;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center rounded-xl border transition-colors ${
                          isSelected
                            ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                            : 'bg-white border-[#E4E7EC] text-[#344054]'
                        }`}
                      >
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
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#94A3B8] active:text-[#DC2626] shrink-0 cursor-pointer"
                            aria-label={`删除 ${p.name}`}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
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

              {/* 5 Relationship Stages */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#526071]">关系推进阶段</div>
                <div className="grid grid-cols-2 gap-2">
                  {TRAINING_STAGES.map((st) => {
                    const isSelected = st.id === stage.id && activeScriptId === null;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setActiveScriptId(null);
                          onSelectStage(st.id);
                          setShowMobileSetupSheet(false);
                        }}
                        className={`h-11 px-3 rounded-xl border text-xs font-medium text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                            : 'bg-white border-[#E4E7EC] text-[#344054]'
                        }`}
                      >
                        0{st.order}. {st.shortName}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scenario Scripts */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#526071]">情景剧本</div>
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
                  {scenarioScripts.map((script) => {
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
              </div>

              {/* Export & Session Actions */}
              <div className="space-y-2 pt-2 border-t border-[#F1F5F9]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#526071]">导出与会话操作</span>
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#475569]">
                    <input
                      type="checkbox"
                      checked={includeCoachNotes}
                      onChange={(e) => setIncludeCoachNotes(e.target.checked)}
                      className="rounded border-[#CBD5E1] text-[#2554C7]"
                    />
                    含军师点评
                  </label>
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
