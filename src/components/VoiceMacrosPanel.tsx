import React, { useState } from 'react';
import { Play, Plus, Trash2, Zap } from 'lucide-react';
import type { ActiveTab, EngineMode, VoiceMacro } from '../types/jarvis';
import type { ThemePreference } from '../lib/theme';

interface VoiceMacrosPanelProps {
  macros: VoiceMacro[];
  onRunMacro: (macro: VoiceMacro) => void;
  onSaveMacro: (macro: VoiceMacro) => Promise<void>;
  onDeleteMacro: (id: string) => Promise<void>;
}

export const VoiceMacrosPanel: React.FC<VoiceMacrosPanelProps> = ({
  macros,
  onRunMacro,
  onSaveMacro,
  onDeleteMacro,
}) => {
  const [name, setName] = useState('');
  const [phrasesInput, setPhrasesInput] = useState('');
  const [themePreference, setThemePreference] = useState<ThemePreference | ''>('night');
  const [pomodoroMinutes, setPomodoroMinutes] = useState('45');
  const [muteVoice, setMuteVoice] = useState(true);
  const [targetTab, setTargetTab] = useState<ActiveTab | ''>('vault');
  const [vaultFilter, setVaultFilter] = useState('');
  const [engineMode, setEngineMode] = useState<EngineMode | ''>('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const phrases = phrasesInput
      .split(',')
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    if (phrases.length === 0) {
      phrases.push(name.trim().toLowerCase());
    }

    const mins = Number(pomodoroMinutes);
    const macro: VoiceMacro = {
      id: `macro-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      phrases,
      description: [
        themePreference ? `Look: ${themePreference}` : null,
        mins > 0 ? `${mins}m Pomodoro` : null,
        muteVoice ? 'Mute voice' : null,
        targetTab ? `Open ${targetTab}` : null,
      ]
        .filter(Boolean)
        .join(' · ') || 'Custom Voice Protocol',
      themePreference: themePreference || undefined,
      pomodoroMinutes: mins > 0 ? mins : undefined,
      pomodoroLabel: name.trim(),
      muteVoice,
      targetTab: targetTab || undefined,
      vaultFilter: vaultFilter.trim() || undefined,
      engineMode: engineMode || undefined,
      updatedAt: Date.now(),
    };
    await onSaveMacro(macro);
    setName('');
    setPhrasesInput('');
    setVaultFilter('');
  };

  return (
    <div className="space-y-6 border-t border-[var(--j-border)] pt-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-100">
          Voice Macros & Multi-Action Protocols
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Say a trigger phrase like <strong className="text-slate-200">&ldquo;TRAVIS, Study Mode&rdquo;</strong> or click Run to execute theme, Pomodoro timer, voice mute, and workspace jumps simultaneously.
        </p>
      </div>

      {/* Existing Macros */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {macros.map((macro) => (
          <div
            key={macro.id}
            className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-4 flex flex-col justify-between gap-3"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-sm text-slate-100">
                  <Zap className="w-4 h-4 text-[var(--j-accent)]" />
                  {macro.name}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onRunMacro(macro)}
                    className="flex items-center gap-1 rounded-md bg-[var(--j-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    Run
                  </button>
                  {!macro.builtIn && (
                    <button
                      type="button"
                      onClick={() => void onDeleteMacro(macro.id)}
                      aria-label={`Delete ${macro.name}`}
                      className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs text-slate-400">{macro.description}</p>
              <div className="text-[11px] font-mono text-[var(--j-accent-text)]">
                Voice triggers: {macro.phrases.map((p) => `"${p}"`).join(', ')}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create New Macro */}
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-4"
      >
        <div className="text-sm font-semibold text-slate-100">
          Create Custom Voice Macro
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Protocol Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Deep Code Sprint"
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-[var(--j-accent)]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Voice Trigger Phrases (comma separated)
            </label>
            <input
              type="text"
              value={phrasesInput}
              onChange={(e) => setPhrasesInput(e.target.value)}
              placeholder="e.g. code sprint, coding mode"
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-[var(--j-accent)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Theme Look</label>
            <select
              value={themePreference}
              onChange={(e) => setThemePreference(e.target.value as ThemePreference | '')}
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-2 text-xs text-slate-100"
            >
              <option value="">No Change</option>
              <option value="night">Stealth / Night Yellow</option>
              <option value="afternoon">Focus / Afternoon Purple</option>
              <option value="morning">Clarity / Morning Blue</option>
              <option value="auto">Auto by Clock</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Pomodoro (min)</label>
            <input
              type="number"
              min={0}
              max={180}
              value={pomodoroMinutes}
              onChange={(e) => setPomodoroMinutes(e.target.value)}
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-2 text-xs font-mono text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Open Tab</label>
            <select
              value={targetTab}
              onChange={(e) => setTargetTab(e.target.value as ActiveTab | '')}
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-2 text-xs text-slate-100"
            >
              <option value="">Stay Here</option>
              <option value="vault">Knowledge Vault</option>
              <option value="recon">Satellite Recon</option>
              <option value="field">Field Pack</option>
              <option value="hud">HUD Scan</option>
              <option value="briefing">Wake-Up Briefing</option>
              <option value="assistant">Assistant Chat</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Engine Mode</label>
            <select
              value={engineMode}
              onChange={(e) => setEngineMode(e.target.value as EngineMode | '')}
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-2 text-xs text-slate-100"
            >
              <option value="">No Change</option>
              <option value="auto">Auto</option>
              <option value="offline-core">Offline Core</option>
              <option value="local-llm">Local Neural</option>
              <option value="cloud">Cloud</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={muteVoice}
                onChange={(e) => setMuteVoice(e.target.checked)}
                className="accent-[var(--j-accent)]"
              />
              Mute voice chatter during protocol
            </label>
            {targetTab === 'vault' && (
              <input
                type="text"
                value={vaultFilter}
                onChange={(e) => setVaultFilter(e.target.value)}
                placeholder="Vault search filter (optional, e.g. study)"
                className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-1.5 text-xs text-slate-100"
              />
            )}
          </div>

          <button
            type="submit"
            disabled={!name.trim()}
            className="flex items-center gap-1.5 rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Save Protocol
          </button>
        </div>
      </form>
    </div>
  );
};
