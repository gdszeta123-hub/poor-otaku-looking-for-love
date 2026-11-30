import {
  APP_STORAGE_PREFIX,
  CORE_PRIVACY_STORAGE_KEYS,
  containsSensitiveSecretPattern,
} from './privacyGuard';

export interface OfflineHtmlBundleInfo {
  exists: boolean;
  filePath: string;
  sizeBytes: number;
  builtAt: string | null;
  isAlreadyStandalone?: boolean;
}

export interface ExportOfflineHtmlOptions {
  /**
   * Whether to bundle the user's current non-secret localStorage snapshot (profile, debriefs,
   * custom personas, hobby KB, progress badges) into the offline HTML so it opens pre-populated
   * even with zero network. API keys are NEVER included.
   */
  includeLocalData?: boolean;
  /**
   * Force recompiling the latest App.tsx + components + styles + docs on the local server
   * before generating the downloadable HTML file.
   */
  forceRebuild?: boolean;
  /**
   * Optional custom filename (e.g. "tongpin-offline.html").
   */
  filename?: string;
}

export interface OfflineHtmlPackageResult {
  blob: Blob;
  downloadUrl: string;
  filename: string;
  sizeBytes: number;
  includesLocalData: boolean;
  seededKeysCount: number;
  builtAt: string;
  source: 'server_bundle' | 'self_offline_clone';
  /**
   * Call this when the generated downloadUrl is no longer needed to release browser memory.
   */
  revoke: () => void;
}

function isRunningInsideStandaloneHtml(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as unknown as Record<string, unknown>).__TONGPIN_IOS_STANDALONE__);
}

function escapeJsonForScriptTag(jsonText: string): string {
  return jsonText
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<!--/g, '<\\!--')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Collects non-secret user data from localStorage (profile, diagnosis, debriefs, custom personas,
 * custom hobby KB, badges) so it can be embedded into a personal offline HTML file.
 * Strictly excludes any API keys or secrets.
 */
export function collectSafeLocalDataSnapshot(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const snapshot: Record<string, string> = {};
  const allowlistedKeys = new Set<string>(Object.values(CORE_PRIVACY_STORAGE_KEYS));

  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (!allowlistedKeys.has(key) && !key.startsWith(APP_STORAGE_PREFIX)) continue;
      if (key === 'tongpin_ios_offline_nonsecret_prefs_v1') continue;
      if (/api.?key|secret|token|password/i.test(key)) continue;
      const value = window.localStorage.getItem(key);
      if (
        typeof value === 'string' &&
        value.length > 0 &&
        !containsSensitiveSecretPattern(value)
      ) {
        snapshot[key] = value;
      }
    }
  } catch {
    // Ignore restricted WebView storage errors
  }

  return snapshot;
}

/**
 * Formats byte size into human-readable KB / MB text for download links.
 */
export function formatOfflineFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Queries current offline HTML bundle status from the local backend (or returns standalone info
 * when already running inside an offline HTML file).
 */
export async function getOfflineHtmlBundleInfo(): Promise<OfflineHtmlBundleInfo> {
  if (isRunningInsideStandaloneHtml()) {
    const htmlLen =
      typeof document !== 'undefined' ? document.documentElement.outerHTML.length : 0;
    return {
      exists: true,
      filePath: 'self://current-offline-html',
      sizeBytes: htmlLen,
      builtAt: new Date().toISOString(),
      isAlreadyStandalone: true,
    };
  }

  const res = await fetch('/api/offline-bundle/info');
  if (!res.ok) {
    throw new Error(`无法获取离线打包状态（HTTP ${res.status}）`);
  }
  return (await res.json()) as OfflineHtmlBundleInfo;
}

/**
 * Self-packages the currently running standalone offline HTML document into a fresh downloadable
 * HTML file (with a clean empty #root mount point and optional freshly captured local data),
 * enabling 100% network-free re-export directly on mobile devices.
 */
function buildSelfClonedOfflineHtml(
  includeLocalData: boolean,
  customFilename?: string
): OfflineHtmlPackageResult {
  const clonedDoc = document.documentElement.cloneNode(true) as HTMLElement;
  clonedDoc.classList.remove('arena-focus-mode');
  const rootEl = clonedDoc.querySelector('#root');
  if (rootEl) {
    rootEl.innerHTML = '';
  }
  const oldSeed = clonedDoc.querySelector('#tongpin-offline-seed');
  if (oldSeed) {
    oldSeed.remove();
  }
  const residualLoader = clonedDoc.querySelector('#tongpin-offline-loader');
  if (residualLoader) {
    residualLoader.remove();
  }

  const snapshot = includeLocalData ? collectSafeLocalDataSnapshot() : {};
  const seededKeysCount = Object.keys(snapshot).length;

  if (seededKeysCount > 0 && rootEl) {
    const seedEl = document.createElement('script');
    seedEl.id = 'tongpin-offline-seed';
    seedEl.textContent = `window.__TONGPIN_OFFLINE_SEED__=${escapeJsonForScriptTag(JSON.stringify(snapshot))};`;
    rootEl.insertAdjacentElement('afterend', seedEl);
  }

  const html = `<!doctype html>\n${clonedDoc.outerHTML}`;

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const filename =
    customFilename || `tongpin-offline-${stamp}${seededKeysCount > 0 ? '-with-data' : ''}.html`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const downloadUrl = URL.createObjectURL(blob);

  return {
    blob,
    downloadUrl,
    filename,
    sizeBytes: blob.size,
    includesLocalData: seededKeysCount > 0,
    seededKeysCount,
    builtAt: new Date().toISOString(),
    source: 'self_offline_clone',
    revoke: () => URL.revokeObjectURL(downloadUrl),
  };
}

/**
 * Packages the current App.tsx, all required components, styles, images, embedded knowledge bases,
 * and optional user local data into a complete, self-contained offline HTML single file and
 * returns a ready-to-use Blob + ObjectURL download link.
 */
export async function createOfflineHtmlPackage(
  options: ExportOfflineHtmlOptions = {}
): Promise<OfflineHtmlPackageResult> {
  const includeLocalData = Boolean(options.includeLocalData);

  // If already running inside the standalone single-file HTML (e.g. offline on iPhone),
  // clone and re-package directly in-browser with zero network required.
  if (isRunningInsideStandaloneHtml()) {
    return buildSelfClonedOfflineHtml(includeLocalData, options.filename);
  }

  const localDataSnapshot = includeLocalData ? collectSafeLocalDataSnapshot() : undefined;
  const seededKeysCount = localDataSnapshot ? Object.keys(localDataSnapshot).length : 0;

  const res = await fetch('/api/offline-bundle/download', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      forceRebuild: Boolean(options.forceRebuild),
      includeLocalData,
      localDataSnapshot,
    }),
  });

  if (!res.ok) {
    let errMessage = `离线 HTML 打包失败（HTTP ${res.status}）`;
    try {
      const errData = (await res.json()) as { error?: string };
      if (errData?.error) errMessage = errData.error;
    } catch {
      // Keep status error
    }
    throw new Error(errMessage);
  }

  const htmlText = await res.text();
  if (!htmlText || !htmlText.toLowerCase().includes('<!doctype html>')) {
    throw new Error('生成的离线 HTML 内容不完整，请重试。');
  }

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const headerFilename = res.headers.get('X-Offline-Filename');
  const filename =
    options.filename ||
    headerFilename ||
    `tongpin-offline-${stamp}${seededKeysCount > 0 ? '-with-data' : ''}.html`;

  const blob = new Blob([htmlText], { type: 'text/html;charset=utf-8' });
  const downloadUrl = URL.createObjectURL(blob);

  return {
    blob,
    downloadUrl,
    filename,
    sizeBytes: blob.size,
    includesLocalData: seededKeysCount > 0,
    seededKeysCount,
    builtAt: res.headers.get('X-Offline-Built-At') || new Date().toISOString(),
    source: 'server_bundle',
    revoke: () => URL.revokeObjectURL(downloadUrl),
  };
}

/**
 * Triggers a browser file download using the generated single-file HTML download link.
 */
export function triggerOfflineHtmlDownload(pkg: OfflineHtmlPackageResult): void {
  const anchor = document.createElement('a');
  anchor.href = pkg.downloadUrl;
  anchor.download = pkg.filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

/**
 * One-call utility: bundles App.tsx + all components, styles, and data into a single offline HTML
 * file, immediately triggers download, and returns the package (including its reusable downloadUrl
 * for rendering a visible download link in UI).
 */
export async function exportOfflineSingleHtml(
  options: ExportOfflineHtmlOptions = {}
): Promise<OfflineHtmlPackageResult> {
  const pkg = await createOfflineHtmlPackage(options);
  triggerOfflineHtmlDownload(pkg);
  return pkg;
}
