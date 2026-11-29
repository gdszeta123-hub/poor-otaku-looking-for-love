import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {AppErrorBoundary} from './components/AppErrorBoundary.tsx';
import './index.css';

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
