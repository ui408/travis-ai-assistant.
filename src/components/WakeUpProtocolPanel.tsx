import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  Clock,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  ReminderCategory,
  ReminderRepeat,
  SmartReminder,
  VaultNote,
} from '../types/jarvis';
import {
  buildOfflineBriefingMarkdown,
  formatReminderDue,
  parseNaturalReminder,
} from '../lib/reminders';
import { MarkdownText } from './MarkdownText';

interface WakeUpProtocolPanelProps {
  userName: string;
  reminders: SmartReminder[];
  vaultNotes: VaultNote[];
  isOnline: boolean;
  offlineMode: boolean;
  isSpeaking: boolean;
  onAddReminder: (reminder: SmartReminder) => Promise<void>;
  onToggleComplete: (reminder: SmartReminder) => Promise<void>;
  onSnoozeReminder: (reminder: SmartReminder, minutes: number) => Promise<void>;
  onDeleteReminder: (id: string) => Promise<void>;
  onSpeak: (text: string) => void;
  onStopSpeaking: () => void;
}

const CATEGORIES: Array<{ id: ReminderCategory; label: string }> = [
  { id: 'focus', label: 'Focus' },
  { id: 'routine', label: 'Routine' },
  { id: 'meeting', label: 'Meeting' },
  { id: 'health', label: 'Health' },
  { id: 'errand', label: 'Errand' },
];

export const WakeUpProtocolPanel: React.FC<WakeUpProtocolPanelProps> = ({
  userName,
  reminders,
  vaultNotes,
  isOnline,
  offlineMode,
  isSpeaking,
  onAddReminder,
  onToggleComplete,
  onSnoozeReminder,
  onDeleteReminder,
  onSpeak,
  onStopSpeaking,
}) => {
  const [quickInput, setQuickInput] = useState('');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customDateTime, setCustomDateTime] = useState(() => {
    const d = new Date(Date.now() + 3_600_000);
    d.setMinutes(0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [customCategory, setCustomCategory] = useState<ReminderCategory>('focus');
  const [customRepeat, setCustomRepeat] = useState<ReminderRepeat>('none');
  const [filter, setFilter] = useState<'upcoming' | 'today' | 'completed'>('upcoming');

  const [briefingText, setBriefingText] = useState<string>(() =>
    buildOfflineBriefingMarkdown({ userName, reminders, vaultNotes })
  );
  const [isGeneratingBriefing, setIsGeneratingBriefing] = useState(false);
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const nowMs = Date.now();
  const pendingCount = reminders.filter((r) => !r.completed).length;
  const overdueCount = reminders.filter((r) => !r.completed && r.dueAt < nowMs).length;

  const filteredReminders = useMemo(() => {
    return reminders
      .filter((r) => {
        if (filter === 'completed') return r.completed;
        if (r.completed) return false;
        if (filter === 'today') {
          return formatReminderDue(r.dueAt, nowMs).isDueToday || r.dueAt < nowMs;
        }
        return true;
      })
      .sort((a, b) => a.dueAt - b.dueAt);
  }, [reminders, filter, nowMs]);

  const handleRequestNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
  };

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = quickInput.trim();
    if (!raw) return;
    const parsed = parseNaturalReminder(raw);
    await onAddReminder({
      id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: parsed.title,
      dueAt: parsed.dueAt,
      category: parsed.category,
      repeat: parsed.repeat,
      completed: false,
      createdAt: Date.now(),
    });
    setQuickInput('');
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    const dueMs = new Date(customDateTime).getTime();
    await onAddReminder({
      id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: customTitle.trim(),
      dueAt: Number.isNaN(dueMs) ? Date.now() + 3_600_000 : dueMs,
      category: customCategory,
      repeat: customRepeat,
      completed: false,
      createdAt: Date.now(),
    });
    setCustomTitle('');
    setShowCustomForm(false);
  };

  const handleLoadRoutinePreset = async () => {
    const base = new Date();
    const mkTime = (hours: number, mins: number) => {
      const d = new Date(base);
      d.setHours(hours, mins, 0, 0);
      if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
      return d.getTime();
    };
    const presets: SmartReminder[] = [
      {
        id: `rem-preset-1-${Date.now()}`,
        title: 'Morning hydration & priority review',
        dueAt: mkTime(8, 0),
        category: 'routine',
        repeat: 'daily',
        completed: false,
        createdAt: Date.now(),
      },
      {
        id: `rem-preset-2-${Date.now() + 1}`,
        title: 'Deep work focus block (no distractions)',
        dueAt: mkTime(9, 30),
        category: 'focus',
        repeat: 'weekdays',
        completed: false,
        createdAt: Date.now() + 1,
      },
      {
        id: `rem-preset-3-${Date.now() + 2}`,
        title: 'Afternoon stretch & posture check',
        dueAt: mkTime(15, 0),
        category: 'health',
        repeat: 'daily',
        completed: false,
        createdAt: Date.now() + 2,
      },
    ];
    for (const p of presets) {
      await onAddReminder(p);
    }
  };

  const handleRunWakeUpProtocol = async (speakAfter = true) => {
    setIsGeneratingBriefing(true);
    const localBriefing = buildOfflineBriefingMarkdown({ userName, reminders, vaultNotes });

    if (!isOnline || offlineMode) {
      setBriefingText(localBriefing);
      setIsGeneratingBriefing(false);
      if (speakAfter) onSpeak(localBriefing);
      return;
    }

    try {
      const pendingList = reminders
        .filter((r) => !r.completed)
        .sort((a, b) => a.dueAt - b.dueAt)
        .slice(0, 8)
        .map((r) => `- ${r.title} (${formatReminderDue(r.dueAt).label}, repeat: ${r.repeat})`)
        .join('\n');

      const vaultSummary = vaultNotes
        .slice(0, 4)
        .map((n) => `[${n.title}]: ${n.content.slice(0, 180)}`)
        .join('\n');

      const now = new Date();
      const prompt = [
        `Execute the Wake-Up Protocol proactive daily briefing for ${userName || 'Sir'}.`,
        `Current local date & time: ${now.toLocaleString()}.`,
        pendingList ? `Active Smart Reminders:\n${pendingList}` : 'No pending reminders right now.',
        vaultSummary ? `Recent Knowledge Vault notes:\n${vaultSummary}` : '',
        `Deliver a crisp, encouraging, actionable 4–6 sentence executive briefing highlighting top priorities, any overdue/upcoming reminders, and one practical focus recommendation.`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const res = await fetch('/api/jarvis/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: prompt, userName }),
      });

      if (!res.ok || !res.body) {
        throw new Error('Cloud briefing unavailable');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data: ')) continue;
          try {
            const evt = JSON.parse(trimmed.slice(6)) as { delta?: string; error?: string };
            if (evt.error) throw new Error(evt.error);
            if (evt.delta) {
              fullText += evt.delta;
              setBriefingText(fullText);
            }
          } catch (err) {
            if (err instanceof Error && err.message !== 'Unexpected end of JSON input') {
              throw err;
            }
          }
        }
      }

      const finalOutput = fullText.trim() || localBriefing;
      setBriefingText(finalOutput);
      if (speakAfter) onSpeak(finalOutput);
    } catch {
      setBriefingText(localBriefing);
      if (speakAfter) onSpeak(localBriefing);
    } finally {
      setIsGeneratingBriefing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-8 space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--j-border)] pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100 text-balance">
            Proactive Daily Briefing &amp; Smart Reminders (Wake-Up Protocol)
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Schedule natural-language reminders with recurring rules, receive proactive alerts, and run a spoken Wake-Up Protocol briefing anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void handleRequestNotifications()}
              className="flex items-center gap-2 rounded-lg border border-[var(--j-border)] bg-[var(--j-surface)] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              Enable Alerts
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleRunWakeUpProtocol(true)}
            disabled={isGeneratingBriefing}
            className="flex items-center gap-2 rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Sun className="w-3.5 h-3.5" />
            {isGeneratingBriefing ? 'Preparing Briefing...' : 'Run Wake-Up Protocol'}
          </button>
        </div>
      </div>

      {/* Wake-Up Briefing Card */}
      <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--j-border)] pb-3">
          <div className="flex items-center gap-3 text-xs text-slate-400 tabular-nums">
            <span className="font-semibold text-sm text-slate-100">Daily Executive Briefing</span>
            <span aria-hidden="true">·</span>
            <span>{pendingCount} active</span>
            {overdueCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400">{overdueCount} overdue</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => (isSpeaking ? onStopSpeaking() : onSpeak(briefingText))}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] transition-colors cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-[var(--j-accent)]" />
            {isSpeaking ? 'Stop Voice' : 'Speak Briefing'}
          </button>
        </div>

        <MarkdownText content={briefingText} />
      </div>

      {/* Quick Natural-Language Reminder Bar + Custom Scheduler */}
      <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-4">
        <form onSubmit={(e) => void handleQuickSubmit(e)} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder='Try "Drink water in 20 minutes", "Team sync tomorrow at 9:30 am", or "Review goals at 8am daily"'
            className="flex-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[var(--j-accent)] focus:outline-none"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowCustomForm((prev) => !prev)}
              className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
            >
              {showCustomForm ? 'Hide Schedule' : 'Custom Time'}
            </button>
            <button
              type="submit"
              disabled={!quickInput.trim()}
              className="flex items-center gap-1.5 rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors disabled:opacity-45 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Reminder
            </button>
          </div>
        </form>

        {showCustomForm && (
          <form
            onSubmit={(e) => void handleCustomSubmit(e)}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3 border-t border-[var(--j-border)] pt-4"
          >
            <input
              type="text"
              required
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Reminder title..."
              className="sm:col-span-2 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[var(--j-accent)] focus:outline-none"
            />
            <input
              type="datetime-local"
              value={customDateTime}
              onChange={(e) => setCustomDateTime(e.target.value)}
              className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 focus:border-[var(--j-accent)] focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <select
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as ReminderCategory)}
                className="flex-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-2 text-xs text-slate-100 focus:border-[var(--j-accent)] focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={customRepeat}
                onChange={(e) => setCustomRepeat(e.target.value as ReminderRepeat)}
                className="flex-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-2 text-xs text-slate-100 focus:border-[var(--j-accent)] focus:outline-none"
              >
                <option value="none">Once</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
              </select>
              <button
                type="submit"
                className="rounded-lg bg-[var(--j-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Reminders List */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-1">
            {(
              [
                { id: 'upcoming', label: 'Upcoming' },
                { id: 'today', label: 'Due Today' },
                { id: 'completed', label: 'Completed' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[var(--j-surface-hover)] text-[var(--j-accent-text)]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {reminders.length === 0 && (
            <button
              type="button"
              onClick={() => void handleLoadRoutinePreset()}
              className="text-xs font-medium text-[var(--j-accent-text)] hover:text-white underline underline-offset-4 cursor-pointer"
            >
              Load Morning Routine Preset
            </button>
          )}
        </div>

        {filteredReminders.length === 0 ? (
          <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-8 text-center space-y-3">
            <BellRing className="w-8 h-8 text-[var(--j-accent)] mx-auto opacity-80" />
            <div className="text-sm text-slate-300">
              {filter === 'completed'
                ? 'No completed reminders yet.'
                : 'No reminders in this view.'}
            </div>
            {reminders.length === 0 && (
              <button
                type="button"
                onClick={() => void handleLoadRoutinePreset()}
                className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] transition-colors cursor-pointer"
              >
                Add Sample Daily Routine
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[var(--j-border)] rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)]">
            {filteredReminders.map((rem) => {
              const due = formatReminderDue(rem.dueAt, nowMs);
              return (
                <div
                  key={rem.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => void onToggleComplete(rem)}
                      aria-label={rem.completed ? 'Mark incomplete' : 'Mark complete'}
                      className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded border transition-colors shrink-0 cursor-pointer ${
                        rem.completed
                          ? 'border-[var(--j-accent)] bg-[var(--j-accent)] text-[var(--j-on-accent)]'
                          : 'border-slate-500 hover:border-[var(--j-accent)]'
                      }`}
                    >
                      {rem.completed && <Check className="w-3.5 h-3.5" />}
                    </button>

                    <div className="min-w-0 space-y-0.5">
                      <div
                        className={`text-sm font-medium ${
                          rem.completed ? 'text-slate-500 line-through' : 'text-slate-100'
                        }`}
                      >
                        {rem.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
                        <span className={due.isOverdue && !rem.completed ? 'text-amber-400 font-medium' : ''}>
                          {due.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{rem.category}</span>
                        {rem.repeat !== 'none' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">Repeats {rem.repeat}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                    {!rem.completed && (
                      <button
                        type="button"
                        onClick={() => void onSnoozeReminder(rem, 15)}
                        className="flex items-center gap-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-1 text-xs text-slate-300 hover:text-slate-100 hover:bg-[var(--j-surface-hover)] transition-colors cursor-pointer"
                      >
                        <Clock className="w-3 h-3" />
                        +15m
                      </button>
                    )}
                    {rem.completed && (
                      <button
                        type="button"
                        onClick={() => void onToggleComplete(rem)}
                        aria-label="Restore reminder"
                        className="p-1.5 text-slate-400 hover:text-slate-100 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void onDeleteReminder(rem.id)}
                      aria-label={`Delete ${rem.title}`}
                      className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
