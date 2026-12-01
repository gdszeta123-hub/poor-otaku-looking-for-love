import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, X } from 'lucide-react';
import {
  DEFAULT_FEMALE_PROFILE,
  DEFAULT_MALE_PROFILE,
  PRESET_INTEL_TOPICS_BY_GENDER,
  getDefaultProfileForGender,
  getTargetGender,
} from './data/presets';
import {
  LEGACY_DEFAULT_NICKNAMES,
  generateRandomPersona,
  generateRandomUserNickname,
  isAutoOrLegacyNickname,
} from './data/randomIdentity';
import { DEFAULT_TRAINING_METRICS, evaluateAchievements } from './data/achievements';
import {
  evaluateAndMergeSessionDynamicBadges,
  isDynamicBadgeActive,
} from './data/dynamicBadges';
import type {
  ApiEngineId,
  ChallengeMissionId,
  CoachAnalysis,
  CoachDimensionScores,
  CompatProviderPreset,
  DynamicBadgeId,
  DynamicBadgeRecord,
  DynamicBadgeSessionSnapshot,
  EngineOptionInfo,
  HobbyKnowledgeEntry,
  HobbyKnowledgeSyncResult,
  OfflineDistanceSignal,
  OfflineRefusalScenarioId,
  Persona,
  PersonalityTraitId,
  ProfileDiagnosis,
  RuntimeApiConfig,
  ServerSecretStatus,
  SessionAwardedDynamicBadge,
  SessionDebrief,
  TrainingMetrics,
  TrainingStageId,
  UserGender,
  UserProfile,
  WebIntelCurateReport,
  WebIntelItem,
} from './types/training';
import { TopBar, type AppView } from './components/TopBar';
import { EngineSwitcherBar } from './components/EngineSwitcherBar';
import { TrainingArena } from './components/TrainingArena';
import { ProfileStudio } from './components/ProfileStudio';
import {
  AchievementCenter,
  type AchievementCenterView,
} from './components/AchievementCenter';
import { WebIntelCenter } from './components/WebIntelCenter';
import { SkillPackLibrary } from './components/SkillPackLibrary';
import { ApiConfigStudio } from './components/ApiConfigStudio';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/PWAInstallButton';
import { useViewportLayout } from './hooks/useViewportLayout';
import {
  CORE_PRIVACY_STORAGE_KEYS,
  PRIVACY_MASK_STORAGE_KEY,
  PRIVACY_WIPED_STORAGE_KEY,
  buildPrivacySafeProfile,
  createBlankUserProfile,
  isUserProfileNonEmpty,
  wipeAllBrowserPrivacyData,
} from './utils/privacyGuard';
import {
  deduplicateWebIntelItems,
  pickNextAutoLearnPreset,
  upsertWebIntelItem,
} from './utils/webIntelDedup';
import { SLIDING_SUMMARY_ENABLED_STORAGE_KEY } from './utils/conversationWindow';

const STORAGE_KEYS = CORE_PRIVACY_STORAGE_KEYS;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    if (parsed === null || parsed === undefined) return fallback;
    if (Array.isArray(fallback) && !Array.isArray(parsed)) return fallback;
    return parsed;
  } catch {
    return fallback;
  }
}

async function parseSafeJson<T>(res: Response, fallbackError: string): Promise<T & { error?: string }> {
  const raw = await res.text();
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error(fallbackError);
  }
  if (trimmed.startsWith('<')) {
    throw new Error('接口暂时返回了非 JSON 页面（网关繁忙或服务重启中），请稍后重试。');
  }
  try {
    return JSON.parse(trimmed) as T & { error?: string };
  } catch {
    throw new Error(fallbackError);
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('arena');
  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    try {
      const hasSavedProfile = Boolean(localStorage.getItem(STORAGE_KEYS.profile));
      const wasExplicitlyWiped = localStorage.getItem(PRIVACY_WIPED_STORAGE_KEY) === '1';
      if (!hasSavedProfile && wasExplicitlyWiped) {
        return createBlankUserProfile('male');
      }
    } catch {
      // Ignore storage access errors
    }
    const saved = readStorage<Partial<UserProfile> | null>(STORAGE_KEYS.profile, null);
    const gender: UserGender = saved?.gender === 'female' ? 'female' : 'male';
    const defaultProfile = getDefaultProfileForGender(gender);
    if (!saved) {
      return defaultProfile;
    }
    const rawNickname = (saved.nickname ?? '').trim();
    const resolvedNickname =
      !rawNickname || LEGACY_DEFAULT_NICKNAMES.has(rawNickname)
        ? generateRandomUserNickname(gender)
        : rawNickname;
    return {
      ...defaultProfile,
      ...saved,
      nickname: resolvedNickname,
      gender,
    };
  });
  const [privacyMaskEnabled, setPrivacyMaskEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PRIVACY_MASK_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [slidingSummaryEnabled, setSlidingSummaryEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(SLIDING_SUMMARY_ENABLED_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [diagnosis, setDiagnosis] = useState<ProfileDiagnosis | null>(() =>
    readStorage(STORAGE_KEYS.diagnosis, null)
  );
  const [customPersonas, setCustomPersonas] = useState<Persona[]>(() =>
    readStorage(STORAGE_KEYS.customPersonas, [])
  );
  const [ephemeralRandomByGender, setEphemeralRandomByGender] = useState<
    Record<UserGender, Persona>
  >(() => ({
    female: generateRandomPersona('female', { idPrefix: 'rand-init' }),
    male: generateRandomPersona('male', { idPrefix: 'rand-init' }),
  }));
  const [personaTraitOverrides, setPersonaTraitOverrides] = useState<
    Record<string, PersonalityTraitId[]>
  >(() => readStorage('tongpin_persona_traits_v1', {}));
  const [intelItems, setIntelItems] = useState<WebIntelItem[]>(() => {
    const raw = readStorage<WebIntelItem[]>(STORAGE_KEYS.intel, []);
    const allPresets = [
      ...PRESET_INTEL_TOPICS_BY_GENDER.male,
      ...PRESET_INTEL_TOPICS_BY_GENDER.female,
    ];
    return deduplicateWebIntelItems(raw, allPresets).items;
  });
  const [debriefs, setDebriefs] = useState<SessionDebrief[]>(() =>
    readStorage(STORAGE_KEYS.debriefs, [])
  );
  const [trainingMetrics, setTrainingMetrics] = useState<TrainingMetrics>(() => {
    const saved = readStorage<Partial<TrainingMetrics>>(STORAGE_KEYS.trainingMetrics, {});
    return {
      ...DEFAULT_TRAINING_METRICS,
      ...saved,
      bestDimensionScores: {
        ...DEFAULT_TRAINING_METRICS.bestDimensionScores,
        ...(saved.bestDimensionScores ?? {}),
      },
      currentPositiveStreak: saved.currentPositiveStreak ?? 0,
      maxPositiveStreak: saved.maxPositiveStreak ?? 0,
      bestBalancedMinScore: saved.bestBalancedMinScore ?? 0,
      stagesPracticed: Array.isArray(saved.stagesPracticed) ? saved.stagesPracticed : [],
      scriptsPlayed: Array.isArray(saved.scriptsPlayed) ? saved.scriptsPlayed : [],
      personasPracticed: Array.isArray(saved.personasPracticed) ? saved.personasPracticed : [],
      hardModeMaxAffinity: saved.hardModeMaxAffinity ?? 0,
      difficultyBoostClears: saved.difficultyBoostClears ?? 0,
      difficultyBoostBonusPoints: saved.difficultyBoostBonusPoints ?? 0,
      approachTurns: saved.approachTurns ?? 0,
      approachPositiveTurns: saved.approachPositiveTurns ?? 0,
      approachMaxAffinity: saved.approachMaxAffinity ?? 0,
      approachMaxComfort: saved.approachMaxComfort ?? 0,
      approachEnvObservedCount: saved.approachEnvObservedCount ?? 0,
      refusalScenariosHandled: Array.isArray(saved.refusalScenariosHandled)
        ? saved.refusalScenariosHandled
        : [],
      refusalTurnsHandled: saved.refusalTurnsHandled ?? 0,
      refusalMaxCoefficient: saved.refusalMaxCoefficient ?? 0,
      intenseRefusalCleared: saved.intenseRefusalCleared ?? 0,
      challengesCompletedCount: saved.challengesCompletedCount ?? 0,
      completedChallengeIds: Array.isArray(saved.completedChallengeIds)
        ? saved.completedChallengeIds
        : [],
      intenseReactionDefusedCount: saved.intenseReactionDefusedCount ?? 0,
      challengeBonusPoints: saved.challengeBonusPoints ?? 0,
      gendersPracticed: Array.isArray(saved.gendersPracticed) ? saved.gendersPracticed : [],
      unlockedAt: saved.unlockedAt ?? {},
    };
  });
  const [dynamicBadges, setDynamicBadges] = useState<Record<string, DynamicBadgeRecord>>(() =>
    readStorage<Record<string, DynamicBadgeRecord>>(STORAGE_KEYS.dynamicBadges, {})
  );
  const dynamicBadgesRef = useRef<Record<string, DynamicBadgeRecord>>(dynamicBadges);
  dynamicBadgesRef.current = dynamicBadges;

  const { viewportMode } = useViewportLayout();

  const [featuredDynamicBadgeId, setFeaturedDynamicBadgeId] = useState<DynamicBadgeId | null>(() =>
    readStorage<DynamicBadgeId | null>(STORAGE_KEYS.featuredDynamicBadge, null)
  );
  const [achievementInitialView, setAchievementInitialView] =
    useState<AchievementCenterView>('medals');

  const [newlyUnlockedBanner, setNewlyUnlockedBanner] = useState<{
    id: string;
    title: string;
    subtitle: string;
    targetAchievementView?: AchievementCenterView;
  } | null>(null);
  const [pinnedSkillPaths, setPinnedSkillPaths] = useState<string[]>(() =>
    readStorage(STORAGE_KEYS.pinnedSkills, [])
  );
  const [builtInHobbyEntries, setBuiltInHobbyEntries] = useState<HobbyKnowledgeEntry[]>([]);
  const [customHobbyKnowledge, setCustomHobbyKnowledge] = useState<HobbyKnowledgeEntry[]>(() =>
    readStorage<HobbyKnowledgeEntry[]>(STORAGE_KEYS.hobbyKnowledge, [])
  );
  const [syncingHobbyTopics, setSyncingHobbyTopics] = useState<string[]>([]);
  const [hobbySyncError, setHobbySyncError] = useState<string | null>(null);
  const [autoLearnEnabled, setAutoLearnEnabled] = useState<boolean>(() =>
    readStorage(STORAGE_KEYS.autoLearn, true)
  );
  const [apiEngine, setApiEngine] = useState<ApiEngineId>(() => {
    const saved = readStorage<string>(STORAGE_KEYS.apiEngine, 'auto');
    if (saved === 'deepseek-chat') return 'deepseek-flash';
    if (saved === 'deepseek-reasoner') return 'deepseek-v4-pro';
    return saved as ApiEngineId;
  });
  const [availableEngines, setAvailableEngines] = useState<EngineOptionInfo[]>([]);
  const [runtimeApiConfig, setRuntimeApiConfig] = useState<RuntimeApiConfig>({
    defaultEngine: 'auto',
    deepseekFlashModel: 'deepseek-flash',
    deepseekProModel: 'deepseek-v4-pro',
    compatProviderId: 'env',
    compatModel: '',
    requestTimeoutMs: 30000,
    maxRetries: 2,
    enableAutoFailover: true,
  });
  const [serverSecretStatus, setServerSecretStatus] = useState<ServerSecretStatus | null>(null);
  const [compatProviderPresets, setCompatProviderPresets] = useState<CompatProviderPreset[]>([]);
  const [isRefreshingEngineStatus, setIsRefreshingEngineStatus] = useState(false);
  const [lastUsedModel, setLastUsedModel] = useState<string | null>(null);
  const [lastFallbackTriggered, setLastFallbackTriggered] = useState<boolean>(false);

  const [selectedPersonaId, setSelectedPersonaId] = useState<string>(() => {
    const targetGender = getTargetGender(userProfile.gender);
    const matchingCustom = customPersonas.filter(
      (p) => (p.gender ?? 'female') === targetGender
    );
    if (matchingCustom.length > 0) {
      return matchingCustom[0].id;
    }
    return ephemeralRandomByGender[targetGender].id;
  });
  const [selectedStageId, setSelectedStageId] = useState<TrainingStageId>('icebreaker');
  const [resetSignal, setResetSignal] = useState(0);

  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [diagnoseError, setDiagnoseError] = useState<string | null>(null);
  const [isLearningIntel, setIsLearningIntel] = useState(false);
  const [learningTargetId, setLearningTargetId] = useState<string | null>(null);
  const [learningError, setLearningError] = useState<string | null>(null);
  const [isCuratingIntel, setIsCuratingIntel] = useState(false);
  const [lastCurateReport, setLastCurateReport] = useState<WebIntelCurateReport | null>(null);

  const initialAutoLearnTriggered = useRef(false);

  const fetchEngineStatus = useCallback(async (): Promise<EngineOptionInfo[]> => {
    setIsRefreshingEngineStatus(true);
    try {
      const res = await fetch('/api/engine/status');
      const data = await parseSafeJson<{
        engines?: EngineOptionInfo[];
        runtimeConfig?: RuntimeApiConfig;
        secretStatus?: ServerSecretStatus;
        providerPresets?: CompatProviderPreset[];
      }>(res, '获取通道状态失败');
      const nextEngines = Array.isArray(data.engines) ? (data.engines as EngineOptionInfo[]) : [];
      if (nextEngines.length > 0) {
        setAvailableEngines(nextEngines);
        setApiEngine((currentEngine) => {
          const currentInfo = nextEngines.find((e) => e.id === currentEngine);
          if (currentInfo?.available) return currentEngine;
          const autoInfo = nextEngines.find((e) => e.id === 'auto' && e.available);
          if (autoInfo) return 'auto';
          const firstAvailable = nextEngines.find((e) => e.available);
          return firstAvailable ? firstAvailable.id : currentEngine;
        });
      }
      if (data.runtimeConfig) {
        setRuntimeApiConfig(data.runtimeConfig as RuntimeApiConfig);
      }
      if (data.secretStatus) {
        setServerSecretStatus(data.secretStatus as ServerSecretStatus);
      }
      if (Array.isArray(data.providerPresets)) {
        setCompatProviderPresets(data.providerPresets as CompatProviderPreset[]);
      }
      return nextEngines;
    } catch {
      // Fallback list inside EngineSwitcherBar handles initial state cleanly
      return [];
    } finally {
      setIsRefreshingEngineStatus(false);
    }
  }, []);

  useEffect(() => {
    void fetchEngineStatus();
  }, [fetchEngineStatus]);

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      try {
        const res = await fetch('/api/hobby-kb/catalog');
        if (!res.ok) return;
        const data = await parseSafeJson<{
          builtInEntries?: HobbyKnowledgeEntry[];
        }>(res, '加载知识库目录失败');
        if (active && Array.isArray(data.builtInEntries)) {
          setBuiltInHobbyEntries(data.builtInEntries);
        }
      } catch {
        // Non-blocking initial catalog fetch
      }
    };
    void loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveApiConfig = useCallback(async (nextConfig: RuntimeApiConfig): Promise<EngineOptionInfo[]> => {
    const res = await fetch('/api/engine/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextConfig),
    });
    const data = await parseSafeJson<{
      runtimeConfig?: RuntimeApiConfig;
      engines?: EngineOptionInfo[];
      secretStatus?: ServerSecretStatus;
    }>(res, '保存 API 配置失败');
    if (!res.ok) {
      throw new Error(data.error || '保存 API 配置失败');
    }
    if (data.runtimeConfig) {
      setRuntimeApiConfig(data.runtimeConfig as RuntimeApiConfig);
    }
    const nextEngines = Array.isArray(data.engines) ? (data.engines as EngineOptionInfo[]) : [];
    if (nextEngines.length > 0) {
      setAvailableEngines(nextEngines);
    }
    if (data.secretStatus) {
      setServerSecretStatus(data.secretStatus as ServerSecretStatus);
    }
    return nextEngines;
  }, []);

  const handleResetApiConfig = useCallback(async (): Promise<EngineOptionInfo[]> => {
    const res = await fetch('/api/engine/config/reset', {
      method: 'POST',
    });
    const data = await parseSafeJson<{
      runtimeConfig?: RuntimeApiConfig;
      engines?: EngineOptionInfo[];
      secretStatus?: ServerSecretStatus;
    }>(res, '重置 API 配置失败');
    if (!res.ok) {
      throw new Error(data.error || '重置 API 配置失败');
    }
    if (data.runtimeConfig) {
      setRuntimeApiConfig(data.runtimeConfig as RuntimeApiConfig);
    }
    const nextEngines = Array.isArray(data.engines) ? (data.engines as EngineOptionInfo[]) : [];
    if (nextEngines.length > 0) {
      setAvailableEngines(nextEngines);
    }
    if (data.secretStatus) {
      setServerSecretStatus(data.secretStatus as ServerSecretStatus);
    }
    return nextEngines;
  }, []);

  useEffect(() => {
    try {
      if (isUserProfileNonEmpty(userProfile)) {
        localStorage.removeItem(PRIVACY_WIPED_STORAGE_KEY);
        localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(userProfile));
      } else {
        localStorage.removeItem(STORAGE_KEYS.profile);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [userProfile]);

  useEffect(() => {
    try {
      if (privacyMaskEnabled) {
        localStorage.setItem(PRIVACY_MASK_STORAGE_KEY, 'true');
      } else {
        localStorage.removeItem(PRIVACY_MASK_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [privacyMaskEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(SLIDING_SUMMARY_ENABLED_STORAGE_KEY, String(slidingSummaryEnabled));
    } catch {
      // Ignore storage access errors
    }
  }, [slidingSummaryEnabled]);

  useEffect(() => {
    if (diagnosis) {
      localStorage.setItem(STORAGE_KEYS.diagnosis, JSON.stringify(diagnosis));
    } else {
      localStorage.removeItem(STORAGE_KEYS.diagnosis);
    }
  }, [diagnosis]);

  useEffect(() => {
    if (customPersonas.length > 0) {
      localStorage.setItem(STORAGE_KEYS.customPersonas, JSON.stringify(customPersonas));
    } else {
      localStorage.removeItem(STORAGE_KEYS.customPersonas);
    }
  }, [customPersonas]);

  useEffect(() => {
    try {
      if (Object.keys(personaTraitOverrides).length > 0) {
        localStorage.setItem('tongpin_persona_traits_v1', JSON.stringify(personaTraitOverrides));
      } else {
        localStorage.removeItem('tongpin_persona_traits_v1');
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [personaTraitOverrides]);

  useEffect(() => {
    if (intelItems.length > 0) {
      localStorage.setItem(STORAGE_KEYS.intel, JSON.stringify(intelItems));
    } else {
      localStorage.removeItem(STORAGE_KEYS.intel);
    }
  }, [intelItems]);

  useEffect(() => {
    if (debriefs.length > 0) {
      localStorage.setItem(STORAGE_KEYS.debriefs, JSON.stringify(debriefs));
    } else {
      localStorage.removeItem(STORAGE_KEYS.debriefs);
    }
  }, [debriefs]);

  useEffect(() => {
    const hasMetricsData =
      trainingMetrics.totalTurns > 0 ||
      Object.keys(trainingMetrics.unlockedAt).length > 0 ||
      Boolean(trainingMetrics.equippedTitleId) ||
      (trainingMetrics.difficultyBoostClears ?? 0) > 0 ||
      (trainingMetrics.difficultyBoostBonusPoints ?? 0) > 0 ||
      (trainingMetrics.approachEnvObservedCount ?? 0) > 0 ||
      (trainingMetrics.approachTurns ?? 0) > 0 ||
      (trainingMetrics.challengesCompletedCount ?? 0) > 0 ||
      (trainingMetrics.challengeBonusPoints ?? 0) > 0;
    if (hasMetricsData) {
      localStorage.setItem(STORAGE_KEYS.trainingMetrics, JSON.stringify(trainingMetrics));
    } else {
      localStorage.removeItem(STORAGE_KEYS.trainingMetrics);
    }
  }, [trainingMetrics]);

  useEffect(() => {
    if (Object.keys(dynamicBadges).length > 0) {
      localStorage.setItem(STORAGE_KEYS.dynamicBadges, JSON.stringify(dynamicBadges));
    } else {
      localStorage.removeItem(STORAGE_KEYS.dynamicBadges);
    }
  }, [dynamicBadges]);

  useEffect(() => {
    if (featuredDynamicBadgeId) {
      localStorage.setItem(
        STORAGE_KEYS.featuredDynamicBadge,
        JSON.stringify(featuredDynamicBadgeId)
      );
    } else {
      localStorage.removeItem(STORAGE_KEYS.featuredDynamicBadge);
    }
  }, [featuredDynamicBadgeId]);

  const evaluatedAchievements = useMemo(
    () => evaluateAchievements(trainingMetrics, debriefs),
    [trainingMetrics, debriefs]
  );

  // Detect newly unlocked achievements, persist timestamp, and surface subtle notification
  useEffect(() => {
    const newlyUnlocked = evaluatedAchievements.filter(
      (a) => a.progress.unlocked && !trainingMetrics.unlockedAt[a.id]
    );
    if (newlyUnlocked.length === 0) return;

    const nowIso = new Date().toISOString();
    setTrainingMetrics((prev) => {
      const nextUnlocked = { ...prev.unlockedAt };
      let changed = false;
      for (const item of newlyUnlocked) {
        if (!nextUnlocked[item.id]) {
          nextUnlocked[item.id] = nowIso;
          changed = true;
        }
      }
      if (!changed) return prev;
      return {
        ...prev,
        unlockedAt: nextUnlocked,
        equippedTitleId: prev.equippedTitleId ?? newlyUnlocked[0].id,
      };
    });

    const spotlight = newlyUnlocked[0];
    setNewlyUnlockedBanner({
      id: spotlight.id,
      title: spotlight.title,
      subtitle: spotlight.subtitle,
    });
  }, [evaluatedAchievements, trainingMetrics.unlockedAt]);

  useEffect(() => {
    if (!newlyUnlockedBanner) return;
    const timer = window.setTimeout(() => {
      setNewlyUnlockedBanner(null);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [newlyUnlockedBanner]);

  useEffect(() => {
    if (pinnedSkillPaths.length > 0) {
      localStorage.setItem(STORAGE_KEYS.pinnedSkills, JSON.stringify(pinnedSkillPaths));
    } else {
      localStorage.removeItem(STORAGE_KEYS.pinnedSkills);
    }
  }, [pinnedSkillPaths]);

  useEffect(() => {
    if (customHobbyKnowledge.length > 0) {
      localStorage.setItem(STORAGE_KEYS.hobbyKnowledge, JSON.stringify(customHobbyKnowledge));
    } else {
      localStorage.removeItem(STORAGE_KEYS.hobbyKnowledge);
    }
  }, [customHobbyKnowledge]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.autoLearn, JSON.stringify(autoLearnEnabled));
  }, [autoLearnEnabled]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.apiEngine, JSON.stringify(apiEngine));
  }, [apiEngine]);

  const handleEngineResponse = useCallback((usedModel?: string, fallbackTriggered?: boolean) => {
    if (usedModel) {
      setLastUsedModel(usedModel);
      setLastFallbackTriggered(Boolean(fallbackTriggered));
    }
  }, []);

  const handleSwitchToFastEngine = useCallback(() => {
    const hasDeepSeek = availableEngines.some(
      (e) => e.id === 'deepseek-flash' && e.available
    );
    const hasFastGemini = availableEngines.some(
      (e) => e.id === 'gemini-3.1-flash-lite' && e.available
    );
    const hasCompat = availableEngines.some(
      (e) => e.id === 'openai-compat' && e.available
    );
    if (hasDeepSeek) {
      setApiEngine('deepseek-flash');
    } else if (hasFastGemini) {
      setApiEngine('gemini-3.1-flash-lite');
    } else if (hasCompat) {
      setApiEngine('openai-compat');
    } else {
      setApiEngine('auto');
    }
    setLearningError(null);
    setDiagnoseError(null);
  }, [availableEngines]);

  const handleLearnTopic = useCallback(
    async (
      query: string,
      category: WebIntelItem['category'],
      options?: { presetId?: string; overrideEngine?: ApiEngineId }
    ) => {
      const cleanQuery = query.trim();
      if (!cleanQuery) return;
      setIsLearningIntel(true);
      setLearningTargetId(options?.presetId ?? cleanQuery);
      setLearningError(null);
      try {
        const res = await fetch('/api/intel/learn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: cleanQuery,
            category,
            userProfile: buildPrivacySafeProfile(userProfile, privacyMaskEnabled),
            apiEngine: options?.overrideEngine ?? apiEngine,
          }),
        });
        const data = await parseSafeJson<{
          intelItem?: WebIntelItem;
          usedModel?: string;
          fallbackTriggered?: boolean;
        }>(res, '联网学习请求失败');
        if (!res.ok) {
          throw new Error(data.error || '联网学习请求失败');
        }
        handleEngineResponse(data.usedModel, data.fallbackTriggered);
        if (data.intelItem) {
          const freshItem: WebIntelItem = {
            ...(data.intelItem as WebIntelItem),
            category,
            presetId: options?.presetId ?? (data.intelItem as WebIntelItem).presetId,
            sourceQuery: cleanQuery,
          };
          const genderPresets = PRESET_INTEL_TOPICS_BY_GENDER[userProfile.gender];
          setIntelItems((prev) => upsertWebIntelItem(prev, freshItem, genderPresets, 24));
        }
      } catch (err) {
        setLearningError(err instanceof Error ? err.message : '联网检索异常，请稍后重试');
      } finally {
        setIsLearningIntel(false);
        setLearningTargetId(null);
      }
    },
    [userProfile, privacyMaskEnabled, apiEngine, handleEngineResponse]
  );

  const handleDeduplicateIntel = useCallback((): number => {
    const genderPresets = PRESET_INTEL_TOPICS_BY_GENDER[userProfile.gender];
    let removed = 0;
    setIntelItems((prev) => {
      const res = deduplicateWebIntelItems(prev, genderPresets);
      removed = res.removedCount;
      return res.items;
    });
    return removed;
  }, [userProfile.gender]);

  const handleCurateIntel = useCallback(async () => {
    const currentItems = intelItemsRef.current;
    if (currentItems.length === 0 || isCuratingIntel) return;
    setIsCuratingIntel(true);
    setLearningError(null);
    try {
      const res = await fetch('/api/intel/curate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intelItems: currentItems,
          userProfile: buildPrivacySafeProfile(userProfile, privacyMaskEnabled),
          apiEngine,
        }),
      });
      const data = await parseSafeJson<{
        intelItems?: WebIntelItem[];
        report?: WebIntelCurateReport;
        usedModel?: string;
        fallbackTriggered?: boolean;
      }>(res, '智能梳理知识库失败');
      if (!res.ok) {
        throw new Error(data.error || '智能梳理知识库失败');
      }
      handleEngineResponse(data.usedModel, data.fallbackTriggered);
      if (Array.isArray(data.intelItems) && data.intelItems.length > 0) {
        const genderPresets = PRESET_INTEL_TOPICS_BY_GENDER[userProfile.gender];
        const deduped = deduplicateWebIntelItems(data.intelItems as WebIntelItem[], genderPresets);
        setIntelItems(deduped.items);
        if (data.report) {
          const baseReport = data.report as WebIntelCurateReport;
          setLastCurateReport({
            ...baseReport,
            curatedCount: deduped.items.length,
            mergedCount: baseReport.mergedCount + deduped.removedCount,
          });
        }
      }
    } catch (err) {
      setLearningError(err instanceof Error ? err.message : '智能梳理失败，请稍后重试');
    } finally {
      setIsCuratingIntel(false);
    }
  }, [isCuratingIntel, userProfile, privacyMaskEnabled, apiEngine, handleEngineResponse]);

  // Automatic real-time web-connected learning on boot (if empty OR stale > 24h) & balanced periodic coverage
  const hasAnyAvailableEngine = useMemo(
    () => availableEngines.some((e) => e.available),
    [availableEngines]
  );
  const intelItemsRef = useRef(intelItems);
  intelItemsRef.current = intelItems;

  useEffect(() => {
    if (!autoLearnEnabled || !hasAnyAvailableEngine) return;
    const presetTopics = PRESET_INTEL_TOPICS_BY_GENDER[userProfile.gender];

    const latestLearnedAt = intelItems[0]?.learnedAt ? Date.parse(intelItems[0].learnedAt) : 0;
    const isIntelStale =
      intelItems.length === 0 ||
      !Number.isFinite(latestLearnedAt) ||
      Date.now() - latestLearnedAt > 24 * 60 * 60 * 1000;

    if (!initialAutoLearnTriggered.current && isIntelStale) {
      initialAutoLearnTriggered.current = true;
      const pickPreset = pickNextAutoLearnPreset(intelItems, presetTopics, 24);
      if (pickPreset) {
        void handleLearnTopic(pickPreset.query, pickPreset.category, {
          presetId: pickPreset.id,
        });
      }
    }

    const intervalId = window.setInterval(() => {
      const nextPreset = pickNextAutoLearnPreset(intelItemsRef.current, presetTopics, 24);
      if (nextPreset) {
        void handleLearnTopic(nextPreset.query, nextPreset.category, {
          presetId: nextPreset.id,
        });
      }
    }, 30 * 60 * 1000);

    return () => window.clearInterval(intervalId);
  }, [autoLearnEnabled, hasAnyAvailableEngine, intelItems, userProfile.gender, handleLearnTopic]);

  const handleSyncCustomHobbies = useCallback(
    async (
      topics: Array<{ name: string; category: 'game' | 'hobby' }>,
      forceRefresh = false
    ) => {
      const cleaned = topics
        .map((t) => ({ name: t.name.trim(), category: t.category }))
        .filter((t) => t.name.length >= 2);
      if (cleaned.length === 0) return;

      const names = cleaned.map((t) => t.name);
      setSyncingHobbyTopics((prev) => Array.from(new Set([...prev, ...names])));
      setHobbySyncError(null);
      try {
        const res = await fetch('/api/hobby-kb/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topics: cleaned,
            apiEngine,
            forceRefresh,
          }),
        });
        const data = await parseSafeJson<HobbyKnowledgeSyncResult>(
          res,
          '联网核验游戏与兴趣知识库失败'
        );
        if (!res.ok) {
          throw new Error(data.error || '联网核验游戏与兴趣知识库失败');
        }
        handleEngineResponse(data.usedModel, data.fallbackTriggered);
        const syncedEntries = Array.isArray(data.entries)
          ? data.entries.filter((e) => e.source === 'web_synced')
          : [];
        if (syncedEntries.length > 0) {
          setCustomHobbyKnowledge((prev) => {
            const map = new Map<string, HobbyKnowledgeEntry>();
            for (const item of prev) {
              map.set(item.canonicalName.toLowerCase(), item);
            }
            for (const item of syncedEntries) {
              map.set(item.canonicalName.toLowerCase(), item);
            }
            return Array.from(map.values()).slice(-40);
          });
        }
        if (Array.isArray(data.failedTopics) && data.failedTopics.length > 0) {
          setHobbySyncError(
            `「${data.failedTopics.join('、')}」暂时联网核验失败，可稍后点击重新联网核验。`
          );
        }
      } catch (err) {
        setHobbySyncError(err instanceof Error ? err.message : '联网更新知识库失败，请稍后重试');
      } finally {
        setSyncingHobbyTopics((prev) => prev.filter((n) => !names.includes(n)));
      }
    },
    [apiEngine, handleEngineResponse]
  );

  // Auto-sync uncovered user games/hobbies and refresh custom web-synced KB entries older than 7 days
  const initialHobbyRefreshRef = useRef(false);
  useEffect(() => {
    if (!autoLearnEnabled || initialHobbyRefreshRef.current || builtInHobbyEntries.length === 0) {
      return;
    }
    initialHobbyRefreshRef.current = true;

    const STALE_HOBBY_KB_MS = 7 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    const matchesAnyEntry = (topicName: string, list: HobbyKnowledgeEntry[]) => {
      const norm = topicName.trim().toLowerCase();
      return list.some(
        (e) =>
          e.canonicalName.toLowerCase() === norm ||
          e.aliases.some((a) => a.toLowerCase() === norm || norm.includes(a.toLowerCase()))
      );
    };

    const uncoveredTopics: Array<{ name: string; category: 'game' | 'hobby' }> = [];
    for (const g of userProfile.favoriteGames) {
      if (!matchesAnyEntry(g, builtInHobbyEntries) && !matchesAnyEntry(g, customHobbyKnowledge)) {
        uncoveredTopics.push({ name: g, category: 'game' });
      }
    }
    for (const h of userProfile.otherHobbies) {
      if (!matchesAnyEntry(h, builtInHobbyEntries) && !matchesAnyEntry(h, customHobbyKnowledge)) {
        uncoveredTopics.push({ name: h, category: 'hobby' });
      }
    }

    const staleTopics: Array<{ name: string; category: 'game' | 'hobby' }> = customHobbyKnowledge
      .filter((entry) => {
        const ts = entry.updatedAt ? Date.parse(entry.updatedAt) : 0;
        return !Number.isFinite(ts) || now - ts > STALE_HOBBY_KB_MS;
      })
      .slice(0, 4)
      .map((entry) => ({ name: entry.canonicalName, category: entry.category }));

    if (uncoveredTopics.length > 0) {
      void handleSyncCustomHobbies(uncoveredTopics.slice(0, 6), false);
    }
    if (staleTopics.length > 0) {
      void handleSyncCustomHobbies(staleTopics, true);
    }
  }, [
    autoLearnEnabled,
    builtInHobbyEntries,
    customHobbyKnowledge,
    userProfile.favoriteGames,
    userProfile.otherHobbies,
    handleSyncCustomHobbies,
  ]);

  const handleRunDiagnosis = async (profileToUse: UserProfile) => {
    setIsDiagnosing(true);
    setDiagnoseError(null);
    try {
      const res = await fetch('/api/profile/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: buildPrivacySafeProfile(profileToUse, privacyMaskEnabled),
          intelItems,
          apiEngine,
          customHobbyKnowledge,
        }),
      });
      const data = await parseSafeJson<{
        diagnosis?: ProfileDiagnosis;
        usedModel?: string;
        fallbackTriggered?: boolean;
      }>(res, '生成专属诊断失败');
      if (!res.ok) throw new Error(data.error || '生成专属诊断失败');
      handleEngineResponse(data.usedModel, data.fallbackTriggered);
      if (data.diagnosis) {
        setDiagnosis(data.diagnosis as ProfileDiagnosis);
      }
    } catch (err) {
      setDiagnoseError(err instanceof Error ? err.message : '诊断服务异常');
    } finally {
      setIsDiagnosing(false);
    }
  };

  const handleTogglePinSkill = (docPath: string) => {
    setPinnedSkillPaths((prev) => {
      if (prev.includes(docPath)) {
        return prev.filter((p) => p !== docPath);
      }
      if (prev.length >= 2) {
        return [prev[1], docPath];
      }
      return [...prev, docPath];
    });
  };

  const handleStartNewDrill = () => {
    setActiveView('arena');
    setResetSignal((n) => n + 1);
  };

  const targetPersonaGender = getTargetGender(userProfile.gender);

  const allPersonas = useMemo(() => {
    const genderCustom = customPersonas.filter(
      (p) => (p.gender ?? 'female') === targetPersonaGender
    );
    const activeBaseList =
      genderCustom.length > 0 ? genderCustom : [ephemeralRandomByGender[targetPersonaGender]];
    return activeBaseList.map((p) =>
      personaTraitOverrides[p.id]
        ? { ...p, personalityTraits: personaTraitOverrides[p.id] }
        : p
    );
  }, [customPersonas, ephemeralRandomByGender, targetPersonaGender, personaTraitOverrides]);

  const handleUpdatePersonaTraits = useCallback(
    (personaId: string, traits: PersonalityTraitId[] | null) => {
      setPersonaTraitOverrides((prev) => {
        const next = { ...prev };
        if (!traits || traits.length === 0) {
          delete next[personaId];
        } else {
          next[personaId] = traits;
        }
        return next;
      });
    },
    []
  );

  // Keep selectedPersonaId always pointing to a persona in the active gender edition
  useEffect(() => {
    if (allPersonas.length > 0 && !allPersonas.some((p) => p.id === selectedPersonaId)) {
      setSelectedPersonaId(allPersonas[0].id);
    }
  }, [allPersonas, selectedPersonaId]);

  const handleSwitchGender = useCallback((nextGender: UserGender) => {
    setUserProfile((prev) => {
      if (prev.gender === nextGender) return prev;
      const prevDefault = prev.gender === 'female' ? DEFAULT_FEMALE_PROFILE : DEFAULT_MALE_PROFILE;
      const nextDefault = getDefaultProfileForGender(nextGender);
      const sameArray = (a: string[], b: string[]) =>
        a.length === b.length && a.every((v, i) => v === b[i]);

      return {
        ...prev,
        gender: nextGender,
        nickname: isAutoOrLegacyNickname(prev.nickname)
          ? generateRandomUserNickname(nextGender, prev.nickname)
          : prev.nickname,
        occupation:
          prev.occupation === prevDefault.occupation ? nextDefault.occupation : prev.occupation,
        socialTraits: sameArray(prev.socialTraits, prevDefault.socialTraits)
          ? nextDefault.socialTraits
          : prev.socialTraits,
        painPoints: sameArray(prev.painPoints, prevDefault.painPoints)
          ? nextDefault.painPoints
          : prev.painPoints,
        idealPartnerTraits:
          prev.idealPartnerTraits === prevDefault.idealPartnerTraits
            ? nextDefault.idealPartnerTraits
            : prev.idealPartnerTraits,
        additionalBackground:
          prev.additionalBackground === prevDefault.additionalBackground
            ? nextDefault.additionalBackground
            : prev.additionalBackground,
      };
    });
  }, []);

  const handleRerollRandomPersona = useCallback(() => {
    const excludeNames = allPersonas.map((p) => p.name);
    const fresh = generateRandomPersona(targetPersonaGender, {
      userGames: userProfile.favoriteGames,
      excludeNames,
      idPrefix: 'rand-init',
    });
    const genderCustomCount = customPersonas.filter(
      (p) => (p.gender ?? 'female') === targetPersonaGender
    ).length;

    if (genderCustomCount === 0) {
      setEphemeralRandomByGender((prev) => ({
        ...prev,
        [targetPersonaGender]: fresh,
      }));
    } else {
      setCustomPersonas((prev) => [...prev, fresh]);
    }
    setSelectedPersonaId(fresh.id);
  }, [allPersonas, customPersonas, targetPersonaGender, userProfile.favoriteGames]);

  const handleDeletePersona = (personaId: string) => {
    const isEphemeral = ephemeralRandomByGender[targetPersonaGender].id === personaId;
    if (isEphemeral) {
      const fresh = generateRandomPersona(targetPersonaGender, {
        userGames: userProfile.favoriteGames,
        excludeNames: [ephemeralRandomByGender[targetPersonaGender].name],
        idPrefix: 'rand-init',
      });
      setEphemeralRandomByGender((prev) => ({
        ...prev,
        [targetPersonaGender]: fresh,
      }));
      setSelectedPersonaId(fresh.id);
      return;
    }

    const remaining = allPersonas.filter((p) => p.id !== personaId);
    setCustomPersonas((prev) => prev.filter((p) => p.id !== personaId));

    if (remaining.length === 0) {
      const fresh = generateRandomPersona(targetPersonaGender, {
        userGames: userProfile.favoriteGames,
        excludeNames: allPersonas.map((p) => p.name),
        idPrefix: 'rand-init',
      });
      setEphemeralRandomByGender((prev) => ({
        ...prev,
        [targetPersonaGender]: fresh,
      }));
      setSelectedPersonaId(fresh.id);
    } else if (selectedPersonaId === personaId) {
      const deletedIdx = allPersonas.findIndex((p) => p.id === personaId);
      const nextPersona = remaining[Math.min(deletedIdx, remaining.length - 1)] ?? remaining[0];
      setSelectedPersonaId(nextPersona.id);
    }
  };

  const handleRestorePersona = (persona: Persona) => {
    setCustomPersonas((prev) =>
      prev.some((p) => p.id === persona.id) ? prev : [...prev, persona]
    );
    setSelectedPersonaId(persona.id);
  };

  const handleRecordApproachEnvObserve = useCallback(() => {
    setTrainingMetrics((prev) => ({
      ...prev,
      approachEnvObservedCount: (prev.approachEnvObservedCount ?? 0) + 1,
    }));
  }, []);

  const handleRecordTurnPerformance = useCallback(
    (payload: {
      stageId: TrainingStageId;
      personaId: string;
      personaDifficulty: Persona['difficulty'];
      userGender: UserGender;
      newAffinity: number;
      affinityDelta: number;
      dimensionScores: CoachDimensionScores;
      reciprocitySignal: CoachAnalysis['reciprocitySignal'];
      handledTwist: boolean;
      scriptId: string | null;
      isBlindboxPersona: boolean;
      difficultyBoost?: boolean;
      offlineSocialComfort?: number;
      offlineDistanceSignal?: OfflineDistanceSignal;
      refusalScenarioId?: OfflineRefusalScenarioId;
      frustrationCoefficient?: number;
      boundaryFlag?: boolean;
    }) => {
      setTrainingMetrics((prev) => {
        const isPositive = payload.reciprocitySignal === '积极互惠';
        const nextStreak = isPositive ? (prev.currentPositiveStreak || 0) + 1 : 0;
        const turnBalancedMin = Math.min(
          payload.dimensionScores.humor || 0,
          payload.dimensionScores.empathy || 0,
          payload.dimensionScores.topicContinuity || 0,
          payload.dimensionScores.attraction || 0,
          payload.dimensionScores.sincerity || 0
        );
        const prevPersonas = prev.personasPracticed ?? [];
        const prevGenders = prev.gendersPracticed ?? [];
        const isApproachStage = payload.stageId === 'stranger_approach';
        const activeRefusalId =
          isApproachStage && payload.refusalScenarioId && payload.refusalScenarioId !== 'none'
            ? payload.refusalScenarioId
            : null;
        const prevRefusalScenarios = prev.refusalScenariosHandled ?? [];
        const nextRefusalScenarios =
          activeRefusalId && !prevRefusalScenarios.includes(activeRefusalId)
            ? [...prevRefusalScenarios, activeRefusalId]
            : prevRefusalScenarios;
        const coeff = payload.frustrationCoefficient ?? 0;
        const isHighPressureRefusal =
          Boolean(activeRefusalId) &&
          (activeRefusalId === 'intense_hostile' || coeff >= 1.3);
        const passedHighPressureTurn =
          isHighPressureRefusal &&
          !payload.boundaryFlag &&
          payload.affinityDelta > -4 &&
          ((payload.dimensionScores.empathy || 0) >= 78 ||
            (payload.dimensionScores.sincerity || 0) >= 78);

        return {
          ...prev,
          totalTurns: prev.totalTurns + 1,
          maxAffinity: Math.max(prev.maxAffinity, payload.newAffinity),
          maxSingleTurnDelta: Math.max(prev.maxSingleTurnDelta, payload.affinityDelta),
          positiveReciprocityTurns: prev.positiveReciprocityTurns + (isPositive ? 1 : 0),
          currentPositiveStreak: nextStreak,
          maxPositiveStreak: Math.max(prev.maxPositiveStreak || 0, nextStreak),
          bestDimensionScores: {
            humor: Math.max(prev.bestDimensionScores.humor, payload.dimensionScores.humor || 0),
            empathy: Math.max(
              prev.bestDimensionScores.empathy,
              payload.dimensionScores.empathy || 0
            ),
            topicContinuity: Math.max(
              prev.bestDimensionScores.topicContinuity,
              payload.dimensionScores.topicContinuity || 0
            ),
            attraction: Math.max(
              prev.bestDimensionScores.attraction,
              payload.dimensionScores.attraction || 0
            ),
            sincerity: Math.max(
              prev.bestDimensionScores.sincerity,
              payload.dimensionScores.sincerity || 0
            ),
          },
          bestBalancedMinScore: Math.max(prev.bestBalancedMinScore || 0, turnBalancedMin),
          stagesPracticed: prev.stagesPracticed.includes(payload.stageId)
            ? prev.stagesPracticed
            : [...prev.stagesPracticed, payload.stageId],
          scriptsPlayed:
            payload.scriptId && !prev.scriptsPlayed.includes(payload.scriptId)
              ? [...prev.scriptsPlayed, payload.scriptId]
              : prev.scriptsPlayed,
          personasPracticed: prevPersonas.includes(payload.personaId)
            ? prevPersonas
            : [...prevPersonas, payload.personaId],
          hardModeMaxAffinity:
            payload.personaDifficulty === '高门槛慢热' || payload.difficultyBoost
              ? Math.max(prev.hardModeMaxAffinity || 0, payload.newAffinity)
              : prev.hardModeMaxAffinity || 0,
          gendersPracticed: prevGenders.includes(payload.userGender)
            ? prevGenders
            : [...prevGenders, payload.userGender],
          twistsHandled: prev.twistsHandled + (payload.handledTwist ? 1 : 0),
          blindboxPlayed: prev.blindboxPlayed + (payload.isBlindboxPersona ? 1 : 0),
          approachTurns: (prev.approachTurns ?? 0) + (isApproachStage ? 1 : 0),
          approachPositiveTurns:
            (prev.approachPositiveTurns ?? 0) +
            (isApproachStage && (isPositive || payload.offlineDistanceSignal === 'open') ? 1 : 0),
          approachMaxAffinity: isApproachStage
            ? Math.max(prev.approachMaxAffinity ?? 0, payload.newAffinity)
            : prev.approachMaxAffinity ?? 0,
          approachMaxComfort:
            isApproachStage && typeof payload.offlineSocialComfort === 'number'
              ? Math.max(prev.approachMaxComfort ?? 0, payload.offlineSocialComfort)
              : prev.approachMaxComfort ?? 0,
          refusalScenariosHandled: nextRefusalScenarios,
          refusalTurnsHandled: (prev.refusalTurnsHandled ?? 0) + (activeRefusalId ? 1 : 0),
          refusalMaxCoefficient: activeRefusalId
            ? Math.max(prev.refusalMaxCoefficient ?? 0, coeff)
            : prev.refusalMaxCoefficient ?? 0,
          intenseRefusalCleared:
            (prev.intenseRefusalCleared ?? 0) + (passedHighPressureTurn ? 1 : 0),
        };
      });
    },
    []
  );

  const handleCompleteChallengeMission = useCallback(
    (payload: {
      missionId: Exclude<ChallengeMissionId, 'none'>;
      missionTitle: string;
      rewardPoints: number;
    }) => {
      setTrainingMetrics((prev) => {
        const prevIds = prev.completedChallengeIds ?? [];
        const nextIds = prevIds.includes(payload.missionId)
          ? prevIds
          : [...prevIds, payload.missionId];
        return {
          ...prev,
          challengesCompletedCount: (prev.challengesCompletedCount ?? 0) + 1,
          completedChallengeIds: nextIds,
          intenseReactionDefusedCount:
            (prev.intenseReactionDefusedCount ?? 0) +
            (payload.missionId === 'defuse_intense_reaction' ? 1 : 0),
          challengeBonusPoints: (prev.challengeBonusPoints ?? 0) + payload.rewardPoints,
        };
      });
    },
    []
  );

  const handleClearProfile = useCallback((clearedProfile: UserProfile) => {
    setUserProfile(clearedProfile);
    setDiagnosis(null);
    setDiagnoseError(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.profile);
      localStorage.removeItem(STORAGE_KEYS.diagnosis);
      localStorage.setItem(PRIVACY_WIPED_STORAGE_KEY, '1');
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleClearPinnedSkills = useCallback(() => {
    setPinnedSkillPaths([]);
  }, []);

  const handleClearDiagnosis = useCallback(() => {
    setDiagnosis(null);
    setDiagnoseError(null);
  }, []);

  const handleDeleteDebrief = useCallback((id: string) => {
    setDebriefs((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearDebriefs = useCallback(() => {
    setDebriefs([]);
  }, []);

  const handleRestoreDebriefs = useCallback((snapshot: SessionDebrief[]) => {
    setDebriefs(snapshot);
  }, []);

  const handleClearCustomPersonas = useCallback(() => {
    setCustomPersonas([]);
    setPersonaTraitOverrides({});
    const targetGender = getTargetGender(userProfile.gender);
    const freshFemale = generateRandomPersona('female', { idPrefix: 'rand-init' });
    const freshMale = generateRandomPersona('male', { idPrefix: 'rand-init' });
    setEphemeralRandomByGender({ female: freshFemale, male: freshMale });
    setSelectedPersonaId(targetGender === 'male' ? freshMale.id : freshFemale.id);
  }, [userProfile.gender]);

  const handleClearIntel = useCallback(() => {
    setIntelItems([]);
    setLastCurateReport(null);
  }, []);

  const handleEvaluateSessionDynamicBadges = useCallback(
    (snapshot: DynamicBadgeSessionSnapshot): SessionAwardedDynamicBadge[] => {
      const { nextRecords, awarded } = evaluateAndMergeSessionDynamicBadges(
        snapshot,
        dynamicBadgesRef.current
      );
      if (awarded.length > 0) {
        dynamicBadgesRef.current = nextRecords;
        setDynamicBadges(nextRecords);
        setFeaturedDynamicBadgeId((prev) => {
          if (prev && isDynamicBadgeActive(nextRecords[prev])) {
            return prev;
          }
          return awarded[0].badgeId;
        });
      }
      return awarded;
    },
    []
  );

  const handleOpenDynamicBadges = useCallback(() => {
    setAchievementInitialView('dynamic');
    setActiveView('achievements');
  }, []);

  const handleClearMetrics = useCallback(() => {
    setTrainingMetrics({ ...DEFAULT_TRAINING_METRICS });
    dynamicBadgesRef.current = {};
    setDynamicBadges({});
    setFeaturedDynamicBadgeId(null);
    setNewlyUnlockedBanner(null);
  }, []);

  const handleClearAllPrivacyData = useCallback(async () => {
    const blankProfile = createBlankUserProfile(userProfile.gender);
    setUserProfile(blankProfile);
    setDiagnosis(null);
    setDiagnoseError(null);
    setDebriefs([]);
    setCustomPersonas([]);
    setPersonaTraitOverrides({});
    setIntelItems([]);
    setLastCurateReport(null);
    setTrainingMetrics({ ...DEFAULT_TRAINING_METRICS });
    dynamicBadgesRef.current = {};
    setDynamicBadges({});
    setFeaturedDynamicBadgeId(null);
    setNewlyUnlockedBanner(null);
    setPinnedSkillPaths([]);
    setCustomHobbyKnowledge([]);
    setSyncingHobbyTopics([]);
    setHobbySyncError(null);
    const targetGender = getTargetGender(userProfile.gender);
    const freshFemale = generateRandomPersona('female', { idPrefix: 'rand-init' });
    const freshMale = generateRandomPersona('male', { idPrefix: 'rand-init' });
    setEphemeralRandomByGender({ female: freshFemale, male: freshMale });
    setSelectedPersonaId(targetGender === 'male' ? freshMale.id : freshFemale.id);
    await wipeAllBrowserPrivacyData({ preserveEnginePreference: true });
    if (privacyMaskEnabled) {
      try {
        localStorage.setItem(PRIVACY_MASK_STORAGE_KEY, 'true');
      } catch {
        // Ignore storage access errors
      }
    }
    setResetSignal((n) => n + 1);
  }, [userProfile.gender, privacyMaskEnabled]);

  const handleRestoreProfileSnapshot = useCallback(
    (restoredProfile: UserProfile, restoredDiagnosis: ProfileDiagnosis | null) => {
      setUserProfile(restoredProfile);
      setDiagnosis(restoredDiagnosis);
      setDiagnoseError(null);
    },
    []
  );

  const handleEquipTitle = useCallback((achievementId: string | null) => {
    setTrainingMetrics((prev) => ({
      ...prev,
      equippedTitleId: achievementId,
    }));
  }, []);

  return (
    <div
      data-viewport={viewportMode}
      className={`flex flex-col bg-[#F7F8FA] text-[#111827] ${
        activeView === 'arena' ? 'app-shell-arena' : 'min-h-[100dvh]'
      }`}
    >
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onStartNewDrill={handleStartNewDrill}
      />

      <EngineSwitcherBar
        engines={availableEngines}
        selectedEngine={apiEngine}
        onSelectEngine={setApiEngine}
        lastUsedModel={lastUsedModel}
        lastFallbackTriggered={lastFallbackTriggered}
        onOpenApiConfig={() => setActiveView('api-config')}
        isApiConfigActive={activeView === 'api-config'}
      />

      <main
        className={`flex-1 ${
          activeView === 'arena' ? 'app-main-arena' : 'pb-20 md:pb-0'
        }`}
      >
        {activeView === 'arena' && (
          <TrainingArena
            userProfile={userProfile}
            personas={allPersonas}
            selectedPersonaId={selectedPersonaId}
            selectedStageId={selectedStageId}
            intelItems={intelItems}
            pinnedSkillPaths={pinnedSkillPaths}
            customHobbyKnowledge={customHobbyKnowledge}
            apiEngine={apiEngine}
            viewportMode={viewportMode}
            privacyMaskEnabled={privacyMaskEnabled}
            slidingSummaryEnabled={slidingSummaryEnabled}
            onToggleSlidingSummary={() => setSlidingSummaryEnabled((v) => !v)}
            onSyncCustomHobbies={handleSyncCustomHobbies}
            onSwitchGender={handleSwitchGender}
            onSwitchToFastEngine={handleSwitchToFastEngine}
            onEngineResponse={handleEngineResponse}
            onSelectPersona={setSelectedPersonaId}
            onSelectStage={setSelectedStageId}
            onAddCustomPersona={(p) => setCustomPersonas((prev) => [...prev, p])}
            onDeletePersona={handleDeletePersona}
            onRestorePersona={handleRestorePersona}
            onRerollRandomPersona={handleRerollRandomPersona}
            personaTraitOverrides={personaTraitOverrides}
            onUpdatePersonaTraits={handleUpdatePersonaTraits}
            debriefs={debriefs}
            onSaveDebrief={(debrief) => {
              setDebriefs((prev) => [debrief, ...prev]);
              if (
                debrief.difficultyBoost &&
                debrief.difficultyCleared &&
                (debrief.achievementBonusPoints ?? 0) > 0
              ) {
                setTrainingMetrics((prev) => ({
                  ...prev,
                  difficultyBoostClears: (prev.difficultyBoostClears ?? 0) + 1,
                  difficultyBoostBonusPoints:
                    (prev.difficultyBoostBonusPoints ?? 0) + (debrief.achievementBonusPoints ?? 0),
                }));
              }
            }}
            onRecordTurnPerformance={handleRecordTurnPerformance}
            onRecordApproachEnvObserve={handleRecordApproachEnvObserve}
            onCompleteChallengeMission={handleCompleteChallengeMission}
            onEvaluateSessionDynamicBadges={handleEvaluateSessionDynamicBadges}
            onOpenDynamicBadges={handleOpenDynamicBadges}
            onOpenIntelView={() => setActiveView('intel')}
            resetSignal={resetSignal}
          />
        )}

        {activeView === 'profile' && (
          <ProfileStudio
            profile={userProfile}
            diagnosis={diagnosis}
            debriefs={debriefs}
            customPersonasCount={customPersonas.length}
            intelItemsCount={intelItems.length}
            pinnedSkillsCount={pinnedSkillPaths.length}
            totalMetricsTurns={trainingMetrics.totalTurns}
            privacyMaskEnabled={privacyMaskEnabled}
            onTogglePrivacyMask={() => setPrivacyMaskEnabled((v) => !v)}
            builtInHobbyEntries={builtInHobbyEntries}
            customHobbyKnowledge={customHobbyKnowledge}
            syncingHobbyTopics={syncingHobbyTopics}
            hobbySyncError={hobbySyncError}
            onSyncCustomHobbies={handleSyncCustomHobbies}
            isDiagnosing={isDiagnosing}
            diagnoseError={diagnoseError}
            onSwitchToFastEngine={handleSwitchToFastEngine}
            onUpdateProfile={setUserProfile}
            onClearProfile={handleClearProfile}
            onClearDiagnosis={handleClearDiagnosis}
            onDeleteDebrief={handleDeleteDebrief}
            onClearDebriefs={handleClearDebriefs}
            onRestoreDebriefs={handleRestoreDebriefs}
            onClearCustomPersonas={handleClearCustomPersonas}
            onClearIntel={handleClearIntel}
            onClearPinnedSkills={handleClearPinnedSkills}
            onClearMetrics={handleClearMetrics}
            onClearAllPrivacyData={handleClearAllPrivacyData}
            onRestoreProfileSnapshot={handleRestoreProfileSnapshot}
            onRunDiagnosis={handleRunDiagnosis}
            onGoToArena={() => setActiveView('arena')}
          />
        )}

        {activeView === 'achievements' && (
          <AchievementCenter
            achievements={evaluatedAchievements}
            metrics={trainingMetrics}
            debriefs={debriefs}
            dynamicBadges={dynamicBadges}
            featuredDynamicBadgeId={featuredDynamicBadgeId}
            initialView={achievementInitialView}
            equippedTitleId={trainingMetrics.equippedTitleId}
            onEquipTitle={handleEquipTitle}
            onSelectFeaturedDynamicBadge={setFeaturedDynamicBadgeId}
            onClearMetrics={handleClearMetrics}
            onGoToArena={() => setActiveView('arena')}
          />
        )}

        {activeView === 'intel' && (
          <WebIntelCenter
            intelItems={intelItems}
            userProfile={userProfile}
            privacyMaskEnabled={privacyMaskEnabled}
            autoLearnEnabled={autoLearnEnabled}
            onToggleAutoLearn={() => setAutoLearnEnabled((v) => !v)}
            isLearning={isLearningIntel}
            learningTargetId={learningTargetId}
            learningError={learningError}
            isCurating={isCuratingIntel}
            lastCurateReport={lastCurateReport}
            onDismissCurateReport={() => setLastCurateReport(null)}
            onCurateIntel={handleCurateIntel}
            onSwitchToFastEngine={handleSwitchToFastEngine}
            onLearnTopic={handleLearnTopic}
            onDeduplicateIntel={handleDeduplicateIntel}
            onToggleIntelEnabled={(id) =>
              setIntelItems((prev) =>
                prev.map((item) =>
                  item.id === id
                    ? { ...item, enabledInTraining: !item.enabledInTraining }
                    : item
                )
              )
            }
            onDeleteIntel={(id) =>
              setIntelItems((prev) => prev.filter((item) => item.id !== id))
            }
            onClearAllIntel={handleClearIntel}
          />
        )}

        {activeView === 'skills' && (
          <SkillPackLibrary
            pinnedSkillPaths={pinnedSkillPaths}
            onTogglePinSkill={handleTogglePinSkill}
            onClearPinnedSkills={handleClearPinnedSkills}
          />
        )}

        {activeView === 'api-config' && (
          <ApiConfigStudio
            engines={availableEngines}
            selectedEngine={apiEngine}
            runtimeConfig={runtimeApiConfig}
            secretStatus={serverSecretStatus}
            providerPresets={compatProviderPresets}
            isRefreshing={isRefreshingEngineStatus}
            privacyMaskEnabled={privacyMaskEnabled}
            onTogglePrivacyMask={() => setPrivacyMaskEnabled((v) => !v)}
            slidingSummaryEnabled={slidingSummaryEnabled}
            onToggleSlidingSummary={() => setSlidingSummaryEnabled((v) => !v)}
            privacySummary={{
              hasCustomProfile: isUserProfileNonEmpty(userProfile),
              hasDiagnosis: Boolean(diagnosis),
              debriefsCount: debriefs.length,
              customPersonasCount: customPersonas.length,
              intelItemsCount: intelItems.length,
              dynamicBadgesCount: Object.keys(dynamicBadges).length,
              pinnedSkillsCount: pinnedSkillPaths.length,
              totalTurns: trainingMetrics.totalTurns,
            }}
            onSelectEngine={setApiEngine}
            onRefreshStatus={fetchEngineStatus}
            onSaveConfig={handleSaveApiConfig}
            onResetConfig={handleResetApiConfig}
            onClearAllPrivacyData={handleClearAllPrivacyData}
            onBackToArena={() => setActiveView('arena')}
          />
        )}
      </main>

      {newlyUnlockedBanner && (
        <div
          data-achievement-toast
          className="fixed bottom-16 left-3 right-3 sm:left-auto sm:bottom-5 sm:right-5 z-40 sm:max-w-sm bg-white border border-[#2554C7] rounded-xl shadow-lg p-4 flex items-start gap-3"
        >
          <div className="w-9 h-9 rounded-lg bg-[#EEF3FC] text-[#2554C7] flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-[#2554C7]">解锁新荣誉称号</div>
            <div className="mt-0.5 text-sm font-semibold text-[#111827]">
              {newlyUnlockedBanner.title}
            </div>
            <p className="mt-0.5 text-xs text-[#526071] leading-relaxed">
              {newlyUnlockedBanner.subtitle}
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveView('achievements');
                setNewlyUnlockedBanner(null);
              }}
              className="mt-2 text-xs font-medium text-[#2554C7] hover:text-[#1D429E] cursor-pointer"
            >
              前往成就中心查看勋章 →
            </button>
          </div>
          <button
            type="button"
            onClick={() => setNewlyUnlockedBanner(null)}
            className="text-[#94A3B8] hover:text-[#475569] cursor-pointer shrink-0"
            aria-label="关闭解锁提示"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <footer
        data-app-footer
        className={`border-t border-[#E4E7EC] bg-white mt-10 ${
          activeView === 'arena' ? 'hidden md:block' : 'hidden md:block'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-1.5 text-xs text-[#64748B]">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3">
            <span>同频演练室 · 基础学习包源自开源仓库 shengjidaguai-china/goutoujunshi (MIT)</span>
            <span>倡导真诚、平等、可退出与互惠的长期亲密关系</span>
          </div>
          <div className="text-left">
            仅供个人学习和娱乐，请勿效仿！！ （by：高机动型黑铁球）
          </div>
        </div>
      </footer>

      <OfflineIndicator />
      <MobileBottomNav activeView={activeView} onSelectView={setActiveView} />
    </div>
  );
}
