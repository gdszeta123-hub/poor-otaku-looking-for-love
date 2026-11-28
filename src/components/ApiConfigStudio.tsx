import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Check,
  CheckCircle2,
  Cpu,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  SlidersHorizontal,
  Trash2,
  XCircle,
} from 'lucide-react';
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
  debriefsCount: number;
  customPersonasCount: number;
  intelItemsCount: number;
  dynamicBadgesCount: number;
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
  onSelectEngine: (engine: ApiEngineId) => void;
  onRefreshStatus: () => Promise<void>;
  onSaveConfig: (next: RuntimeApiConfig) => Promise<void>;
  onResetConfig: () => Promise<void>;
  onClearAllPrivacyData: () => void;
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

export function ApiConfigStudio({
  engines,
  selectedEngine,
  runtimeConfig,
  secretStatus,
  providerPresets,
  isRefreshing,
  privacySummary,
  onSelectEngine,
  onRefreshStatus,
  onSaveConfig,
  onResetConfig,
  onClearAllPrivacyData,
  onBackToArena,
}: ApiConfigStudioProps) {
  const [draft, setDraft] = useState<RuntimeApiConfig>(runtimeConfig);
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [testingEngineId, setTestingEngineId] = useState<ApiEngineId | null>(null);
  const [testResults, setTestResults] = useState<Partial<Record<ApiEngineId, EngineTestResult>>>(
    {}
  );

  // One-click on-demand model catalog state (never auto-fetches until user clicks)
  const deriveInitialPlatform = (cfg: RuntimeApiConfig): ModelCatalogTarget => {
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
    return 'deepseek';
  };

  const [selectedPlatform, setSelectedPlatform] = useState<ModelCatalogTarget>(() =>
    deriveInitialPlatform(runtimeConfig)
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

  useEffect(() => {
    setDraft(runtimeConfig);
    setSelectedPlatform(deriveInitialPlatform(runtimeConfig));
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
  }, [runtimeConfig]);

  const handleOneClickPullModels = useCallback(
    async (target: ModelCatalogTarget) => {
      setIsPullingModels(true);
      setPullError(null);
      try {
        const params = new URLSearchParams({ provider: target, refresh: '1' });
        const res = await fetch(`/api/engine/models?${params.toString()}`);
        const data = (await res.json()) as LiveModelCatalogResult & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || '一键拉取最新模型失败');
        }
        setPulledCatalogs((prev) => ({ ...prev, [target]: data }));
      } catch (err) {
        setPullError(err instanceof Error ? err.message : '拉取最新模型失败，请稍后重试');
      } finally {
        setIsPullingModels(false);
      }
    },
    []
  );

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

  const handleSave = async (andLaunch: boolean = false) => {
    setIsSaving(true);
    setSaveFeedback(null);
    try {
      await onSaveConfig(draft);
      if (draft.defaultEngine !== selectedEngine) {
        onSelectEngine(draft.defaultEngine);
      }
      setSaveFeedback({
        type: 'success',
        message: '通道与模型配置已生效。',
      });
      if (andLaunch) {
        onBackToArena();
      }
    } catch (err) {
      setSaveFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : '保存配置失败，请检查模型名称格式。',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    setIsResetting(true);
    setSaveFeedback(null);
    try {
      await onResetConfig();
      setSaveFeedback({
        type: 'success',
        message: '已恢复默认路由与容灾配置。',
      });
    } catch (err) {
      setSaveFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : '重置配置失败，请重试。',
      });
    } finally {
      setIsResetting(false);
    }
  };

  const handleTestEngine = async (engineId: ApiEngineId) => {
    setTestingEngineId(engineId);
    try {
      const res = await fetch('/api/engine/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ engineId }),
      });
      const data = (await res.json()) as EngineTestResult & { error?: string };
      if (!res.ok) {
        setTestResults((prev) => ({
          ...prev,
          [engineId]: {
            ok: false,
            engineId,
            latencyMs: 0,
            message: data.error || '连通性测试请求失败',
            testedAt: new Date().toISOString(),
          },
        }));
      } else {
        setTestResults((prev) => ({
          ...prev,
          [engineId]: data,
        }));
      }
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [engineId]: {
          ok: false,
          engineId,
          latencyMs: 0,
          message: err instanceof Error ? err.message : '无法连接至后端检测接口',
          testedAt: new Date().toISOString(),
        },
      }));
    } finally {
      setTestingEngineId(null);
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

  const handleConfirmPrivacyWipe = () => {
    onClearAllPrivacyData();
    setConfirmWipeOpen(false);
    setWipedNotice(true);
    window.setTimeout(() => setWipedNotice(false), 3200);
  };

  const activeAvailableCount = engines.filter((e) => e.available && e.id !== 'auto').length;
  const totalLocalPrivacyRecords =
    privacySummary.debriefsCount +
    privacySummary.customPersonasCount +
    privacySummary.intelItemsCount +
    privacySummary.dynamicBadgesCount +
    privacySummary.totalTurns;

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
            onClick={() => void onRefreshStatus()}
            disabled={isRefreshing}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-0 sm:py-2 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#2554C7] hover:text-[#2554C7] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            刷新通道状态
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
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#F1F5F9]">
          <div>
            <h2 className="text-base font-semibold text-[#111827] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#2554C7]" />
              01. 模型通道状态与一键测速
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              当前可用通道 {activeAvailableCount} 个 · 点击「测试连通性」立即检测实时延迟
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
            const isTesting = testingEngineId === engine.id;
            const testResult = testResults[engine.id];

            return (
              <article
                key={engine.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                  isSelected
                    ? 'border-[#2554C7] bg-[#FBFDFF]'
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
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        engine.available ? 'text-[#15803D]' : 'text-[#94A3B8]'
                      }`}
                    >
                      {engine.available ? '已就绪' : '未接入'}
                    </span>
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
                    className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] sm:min-h-0 sm:py-1.5 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#2554C7] hover:text-[#2554C7] disabled:opacity-45 disabled:cursor-not-allowed rounded-lg sm:rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {isTesting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Activity className="w-3.5 h-3.5" />
                    )}
                    {isTesting ? '检测中...' : '测试连通性'}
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
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isReady ? 'bg-[#16A34A]' : 'bg-[#CBD5E1]'
                      }`}
                      title={isReady ? '已就绪' : '未接入'}
                    />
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

          {saveFeedback && (
            <div
              className={`px-3.5 py-2.5 rounded-lg text-xs border flex items-center gap-2 ${
                saveFeedback.type === 'success'
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              {saveFeedback.type === 'success' ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{saveFeedback.message}</span>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleSave(true)}
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-1.5 px-5 min-h-[44px] sm:min-h-0 sm:py-2.5 text-sm font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] disabled:bg-[#94A3B8] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              保存并启动演练
            </button>

            <button
              type="button"
              onClick={() => void handleSave(false)}
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] sm:min-h-0 sm:py-2.5 text-sm font-medium text-[#1D429E] bg-[#EEF3FC] hover:bg-[#E0EAFA] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              仅保存设置
            </button>

            <button
              type="button"
              onClick={() => void handleReset()}
              disabled={isResetting}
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

        {/* Section 03: Local Personal Records Cleanse Only */}
        <section className="lg:col-span-4 bg-white border border-[#E4E7EC] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="pb-3.5 border-b border-[#F1F5F9]">
            <h2 className="text-base font-semibold text-[#111827]">
              03. 本机个人记录管理
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              所有演练与个人档案仅存在当前设备本地
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E4E7EC] px-3 py-2">
              <div className="text-[#64748B]">历史复盘</div>
              <div className="mt-0.5 font-mono-num font-semibold text-[#111827]">
                {privacySummary.debriefsCount} 份
              </div>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E4E7EC] px-3 py-2">
              <div className="text-[#64748B]">自定义对象</div>
              <div className="mt-0.5 font-mono-num font-semibold text-[#111827]">
                {privacySummary.customPersonasCount} 位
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
              <span>已清空本机全部个人记录。</span>
            </div>
          )}

          {!confirmWipeOpen ? (
            <button
              type="button"
              onClick={() => setConfirmWipeOpen(true)}
              disabled={totalLocalPrivacyRecords === 0 && !privacySummary.hasCustomProfile}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              一键清空本机全部个人记录
            </button>
          ) : (
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] space-y-2.5 text-xs">
              <p className="text-[#991B1B] leading-relaxed">
                确定清空当前设备的个人档案、复盘记录、自定义对象与勋章统计？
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
                  onClick={handleConfirmPrivacyWipe}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-md cursor-pointer"
                >
                  确认清空
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
