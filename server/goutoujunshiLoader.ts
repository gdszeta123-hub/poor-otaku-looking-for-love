import fs from 'fs';
import path from 'path';
import type { SkillDocSummary, TrainingStageId } from '../src/types/training.ts';

const SKILLS_ROOT = path.resolve(process.cwd(), 'skills/goutoujunshi');

function extractTitle(content: string, fallbackName: string): string {
  const lines = content.split('\n');
  for (const line of lines) {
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

function listMarkdownFiles(subDir: string, category: 'knowledge' | 'practical'): SkillDocSummary[] {
  const targetDir = path.join(SKILLS_ROOT, subDir);
  if (!fs.existsSync(targetDir)) {
    return [];
  }
  const entries = fs.readdirSync(targetDir).filter((file) => file.endsWith('.md')).sort();
  return entries.map((fileName) => {
    const fullPath = path.join(targetDir, fileName);
    const content = fs.readFileSync(fullPath, 'utf-8');
    const stat = fs.statSync(fullPath);
    return {
      path: `${subDir}/${fileName}`,
      title: extractTitle(content, fileName),
      category,
      excerpt: extractExcerpt(content),
      sizeBytes: stat.size,
      lineCount: content.split('\n').length,
    };
  });
}

export function getSkillCatalog(): {
  installed: boolean;
  repoSource: string;
  installPath: string;
  docs: SkillDocSummary[];
} {
  const installed = fs.existsSync(path.join(SKILLS_ROOT, 'SKILL.md'));
  if (!installed) {
    return {
      installed: false,
      repoSource: 'shengjidaguai-china/goutoujunshi',
      installPath: 'skills/goutoujunshi',
      docs: [],
    };
  }

  const docs: SkillDocSummary[] = [];
  const corePath = path.join(SKILLS_ROOT, 'SKILL.md');
  const coreContent = fs.readFileSync(corePath, 'utf-8');
  const coreStat = fs.statSync(corePath);
  docs.push({
    path: 'SKILL.md',
    title: '狗头军师核心路由规范 (SKILL.md)',
    category: 'core',
    excerpt: extractExcerpt(coreContent),
    sizeBytes: coreStat.size,
    lineCount: coreContent.split('\n').length,
  });

  docs.push(...listMarkdownFiles('references/practical', 'practical'));
  docs.push(...listMarkdownFiles('references/knowledge', 'knowledge'));

  return {
    installed: true,
    repoSource: 'shengjidaguai-china/goutoujunshi',
    installPath: 'skills/goutoujunshi',
    docs,
  };
}

export function readSkillDoc(relativePath: string): { path: string; title: string; content: string } | null {
  if (!relativePath || relativePath.includes('..') || path.isAbsolute(relativePath)) {
    return null;
  }
  const resolved = path.resolve(SKILLS_ROOT, relativePath);
  if (!resolved.startsWith(SKILLS_ROOT + path.sep) && resolved !== path.join(SKILLS_ROOT, 'SKILL.md')) {
    return null;
  }
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    return null;
  }
  const content = fs.readFileSync(resolved, 'utf-8');
  return {
    path: relativePath,
    title: extractTitle(content, path.basename(relativePath)),
    content,
  };
}

const STAGE_SKILL_ROUTING: Record<TrainingStageId, string[]> = {
  stranger_approach: [
    'SKILL.md',
    'references/knowledge/06-吸引约会与关系启动.md',
    'references/practical/场景感、松弛感与社交校准：从接话到关系推进.md',
    'references/practical/主动表达、第一次见面与自然接触.md',
  ],
  icebreaker: [
    'SKILL.md',
    'references/knowledge/06-吸引约会与关系启动.md',
    'references/practical/实战话术编排器：从一句回复到后续分支.md',
  ],
  shared_interest: [
    'SKILL.md',
    'references/practical/为他人提供情绪价值：温暖且有效的回应指南.md',
    'references/practical/巧妙接话技巧：让沟通更流畅的实用指南.md',
  ],
  playful_spark: [
    'SKILL.md',
    'references/practical/场景感、松弛感与社交校准：从接话到关系推进.md',
    'references/practical/万能夸人的话术技巧：真诚认可的实用指南.md',
  ],
  offline_date: [
    'SKILL.md',
    'references/practical/主动表达、第一次见面与自然接触.md',
    'references/practical/实战话术编排器：从一句回复到后续分支.md',
  ],
  long_term_commitment: [
    'SKILL.md',
    'references/knowledge/07-沟通冲突与修复.md',
    'references/knowledge/11-婚姻家庭与生命周期.md',
  ],
};

export function loadStageSkillContext(
  stageId: TrainingStageId,
  extraDocPaths?: string[]
): { contextText: string; loadedDocTitles: string[] } {
  const defaultPaths = STAGE_SKILL_ROUTING[stageId] ?? STAGE_SKILL_ROUTING.icebreaker;
  const mergedPaths = Array.from(new Set([...defaultPaths, ...(extraDocPaths ?? []).slice(0, 2)]));

  const sections: string[] = [];
  const loadedDocTitles: string[] = [];

  for (const relPath of mergedPaths) {
    const doc = readSkillDoc(relPath);
    if (!doc) continue;
    loadedDocTitles.push(doc.title);
    const trimmed = doc.content.length > 2600 ? `${doc.content.slice(0, 2600)}\n...(已截断保留核心段)` : doc.content;
    sections.push(`=== [goutoujunshi 知识包: ${doc.title} (${relPath})] ===\n${trimmed}`);
  }

  return {
    contextText: sections.join('\n\n'),
    loadedDocTitles,
  };
}

export function loadProfileSkillContext(): string {
  const paths = [
    'SKILL.md',
    'references/knowledge/04-MBTI人格与匹配.md',
    'references/knowledge/06-吸引约会与关系启动.md',
  ];
  const parts: string[] = [];
  for (const p of paths) {
    const doc = readSkillDoc(p);
    if (!doc) continue;
    const trimmed = doc.content.length > 2400 ? `${doc.content.slice(0, 2400)}\n...` : doc.content;
    parts.push(`=== [${doc.title}] ===\n${trimmed}`);
  }
  return parts.join('\n\n');
}
