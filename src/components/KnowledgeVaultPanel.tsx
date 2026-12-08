import React, { useMemo, useRef, useState } from 'react';
import { BookOpen, Plus, Search, Trash2, Upload } from 'lucide-react';
import type { VaultNote } from '../types/jarvis';

interface KnowledgeVaultPanelProps {
  notes: VaultNote[];
  cachedQACount: number;
  initialSearch?: string;
  onSaveNote: (note: VaultNote) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onClearQACache: () => Promise<void>;
}

const ACADEMIC_SUBJECTS = [
  'All',
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Geography',
  'History',
  'Computer Science',
] as const;

export const KnowledgeVaultPanel: React.FC<KnowledgeVaultPanelProps> = ({
  notes,
  cachedQACount,
  initialSearch,
  onSaveNote,
  onDeleteNote,
  onClearQACache,
}) => {
  const [searchQuery, setSearchQuery] = useState(initialSearch ?? '');
  const [subjectFilter, setSubjectFilter] = useState<string>('All');
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Mathematics');
  const [content, setContent] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (typeof initialSearch === 'string') {
      setSearchQuery(initialSearch);
    }
  }, [initialSearch]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      const matchesSubject =
        subjectFilter === 'All' ||
        n.category.toLowerCase() === subjectFilter.toLowerCase();
      if (!matchesSubject) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
      );
    });
  }, [notes, searchQuery, subjectFilter]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    await onSaveNote({
      id: `vault-${Date.now()}`,
      title: title.trim(),
      category: category.trim() || 'General',
      content: content.trim(),
      updatedAt: Date.now(),
    });
    setTitle('');
    setCategory('Mathematics');
    setContent('');
    setIsAdding(false);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const baseTitle = file.name.replace(/\.[^.]+$/, '');
    await onSaveNote({
      id: `vault-${Date.now()}`,
      title: baseTitle,
      category: 'Imported Document',
      content: text.slice(0, 20000),
      updatedAt: Date.now(),
    });
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-8 space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--j-border)] pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100 text-balance">
            Academic &amp; Personal Knowledge Vault
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Includes bundled offline notes for Mathematics, Physics, Chemistry, Biology, Geography, History, and Computer Science—plus your own notes. TRAVIS’s Offline Core and Local Neural Brain use these automatically for step-by-step tutoring.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.json,.csv"
            onChange={handleFileImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 rounded-lg border border-[var(--j-border)] bg-[var(--j-surface)] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Text File
          </button>
          <button
            type="button"
            onClick={() => setIsAdding((prev) => !prev)}
            className="flex items-center gap-2 rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Note
          </button>
        </div>
      </div>

      {isAdding && (
        <form
          onSubmit={handleAddNote}
          className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="vault-title" className="block text-xs font-medium text-slate-300">
                Title
              </label>
              <input
                id="vault-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Organic Chemistry Reactions or Calculus Integrals"
                className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[var(--j-accent)] focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="vault-category" className="block text-xs font-medium text-slate-300">
                Subject / Category
              </label>
              <input
                id="vault-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Mathematics"
                className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[var(--j-accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="vault-content" className="block text-xs font-medium text-slate-300">
              Knowledge Content
            </label>
            <textarea
              id="vault-content"
              required
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write formulas, definitions, study summaries, or notes TRAVIS should tutor from offline..."
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[var(--j-accent)] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="rounded-lg border border-[var(--j-border)] px-4 py-2 text-xs font-medium text-slate-300 hover:bg-[var(--j-surface-hover)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors cursor-pointer"
            >
              Save to Vault
            </button>
          </div>
        </form>
      )}

      {/* Search, Subject Tabs & Cache Row */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search academic & personal vault..."
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-surface)] pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[var(--j-accent)] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400 tabular-nums">
            <span>{notes.length} vault entries</span>
            <span aria-hidden="true">·</span>
            <span>{cachedQACount} cached cloud answers</span>
            {cachedQACount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onClearQACache}
                  className="text-slate-300 hover:text-rose-400 underline underline-offset-4 cursor-pointer"
                >
                  Clear Q&amp;A cache
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--j-border)] pb-3">
          {ACADEMIC_SUBJECTS.map((subj) => {
            const active = subjectFilter === subj;
            return (
              <button
                key={subj}
                type="button"
                onClick={() => setSubjectFilter(subj)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)]'
                    : 'border border-[var(--j-border)] bg-[var(--j-surface)] text-slate-300 hover:bg-[var(--j-surface-hover)]'
                }`}
              >
                {subj}
              </button>
            );
          })}
        </div>
      </div>

      {/* Notes List */}
      {filteredNotes.length === 0 ? (
        <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-10 text-center space-y-3">
          <BookOpen className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm font-medium text-slate-200">
            {searchQuery ? 'No matching notes found' : 'Your Knowledge Vault is empty'}
          </p>
          <p className="text-xs text-slate-400">
            Add personal guides, project specs, or import `.txt` / `.md` files for offline retrieval.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredNotes.map((note) => (
            <div
              key={note.id}
              className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <h3 className="text-sm font-semibold text-slate-100 truncate">
                      {note.title}
                    </h3>
                    <div className="text-xs text-slate-400">
                      {note.category} · Updated {new Date(note.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    aria-label={`Delete ${note.title}`}
                    className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-slate-300 line-clamp-4 whitespace-pre-wrap">
                  {note.content}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
