import React from 'react';
import { Cpu, Download, HardDrive, Trash2, CheckCircle2, AlertCircle, Sliders } from 'lucide-react';
import type { JarvisSettings, LocalModelProfile, WebGPUCapabilities } from '../types/jarvis';
import { LOCAL_MODELS } from '../lib/webllm';
import { PWAInstallButton } from './PWAInstallButton';

interface OfflineBrainPanelProps {
  webgpu: WebGPUCapabilities;
  cachedModels: Record<string, boolean>;
  settings: JarvisSettings;
  loadedModelId: string | null;
  loadingModelId: string | null;
  loadProgress: number;
  loadStatusText: string;
  loadError: string | null;
  isOnline: boolean;
  onUpdateSettings: (patch: Partial<JarvisSettings>) => void;
  onSelectAndLoadModel: (model: LocalModelProfile) => void;
  onUnloadModel: () => void;
  onDeleteModelCache: (model: LocalModelProfile) => void;
}

export const OfflineBrainPanel: React.FC<OfflineBrainPanelProps> = ({
  webgpu,
  cachedModels,
  settings,
  loadedModelId,
  loadingModelId,
  loadProgress,
  loadStatusText,
  loadError,
  isOnline,
  onUpdateSettings,
  onSelectAndLoadModel,
  onUnloadModel,
  onDeleteModelCache,
}) => {
  return (
    <div className="mx-auto max-w-5xl px-6 py-8 space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[var(--j-border)] pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100 text-balance">
            Offline Neural Brain &amp; Local AI
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Download an open-weights language model once to run TRAVIS 100% locally in your browser via WebGPU—answering any open-ended question even with Wi-Fi and cellular turned off.
          </p>
        </div>
        <div className="w-full md:w-auto shrink-0">
          <PWAInstallButton />
        </div>
      </div>

      {/* Hardware & Runtime Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
            <Cpu className="w-4 h-4 text-[var(--j-accent)]" />
            <span>WebGPU Acceleration</span>
          </div>
          <div className="text-base font-semibold text-slate-100">
            {webgpu.supported ? 'Available' : 'Unavailable'}
          </div>
          <div className="text-xs text-slate-400 truncate" title={webgpu.adapterName}>
            {webgpu.adapterName} {webgpu.supported ? `· ${webgpu.hasF16 ? 'FP16' : 'FP32'}` : ''}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
            <HardDrive className="w-4 h-4 text-[var(--j-accent)]" />
            <span>Active Local Model</span>
          </div>
          <div className="text-base font-semibold text-slate-100 truncate">
            {loadedModelId
              ? LOCAL_MODELS.find(
                  (m) => m.id === loadedModelId || m.fallbackF32Id === loadedModelId
                )?.name ?? loadedModelId
              : 'Not Loaded'}
          </div>
          <div className="text-xs text-slate-400">
            {loadedModelId ? 'Ready for offline neural inference' : 'Instant Offline Core active'}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Zero-Download Core</span>
          </div>
          <div className="text-base font-semibold text-slate-100">Always Active</div>
          <div className="text-xs text-slate-400">
            Summarizer · Math &amp; Algebra · Stats · Vault Search
          </div>
        </div>
      </div>

      {!webgpu.supported && (
        <div className="rounded-xl border border-[var(--j-accent-border)] bg-[var(--j-accent-soft)] p-4 flex items-start gap-3 text-sm text-slate-200">
          <AlertCircle className="w-5 h-5 text-[var(--j-accent)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-medium">WebGPU is not active on this browser or device.</p>
            <p className="text-xs text-slate-300">
              You can still use TRAVIS offline via the Instant Offline Core (local summarizer, math/algebra/stats, file analysis, encyclopedia, and Knowledge Vault). To run neural LLMs locally, use Chrome 113+, Edge 113+, or Safari 26+ with hardware acceleration enabled.
            </p>
          </div>
        </div>
      )}

      {loadError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 flex items-start gap-3 text-sm text-rose-200">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Model initialization error</p>
            <p className="text-xs text-rose-200/80 mt-0.5">{loadError}</p>
          </div>
        </div>
      )}

      {loadingModelId && (
        <div className="rounded-xl border border-[var(--j-accent-border)] bg-[var(--j-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-slate-100">
              Preparing {LOCAL_MODELS.find((m) => m.id === loadingModelId)?.name ?? loadingModelId}
            </span>
            <span className="font-mono text-xs text-[var(--j-accent-text)] tabular-nums">
              {Math.round(loadProgress * 100)}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--j-input)]">
            <div
              className="h-full bg-[var(--j-accent)] transition-all duration-200"
              style={{ width: `${Math.max(4, Math.round(loadProgress * 100))}%` }}
            />
          </div>
          <p className="text-xs text-slate-400 font-mono truncate">{loadStatusText}</p>
        </div>
      )}

      {/* Model Catalog */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-100">On-Device Models</h2>
          {loadedModelId && (
            <button
              type="button"
              onClick={onUnloadModel}
              className="text-xs font-medium text-slate-400 hover:text-slate-100 underline underline-offset-4 cursor-pointer"
            >
              Unload active model from memory
            </button>
          )}
        </div>

        <div className="divide-y divide-[var(--j-border)] rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)]">
          {LOCAL_MODELS.map((model) => {
            const isCached = Boolean(cachedModels[model.id]);
            const isLoaded =
              loadedModelId === model.id || loadedModelId === model.fallbackF32Id;
            const isLoadingThis = loadingModelId === model.id;
            const isSelected = settings.selectedLocalModelId === model.id;

            return (
              <div
                key={model.id}
                className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-100">
                      {model.name}
                    </span>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {model.parameters} · {model.approxDownload} · ~{model.vramMB} MB VRAM
                    </span>
                    {model.recommended && (
                      <span className="text-xs font-medium text-[var(--j-accent-text)]">
                        · Recommended
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 max-w-xl">{model.summary}</p>
                  <div className="text-xs text-slate-500 pt-0.5">
                    {isLoaded
                      ? 'Loaded in GPU memory · Ready offline'
                      : isCached
                      ? 'Cached on device · Ready to load offline'
                      : isSelected
                      ? 'Selected default · Not downloaded yet'
                      : 'Requires one-time download while online'}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isCached && !isLoaded && (
                    <button
                      type="button"
                      onClick={() => onDeleteModelCache(model)}
                      title="Remove cached weights"
                      className="rounded-lg border border-[var(--j-border)] p-2 text-slate-400 hover:text-rose-400 hover:border-rose-500/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!webgpu.supported || Boolean(loadingModelId) || (!isOnline && !isCached)}
                    onClick={() => onSelectAndLoadModel(model)}
                    className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      isLoaded
                        ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : 'bg-[var(--j-accent)] text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)]'
                    }`}
                  >
                    {!isLoaded && <Download className="w-3.5 h-3.5" />}
                    {isLoadingThis
                      ? 'Downloading...'
                      : isLoaded
                      ? 'Active in Memory'
                      : isCached
                      ? 'Load Offline Model'
                      : 'Download & Load'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Local Inference Tuning */}
      <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[var(--j-accent)]" />
          <h2 className="text-base font-semibold text-slate-100">
            Local Neural Inference Tuning
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="local-temp" className="font-medium text-slate-300">
                Creativity (Temperature)
              </label>
              <span className="font-mono text-slate-400 tabular-nums">
                {settings.localTemperature.toFixed(2)}
              </span>
            </div>
            <input
              id="local-temp"
              type="range"
              min="0.1"
              max="1.0"
              step="0.05"
              value={settings.localTemperature}
              onChange={(e) =>
                onUpdateSettings({ localTemperature: Number(e.target.value) })
              }
              className="w-full accent-[var(--j-accent)] cursor-pointer"
            />
            <p className="text-xs text-slate-500">
              Lower values yield more factual, deterministic answers; higher values encourage creative ideation.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="local-tokens" className="font-medium text-slate-300">
                Max Response Length
              </label>
              <span className="font-mono text-slate-400 tabular-nums">
                {settings.localMaxTokens} tokens
              </span>
            </div>
            <input
              id="local-tokens"
              type="range"
              min="256"
              max="2048"
              step="128"
              value={settings.localMaxTokens}
              onChange={(e) =>
                onUpdateSettings({ localMaxTokens: Number(e.target.value) })
              }
              className="w-full accent-[var(--j-accent)] cursor-pointer"
            />
            <p className="text-xs text-slate-500">
              Controls maximum generated length per local reply.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="local-sys-notes" className="block text-xs font-medium text-slate-300">
            Custom Local System Instructions
          </label>
          <textarea
            id="local-sys-notes"
            rows={2}
            value={settings.localSystemNotes}
            onChange={(e) => onUpdateSettings({ localSystemNotes: e.target.value })}
            placeholder="Optional instructions for your local AI (e.g., 'Keep coding answers in TypeScript' or 'Respond in concise bullet points')."
            className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[var(--j-accent)] focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};
