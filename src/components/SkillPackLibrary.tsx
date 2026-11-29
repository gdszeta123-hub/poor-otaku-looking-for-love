import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight, FileText, Pin, Search } from 'lucide-react';
import type { SkillDocSummary } from '../types/training';

interface SkillPackLibraryProps {
  pinnedSkillPaths: string[];
  onTogglePinSkill: (docPath: string) => void;
  onClearPinnedSkills?: () => void;
}

interface CatalogResponse {
  installed: boolean;
  repoSource: string;
  installPath: string;
  docs: SkillDocSummary[];
}

export function SkillPackLibrary({
  pinnedSkillPaths,
  onTogglePinSkill,
  onClearPinnedSkills,
}: SkillPackLibraryProps) {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<'all' | 'core' | 'practical' | 'knowledge'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>('SKILL.md');
  const [mobilePane, setMobilePane] = useState<'list' | 'reader'>('list');

  const [docContent, setDocContent] = useState<{ path: string; title: string; content: string } | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      setLoadingCatalog(true);
      setCatalogError(null);
      try {
        const res = await fetch('/api/skill/catalog');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || '无法读取 goutoujunshi 知识包目录');
        if (active) {
          setCatalog(data);
        }
      } catch (err) {
        if (active) {
          setCatalogError(err instanceof Error ? err.message : '读取知识包失败');
        }
      } finally {
        if (active) setLoadingCatalog(false);
      }
    }
    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedPath) return;
    let active = true;
    async function loadDoc() {
      setLoadingDoc(true);
      try {
        const res = await fetch(`/api/skill/doc?path=${encodeURIComponent(selectedPath)}`);
        const data = await res.json();
        if (res.ok && active) {
          setDocContent(data);
        }
      } catch {
        // Keep previous state cleanly
      } finally {
        if (active) setLoadingDoc(false);
      }
    }
    loadDoc();
    return () => {
      active = false;
    };
  }, [selectedPath]);

  const filteredDocs = useMemo(() => {
    const docs = catalog?.docs ?? [];
    return docs.filter((doc) => {
      if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          doc.title.toLowerCase().includes(q) ||
          doc.excerpt.toLowerCase().includes(q) ||
          doc.path.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalog, categoryFilter, searchQuery]);

  const categoryLabel = (cat: SkillDocSummary['category']) => {
    if (cat === 'core') return '核心路由';
    if (cat === 'practical') return '实战指南';
    return '底层知识';
  };

  const handleOpenDoc = (docPath: string) => {
    setSelectedPath(docPath);
    setMobilePane('reader');
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8">
      {/* Header Summary — compact on mobile, full editorial on desktop */}
      <div
        className={`flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 lg:gap-4 pb-4 lg:pb-6 border-b border-[#E4E7EC] ${
          mobilePane === 'reader' ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h1 className="text-xl sm:text-3xl font-semibold tracking-tight text-[#111827]">
              狗头军师基础学习包
            </h1>
            {catalog && (
              <span className="lg:hidden text-xs text-[#526071] font-mono-num shrink-0">
                {catalog.docs.length} 篇 · 已注入 {pinnedSkillPaths.length}/2
              </span>
            )}
          </div>
          <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-[#526071] max-w-2xl leading-relaxed">
            <span className="sm:hidden">点击文档阅读原文，可钉选最多 2 篇重点注入演练教练。</span>
            <span className="hidden sm:inline">
              已从公开仓库下载并安装为本地 Skill。平台在每次模拟对话与复盘时按需调用核心规范与对应指南，你也可以随时阅读原文并钉选最多 2 篇文档重点注入当前演练。
            </span>
          </p>
        </div>
        {catalog && (
          <div className="hidden lg:flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526071] font-mono-num">
            <span>仓库：{catalog.repoSource}</span>
            <span aria-hidden="true">·</span>
            <span>目录：{catalog.installPath}</span>
            <span aria-hidden="true">·</span>
            <span>共 {catalog.docs.length} 份文档</span>
            <span aria-hidden="true">·</span>
            <span>已钉选 {pinnedSkillPaths.length} / 2</span>
            {pinnedSkillPaths.length > 0 && onClearPinnedSkills && (
              <button
                type="button"
                onClick={onClearPinnedSkills}
                className="font-sans px-2 py-0.5 text-[11px] font-medium text-[#526071] hover:text-[#DC2626] bg-[#F8FAFC] hover:bg-[#FEF2F2] border border-[#E4E7EC] hover:border-[#FECACA] rounded transition-colors cursor-pointer"
              >
                清空钉选
              </button>
            )}
          </div>
        )}
      </div>

      {catalogError && (
        <div className="mt-4 sm:mt-6 p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-sm text-[#991B1B]">
          {catalogError}
        </div>
      )}

      {/* Two-Pane Skill Reader on Desktop / Native Master-Detail on Mobile */}
      <div className="mt-4 lg:mt-6 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        {/* Left: Search, Filter & Document List */}
        <aside
          className={`lg:col-span-4 bg-white border border-[#E4E7EC] rounded-xl overflow-hidden ${
            mobilePane === 'reader' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="p-3.5 sm:p-4 border-b border-[#E4E7EC] space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索心理学、话术、约会、冲突..."
                className="w-full pl-9 pr-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-base sm:text-sm bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2554C7] focus:bg-white transition-colors"
              />
            </div>

            <div className="grid grid-cols-4 gap-1 p-1 bg-[#F1F5F9] rounded-lg">
              {(
                [
                  { id: 'all', label: '全部' },
                  { id: 'core', label: '核心' },
                  { id: 'practical', label: '实战' },
                  { id: 'knowledge', label: '理论' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    categoryFilter === tab.id
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#526071] hover:text-[#111827]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:max-h-[640px] lg:overflow-y-auto divide-y divide-[#F1F5F9]">
            {loadingCatalog ? (
              <div className="p-6 text-sm text-[#64748B]">正在加载 goutoujunshi 本地 Skill 文档...</div>
            ) : filteredDocs.length === 0 ? (
              <div className="p-6 text-sm text-[#64748B]">未匹配到相关文档，请换一个关键词。</div>
            ) : (
              filteredDocs.map((doc) => {
                const isSelected = selectedPath === doc.path;
                const isPinned = pinnedSkillPaths.includes(doc.path);
                return (
                  <button
                    key={doc.path}
                    type="button"
                    onClick={() => handleOpenDoc(doc.path)}
                    className={`w-full text-left px-4 py-3.5 min-h-[60px] transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected ? 'lg:bg-[#EEF3FC] hover:bg-[#F8FAFC]' : 'hover:bg-[#F8FAFC] active:bg-[#F1F5F9]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-sm font-medium leading-snug ${
                            isSelected ? 'lg:text-[#1D429E] text-[#111827]' : 'text-[#111827]'
                          }`}
                        >
                          {doc.title}
                        </span>
                        {isPinned && (
                          <span className="text-[11px] font-medium text-[#2554C7] shrink-0">
                            已注入
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-[#64748B] font-mono-num">
                        <span>{categoryLabel(doc.category)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{doc.lineCount} 行</span>
                      </div>
                      <p className="mt-1 text-xs text-[#526071] line-clamp-2 leading-relaxed">
                        {doc.excerpt}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0 lg:hidden" />
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right: Markdown Content Viewer */}
        <section
          className={`lg:col-span-8 bg-white border border-[#E4E7EC] rounded-xl lg:min-h-[680px] flex-col ${
            mobilePane === 'reader' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Mobile Back-to-Catalog Bar */}
          <div className="lg:hidden px-3 py-2 border-b border-[#E4E7EC] flex items-center justify-between gap-2 bg-[#FAFBFD] rounded-t-xl">
            <button
              type="button"
              onClick={() => setMobilePane('list')}
              className="inline-flex items-center gap-1 px-2 py-2 min-h-[44px] text-sm font-medium text-[#2554C7] active:bg-[#EEF3FC] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              返回目录
            </button>

            {selectedPath && selectedPath !== 'SKILL.md' && (
              <button
                type="button"
                onClick={() => onTogglePinSkill(selectedPath)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  pinnedSkillPaths.includes(selectedPath)
                    ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                    : 'bg-white border-[#D0D5DD] text-[#344054]'
                }`}
              >
                {pinnedSkillPaths.includes(selectedPath) ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    已注入教练
                  </>
                ) : (
                  <>
                    <Pin className="w-3.5 h-3.5" />
                    注入教练
                  </>
                )}
              </button>
            )}
          </div>

          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate font-mono-num">{selectedPath}</span>
              </div>
              <h2 className="mt-1 text-base sm:text-lg font-semibold text-[#111827] leading-snug">
                {docContent?.title || '选择左侧文档阅读'}
              </h2>
            </div>

            {selectedPath && selectedPath !== 'SKILL.md' && (
              <button
                type="button"
                onClick={() => onTogglePinSkill(selectedPath)}
                className={`hidden lg:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  pinnedSkillPaths.includes(selectedPath)
                    ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                    : 'bg-white border-[#D0D5DD] text-[#344054] hover:bg-[#F9FAFB]'
                }`}
              >
                {pinnedSkillPaths.includes(selectedPath) ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    已重点注入演练教练
                  </>
                ) : (
                  <>
                    <Pin className="w-3.5 h-3.5" />
                    重点注入演练教练
                  </>
                )}
              </button>
            )}
          </div>

          <div className="p-4 sm:p-8 flex-1 lg:overflow-y-auto lg:max-h-[680px]">
            {loadingDoc ? (
              <div className="text-sm text-[#64748B]">正在读取文档内容...</div>
            ) : docContent ? (
              <article className="space-y-3 text-sm text-[#1F2937] leading-7 break-words">
                {docContent.content.split('\n').map((line, index) => {
                  const trimmed = line.trim();
                  if (!trimmed || trimmed === '---') {
                    return <div key={index} className="h-1" />;
                  }
                  if (trimmed.startsWith('# ')) {
                    return (
                      <h2 key={index} className="text-lg sm:text-xl font-semibold text-[#111827] pt-2 pb-1 border-b border-[#F1F5F9]">
                        {trimmed.replace(/^#\s+/, '')}
                      </h2>
                    );
                  }
                  if (trimmed.startsWith('## ')) {
                    return (
                      <h3 key={index} className="text-base font-semibold text-[#111827] pt-4">
                        {trimmed.replace(/^##\s+/, '')}
                      </h3>
                    );
                  }
                  if (trimmed.startsWith('### ')) {
                    return (
                      <h4 key={index} className="text-sm font-semibold text-[#1D429E] pt-2">
                        {trimmed.replace(/^###\s+/, '')}
                      </h4>
                    );
                  }
                  if (trimmed.startsWith('> ')) {
                    return (
                      <p
                        key={index}
                        className="px-3.5 sm:px-4 py-2.5 bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg text-sm text-[#334155]"
                      >
                        {trimmed.replace(/^>\s+/, '')}
                      </p>
                    );
                  }
                  if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                    return (
                      <div key={index} className="flex items-start gap-2.5 pl-1">
                        <span className="text-[#64748B] select-none">•</span>
                        <span>{trimmed.replace(/^[-*]\s+/, '')}</span>
                      </div>
                    );
                  }
                  if (trimmed.startsWith('|')) {
                    return (
                      <div key={index} className="font-mono-num text-xs text-[#475569] bg-[#F8FAFC] px-3 py-1 rounded overflow-x-auto">
                        {trimmed}
                      </div>
                    );
                  }
                  return <p key={index}>{trimmed}</p>;
                })}
              </article>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center text-[#64748B]">
                <FileText className="w-8 h-8 mb-3 text-[#94A3B8]" />
                <p className="text-sm">请从左侧选择一篇 goutoujunshi 学习包文档</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
