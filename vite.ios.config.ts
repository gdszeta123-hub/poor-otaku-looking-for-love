import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import {
  buildOfflineLoaderHeadStyle,
  buildOfflineLoaderOverlayMarkup,
  buildProgressivePayloadAndRunner,
} from './scripts/offlineLoadingShell.ts';

const VIRTUAL_SKILL_ID = 'virtual:embedded-goutoujunshi';
const RESOLVED_VIRTUAL_SKILL_ID = '\0' + VIRTUAL_SKILL_ID;

function extractTitle(content: string, fallbackName: string): string {
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('# ')) {
      return trimmed.replace(/^#\s+/, '').trim();
    }
  }
  return fallbackName.replace(/\.md$/i, '');
}

function extractExcerpt(content: string): string {
  const stripped = content
    .replace(/^---[\s\S]*?---\s*/, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#') && !line.startsWith('|') && !line.startsWith('```'));
  const joined = stripped.slice(0, 3).join(' ');
  return joined.length > 140 ? `${joined.slice(0, 140)}…` : joined;
}

function readAllGoutoujunshiDocs(rootDir: string) {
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
      excerpt: extractExcerpt(content),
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
        title: extractTitle(content, fileName),
        category,
        excerpt: extractExcerpt(content),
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

function encodeImageAsOptimizedDataUri(absImagePath: string, isHero: boolean): string {
  const tmpFile = path.join(os.tmpdir(), `tongpin-ios-img-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`);
  try {
    const resizeSpec = isHero ? '900x900>' : '280x280>';
    execFileSync('convert', [absImagePath, '-resize', resizeSpec, '-strip', '-quality', isHero ? '76' : '74', tmpFile], {
      stdio: 'ignore',
    });
    const optimized = fs.readFileSync(tmpFile);
    return `data:image/jpeg;base64,${optimized.toString('base64')}`;
  } catch {
    // Fallback if ImageMagick `convert` is not installed on builder machine
    const raw = fs.readFileSync(absImagePath);
    return `data:image/jpeg;base64,${raw.toString('base64')}`;
  } finally {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // Ignore temp cleanup failure
    }
  }
}

function iosSingleFilePlugin(rootDir: string): Plugin {
  const imageDataUriCache = new Map<string, string>();

  return {
    name: 'tongpin-ios-single-file',
    resolveId(id) {
      if (id === VIRTUAL_SKILL_ID) {
        return RESOLVED_VIRTUAL_SKILL_ID;
      }
      return null;
    },
    load(id) {
      if (id === RESOLVED_VIRTUAL_SKILL_ID) {
        const docs = readAllGoutoujunshiDocs(rootDir);
        return `export const EMBEDDED_SKILL_DOCS = ${JSON.stringify(docs)};`;
      }
      return null;
    },
    transform(code, id) {
      // Inline /src/assets/images/*.jpg references in presets.ts as compact data URIs
      if (id.replace(/\\/g, '/').endsWith('src/data/presets.ts')) {
        const replaced = code.replace(/['"]\/src\/assets\/images\/([^'"]+\.jpg)['"]/g, (fullMatch, fileName: string) => {
          const absPath = path.resolve(rootDir, 'src/assets/images', fileName);
          if (!fs.existsSync(absPath)) return fullMatch;
          let uri = imageDataUriCache.get(fileName);
          if (!uri) {
            uri = encodeImageAsOptimizedDataUri(absPath, fileName.includes('hero_'));
            imageDataUriCache.set(fileName, uri);
          }
          return JSON.stringify(uri);
        });
        return { code: replaced, map: null };
      }
      return null;
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
      let jsCode = '';
      let cssCode = '';

      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (chunk.type === 'chunk' && chunk.isEntry) {
          jsCode += chunk.code;
          delete bundle[fileName];
        } else if (chunk.type === 'asset' && fileName.endsWith('.css')) {
          cssCode += typeof chunk.source === 'string' ? chunk.source : Buffer.from(chunk.source).toString('utf-8');
          delete bundle[fileName];
        } else if (fileName.endsWith('.html')) {
          delete bundle[fileName];
        }
      }

      if (/\bjsxDEV\b/.test(jsCode)) {
        throw new Error(
          '[tongpin-ios-single-file] 检测到开发态 jsxDEV 调用，请确认以生产模式构建（NODE_ENV=production）！'
        );
      }

      // Inline SVG icon as data URI
      let faviconHref = '';
      const iconPath = path.resolve(rootDir, 'public/icon.svg');
      if (fs.existsSync(iconPath)) {
        const svgBase64 = fs.readFileSync(iconPath).toString('base64');
        faviconHref = `data:image/svg+xml;base64,${svgBase64}`;
      }

      const loaderHeadStyle = buildOfflineLoaderHeadStyle();
      const loaderOverlayMarkup = buildOfflineLoaderOverlayMarkup('iOS 单文件离线包');
      const progressivePayloads = buildProgressivePayloadAndRunner(
        cssCode
          ? [{ name: 'bundle.css', content: cssCode, bytes: Buffer.byteLength(cssCode, 'utf-8') }]
          : [],
        jsCode
          ? [
              {
                name: 'bundle.js',
                content: jsCode,
                bytes: Buffer.byteLength(jsCode, 'utf-8'),
                isModule: false,
              },
            ]
          : [],
        { variantLabel: 'iOS 单文件离线包', jsChunkCount: 8 }
      );

      const finalHtml = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#2554C7" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="同频演练室" />
    ${faviconHref ? `<link rel="icon" type="image/svg+xml" href="${faviconHref}" />` : ''}
    <title>同频演练室（iOS 单文件离线包）</title>
    ${loaderHeadStyle}
  </head>
  <body class="bg-[#F7F8FA] text-[#111827] antialiased selection:bg-[#2554C7]/15 selection:text-[#1D429E]">
    ${loaderOverlayMarkup}
    <div id="root"></div>
    <!-- TONGPIN_OFFLINE_SEED_SLOT -->
    ${progressivePayloads}
  </body>
</html>
`;

      this.emitFile({
        type: 'asset',
        fileName: 'tongpin-ios-offline.html',
        source: finalHtml,
      });
      },
    },
  };
}

export default defineConfig(() => {
  process.env.NODE_ENV = 'production';
  const rootDir = import.meta.dirname ?? process.cwd();
  return {
    mode: 'production',
    plugins: [react(), tailwindcss(), iosSingleFilePlugin(rootDir)],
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
      outDir: path.resolve(rootDir, 'ios-offline'),
      emptyOutDir: false,
      assetsInlineLimit: 100_000_000,
      cssCodeSplit: false,
      sourcemap: false,
      minify: 'esbuild' as const,
      rollupOptions: {
        input: path.resolve(rootDir, 'src/standalone/iosEntry.tsx'),
        output: {
          format: 'iife' as const,
          name: 'TongpinIosOfflineApp',
          inlineDynamicImports: true,
          entryFileNames: 'bundle.js',
          assetFileNames: 'bundle.[ext]',
        },
      },
    },
  };
});
