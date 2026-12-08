import type { ThemePreference } from '../lib/theme';

export type EngineMode = 'auto' | 'local-llm' | 'offline-core' | 'cloud';

export type ResponseSource = 'local-llm' | 'offline-core' | 'cloud' | 'vault' | 'memory';

export type ActiveTab =
  | 'assistant'
  | 'recon'
  | 'hud'
  | 'field'
  | 'briefing'
  | 'email'
  | 'vault'
  | 'memory'
  | 'brain'
  | 'voice';

export type ReminderCategory = 'focus' | 'health' | 'errand' | 'meeting' | 'routine';
export type ReminderRepeat = 'none' | 'daily' | 'weekdays';

export interface SmartReminder {
  id: string;
  title: string;
  dueAt: number;
  category: ReminderCategory;
  repeat: ReminderRepeat;
  completed: boolean;
  notifiedAt?: number;
  createdAt: number;
}

export interface HudScanResult {
  id: string;
  imageDataUrl: string;
  prompt: string;
  analysis: string;
  engineLabel: string;
  timestamp: number;
}

export interface TaughtMemory {
  id: string;
  trigger: string;
  correction: string;
  note?: string;
  updatedAt: number;
}

export interface VoiceMacro {
  id: string;
  name: string;
  phrases: string[];
  description: string;
  themePreference?: ThemePreference;
  pomodoroMinutes?: number;
  pomodoroLabel?: string;
  muteVoice?: boolean;
  targetTab?: ActiveTab;
  vaultFilter?: string;
  engineMode?: EngineMode;
  builtIn?: boolean;
  updatedAt: number;
}

export interface PomodoroState {
  active: boolean;
  label: string;
  durationMinutes: number;
  endsAt: number;
}

export interface ReconQueryIntent {
  id: number;
  mode: 'place' | 'nearby' | 'coordinates';
  query: string;
  radiusMeters?: number;
  lat?: number;
  lng?: number;
}

export interface PairedDevice {
  deviceId: string;
  deviceName: string;
  lat: number;
  lng: number;
  accuracy?: number;
  speed?: number | null;
  heading?: number | null;
  altitude?: number | null;
  updatedAt: number;
}

export interface RadarTarget {
  id: string;
  kind: 'iss' | 'starlink' | 'flight' | 'ship';
  name: string;
  lat: number;
  lng: number;
  altitudeMeters?: number;
  velocityMs?: number;
  heading?: number;
  subtitle: string;
  source: string;
  updatedAt: number;
}

export interface WebSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  source?: ResponseSource;
  modelLabel?: string;
  responseTimeMs?: number;
  groundingSources?: WebSource[];
}

export interface ConversationSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface VaultNote {
  id: string;
  title: string;
  category: string;
  content: string;
  updatedAt: number;
}

export interface CachedQA {
  id: string;
  question: string;
  answer: string;
  timestamp: number;
}

export type VoiceEngineMode = 'auto' | 'offline' | 'studio';

export interface JarvisSettings {
  userName: string;
  offlineMode: boolean;
  themePreference: ThemePreference;
  engineMode: EngineMode;
  selectedLocalModelId: string;
  localTemperature: number;
  localMaxTokens: number;
  localSystemNotes: string;
  voiceEnabled: boolean;
  autoSpeak: boolean;
  voiceEngine: VoiceEngineMode;
  studioVoiceName: 'Charon' | 'Fenrir' | 'Kore' | 'Puck' | 'Zephyr';
  handsFreeEnabled: boolean;
  wakeWordEnabled: boolean;
  voiceRate: number;
  voicePitch: number;
  voiceURI: string;
  notificationEmail: string;
  emailNotificationsEnabled: boolean;
}

export interface LocalModelProfile {
  id: string;
  fallbackF32Id: string;
  name: string;
  parameters: string;
  approxDownload: string;
  vramMB: number;
  summary: string;
  recommended?: boolean;
}

export interface WebGPUCapabilities {
  supported: boolean;
  hasF16: boolean;
  adapterName: string;
}
