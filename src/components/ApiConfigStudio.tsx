import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Cpu,
  Download,
  FileCode2,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  createOfflineHtmlPackage,
  formatOfflineFileSize,
  triggerOfflineHtmlDownload,
  type OfflineHtmlPackageResult,
} from '../utils/exportOfflineHtml';
import type {
  ApiEngineId,
  CompatProviderPreset,
  EngineOptionInfo,
  EngineTestResult,
  LiveModelCatalogResult,
  ModelCatalogTarget,
  RuntimeApiConfig,
  ServerSecretStatus,
} from '../types/training';

export interface LocalPrivacySummary {
  hasCustomProfile: boolean;
  hasDiagnosis: boolean;
  debriefsCount: number;
  customPersonasCount: number;
  intelItemsCount: number;
  dynamicBadgesCount: number;
  pinnedSkillsCount: number;
  totalTurns: number;
}

interface ApiConfigStudioProps {
  engines: EngineOptionInfo[];
  selectedEngine: ApiEngineId;
  runtimeConfig: RuntimeApiConfig;
  secretStatus: ServerSecretStatus | null;
  providerPresets: CompatProviderPreset[];
  isRefreshing: boolean;
  privacySummary: LocalPrivacySummary;
  privacyMaskEnabled: boolean;
  onTogglePrivacyMask: () => void;
  slidingSummaryEnabled?: boolean;
  onToggleSlidingSummary?: () => void;
  onSelectEngine: (engine: ApiEngineId) => void;
  onRefreshStatus: () => Promise<EngineOptionInfo[] | void>;
  onSaveConfig: (next: RuntimeApiConfig) => Promise<EngineOptionInfo[] | void>;
  onResetConfig: () => Promise<EngineOptionInfo[] | void>;
  onClearAllPrivacyData: () => Promise<void> | void;
  onBackToArena: () => void;
}

const TIMEOUT_OPTIONS = [
  { value: 15000, label: '15 秒（低延迟优先）' },
  { value: 30000, label: '30 秒（标准推荐）' },
  { value: 60000, label: '60 秒（深度推理推荐）' },
  { value: 90000, label: '90 秒（长上下文宽容）' },
];

interface PlatformEntry {
  id: ModelCatalogTarget;
  name: string;
  sub: string;
  secretGroup: 'deepseek' | 'gemini' | 'compat';
  targetEngine: ApiEngineId;
  compatProviderId?: RuntimeApiConfig['compatProviderId'];
}

const CORE_PLATFORMS: PlatformEntry[] = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    sub: '高速 / 推理双通道',
    secretGroup: 'deepseek',
    targetEngine: 'deepseek-flash',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    sub: 'Google 官方 · 联网',
    secretGroup: 'gemini',
    targetEngine: 'gemini-4-hydrogen',
  },
  {
    id: 'openai',
    name: 'ChatGPT',
    sub: 'OpenAI 官方接口',
    secretGroup: 'compat',
    targetEngine: 'openai-compat',
    compatProviderId: 'openai',
  },
  {
    id: 'anthropic',
    name: 'Claude',
    sub: 'Anthropic 官方接口',
    secretGroup: 'compat',
    targetEngine: 'openai-compat',
    compatProviderId: 'anthropic',
  },
  {
    id: 'doubao',
    name: '豆包',
    sub: '火山方舟官方接口',
    secretGroup: 'compat',
    targetEngine: 'openai-compat',
    compatProviderId: 'doubao',
  },
];

function formatContextWindow(tokens?: number): string | null {
  if (!tokens || !Number.isFinite(tokens) || tokens <= 0) return null;
  if (tokens >= 1000000) return `${(tokens / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (tokens >= 1000) return `${Math.round(tokens / 1000)}K`;
  return String(tokens);
}

async function parseApiJson<T>(res: Response, fallbackMessage: string): Promise<T> {
  const raw = await res.text();
  if (!raw || raw.trim().startsWith('<')) {
    throw new Error(`${fallbackMessage}（接口返回异常响应 ${res.status}）`);
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(`${fallbackMessage}（响应 JSON 解析失败）`);
  }
}

export function ApiConfigStudio({
  engines,
  selectedEngine,
  runtimeConfig,
  secretStatus,
  providerPresets,
  isRefreshing,
  privacySummary,
  privacyMaskEnabled,
  onTogglePrivacyMask,
  slidingSummaryEnabled = true,
  onToggleSlidingSummary,
  onSelectEngine,
  onRefreshStatus,
  onSaveConfig,
  onResetConfig,
  onClearAllPrivacyData,
  onBackToArena,
}: ApiConfigStudioProps) {
  const [draft, setDraft] = useState<RuntimeApiConfig>(runtimeConfig);
  const [savingMode, setSavingMode] = useState<'save' | 'launch' | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [isVerifyingAll, setIsVerifyingAll] = useState(false);
  const [justSavedConfirmed, setJustSavedConfirmed] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [verifyingEngineIds, setVerifyingEngineIds] = useState<Partial<Record<ApiEngineId, boolean>>>(
    {}
  );
  const [testResults, setTestResults] = useState<Partial<Record<ApiEngineId, EngineTestResult>>>(
    {}
  );
  const [isPingingCurrentDraft, setIsPingingCurrentDraft] = useState(false);
  const [draftPingResult, setDraftPingResult] = useState<
    (EngineTestResult & { targetPlatformLabel: string; targetModelLabel: string }) | null
  >(null);
  const [toast, setToast] = useState<{
    id: number;
    type: 'success' | 'warning' | 'error';
    title: string;
    detail: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const saveConfirmTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (type: 'success' | 'warning' | 'error', title: string, detail: string) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), type, title, detail });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 4500);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (saveConfirmTimerRef.current !== null) {
        window.clearTimeout(saveConfirmTimerRef.current);
      }
    };
  }, []);

  // One-click on-demand model catalog state (never auto-fetches until user clicks)
  const deriveInitialPlatform = (
    cfg: RuntimeApiConfig,
    secrets: ServerSecretStatus | null
  ): ModelCatalogTarget => {
    if (cfg.defaultEngine === 'gemini-4-hydrogen' || cfg.defaultEngine === 'gemini-3.1-flash-lite') {
      return 'gemini';
    }
    if (cfg.defaultEngine === 'openai-compat') {
      if (
        cfg.compatProviderId === 'openai' ||
        cfg.compatProviderId === 'anthropic' ||
        cfg.compatProviderId === 'doubao'
      ) {
        return cfg.compatProviderId;
      }
    }
    if (secrets) {
      if (secrets.deepseekKeyConfigured) return 'deepseek';
      if (secrets.geminiKeyConfigured) return 'gemini';
      if (secrets.openaiCompatKeyConfigured) {
        if (
          cfg.compatProviderId === 'openai' ||
          cfg.compatProviderId === 'anthropic' ||
          cfg.compatProviderId === 'doubao'
        ) {
          return cfg.compatProviderId;
        }
        return 'openai';
      }
    }
    if (
      cfg.compatProviderId === 'openai' ||
      cfg.compatProviderId === 'anthropic' ||
      cfg.compatProviderId === 'doubao'
    ) {
      return cfg.compatProviderId;
    }
    return 'deepseek';
  };

  const [selectedPlatform, setSelectedPlatform] = useState<ModelCatalogTarget>(() =>
    deriveInitialPlatform(runtimeConfig, secretStatus)
  );
  const [compatModelsByPlatform, setCompatModelsByPlatform] = useState<
    Record<'openai' | 'anthropic' | 'doubao', string>
  >({
    openai: runtimeConfig.compatProviderId === 'openai' ? runtimeConfig.compatModel : '',
    anthropic: runtimeConfig.compatProviderId === 'anthropic' ? runtimeConfig.compatModel : '',
    doubao: runtimeConfig.compatProviderId === 'doubao' ? runtimeConfig.compatModel : '',
  });
  const [pulledCatalogs, setPulledCatalogs] = useState<
    Partial<Record<ModelCatalogTarget, LiveModelCatalogResult>>
  >({});
  const [isPullingModels, setIsPullingModels] = useState(false);
  const [pullError, setPullError] = useState<string | null>(null);

  const [confirmWipeOpen, setConfirmWipeOpen] = useState(false);
  const [wipedNotice, setWipedNotice] = useState(false);

  // Offline single-file HTML packager state
  const [includeLocalDataInOffline, setIncludeLocalDataInOffline] = useState(false);
  const [isExportingOfflineHtml, setIsExportingOfflineHtml] = useState(false);
  const [offlineHtmlError, setOfflineHtmlError] = useState<string | null>(null);
  const [offlineHtmlPkg, setOfflineHtmlPkg] = useState<OfflineHtmlPackageResult | null>(null);
  const offlinePkgRef = useRef<OfflineHtmlPackageResult | null>(null);

  useEffect(() => {
    return () => {
      offlinePkgRef.current?.revoke();
    };
  }, []);

  const handleGenerateOfflineHtml = useCallback(
    async (forceRebuild = false) => {
      setIsExportingOfflineHtml(true);
      setOfflineHtmlError(null);
      try {
        const pkg = await createOfflineHtmlPackage({
          includeLocalData: includeLocalDataInOffline,
          forceRebuild,
        });
        offlinePkgRef.current?.revoke();
        offlinePkgRef.current = pkg;
        setOfflineHtmlPkg(pkg);
        triggerOfflineHtmlDownload(pkg);
        showToast(
          'success',
          '离线单文件 HTML 已生成',
          `已自动开始下载 ${pkg.filename}（${formatOfflineFileSize(pkg.sizeBytes)}），也可点击下方下载链接直接保存。`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : '离线 HTML 打包失败，请稍后重试。';
        setOfflineHtmlError(msg);
        showToast('error', '离线打包失败', msg);
      } finally {
        setIsExportingOfflineHtml(false);
      }
    },
    [includeLocalDataInOffline, showToast]
  );

  useEffect(() => {
    setDraft(runtimeConfig);
    setSelectedPlatform(deriveInitialPlatform(runtimeConfig, secretStatus));
    if (
      runtimeConfig.compatProviderId === 'openai' ||
      runtimeConfig.compatProviderId === 'anthropic' ||
      runtimeConfig.compatProviderId === 'doubao'
    ) {
      setCompatModelsByPlatform((prev) => ({
        ...prev,
        [runtimeConfig.compatProviderId]: runtimeConfig.compatModel,
      }));
    }
  }, [runtimeConfig, secretStatus]);

  const handleOneClickPullModels = useCallback(
    async (target: ModelCatalogTarget, forceRefresh = true) => {
      setIsPullingModels(true);
      setPullError(null);
      try {
        const params = new URLSearchParams({ provider: target });
        if (forceRefresh) {
          params.set('refresh', '1');
        }
        const res = await fetch(`/api/engine/models?${params.toString()}`);
        const data = await parseApiJson<LiveModelCatalogResult & { error?: string }>(
          res,
          '一键拉取最新模型失败'
        );
        if (!res.ok) {
          throw new Error(data.error || '一键拉取最新模型失败');
        }
        setPulledCatalogs((prev) => ({ ...prev, [target]: data }));
      } catch (err) {
        if (forceRefresh) {
          setPullError(err instanceof Error ? err.message : '拉取最新模型失败，请稍后重试');
        }
      } finally {
        setIsPullingModels(false);
      }
    },
    []
  );

  // Automatically fetch the latest live model catalog for the currently viewed platform once per session
  const autoPulledPlatformsRef = useRef<Set<ModelCatalogTarget>>(new Set());
  useEffect(() => {
    if (autoPulledPlatformsRef.current.has(selectedPlatform)) return;
    if (pulledCatalogs[selectedPlatform]) return;
    autoPulledPlatformsRef.current.add(selectedPlatform);
    void handleOneClickPullModels(selectedPlatform, false);
  }, [selectedPlatform, pulledCatalogs, handleOneClickPullModels]);

  const selectedCompatPreset = useMemo(() => {
    if (
      selectedPlatform === 'openai' ||
      selectedPlatform === 'anthropic' ||
      selectedPlatform === 'doubao'
    ) {
      return providerPresets.find((p) => p.id === selectedPlatform) ?? null;
    }
    return null;
  }, [providerPresets, selectedPlatform]);

  const activeCatalog = pulledCatalogs[selectedPlatform];
  const activePlatformMeta =
    CORE_PLATFORMS.find((p) => p.id === selectedPlatform) ?? CORE_PLATFORMS[0];

  const handleSelectPlatformCard = (platform: PlatformEntry) => {
    setSelectedPlatform(platform.id);
    setPullError(null);

    if (platform.compatProviderId && platform.compatProviderId !== 'env') {
      const compatId = platform.compatProviderId;
      const savedModelForPlatform = compatModelsByPlatform[compatId] || '';
      setDraft((prev) => ({
        ...prev,
        defaultEngine: 'openai-compat',
        compatProviderId: compatId,
        compatModel: savedModelForPlatform,
      }));
    } else if (platform.id === 'deepseek') {
      setDraft((prev) => ({
        ...prev,
        defaultEngine:
          prev.defaultEngine === 'deepseek-v4-pro' ? 'deepseek-v4-pro' : 'deepseek-flash',
      }));
    } else if (platform.id === 'gemini') {
      setDraft((prev) => ({
        ...prev,
        defaultEngine:
          prev.defaultEngine === 'gemini-3.1-flash-lite'
            ? 'gemini-3.1-flash-lite'
            : 'gemini-4-hydrogen',
      }));
    }
  };

  const runSingleEngineTest = useCallback(
    async (engineId: ApiEngineId): Promise<EngineTestResult> => {
      setVerifyingEngineIds((prev) => ({ ...prev, [engineId]: true }));
      try {
        const res = await fetch('/api/engine/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ engineId }),
        });
        const data = await parseApiJson<EngineTestResult & { error?: string }>(
          res,
          '连通性测试请求失败'
        );
        const result: EngineTestResult = !res.ok
          ? {
              ok: false,
              engineId,
              latencyMs: 0,
              message: data.error || '连通性测试请求失败',
              testedAt: new Date().toISOString(),
            }
          : data;
        setTestResults((prev) => ({
          ...prev,
          [engineId]: result,
        }));
        return result;
      } catch (err) {
        const result: EngineTestResult = {
          ok: false,
          engineId,
          latencyMs: 0,
          message: err instanceof Error ? err.message : '无法连接至后端检测接口',
          testedAt: new Date().toISOString(),
        };
        setTestResults((prev) => ({
          ...prev,
          [engineId]: result,
        }));
        return result;
      } finally {
        setVerifyingEngineIds((prev) => {
          const next = { ...prev };
          delete next[engineId];
          return next;
        });
      }
    },
    []
  );

  const handleTestEngine = async (engineId: ApiEngineId) => {
    const engineLabel = engines.find((e) => e.id === engineId)?.label ?? engineId;
    const result = await runSingleEngineTest(engineId);
    if (result.ok) {
      showToast(
        'success',
        'API 验证成功',
        `${engineLabel} 连通正常 · 实时响应 ${result.latencyMs} ms`
      );
    } else {
      showToast('error', `${engineLabel} 验证未通过`, result.message);
    }
  };

  // Resolve the exact unsaved platform/engine/model currently selected in Section 02
  const currentDraftTarget = useMemo(() => {
    if (selectedPlatform === 'deepseek') {
      const engineId: ApiEngineId =
        draft.defaultEngine === 'deepseek-v4-pro' || draft.defaultEngine === 'auto'
          ? draft.defaultEngine
          : 'deepseek-flash';
      const modelLabel =
        engineId === 'deepseek-v4-pro'
          ? draft.deepseekProModel
          : engineId === 'auto'
            ? '自动容灾路由'
            : draft.deepseekFlashModel;
      return {
        engineId,
        platformLabel: 'DeepSeek',
        modelLabel,
      };
    }
    if (selectedPlatform === 'gemini') {
      const engineId: ApiEngineId =
        draft.defaultEngine === 'gemini-3.1-flash-lite' || draft.defaultEngine === 'auto'
          ? draft.defaultEngine
          : 'gemini-4-hydrogen';
      const modelLabel =
        engineId === 'gemini-3.1-flash-lite'
          ? 'gemini-3.1-flash-lite'
          : engineId === 'auto'
            ? '自动容灾路由'
            : 'gemini-4-hydrogen';
      return {
        engineId,
        platformLabel: 'Gemini',
        modelLabel,
      };
    }
    const compatLabel = selectedCompatPreset?.label ?? activePlatformMeta.name;
    return {
      engineId: 'openai-compat' as ApiEngineId,
      platformLabel: compatLabel,
      modelLabel: draft.compatModel.trim() || secretStatus?.openaiCompatEnvModel || '未填模型 ID',
    };
  }, [
    activePlatformMeta.name,
    draft.compatModel,
    draft.defaultEngine,
    draft.deepseekFlashModel,
    draft.deepseekProModel,
    secretStatus?.openaiCompatEnvModel,
    selectedCompatPreset?.label,
    selectedPlatform,
  ]);

  // Clear stale draft ping result whenever the user edits unsaved settings
  useEffect(() => {
    setDraftPingResult(null);
  }, [
    selectedPlatform,
    draft.defaultEngine,
    draft.deepseekFlashModel,
    draft.deepseekProModel,
    draft.compatProviderId,
    draft.compatModel,
    draft.requestTimeoutMs,
  ]);

  const handlePingCurrentDraft = async () => {
    setIsPingingCurrentDraft(true);
    setDraftPingResult(null);
    const { engineId, platformLabel, modelLabel } = currentDraftTarget;
    try {
      const res = await fetch('/api/engine/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          engineId,
          draftConfig: draft,
        }),
      });
      const data = await parseApiJson<EngineTestResult & { error?: string }>(
        res,
        '当前 API Ping 测试失败'
      );
      const result: EngineTestResult = !res.ok
        ? {
            ok: false,
            engineId,
            latencyMs: 0,
            keyValid: false,
            modelReachable: false,
            isDraftTest: true,
            message: data.error || '当前 API Ping 测试失败',
            testedAt: new Date().toISOString(),
          }
        : data;
      setDraftPingResult({
        ...result,
        targetPlatformLabel: platformLabel,
        targetModelLabel: result.usedModel || modelLabel,
      });
      if (result.ok) {
        showToast(
          'success',
          '当前 API Ping 测试通过',
          `${platformLabel}（${result.usedModel || modelLabel}）模型联通正常 · Key 有效 · ${result.latencyMs} ms`
        );
      } else {
        showToast('error', `${platformLabel} Ping 测试未通过`, result.message);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '无法连接至后端检测接口';
      setDraftPingResult({
        ok: false,
        engineId,
        latencyMs: 0,
        keyValid: false,
        modelReachable: false,
        isDraftTest: true,
        message,
        testedAt: new Date().toISOString(),
        targetPlatformLabel: platformLabel,
        targetModelLabel: modelLabel,
      });
      showToast('error', `${platformLabel} Ping 测试未通过`, message);
    } finally {
      setIsPingingCurrentDraft(false);
    }
  };

  const verifyAllAvailableEngines = useCallback(
    async (
      latestEnginesOverride?: EngineOptionInfo[],
      reason: 'save' | 'reset' | 'manual' = 'manual'
    ) => {
      setIsVerifyingAll(true);
      try {
        const refreshed = await onRefreshStatus();
        const candidateEngines =
          (Array.isArray(refreshed) && refreshed.length > 0
            ? refreshed
            : latestEnginesOverride && latestEnginesOverride.length > 0
              ? latestEnginesOverride
              : engines);

        const targets = candidateEngines.filter((e) => e.available);
        // Clear stale verification results for engines that are currently unavailable
        setTestResults((prev) => {
          const next: Partial<Record<ApiEngineId, EngineTestResult>> = {};
          for (const eng of targets) {
            if (prev[eng.id]) {
              next[eng.id] = prev[eng.id];
            }
          }
          return next;
        });

        if (targets.length === 0) {
          if (reason === 'save') {
            showToast(
              'warning',
              '配置已保存 · 暂无已接入通道',
              '已刷新通道状态，当前尚未检测到已配置的可用 API 密钥。'
            );
          } else if (reason === 'manual') {
            showToast('warning', '无可校验通道', '当前尚未检测到已接入密钥的模型通道。');
          }
          return { total: 0, passed: 0 };
        }

        const results = await Promise.all(targets.map((eng) => runSingleEngineTest(eng.id)));
        const concreteTargets = targets.filter((t) => t.id !== 'auto');
        const concreteResults = results.filter((_, idx) => targets[idx].id !== 'auto');
        const displayTotal = concreteTargets.length > 0 ? concreteTargets.length : targets.length;
        const displayPassed =
          concreteTargets.length > 0
            ? concreteResults.filter((r) => r.ok).length
            : results.filter((r) => r.ok).length;

        const prefix =
          reason === 'save'
            ? '配置已保存并完成实时校验'
            : reason === 'reset'
              ? '已恢复默认并完成实时校验'
              : '全通道实时校验完成';

        if (displayPassed === displayTotal) {
          showToast(
            'success',
            prefix,
            `全部 ${displayPassed} / ${displayTotal} 个可用引擎验证通过，可随时开始演练。`
          );
        } else if (displayPassed > 0) {
          showToast(
            'warning',
            prefix,
            `${displayPassed} / ${displayTotal} 个通道验证通过，其余通道请查看卡片提示。`
          );
        } else {
          showToast(
            'error',
            `${prefix}（未通过）`,
            `共检测 ${displayTotal} 个通道均未连通，请检查对应模型 ID 或 API 密钥状态。`
          );
        }
        return { total: displayTotal, passed: displayPassed };
      } finally {
        setIsVerifyingAll(false);
      }
    },
    [engines, onRefreshStatus, runSingleEngineTest, showToast]
  );

  const handleSave = async (andLaunch: boolean = false) => {
    setSavingMode(andLaunch ? 'launch' : 'save');
    setSaveFeedback(null);
    try {
      const updatedEngines = await onSaveConfig(draft);
      if (draft.defaultEngine !== selectedEngine) {
        onSelectEngine(draft.defaultEngine);
      }

      setSaveFeedback({
        type: 'success',
        message: '通道与模型配置已保存，正在自动重新校验所有可用引擎状态...',
      });
      const summary = await verifyAllAvailableEngines(
        Array.isArray(updatedEngines) ? updatedEngines : undefined,
        'save'
      );

      if (summary.total > 0 && summary.passed === 0) {
        setSaveFeedback({
          type: 'error',
          message: `配置已保存，但全部 ${summary.total} 个可用通道实时校验均未通过，请查看上方卡片提示。`,
        });
        return;
      }

      setSaveFeedback({
        type: 'success',
        message:
          summary.total > 0
            ? `配置已生效，已完成所有引擎实时校验（${summary.passed}/${summary.total} 个可用通道验证通过）。`
            : '通道与模型配置已生效，并已刷新所有引擎最新状态。',
      });
      setJustSavedConfirmed(true);
      if (saveConfirmTimerRef.current !== null) {
        window.clearTimeout(saveConfirmTimerRef.current);
      }
      saveConfirmTimerRef.current = window.setTimeout(() => {
        setJustSavedConfirmed(false);
        saveConfirmTimerRef.current = null;
      }, 3600);

      if (andLaunch) {
        await new Promise((resolve) => window.setTimeout(resolve, 650));
        onBackToArena();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '保存配置失败，请检查模型名称格式。';
      setSaveFeedback({
        type: 'error',
        message: msg,
      });
      showToast('error', '保存 API 配置失败', msg);
    } finally {
      setSavingMode(null);
    }
  };

  const handleReset = async () => {
    setIsResetting(true);
    setSaveFeedback(null);
    try {
      const resetEngines = await onResetConfig();
      const summary = await verifyAllAvailableEngines(
        Array.isArray(resetEngines) ? resetEngines : undefined,
        'reset'
      );
      setSaveFeedback({
        type: 'success',
        message:
          summary.total > 0
            ? `已恢复默认路由与容灾配置，并重新校验 ${summary.passed}/${summary.total} 个可用通道。`
            : '已恢复默认路由与容灾配置。',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '重置配置失败，请重试。';
      setSaveFeedback({
        type: 'error',
        message: msg,
      });
      showToast('error', '恢复默认配置失败', msg);
    } finally {
      setIsResetting(false);
    }
  };

  const handleApplyPulledModel = (modelId: string) => {
    if (selectedPlatform === 'deepseek') {
      const isReasoning =
        modelId.toLowerCase().includes('r1') ||
        modelId.toLowerCase().includes('reasoner') ||
        modelId.toLowerCase().includes('pro');
      setDraft((prev) => ({
        ...prev,
        defaultEngine: isReasoning ? 'deepseek-v4-pro' : 'deepseek-flash',
        ...(isReasoning ? { deepseekProModel: modelId } : { deepseekFlashModel: modelId }),
      }));
      return;
    }

    if (selectedPlatform === 'gemini') {
      const isFast = modelId.toLowerCase().includes('lite') || modelId.toLowerCase().includes('flash');
      setDraft((prev) => ({
        ...prev,
        defaultEngine: isFast ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen',
      }));
      return;
    }

    if (
      selectedPlatform === 'openai' ||
      selectedPlatform === 'anthropic' ||
      selectedPlatform === 'doubao'
    ) {
      setCompatModelsByPlatform((prev) => ({
        ...prev,
        [selectedPlatform]: modelId,
      }));
      setDraft((prev) => ({
        ...prev,
        defaultEngine: 'openai-compat',
        compatProviderId: selectedPlatform,
        compatModel: modelId,
      }));
    }
  };

  const handleConfirmPrivacyWipe = async () => {
    await onClearAllPrivacyData();
    setConfirmWipeOpen(false);
    setWipedNotice(true);
    showToast(
      'success',
      '已彻底清空本机隐私数据',
      '个人档案、对话复盘、自定义对象、本地存储、会话缓存及服务端临时缓存已全部清除。'
    );
    window.setTimeout(() => setWipedNotice(false), 3800);
  };

  const activeAvailableCount = engines.filter((e) => e.available && e.id !== 'auto').length;
  const totalLocalPrivacyRecords =
    privacySummary.debriefsCount +
    privacySummary.customPersonasCount +
    privacySummary.intelItemsCount +
    privacySummary.dynamicBadgesCount +
    privacySummary.pinnedSkillsCount +
    privacySummary.totalTurns;
  const hasAnyLocalPrivacyData =
    totalLocalPrivacyRecords > 0 ||
    privacySummary.hasCustomProfile ||
    privacySummary.hasDiagnosis;

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-6">
      {/* Top Header Band */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs font-medium text-[#2554C7]">
            <Server className="w-3.5 h-3.5" />
            <span>API 通道与模型中心</span>
          </div>
          <h1 className="text-lg sm:text-2xl font-semibold tracking-tight text-[#111827]">
            DeepSeek · Gemini · ChatGPT · Claude · 豆包
          </h1>
          <p className="text-xs sm:text-sm text-[#526071] leading-relaxed max-w-3xl">
            选择主力大模型平台、一键拉取最新可用模型、测试通道连通性并设置自动容灾切换。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void verifyAllAvailableEngines(undefined, 'manual')}
            disabled={isRefreshing || isVerifyingAll}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-0 sm:py-2 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#2554C7] hover:text-[#2554C7] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing || isVerifyingAll ? 'animate-spin' : ''}`}
            />
            {isVerifyingAll ? '正在校验全部引擎...' : '刷新并校验全部通道'}
          </button>
          <button
            type="button"
            onClick={onBackToArena}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-0 sm:py-2 text-xs font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            进入演练场
          </button>
        </div>
      </section>

      {/* Section 01: Live Channel Status & Connection Tester */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#F1F5F9]">
          <div>
            <h2 className="text-base font-semibold text-[#111827] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#2554C7]" />
              01. 模型通道状态与实时校验
              {isVerifyingAll && (
                <span className="inline-flex items-center gap-1 text-xs font-normal text-[#2554C7]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  自动校验中...
                </span>
              )}
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              当前可用通道 {activeAvailableCount} 个 · 保存配置后自动触发全部可用引擎实时连通性校验
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-num text-[#475569]">
            <span>GEMINI：{secretStatus?.geminiKeyConfigured ? '已就绪' : '未接入'}</span>
            <span aria-hidden="true">·</span>
            <span>DEEPSEEK：{secretStatus?.deepseekKeyConfigured ? '已就绪' : '未接入'}</span>
            <span aria-hidden="true">·</span>
            <span>COMPAT：{secretStatus?.openaiCompatKeyConfigured ? '已就绪' : '未接入'}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {engines.map((engine) => {
            const isSelected = selectedEngine === engine.id;
            const isTesting = Boolean(verifyingEngineIds[engine.id]);
            const testResult = testResults[engine.id];
            const isVerifiedOk = Boolean(testResult?.ok);

            return (
              <article
                key={engine.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                  isSelected
                    ? 'border-[#2554C7] bg-[#FBFDFF]'
                    : isVerifiedOk
                      ? 'border-[#86EFAC] bg-[#FAFFFC]'
                      : 'border-[#E4E7EC] bg-white'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#111827] truncate">
                        {engine.label}
                      </h3>
                      <p className="mt-0.5 text-[11px] font-mono-num text-[#64748B] truncate">
                        模型：{engine.modelName}
                      </p>
                    </div>
                    {isTesting ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#2554C7] whitespace-nowrap shrink-0">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        校验中
                      </span>
                    ) : isVerifiedOk ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] whitespace-nowrap shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                        验证通过
                      </span>
                    ) : (
                      <span
                        className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                          engine.available ? 'text-[#15803D]' : 'text-[#94A3B8]'
                        }`}
                      >
                        {engine.available ? '已就绪' : '未接入'}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#526071] leading-relaxed">{engine.description}</p>

                  {engine.videoCapabilityNote && (
                    <p className="text-[11px] text-[#64748B] bg-[#F8FAFC] border border-[#E4E7EC] rounded-md px-2.5 py-1.5 leading-relaxed">
                      录像能力：{engine.videoCapabilityNote}
                    </p>
                  )}

                  {testResult && (
                    <div
                      className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${
                        testResult.ok
                          ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                          : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                      }`}
                    >
                      {testResult.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="leading-relaxed">{testResult.message}</div>
                        <div className="text-[11px] opacity-80 font-mono-num">
                          耗时 {testResult.latencyMs} ms ·{' '}
                          {new Date(testResult.testedAt).toLocaleTimeString('zh-CN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handleTestEngine(engine.id)}
                    disabled={!engine.available || isTesting}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] sm:min-h-0 sm:py-1.5 text-xs font-medium border disabled:opacity-45 disabled:cursor-not-allowed rounded-lg sm:rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      isVerifiedOk && !isTesting
                        ? 'text-[#15803D] bg-[#F0FDF4] border-[#86EFAC] hover:bg-[#DCFCE7]'
                        : 'text-[#344054] bg-white border-[#D0D5DD] hover:border-[#2554C7] hover:text-[#2554C7]'
                    }`}
                  >
                    {isTesting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isVerifiedOk ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                    ) : (
                      <Activity className="w-3.5 h-3.5" />
                    )}
                    {isTesting ? '检测中...' : isVerifiedOk ? '已通过 · 重测' : '测试连通性'}
                  </button>

                  {engine.available ? (
                    <button
                      type="button"
                      onClick={() => onSelectEngine(engine.id)}
                      className={`inline-flex items-center justify-center gap-1 px-3 min-h-[40px] sm:min-h-0 sm:py-1.5 text-xs font-medium rounded-lg sm:rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'bg-[#EEF3FC] text-[#1D429E]'
                          : 'text-[#2554C7] hover:bg-[#EEF3FC]'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      {isSelected ? '当前使用中' : '设为当前通道'}
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#94A3B8]">待接入密钥</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Main 2-Column Split: Left 5-Platform Config + One-Click Model Pull / Right Local Data Cleanse */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Section 02: 5 Core Platforms + One-Click Latest Model Pull */}
        <section className="lg:col-span-8 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F1F5F9]">
            <div>
              <h2 className="text-base font-semibold text-[#111827] flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#2554C7]" />
                02. 五大平台模型配置
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                选中平台后仅展示该平台专属配置，点击右侧「一键拉取」即可同步最新模型
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleOneClickPullModels(selectedPlatform)}
              disabled={isPullingModels}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] text-xs font-medium text-[#1D429E] bg-[#EEF3FC] hover:bg-[#E0EAFA] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isPullingModels ? 'animate-spin' : ''}`} />
              {isPullingModels ? '拉取中...' : `一键拉取 ${activePlatformMeta.name} 最新模型`}
            </button>
          </div>

          {/* 5 Core Platforms Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {CORE_PLATFORMS.map((platform) => {
              const isReady =
                platform.secretGroup === 'deepseek'
                  ? Boolean(secretStatus?.deepseekKeyConfigured)
                  : platform.secretGroup === 'gemini'
                    ? Boolean(secretStatus?.geminiKeyConfigured)
                    : Boolean(secretStatus?.openaiCompatKeyConfigured);
              const isSelected = selectedPlatform === platform.id;

              return (
                <button
                  key={platform.id}
                  type="button"
                  onClick={() => handleSelectPlatformCard(platform)}
                  className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#2554C7] bg-[#F8FAFF]'
                      : 'border-[#E4E7EC] bg-white hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-[#111827] truncate">
                      {platform.name}
                    </span>
                    {isReady ? (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-[#16A34A] shrink-0"
                        aria-label="已就绪"
                      />
                    ) : (
                      <span className="text-[10px] text-[#94A3B8] shrink-0">未接入</span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#64748B] truncate">{platform.sub}</div>
                </button>
              );
            })}
          </div>

          {/* One-Click Pulled Model Results (Scoped strictly to selectedPlatform) */}
          {(activeCatalog || pullError || isPullingModels) && (
            <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#111827]">
                  {activePlatformMeta.name} · 最新模型清单
                </span>
                {activeCatalog && (
                  <span className="text-[11px] text-[#64748B] font-mono-num">
                    {activeCatalog.sourceLabel} ·{' '}
                    {new Date(activeCatalog.fetchedAt).toLocaleTimeString('zh-CN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                )}
              </div>

              {pullError && (
                <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-2.5 py-1.5">
                  {pullError}
                </div>
              )}

              {isPullingModels ? (
                <div className="py-3 flex items-center justify-center gap-2 text-xs text-[#64748B]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#2554C7]" />
                  正在一键拉取 {activePlatformMeta.name} 最新模型...
                </div>
              ) : activeCatalog && activeCatalog.models.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pr-1">
                  {activeCatalog.models.map((item) => {
                    const ctx = formatContextWindow(item.contextLength);
                    const isActiveModel =
                      selectedPlatform === 'deepseek'
                        ? draft.deepseekFlashModel === item.id || draft.deepseekProModel === item.id
                        : selectedPlatform === 'gemini'
                          ? (draft.defaultEngine === 'gemini-4-hydrogen' &&
                              item.id === 'gemini-4-hydrogen') ||
                            (draft.defaultEngine === 'gemini-3.1-flash-lite' &&
                              item.id === 'gemini-3.1-flash-lite')
                          : draft.compatModel === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleApplyPulledModel(item.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono-num rounded-md border transition-colors cursor-pointer ${
                          isActiveModel
                            ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                            : 'bg-white border-[#E4E7EC] text-[#334155] hover:border-[#2554C7] hover:text-[#1D429E]'
                        }`}
                        title={`${item.label}${item.createdAt ? ` · ${item.createdAt}` : ''}`}
                      >
                        <span>{item.id}</span>
                        {ctx && <span className="text-[10px] text-[#64748B]">{ctx}</span>}
                        {item.createdAt && (
                          <span className="text-[10px] text-[#94A3B8]">{item.createdAt}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          )}

          {/* Platform-Specific Configuration Panel (ONLY shows the currently selected platform!) */}
          {selectedPlatform === 'deepseek' && (
            <div className="pt-4 border-t border-[#F1F5F9] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#111827]">DeepSeek 通道与模型配置</span>
                <span className="text-[11px] font-mono-num text-[#64748B]">
                  {secretStatus?.deepseekBaseUrlHost || 'api.deepseek.com'}
                </span>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#344054]">首选 DeepSeek 通道</span>
                <select
                  value={
                    draft.defaultEngine === 'deepseek-v4-pro' || draft.defaultEngine === 'auto'
                      ? draft.defaultEngine
                      : 'deepseek-flash'
                  }
                  onChange={(e) =>
                    setDraft({ ...draft, defaultEngine: e.target.value as ApiEngineId })
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
                >
                  <option value="deepseek-flash">DeepSeek 高速通道</option>
                  <option value="deepseek-v4-pro">DeepSeek 旗舰推理通道</option>
                  <option value="auto">自动容灾切换</option>
                </select>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#344054]">高速通道模型 ID</span>
                  <input
                    type="text"
                    value={draft.deepseekFlashModel}
                    onChange={(e) =>
                      setDraft({ ...draft, deepseekFlashModel: e.target.value })
                    }
                    placeholder="deepseek-flash"
                    className="mt-1.5 w-full px-3 py-2 text-xs font-mono-num bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#344054]">旗舰推理模型 ID</span>
                  <input
                    type="text"
                    value={draft.deepseekProModel}
                    onChange={(e) =>
                      setDraft({ ...draft, deepseekProModel: e.target.value })
                    }
                    placeholder="deepseek-v4-pro"
                    className="mt-1.5 w-full px-3 py-2 text-xs font-mono-num bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
                  />
                </label>
              </div>
            </div>
          )}

          {selectedPlatform === 'gemini' && (
            <div className="pt-4 border-t border-[#F1F5F9] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#111827]">Gemini 通道配置</span>
                <span className="text-[11px] font-mono-num text-[#64748B]">
                  generativelanguage.googleapis.com
                </span>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#344054]">首选 Gemini 通道</span>
                <select
                  value={
                    draft.defaultEngine === 'gemini-3.1-flash-lite' ||
                    draft.defaultEngine === 'auto'
                      ? draft.defaultEngine
                      : 'gemini-4-hydrogen'
                  }
                  onChange={(e) =>
                    setDraft({ ...draft, defaultEngine: e.target.value as ApiEngineId })
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
                >
                  <option value="gemini-4-hydrogen">Gemini 4 主力通道（支持联网检索）</option>
                  <option value="gemini-3.1-flash-lite">Gemini 3.1 极速低延迟通道</option>
                  <option value="auto">自动容灾切换</option>
                </select>
              </label>
            </div>
          )}

          {(selectedPlatform === 'openai' ||
            selectedPlatform === 'anthropic' ||
            selectedPlatform === 'doubao') && (
            <div className="pt-4 border-t border-[#F1F5F9] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#111827]">
                  {activePlatformMeta.name} 模型配置
                </span>
                {selectedCompatPreset?.baseUrl && (
                  <span className="text-[11px] font-mono-num text-[#64748B] truncate max-w-[300px]">
                    {selectedCompatPreset.baseUrl}
                  </span>
                )}
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#344054]">
                  {activePlatformMeta.name} 目标模型 ID
                </span>
                <input
                  type="text"
                  value={draft.compatModel}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCompatModelsByPlatform((prev) => ({
                      ...prev,
                      [selectedPlatform]: val,
                    }));
                    setDraft((prev) => ({
                      ...prev,
                      defaultEngine: 'openai-compat',
                      compatProviderId: selectedPlatform,
                      compatModel: val,
                    }));
                  }}
                  placeholder={
                    activeCatalog?.models[0]?.id ||
                    selectedCompatPreset?.recommendedModels[0] ||
                    '点击上方「一键拉取最新模型」后点选'
                  }
                  className="mt-1.5 w-full px-3 py-2 text-xs font-mono-num bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
                />
              </label>
            </div>
          )}

          {/* Shared Timeout, Retry & Auto-Failover Controls */}
          <div className="pt-4 border-t border-[#F1F5F9] grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <label className="block">
              <span className="text-xs font-medium text-[#344054]">单次请求超时时间</span>
              <select
                value={draft.requestTimeoutMs}
                onChange={(e) =>
                  setDraft({ ...draft, requestTimeoutMs: Number(e.target.value) })
                }
                className="mt-1.5 w-full px-3 py-2 text-sm font-mono-num bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
              >
                {TIMEOUT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#344054]">自动重试次数</span>
              <select
                value={draft.maxRetries}
                onChange={(e) => setDraft({ ...draft, maxRetries: Number(e.target.value) })}
                className="mt-1.5 w-full px-3 py-2 text-sm font-mono-num bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg focus:outline-none focus:border-[#2554C7] focus:bg-white"
              >
                <option value={1}>1 次（快速返回）</option>
                <option value={2}>2 次（默认平衡）</option>
                <option value={3}>3 次（高峰期高可用）</option>
              </select>
            </label>

            <label className="sm:col-span-2 flex items-start gap-2.5 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={draft.enableAutoFailover}
                onChange={(e) =>
                  setDraft({ ...draft, enableAutoFailover: e.target.checked })
                }
                className="mt-0.5 rounded border-[#CBD5E1] text-[#2554C7] focus:ring-[#2554C7] cursor-pointer"
              />
              <span className="text-xs text-[#344054] leading-relaxed">
                开启自动容灾切换（当前通道繁忙或限流时自动切换备用通道）
              </span>
            </label>
          </div>

          {draftPingResult && (
            <div
              className={`px-3.5 py-3 rounded-lg text-xs border space-y-1.5 ${
                draftPingResult.ok
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold">
                  {draftPingResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
                  )}
                  <span>
                    {draftPingResult.ok
                      ? '当前 API Ping 测试通过（保存前校验）'
                      : '当前 API Ping 测试未通过'}
                  </span>
                </div>
                {draftPingResult.latencyMs > 0 && (
                  <span className="font-mono-num text-[11px] opacity-85">
                    响应耗时 {draftPingResult.latencyMs} ms
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                <span>
                  目标平台：<strong>{draftPingResult.targetPlatformLabel}</strong>
                </span>
                <span className="font-mono-num">
                  模型：<strong>{draftPingResult.targetModelLabel}</strong>
                </span>
                <span>
                  模型联通：
                  <strong>{draftPingResult.modelReachable ? '正常' : '未通过'}</strong>
                </span>
                <span>
                  Key 有效：
                  <strong>{draftPingResult.keyValid ? '有效' : '无效或未配置'}</strong>
                </span>
              </div>

              <p className="text-[11px] leading-relaxed opacity-90">
                {draftPingResult.ok
                  ? `${draftPingResult.message}。配置尚未正式生效，请点击下方保存按钮应用。`
                  : draftPingResult.message}
              </p>
            </div>
          )}

          {saveFeedback && (
            <div
              className={`px-3.5 py-2.5 rounded-lg text-xs border flex items-center gap-2 ${
                saveFeedback.type === 'success'
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              {saveFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{saveFeedback.message}</span>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handlePingCurrentDraft()}
              disabled={isPingingCurrentDraft || savingMode !== null || isVerifyingAll}
              title={`使用当前草稿配置（${currentDraftTarget.platformLabel} · ${currentDraftTarget.modelLabel}）发送一次轻量 Ping 测试`}
              className={`inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] sm:min-h-0 sm:py-2.5 text-sm font-medium border rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                draftPingResult?.ok
                  ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D] hover:bg-[#DCFCE7]'
                  : 'bg-[#F8FAFF] border-[#BFDBFE] text-[#1D429E] hover:bg-[#EEF3FC]'
              }`}
            >
              {isPingingCurrentDraft ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Ping 测试中...
                </>
              ) : draftPingResult?.ok ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                  测试通过 · 重测 API
                </>
              ) : (
                <>
                  <Activity className="w-4 h-4" />
                  测试当前 API
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleSave(true)}
              disabled={savingMode !== null || isVerifyingAll || isPingingCurrentDraft}
              className="inline-flex items-center justify-center gap-1.5 px-5 min-h-[44px] sm:min-h-0 sm:py-2.5 text-sm font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] disabled:bg-[#94A3B8] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {savingMode === 'launch' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  保存并校验中...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  保存并启动演练
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleSave(false)}
              disabled={savingMode !== null || isVerifyingAll || isPingingCurrentDraft}
              className={`inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] sm:min-h-0 sm:py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                justSavedConfirmed
                  ? 'bg-[#F0FDF4] border border-[#86EFAC] text-[#15803D]'
                  : 'text-[#1D429E] bg-[#EEF3FC] hover:bg-[#E0EAFA]'
              }`}
            >
              {savingMode === 'save' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  保存并校验中...
                </>
              ) : justSavedConfirmed ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                  已保存并校验
                </>
              ) : (
                '仅保存并校验'
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleReset()}
              disabled={isResetting || isVerifyingAll || isPingingCurrentDraft}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] sm:min-h-0 sm:py-2.5 text-sm font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F9FAFB] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {isResetting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RotateCcw className="w-4 h-4" />
              )}
              恢复默认
            </button>
          </div>
        </section>

        {/* Section 03: Local Personal Records Cleanse & Privacy Guard */}
        <section className="lg:col-span-4 bg-white border border-[#E4E7EC] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="pb-3.5 border-b border-[#F1F5F9]">
            <h2 className="text-base font-semibold text-[#111827]">
              03. 本机隐私防护与彻底清理
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              个人档案、复盘与记录仅存于当前设备本地，服务端不落盘保存
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={privacyMaskEnabled}
            onClick={onTogglePrivacyMask}
            className={`w-full px-3.5 py-2.5 rounded-lg border text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
              privacyMaskEnabled
                ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]'
                : 'bg-[#F8FAFC] border-[#E4E7EC] text-[#344054] hover:border-[#CBD5E1]'
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                AI 请求与导出匿名脱敏
              </div>
              <p className="mt-0.5 text-[11px] opacity-85 leading-relaxed">
                {privacyMaskEnabled
                  ? '已开启：发往外部 AI 与导出文件自动隐藏真实昵称、城市、职业及联系方式'
                  : '点击开启：隐藏真实昵称/城市/职业（手机号/邮箱/证件号始终自动过滤）'}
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

          {onToggleSlidingSummary && (
            <button
              type="button"
              role="switch"
              aria-checked={slidingSummaryEnabled}
              onClick={onToggleSlidingSummary}
              className={`w-full px-3.5 py-2.5 rounded-lg border text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                slidingSummaryEnabled
                  ? 'bg-[#EEF3FC] border-[#B8CEF8] text-[#1D429E]'
                  : 'bg-[#F8FAFC] border-[#E4E7EC] text-[#344054] hover:border-[#CBD5E1]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  长对话滑动窗口记忆摘要
                </div>
                <p className="mt-0.5 text-[11px] opacity-85 leading-relaxed">
                  {slidingSummaryEnabled
                    ? '已开启：单次对话超过 20 轮后自动用轻量模型浓缩早期记忆，仅传「摘要 + 最近 12 条原文」，节省 Token 并防遗忘'
                    : '已关闭：始终使用常规原始聊天记录，不额外发起早期摘要压缩（适合短对话或需要纯原文上下文时）'}
                </p>
              </div>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  slidingSummaryEnabled ? 'bg-[#2554C7]' : 'bg-[#CBD5E1]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                    slidingSummaryEnabled ? 'translate-x-4.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E4E7EC] px-3 py-2">
              <div className="text-[#64748B]">个人档案 / 诊断</div>
              <div className="mt-0.5 font-mono-num font-semibold text-[#111827]">
                {privacySummary.hasCustomProfile ? '已填写' : '空白'} ·{' '}
                {privacySummary.hasDiagnosis ? '含报告' : '无报告'}
              </div>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E4E7EC] px-3 py-2">
              <div className="text-[#64748B]">历史复盘 / 情报</div>
              <div className="mt-0.5 font-mono-num font-semibold text-[#111827]">
                {privacySummary.debriefsCount} 份 · {privacySummary.intelItemsCount} 条
              </div>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E4E7EC] px-3 py-2">
              <div className="text-[#64748B]">自定义对象 / 置顶</div>
              <div className="mt-0.5 font-mono-num font-semibold text-[#111827]">
                {privacySummary.customPersonasCount} 位 · {privacySummary.pinnedSkillsCount} 篇
              </div>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E4E7EC] px-3 py-2">
              <div className="text-[#64748B]">演练 / 徽章</div>
              <div className="mt-0.5 font-mono-num font-semibold text-[#111827]">
                {privacySummary.totalTurns} 轮 · {privacySummary.dynamicBadgesCount} 枚
              </div>
            </div>
          </div>

          {wipedNotice && (
            <div className="px-3 py-2 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#15803D] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>已彻底清空本机个人记录、浏览器存储与服务端临时缓存。</span>
            </div>
          )}

          {!confirmWipeOpen ? (
            <button
              type="button"
              onClick={() => setConfirmWipeOpen(true)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded-lg transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {hasAnyLocalPrivacyData
                ? '一键彻底清空本机全部个人记录'
                : '再次深度清理本机存储与缓存'}
            </button>
          ) : (
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] space-y-2.5 text-xs">
              <p className="text-[#991B1B] leading-relaxed">
                确定彻底清除？将清空个人档案、AI 诊断、全部历史复盘与笔记、当前聊天记录、自定义对象、联网情报、勋章统计、浏览器本地/会话缓存及服务端临时缓存（不可恢复）。
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmWipeOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium text-[#475569] bg-white border border-[#D0D5DD] rounded-md cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmPrivacyWipe()}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-md cursor-pointer"
                >
                  确认彻底清除
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Standalone Offline Single-File HTML Packager & Download Link */}
        <section className="lg:col-span-2 bg-white rounded-xl border border-[#E4E7EC] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-[#2554C7]" />
                离线单文件 HTML 打包导出（支持 iOS / 移动端无网打开）
              </h3>
              <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
                将当前完整应用界面、样式、角色插画、开源狗头军师文档与 46 项防幻觉词库整合成单个独立{' '}
                <code className="px-1 py-0.5 rounded bg-[#F1F5F9] text-[#334155]">.html</code>{' '}
                文件，生成后可通过下载链接保存到电脑或手机，在无网环境下直接浏览演练与阅读。
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EEF4FF] text-[#1D429E] text-[11px] font-medium shrink-0">
              <Smartphone className="w-3.5 h-3.5" />
              零密钥 · 单文件离线可用
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={includeLocalDataInOffline}
            onClick={() => setIncludeLocalDataInOffline((prev) => !prev)}
            className={`w-full px-3.5 py-2.5 rounded-lg border text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
              includeLocalDataInOffline
                ? 'bg-[#EEF4FF] border-[#BFDBFE] text-[#1D429E]'
                : 'bg-[#F8FAFC] border-[#E4E7EC] text-[#344054] hover:border-[#CBD5E1]'
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold">
                携带当前本机档案、自定义角色与历史复盘快照
              </div>
              <p className="mt-0.5 text-[11px] opacity-85 leading-relaxed">
                {includeLocalDataInOffline
                  ? '已勾选：生成的单文件 HTML 打开后会自动还原你的档案与复盘记录（绝不包含任何 API Key）'
                  : '未勾选（默认纯净版）：生成不含个人数据的通用离线包，适合传给其他设备或分享'}
              </p>
            </div>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                includeLocalDataInOffline ? 'bg-[#2554C7]' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                  includeLocalDataInOffline ? 'translate-x-4.5' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isExportingOfflineHtml}
              onClick={() => void handleGenerateOfflineHtml(false)}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-[#2554C7] hover:bg-[#1D429E] disabled:opacity-55 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {isExportingOfflineHtml ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {isExportingOfflineHtml ? '正在整合打包单文件 HTML…' : '一键打包并下载离线 HTML'}
            </button>

            <button
              type="button"
              disabled={isExportingOfflineHtml}
              onClick={() => void handleGenerateOfflineHtml(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-[#D0D5DD] bg-white hover:bg-[#F8FAFC] disabled:opacity-55 text-[#344054] text-xs font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isExportingOfflineHtml ? 'animate-spin' : ''}`} />
              重新编译最新源码并下载
            </button>
          </div>

          {offlineHtmlError && (
            <div className="px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C] flex items-center gap-1.5">
              <XCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{offlineHtmlError}</span>
            </div>
          )}

          {offlineHtmlPkg && (
            <div className="rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex items-center gap-2 text-[#15803D] min-w-0">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold truncate">{offlineHtmlPkg.filename}</div>
                  <div className="text-[11px] text-[#166534]">
                    文件大小 {formatOfflineFileSize(offlineHtmlPkg.sizeBytes)} ·{' '}
                    {offlineHtmlPkg.includesLocalData
                      ? `已嵌入 ${offlineHtmlPkg.seededKeysCount} 项本地数据快照`
                      : '纯净无个人数据版'}
                  </div>
                </div>
              </div>
              <a
                href={offlineHtmlPkg.downloadUrl}
                download={offlineHtmlPkg.filename}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold shrink-0 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                直接下载链接
              </a>
            </div>
          )}
        </section>
      </div>

      {/* Floating Verification & Save Feedback Toast */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 left-3 right-3 sm:left-auto sm:bottom-6 sm:right-6 z-50 sm:w-[360px] bg-white rounded-xl shadow-lg border p-3.5 flex items-start gap-3 badge-reveal-pop ${
            toast.type === 'success'
              ? 'border-[#16A34A]'
              : toast.type === 'warning'
                ? 'border-[#D97706]'
                : 'border-[#DC2626]'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              toast.type === 'success'
                ? 'bg-[#ECFDF5] text-[#15803D]'
                : toast.type === 'warning'
                  ? 'bg-[#FFFBEB] text-[#B45309]'
                  : 'bg-[#FEF2F2] text-[#DC2626]'
            }`}
          >
            {toast.type === 'success' ? (
              <ShieldCheck className="w-4 h-4" />
            ) : toast.type === 'warning' ? (
              <Activity className="w-4 h-4" />
            ) : (
              <XCircle className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div
              className={`text-xs font-semibold ${
                toast.type === 'success'
                  ? 'text-[#15803D]'
                  : toast.type === 'warning'
                    ? 'text-[#B45309]'
                    : 'text-[#B91C1C]'
              }`}
            >
              {toast.title}
            </div>
            <p className="mt-0.5 text-xs text-[#475569] leading-relaxed">{toast.detail}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="关闭通知"
            className="p-1 text-[#94A3B8] hover:text-[#475569] rounded-md cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
