import { useState } from 'react';
import { Download, RefreshCw, Smartphone, Wifi, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  applySwUpdate,
  dismissNeedRefresh,
  usePwaRuntime,
} from '../utils/pwaRuntime';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#C7D7F7] bg-[#EEF3FC] text-[#1D429E] hover:bg-[#E0EAFA] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-2.5 py-1.5 text-xs min-h-[38px] sm:min-h-0' : 'px-3.5 py-2 text-xs min-h-[44px] sm:min-h-0'
        }`}
        title="将同频演练室安装到手机主屏幕或电脑桌面，像原生 App 一样独立打开"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>安装到桌面</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white text-[#344054] hover:border-[#2554C7] hover:text-[#2554C7] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-2.5 py-1.5 text-xs min-h-[38px] sm:min-h-0' : 'px-3.5 py-2 text-xs min-h-[44px] sm:min-h-0'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>添加到主屏幕</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-pwa-title"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white border border-[#E4E7EC] p-5 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-2">
                <h3 id="ios-pwa-title" className="text-base font-semibold text-[#111827]">
                  在 iPhone / iPad 上安装应用
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] cursor-pointer"
                  aria-label="关闭安装指引"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-xs text-[#475569] leading-relaxed list-decimal list-inside">
                <li>
                  点击 Safari 浏览器底部的 <strong className="text-[#111827]">「分享」</strong> 图标（方框带向上箭头）。
                </li>
                <li>
                  向上滑动菜单，选择 <strong className="text-[#111827]">「添加到主屏幕」</strong>。
                </li>
                <li>
                  点击右上角 <strong className="text-[#111827]">「添加」</strong>，即可在桌面像原生 App 一样全屏运行。
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[44px] rounded-lg bg-[#2554C7] hover:bg-[#1E44A5] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                我知道了
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const { isOnline, offlineReady, needRefresh, reconnectedRecently } = usePwaRuntime();

  if (!isOnline) {
    return (
      <div
        className="fixed bottom-20 md:bottom-4 left-4 right-4 sm:right-auto z-50 inline-flex items-center justify-between gap-2.5 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] px-3.5 py-2.5 text-xs font-medium text-[#9A3412] shadow-md max-w-md"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-2 min-w-0">
          <WifiOff className="w-3.5 h-3.5 shrink-0 text-[#C2410C]" />
          <span className="leading-snug">
            {offlineReady
              ? '当前处于离线模式 · 离线外壳已就绪，已缓存档案、知识库与复盘可正常浏览'
              : '当前处于离线模式 · 已缓存的档案与历史复盘可继续浏览'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#FDBA74] bg-white text-[#9A3412] hover:bg-[#FFEDD5] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" />
          重试
        </button>
      </div>
    );
  }

  if (needRefresh) {
    return (
      <div
        className="fixed bottom-20 md:bottom-4 left-4 right-4 sm:right-auto z-50 inline-flex items-center justify-between gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs font-medium text-[#1E3A8A] shadow-md max-w-md"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-2 min-w-0">
          <RefreshCw className="w-3.5 h-3.5 shrink-0 text-[#2554C7]" />
          <span>检测到演练室新版本缓存，刷新即可平滑更新</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void applySwUpdate()}
            className="px-2.5 py-1 rounded-md bg-[#2554C7] hover:bg-[#1D429E] text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
          >
            立即刷新
          </button>
          <button
            type="button"
            onClick={dismissNeedRefresh}
            className="p-1 rounded-md text-[#64748B] hover:text-[#1E3A8A] cursor-pointer"
            aria-label="稍后刷新"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (reconnectedRecently) {
    return (
      <div
        className="fixed bottom-20 md:bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2 text-xs font-medium text-[#166534] shadow-md"
        role="status"
        aria-live="polite"
      >
        <Wifi className="w-3.5 h-3.5 shrink-0 text-[#15803D]" />
        <span>网络已恢复，演练通道与离线缓存同步就绪</span>
      </div>
    );
  }

  return null;
}
