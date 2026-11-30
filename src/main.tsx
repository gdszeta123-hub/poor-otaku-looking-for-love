import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {AppErrorBoundary} from './components/AppErrorBoundary.tsx';
import {
  markShellRecoveredFromFallback,
  markSwNeedRefresh,
  markSwOfflineReady,
  markSwRegistered,
} from './utils/pwaRuntime.ts';
import './index.css';

const isStandaloneHtml =
  typeof window !== 'undefined' &&
  Boolean(
    (window as unknown as { __TONGPIN_IOS_STANDALONE__?: boolean }).__TONGPIN_IOS_STANDALONE__
  );

if (import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      registrations.forEach((reg) => {
        void reg.unregister();
      });
    })
    .catch(() => {
      // Ignore service worker cleanup errors in sandboxed iframes
    });
} else if (
  !import.meta.env.DEV &&
  !isStandaloneHtml &&
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator
) {
  // Register production Service Worker with resilient offline App Shell caching & background update checks
  void import('virtual:pwa-register')
    .then(({ registerSW }) => {
      const updateSW = registerSW({
        immediate: true,
        onOfflineReady() {
          markSwOfflineReady();
        },
        onNeedRefresh() {
          markSwNeedRefresh(updateSW);
        },
        onRegisteredSW(_swUrl, registration) {
          markSwRegistered();
          if (!registration) return;

          // Re-check for updated shell assets when connectivity returns or periodically
          window.addEventListener('online', () => {
            void registration.update().catch(() => {});
          });
          window.setInterval(() => {
            if (navigator.onLine) {
              void registration.update().catch(() => {});
            }
          }, 30 * 60 * 1000);
        },
        onRegisterError() {
          // Non-fatal in restricted/sandboxed contexts; app continues normally
        },
      });
    })
    .catch(() => {
      // Ignore if virtual:pwa-register is absent in non-PWA environments
    });
}

// Recover smoothly from stale/flaky dynamic chunk preload failures instead of showing a white screen
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    markShellRecoveredFromFallback();
    try {
      const retryKey = 'tongpin_preload_recover_ts';
      const lastRetry = Number(sessionStorage.getItem(retryKey) || '0');
      const now = Date.now();
      if (navigator.onLine && now - lastRetry > 15_000) {
        sessionStorage.setItem(retryKey, String(now));
        window.location.reload();
      }
    } catch {
      // Ignore sessionStorage restrictions
    }
  });
}

const offlineLoader =
  typeof window !== 'undefined'
    ? (
        window as unknown as {
          __TONGPIN_OFFLINE_LOADER__?: {
            setProgress?: (percent: number, stage?: string) => void;
            finish?: () => void;
          };
        }
      ).__TONGPIN_OFFLINE_LOADER__
    : undefined;

offlineLoader?.setProgress?.(95, '正在渲染演练室主界面...');

// Remove the critical pre-rendered shell stylesheet once React takes over
if (typeof document !== 'undefined') {
  document.getElementById('tongpin-prerender-shell-style')?.remove();
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);

if (offlineLoader?.finish && typeof window !== 'undefined') {
  window.requestAnimationFrame(() => {
    offlineLoader.finish?.();
  });
}
