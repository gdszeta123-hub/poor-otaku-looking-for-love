import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import {
  buildOfflineLoaderHeadStyle,
  buildOfflineLoaderOverlayMarkup,
  buildProgressivePayloadAndRunner,
  type OfflineCssPayload,
  type OfflineJsPayload,
} from './scripts/offlineLoadingShell.ts';

const VIRTUAL_SKILL_ID = 'virtual:embedded-goutoujunshi';
const RESOLVED_VIRTUAL_SKILL_ID = '\0' + VIRTUAL_SKILL_ID;

const DEFAULT_OFFLINE_SIZE_WARN_BYTES = 15 * 1024 * 1024; // 15 MB

export interface OfflineImageCompressionOptions {
  /** 压缩预设：standard（均衡）/ compact（移动紧凑）/ ultra（极限瘦身） */
  preset?: 'standard' | 'compact' | 'ultra';
  /** 输出图片格式：webp（体积更小，iOS 14+/现代浏览器全支持）或 jpeg */
  format?: 'jpeg' | 'webp';
  /** 图片质量（1-100，覆盖预设默认值） */
  quality?: number;
  /** 场景大图最长边像素限制 */
  heroMaxDim?: number;
  /** 角色头像最长边像素限制 */
  avatarMaxDim?: number;
  /** 单张图片目标体积上限（KB），通过 ImageMagick extent/target-size 精准控体积 */
  maxImageKb?: number;
  /** 色度抽样比例（如 '4:2:0'），显著降低照片体积 */
  samplingFactor?: string;
  /** 开启渐进式编码 / WebP 深度压缩（method=6 + auto-filter） */
  progressive?: boolean;
  /** 是否在 buildOfflineSingleHtml 中也对 HTML 内已有的 data:image Base64 资产进行二次压缩 */
  recompressEmbeddedDataUris?: boolean;
}

export interface BuildOfflineHtmlHelperOptions {
  /** Directory containing the built index.html and JS/CSS assets (defaults to dist-offline or dist) */
  sourceDir?: string;
  /** Target output path for the single-file offline HTML (defaults to release/tongpin-offline-complete.html) */
  outputFile?: string;
  /** Project root directory (defaults to current workspace root) */
  rootDir?: string;
  /** 离线单文件总大小警告阈值（字节，默认 15MB） */
  warnThresholdBytes?: number;
  /** 图片高级压缩选项（支持转码 WebP、色度抽样、渐进式编码、目标体积封顶与分辨率缩放） */
  imageCompression?: OfflineImageCompressionOptions;
}

export interface BuildOfflineHtmlHelperResult {
  outputPath: string;
  sizeBytes: number;
  inlinedCssCount: number;
  inlinedJsCount: number;
  inlinedCssBytes: number;
  inlinedJsBytes: number;
  inlinedAssetBytes: number;
  totalInlinedBytes: number;
  exceedsSizeWarning: boolean;
}

interface ResolvedImageCompressionConfig {
  preset: 'standard' | 'compact' | 'ultra';
  format: 'jpeg' | 'webp';
  heroQuality: number;
  avatarQuality: number;
  heroMaxDim: number;
  avatarMaxDim: number;
  heroMaxKb: number;
  avatarMaxKb: number;
  samplingFactor: string;
  progressive: boolean;
  recompressEmbeddedDataUris: boolean;
}

function resolveImageCompressionConfig(
  options?: OfflineImageCompressionOptions
): ResolvedImageCompressionConfig {
  const preset = options?.preset ?? 'standard';
  const presetDefaults = {
    standard: {
      format: 'jpeg' as const,
      heroQuality: 76,
      avatarQuality: 74,
      heroMaxDim: 900,
      avatarMaxDim: 280,
      heroMaxKb: 140,
      avatarMaxKb: 42,
      samplingFactor: '4:2:0',
      progressive: true,
    },
    compact: {
      format: 'webp' as const,
      heroQuality: 68,
      avatarQuality: 66,
      heroMaxDim: 720,
      avatarMaxDim: 224,
      heroMaxKb: 85,
      avatarMaxKb: 24,
      samplingFactor: '4:2:0',
      progressive: true,
    },
    ultra: {
      format: 'webp' as const,
      heroQuality: 54,
      avatarQuality: 52,
      heroMaxDim: 560,
      avatarMaxDim: 180,
      heroMaxKb: 50,
      avatarMaxKb: 14,
      samplingFactor: '4:2:0',
      progressive: true,
    },
  }[preset];

  const clampQuality = (q: number) => Math.max(10, Math.min(95, Math.round(q)));
  const customQuality =
    typeof options?.quality === 'number' && Number.isFinite(options.quality)
      ? clampQuality(options.quality)
      : null;
  const customMaxKb =
    typeof options?.maxImageKb === 'number' && Number.isFinite(options.maxImageKb) && options.maxImageKb > 4
      ? Math.round(options.maxImageKb)
      : null;

  return {
    preset,
    format: options?.format ?? presetDefaults.format,
    heroQuality: customQuality ?? presetDefaults.heroQuality,
    avatarQuality: customQuality ?? presetDefaults.avatarQuality,
    heroMaxDim:
      typeof options?.heroMaxDim === 'number' && options.heroMaxDim >= 120
        ? Math.round(options.heroMaxDim)
        : presetDefaults.heroMaxDim,
    avatarMaxDim:
      typeof options?.avatarMaxDim === 'number' && options.avatarMaxDim >= 64
        ? Math.round(options.avatarMaxDim)
        : presetDefaults.avatarMaxDim,
    heroMaxKb: customMaxKb ?? presetDefaults.heroMaxKb,
    avatarMaxKb: customMaxKb ?? presetDefaults.avatarMaxKb,
    samplingFactor: options?.samplingFactor ?? presetDefaults.samplingFactor,
    progressive: options?.progressive ?? presetDefaults.progressive,
    recompressEmbeddedDataUris: Boolean(options?.recompressEmbeddedDataUris),
  };
}

function readEnvImageCompressionOptions(): OfflineImageCompressionOptions {
  const rawPreset = process.env.OFFLINE_IMAGE_PRESET;
  const preset =
    rawPreset === 'compact' || rawPreset === 'ultra' || rawPreset === 'standard'
      ? rawPreset
      : undefined;
  const rawFormat = process.env.OFFLINE_IMAGE_FORMAT;
  const format = rawFormat === 'webp' || rawFormat === 'jpeg' ? rawFormat : undefined;
  const quality = process.env.OFFLINE_IMAGE_QUALITY
    ? Number(process.env.OFFLINE_IMAGE_QUALITY)
    : undefined;
  const maxImageKb = process.env.OFFLINE_IMAGE_MAX_KB
    ? Number(process.env.OFFLINE_IMAGE_MAX_KB)
    : undefined;

  return {
    preset,
    format,
    quality: Number.isFinite(quality) ? quality : undefined,
    maxImageKb: Number.isFinite(maxImageKb) ? maxImageKb : undefined,
  };
}

function extractMarkdownTitle(content: string, fallbackName: string): string {
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('# ')) {
      return trimmed.replace(/^#\s+/, '').trim();
    }
  }
  return fallbackName.replace(/\.md$/i, '');
}

function extractMarkdownExcerpt(content: string): string {
  const stripped = content
    .replace(/^---[\s\S]*?---\s*/, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#') && !line.startsWith('|') && !line.startsWith('```'));
  const joined = stripped.slice(0, 3).join(' ');
  return joined.length > 140 ? `${joined.slice(0, 140)}…` : joined;
}

function loadEmbeddedGoutoujunshiDocs(rootDir: string) {
  const skillsRoot = path.resolve(rootDir, 'skills/goutoujunshi');
  const docs: Array<{
    path: string;
    title: string;
    category: 'core' | 'knowledge' | 'practical';
    excerpt: string;
    sizeBytes: number;
    lineCount: number;
    content: string;
  }> = [];

  const corePath = path.join(skillsRoot, 'SKILL.md');
  if (fs.existsSync(corePath)) {
    const content = fs.readFileSync(corePath, 'utf-8');
    docs.push({
      path: 'SKILL.md',
      title: '狗头军师核心路由规范 (SKILL.md)',
      category: 'core',
      excerpt: extractMarkdownExcerpt(content),
      sizeBytes: Buffer.byteLength(content, 'utf-8'),
      lineCount: content.split('\n').length,
      content,
    });
  }

  const readSub = (subDir: string, category: 'practical' | 'knowledge') => {
    const dir = path.join(skillsRoot, subDir);
    if (!fs.existsSync(dir)) return;
    for (const fileName of fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) {
      const full = path.join(dir, fileName);
      const content = fs.readFileSync(full, 'utf-8');
      docs.push({
        path: `${subDir}/${fileName}`,
        title: extractMarkdownTitle(content, fileName),
        category,
        excerpt: extractMarkdownExcerpt(content),
        sizeBytes: Buffer.byteLength(content, 'utf-8'),
        lineCount: content.split('\n').length,
        content,
      });
    }
  };

  readSub('references/practical', 'practical');
  readSub('references/knowledge', 'knowledge');
  return docs;
}

function compressImageBufferToDataUri(
  inputBuffer: Buffer,
  fallbackMime: string,
  isHero: boolean,
  compression?: OfflineImageCompressionOptions
): string {
  const cfg = resolveImageCompressionConfig(compression);
  const ext = cfg.format === 'webp' ? 'webp' : 'jpg';
  const outMime = cfg.format === 'webp' ? 'image/webp' : 'image/jpeg';
  const maxDim = isHero ? cfg.heroMaxDim : cfg.avatarMaxDim;
  const quality = isHero ? cfg.heroQuality : cfg.avatarQuality;
  const maxKb = isHero ? cfg.heroMaxKb : cfg.avatarMaxKb;

  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const tmpIn = path.join(os.tmpdir(), `tongpin-offline-in-${stamp}`);
  const tmpOut = path.join(os.tmpdir(), `tongpin-offline-out-${stamp}.${ext}`);

  try {
    fs.writeFileSync(tmpIn, inputBuffer);
    const args: string[] = [
      tmpIn,
      '-auto-orient',
      '-colorspace',
      'sRGB',
      '-resize',
      `${maxDim}x${maxDim}>`,
      '-strip',
    ];

    if (cfg.format === 'webp') {
      args.push(
        '-quality',
        String(quality),
        '-define',
        `webp:method=${cfg.progressive ? 6 : 4}`,
        '-define',
        'webp:auto-filter=true',
        '-define',
        `webp:target-size=${maxKb * 1024}`
      );
    } else {
      args.push(
        '-sampling-factor',
        cfg.samplingFactor,
        '-gaussian-blur',
        '0.05',
        '-quality',
        String(quality),
        '-define',
        `jpeg:extent=${maxKb}KB`
      );
      if (cfg.progressive) {
        args.push('-interlace', 'Plane');
      }
    }

    args.push(tmpOut);
    execFileSync('convert', args, { stdio: 'ignore' });
    const compressed = fs.readFileSync(tmpOut);
    // Keep whichever is smaller so compression never inflates already-tiny assets
    if (compressed.length > 0 && compressed.length < inputBuffer.length) {
      return `data:${outMime};base64,${compressed.toString('base64')}`;
    }
    return `data:${fallbackMime};base64,${inputBuffer.toString('base64')}`;
  } catch {
    return `data:${fallbackMime};base64,${inputBuffer.toString('base64')}`;
  } finally {
    for (const f of [tmpIn, tmpOut]) {
      try {
        if (fs.existsSync(f)) fs.unlinkSync(f);
      } catch {
        // Ignore temporary file cleanup errors
      }
    }
  }
}

function encodeImageFileAsDataUri(
  absImagePath: string,
  isHero: boolean,
  compression?: OfflineImageCompressionOptions
): string {
  const raw = fs.readFileSync(absImagePath);
  const ext = path.extname(absImagePath).toLowerCase();
  const fallbackMime =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  return compressImageBufferToDataUri(raw, fallbackMime, isHero, compression);
}

function resolveBuiltAssetPath(sourceDir: string, rawHref: string): string | null {
  if (!rawHref || /^https?:\/\//i.test(rawHref) || rawHref.startsWith('data:')) {
    return null;
  }
  const cleanRel = rawHref.split(/[?#]/)[0].replace(/^\/+/, '').replace(/^\.\//, '');
  const candidate = path.resolve(sourceDir, cleanRel);
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }
  return null;
}

/**
 * Helper function (`build-offline`): reads index.html and compiled JS/CSS assets via `fs`,
 * inlines all styles, scripts, and local icons/images into one self-contained offline HTML file,
 * checks total inlined resource size (printing a terminal warning if > 15MB), and writes it into
 * the `release/` directory for offline distribution and mobile usage.
 */
export function buildOfflineSingleHtml(
  options: BuildOfflineHtmlHelperOptions = {}
): BuildOfflineHtmlHelperResult {
  const rootDir = options.rootDir ?? import.meta.dirname ?? process.cwd();
  const sourceDir = path.resolve(rootDir, options.sourceDir ?? 'dist');
  const outputPath = path.resolve(
    rootDir,
    options.outputFile ?? path.join('release', 'tongpin-offline-complete.html')
  );
  const warnThresholdBytes =
    typeof options.warnThresholdBytes === 'number' && options.warnThresholdBytes > 0
      ? options.warnThresholdBytes
      : DEFAULT_OFFLINE_SIZE_WARN_BYTES;
  const imageCompression = options.imageCompression;

  const builtIndexPath = path.join(sourceDir, 'index.html');
  const fallbackIndexPath = path.resolve(rootDir, 'index.html');
  const indexPath = fs.existsSync(builtIndexPath) ? builtIndexPath : fallbackIndexPath;

  if (!fs.existsSync(indexPath)) {
    throw new Error(`[build-offline] 找不到入口 HTML 文件：${indexPath}`);
  }

  let html = fs.readFileSync(indexPath, 'utf-8');
  const cssPayloads: OfflineCssPayload[] = [];
  const jsPayloads: OfflineJsPayload[] = [];
  let inlinedCssCount = 0;
  let inlinedJsCount = 0;
  let inlinedCssBytes = 0;
  let inlinedJsBytes = 0;
  let inlinedAssetBytes = 0;

  // 1. Remove external network-only font / PWA manifest / SW registration tags for pure offline reliability
  html = html.replace(/<link[^>]+href=["']https?:\/\/fonts\.(?:googleapis|gstatic)\.com[^"']*["'][^>]*>\s*/gi, '');
  html = html.replace(/<link[^>]+rel=["']manifest["'][^>]*>\s*/gi, '');
  html = html.replace(/<link[^>]+rel=["']modulepreload["'][^>]*>\s*/gi, '');
  html = html.replace(/<script[^>]+id=["']vite-plugin-pwa:register-sw["'][^>]*>[\s\S]*?<\/script>\s*/gi, '');

  // 2. Inline favicon / apple-touch-icon from public/ or sourceDir via fs (with optional image compression for raster icons)
  html = html.replace(
    /<link([^>]+)href=["'](\/[^"']+\.(?:svg|png|jpg|jpeg|webp|ico))["']([^>]*)>/gi,
    (fullMatch, before: string, href: string, after: string) => {
      const cleanRel = href.replace(/^\/+/, '');
      const candidates = [
        path.resolve(sourceDir, cleanRel),
        path.resolve(rootDir, 'public', cleanRel),
      ];
      const hit = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
      if (!hit) return fullMatch;
      const ext = path.extname(hit).toLowerCase();
      let dataUri: string;
      if ((ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.webp') && imageCompression) {
        dataUri = encodeImageFileAsDataUri(hit, false, imageCompression);
      } else {
        const mime =
          ext === '.svg'
            ? 'image/svg+xml'
            : ext === '.png'
              ? 'image/png'
              : ext === '.webp'
                ? 'image/webp'
                : ext === '.ico'
                  ? 'image/x-icon'
                  : 'image/jpeg';
        const b64 = fs.readFileSync(hit).toString('base64');
        dataUri = `data:${mime};base64,${b64}`;
      }
      inlinedAssetBytes += Buffer.byteLength(dataUri, 'utf-8');
      return `<link${before}href="${dataUri}"${after}>`;
    }
  );

  // 3. Collect all <link rel="stylesheet" href="..."> CSS files via fs for progressive injection
  html = html.replace(
    /<link[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>\s*/gi,
    (fullMatch, href: string) => {
      const cssFile = resolveBuiltAssetPath(sourceDir, href);
      if (!cssFile) return fullMatch;
      const cssText = fs.readFileSync(cssFile, 'utf-8');
      const bytes = Buffer.byteLength(cssText, 'utf-8');
      inlinedCssCount += 1;
      inlinedCssBytes += bytes;
      cssPayloads.push({ name: path.basename(cssFile), content: cssText, bytes });
      return '';
    }
  );

  // Also handle href appearing before rel="stylesheet"
  html = html.replace(
    /<link[^>]*href=["']([^"']+)["'][^>]*rel=["']stylesheet["'][^>]*>\s*/gi,
    (fullMatch, href: string) => {
      const cssFile = resolveBuiltAssetPath(sourceDir, href);
      if (!cssFile) return fullMatch;
      const cssText = fs.readFileSync(cssFile, 'utf-8');
      const bytes = Buffer.byteLength(cssText, 'utf-8');
      inlinedCssCount += 1;
      inlinedCssBytes += bytes;
      cssPayloads.push({ name: path.basename(cssFile), content: cssText, bytes });
      return '';
    }
  );

  // 4. Collect all <script ... src="..."> JS bundles via fs for progressive unpacking & execution
  html = html.replace(
    /<script([^>]*)src=["']([^"']+)["']([^>]*)>\s*<\/script>\s*/gi,
    (fullMatch, before: string, src: string, after: string) => {
      const jsFile = resolveBuiltAssetPath(sourceDir, src);
      if (!jsFile) return fullMatch;
      const jsText = fs.readFileSync(jsFile, 'utf-8');
      const bytes = Buffer.byteLength(jsText, 'utf-8');
      inlinedJsCount += 1;
      inlinedJsBytes += bytes;
      const attrs = `${before} ${after}`.trim();
      const isModule = /\btype=["']module["']/i.test(attrs);
      jsPayloads.push({ name: path.basename(jsFile), content: jsText, bytes, isModule });
      return '';
    }
  );

  // 5. Fallback: if the Vite offline build emitted standalone bundle.css / bundle.js without HTML links
  if (inlinedCssCount === 0) {
    const directCss = path.join(sourceDir, 'bundle.css');
    if (fs.existsSync(directCss)) {
      const cssText = fs.readFileSync(directCss, 'utf-8');
      const bytes = Buffer.byteLength(cssText, 'utf-8');
      cssPayloads.push({ name: 'bundle.css', content: cssText, bytes });
      inlinedCssCount += 1;
      inlinedCssBytes += bytes;
    }
  }
  if (inlinedJsCount === 0) {
    const directJs = path.join(sourceDir, 'bundle.js');
    if (fs.existsSync(directJs)) {
      const jsText = fs.readFileSync(directJs, 'utf-8');
      const bytes = Buffer.byteLength(jsText, 'utf-8');
      // Remove dev entry <script src="/src/main.tsx"> if reading template index.html
      html = html.replace(/<script[^>]+src=["']\/src\/main\.tsx["'][^>]*>\s*<\/script>\s*/gi, '');
      jsPayloads.push({ name: 'bundle.js', content: jsText, bytes, isModule: false });
      inlinedJsCount += 1;
      inlinedJsBytes += bytes;
    }
  }

  if (jsPayloads.some((j) => /\bjsxDEV\b/.test(j.content))) {
    throw new Error(
      '[build-offline] 检测到开发态 jsxDEV 调用，请确认以生产模式构建（NODE_ENV=production）！'
    );
  }

  // 6. Optionally re-compress embedded raster data:image URIs before chunking payloads
  if (imageCompression?.recompressEmbeddedDataUris) {
    const recompressStr = (source: string) =>
      source.replace(
        /data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]{2000,})/g,
        (_fullMatch, rawType: string, b64Data: string) => {
          const mime = rawType === 'jpg' ? 'image/jpeg' : `image/${rawType}`;
          const rawBuf = Buffer.from(b64Data, 'base64');
          const isHeroLike = rawBuf.length > 60_000;
          return compressImageBufferToDataUri(rawBuf, mime, isHeroLike, imageCompression);
        }
      );

    html = recompressStr(html);
    for (const css of cssPayloads) {
      css.content = recompressStr(css.content);
      css.bytes = Buffer.byteLength(css.content, 'utf-8');
    }
    for (const js of jsPayloads) {
      js.content = recompressStr(js.content);
      js.bytes = Buffer.byteLength(js.content, 'utf-8');
    }
    inlinedCssBytes = cssPayloads.reduce((sum, c) => sum + c.bytes, 0);
    inlinedJsBytes = jsPayloads.reduce((sum, j) => sum + j.bytes, 0);
  }

  // 7. Inject critical full-screen loading overlay styles in <head>, instant overlay at top of <body>,
  //    and progressive CSS/JS payload chunks + bootstrap runner at bottom of <body>
  const loaderHeadStyle = buildOfflineLoaderHeadStyle();
  const loaderOverlayMarkup = buildOfflineLoaderOverlayMarkup('离线完全包 · 单文件免部署');
  const progressivePayloads = buildProgressivePayloadAndRunner(cssPayloads, jsPayloads, {
    variantLabel: '离线完全包 · 单文件免部署',
    jsChunkCount: 8,
  });

  html = html.replace('</head>', () => `    ${loaderHeadStyle}\n  </head>`);
  html = html.replace(/<body([^>]*)>/i, (_match, attrs: string) => `<body${attrs}>\n    ${loaderOverlayMarkup}`);

  // Strip web pre-rendered shell styles/markup in single-file offline build (which uses its own progressive overlay)
  html = html.replace(/<style id=["']tongpin-prerender-shell-style["']>[\s\S]*?<\/style>\s*/gi, '');
  html = html.replace(/<!-- TONGPIN_PRERENDER_SHELL_START -->[\s\S]*?<!-- TONGPIN_PRERENDER_SHELL_END -->/g, '');

  // Ensure the offline seed slot marker exists right after <div id="root"></div>
  if (!html.includes('<!-- TONGPIN_OFFLINE_SEED_SLOT -->')) {
    html = html.replace(
      '<div id="root"></div>',
      () => '<div id="root"></div>\n    <!-- TONGPIN_OFFLINE_SEED_SLOT -->'
    );
  }

  html = html.replace('</body>', () => `    ${progressivePayloads}\n  </body>`);

  // Count total embedded data:image bytes inside the final HTML for size diagnostics
  const embeddedImageMatches = html.match(/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g) ?? [];
  let embeddedDataUriBytes = 0;
  for (const uri of embeddedImageMatches) {
    embeddedDataUriBytes += Buffer.byteLength(uri, 'utf-8');
  }
  if (embeddedDataUriBytes > inlinedAssetBytes) {
    inlinedAssetBytes = embeddedDataUriBytes;
  }

  // Update page title to clearly identify the complete offline single-file build
  html = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    '<title>同频演练室 — 离线完全包（单文件 HTML）</title>'
  );

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, html, 'utf-8');

  const sizeBytes = fs.statSync(outputPath).size;
  const totalInlinedBytes = inlinedCssBytes + inlinedJsBytes + inlinedAssetBytes;
  const effectiveTotalBytes = Math.max(sizeBytes, totalInlinedBytes);
  const exceedsSizeWarning = effectiveTotalBytes > warnThresholdBytes;

  if (exceedsSizeWarning) {
    const totalMb = (effectiveTotalBytes / (1024 * 1024)).toFixed(2);
    const limitMb = (warnThresholdBytes / (1024 * 1024)).toFixed(1);
    const jsMb = (inlinedJsBytes / (1024 * 1024)).toFixed(2);
    const cssKb = (inlinedCssBytes / 1024).toFixed(1);
    const imgMb = (inlinedAssetBytes / (1024 * 1024)).toFixed(2);
    console.warn('');
    console.warn('⚠️  [build-offline 体积警告] 离线单文件内联资源总大小超出安全阈值！');
    console.warn(
      `   当前总大小: ${totalMb} MB（警告阈值: ${limitMb} MB）| JS: ${jsMb} MB, CSS: ${cssKb} KB, 内联图片/图标: ${imgMb} MB`
    );
    console.warn(
      '   建议：传入 imageCompression: { preset: "compact" | "ultra", format: "webp", maxImageKb: 35 }，'
    );
    console.warn(
      '   或使用环境变量 OFFLINE_IMAGE_PRESET=compact OFFLINE_IMAGE_FORMAT=webp npm run build-offline 进一步压缩体积，避免移动端浏览器内存溢出。'
    );
    console.warn('');
  }

  return {
    outputPath,
    sizeBytes,
    inlinedCssCount,
    inlinedJsCount,
    inlinedCssBytes,
    inlinedJsBytes,
    inlinedAssetBytes,
    totalInlinedBytes: effectiveTotalBytes,
    exceedsSizeWarning,
  };
}

function createOfflineInlinePlugin(
  rootDir: string,
  tempBuildDir: string,
  imageCompression?: OfflineImageCompressionOptions
): Plugin {
  const imageUriCache = new Map<string, string>();
  const resolvedCompression = resolveImageCompressionConfig(imageCompression);

  return {
    name: 'tongpin-build-offline-inline',
    apply: 'build',
    resolveId(id) {
      if (id === VIRTUAL_SKILL_ID) return RESOLVED_VIRTUAL_SKILL_ID;
      return null;
    },
    load(id) {
      if (id === RESOLVED_VIRTUAL_SKILL_ID) {
        const docs = loadEmbeddedGoutoujunshiDocs(rootDir);
        return `export const EMBEDDED_SKILL_DOCS = ${JSON.stringify(docs)};`;
      }
      return null;
    },
    transform(code, id) {
      if (id.replace(/\\/g, '/').endsWith('src/data/presets.ts')) {
        const replaced = code.replace(
          /['"]\/src\/assets\/images\/([^'"]+\.jpg)['"]/g,
          (fullMatch, fileName: string) => {
            const absPath = path.resolve(rootDir, 'src/assets/images', fileName);
            if (!fs.existsSync(absPath)) return fullMatch;
            let uri = imageUriCache.get(fileName);
            if (!uri) {
              uri = encodeImageFileAsDataUri(absPath, fileName.includes('hero_'), imageCompression);
              imageUriCache.set(fileName, uri);
            }
            return JSON.stringify(uri);
          }
        );
        return { code: replaced, map: null };
      }
      return null;
    },
    closeBundle(error?: Error) {
      if (error) return;
      const result = buildOfflineSingleHtml({
        rootDir,
        sourceDir: tempBuildDir,
        outputFile: path.join('release', 'tongpin-offline-complete.html'),
        imageCompression,
      });
      // Clean up temporary staging folder after inlining into release/
      fs.rmSync(tempBuildDir, { recursive: true, force: true });

      const sizeMb = (result.sizeBytes / (1024 * 1024)).toFixed(2);
      const assetKb = (result.inlinedAssetBytes / 1024).toFixed(1);
      console.log('');
      console.log('============================================================');
      console.log('  [build-offline] 离线完全包构建完成');
      console.log(`  输出文件: ${path.relative(rootDir, result.outputPath)}`);
      console.log(
        `  文件大小: ${sizeMb} MB (内联 CSS: ${result.inlinedCssCount}, 内联 JS: ${result.inlinedJsCount}, 图片/图标: ${assetKb} KB)`
      );
      console.log(
        `  图片压缩: 预设=${resolvedCompression.preset} | 格式=${resolvedCompression.format} | 抽样=${resolvedCompression.samplingFactor} | 渐进/深度=${resolvedCompression.progressive ? '开' : '关'}`
      );
      console.log('============================================================');
      console.log('');
    },
  };
}

export default defineConfig(({ mode, command }) => {
  const rootDir = import.meta.dirname ?? process.cwd();
  const isOfflineBuild = mode === 'offline' || process.env.BUILD_OFFLINE === 'true';

  if (isOfflineBuild) {
    process.env.NODE_ENV = 'production';
    const tempOfflineDir = path.resolve(rootDir, '.offline-build-tmp');
    const envCompression = readEnvImageCompressionOptions();
    return {
      mode: 'production',
      plugins: [
        react(),
        tailwindcss(),
        createOfflineInlinePlugin(rootDir, tempOfflineDir, envCompression),
      ],
      oxc: {
        jsx: {
          runtime: 'automatic' as const,
          development: false,
          refresh: false,
        },
      },
      define: {
        'process.env.NODE_ENV': JSON.stringify('production'),
      },
      resolve: {
        alias: {
          '@': path.resolve(rootDir, '.'),
        },
      },
      publicDir: false as const,
      build: {
        outDir: tempOfflineDir,
        emptyOutDir: true,
        assetsInlineLimit: 100_000_000,
        cssCodeSplit: false,
        sourcemap: false,
        minify: 'esbuild' as const,
        rollupOptions: {
          input: path.resolve(rootDir, 'src/standalone/iosEntry.tsx'),
          output: {
            format: 'iife' as const,
            name: 'TongpinOfflineCompleteApp',
            inlineDynamicImports: true,
            entryFileNames: 'bundle.js',
            assetFileNames: 'bundle.[ext]',
          },
        },
      },
    };
  }

  if (command === 'build') {
    process.env.NODE_ENV = 'production';
  }

  return {
    ...(command === 'build'
      ? {
          oxc: {
            jsx: {
              runtime: 'automatic' as const,
              development: false,
              refresh: false,
            },
          },
        }
      : {}),
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'offline.html',
          'sw-fallback-guard.js',
        ],
        manifest: {
          id: '/',
          name: '同频演练室 — 异性沟通模拟与复盘平台',
          short_name: '同频演练室',
          description:
            '内置开源狗头军师基础学习包与实时情报引擎的异性沟通模拟演练与复盘平台，支持电脑与手机安装使用。',
          theme_color: '#2554C7',
          background_color: '#F7F8FA',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          lang: 'zh-CN',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff,woff2}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /\/[^/?]+\.[^/]+$/],
          importScripts: ['/sw-fallback-guard.js'],
          runtimeCaching: [
            {
              urlPattern: ({ url, request }) =>
                request.method === 'GET' &&
                url.origin === self.location.origin &&
                /^\/api\/(skill\/catalog|skill\/doc|hobby-kb\/catalog|engine\/status)/.test(
                  url.pathname
                ),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'tongpin-readonly-api-cache',
                networkTimeoutSeconds: 3,
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 7,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: ({ url, request }) =>
                request.method === 'GET' &&
                url.origin === self.location.origin &&
                /\.(?:png|jpe?g|webp|svg|ico)$/i.test(url.pathname),
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'tongpin-media-assets-cache',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
