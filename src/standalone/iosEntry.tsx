import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  CheckCircle2,
  Cpu,
  Laptop,
  Loader2,
  ShieldCheck,
  Smartphone,
  Trash2,
  Wifi,
  X,
  XCircle,
} from 'lucide-react';
import App from '../App';
import { AppErrorBoundary } from '../components/AppErrorBoundary';
import '../index.css';
import {
  clearIosApiKeyFromMemory,
  getIosStandaloneConfig,
  installIosStandaloneFetchInterceptor,
  IOS_DIRECT_PROVIDER_PRESETS,
  subscribeIosConfig,
  updateIosStandaloneConfig,
  type IosConnectionMode,
  type IosDirectProviderId,
  type IosStandaloneConfig,
} from './iosStandaloneApi';

type OfflineLoaderController = {
  setProgress?: (percent: number, stage?: string) => void;
  finish?: () => void;
};

function getOfflineLoader(): OfflineLoaderController | null {
  if (typeof window === 'undefined') return null;
  const loader = (window as unknown as { __TONGPIN_OFFLINE_LOADER__?: OfflineLoaderController })
    .__TONGPIN_OFFLINE_LOADER__;
  return loader && typeof loader === 'object' ? loader : null;
}

getOfflineLoader()?.setProgress?.(90, '正在初始化离线拦截引擎与内置知识库...');

// Install /api/* standalone runtime interceptor BEFORE mounting React
installIosStandaloneFetchInterceptor();

if (typeof window !== 'undefined') {
  const win = window as unknown as Record<string, unknown>;
  win.__TONGPIN_IOS_STANDALONE__ = true;

  // Hydrate optional embedded user data snapshot (from exported offline HTML) into localStorage
  // without overwriting keys the user has already edited locally on this device.
  const seed = win.__TONGPIN_OFFLINE_SEED__;
  if (seed && typeof seed === 'object' && !Array.isArray(seed)) {
    try {
      for (const [key, value] of Object.entries(seed as Record<string, unknown>)) {
        if (
          typeof key === 'string' &&
          key.startsWith('tongpin_') &&
          typeof value === 'string' &&
          !window.localStorage.getItem(key)
        ) {
          window.localStorage.setItem(key, value);
        }
      }
    } catch {
      // Ignore storage write errors in restricted WebViews
    }
  }
}

getOfflineLoader()?.setProgress?.(95, '正在渲染演练室主界面...');

function IosOfflineControlShell() {
  const [cfg, setCfg] = useState<IosStandaloneConfig>(() => getIosStandaloneConfig());
  const [open, setOpen] = useState(false);
  const [draftMode, setDraftMode] = useState<IosConnectionMode>(cfg.mode);
  const [draftProvider, setDraftProvider] = useState<IosDirectProviderId>(cfg.providerId);
  const [draftKey, setDraftKey] = useState(cfg.apiKey);
  const [draftBaseUrl, setDraftBaseUrl] = useState(cfg.baseUrl);
  const [draftModel, setDraftModel] = useState(cfg.model);
  const [draftLanUrl, setDraftLanUrl] = useState(cfg.lanServerUrl);
  const [testing, setTesting] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [appMountVersion, setAppMountVersion] = useState(0);

  useEffect(() => {
    return subscribeIosConfig(() => {
      setCfg(getIosStandaloneConfig());
    });
  }, []);

  useEffect(() => {
    const wipeMemoryKey = () => {
      clearIosApiKeyFromMemory();
    };
    window.addEventListener('pagehide', wipeMemoryKey);
    window.addEventListener('beforeunload', wipeMemoryKey);
    return () => {
      window.removeEventListener('pagehide', wipeMemoryKey);
      window.removeEventListener('beforeunload', wipeMemoryKey);
    };
  }, []);

  useEffect(() => {
    const loader = getOfflineLoader();
    if (!loader) return;
    loader.setProgress?.(98, '界面就绪，正在进入演练室...');
    const rafId = window.requestAnimationFrame(() => {
      loader.finish?.();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const openModal = () => {
    const latest = getIosStandaloneConfig();
    setDraftMode(latest.mode);
    setDraftProvider(latest.providerId);
    setDraftKey(latest.apiKey);
    setDraftBaseUrl(latest.baseUrl);
    setDraftModel(latest.model);
    setDraftLanUrl(latest.lanServerUrl);
    setTestFeedback(null);
    setOpen(true);
  };

  const handleSelectProvider = (providerId: IosDirectProviderId) => {
    setDraftProvider(providerId);
    const preset = IOS_DIRECT_PROVIDER_PRESETS.find((p) => p.id === providerId);
    if (preset) {
      setDraftBaseUrl(preset.defaultBaseUrl);
      setDraftModel(preset.defaultModel);
    }
    setTestFeedback(null);
  };

  const applyDraft = (remountStatus = true) => {
    updateIosStandaloneConfig({
      mode: draftMode,
      providerId: draftProvider,
      apiKey: draftKey.trim(),
      baseUrl: draftBaseUrl.trim(),
      model: draftModel.trim(),
      lanServerUrl: draftLanUrl.trim(),
    });
    if (remountStatus) {
      setAppMountVersion((v) => v + 1);
    }
  };

  const handleTest = async () => {
    applyDraft(false);
    setTesting(true);
    setTestFeedback(null);
    try {
      if (draftMode === 'lan_proxy') {
        const res = await window.fetch('/api/health');
        const data = await res.json().catch(() => null);
        if (res.ok && data?.ok) {
          setTestFeedback({
            ok: true,
            msg: `已成功连接你的电脑完整版后端（可用通道 ${data.availableEnginesCount ?? 0} 个）`,
          });
        } else {
          setTestFeedback({
            ok: false,
            msg: data?.error || `连接失败（HTTP ${res.status}），请确认电脑启动器已开启局域网模式`,
          });
        }
      } else {
        const res = await window.fetch('/api/engine/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ engineId: 'auto' }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.ok) {
          setTestFeedback({
            ok: true,
            msg: `${data.message} · 延迟 ${data.latencyMs}ms`,
          });
        } else {
          setTestFeedback({
            ok: false,
            msg: data?.message || data?.error || '连接测试失败，请核对 Key / 模型名或换用支持 CORS 的平台',
          });
        }
      }
    } catch (err) {
      setTestFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : '网络请求异常',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveAndClose = () => {
    applyDraft(true);
    setOpen(false);
  };

  const handleClearKey = () => {
    setDraftKey('');
    clearIosApiKeyFromMemory();
    setTestFeedback(null);
    setAppMountVersion((v) => v + 1);
  };

  const currentPreset = IOS_DIRECT_PROVIDER_PRESETS.find((p) => p.id === cfg.providerId);
  const isReady =
    cfg.mode === 'lan_proxy' ? Boolean(cfg.lanServerUrl.trim()) : Boolean(cfg.apiKey.trim());

  const statusText =
    cfg.mode === 'lan_proxy'
      ? cfg.lanServerUrl.trim()
        ? `连电脑后端 · ${cfg.lanServerUrl.replace(/^https?:\/\//, '')}`
        : '连电脑模式（待填局域网地址）'
      : cfg.apiKey.trim()
        ? `手机直连 · ${currentPreset?.label.split(' ')[0] || '自定义'} (${cfg.model})`
        : '纯离线浏览模式（填 Key 或连电脑即可开启 AI 对话）';

  const activeDraftPreset = IOS_DIRECT_PROVIDER_PRESETS.find((p) => p.id === draftProvider);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Compact iOS Standalone Status Strip */}
      <div
        data-ios-standalone-bar
        className="sticky top-0 z-50 bg-[#0F172A] text-white border-b border-white/10 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Smartphone className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="font-semibold text-sky-300 shrink-0">iOS 单文件离线包</span>
            <span className="text-slate-400 hidden sm:inline">|</span>
            <span className="truncate text-slate-200 flex items-center gap-1.5">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                  isReady ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span className="truncate">{statusText}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={openModal}
            className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-500 hover:bg-sky-400 text-white font-medium transition-colors"
          >
            <Wifi className="w-3 h-3" />
            <span>{isReady ? '切换连接' : '配置 AI 连接'}</span>
          </button>
        </div>
      </div>

      {/* Main Application */}
      <div className="flex-1" key={appMountVersion}>
        <AppErrorBoundary>
          <App />
        </AppErrorBoundary>
      </div>

      {/* iOS Standalone Connection Bottom Sheet / Modal */}
      {open && (
        <div className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 p-4 sm:p-5 space-y-4 text-slate-800">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#2554C7]" />
                  iOS 单文件离线版 · 连接设置
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  知识库与 00–05 阶段全套情境剧本已完整内置，配置以下任一模式即可开启实时 AI 对话演练
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                aria-label="关闭"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraftMode('direct');
                  setTestFeedback(null);
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  draftMode === 'direct'
                    ? 'border-[#2554C7] bg-[#2554C7]/5 ring-1 ring-[#2554C7]/30'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold text-xs text-slate-900">
                  <Cpu className="w-3.5 h-3.5 text-[#2554C7]" />
                  手机独立直连大模型
                </div>
                <p className="text-[11px] text-slate-500 mt-1">无需开电脑，iPhone 直接请求 DeepSeek / Gemini 等</p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftMode('lan_proxy');
                  setTestFeedback(null);
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  draftMode === 'lan_proxy'
                    ? 'border-[#2554C7] bg-[#2554C7]/5 ring-1 ring-[#2554C7]/30'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold text-xs text-slate-900">
                  <Laptop className="w-3.5 h-3.5 text-[#2554C7]" />
                  连自己电脑完整版
                </div>
                <p className="text-[11px] text-slate-500 mt-1">填家庭 Wi-Fi 或 Tailscale 地址，解锁完整联网抓取</p>
              </button>
            </div>

            {draftMode === 'direct' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    选择支持 iOS 浏览器直连（CORS）的平台
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {IOS_DIRECT_PROVIDER_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectProvider(p.id)}
                        className={`px-2.5 py-2 rounded-lg border text-left transition-colors ${
                          draftProvider === p.id
                            ? 'border-[#2554C7] bg-[#2554C7]/8 text-[#1D429E]'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-semibold truncate">{p.label}</div>
                        <div className="text-[10px] text-slate-500 truncate mt-0.5">{p.corsNote}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">API Key（仅驻留本次页面内存）</label>
                    {draftKey && (
                      <button
                        type="button"
                        onClick={handleClearKey}
                        className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:text-rose-700"
                      >
                        <Trash2 className="w-3 h-3" />
                        清空密钥
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    autoComplete="off"
                    value={draftKey}
                    onChange={(e) => setDraftKey(e.target.value)}
                    placeholder="粘贴你的 API Key（关闭页面即销毁，绝不写入 HTML）"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-[#2554C7] font-mono"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">模型名称</label>
                    <input
                      type="text"
                      value={draftModel}
                      onChange={(e) => setDraftModel(e.target.value)}
                      placeholder="例如 deepseek-chat"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-[#2554C7] font-mono"
                    />
                    {activeDraftPreset && activeDraftPreset.suggestedModels.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {activeDraftPreset.suggestedModels.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setDraftModel(m)}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 font-mono"
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">API Base URL</label>
                    <input
                      type="url"
                      value={draftBaseUrl}
                      onChange={(e) => setDraftBaseUrl(e.target.value)}
                      placeholder="https://api.deepseek.com"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-[#2554C7] font-mono"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-slate-700">
                  自己电脑的局域网或 Tailscale 地址
                </label>
                <input
                  type="url"
                  value={draftLanUrl}
                  onChange={(e) => setDraftLanUrl(e.target.value)}
                  placeholder="例如 http://192.168.1.100:3000"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-[#2554C7] font-mono"
                />
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  在电脑运行一键启动器并输入 <code className="px-1 bg-slate-100 rounded">y</code> 开启局域网模式后，把终端打印的地址填到这里即可。手机端无需填任何 API Key。
                </p>
              </div>
            )}

            {/* Differences & Privacy Reminder */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600 space-y-1">
              <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                iOS 单文件版与电脑完整版差异说明
              </div>
              <p>· 已完整内置狗头军师文档、防幻觉游戏/兴趣词库、00–05 六大阶段（含漫展/线下陌生搭讪）全套剧本、军师分析与脱敏复盘导出。</p>
              <p>· 纯单文件直连模式受浏览器 CORS 限制，无法后台抓第三方网页新闻（切 Gemini 可用 Google Search，或改连电脑局域网即享 100% 完整功能）。</p>
              <p>· 隐私保障：本 HTML 不含任何预设密钥；输入的 API Key 仅存于本次页面内存，退出或一键清空隐私数据时即彻底销毁。</p>
            </div>

            {testFeedback && (
              <div
                className={`rounded-lg p-2.5 text-xs flex items-start gap-2 ${
                  testFeedback.ok
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {testFeedback.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                )}
                <span>{testFeedback.msg}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                测试连通性
              </button>
              <button
                type="button"
                onClick={handleSaveAndClose}
                className="px-4 py-2 rounded-lg bg-[#2554C7] hover:bg-[#1D429E] text-white text-xs font-semibold"
              >
                应用并返回演练室
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<IosOfflineControlShell />);
