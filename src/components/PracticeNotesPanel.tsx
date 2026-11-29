import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Edit3,
  MessageSquareQuote,
  NotebookPen,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { PracticeNote, PracticeNoteCategory } from '../types/training';

export interface QuotedMessageDraft {
  speaker: string;
  text: string;
  turnIndex: number;
  suggestedCategory: PracticeNoteCategory;
}

interface PracticeNotesPanelProps {
  notes: PracticeNote[];
  currentTurnCount: number;
  personaName: string;
  quotedDraft: QuotedMessageDraft | null;
  onClearQuotedDraft: () => void;
  onAddNote: (note: Omit<PracticeNote, 'id' | 'createdAt'>) => void;
  onUpdateNote: (id: string, content: string, category: PracticeNoteCategory) => void;
  onDeleteNote: (id: string) => void;
  onClearAllNotes?: () => void;
}

const NOTE_CATEGORIES: {
  id: PracticeNoteCategory;
  placeholder: string;
  accentText: string;
  accentBorder: string;
  accentBg: string;
}[] = [
  {
    id: '个人心得',
    placeholder: '记录此刻的沟通体会、语感发现或值得复用的自然表达...',
    accentText: 'text-[#1D429E]',
    accentBorder: 'border-[#2554C7]',
    accentBg: 'bg-[#EEF3FC]',
  },
  {
    id: '心理预测',
    placeholder: '预判对方此刻的真实情绪、潜台词或下一句可能给出的反应...',
    accentText: 'text-[#047857]',
    accentBorder: 'border-[#10B981]',
    accentBg: 'bg-[#ECFDF5]',
  },
  {
    id: '复盘批注',
    placeholder: '针对某个问题写下批注：哪里容易踩雷、下次可以怎么更松弛地回...',
    accentText: 'text-[#C2410C]',
    accentBorder: 'border-[#EA580C]',
    accentBg: 'bg-[#FFF7ED]',
  },
];

export function getCategoryStyle(category: PracticeNoteCategory): {
  text: string;
  bg: string;
  border: string;
} {
  switch (category) {
    case '心理预测':
      return {
        text: 'text-[#047857]',
        bg: 'bg-[#ECFDF5]',
        border: 'border-[#A7F3D0]',
      };
    case '复盘批注':
      return {
        text: 'text-[#C2410C]',
        bg: 'bg-[#FFF7ED]',
        border: 'border-[#FED7AA]',
      };
    default:
      return {
        text: 'text-[#1D429E]',
        bg: 'bg-[#EEF3FC]',
        border: 'border-[#BFDBFE]',
      };
  }
}

export function PracticeNotesPanel({
  notes,
  currentTurnCount,
  personaName,
  quotedDraft,
  onClearQuotedDraft,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onClearAllNotes,
}: PracticeNotesPanelProps) {
  const [selectedCategory, setSelectedCategory] = useState<PracticeNoteCategory>('个人心得');
  const [draftContent, setDraftContent] = useState('');
  const [filterCategory, setFilterCategory] = useState<'all' | PracticeNoteCategory>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [editingCategory, setEditingCategory] = useState<PracticeNoteCategory>('个人心得');
  const [confirmClearAllOpen, setConfirmClearAllOpen] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!quotedDraft) return;
    setSelectedCategory(quotedDraft.suggestedCategory);
    window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 30);
  }, [quotedDraft]);

  const activeCategoryMeta =
    NOTE_CATEGORIES.find((c) => c.id === selectedCategory) ?? NOTE_CATEGORIES[0];

  const handleSubmitNote = () => {
    const trimmed = draftContent.trim();
    if (!trimmed) return;
    onAddNote({
      category: selectedCategory,
      content: trimmed,
      turnIndex: quotedDraft ? quotedDraft.turnIndex : currentTurnCount,
      linkedMessageText: quotedDraft?.text,
      linkedMessageSpeaker: quotedDraft?.speaker,
    });
    setDraftContent('');
    if (quotedDraft) {
      onClearQuotedDraft();
    }
  };

  const handleStartEdit = (note: PracticeNote) => {
    setEditingId(note.id);
    setEditingContent(note.content);
    setEditingCategory(note.category);
  };

  const handleSaveEdit = (id: string) => {
    const trimmed = editingContent.trim();
    if (!trimmed) return;
    onUpdateNote(id, trimmed, editingCategory);
    setEditingId(null);
    setEditingContent('');
  };

  const filteredNotes =
    filterCategory === 'all'
      ? notes
      : notes.filter((note) => note.category === filterCategory);

  return (
    <div className="space-y-4">
      {/* Note Composer Card */}
      <div className="rounded-lg border border-[#E4E7EC] bg-[#FAFBFD] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#111827] flex items-center gap-1.5">
            <NotebookPen className="w-3.5 h-3.5 text-[#2554C7]" />
            记录本轮思考与批注
          </span>
          <span className="text-[11px] text-[#64748B] font-mono-num">
            {quotedDraft
              ? quotedDraft.turnIndex > 0
                ? `关联第 ${quotedDraft.turnIndex} 轮`
                : '关联开场消息'
              : currentTurnCount > 0
              ? `当前第 ${currentTurnCount} 轮`
              : '开场准备阶段'}
          </span>
        </div>

        {/* Category Selector */}
        <div className="grid grid-cols-3 gap-1.5">
          {NOTE_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-2 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? `${cat.accentBg} ${cat.accentBorder} ${cat.accentText}`
                    : 'bg-white border-[#E4E7EC] text-[#526071] hover:border-[#CBD5E1]'
                }`}
              >
                {cat.id}
              </button>
            );
          })}
        </div>

        {/* Optional Quoted Message Reference */}
        {quotedDraft && (
          <div className="flex items-start justify-between gap-2 p-2.5 rounded-md bg-white border border-[#DBEAFE] text-xs">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1 text-[11px] font-medium text-[#1D429E]">
                <MessageSquareQuote className="w-3 h-3 shrink-0" />
                <span>引用「{quotedDraft.speaker}」的原话</span>
              </div>
              <p className="text-[#475569] line-clamp-2 leading-relaxed">
                “{quotedDraft.text}”
              </p>
            </div>
            <button
              type="button"
              onClick={onClearQuotedDraft}
              className="text-[#94A3B8] hover:text-[#475569] p-0.5 cursor-pointer shrink-0"
              aria-label="取消引用"
              title="取消引用"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <textarea
          ref={textareaRef}
          rows={3}
          value={draftContent}
          onChange={(e) => setDraftContent(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              handleSubmitNote();
            }
          }}
          placeholder={activeCategoryMeta.placeholder}
          className="w-full px-3 py-2 text-xs text-[#111827] bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:border-[#2554C7] resize-none leading-relaxed"
        />

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#64748B]">
            生成复盘报告时将自动关联归档 · Ctrl/⌘+Enter 保存
          </span>
          <button
            type="button"
            onClick={handleSubmitNote}
            disabled={!draftContent.trim()}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] disabled:bg-[#94A3B8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus className="w-3.5 h-3.5" />
            记入笔记
          </button>
        </div>
      </div>

      {/* Saved Notes List Header & Filter */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#111827] font-mono-num">
              本场演练笔记（{notes.length} 条）
            </span>
            {notes.length > 0 && onClearAllNotes && (
              <button
                type="button"
                onClick={() => setConfirmClearAllOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded transition-colors cursor-pointer"
                title="清空本场所有演练笔记"
              >
                <Trash2 className="w-3 h-3" />
                清空笔记
              </button>
            )}
          </div>
          {notes.length > 0 && (
            <div className="flex items-center gap-1 p-0.5 bg-[#F1F5F9] rounded-md">
              {(['all', '个人心得', '心理预测', '复盘批注'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCategory(cat)}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    filterCategory === cat
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#64748B] hover:text-[#111827]'
                  }`}
                >
                  {cat === 'all' ? '全部' : cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {confirmClearAllOpen && notes.length > 0 && onClearAllNotes && (
          <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#991B1B]">确定清空本场全部 {notes.length} 条演练笔记？</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmClearAllOpen(false)}
                className="px-2 py-1 text-[11px] text-[#475569] bg-white border border-[#D0D5DD] rounded cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAllNotes();
                  setConfirmClearAllOpen(false);
                }}
                className="px-2.5 py-1 text-[11px] font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded cursor-pointer"
              >
                确认清空
              </button>
            </div>
          </div>
        )}

        {notes.length === 0 ? (
          <div className="py-8 px-4 rounded-lg border border-dashed border-[#D0D5DD] text-center space-y-1.5">
            <p className="text-xs font-medium text-[#344054]">还没有记录本场演练笔记</p>
            <p className="text-[11px] text-[#64748B] leading-relaxed">
              你可以随时在上方写下对 {personaName} 的心理反馈预判、踩坑批注或灵感心得，也可以点击左侧任意对话下方的「批注」直接引用该句做记录。
            </p>
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#64748B]">
            该分类下暂无笔记，切换「全部」查看。
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredNotes.map((note) => {
              const catStyle = getCategoryStyle(note.category);
              const isEditing = editingId === note.id;
              return (
                <article
                  key={note.id}
                  className="p-3 rounded-lg bg-white border border-[#E4E7EC] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 text-[11px]">
                      <span
                        className={`px-1.5 py-0.5 rounded font-medium border ${catStyle.bg} ${catStyle.border} ${catStyle.text} whitespace-nowrap`}
                      >
                        {note.category}
                      </span>
                      <span className="text-[#64748B] font-mono-num whitespace-nowrap">
                        {note.turnIndex > 0 ? `第 ${note.turnIndex} 轮` : '开场阶段'}
                      </span>
                      <span aria-hidden="true" className="text-[#CBD5E1]">
                        ·
                      </span>
                      <span className="text-[#94A3B8] font-mono-num whitespace-nowrap">
                        {new Date(note.createdAt).toLocaleTimeString('zh-CN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(note)}
                          className="p-1 text-[#94A3B8] hover:text-[#2554C7] rounded cursor-pointer"
                          title="编辑笔记"
                          aria-label="编辑笔记"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNote(note.id)}
                          className="p-1 text-[#94A3B8] hover:text-[#DC2626] rounded cursor-pointer"
                          title="删除笔记"
                          aria-label="删除笔记"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {note.linkedMessageText && (
                    <div className="px-2.5 py-1.5 rounded bg-[#F8FAFC] border border-[#E4E7EC] text-[11px] text-[#526071] leading-relaxed">
                      <span className="font-medium text-[#344054]">
                        引用 {note.linkedMessageSpeaker || '对话'}：
                      </span>
                      “{note.linkedMessageText}”
                    </div>
                  )}

                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        {NOTE_CATEGORIES.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setEditingCategory(c.id)}
                            className={`px-2 py-0.5 text-[11px] font-medium rounded border cursor-pointer ${
                              editingCategory === c.id
                                ? `${c.accentBg} ${c.accentBorder} ${c.accentText}`
                                : 'bg-white border-[#E4E7EC] text-[#64748B]'
                            }`}
                          >
                            {c.id}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        value={editingContent}
                        onChange={(e) => setEditingContent(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-[#FAFBFD] border border-[#2554C7] rounded-md focus:outline-none resize-none leading-relaxed"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1 text-[11px] text-[#526071] hover:text-[#111827] cursor-pointer"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(note.id)}
                          disabled={!editingContent.trim()}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] disabled:bg-[#94A3B8] rounded cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          保存
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#1F2937] leading-relaxed whitespace-pre-wrap">
                      {note.content}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
