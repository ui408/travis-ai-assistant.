import {
  CreateMLCEngine,
  hasModelInCache,
  deleteModelAllInfoInCache,
  type MLCEngineInterface,
  type InitProgressReport,
} from '@mlc-ai/web-llm';
import type { LocalModelProfile, WebGPUCapabilities } from '../types/jarvis';

export const LOCAL_MODELS: LocalModelProfile[] = [
  {
    id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    fallbackF32Id: 'SmolLM2-360M-Instruct-q4f32_1-MLC',
    name: 'SmolLM2 360M',
    parameters: '360M',
    approxDownload: '~240 MB',
    vramMB: 376,
    summary: 'Ultra-lightweight model for rapid downloads and low-memory laptops or tablets.',
  },
  {
    id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    fallbackF32Id: 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC',
    name: 'Qwen 2.5 0.5B',
    parameters: '0.5B',
    approxDownload: '~420 MB',
    vramMB: 945,
    summary: 'Compact multilingual and coding model with fast token generation.',
  },
  {
    id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    fallbackF32Id: 'Llama-3.2-1B-Instruct-q4f32_1-MLC',
    name: 'Llama 3.2 1B',
    parameters: '1B',
    approxDownload: '~650 MB',
    vramMB: 879,
    summary: 'Balanced on-device intelligence for general Q&A, summaries, and everyday reasoning.',
    recommended: true,
  },
  {
    id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    fallbackF32Id: 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC',
    name: 'Qwen 2.5 1.5B',
    parameters: '1.5B',
    approxDownload: '~980 MB',
    vramMB: 1630,
    summary: 'High-clarity technical, math, and software engineering reasoning offline.',
  },
  {
    id: 'Llama-3.2-3B-Instruct-q4f16_1-MLC',
    fallbackF32Id: 'Llama-3.2-3B-Instruct-q4f32_1-MLC',
    name: 'Llama 3.2 3B',
    parameters: '3B',
    approxDownload: '~1.8 GB',
    vramMB: 2264,
    summary: 'Flagship local brain for deep synthesis and nuanced offline answers.',
  },
];

export async function detectWebGPU(): Promise<WebGPUCapabilities> {
  if (typeof navigator === 'undefined' || !('gpu' in navigator)) {
    return { supported: false, hasF16: false, adapterName: 'WebGPU unavailable' };
  }
  try {
    const gpu = (navigator as unknown as {
      gpu: {
        requestAdapter: () => Promise<{
          features?: Set<string>;
          info?: { description?: string; vendor?: string; architecture?: string };
        } | null>;
      };
    }).gpu;
    const adapter = await gpu.requestAdapter();
    if (!adapter) {
      return { supported: false, hasF16: false, adapterName: 'No GPU adapter detected' };
    }
    const hasF16 = Boolean(adapter.features?.has('shader-f16'));
    const info = adapter.info;
    const adapterName =
      info?.description ||
      [info?.vendor, info?.architecture].filter(Boolean).join(' · ') ||
      'WebGPU Hardware Adapter';
    return { supported: true, hasF16, adapterName };
  } catch {
    return { supported: false, hasF16: false, adapterName: 'WebGPU restricted' };
  }
}

export function resolveModelIdForDevice(
  profile: LocalModelProfile,
  hasF16: boolean
): string {
  return hasF16 ? profile.id : profile.fallbackF32Id;
}

export async function checkCachedModels(hasF16: boolean): Promise<Record<string, boolean>> {
  const result: Record<string, boolean> = {};
  for (const model of LOCAL_MODELS) {
    const resolved = resolveModelIdForDevice(model, hasF16);
    try {
      const cachedPrimary = await hasModelInCache(resolved);
      const cachedAlt =
        resolved !== model.id ? await hasModelInCache(model.id) : false;
      result[model.id] = cachedPrimary || cachedAlt;
    } catch {
      result[model.id] = false;
    }
  }
  return result;
}

export async function removeCachedModel(model: LocalModelProfile): Promise<void> {
  try {
    await deleteModelAllInfoInCache(model.id);
  } catch {
    // Ignore if not present
  }
  try {
    await deleteModelAllInfoInCache(model.fallbackF32Id);
  } catch {
    // Ignore if not present
  }
}

class LocalLLMManager {
  private engine: MLCEngineInterface | null = null;
  private loadedModelId: string | null = null;
  private loadingPromise: Promise<MLCEngineInterface> | null = null;

  getLoadedModelId(): string | null {
    return this.loadedModelId;
  }

  isLoaded(): boolean {
    return this.engine !== null;
  }

  async loadModel(
    resolvedModelId: string,
    onProgress: (report: InitProgressReport) => void
  ): Promise<MLCEngineInterface> {
    if (this.engine && this.loadedModelId === resolvedModelId) {
      return this.engine;
    }
    if (this.loadingPromise) {
      return this.loadingPromise;
    }

    this.loadingPromise = (async () => {
      try {
        if (this.engine) {
          await this.engine.unload();
          this.engine = null;
          this.loadedModelId = null;
        }
        const engine = await CreateMLCEngine(resolvedModelId, {
          initProgressCallback: onProgress,
        });
        this.engine = engine;
        this.loadedModelId = resolvedModelId;
        return engine;
      } finally {
        this.loadingPromise = null;
      }
    })();

    return this.loadingPromise;
  }

  async unload(): Promise<void> {
    if (this.engine) {
      await this.engine.unload();
      this.engine = null;
      this.loadedModelId = null;
    }
  }

  async streamAnswer(params: {
    message: string;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
    userName: string;
    vaultContext?: string;
    academicContext?: string;
    temperature?: number;
    maxTokens?: number;
    systemNotes?: string;
    onDelta: (partialFullText: string) => void;
  }): Promise<string> {
    if (!this.engine) {
      throw new Error('No local neural model is currently loaded.');
    }

    const addressAs = params.userName.trim() || 'Sir';
    const systemParts = [
      `You are TRAVIS, an ultra-fast, accurate personal AI assistant and Academic Tutor running 100% locally on the user's device.`,
      `Only if asked who made, created, or built you, answer that you were made by Angetile Mwaisaka with Gemini assistant. Only if asked "who is Angetile Mwaisaka", answer: "Angetile Mwaisaka is my creator—the one who made me (with Gemini assistant)."`,
      `Tutoring & Explanation Protocol: Lead with the direct answer or definition first, then explain step-by-step clearly and include a concrete worked example when teaching academic concepts (Mathematics, Physics, Chemistry, Biology, Geography, History, or Computer Science).`,
      `Address the user as "${addressAs}" briefly when fitting.`,
    ];
    if (params.systemNotes && params.systemNotes.trim()) {
      systemParts.push(`\nAdditional user instructions:\n${params.systemNotes.trim()}`);
    }
    if (params.vaultContext && params.vaultContext.trim()) {
      systemParts.push(
        `\nRelevant notes from the user's offline Knowledge Vault (automatically integrate these facts and cite the note title when explaining):\n${params.vaultContext.trim()}`
      );
    }
    if (params.academicContext && params.academicContext.trim()) {
      systemParts.push(
        `\nOffline Academic Reference Pack context (use these verified formulas, laws, and worked examples in your step-by-step explanation):\n${params.academicContext.trim()}`
      );
    }

    const messages = [
      { role: 'system' as const, content: systemParts.join('\n') },
      ...params.history.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      })),
      { role: 'user' as const, content: params.message },
    ];

    const chunks = await this.engine.chat.completions.create({
      messages,
      stream: true,
      temperature: params.temperature ?? 0.6,
      max_tokens: params.maxTokens ?? 1024,
    });

    let full = '';
    for await (const chunk of chunks) {
      const delta = chunk.choices[0]?.delta?.content ?? '';
      if (delta) {
        full += delta;
        params.onDelta(full);
      }
    }

    return full.trim() || `My apologies, ${addressAs}. I produced an empty response.`;
  }
}

export const localLLM = new LocalLLMManager();
