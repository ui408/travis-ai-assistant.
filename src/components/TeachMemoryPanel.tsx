import React, { useState } from 'react';
import { Brain, Check, Edit3, Plus, Trash2 } from 'lucide-react';
import type { TaughtMemory } from '../types/jarvis';

interface TeachMemoryPanelProps {
  memories: TaughtMemory[];
  onSaveMemory: (memory: TaughtMemory) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
}

export const TeachMemoryPanel: React.FC<TeachMemoryPanelProps> = ({
  memories,
  onSaveMemory,
  onDeleteMemory,
}) => {
  const [trigger, setTrigger] = useState('');
  const [correction, setCorrection] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trigger.trim() || !correction.trim()) return;

    const item: TaughtMemory = {
      id: editingId ?? `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      trigger: trigger.trim(),
      correction: correction.trim(),
      updatedAt: Date.now(),
    };
    await onSaveMemory(item);
    setTrigger('');
    setCorrection('');
    setEditingId(null);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-8 space-y-6">
      <div className="border-b border-[var(--j-border)] pb-5">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-100">
          Teach & Correct · Permanent Memory
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Teach TRAVIS personal facts, preferences, or corrections. Permanent Memory overrides default answers instantly (&lt;1 ms) in both offline and cloud modes.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Brain className="w-4 h-4 text-[var(--j-accent)]" />
            {editingId ? 'Update Taught Fact' : 'Teach New Fact or Correction'}
          </div>
          {savedToast && (
            <span className="flex items-center gap-1 text-xs font-medium text-emerald-400">
              <Check className="w-3.5 h-3.5" />
              Saved permanently
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Question / Topic Trigger
            </label>
            <input
              type="text"
              value={trigger}
              onChange={(e) => setTrigger(e.target.value)}
              placeholder="e.g. What is my Wi-Fi password / My home city"
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[var(--j-accent)]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Exact Fact / Corrected Answer
            </label>
            <input
              type="text"
              value={correction}
              onChange={(e) => setCorrection(e.target.value)}
              placeholder="e.g. Dar es Salaam, Tanzania"
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[var(--j-accent)]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            Chat tip: type <code className="text-slate-300">Remember that my server IP is 192.168.1.50</code> anytime.
          </span>
          <div className="flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setTrigger('');
                  setCorrection('');
                }}
                className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={!trigger.trim() || !correction.trim()}
              className="flex items-center gap-1.5 rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {editingId ? 'Save Update' : 'Teach TRAVIS'}
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-2.5">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Stored Permanent Rules ({memories.length})
        </div>

        {memories.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--j-border)] bg-[var(--j-surface)] p-8 text-center text-sm text-slate-400">
            No custom corrections saved yet. Teach TRAVIS above or click <strong>Correct / Teach</strong> under any reply.
          </div>
        ) : (
          <div className="space-y-2">
            {memories.map((mem) => (
              <div
                key={mem.id}
                className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-4 flex items-start justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-medium text-[var(--j-accent-text)]">
                    Trigger: {mem.trigger}
                  </div>
                  <div className="text-sm text-slate-100 break-words">
                    {mem.correction}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Updated {new Date(mem.updatedAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(mem.id);
                      setTrigger(mem.trigger);
                      setCorrection(mem.correction);
                    }}
                    aria-label="Edit memory"
                    className="p-1.5 rounded-md border border-[var(--j-border)] bg-[var(--j-input)] text-slate-300 hover:text-white cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteMemory(mem.id)}
                    aria-label="Delete memory"
                    className="p-1.5 rounded-md border border-[var(--j-border)] bg-[var(--j-input)] text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
