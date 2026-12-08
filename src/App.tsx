import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  BookOpen,
  Brain,
  Camera,
  Check,
  Clock,
  Cpu,
  Edit3,
  ExternalLink,
  FileText,
  Mail,
  Menu,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Radio,
  Satellite,
  Send,
  Square,
  Timer,
  Trash2,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  ActiveTab,
  CachedQA,
  ChatMessage,
  ConversationSession,
  EngineMode,
  HudScanResult,
  JarvisSettings,
  LocalModelProfile,
  PomodoroState,
  ReconQueryIntent,
  ResponseSource,
  SmartReminder,
  TaughtMemory,
  VaultNote,
  VoiceMacro,
  WebGPUCapabilities,
  WebSource,
} from './types/jarvis';
import {
  clearCachedQAs,
  deleteHudScan,
  deleteReminder,
  deleteSession,
  deleteTaughtMemory,
  deleteVaultNote,
  deleteVoiceMacro,
  loadCachedQAs,
  loadHudScans,
  loadReminders,
  loadSessions,
  loadSettings,
  loadTaughtMemories,
  loadVaultNotes,
  loadVoiceMacros,
  saveCachedQA,
  saveHudScan,
  saveReminder,
  saveSession,
  saveSettings,
  saveTaughtMemory,
  saveVaultNote,
  saveVoiceMacro,
} from './lib/storage';
import {
  checkCachedModels,
  detectWebGPU,
  LOCAL_MODELS,
  localLLM,
  removeCachedModel,
  resolveModelIdForDevice,
} from './lib/webllm';
import {
  findRelevantTaughtMemories,
  findRelevantVaultContext,
  parseTeachMemoryCommand,
  runOfflineCoreQuery,
  tryFastMemoryLookup,
  tryInstantFactualAnswer,
  tryInstantLocalTool,
} from './lib/offlineKnowledge';
import { findAcademicReferenceContext } from './lib/academicPackData';
import {
  computeNextRecurrence,
  formatReminderDue,
  parseNaturalReminder,
} from './lib/reminders';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { extractWakeCommand, useJarvisVoice } from './hooks/useJarvisVoice';
import { JarvisCore, type CoreState } from './components/JarvisCore';
import { MarkdownText } from './components/MarkdownText';
import { OfflineBrainPanel } from './components/OfflineBrainPanel';
import { KnowledgeVaultPanel } from './components/KnowledgeVaultPanel';
import { VoiceSettingsPanel } from './components/VoiceSettingsPanel';
import { MarkHudScanPanel } from './components/MarkHudScanPanel';
import { WakeUpProtocolPanel } from './components/WakeUpProtocolPanel';
import { SatelliteReconPanel } from './components/SatelliteReconPanel';
import { FieldUtilityPanel } from './components/FieldUtilityPanel';
import { TeachMemoryPanel } from './components/TeachMemoryPanel';
import { EmailNotificationsPanel } from './components/EmailNotificationsPanel';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import {
  getTimePeriodForDate,
  PERIOD_PALETTES,
  type TimePeriod,
} from './lib/theme';

const STARTER_PROMPTS = [
  {
    label: 'Academic Tutor (Offline)',
    prompt: 'Explain the Quadratic Formula with a worked example',
  },
  {
    label: 'World Schools & Google Search',
    prompt: 'Give details and the headmaster or principal of Ilboru Secondary School in Tanzania',
  },
  {
    label: 'Fellow AI Intelligence',
    prompt: 'What are the weaknesses of ChatGPT, Claude, Siri, and other fellow AIs?',
  },
  {
    label: 'Satellite Recon',
    prompt: 'Show satellite view of Dar es Salaam port',
  },
];

function createEmptySession(): ConversationSession {
  const now = Date.now();
  return {
    id: `session-${now}`,
    title: 'New Briefing',
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

function getGreeting(userName: string): string {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const name = userName.trim() || 'Sir';
  return `${part}, ${name}.`;
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [settings, setSettings] = useState<JarvisSettings>(() => loadSettings());

  const initialUrlState = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const pair = params.get('pair');
    const token = params.get('token');
    const tabParam = params.get('tab');
    const initialTab: ActiveTab =
      pair && token
        ? 'recon'
        : tabParam === 'recon' ||
          tabParam === 'field' ||
          tabParam === 'hud' ||
          tabParam === 'briefing' ||
          tabParam === 'vault' ||
          tabParam === 'memory' ||
          tabParam === 'brain' ||
          tabParam === 'voice'
        ? tabParam
        : 'assistant';
    return {
      initialTab,
      pairParams: pair && token ? { roomId: pair, token } : null,
    };
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialUrlState.initialTab);
  const [initialPairParams, setInitialPairParams] = useState<{
    roomId: string;
    token: string;
  } | null>(initialUrlState.pairParams);
  const [pendingReconQuery, setPendingReconQuery] = useState<ReconQueryIntent | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [sessions, setSessions] = useState<ConversationSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [vaultNotes, setVaultNotes] = useState<VaultNote[]>([]);
  const [vaultSearchOverride, setVaultSearchOverride] = useState<string | undefined>(undefined);
  const [cachedQAs, setCachedQAs] = useState<CachedQA[]>([]);
  const [reminders, setReminders] = useState<SmartReminder[]>([]);
  const [hudScans, setHudScans] = useState<HudScanResult[]>([]);
  const [taughtMemories, setTaughtMemories] = useState<TaughtMemory[]>([]);
  const [voiceMacros, setVoiceMacros] = useState<VoiceMacro[]>([]);
  const [dueAlertReminder, setDueAlertReminder] = useState<SmartReminder | null>(null);

  const [pomodoro, setPomodoro] = useState<PomodoroState | null>(null);
  const [pomodoroNow, setPomodoroNow] = useState<number>(() => Date.now());
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Inline correction state on chat bubbles
  const [correctingMsgId, setCorrectingMsgId] = useState<string | null>(null);
  const [correctionDraft, setCorrectionDraft] = useState('');

  const [input, setInput] = useState('');
  const [attachedFile, setAttachedFile] = useState<{ name: string; content: string } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [handsFreeActive, setHandsFreeActive] = useState(false);

  // WebGPU & Local LLM state
  const [webgpu, setWebgpu] = useState<WebGPUCapabilities>({
    supported: false,
    hasF16: false,
    adapterName: 'Checking hardware...',
  });
  const [cachedModels, setCachedModels] = useState<Record<string, boolean>>({});
  const [loadedModelId, setLoadedModelId] = useState<string | null>(null);
  const [loadingModelId, setLoadingModelId] = useState<string | null>(null);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadStatusText, setLoadStatusText] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const userAbortedRef = useRef(false);
  const chatFileInputRef = useRef<HTMLInputElement | null>(null);
  const handsFreeRef = useRef(false);
  const sessionsRef = useRef<ConversationSession[]>([]);

  const [clockPeriod, setClockPeriod] = useState<TimePeriod>(() =>
    getTimePeriodForDate()
  );

  const effectiveOnline = isOnline && !settings.offlineMode;
  const voice = useJarvisVoice(settings, effectiveOnline);

  const activePeriod: TimePeriod =
    settings.themePreference === 'auto' ? clockPeriod : settings.themePreference;

  useEffect(() => {
    const syncPeriod = () => setClockPeriod(getTimePeriodForDate());
    const timer = window.setInterval(syncPeriod, 15_000);
    document.addEventListener('visibilitychange', syncPeriod);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', syncPeriod);
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-jarvis-period', activePeriod);
  }, [activePeriod]);

  useEffect(() => {
    handsFreeRef.current = handsFreeActive;
  }, [handsFreeActive]);

  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  // Listen for Google Maps Platform Demo Key Quota / Auth failure events
  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Pomodoro focus timer tick
  useEffect(() => {
    if (!pomodoro?.active) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setPomodoroNow(now);
      if (now >= pomodoro.endsAt) {
        setPomodoro(null);
        setErrorBanner(`Focus Timer Completed: ${pomodoro.label} (${pomodoro.durationMinutes} min).`);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomodoro]);

  // Pre-warm server keep-alive socket when online for lowest first-token latency
  useEffect(() => {
    if (!effectiveOnline) return;
    void fetch('/api/health', { method: 'GET' }).catch(() => {});
  }, [effectiveOnline]);

  // Initial hydration from IndexedDB & hardware check
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [
        loadedSessions,
        loadedVault,
        loadedCache,
        loadedReminders,
        loadedScans,
        loadedMemories,
        loadedMacros,
        gpuCaps,
      ] = await Promise.all([
        loadSessions(),
        loadVaultNotes(),
        loadCachedQAs(),
        loadReminders(),
        loadHudScans(),
        loadTaughtMemories(),
        loadVoiceMacros(),
        detectWebGPU(),
      ]);
      if (!mounted) return;

      if (loadedSessions.length > 0) {
        setSessions(loadedSessions);
        setActiveSessionId(loadedSessions[0].id);
      } else {
        const fresh = createEmptySession();
        setSessions([fresh]);
        setActiveSessionId(fresh.id);
      }

      setVaultNotes(loadedVault);
      setCachedQAs(loadedCache);
      setReminders(loadedReminders);
      setHudScans(loadedScans);
      setTaughtMemories(loadedMemories);
      setVoiceMacros(loadedMacros);
      setWebgpu(gpuCaps);

      const cachedMap = await checkCachedModels(gpuCaps.hasF16);
      if (mounted) {
        setCachedModels(cachedMap);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Background reminder scheduler for Wake-Up Protocol proactive alerts
  useEffect(() => {
    const checkDueReminders = () => {
      const now = Date.now();
      const due = reminders.find(
        (r) =>
          !r.completed &&
          r.dueAt <= now &&
          (!r.notifiedAt || now - r.notifiedAt > 300_000)
      );
      if (!due) return;

      const updated: SmartReminder = { ...due, notifiedAt: now };
      setReminders((prev) => prev.map((r) => (r.id === due.id ? updated : r)));
      void saveReminder(updated);
      setDueAlertReminder(updated);

      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification('TRAVIS Reminder', { body: due.title });
        } catch {
          // Ignore notification constructor errors in restricted frames
        }
      }
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 15_000);
    return () => window.clearInterval(timer);
  }, [reminders]);

  const activeSession = useMemo(() => {
    return sessions.find((s) => s.id === activeSessionId) ?? sessions[0] ?? null;
  }, [sessions, activeSessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length, isGenerating]);

  const updateSettings = useCallback((patch: Partial<JarvisSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const coreState: CoreState = useMemo(() => {
    if (voice.isListening) return 'listening';
    if (isGenerating) return 'thinking';
    if (voice.isSpeaking) return 'speaking';
    return 'idle';
  }, [voice.isListening, isGenerating, voice.isSpeaking]);

  const handleSelectAndLoadModel = useCallback(
    async (model: LocalModelProfile) => {
      setLoadError(null);
      setLoadingModelId(model.id);
      setLoadProgress(0);
      setLoadStatusText('Initializing WebGPU runtime...');
      updateSettings({ selectedLocalModelId: model.id });

      try {
        const resolvedId = resolveModelIdForDevice(model, webgpu.hasF16);
        await localLLM.loadModel(resolvedId, (report) => {
          setLoadProgress(report.progress ?? 0);
          setLoadStatusText(report.text ?? 'Preparing local weights...');
        });
        setLoadedModelId(resolvedId);
        const updatedCache = await checkCachedModels(webgpu.hasF16);
        setCachedModels(updatedCache);
      } catch (err) {
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load this local model on your GPU.'
        );
      } finally {
        setLoadingModelId(null);
      }
    },
    [updateSettings, webgpu.hasF16]
  );

  const handleUnloadModel = useCallback(async () => {
    await localLLM.unload();
    setLoadedModelId(null);
  }, []);

  const handleDeleteModelCache = useCallback(
    async (model: LocalModelProfile) => {
      await removeCachedModel(model);
      const updatedCache = await checkCachedModels(webgpu.hasF16);
      setCachedModels(updatedCache);
    },
    [webgpu.hasF16]
  );

  const handleNewBriefing = useCallback(() => {
    const existingEmpty = sessions.find((s) => s.messages.length === 0);
    if (existingEmpty) {
      setActiveSessionId(existingEmpty.id);
      setActiveTab('assistant');
      setSidebarOpen(false);
      return;
    }
    const fresh = createEmptySession();
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setActiveTab('assistant');
    setSidebarOpen(false);
    setErrorBanner(null);
  }, [sessions]);

  const handleDeleteSession = useCallback(
    async (sessionId: string) => {
      await deleteSession(sessionId);
      setSessions((prev) => {
        const remaining = prev.filter((s) => s.id !== sessionId);
        if (remaining.length === 0) {
          const fresh = createEmptySession();
          setActiveSessionId(fresh.id);
          return [fresh];
        }
        if (activeSessionId === sessionId) {
          setActiveSessionId(remaining[0].id);
        }
        return remaining;
      });
    },
    [activeSessionId]
  );

  const updateSessionMessages = useCallback(
    (
      sessionId: string,
      updater: (messages: ChatMessage[]) => ChatMessage[],
      titleOverride?: string
    ) => {
      const target = sessionsRef.current.find((s) => s.id === sessionId);
      let persistedCopy: ConversationSession | null = null;
      if (target) {
        const nextMessages = updater(target.messages);
        const nextTitle =
          titleOverride ??
          (target.title === 'New Briefing' && nextMessages.length > 0
            ? nextMessages[0].content.slice(0, 42) +
              (nextMessages[0].content.length > 42 ? '…' : '')
            : target.title);
        persistedCopy = {
          ...target,
          title: nextTitle,
          updatedAt: Date.now(),
          messages: nextMessages,
        };
        sessionsRef.current = sessionsRef.current.map((s) =>
          s.id === sessionId ? persistedCopy! : s
        );
      }

      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== sessionId) return s;
          if (persistedCopy) return persistedCopy;
          const nextMessages = updater(s.messages);
          const nextTitle =
            titleOverride ??
            (s.title === 'New Briefing' && nextMessages.length > 0
              ? nextMessages[0].content.slice(0, 42) +
                (nextMessages[0].content.length > 42 ? '…' : '')
              : s.title);
          return {
            ...s,
            title: nextTitle,
            updatedAt: Date.now(),
            messages: nextMessages,
          };
        })
      );

      if (persistedCopy) {
        void saveSession(persistedCopy);
      }
    },
    []
  );

  const handleStopGenerating = useCallback(() => {
    userAbortedRef.current = true;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsGenerating(false);
  }, []);

  const handleSaveMemory = useCallback(async (memory: TaughtMemory) => {
    await saveTaughtMemory(memory);
    setTaughtMemories((prev) => [memory, ...prev.filter((m) => m.id !== memory.id)]);
  }, []);

  const handleDeleteMemory = useCallback(async (id: string) => {
    await deleteTaughtMemory(id);
    setTaughtMemories((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const handleSaveMacro = useCallback(async (macro: VoiceMacro) => {
    await saveVoiceMacro(macro);
    setVoiceMacros((prev) => [macro, ...prev.filter((m) => m.id !== macro.id)]);
  }, []);

  const handleDeleteMacro = useCallback(async (id: string) => {
    await deleteVoiceMacro(id);
    setVoiceMacros((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const executeVoiceMacro = useCallback(
    (macro: VoiceMacro): string => {
      const patch: Partial<JarvisSettings> = {};
      const actions: string[] = [];

      if (macro.themePreference) {
        patch.themePreference = macro.themePreference;
        actions.push(`Look -> ${macro.themePreference}`);
      }
      if (macro.muteVoice === true) {
        patch.voiceEnabled = false;
        patch.autoSpeak = false;
        voice.stopSpeaking();
        actions.push('Voice muted');
      } else if (macro.muteVoice === false) {
        patch.voiceEnabled = true;
      }
      if (macro.engineMode) {
        patch.engineMode = macro.engineMode;
        if (macro.engineMode === 'offline-core') patch.offlineMode = true;
        actions.push(`Engine -> ${macro.engineMode}`);
      }
      if (Object.keys(patch).length > 0) {
        updateSettings(patch);
      }

      if (macro.pomodoroMinutes && macro.pomodoroMinutes > 0) {
        const now = Date.now();
        setPomodoroNow(now);
        setPomodoro({
          active: true,
          label: macro.pomodoroLabel || macro.name,
          durationMinutes: macro.pomodoroMinutes,
          endsAt: now + macro.pomodoroMinutes * 60_000,
        });
        actions.push(`${macro.pomodoroMinutes}m Pomodoro started`);
      }

      if (macro.vaultFilter !== undefined) {
        setVaultSearchOverride(macro.vaultFilter);
      }
      if (macro.targetTab) {
        setActiveTab(macro.targetTab);
        actions.push(`Opened ${macro.targetTab}`);
      }

      return `Protocol **${macro.name}** executed (${actions.join(' · ')}).`;
    },
    [updateSettings, voice]
  );

  const handleSendMessage = useCallback(
    async (overridePrompt?: string) => {
      const rawText = (overridePrompt ?? input).trim();
      const fileAttachment = overridePrompt ? null : attachedFile;
      if ((!rawText && !fileAttachment) || isGenerating || !activeSession) return;

      const displayPrompt = fileAttachment
        ? `${rawText || 'Analyze and summarize this file.'}\n\n[Attached File: ${fileAttachment.name}]`
        : rawText;

      const prompt = fileAttachment
        ? `${rawText || 'Analyze and summarize the attached file.'}\n\n--- File: ${fileAttachment.name} ---\n${fileAttachment.content.slice(0, 12000)}`
        : rawText;

      setErrorBanner(null);
      if (!overridePrompt) {
        setInput('');
        setAttachedFile(null);
      }
      voice.stopSpeaking();

      const sessionId = activeSession.id;
      const priorHistory = activeSession.messages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const userMsg: ChatMessage = {
        id: `msg-u-${Date.now()}`,
        role: 'user',
        content: displayPrompt,
        timestamp: Date.now(),
      };

      const assistantId = `msg-a-${Date.now() + 1}`;
      const placeholderMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
      };

      const startedAt = performance.now();
      updateSessionMessages(sessionId, (msgs) => [...msgs, userMsg, placeholderMsg]);
      setIsGenerating(true);

      const vaultContext = findRelevantVaultContext(prompt, vaultNotes);
      const academicContext = findAcademicReferenceContext(prompt);
      const memoriesContext = findRelevantTaughtMemories(prompt, taughtMemories);

      const finalizeAssistant = (
        content: string,
        source: ResponseSource,
        modelLabel: string,
        groundingSources?: WebSource[]
      ) => {
        const elapsed = Math.max(1, Math.round(performance.now() - startedAt));
        updateSessionMessages(sessionId, (msgs) =>
          msgs.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content,
                  source,
                  modelLabel,
                  responseTimeMs: elapsed,
                  groundingSources,
                }
              : m
          )
        );
        const shouldSpeakNow =
          settings.voiceEnabled && (settings.autoSpeak || handsFreeRef.current);
        if (shouldSpeakNow) {
          void voice.speak(content, () => {
            if (handsFreeRef.current) {
              void armHandsFreeListener();
            }
          });
        } else if (handsFreeRef.current) {
          void armHandsFreeListener();
        }
      };

      const updateStreamingText = (partial: string, source: ResponseSource, modelLabel: string) => {
        setSessions((prev) =>
          prev.map((s) => {
            if (s.id !== sessionId) return s;
            return {
              ...s,
              messages: s.messages.map((m) =>
                m.id === assistantId ? { ...m, content: partial, source, modelLabel } : m
              ),
            };
          })
        );
      };

      const tryRunLocalLLM = async (): Promise<boolean> => {
        if (!localLLM.isLoaded()) {
          const preferred = LOCAL_MODELS.find((m) => m.id === settings.selectedLocalModelId);
          const cachedProfile =
            preferred && cachedModels[preferred.id]
              ? preferred
              : LOCAL_MODELS.find((m) => cachedModels[m.id]);

          if (cachedProfile && webgpu.supported) {
            const resolvedId = resolveModelIdForDevice(cachedProfile, webgpu.hasF16);
            updateStreamingText(
              `Loading cached offline model (${cachedProfile.name})...`,
              'local-llm',
              cachedProfile.name
            );
            try {
              await localLLM.loadModel(resolvedId, () => {});
              setLoadedModelId(resolvedId);
            } catch {
              return false;
            }
          } else {
            return false;
          }
        }

        const activeProfileName =
          LOCAL_MODELS.find(
            (m) => m.id === localLLM.getLoadedModelId() || m.fallbackF32Id === localLLM.getLoadedModelId()
          )?.name ?? 'Local Neural';

        const combinedVault = [memoriesContext, vaultContext].filter(Boolean).join('\n\n');
        const full = await localLLM.streamAnswer({
          message: prompt,
          history: priorHistory,
          userName: settings.userName,
          vaultContext: combinedVault,
          academicContext,
          temperature: settings.localTemperature,
          maxTokens: settings.localMaxTokens,
          systemNotes: settings.localSystemNotes,
          onDelta: (partial) => updateStreamingText(partial, 'local-llm', activeProfileName),
        });
        await finalizeAssistant(full, 'local-llm', activeProfileName);
        return true;
      };

      const runCloudGemini = async (): Promise<boolean> => {
        userAbortedRef.current = false;
        const controller = new AbortController();
        abortControllerRef.current = controller;
        let receivedAnyData = false;
        const stallTimer = window.setTimeout(() => {
          if (!receivedAnyData) {
            controller.abort();
          }
        }, 11000);

        try {
          const combinedVaultContext = [vaultContext, academicContext]
            .filter(Boolean)
            .join('\n\n');
          const response = await fetch('/api/jarvis/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              message: prompt,
              history: priorHistory,
              userName: settings.userName,
              vaultContext: combinedVaultContext,
              memoriesContext,
            }),
          });

          if (!response.ok || !response.body) {
            const errPayload = await response.json().catch(() => ({}));
            throw new Error(errPayload.error || `Cloud request failed (${response.status})`);
          }

          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let fullText = '';
          let groundingSources: WebSource[] | undefined;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith('data: ')) continue;
              const jsonStr = trimmed.slice(6);
              try {
                const evt = JSON.parse(jsonStr) as {
                  delta?: string;
                  sources?: WebSource[];
                  error?: string;
                };
                if (evt.error) throw new Error(evt.error);
                if (evt.sources && Array.isArray(evt.sources)) {
                  groundingSources = evt.sources;
                }
                if (evt.delta) {
                  if (!receivedAnyData) {
                    receivedAnyData = true;
                    window.clearTimeout(stallTimer);
                  }
                  fullText += evt.delta;
                  updateStreamingText(fullText, 'cloud', 'Cloud · Gemini');
                }
              } catch (parseErr) {
                if (parseErr instanceof Error && parseErr.message !== 'Unexpected end of JSON input') {
                  throw parseErr;
                }
              }
            }
          }

          const finalAnswer = fullText.trim();
          if (!finalAnswer) {
            throw new Error('Empty response received from cloud service.');
          }

          const modelLabel =
            groundingSources && groundingSources.length > 0
              ? 'Cloud · Gemini + Google Search'
              : 'Cloud · Gemini';
          finalizeAssistant(finalAnswer, 'cloud', modelLabel, groundingSources);

          // Persist answer in background for instant (<1ms) future recall
          const qaEntry: CachedQA = {
            id: `qa-${Date.now()}`,
            question: prompt,
            answer: finalAnswer,
            timestamp: Date.now(),
          };
          void saveCachedQA(qaEntry);
          setCachedQAs((prev) => [qaEntry, ...prev].slice(0, 200));
          return true;
        } finally {
          window.clearTimeout(stallTimer);
        }
      };

      const runDeterministicOfflineCore = async () => {
        const result = await runOfflineCoreQuery({
          query: prompt,
          userName: settings.userName,
          vaultNotes,
          cachedQAs,
          taughtMemories,
          hasWebGPUModelReady:
            localLLM.isLoaded() || Object.values(cachedModels).some(Boolean),
        });
        finalizeAssistant(result.answer, result.source, result.modelLabel);
      };

      try {
        if (!fileAttachment) {
          // 1. Voice Macros / Protocols ("TRAVIS, Study Mode", etc.)
          const macroPhrase = rawText
            .toLowerCase()
            .replace(/^(?:hey\s+)?travis[,:\s]+/i, '')
            .replace(/[.!?]+$/, '')
            .trim();
          const matchedMacro = voiceMacros.find((m) =>
            m.phrases.some((p) => p.toLowerCase() === macroPhrase)
          );
          if (matchedMacro) {
            const summary = executeVoiceMacro(matchedMacro);
            finalizeAssistant(summary, 'offline-core', 'Voice Protocol');
            return;
          }

          // 2. Teach & Correct Permanent Memory commands
          const taughtCmd = parseTeachMemoryCommand(rawText);
          if (taughtCmd) {
            const mem: TaughtMemory = {
              id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              trigger: taughtCmd.trigger,
              correction: taughtCmd.correction,
              updatedAt: Date.now(),
            };
            await handleSaveMemory(mem);
            finalizeAssistant(
              `Locked into **Permanent Memory**, ${settings.userName.trim() || 'Sir'}: when asked about **${mem.trigger}**, I will answer **${mem.correction}**`,
              'memory',
              'Permanent Memory'
            );
            return;
          }

          // 3. Natural-language Satellite Recon commands
          const satViewMatch = rawText.match(
            /^(?:(?:hey\s+)?travis[,:\s]+)?(?:show|open|display|view|zoom\s+to)\s+(?:me\s+)?(?:a\s+)?satellite\s+(?:view|map|imagery)\s+(?:of\s+)?(.+)$/i
          );
          const nearbyMatch = rawText.match(
            /^(?:(?:hey\s+)?travis[,:\s]+)?find\s+(.+?)\s+within\s+(\d+(?:\.\d+)?)\s*(km|kilometers?|m|meters?)\b/i
          );
          if (satViewMatch || nearbyMatch || /^(?:open\s+)?satellite\s+recon$/i.test(rawText)) {
            const intentQuery = satViewMatch
              ? satViewMatch[1].trim()
              : nearbyMatch
              ? `${nearbyMatch[1].trim()} within ${nearbyMatch[2]} ${nearbyMatch[3]}`
              : 'Dar es Salaam port';
            const radiusMeters = nearbyMatch
              ? nearbyMatch[3].toLowerCase().startsWith('k')
                ? Number(nearbyMatch[2]) * 1000
                : Number(nearbyMatch[2])
              : undefined;
            setPendingReconQuery({
              id: Date.now(),
              mode: nearbyMatch ? 'nearby' : 'place',
              query: intentQuery,
              radiusMeters,
            });
            setActiveTab('recon');
            finalizeAssistant(
              `Opening **Satellite Recon** for **${intentQuery}**, ${settings.userName.trim() || 'Sir'}.`,
              'offline-core',
              'Satellite Recon'
            );
            return;
          }

          // 4. Smart Reminder creation
          const isReminderCmd =
            /^(?:please\s+)?(?:remind\s+me\s+to|set\s+(?:a\s+)?reminder\s+(?:to|for)?|add\s+reminder\s*:?)\s+.+/i.test(
              rawText
            );
          if (isReminderCmd) {
            const parsed = parseNaturalReminder(rawText);
            const newReminder: SmartReminder = {
              id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              title: parsed.title,
              dueAt: parsed.dueAt,
              category: parsed.category,
              repeat: parsed.repeat,
              completed: false,
              createdAt: Date.now(),
            };
            void saveReminder(newReminder);
            setReminders((prev) => [newReminder, ...prev]);
            const dueLabel = formatReminderDue(newReminder.dueAt).label;
            const repeatNote =
              newReminder.repeat !== 'none' ? ` (${newReminder.repeat})` : '';
            finalizeAssistant(
              `Reminder scheduled, ${settings.userName.trim() || 'Sir'}: **${newReminder.title}** — **${dueLabel}**${repeatNote}. Manage it anytime in **Briefing**.`,
              'offline-core',
              'Wake-Up Protocol · Reminder'
            );
            return;
          }

          if (/^(?:open\s+|launch\s+|start\s+)?(?:mark\s+)?hud\s+scan$/i.test(rawText)) {
            setActiveTab('hud');
            finalizeAssistant(
              `Opening **Mark HUD Scan**, ${settings.userName.trim() || 'Sir'}. Enable your camera or upload an image frame for visual analysis.`,
              'offline-core',
              'Mark HUD Vision'
            );
            return;
          }

          if (/^(?:run\s+|open\s+)?(?:wake[- ]?up\s+protocol|daily\s+briefing)$/i.test(rawText)) {
            setActiveTab('briefing');
            finalizeAssistant(
              `Opening **Wake-Up Protocol**, ${settings.userName.trim() || 'Sir'}. Click **Run Wake-Up Protocol** for your full briefing and reminders.`,
              'offline-core',
              'Wake-Up Protocol'
            );
            return;
          }

          if (/^(?:open\s+)?(?:field\s+pack|survival\s+pack|calculator|graphing\s+calculator)$/i.test(rawText)) {
            setActiveTab('field');
            finalizeAssistant(
              `Opening **Zero-Network Field Utility Pack**, ${settings.userName.trim() || 'Sir'}.`,
              'offline-core',
              'Field Pack'
            );
            return;
          }

          if (/^(?:open\s+|check\s+|connect\s+)?(?:my\s+)?(?:email|gmail|outlook|inbox|email\s+notifications?)$/i.test(rawText)) {
            setActiveTab('email');
            finalizeAssistant(
              `Opening **Email & Notification Hub**, ${settings.userName.trim() || 'Sir'}. Notifications are configured for **${settings.notificationEmail || 'angetilemwaisaka@gmail.com'}** with Gmail and Outlook support.`,
              'offline-core',
              'Email Hub'
            );
            return;
          }

          if (/^(?:switch\s+to\s+|set\s+|make\s+(?:travis\s+)?)?(?:afternoon\s+purple|purple\s+(?:mode|theme|look))$/i.test(rawText)) {
            updateSettings({ themePreference: 'afternoon' });
            finalizeAssistant(
              `Switched TRAVIS to **Afternoon Purple**, ${settings.userName.trim() || 'Sir'}.`,
              'offline-core',
              'Theme · Afternoon Purple'
            );
            return;
          }
        }

        const mode: EngineMode = settings.engineMode;

        if (settings.offlineMode || !isOnline) {
          const fastMem = tryFastMemoryLookup({
            query: prompt,
            vaultNotes,
            cachedQAs,
            taughtMemories,
          });
          if (fastMem?.source === 'memory') {
            finalizeAssistant(fastMem.answer, fastMem.source, fastMem.modelLabel);
            return;
          }
          const instantHit = await tryInstantLocalTool({
            query: prompt,
            userName: settings.userName,
          });
          if (instantHit) {
            finalizeAssistant(instantHit.answer, instantHit.source, instantHit.modelLabel);
          } else if (fastMem) {
            finalizeAssistant(fastMem.answer, fastMem.source, fastMem.modelLabel);
          } else if (mode === 'offline-core') {
            await runDeterministicOfflineCore();
          } else {
            const ranLocal = await tryRunLocalLLM();
            if (!ranLocal) {
              await runDeterministicOfflineCore();
            }
          }
        } else if (mode === 'offline-core') {
          await runDeterministicOfflineCore();
        } else if (mode === 'local-llm') {
          const fastMem = tryFastMemoryLookup({
            query: prompt,
            vaultNotes,
            cachedQAs,
            taughtMemories,
          });
          if (fastMem?.source === 'memory') {
            finalizeAssistant(fastMem.answer, fastMem.source, fastMem.modelLabel);
            return;
          }
          const instantHit = await tryInstantLocalTool({
            query: prompt,
            userName: settings.userName,
          });
          if (instantHit) {
            finalizeAssistant(instantHit.answer, instantHit.source, instantHit.modelLabel);
          } else {
            const ran = await tryRunLocalLLM();
            if (!ran) {
              await runDeterministicOfflineCore();
            }
          }
        } else if (mode === 'cloud') {
          const fastMem = !fileAttachment
            ? tryFastMemoryLookup({ query: prompt, vaultNotes, cachedQAs, taughtMemories })
            : null;
          if (fastMem?.source === 'memory') {
            finalizeAssistant(fastMem.answer, fastMem.source, fastMem.modelLabel);
            return;
          }
          try {
            await runCloudGemini();
          } catch (err) {
            if ((err as Error).name === 'AbortError' && userAbortedRef.current) return;
            const msg = err instanceof Error ? err.message : 'Cloud intelligence unavailable.';
            setErrorBanner(`${msg} — Switched to local offline intelligence.`);
            const ranLocal = await tryRunLocalLLM();
            if (!ranLocal) await runDeterministicOfflineCore();
          }
        } else {
          // Auto mode: Permanent Memory -> <1ms instant tools -> Vault/Cache/Facts -> streaming Gemini
          const fastMem = !fileAttachment
            ? tryFastMemoryLookup({ query: prompt, vaultNotes, cachedQAs, taughtMemories })
            : null;
          if (fastMem?.source === 'memory') {
            finalizeAssistant(fastMem.answer, fastMem.source, fastMem.modelLabel);
            return;
          }
          const instantHit = await tryInstantLocalTool({
            query: prompt,
            userName: settings.userName,
          });
          if (instantHit) {
            finalizeAssistant(instantHit.answer, instantHit.source, instantHit.modelLabel);
          } else {
            const fallbackMem = fastMem ?? (!fileAttachment ? tryInstantFactualAnswer(prompt) : null);
            if (fallbackMem) {
              finalizeAssistant(fallbackMem.answer, fallbackMem.source, fallbackMem.modelLabel);
            } else {
              try {
                await runCloudGemini();
              } catch (err) {
                if ((err as Error).name === 'AbortError' && userAbortedRef.current) return;
                const ranLocal = await tryRunLocalLLM();
                if (!ranLocal) await runDeterministicOfflineCore();
              }
            }
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to complete request.';
        setErrorBanner(msg);
        await runDeterministicOfflineCore();
      } finally {
        abortControllerRef.current = null;
        setIsGenerating(false);
      }
    },
    [
      input,
      attachedFile,
      isGenerating,
      activeSession,
      voice,
      updateSessionMessages,
      vaultNotes,
      taughtMemories,
      voiceMacros,
      executeVoiceMacro,
      handleSaveMemory,
      settings.autoSpeak,
      settings.voiceEnabled,
      settings.selectedLocalModelId,
      settings.localTemperature,
      settings.localMaxTokens,
      settings.localSystemNotes,
      settings.userName,
      settings.engineMode,
      settings.offlineMode,
      cachedModels,
      webgpu.supported,
      webgpu.hasF16,
      cachedQAs,
      isOnline,
    ]
  );

  const armHandsFreeListener = useCallback(async () => {
    if (!handsFreeRef.current) return;
    await voice.startListening((transcript, isFinal) => {
      setInput(transcript);
      if (!isFinal) return;

      const extracted = extractWakeCommand(transcript, settings.wakeWordEnabled);
      if (extracted === null) {
        if (handsFreeRef.current) {
          setTimeout(() => {
            if (handsFreeRef.current) void armHandsFreeListener();
          }, 250);
        }
        return;
      }

      if (extracted === '') {
        setInput('');
        void voice.speak(
          `Yes, ${settings.userName.trim() || 'Sir'}?`,
          () => {
            if (handsFreeRef.current) void armHandsFreeListener();
          }
        );
        return;
      }

      void handleSendMessage(extracted);
    });
  }, [voice, settings.wakeWordEnabled, settings.userName, handleSendMessage]);

  const handleToggleHandsFree = useCallback(() => {
    if (handsFreeActive) {
      handsFreeRef.current = false;
      setHandsFreeActive(false);
      voice.stopListening();
      voice.stopSpeaking();
    } else {
      handsFreeRef.current = true;
      setHandsFreeActive(true);
      setActiveTab('assistant');
      void armHandsFreeListener();
    }
  }, [handsFreeActive, voice, armHandsFreeListener]);

  const handleToggleMic = useCallback(() => {
    if (voice.isListening) {
      voice.stopListening();
      return;
    }
    void voice.startListening((transcript, isFinal) => {
      setInput(transcript);
      if (isFinal && transcript.trim()) {
        void handleSendMessage(transcript.trim());
      }
    });
  }, [voice, handleSendMessage]);

  const handleAttachFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setAttachedFile({ name: file.name, content: text.slice(0, 20000) });
    e.target.value = '';
  }, []);

  const handleSaveVault = useCallback(async (note: VaultNote) => {
    await saveVaultNote(note);
    setVaultNotes((prev) => [note, ...prev.filter((n) => n.id !== note.id)]);
  }, []);

  const handleDeleteVault = useCallback(async (id: string) => {
    await deleteVaultNote(id);
    setVaultNotes((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const handleClearCache = useCallback(async () => {
    await clearCachedQAs();
    setCachedQAs([]);
  }, []);

  const handleAddReminder = useCallback(async (reminder: SmartReminder) => {
    await saveReminder(reminder);
    setReminders((prev) => [reminder, ...prev.filter((r) => r.id !== reminder.id)]);
  }, []);

  const handleToggleReminderComplete = useCallback(async (reminder: SmartReminder) => {
    if (!reminder.completed && reminder.repeat !== 'none') {
      const nextDue = computeNextRecurrence(reminder.dueAt, reminder.repeat);
      if (nextDue) {
        const rescheduled: SmartReminder = {
          ...reminder,
          dueAt: nextDue,
          completed: false,
          notifiedAt: undefined,
        };
        await saveReminder(rescheduled);
        setReminders((prev) => prev.map((r) => (r.id === reminder.id ? rescheduled : r)));
        setDueAlertReminder((curr) => (curr?.id === reminder.id ? null : curr));
        return;
      }
    }

    const updated: SmartReminder = { ...reminder, completed: !reminder.completed };
    await saveReminder(updated);
    setReminders((prev) => prev.map((r) => (r.id === reminder.id ? updated : r)));
    if (updated.completed) {
      setDueAlertReminder((curr) => (curr?.id === reminder.id ? null : curr));
    }
  }, []);

  const handleSnoozeReminder = useCallback(async (reminder: SmartReminder, minutes: number) => {
    const updated: SmartReminder = {
      ...reminder,
      dueAt: Date.now() + minutes * 60_000,
      completed: false,
      notifiedAt: undefined,
    };
    await saveReminder(updated);
    setReminders((prev) => prev.map((r) => (r.id === reminder.id ? updated : r)));
    setDueAlertReminder((curr) => (curr?.id === reminder.id ? null : curr));
  }, []);

  const handleDeleteReminder = useCallback(async (id: string) => {
    await deleteReminder(id);
    setReminders((prev) => prev.filter((r) => r.id !== id));
    setDueAlertReminder((curr) => (curr?.id === id ? null : curr));
  }, []);

  const handleSaveScan = useCallback(async (scan: HudScanResult) => {
    await saveHudScan(scan);
    setHudScans((prev) => [scan, ...prev.filter((s) => s.id !== scan.id)].slice(0, 30));
  }, []);

  const handleDeleteScan = useCallback(async (id: string) => {
    await deleteHudScan(id);
    setHudScans((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const handleSaveScanToVault = useCallback(
    async (title: string, content: string) => {
      const note: VaultNote = {
        id: `vault-scan-${Date.now()}`,
        title,
        category: 'HUD Scan',
        content,
        updatedAt: Date.now(),
      };
      await handleSaveVault(note);
    },
    [handleSaveVault]
  );

  const handleSendScanToChat = useCallback(
    (promptText: string) => {
      setActiveTab('assistant');
      void handleSendMessage(promptText);
    },
    [handleSendMessage]
  );

  const activeEngineLabel = useMemo(() => {
    if (settings.engineMode === 'offline-core') return 'Offline Core';
    if (loadedModelId) {
      const name =
        LOCAL_MODELS.find(
          (m) => m.id === loadedModelId || m.fallbackF32Id === loadedModelId
        )?.name ?? 'Local Neural';
      return `On-Device · ${name}`;
    }
    if (settings.offlineMode || !isOnline) return 'Offline Core (Zero-Network)';
    if (settings.engineMode === 'local-llm') return 'Local Neural (Not Loaded)';
    return 'Hybrid Auto';
  }, [settings.engineMode, settings.offlineMode, loadedModelId, isOnline]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[var(--j-bg)] text-[#E2E8F0] transition-colors duration-300">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Workspace Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[var(--j-border)] bg-[var(--j-sidebar)] transition-transform duration-200 md:static md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="border-b border-[var(--j-border)] p-3 space-y-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab('vault');
              setSidebarOpen(false);
            }}
            className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'vault'
                ? 'bg-[var(--j-surface-hover)] text-[var(--j-accent-text)]'
                : 'text-slate-300 hover:bg-[var(--j-surface)] hover:text-slate-100'
            }`}
          >
            <span className="flex items-center gap-2 whitespace-nowrap">
              <BookOpen className="w-3.5 h-3.5" />
              Knowledge Vault
            </span>
            <span className="tabular-nums text-slate-400">{vaultNotes.length}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('briefing');
              setSidebarOpen(false);
            }}
            className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'briefing'
                ? 'bg-[var(--j-surface-hover)] text-[var(--j-accent-text)]'
                : 'text-slate-300 hover:bg-[var(--j-surface)] hover:text-slate-100'
            }`}
          >
            <span className="flex items-center gap-2 whitespace-nowrap">
              <BellRing className="w-3.5 h-3.5" />
              Wake-Up Briefing
            </span>
            <span className="tabular-nums text-slate-400">
              {reminders.filter((r) => !r.completed).length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('email');
              setSidebarOpen(false);
            }}
            className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'email'
                ? 'bg-[var(--j-surface-hover)] text-[var(--j-accent-text)]'
                : 'text-slate-300 hover:bg-[var(--j-surface)] hover:text-slate-100'
            }`}
          >
            <span className="flex items-center gap-2 whitespace-nowrap">
              <Mail className="w-3.5 h-3.5" />
              Email &amp; Alerts
            </span>
            <span className="text-[11px] text-slate-400">Gmail/Outlook</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('memory');
              setSidebarOpen(false);
            }}
            className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'memory'
                ? 'bg-[var(--j-surface-hover)] text-[var(--j-accent-text)]'
                : 'text-slate-300 hover:bg-[var(--j-surface)] hover:text-slate-100'
            }`}
          >
            <span className="flex items-center gap-2 whitespace-nowrap">
              <Brain className="w-3.5 h-3.5" />
              Teach &amp; Correct
            </span>
            <span className="tabular-nums text-slate-400">{taughtMemories.length}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('brain');
              setSidebarOpen(false);
            }}
            className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'brain'
                ? 'bg-[var(--j-surface-hover)] text-[var(--j-accent-text)]'
                : 'text-slate-300 hover:bg-[var(--j-surface)] hover:text-slate-100'
            }`}
          >
            <span className="flex items-center gap-2 whitespace-nowrap">
              <Cpu className="w-3.5 h-3.5" />
              Offline Brain
            </span>
            <span className="text-[11px] text-slate-400">
              {loadedModelId ? 'Loaded' : 'WebGPU'}
            </span>
          </button>
        </div>

        <div className="flex h-12 items-center justify-between border-b border-[var(--j-border)] px-4">
          <span className="text-xs font-medium text-slate-400">Briefing History</span>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="p-1 text-slate-400 hover:text-slate-100 md:hidden cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {sessions.map((session) => {
            const isSelected = session.id === activeSession?.id;
            return (
              <div
                key={session.id}
                className={`group flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs transition-colors ${
                  isSelected
                    ? 'bg-[var(--j-surface-hover)] text-slate-100 font-medium'
                    : 'text-slate-400 hover:bg-[var(--j-surface)] hover:text-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveSessionId(session.id);
                    setActiveTab('assistant');
                    setSidebarOpen(false);
                  }}
                  className="flex-1 truncate text-left cursor-pointer"
                >
                  {session.title}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSession(session.id)}
                  aria-label={`Delete ${session.title}`}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-slate-500 hover:text-rose-400 transition-opacity cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Sidebar Footer: Connectivity Summary + PWA Install */}
        <div className="border-t border-[var(--j-border)] p-4 space-y-3">
          <div className="space-y-1 text-xs text-slate-400">
            <div className="flex items-center justify-between">
              <span>Mode</span>
              <span className="text-[var(--j-accent-text)]">
                {settings.offlineMode
                  ? 'Offline Mode'
                  : isOnline
                  ? 'Online'
                  : 'No Network'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Look</span>
              <span className="text-slate-200">
                {PERIOD_PALETTES[activePeriod].label}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Active Engine</span>
              <span className="text-slate-200 truncate max-w-[125px] text-right">
                {activeEngineLabel}
              </span>
            </div>
            <div className="flex items-center justify-between tabular-nums">
              <span>Vault Entries</span>
              <span className="text-slate-200">{vaultNotes.length}</span>
            </div>
          </div>

          <PWAInstallButton />
        </div>
      </aside>

      {/* Primary Workspace */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Strict 3-Zone Top Bar Contract */}
        <header className="flex h-14 items-center justify-between gap-8 border-b border-[var(--j-border)] bg-[var(--j-bg)] px-6 shrink-0">
          {/* Zone 1: Single-element brand wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="p-1.5 -ml-1.5 text-slate-400 hover:text-slate-100 md:hidden cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('assistant')}
              className="flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <img
                src="/assets/aistudio/watermarked_img_4384700097209981653_0090d63e.jpg"
                alt="TRAVIS logo"
                className="h-7 w-7 rounded-lg object-cover border border-[var(--j-accent-border)] shadow-sm shrink-0"
              />
              <span>TRAVIS</span>
            </button>
          </div>

          {/* Zone 2: Clean single-line text nav links (5 concise links) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {(
              [
                { id: 'assistant', label: 'Assistant' },
                { id: 'recon', label: 'Recon' },
                { id: 'hud', label: 'HUD Scan' },
                { id: 'field', label: 'Field Pack' },
                { id: 'voice', label: 'Voice' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'border-[var(--j-accent)] text-slate-100'
                      : 'border-transparent text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleNewBriefing}
              className="flex items-center gap-1.5 rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Briefing
            </button>
          </div>
        </header>

        {/* Mobile Tab Switcher Bar */}
        <div className="flex md:hidden items-center gap-1 overflow-x-auto border-b border-[var(--j-border)] bg-[var(--j-sidebar)] px-2 py-2 text-xs font-medium shrink-0">
          {(
            [
              { id: 'assistant', label: 'Assistant' },
              { id: 'recon', label: 'Recon' },
              { id: 'hud', label: 'HUD Scan' },
              { id: 'field', label: 'Field Pack' },
              { id: 'briefing', label: 'Briefing' },
              { id: 'email', label: 'Email' },
              { id: 'vault', label: 'Vault' },
              { id: 'memory', label: 'Teach' },
              { id: 'brain', label: 'Brain' },
              { id: 'voice', label: 'Voice' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1.5 rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id
                  ? 'bg-[var(--j-surface-hover)] text-[var(--j-accent-text)]'
                  : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Google Maps Platform Demo Quota Exceeded Banner */}
        {gmpQuotaExceeded && (
          <div className="border-b border-amber-500/40 bg-amber-500/15 px-6 py-2 text-xs text-amber-100 shrink-0">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  Google Maps Platform temporary demo quota reached.{' '}
                  <a
                    href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-semibold text-amber-200 hover:text-white"
                  >
                    Learn how to attach your own Maps billing key
                  </a>
                  .
                </span>
              </div>
              <button
                type="button"
                onClick={() => setGmpQuotaExceeded(false)}
                aria-label="Dismiss Maps quota notice"
                className="text-amber-200 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Voice Macro Pomodoro Timer Banner */}
        {pomodoro?.active && (
          <div className="border-b border-[var(--j-accent-border)] bg-[var(--j-accent-soft)] px-6 py-2 shrink-0">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-slate-100">
                <Timer className="w-4 h-4 text-[var(--j-accent-text)] shrink-0" />
                <span className="font-semibold">{pomodoro.label}</span>
                <span className="font-mono text-[var(--j-accent-text)] tabular-nums">
                  {(() => {
                    const secs = Math.max(0, Math.ceil((pomodoro.endsAt - pomodoroNow) / 1000));
                    const mins = Math.floor(secs / 60);
                    const rem = secs % 60;
                    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
                  })()}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPomodoro(null)}
                className="rounded-md border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-1 text-slate-200 hover:bg-[var(--j-surface-hover)] cursor-pointer"
              >
                End Timer
              </button>
            </div>
          </div>
        )}

        <OfflineBanner
          forceOffline={settings.offlineMode}
          onDisableOffline={() =>
            updateSettings({ offlineMode: false, engineMode: 'auto', voiceEngine: 'auto' })
          }
        />

        {/* Proactive Due-Reminder Banner */}
        {dueAlertReminder && (
          <div className="border-b border-[var(--j-accent-border)] bg-[var(--j-accent-soft)] px-6 py-2.5 shrink-0">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-slate-100">
                <BellRing className="w-4 h-4 text-[var(--j-accent-text)] shrink-0" />
                <span className="font-semibold">Reminder Due:</span>
                <span>{dueAlertReminder.title}</span>
                <span className="text-slate-400 tabular-nums">
                  · {formatReminderDue(dueAlertReminder.dueAt).label}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleReminderComplete(dueAlertReminder)}
                  className="flex items-center gap-1 rounded-md bg-[var(--j-accent)] px-2.5 py-1 font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Complete
                </button>
                <button
                  type="button"
                  onClick={() => void handleSnoozeReminder(dueAlertReminder, 15)}
                  className="flex items-center gap-1 rounded-md border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-1 text-slate-200 hover:bg-[var(--j-surface-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" />
                  +15m
                </button>
                {settings.voiceEnabled && (
                  <button
                    type="button"
                    onClick={() =>
                      void voice.speak(
                        `Reminder, ${settings.userName.trim() || 'Sir'}: ${dueAlertReminder.title}.`
                      )
                    }
                    className="flex items-center gap-1 rounded-md border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-1 text-slate-200 hover:bg-[var(--j-surface-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Speak
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDueAlertReminder(null)}
                  aria-label="Dismiss reminder alert"
                  className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Viewport Content */}
        <main className="relative flex-1 overflow-y-auto">
          {/* Official T.R.A.V.I.S. Emblem Background Layer */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 md:left-64 top-14 bottom-7 z-0 overflow-hidden"
          >
            <img
              src="/assets/aistudio/watermarked_img_4384700097209981653_0090d63e.jpg"
              alt=""
              className="h-full w-full object-cover object-center opacity-30 scale-105"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 45%, rgba(8,16,26,0.48) 0%, var(--j-bg) 82%)',
              }}
            />
          </div>

          <div className="relative z-10 min-h-full flex flex-col">
          {activeTab === 'assistant' && (
            <div className="flex flex-1 flex-col">
              {/* Workspace Toolbar: Engine Mode Selector */}
              <div className="border-b border-[var(--j-border)] bg-[var(--j-toolbar)] px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      const nextOffline = !settings.offlineMode;
                      updateSettings({
                        offlineMode: nextOffline,
                        engineMode: nextOffline ? 'local-llm' : 'auto',
                        voiceEngine: nextOffline ? 'offline' : 'auto',
                      });
                    }}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      settings.offlineMode
                        ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)]'
                        : 'border border-[var(--j-border)] bg-[var(--j-input)] text-slate-300 hover:text-slate-100'
                    }`}
                  >
                    {settings.offlineMode ? (
                      <WifiOff className="w-3.5 h-3.5" />
                    ) : (
                      <Wifi className="w-3.5 h-3.5" />
                    )}
                    {settings.offlineMode ? 'Offline Mode: On' : 'Offline Mode: Off'}
                  </button>

                  <div className="flex items-center gap-1 rounded-lg bg-[var(--j-input)] p-1 border border-[var(--j-border)]">
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 'local-llm', label: 'Local Neural' },
                        { id: 'offline-core', label: 'Offline Core' },
                        { id: 'cloud', label: 'Cloud' },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => {
                          if (mode.id === 'cloud' || mode.id === 'auto') {
                            updateSettings({
                              offlineMode: false,
                              engineMode: mode.id,
                              voiceEngine: 'auto',
                            });
                          } else {
                            updateSettings({ engineMode: mode.id });
                          }
                        }}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          settings.engineMode === mode.id
                            ? 'bg-[var(--j-surface-hover)] text-[var(--j-accent-text)]'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  {voice.sttSupported && (
                    <button
                      type="button"
                      onClick={handleToggleHandsFree}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        handsFreeActive
                          ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)]'
                          : 'border border-[var(--j-border)] bg-[var(--j-input)] text-slate-300 hover:text-slate-100'
                      }`}
                    >
                      <Radio className="w-3.5 h-3.5" />
                      {handsFreeActive ? 'Hands-Free Active' : 'Hands-Free Voice'}
                    </button>
                  )}

                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span>{activeEngineLabel}</span>
                    {!loadedModelId && webgpu.supported && (
                      <>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('brain')}
                          className="text-[var(--j-accent-text)] hover:text-white underline underline-offset-4 cursor-pointer"
                        >
                          Load Offline Neural Model
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Conversation Area */}
              <div className="flex-1 overflow-y-auto px-6 py-6">
                {activeSession && activeSession.messages.length === 0 ? (
                  <div className="mx-auto flex h-full max-w-3xl flex-col items-center justify-center py-8 text-center">
                    <JarvisCore
                      state={coreState}
                      period={activePeriod}
                      size="lg"
                      audioLevel={voice.audioLevel}
                    />

                    <h1 className="mt-6 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-100 text-balance">
                      {getGreeting(settings.userName)}
                    </h1>
                    <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-400">
                      Ask anything—science, coding, mathematics, personal notes, or daily decisions. Switch to Offline Core anytime or cache an on-device model in Offline Brain for full neural answers without internet.
                    </p>

                    <div className="mt-8 grid w-full grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                      {STARTER_PROMPTS.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => void handleSendMessage(item.prompt)}
                          className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-4 hover:border-[var(--j-accent-border)] hover:bg-[var(--j-surface-hover)] transition-colors cursor-pointer"
                        >
                          <div className="text-xs font-medium text-[var(--j-accent-text)]">
                            {item.label}
                          </div>
                          <div className="mt-1 text-sm text-slate-200 line-clamp-2">
                            {item.prompt}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="mx-auto max-w-3xl space-y-6 pb-4">
                    {activeSession?.messages.map((msg) => {
                      const isUser = msg.role === 'user';
                      return (
                        <div
                          key={msg.id}
                          className={`flex gap-4 ${
                            isUser ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          {!isUser && (
                            <div className="pt-1 hidden sm:block">
                              <JarvisCore
                                state={
                                  isGenerating &&
                                  msg.id ===
                                    activeSession.messages[
                                      activeSession.messages.length - 1
                                    ]?.id
                                    ? 'thinking'
                                    : voice.isSpeaking &&
                                      msg.id ===
                                        activeSession.messages[
                                          activeSession.messages.length - 1
                                        ]?.id
                                    ? 'speaking'
                                    : 'idle'
                                }
                                period={activePeriod}
                                size="sm"
                                audioLevel={voice.audioLevel}
                              />
                            </div>
                          )}

                          <div
                            className={`max-w-[85%] rounded-xl px-4 py-3.5 ${
                              isUser
                                ? 'bg-[var(--j-surface-hover)] text-slate-100 border border-[var(--j-border)]'
                                : 'bg-[var(--j-surface)] border border-[var(--j-border)] text-slate-200 w-full'
                            }`}
                          >
                            {!isUser && (
                              <div className="mb-2 flex items-center justify-between gap-4 border-b border-[var(--j-border)] pb-2 text-xs text-slate-400">
                                <div className="flex items-center gap-2 truncate">
                                  <span className="font-semibold text-slate-200">
                                    TRAVIS
                                  </span>
                                  {msg.modelLabel && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{msg.modelLabel}</span>
                                    </>
                                  )}
                                  {typeof msg.responseTimeMs === 'number' && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="tabular-nums font-mono">
                                        {msg.responseTimeMs < 1000
                                          ? `${msg.responseTimeMs} ms`
                                          : `${(msg.responseTimeMs / 1000).toFixed(1)} s`}
                                      </span>
                                    </>
                                  )}
                                </div>

                                <div className="flex items-center gap-3 shrink-0">
                                  {msg.content && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (correctingMsgId === msg.id) {
                                          setCorrectingMsgId(null);
                                        } else {
                                          setCorrectingMsgId(msg.id);
                                          setCorrectionDraft(msg.content);
                                        }
                                      }}
                                      className="flex items-center gap-1 text-slate-400 hover:text-[var(--j-accent-text)] transition-colors cursor-pointer"
                                    >
                                      <Edit3 className="w-3 h-3" />
                                      <span>Correct</span>
                                    </button>
                                  )}

                                  {msg.content && settings.voiceEnabled && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        voice.isSpeaking
                                          ? voice.stopSpeaking()
                                          : voice.speak(msg.content)
                                      }
                                      className="flex items-center gap-1 text-slate-400 hover:text-[var(--j-accent-text)] transition-colors shrink-0 cursor-pointer"
                                    >
                                      <Volume2 className="w-3.5 h-3.5" />
                                      <span>{voice.isSpeaking ? 'Stop' : 'Speak'}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}

                            {isUser ? (
                              <p className="text-[15px] leading-relaxed whitespace-pre-wrap">
                                {msg.content}
                              </p>
                            ) : msg.content ? (
                              <MarkdownText content={msg.content} />
                            ) : (
                              <p className="text-sm text-slate-400">
                                Processing request...
                              </p>
                            )}

                            {!isUser && msg.groundingSources && msg.groundingSources.length > 0 && (
                              <div className="mt-3 border-t border-[var(--j-border)] pt-2.5 space-y-1.5">
                                <div className="text-[11px] font-medium text-slate-400">
                                  Google Search Sources
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {msg.groundingSources.map((src) => (
                                    <a
                                      key={src.uri}
                                      href={src.uri}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 rounded-md border border-[var(--j-border)] bg-[var(--j-input)] px-2 py-1 text-[11px] text-[var(--j-accent-text)] hover:border-[var(--j-accent-border)] hover:text-white transition-colors"
                                    >
                                      <span className="truncate max-w-[200px]">{src.title}</span>
                                      <ExternalLink className="w-3 h-3 shrink-0" />
                                    </a>
                                  ))}
                                </div>
                              </div>
                            )}

                            {!isUser && correctingMsgId === msg.id && (
                              <div className="mt-3 border-t border-[var(--j-border)] pt-3 space-y-2">
                                <div className="text-[11px] font-medium text-[var(--j-accent-text)]">
                                  Teach &amp; Correct Permanent Memory for this prompt:
                                </div>
                                <textarea
                                  rows={2}
                                  value={correctionDraft}
                                  onChange={(e) => setCorrectionDraft(e.target.value)}
                                  className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[var(--j-accent)]"
                                />
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setCorrectingMsgId(null)}
                                    className="rounded-md border border-[var(--j-border)] px-2.5 py-1 text-xs text-slate-300 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const idx = activeSession.messages.findIndex(
                                        (m) => m.id === msg.id
                                      );
                                      const prevUser =
                                        idx > 0 ? activeSession.messages[idx - 1] : null;
                                      const trigger =
                                        prevUser?.role === 'user'
                                          ? prevUser.content
                                          : msg.content.slice(0, 60);
                                      if (correctionDraft.trim()) {
                                        void handleSaveMemory({
                                          id: `mem-${Date.now()}`,
                                          trigger,
                                          correction: correctionDraft.trim(),
                                          updatedAt: Date.now(),
                                        });
                                        updateSessionMessages(activeSession.id, (msgs) =>
                                          msgs.map((m) =>
                                            m.id === msg.id
                                              ? {
                                                  ...m,
                                                  content: correctionDraft.trim(),
                                                  source: 'memory',
                                                  modelLabel: 'Permanent Memory (Corrected)',
                                                }
                                              : m
                                          )
                                        );
                                      }
                                      setCorrectingMsgId(null);
                                    }}
                                    className="rounded-md bg-[var(--j-accent)] px-3 py-1 text-xs font-semibold text-[var(--j-on-accent)] cursor-pointer"
                                  >
                                    Save Permanent Rule
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              {/* Error / Speech Notice */}
              {(errorBanner || voice.speechError) && (
                <div className="mx-auto w-full max-w-3xl px-6 pb-2">
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--j-accent-border)] bg-[var(--j-accent-soft)] px-3.5 py-2 text-xs text-slate-200">
                    <span>{errorBanner ?? voice.speechError}</span>
                    <button
                      type="button"
                      onClick={() => setErrorBanner(null)}
                      aria-label="Dismiss notice"
                      className="text-[var(--j-accent-text)] hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Bottom Input Composer */}
              <div className="border-t border-[var(--j-border)] bg-[var(--j-bg)] px-6 py-4 shrink-0">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendMessage();
                  }}
                  className="mx-auto max-w-3xl rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-2.5 focus-within:border-[var(--j-accent-border)] transition-colors space-y-2"
                >
                  {attachedFile && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-1.5 text-xs text-slate-300">
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="w-3.5 h-3.5 text-[var(--j-accent)] shrink-0" />
                        <span className="truncate">{attachedFile.name}</span>
                        <span className="text-slate-500 tabular-nums">
                          · {Math.round(attachedFile.content.length / 1024) || 1} KB
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAttachedFile(null)}
                        aria-label="Remove attached file"
                        className="text-slate-400 hover:text-slate-100 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-end gap-2.5">
                    <input
                      ref={chatFileInputRef}
                      type="file"
                      accept=".txt,.md,.json,.csv,.log,.ts,.tsx,.js,.py"
                      onChange={handleAttachFile}
                      className="hidden"
                    />

                    <button
                      type="button"
                      onClick={() => chatFileInputRef.current?.click()}
                      title="Attach local text or code file"
                      aria-label="Attach local file"
                      className="flex items-center justify-center rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-2.5 text-slate-300 hover:text-slate-100 hover:bg-[var(--j-surface-hover)] transition-colors shrink-0 cursor-pointer"
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('hud')}
                      title="Open Mark HUD Scan (Camera & Visual Scanner)"
                      aria-label="Open Mark HUD Scan"
                      className="flex items-center justify-center rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-2.5 text-slate-300 hover:text-slate-100 hover:bg-[var(--j-surface-hover)] transition-colors shrink-0 cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('recon')}
                      title="Open Satellite Recon & Stark Tracker"
                      aria-label="Open Satellite Recon"
                      className="flex items-center justify-center rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-2.5 text-slate-300 hover:text-slate-100 hover:bg-[var(--j-surface-hover)] transition-colors shrink-0 cursor-pointer"
                    >
                      <Satellite className="w-4 h-4" />
                    </button>

                    <textarea
                      rows={1}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          void handleSendMessage();
                        }
                      }}
                      placeholder={
                        voice.isTranscribing
                          ? 'Transcribing audio...'
                          : voice.isListening
                          ? handsFreeActive && settings.wakeWordEnabled
                            ? 'Listening for "Hey Travis"...'
                            : 'Listening...'
                          : 'Ask TRAVIS anything or attach a local file...'
                      }
                      className="max-h-36 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                    />

                    {voice.sttSupported && (
                      <button
                        type="button"
                        onClick={handleToggleMic}
                        aria-label={voice.isListening ? 'Stop listening' : 'Voice input'}
                        className={`flex items-center justify-center rounded-lg p-2.5 transition-colors shrink-0 cursor-pointer ${
                          voice.isListening
                            ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)]'
                            : 'border border-[var(--j-border)] bg-[var(--j-input)] text-slate-300 hover:text-slate-100 hover:bg-[var(--j-surface-hover)]'
                        }`}
                      >
                        {voice.isListening ? (
                          <MicOff className="w-4 h-4" />
                        ) : (
                          <Mic className="w-4 h-4" />
                        )}
                      </button>
                    )}

                    {isGenerating ? (
                      <button
                        type="button"
                        onClick={handleStopGenerating}
                        className="flex items-center gap-1.5 rounded-lg bg-rose-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5" />
                        Stop
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={!input.trim() && !attachedFile}
                        className="flex items-center gap-1.5 rounded-lg bg-[var(--j-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Send
                      </button>
                    )}
                  </div>
                </form>
              </div>
            </div>
          )}

          {activeTab === 'recon' && (
            <SatelliteReconPanel
              isOnline={isOnline}
              offlineMode={settings.offlineMode}
              userName={settings.userName}
              pendingQueryIntent={pendingReconQuery}
              initialPairParams={initialPairParams}
              onClearPairParams={() => setInitialPairParams(null)}
              onOpenHudScan={() => setActiveTab('hud')}
            />
          )}

          {activeTab === 'hud' && (
            <MarkHudScanPanel
              userName={settings.userName}
              isOnline={isOnline}
              offlineMode={settings.offlineMode}
              scans={hudScans}
              isSpeaking={voice.isSpeaking}
              onSaveScan={handleSaveScan}
              onDeleteScan={handleDeleteScan}
              onSaveToVault={handleSaveScanToVault}
              onSendToChat={handleSendScanToChat}
              onSpeak={(text) => void voice.speak(text)}
              onStopSpeaking={voice.stopSpeaking}
            />
          )}

          {activeTab === 'field' && (
            <FieldUtilityPanel
              isOnline={isOnline && !settings.offlineMode}
              onSpeak={(text) => void voice.speak(text)}
            />
          )}

          {activeTab === 'briefing' && (
            <WakeUpProtocolPanel
              userName={settings.userName}
              reminders={reminders}
              vaultNotes={vaultNotes}
              isOnline={isOnline}
              offlineMode={settings.offlineMode}
              isSpeaking={voice.isSpeaking}
              onAddReminder={handleAddReminder}
              onToggleComplete={handleToggleReminderComplete}
              onSnoozeReminder={handleSnoozeReminder}
              onDeleteReminder={handleDeleteReminder}
              onSpeak={(text) => void voice.speak(text)}
              onStopSpeaking={voice.stopSpeaking}
            />
          )}

          {activeTab === 'email' && (
            <EmailNotificationsPanel
              settings={settings}
              isOnline={isOnline && !settings.offlineMode}
              reminders={reminders}
              vaultNotes={vaultNotes}
              onUpdateSettings={updateSettings}
              onSendToChat={handleSendScanToChat}
            />
          )}

          {activeTab === 'memory' && (
            <TeachMemoryPanel
              memories={taughtMemories}
              onSaveMemory={handleSaveMemory}
              onDeleteMemory={handleDeleteMemory}
            />
          )}

          {activeTab === 'brain' && (
            <OfflineBrainPanel
              webgpu={webgpu}
              cachedModels={cachedModels}
              settings={settings}
              loadedModelId={loadedModelId}
              loadingModelId={loadingModelId}
              loadProgress={loadProgress}
              loadStatusText={loadStatusText}
              loadError={loadError}
              isOnline={isOnline}
              onUpdateSettings={updateSettings}
              onSelectAndLoadModel={handleSelectAndLoadModel}
              onUnloadModel={handleUnloadModel}
              onDeleteModelCache={handleDeleteModelCache}
            />
          )}

          {activeTab === 'vault' && (
            <KnowledgeVaultPanel
              notes={vaultNotes}
              cachedQACount={cachedQAs.length}
              initialSearch={vaultSearchOverride}
              onSaveNote={handleSaveVault}
              onDeleteNote={handleDeleteVault}
              onClearQACache={handleClearCache}
            />
          )}

          {activeTab === 'voice' && (
            <VoiceSettingsPanel
              settings={settings}
              activePeriod={activePeriod}
              voices={voice.voices}
              ttsSupported={voice.ttsSupported}
              sttSupported={voice.sttSupported}
              isOnline={effectiveOnline}
              isSpeaking={voice.isSpeaking}
              macros={voiceMacros}
              onUpdateSettings={updateSettings}
              onTestVoice={() =>
                void voice.speak(
                  `At your service, ${
                    settings.userName.trim() || 'Sir'
                  }. Voice synthesis and offline systems are fully operational.`
                )
              }
              onStopVoice={voice.stopSpeaking}
              onRunMacro={(macro) => {
                void executeVoiceMacro(macro);
              }}
              onSaveMacro={handleSaveMacro}
              onDeleteMacro={handleDeleteMacro}
            />
          )}
          </div>
        </main>

        <footer className="border-t border-[var(--j-border)] bg-[var(--j-bg)] px-6 py-1.5 text-center text-[11px] font-medium tracking-wide text-slate-400 shrink-0">
          T.R.A.V.I.S Is not a human is 99%sure
        </footer>
      </div>
    </div>
  );
}
