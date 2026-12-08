import React from 'react';
import { Volume2 } from 'lucide-react';
import type { JarvisSettings, VoiceEngineMode, VoiceMacro } from '../types/jarvis';
import { PERIOD_PALETTES, type ThemePreference, type TimePeriod } from '../lib/theme';
import { VoiceMacrosPanel } from './VoiceMacrosPanel';

interface VoiceSettingsPanelProps {
  settings: JarvisSettings;
  activePeriod: TimePeriod;
  voices: SpeechSynthesisVoice[];
  ttsSupported: boolean;
  sttSupported: boolean;
  isOnline: boolean;
  isSpeaking: boolean;
  macros: VoiceMacro[];
  onUpdateSettings: (patch: Partial<JarvisSettings>) => void;
  onTestVoice: () => void;
  onStopVoice: () => void;
  onRunMacro: (macro: VoiceMacro) => void;
  onSaveMacro: (macro: VoiceMacro) => Promise<void>;
  onDeleteMacro: (id: string) => Promise<void>;
}

const STUDIO_VOICES = [
  { id: 'Kore', label: 'Kore · Warm & Clear (Female)' },
  { id: 'Zephyr', label: 'Zephyr · Calm & Balanced (Female)' },
  { id: 'Charon', label: 'Charon · Composed & Deep (Male)' },
  { id: 'Fenrir', label: 'Fenrir · Crisp & Resonant (Male)' },
  { id: 'Puck', label: 'Puck · Brisk & Energetic (Male)' },
] as const;

export const VoiceSettingsPanel: React.FC<VoiceSettingsPanelProps> = ({
  settings,
  activePeriod,
  voices,
  ttsSupported,
  sttSupported,
  isOnline,
  isSpeaking,
  macros,
  onUpdateSettings,
  onTestVoice,
  onStopVoice,
  onRunMacro,
  onSaveMacro,
  onDeleteMacro,
}) => {
  const englishVoices = voices.filter((v) => /^en/i.test(v.lang));
  const displayVoices = englishVoices.length > 0 ? englishVoices : voices;

  return (
    <div className="mx-auto max-w-3xl px-6 py-8 space-y-8">
      <div className="border-b border-[var(--j-border)] pb-6 space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-100 text-balance">
          Voice &amp; Appearance Schedule
        </h1>
        <p className="text-sm text-slate-400">
          Configure hands-free conversation, wake-word activation, voice synthesis, and TRAVIS&apos;s automatic time-of-day color look.
        </p>
      </div>

      {/* Time-of-day Visual Schedule */}
      <div className="space-y-4 rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-6">
        <div className="space-y-1">
          <div className="text-sm font-medium text-slate-200">
            Time-of-Day Color Look · Active: {PERIOD_PALETTES[activePeriod].label}
          </div>
          <p className="text-xs text-slate-400">
            Automatic mode shifts TRAVIS to Blue in the morning (5 AM – 12 PM), Purple in the afternoon (12 PM – 6 PM), and Yellow at night (6 PM – 5 AM).
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-1">
          {(
            [
              { id: 'auto', label: 'Auto (Time of Day)' },
              { id: 'morning', label: 'Morning Blue' },
              { id: 'afternoon', label: 'Afternoon Purple' },
              { id: 'night', label: 'Night Yellow' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() =>
                onUpdateSettings({ themePreference: opt.id as ThemePreference })
              }
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                settings.themePreference === opt.id
                  ? 'bg-[var(--j-surface-hover)] text-[var(--j-accent-text)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-6 rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-6">
        <div className="space-y-2">
          <label htmlFor="jarvis-username" className="block text-sm font-medium text-slate-200">
            Preferred Form of Address
          </label>
          <input
            id="jarvis-username"
            type="text"
            value={settings.userName}
            onChange={(e) => onUpdateSettings({ userName: e.target.value })}
            placeholder="Sir"
            className="w-full max-w-xs rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 focus:border-[var(--j-accent)] focus:outline-none"
          />
          <p className="text-xs text-slate-400">
            Example: &ldquo;Sir&rdquo;, &ldquo;Ma&apos;am&rdquo;, &ldquo;Captain&rdquo;, or your first name.
          </p>
        </div>

        {/* Voice Engine Mode */}
        <div className="border-t border-[var(--j-border)] pt-6 space-y-3">
          <div>
            <div className="text-sm font-medium text-slate-200">Speech Synthesis Engine</div>
            <div className="text-xs text-slate-400">
              Auto uses natural Studio Voice when online and falls back seamlessly to your device&apos;s offline speech engine.
            </div>
          </div>
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-1">
            {(
              [
                { id: 'auto', label: 'Auto (Studio + Offline)' },
                { id: 'offline', label: 'Offline Device Speech' },
                { id: 'studio', label: 'Studio Voice (Online)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ voiceEngine: opt.id as VoiceEngineMode })}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  settings.voiceEngine === opt.id
                    ? 'bg-[var(--j-surface-hover)] text-[var(--j-accent-text)]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-[var(--j-border)] pt-6 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-slate-200">Voice Output</div>
            <div className="text-xs text-slate-400">
              {ttsSupported || isOnline
                ? 'Allows TRAVIS to read responses aloud.'
                : 'Speech synthesis is not supported by this browser.'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({ voiceEnabled: !settings.voiceEnabled })}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              settings.voiceEnabled
                ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)]'
                : 'border border-[var(--j-border)] bg-[var(--j-input)] text-slate-300 hover:bg-[var(--j-surface-hover)]'
            }`}
          >
            {settings.voiceEnabled ? 'Enabled' : 'Muted'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-slate-200">Auto-Speak Replies</div>
            <div className="text-xs text-slate-400">
              Automatically speak every completed answer aloud.
            </div>
          </div>
          <button
            type="button"
            disabled={!settings.voiceEnabled}
            onClick={() => onUpdateSettings({ autoSpeak: !settings.autoSpeak })}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
              settings.autoSpeak
                ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)]'
                : 'border border-[var(--j-border)] bg-[var(--j-input)] text-slate-300 hover:bg-[var(--j-surface-hover)]'
            }`}
          >
            {settings.autoSpeak ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-slate-200">
              Hands-Free Wake Word (&ldquo;Hey Travis&rdquo;)
            </div>
            <div className="text-xs text-slate-400">
              When Hands-Free Voice Loop is active, only trigger on phrases starting with &ldquo;Travis&rdquo; or &ldquo;Hey Travis&rdquo;.
            </div>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({ wakeWordEnabled: !settings.wakeWordEnabled })}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              settings.wakeWordEnabled
                ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)]'
                : 'border border-[var(--j-border)] bg-[var(--j-input)] text-slate-300 hover:bg-[var(--j-surface-hover)]'
            }`}
          >
            {settings.wakeWordEnabled ? 'Required' : 'Direct'}
          </button>
        </div>

        <div className="border-t border-[var(--j-border)] pt-6 space-y-5">
          {settings.voiceEngine !== 'offline' && (
            <div className="space-y-2">
              <label htmlFor="studio-voice-select" className="block text-sm font-medium text-slate-200">
                Studio Voice Persona (Online)
              </label>
              <select
                id="studio-voice-select"
                value={settings.studioVoiceName}
                onChange={(e) =>
                  onUpdateSettings({
                    studioVoiceName: e.target.value as JarvisSettings['studioVoiceName'],
                  })
                }
                className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 focus:border-[var(--j-accent)] focus:outline-none"
              >
                {STUDIO_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {ttsSupported && (
            <>
              <div className="space-y-2">
                <label htmlFor="jarvis-voice-select" className="block text-sm font-medium text-slate-200">
                  Offline Device Voice
                </label>
                <select
                  id="jarvis-voice-select"
                  value={settings.voiceURI}
                  onChange={(e) => onUpdateSettings({ voiceURI: e.target.value })}
                  className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 focus:border-[var(--j-accent)] focus:outline-none"
                >
                  <option value="">Automatic (Female English preferred)</option>
                  {displayVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="voice-rate" className="font-medium text-slate-300">
                      Offline Speech Rate
                    </label>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {settings.voiceRate.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    id="voice-rate"
                    type="range"
                    min="0.75"
                    max="1.35"
                    step="0.05"
                    value={settings.voiceRate}
                    onChange={(e) => onUpdateSettings({ voiceRate: Number(e.target.value) })}
                    className="w-full accent-[var(--j-accent)] cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="voice-pitch" className="font-medium text-slate-300">
                      Offline Vocal Pitch
                    </label>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {settings.voicePitch.toFixed(2)}
                    </span>
                  </div>
                  <input
                    id="voice-pitch"
                    type="range"
                    min="0.7"
                    max="1.25"
                    step="0.02"
                    value={settings.voicePitch}
                    onChange={(e) => onUpdateSettings({ voicePitch: Number(e.target.value) })}
                    className="w-full accent-[var(--j-accent)] cursor-pointer"
                  />
                </div>
              </div>
            </>
          )}

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-400">
              Microphone Dictation: {sttSupported ? 'Ready' : 'Requires browser support or online mode'}
            </span>
            <button
              type="button"
              onClick={isSpeaking ? onStopVoice : onTestVoice}
              className="flex items-center gap-2 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-4 py-2 text-xs font-medium text-slate-100 hover:bg-[var(--j-surface-hover)] transition-colors cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-[var(--j-accent)]" />
              {isSpeaking ? 'Stop Test' : 'Test Voice'}
            </button>
          </div>
        </div>
      </div>

      <VoiceMacrosPanel
        macros={macros}
        onRunMacro={onRunMacro}
        onSaveMacro={onSaveMacro}
        onDeleteMacro={onDeleteMacro}
      />
    </div>
  );
};
