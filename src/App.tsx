import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, X } from 'lucide-react';
import {
  ALL_PRESET_PERSONAS,
  DEFAULT_FEMALE_PROFILE,
  DEFAULT_MALE_PROFILE,
  DEFAULT_USER_PROFILE,
  PRESET_INTEL_TOPICS_BY_GENDER,
  getDefaultProfileForGender,
  getPresetPersonasForUserGender,
  getTargetGender,
} from './data/presets';
import { DEFAULT_TRAINING_METRICS, evaluateAchievements } from './data/achievements';
import {
  evaluateAndMergeSessionDynamicBadges,
  isDynamicBadgeActive,
} from './data/dynamicBadges';
import type {
  ApiEngineId,
  CoachAnalysis,
  CoachDimensionScores,
  CompatProviderPreset,
  DynamicBadgeId,
  DynamicBadgeRecord,
  DynamicBadgeSessionSnapshot,
  EngineOptionInfo,
  Persona,
  ProfileDiagnosis,
  RuntimeApiConfig,
  ServerSecretStatus,
  SessionAwardedDynamicBadge,
  SessionDebrief,
  TrainingMetrics,
  TrainingStageId,
  UserGender,
  UserProfile,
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

const STORAGE_KEYS = {
  profile: 'tongpin_user_profile_v1',
  diagnosis: 'tongpin_profile_diagnosis_v1',
  customPersonas: 'tongpin_custom_personas_v1',
  hiddenPresetPersonas: 'tongpin_hidden_preset_personas_v1',
  intel: 'tongpin_web_intel_v1',
  debriefs: 'tongpin_session_debriefs_v1',
  trainingMetrics: 'tongpin_training_metrics_v1',
  dynamicBadges: 'tongpin_dynamic_badges_v1',
  featuredDynamicBadge: 'tongpin_featured_dynamic_badge_v1',
  pinnedSkills: 'tongpin_pinned_skills_v1',
  autoLearn: 'tongpin_auto_learn_v1',
  apiEngine: 'tongpin_api_engine_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('arena');
  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    const saved = readStorage<Partial<UserProfile>>(STORAGE_KEYS.profile, DEFAULT_USER_PROFILE);
    const gender: UserGender = saved.gender === 'female' ? 'female' : 'male';
    const defaultProfile = getDefaultProfileForGender(gender);
    const migratedNickname =
      saved.nickname === '阿泽'
        ? DEFAULT_MALE_PROFILE.nickname
        : saved.nickname === '林晓'
          ? DEFAULT_FEMALE_PROFILE.nickname
          : saved.nickname;
    return {
      ...defaultProfile,
      ...saved,
      nickname: migratedNickname ?? defaultProfile.nickname,
      gender,
    };
  });
  const [diagnosis, setDiagnosis] = useState<ProfileDiagnosis | null>(() =>
    readStorage(STORAGE_KEYS.diagnosis, null)
  );
  const [customPersonas, setCustomPersonas] = useState<Persona[]>(() =>
    readStorage(STORAGE_KEYS.customPersonas, [])
  );
  const [hiddenPresetIds, setHiddenPresetIds] = useState<string[]>(() =>
    readStorage(STORAGE_KEYS.hiddenPresetPersonas, [])
  );
  const [intelItems, setIntelItems] = useState<WebIntelItem[]>(() =>
    readStorage(STORAGE_KEYS.intel, [])
  );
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
      gendersPracticed: Array.isArray(saved.gendersPracticed) ? saved.gendersPracticed : [],
      unlockedAt: saved.unlockedAt ?? {},
    };
  });
  const [dynamicBadges, setDynamicBadges] = useState<Record<string, DynamicBadgeRecord>>(() =>
    readStorage<Record<string, DynamicBadgeRecord>>(STORAGE_KEYS.dynamicBadges, {})
  );
  const dynamicBadgesRef = useRef<Record<string, DynamicBadgeRecord>>(dynamicBadges);
  dynamicBadgesRef.current = dynamicBadges;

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
    const savedProfile = readStorage<Partial<UserProfile>>(STORAGE_KEYS.profile, DEFAULT_USER_PROFILE);
    const initialUserGender: UserGender = savedProfile.gender === 'female' ? 'female' : 'male';
    const targetGender = getTargetGender(initialUserGender);
    const savedHidden = readStorage<string[]>(STORAGE_KEYS.hiddenPresetPersonas, []);
    const savedCustom = readStorage<Persona[]>(STORAGE_KEYS.customPersonas, []);
    const presetsForGender = getPresetPersonasForUserGender(initialUserGender);
    const initialList = [
      ...presetsForGender.filter((p) => !savedHidden.includes(p.id)),
      ...savedCustom.filter((p) => (p.gender ?? 'female') === targetGender),
    ];
    return initialList[0]?.id ?? presetsForGender[0].id;
  });
  const [selectedStageId, setSelectedStageId] = useState<TrainingStageId>('icebreaker');
  const [resetSignal, setResetSignal] = useState(0);

  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [diagnoseError, setDiagnoseError] = useState<string | null>(null);
  const [isLearningIntel, setIsLearningIntel] = useState(false);
  const [learningError, setLearningError] = useState<string | null>(null);

  const initialAutoLearnTriggered = useRef(false);

  const fetchEngineStatus = useCallback(async () => {
    setIsRefreshingEngineStatus(true);
    try {
      const res = await fetch('/api/engine/status');
      const data = await res.json();
      if (Array.isArray(data.engines)) {
        setAvailableEngines(data.engines);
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
    } catch {
      // Fallback list inside EngineSwitcherBar handles initial state cleanly
    } finally {
      setIsRefreshingEngineStatus(false);
    }
  }, []);

  useEffect(() => {
    void fetchEngineStatus();
  }, [fetchEngineStatus]);

  const handleSaveApiConfig = useCallback(async (nextConfig: RuntimeApiConfig) => {
    const res = await fetch('/api/engine/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextConfig),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || '保存 API 配置失败');
    }
    if (data.runtimeConfig) {
      setRuntimeApiConfig(data.runtimeConfig as RuntimeApiConfig);
    }
    if (Array.isArray(data.engines)) {
      setAvailableEngines(data.engines as EngineOptionInfo[]);
    }
    if (data.secretStatus) {
      setServerSecretStatus(data.secretStatus as ServerSecretStatus);
    }
  }, []);

  const handleResetApiConfig = useCallback(async () => {
    const res = await fetch('/api/engine/config/reset', {
      method: 'POST',
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || '重置 API 配置失败');
    }
    if (data.runtimeConfig) {
      setRuntimeApiConfig(data.runtimeConfig as RuntimeApiConfig);
    }
    if (Array.isArray(data.engines)) {
      setAvailableEngines(data.engines as EngineOptionInfo[]);
    }
    if (data.secretStatus) {
      setServerSecretStatus(data.secretStatus as ServerSecretStatus);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(userProfile));
  }, [userProfile]);

  useEffect(() => {
    if (diagnosis) {
      localStorage.setItem(STORAGE_KEYS.diagnosis, JSON.stringify(diagnosis));
    } else {
      localStorage.removeItem(STORAGE_KEYS.diagnosis);
    }
  }, [diagnosis]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.customPersonas, JSON.stringify(customPersonas));
  }, [customPersonas]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.hiddenPresetPersonas, JSON.stringify(hiddenPresetIds));
  }, [hiddenPresetIds]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.intel, JSON.stringify(intelItems));
  }, [intelItems]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.debriefs, JSON.stringify(debriefs));
  }, [debriefs]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.trainingMetrics, JSON.stringify(trainingMetrics));
  }, [trainingMetrics]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.dynamicBadges, JSON.stringify(dynamicBadges));
  }, [dynamicBadges]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEYS.featuredDynamicBadge,
      JSON.stringify(featuredDynamicBadgeId)
    );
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
    localStorage.setItem(STORAGE_KEYS.pinnedSkills, JSON.stringify(pinnedSkillPaths));
  }, [pinnedSkillPaths]);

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
    setApiEngine(hasDeepSeek ? 'deepseek-flash' : 'gemini-3.1-flash-lite');
    setLearningError(null);
    setDiagnoseError(null);
  }, [availableEngines]);

  const handleLearnTopic = useCallback(
    async (query: string, category: WebIntelItem['category'], overrideEngine?: ApiEngineId) => {
      setIsLearningIntel(true);
      setLearningError(null);
      try {
        const res = await fetch('/api/intel/learn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query,
            category,
            userProfile,
            apiEngine: overrideEngine ?? apiEngine,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || '联网学习请求失败');
        }
        handleEngineResponse(data.usedModel, data.fallbackTriggered);
        setIntelItems((prev) => [data.intelItem as WebIntelItem, ...prev].slice(0, 20));
      } catch (err) {
        setLearningError(err instanceof Error ? err.message : '联网检索异常，请稍后重试');
      } finally {
        setIsLearningIntel(false);
      }
    },
    [userProfile, apiEngine, handleEngineResponse]
  );

  // Automatic real-time web-connected learning on first boot (if empty) & periodically every 15 minutes
  useEffect(() => {
    if (!autoLearnEnabled) return;
    const presetTopics = PRESET_INTEL_TOPICS_BY_GENDER[userProfile.gender];

    if (!initialAutoLearnTriggered.current && intelItems.length === 0) {
      initialAutoLearnTriggered.current = true;
      const firstPreset = presetTopics[0];
      void handleLearnTopic(firstPreset.query, firstPreset.category);
    }

    const intervalId = window.setInterval(() => {
      const randomPreset =
        presetTopics[Math.floor(Math.random() * presetTopics.length)];
      void handleLearnTopic(randomPreset.query, randomPreset.category);
    }, 15 * 60 * 1000);

    return () => window.clearInterval(intervalId);
  }, [autoLearnEnabled, intelItems.length, userProfile.gender, handleLearnTopic]);

  const handleRunDiagnosis = async (profileToUse: UserProfile) => {
    setIsDiagnosing(true);
    setDiagnoseError(null);
    try {
      const res = await fetch('/api/profile/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: profileToUse,
          intelItems,
          apiEngine,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '生成专属诊断失败');
      handleEngineResponse(data.usedModel, data.fallbackTriggered);
      setDiagnosis(data.diagnosis as ProfileDiagnosis);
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
  const currentGenderPresets = useMemo(
    () => getPresetPersonasForUserGender(userProfile.gender),
    [userProfile.gender]
  );

  const allPersonas = useMemo(
    () => [
      ...currentGenderPresets.filter((p) => !hiddenPresetIds.includes(p.id)),
      ...customPersonas.filter((p) => (p.gender ?? 'female') === targetPersonaGender),
    ],
    [currentGenderPresets, hiddenPresetIds, customPersonas, targetPersonaGender]
  );

  const hiddenPresetsForCurrentGenderCount = useMemo(
    () => currentGenderPresets.filter((p) => hiddenPresetIds.includes(p.id)).length,
    [currentGenderPresets, hiddenPresetIds]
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
        nickname: prev.nickname === prevDefault.nickname ? nextDefault.nickname : prev.nickname,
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

  const handleDeletePersona = (personaId: string) => {
    if (allPersonas.length <= 1) return;
    const isPreset = ALL_PRESET_PERSONAS.some((p) => p.id === personaId);
    const remaining = allPersonas.filter((p) => p.id !== personaId);

    if (isPreset) {
      setHiddenPresetIds((prev) => (prev.includes(personaId) ? prev : [...prev, personaId]));
    } else {
      setCustomPersonas((prev) => prev.filter((p) => p.id !== personaId));
    }

    if (selectedPersonaId === personaId && remaining.length > 0) {
      const deletedIdx = allPersonas.findIndex((p) => p.id === personaId);
      const nextPersona = remaining[Math.min(deletedIdx, remaining.length - 1)] ?? remaining[0];
      setSelectedPersonaId(nextPersona.id);
    }
  };

  const handleRestorePersona = (persona: Persona) => {
    const isPreset = ALL_PRESET_PERSONAS.some((p) => p.id === persona.id);
    if (isPreset) {
      setHiddenPresetIds((prev) => prev.filter((id) => id !== persona.id));
    } else {
      setCustomPersonas((prev) =>
        prev.some((p) => p.id === persona.id) ? prev : [...prev, persona]
      );
    }
    setSelectedPersonaId(persona.id);
  };

  const handleRestoreAllPresets = () => {
    const currentPresetIds = new Set(currentGenderPresets.map((p) => p.id));
    setHiddenPresetIds((prev) => prev.filter((id) => !currentPresetIds.has(id)));
  };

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
            payload.personaDifficulty === '高门槛慢热'
              ? Math.max(prev.hardModeMaxAffinity || 0, payload.newAffinity)
              : prev.hardModeMaxAffinity || 0,
          gendersPracticed: prevGenders.includes(payload.userGender)
            ? prevGenders
            : [...prevGenders, payload.userGender],
          twistsHandled: prev.twistsHandled + (payload.handledTwist ? 1 : 0),
          blindboxPlayed: prev.blindboxPlayed + (payload.isBlindboxPersona ? 1 : 0),
        };
      });
    },
    []
  );

  const handleClearProfile = useCallback((clearedProfile: UserProfile) => {
    setUserProfile(clearedProfile);
    setDiagnosis(null);
    setDiagnoseError(null);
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
    setHiddenPresetIds([]);
    const presetsForGender = getPresetPersonasForUserGender(userProfile.gender);
    if (presetsForGender[0]) {
      setSelectedPersonaId(presetsForGender[0].id);
    }
  }, [userProfile.gender]);

  const handleClearIntel = useCallback(() => {
    setIntelItems([]);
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

  const handleClearAllPrivacyData = useCallback(() => {
    const blankProfile: UserProfile = {
      gender: userProfile.gender,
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
    setUserProfile(blankProfile);
    setDiagnosis(null);
    setDiagnoseError(null);
    setDebriefs([]);
    setCustomPersonas([]);
    setHiddenPresetIds([]);
    setIntelItems([]);
    setTrainingMetrics({ ...DEFAULT_TRAINING_METRICS });
    dynamicBadgesRef.current = {};
    setDynamicBadges({});
    setFeaturedDynamicBadgeId(null);
    setNewlyUnlockedBanner(null);
    setPinnedSkillPaths([]);
    setResetSignal((n) => n + 1);
    const presetsForGender = getPresetPersonasForUserGender(userProfile.gender);
    if (presetsForGender[0]) {
      setSelectedPersonaId(presetsForGender[0].id);
    }
    try {
      Object.values(STORAGE_KEYS).forEach((k) => {
        if (k !== STORAGE_KEYS.apiEngine && k !== STORAGE_KEYS.autoLearn) {
          localStorage.removeItem(k);
        }
      });
    } catch {
      // Ignore storage access errors
    }
  }, [userProfile.gender]);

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
      className={`flex flex-col bg-[#F7F8FA] text-[#111827] ${
        activeView === 'arena'
          ? 'h-[100dvh] overflow-hidden md:h-auto md:min-h-screen md:overflow-visible'
          : 'min-h-[100dvh]'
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
          activeView === 'arena'
            ? 'min-h-0 flex flex-col overflow-hidden pb-[calc(3.5rem+env(safe-area-inset-bottom,0px))] md:pb-0 md:block md:overflow-visible'
            : 'pb-20 md:pb-0'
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
            apiEngine={apiEngine}
            hiddenPresetCount={hiddenPresetsForCurrentGenderCount}
            onSwitchGender={handleSwitchGender}
            onSwitchToFastEngine={handleSwitchToFastEngine}
            onEngineResponse={handleEngineResponse}
            onSelectPersona={setSelectedPersonaId}
            onSelectStage={setSelectedStageId}
            onAddCustomPersona={(p) => setCustomPersonas((prev) => [...prev, p])}
            onDeletePersona={handleDeletePersona}
            onRestorePersona={handleRestorePersona}
            onRestoreAllPresets={handleRestoreAllPresets}
            onSaveDebrief={(debrief) => setDebriefs((prev) => [debrief, ...prev])}
            onRecordTurnPerformance={handleRecordTurnPerformance}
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
            totalMetricsTurns={trainingMetrics.totalTurns}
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
            autoLearnEnabled={autoLearnEnabled}
            onToggleAutoLearn={() => setAutoLearnEnabled((v) => !v)}
            isLearning={isLearningIntel}
            learningError={learningError}
            onSwitchToFastEngine={handleSwitchToFastEngine}
            onLearnTopic={handleLearnTopic}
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
            privacySummary={{
              hasCustomProfile: Boolean(
                userProfile.nickname.trim() ||
                  userProfile.city.trim() ||
                  userProfile.additionalBackground.trim()
              ),
              debriefsCount: debriefs.length,
              customPersonasCount: customPersonas.length,
              intelItemsCount: intelItems.length,
              dynamicBadgesCount: Object.keys(dynamicBadges).length,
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
        <div className="fixed bottom-16 left-3 right-3 sm:left-auto sm:bottom-5 sm:right-5 z-40 sm:max-w-sm bg-white border border-[#2554C7] rounded-xl shadow-lg p-4 flex items-start gap-3">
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
        className={`border-t border-[#E4E7EC] bg-white mt-10 ${
          activeView === 'arena' ? 'hidden md:block' : 'hidden md:block'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <span>同频演练室 · 基础学习包源自开源仓库 shengjidaguai-china/goutoujunshi (MIT)</span>
          <span>倡导真诚、平等、可退出与互惠的长期亲密关系</span>
        </div>
      </footer>

      <OfflineIndicator />
      <MobileBottomNav activeView={activeView} onSelectView={setActiveView} />
    </div>
  );
}
