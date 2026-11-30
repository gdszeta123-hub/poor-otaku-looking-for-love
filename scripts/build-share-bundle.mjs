import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const OUT_DIR = path.resolve(ROOT, 'release', 'tongpin-clean-bundle');

const INCLUDE_ENTRIES = [
  'index.html',
  'metadata.json',
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'vite.ios.config.ts',
  'server.ts',
  'README.md',
  '.gitignore',
  '.env.example',
  'start-windows.bat',
  'start-macos-linux.command',
  'ios-offline',
  'src',
  'server',
  'skills',
  'public',
  'scripts',
];

const EXCLUDE_SEGMENTS = new Set([
  'node_modules',
  'dist',
  'dev-dist',
  '.offline-build-tmp',
  'release',
  '.git',
  '.aistudio',
  '.node',
  'aistudio',
  '.DS_Store',
  'Thumbs.db',
]);

const SECRET_PATTERNS = [
  { name: 'Google API Key', regex: /AIza[0-9A-Za-z_-]{35}/ },
  { name: 'Anthropic API Key', regex: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/ },
  { name: 'OpenAI/DeepSeek Secret Key', regex: /\bsk-[A-Za-z0-9_-]{24,}\b/ },
  { name: 'GitHub PAT', regex: /\bghp_[A-Za-z0-9]{30,}\b/ },
  { name: 'Preview Workspace URL', regex: /https?:\/\/ais-(?:dev|pre)-[a-z0-9-]+\.[a-z0-9.-]+/i },
  { name: 'Personal Email Address', regex: /\b[A-Za-z0-9._%+-]+@(?:gmail|qq|163|126|outlook|hotmail|icloud)\.com\b/i },
];

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.json',
  '.md',
  '.html',
  '.css',
  '.yaml',
  '.yml',
  '.bat',
  '.command',
  '.example',
]);

let copiedFileCount = 0;
const findings = [];

function shouldExclude(entryName, relPath) {
  if (EXCLUDE_SEGMENTS.has(entryName)) return true;
  if (entryName.startsWith('.env') && entryName !== '.env.example') return true;
  if (entryName.endsWith('.log')) return true;
  if (relPath.startsWith(path.join('public', 'assets', 'aistudio'))) return true;
  return false;
}

function scanTextFile(absPath, relPath) {
  const ext = path.extname(absPath).toLowerCase();
  if (!TEXT_EXTENSIONS.has(ext)) return;
  const content = fs.readFileSync(absPath, 'utf8');
  for (const rule of SECRET_PATTERNS) {
    if (rule.regex.test(content)) {
      findings.push({ relPath, rule: rule.name });
    }
  }
}

function copyRecursive(srcAbs, destAbs, relPath) {
  const stat = fs.statSync(srcAbs);
  if (stat.isDirectory()) {
    fs.mkdirSync(destAbs, { recursive: true });
    for (const entry of fs.readdirSync(srcAbs)) {
      const nextRel = relPath ? path.join(relPath, entry) : entry;
      if (shouldExclude(entry, nextRel)) continue;
      copyRecursive(path.join(srcAbs, entry), path.join(destAbs, entry), nextRel);
    }
    return;
  }

  fs.mkdirSync(path.dirname(destAbs), { recursive: true });
  fs.copyFileSync(srcAbs, destAbs);
  if (relPath === 'start-macos-linux.command') {
    fs.chmodSync(destAbs, 0o755);
  }
  copiedFileCount += 1;
  scanTextFile(destAbs, relPath);
}

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

for (const entry of INCLUDE_ENTRIES) {
  const srcAbs = path.join(ROOT, entry);
  if (!fs.existsSync(srcAbs)) continue;
  copyRecursive(srcAbs, path.join(OUT_DIR, entry), entry);
}

if (findings.length > 0) {
  console.error('[安全与隐私校验失败] 检测到疑似敏感信息，已中止打包：');
  for (const item of findings) {
    console.error(`  - ${item.relPath}: ${item.rule}`);
  }
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  process.exit(1);
}

console.log('');
console.log('============================================================');
console.log('  同频演练室 · 发布包构建完成');
console.log(`  输出目录: ${path.relative(ROOT, OUT_DIR)}`);
console.log(`  文件数量: ${copiedFileCount} 个`);
console.log('  安全校验: 已通过（无密钥、无本地临时文件与个人隐私信息）');
console.log('============================================================');
console.log('');
