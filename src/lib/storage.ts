import type {
  CachedQA,
  ConversationSession,
  HudScanResult,
  JarvisSettings,
  SmartReminder,
  TaughtMemory,
  VaultNote,
  VoiceMacro,
} from '../types/jarvis';

const DB_NAME = 'jarvis_offline_db';
const DB_VERSION = 3;
const STORE_SESSIONS = 'sessions';
const STORE_VAULT = 'vault';
const STORE_CACHE = 'qa_cache';
const STORE_REMINDERS = 'reminders';
const STORE_HUD_SCANS = 'hud_scans';
const STORE_MEMORIES = 'taught_memories';
const STORE_MACROS = 'voice_macros';
const SETTINGS_KEY = 'travis_settings_v4';
const PREV_SETTINGS_KEYS = ['travis_settings_v3', 'jarvis_settings_v2', 'jarvis_settings_v1'];

export const DEFAULT_SETTINGS: JarvisSettings = {
  userName: 'Sir',
  offlineMode: false,
  themePreference: 'auto',
  engineMode: 'auto',
  selectedLocalModelId: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
  localTemperature: 0.4,
  localMaxTokens: 640,
  localSystemNotes: '',
  voiceEnabled: true,
  autoSpeak: false,
  voiceEngine: 'auto',
  studioVoiceName: 'Kore',
  handsFreeEnabled: false,
  wakeWordEnabled: true,
  voiceRate: 1.02,
  voicePitch: 1.06,
  voiceURI: '',
  notificationEmail: 'angetilemwaisaka@gmail.com',
  emailNotificationsEnabled: true,
};

export const DEFAULT_VAULT_NOTES: VaultNote[] = [
  {
    id: 'vault-welcome-1',
    title: 'Offline Operating & Academic Study Guide',
    category: 'System Guide',
    content:
      'TRAVIS runs offline via the Instant Offline Core (<0.1s Academic Reference Pack, 118-element Periodic Table, math & graphing solver, and Fellow AI comparisons) plus an optional On-Device Neural Brain (WebGPU) that uses these Vault notes for step-by-step tutoring.',
    updatedAt: Date.now(),
  },
  {
    id: 'vault-study-3',
    title: 'Study Notes & Active Recall Blueprint',
    category: 'Study',
    content:
      'Focus blocks of 45 minutes paired with 5-minute recall summaries maximize retention. Break complex topics into first principles, write test questions in your own words, and use Feynman explanations to spot weak links immediately.',
    updatedAt: Date.now() - 1000,
  },
  {
    id: 'vault-acad-math',
    title: 'Mathematics: Algebra, Trigonometry & Calculus',
    category: 'Mathematics',
    content:
      'Quadratic Formula: x = (-b ± √(b² - 4ac)) / (2a); Discriminant Δ = b² - 4ac. Trig Identities: sin²θ + cos²θ = 1, c² = a² + b² - 2ab·cos(C). Calculus: d/dx(xⁿ) = n·xⁿ⁻¹, Chain Rule (f(g(x)))′ = f′(g(x))·g′(x), ∫xⁿ dx = xⁿ⁺¹/(n+1) + C.',
    updatedAt: Date.now() - 2000,
  },
  {
    id: 'vault-acad-physics',
    title: 'Physics: Mechanics, Waves & Electromagnetism',
    category: 'Physics',
    content:
      'Newton: F = ma; Momentum p = mv. SUVAT Kinematics: v = u + at, s = ut + ½at², v² = u² + 2as. Energy: KE = ½mv², PE = mgh. Waves: v = fλ; Snell’s Law n₁sinθ₁ = n₂sinθ₂. Circuits: V = IR, P = VI, 1/R_parallel = 1/R₁ + 1/R₂.',
    updatedAt: Date.now() - 3000,
  },
  {
    id: 'vault-acad-chemistry',
    title: 'Chemistry: Stoichiometry, Gas Laws, pH & Bonding',
    category: 'Chemistry',
    content:
      'Moles n = m/M (1 mol = 6.022×10²³ particles). Ideal Gas Law: PV = nRT (T in Kelvin = °C + 273.15). Acids/Bases: pH = -log₁₀[H⁺], pH + pOH = 14, Dilution C₁V₁ = C₂V₂. Redox: OIL RIG (Oxidation Is Loss, Reduction Is Gain of electrons).',
    updatedAt: Date.now() - 4000,
  },
  {
    id: 'vault-acad-biology',
    title: 'Biology: Cells, Genetics, Respiration & Photosynthesis',
    category: 'Biology',
    content:
      'Photosynthesis: 6CO₂ + 6H₂O + light -> C₆H₁₂O₆ + 6O₂ (chloroplasts). Cellular Respiration yields ATP in mitochondria. DNA bases: A–T, C–G (RNA uses U). Mitosis makes 2 identical 2n cells; Meiosis makes 4 unique n gametes. Aa × Aa gives 3:1 dominant phenotype.',
    updatedAt: Date.now() - 5000,
  },
  {
    id: 'vault-acad-geography',
    title: 'Geography: Plate Tectonics, Climate & Rivers',
    category: 'Geography',
    content:
      'Plate boundaries: Divergent (e.g. East African Rift), Convergent (subduction/mountains), Transform (faults). Rock cycle links Igneous, Sedimentary, and Metamorphic rocks. Atmospheric cells (Hadley/Ferrel/Polar) + Coriolis drive winds and monsoons.',
    updatedAt: Date.now() - 6000,
  },
  {
    id: 'vault-acad-history',
    title: 'History: World Civilizations, Trade & Independence',
    category: 'History',
    content:
      'Ancient river civilizations (Nile, Mesopotamia) -> Silk Road, Trans-Saharan gold-salt trade (Mali/Mansa Musa), and Indian Ocean/Swahili Coast trade (Kilwa, Zanzibar). Industrial Revolution & 1884 Berlin Conference -> Post-WWII decolonization: Ghana (1957, Nkrumah), Tanganyika/Tanzania (1961/1964, Nyerere), Kenya (1963).',
    updatedAt: Date.now() - 7000,
  },
  {
    id: 'vault-acad-cs',
    title: 'Computer Science: Algorithms, Databases & Networking',
    category: 'Computer Science',
    content:
      'Big-O: O(1) hash lookup < O(log n) binary search < O(n) linear < O(n log n) mergesort < O(n²). Stack = LIFO, Queue = FIFO. SQL ACID transactions ensure Atomicity, Consistency, Isolation, Durability. OSI 7 Layers: Physical -> Data Link -> Network -> Transport -> Session -> Presentation -> Application.',
    updatedAt: Date.now() - 8000,
  },
];

export const DEFAULT_VOICE_MACROS: VoiceMacro[] = [
  {
    id: 'macro-study-mode',
    name: 'Study Mode',
    phrases: ['study mode', 'start study mode', 'activate study mode'],
    description:
      'Switches UI to Stealth Night look, launches a 45-minute Pomodoro timer, mutes voice chatter, and opens your Vault study notes.',
    themePreference: 'night',
    pomodoroMinutes: 45,
    pomodoroLabel: 'Deep Study',
    muteVoice: true,
    targetTab: 'vault',
    vaultFilter: 'study',
    builtIn: true,
    updatedAt: Date.now(),
  },
  {
    id: 'macro-field-survival',
    name: 'Zero-Network Field Mode',
    phrases: ['field mode', 'survival mode', 'offline emergency'],
    description:
      'Switches engine to Offline Core, lowers visual glare to Morning Blue, and opens the Zero-Network Field Utility Pack.',
    themePreference: 'morning',
    engineMode: 'offline-core',
    targetTab: 'field',
    builtIn: true,
    updatedAt: Date.now() - 1000,
  },
  {
    id: 'macro-recon-sweep',
    name: 'Recon Sweep',
    phrases: ['recon mode', 'satellite sweep', 'orbital recon'],
    description:
      'Switches to Afternoon Focus look and opens Satellite Recon for live map, elevation, and radar telemetry.',
    themePreference: 'afternoon',
    targetTab: 'recon',
    builtIn: true,
    updatedAt: Date.now() - 2000,
  },
];

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_VAULT)) {
        db.createObjectStore(STORE_VAULT, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_REMINDERS)) {
        db.createObjectStore(STORE_REMINDERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_HUD_SCANS)) {
        db.createObjectStore(STORE_HUD_SCANS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_MEMORIES)) {
        db.createObjectStore(STORE_MEMORIES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_MACROS)) {
        db.createObjectStore(STORE_MACROS, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function putInStore<T>(storeName: string, item: T): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(item);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Fallback gracefully if storage quota or IndexedDB fails
  }
}

async function deleteFromStore(storeName: string, id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore storage error
  }
}

export function loadSettings(): JarvisSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    }
    const prev = PREV_SETTINGS_KEYS.map((k) => localStorage.getItem(k)).find(Boolean);
    if (prev) {
      const parsed = JSON.parse(prev) as Partial<JarvisSettings>;
      const migrated: JarvisSettings = {
        ...DEFAULT_SETTINGS,
        ...parsed,
        offlineMode: false,
        engineMode: 'auto',
        voiceEngine: 'auto',
        studioVoiceName: 'Kore',
        voicePitch: 1.06,
        voiceURI: '',
      };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(migrated));
      return migrated;
    }
    return DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: JarvisSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadSessions(): Promise<ConversationSession[]> {
  const list = await getAllFromStore<ConversationSession>(STORE_SESSIONS);
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveSession(session: ConversationSession): Promise<void> {
  await putInStore(STORE_SESSIONS, session);
}

export async function deleteSession(id: string): Promise<void> {
  await deleteFromStore(STORE_SESSIONS, id);
}

const ACADEMIC_SEED_KEY = 'travis_academic_vault_seeded_v1';

export async function loadVaultNotes(): Promise<VaultNote[]> {
  let list = await getAllFromStore<VaultNote>(STORE_VAULT);

  // Remove legacy Emergency & Travel Quick Reference boilerplate if still stored
  const legacyNote = list.find(
    (n) =>
      n.id === 'vault-protocol-2' ||
      n.title.trim().toLowerCase() === 'emergency & travel quick reference'
  );
  if (legacyNote) {
    await deleteFromStore(STORE_VAULT, legacyNote.id);
    list = list.filter((n) => n.id !== legacyNote.id);
  }

  let alreadySeeded = false;
  try {
    alreadySeeded = localStorage.getItem(ACADEMIC_SEED_KEY) === '1';
  } catch {
    alreadySeeded = false;
  }

  if (list.length === 0 || !alreadySeeded) {
    const existingIds = new Set(list.map((n) => n.id));
    for (const note of DEFAULT_VAULT_NOTES) {
      if (!existingIds.has(note.id)) {
        await putInStore(STORE_VAULT, note);
        list.push(note);
      }
    }
    try {
      localStorage.setItem(ACADEMIC_SEED_KEY, '1');
    } catch {
      // Ignore storage quota errors
    }
  }

  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveVaultNote(note: VaultNote): Promise<void> {
  await putInStore(STORE_VAULT, note);
}

export async function deleteVaultNote(id: string): Promise<void> {
  await deleteFromStore(STORE_VAULT, id);
}

export async function loadCachedQAs(): Promise<CachedQA[]> {
  const list = await getAllFromStore<CachedQA>(STORE_CACHE);
  return list.sort((a, b) => b.timestamp - a.timestamp);
}

export async function saveCachedQA(qa: CachedQA): Promise<void> {
  await putInStore(STORE_CACHE, qa);
}

export async function clearCachedQAs(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CACHE, 'readwrite');
      const req = tx.objectStore(STORE_CACHE).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore
  }
}

export async function loadReminders(): Promise<SmartReminder[]> {
  const list = await getAllFromStore<SmartReminder>(STORE_REMINDERS);
  return list.sort((a, b) => a.dueAt - b.dueAt);
}

export async function saveReminder(reminder: SmartReminder): Promise<void> {
  await putInStore(STORE_REMINDERS, reminder);
}

export async function deleteReminder(id: string): Promise<void> {
  await deleteFromStore(STORE_REMINDERS, id);
}

export async function loadHudScans(): Promise<HudScanResult[]> {
  const list = await getAllFromStore<HudScanResult>(STORE_HUD_SCANS);
  return list.sort((a, b) => b.timestamp - a.timestamp);
}

export async function saveHudScan(scan: HudScanResult): Promise<void> {
  await putInStore(STORE_HUD_SCANS, scan);
}

export async function deleteHudScan(id: string): Promise<void> {
  await deleteFromStore(STORE_HUD_SCANS, id);
}

export async function loadTaughtMemories(): Promise<TaughtMemory[]> {
  const list = await getAllFromStore<TaughtMemory>(STORE_MEMORIES);
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveTaughtMemory(memory: TaughtMemory): Promise<void> {
  await putInStore(STORE_MEMORIES, memory);
}

export async function deleteTaughtMemory(id: string): Promise<void> {
  await deleteFromStore(STORE_MEMORIES, id);
}

export async function loadVoiceMacros(): Promise<VoiceMacro[]> {
  const list = await getAllFromStore<VoiceMacro>(STORE_MACROS);
  if (list.length === 0) {
    for (const macro of DEFAULT_VOICE_MACROS) {
      await putInStore(STORE_MACROS, macro);
    }
    return DEFAULT_VOICE_MACROS;
  }
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveVoiceMacro(macro: VoiceMacro): Promise<void> {
  await putInStore(STORE_MACROS, macro);
}

export async function deleteVoiceMacro(id: string): Promise<void> {
  await deleteFromStore(STORE_MACROS, id);
}
