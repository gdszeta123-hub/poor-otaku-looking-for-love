import fs from 'fs';
import path from 'path';
import { build as viteBuild } from 'vite';

const RELEASE_OFFLINE_HTML_PATH = path.resolve(
  process.cwd(),
  'release',
  'tongpin-offline-complete.html'
);
const FALLBACK_IOS_HTML_PATH = path.resolve(
  process.cwd(),
  'ios-offline',
  'tongpin-ios-offline.html'
);
const MAIN_VITE_CONFIG_PATH = path.resolve(process.cwd(), 'vite.config.ts');

const ALLOWED_SEED_KEY_PREFIX = 'tongpin_';
const MAX_SEED_KEYS = 32;
const MAX_SEED_TOTAL_BYTES = 1_500_000; // 1.5 MB cap for embedded user data snapshot

export interface OfflineBundleInfo {
  exists: boolean;
  filePath: string;
  sizeBytes: number;
  builtAt: string | null;
}

export interface BuildOfflineHtmlOptions {
  forceRebuild?: boolean;
  seedLocalData?: Record<string, string>;
}

export interface BuiltOfflineHtmlResult {
  html: string;
  filename: string;
  sizeBytes: number;
  builtAt: string;
  rebuilt: boolean;
  seededKeysCount: number;
}

let inFlightBuild: Promise<void> | null = null;

function resolveExistingOfflineHtmlPath(): string | null {
  if (fs.existsSync(RELEASE_OFFLINE_HTML_PATH)) return RELEASE_OFFLINE_HTML_PATH;
  if (fs.existsSync(FALLBACK_IOS_HTML_PATH)) return FALLBACK_IOS_HTML_PATH;
  return null;
}

export function getOfflineBundleInfo(): OfflineBundleInfo {
  const existing = resolveExistingOfflineHtmlPath();
  if (!existing) {
    return {
      exists: false,
      filePath: 'release/tongpin-offline-complete.html',
      sizeBytes: 0,
      builtAt: null,
    };
  }
  const stat = fs.statSync(existing);
  return {
    exists: true,
    filePath: path.relative(process.cwd(), existing),
    sizeBytes: stat.size,
    builtAt: stat.mtime.toISOString(),
  };
}

function sanitizeSeedLocalData(raw?: Record<string, string>): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const clean: Record<string, string> = {};
  let totalBytes = 0;
  let count = 0;

  for (const [key, value] of Object.entries(raw)) {
    if (count >= MAX_SEED_KEYS) break;
    if (typeof key !== 'string' || typeof value !== 'string') continue;
    if (!key.startsWith(ALLOWED_SEED_KEY_PREFIX)) continue;
    // Never embed device-local LAN endpoints or secrets/API keys
    if (key === 'tongpin_ios_offline_nonsecret_prefs_v1') continue;
    if (/api.?key|secret|token|password/i.test(key)) continue;
    if (
      /AIza[0-9A-Za-z_-]{30,}/.test(value) ||
      /\bsk-ant-[A-Za-z0-9_-]{20,}\b/.test(value) ||
      /\bsk-[A-Za-z0-9_-]{24,}\b/.test(value) ||
      /\bghp_[A-Za-z0-9]{30,}\b/.test(value)
    ) {
      continue;
    }

    const entryBytes = Buffer.byteLength(key, 'utf8') + Buffer.byteLength(value, 'utf8');
    if (totalBytes + entryBytes > MAX_SEED_TOTAL_BYTES) continue;

    clean[key] = value;
    totalBytes += entryBytes;
    count += 1;
  }

  return clean;
}

function escapeJsonForInlineScript(jsonText: string): string {
  return jsonText
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<!--/g, '<\\!--')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function injectSeedSnapshotIntoHtml(html: string, seedData: Record<string, string>): string {
  const keys = Object.keys(seedData);
  if (keys.length === 0) return html;

  const safeJson = escapeJsonForInlineScript(JSON.stringify(seedData));
  const seedScript = `<script id="tongpin-offline-seed">window.__TONGPIN_OFFLINE_SEED__=${safeJson};</script>`;
  const slotMarker = '<!-- TONGPIN_OFFLINE_SEED_SLOT -->';

  const slotIdx = html.indexOf(slotMarker);
  if (slotIdx !== -1) {
    return `${html.slice(0, slotIdx)}${seedScript}${html.slice(slotIdx + slotMarker.length)}`;
  }

  const rootMarker = '<div id="root"></div>';
  const rootIdx = html.indexOf(rootMarker);
  if (rootIdx !== -1) {
    const insertPos = rootIdx + rootMarker.length;
    return `${html.slice(0, insertPos)}\n    ${seedScript}${html.slice(insertPos)}`;
  }

  return html;
}

async function runSingleFileViteBuild(): Promise<void> {
  if (!inFlightBuild) {
    inFlightBuild = (async () => {
      await viteBuild({
        configFile: MAIN_VITE_CONFIG_PATH,
        mode: 'offline',
        logLevel: 'silent',
      });
    })().finally(() => {
      inFlightBuild = null;
    });
  }
  await inFlightBuild;
}

/**
 * Packages the current App.tsx, all components, styles, embedded images, goutoujunshi skill docs,
 * 46-item hobby fact base, and optional non-secret local user snapshot into a complete standalone
 * offline HTML single file (`release/tongpin-offline-complete.html`) ready for download.
 */
export async function buildOrReadOfflineSingleHtml(
  options: BuildOfflineHtmlOptions = {}
): Promise<BuiltOfflineHtmlResult> {
  const mustBuild = Boolean(options.forceRebuild) || !resolveExistingOfflineHtmlPath();
  if (mustBuild) {
    await runSingleFileViteBuild();
  }

  const targetPath = resolveExistingOfflineHtmlPath();
  if (!targetPath) {
    throw new Error('离线 HTML 单文件构建产物缺失，请检查 vite.config.ts 的 build-offline 配置。');
  }

  const stat = fs.statSync(targetPath);
  let html = fs.readFileSync(targetPath, 'utf8');
  const sanitizedSeed = sanitizeSeedLocalData(options.seedLocalData);
  const seededKeysCount = Object.keys(sanitizedSeed).length;

  if (seededKeysCount > 0) {
    html = injectSeedSnapshotIntoHtml(html, sanitizedSeed);
  }

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const suffix = seededKeysCount > 0 ? '-with-data' : '';
  const filename = `tongpin-offline-${stamp}${suffix}.html`;

  return {
    html,
    filename,
    sizeBytes: Buffer.byteLength(html, 'utf8'),
    builtAt: stat.mtime.toISOString(),
    rebuilt: mustBuild,
    seededKeysCount,
  };
}
