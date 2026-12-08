export interface FirstAidGuide {
  id: string;
  title: string;
  urgency: 'Critical' | 'Urgent' | 'Field Care';
  keywords: string[];
  summary: string;
  steps: string[];
  doNot: string[];
}

export interface CurrencyRateEntry {
  code: string;
  name: string;
  symbol: string;
  perUsd: number;
}

export interface CodeSyntaxRef {
  id: string;
  language: string;
  topic: string;
  keywords: string[];
  snippet: string;
  notes: string;
}

export const FIRST_AID_GUIDES: FirstAidGuide[] = [
  {
    id: 'fa-bleeding',
    title: 'Severe Bleeding & Wound Control',
    urgency: 'Critical',
    keywords: ['bleeding', 'blood', 'cut', 'wound', 'hemorrhage', 'tourniquet', 'pressure'],
    summary: 'Stop arterial or heavy venous blood loss immediately using continuous direct pressure.',
    steps: [
      'Expose the wound cleanly and apply firm, continuous direct pressure using clean gauze or cloth.',
      'Maintain pressure uninterrupted for at least 10 minutes; if soaked, stack fresh cloth on top without lifting the base layer.',
      'If bleeding is life-threatening on a limb and direct pressure fails, apply a windlass tourniquet 5–7 cm above the wound (not over a joint) and note the exact time.',
      'Keep the person lying flat and warm to reduce shock while awaiting emergency transport.',
    ],
    doNot: [
      'Do not remove embedded objects (stabilize around them instead).',
      'Do not peek or release direct pressure repeatedly.',
    ],
  },
  {
    id: 'fa-cpr',
    title: 'Adult CPR (Cardiopulmonary Resuscitation)',
    urgency: 'Critical',
    keywords: ['cpr', 'cardiac arrest', 'heart stopped', 'unresponsive', 'not breathing', 'chest compression'],
    summary: 'Restore oxygenated blood flow to the brain when a person is unresponsive and not breathing normally.',
    steps: [
      'Check scene safety, tap shoulders firmly, and shout to confirm unresponsiveness; call local emergency services.',
      'Place heel of one hand on the center of the chest (lower half of breastbone), lock fingers with your second hand.',
      'Push hard and fast: 5–6 cm deep at 100–120 compressions per minute, allowing full chest recoil between pushes.',
      'If trained, deliver 2 rescue breaths after every 30 compressions; otherwise perform continuous hands-only compressions until an AED or responders arrive.',
    ],
    doNot: [
      'Do not pause compressions for more than 10 seconds.',
      'Do not lean your weight on the chest between compressions.',
    ],
  },
  {
    id: 'fa-choking',
    title: 'Airway Obstruction & Heimlich Maneuver',
    urgency: 'Critical',
    keywords: ['choking', 'airway', 'heimlich', 'abdominal thrust', 'cant breathe'],
    summary: 'Clear a blocked airway in a conscious adult or child who cannot cough, speak, or breathe.',
    steps: [
      'Ask "Are you choking?" If they cannot speak or cough forcefully, stand behind them.',
      'Give 5 firm back blows between the shoulder blades using the heel of your hand.',
      'If unresolved, wrap arms around waist, make a fist just above the navel, grasp it with the other hand, and pull sharply inward and upward 5 times.',
      'Alternate 5 back blows and 5 abdominal thrusts until the object clears or emergency care takes over.',
    ],
    doNot: [
      'Do not perform blind finger sweeps in the mouth unless you clearly see the object.',
    ],
  },
  {
    id: 'fa-burns',
    title: 'Thermal & Chemical Burns',
    urgency: 'Urgent',
    keywords: ['burn', 'scald', 'fire', 'blister', 'chemical burn'],
    summary: 'Halt heat transfer quickly and protect damaged skin from infection.',
    steps: [
      'Run cool (not freezing) clean water gently over the burn for 15–20 minutes.',
      'Remove rings, watches, or loose clothing near the area before swelling starts, unless stuck to skin.',
      'Cover loosely with sterile non-stick dressing or clean plastic cling wrap.',
      'Seek urgent medical care for deep burns, electrical/chemical burns, or burns on face, hands, joints, or large areas.',
    ],
    doNot: [
      'Never apply ice, butter, toothpaste, oil, or raw egg.',
      'Never pop intact burn blisters.',
    ],
  },
  {
    id: 'fa-heat-hypo',
    title: 'Heatstroke vs. Hypothermia Field Triage',
    urgency: 'Urgent',
    keywords: ['heatstroke', 'heat exhaustion', 'hypothermia', 'freezing', 'dehydration', 'sunstroke'],
    summary: 'Stabilize dangerous core temperature swings during outages or extreme environments.',
    steps: [
      'Heatstroke (hot skin, confusion, >40°C): Move to shade, loosen clothing, apply wet cloths/ice packs to neck, armpits, and groin, and fan aggressively.',
      'Hypothermia (shivering stops, slurred speech, cold skin): Move out of wind/wet, strip wet clothes, insulate from ground, and warm the core (chest/neck/groin) first.',
      'Give small sips of water/oral rehydration only if fully alert and able to swallow safely.',
    ],
    doNot: [
      'Do not give alcohol or rub frostbitten extremities.',
      'Do not immerse hypothermia victims directly into scalding hot water.',
    ],
  },
  {
    id: 'fa-water-sos',
    title: 'Water Purification & Outage Survival Rules',
    urgency: 'Field Care',
    keywords: ['water', 'boil', 'purify', 'outage', 'blackout', 'sos', 'morse', 'rule of 3'],
    summary: 'Zero-infrastructure protocols for safe drinking water and emergency signaling.',
    steps: [
      'Rule of 3s: 3 minutes without air, 3 hours without shelter in harsh cold/heat, 3 days without water, 3 weeks without food.',
      'Water Boiling: Filter silt through clean cloth first, then bring to a full rolling boil for 1 minute (3 minutes above 2,000 m elevation).',
      'Bleach Disinfection (emergency fallback): 2 drops of unscented 5–6% household sodium hypochlorite per liter of clear water; stir and wait 30 minutes.',
      'International SOS signal: 3 short, 3 long, 3 short (... --- ...) via flashlight, whistle, or horn.',
    ],
    doNot: [
      'Never drink seawater, floodwater without treatment, or scented/color-safe bleach mixtures.',
    ],
  },
];

export const DEFAULT_CURRENCY_RATES: CurrencyRateEntry[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$', perUsd: 1.0 },
  { code: 'TZS', name: 'Tanzanian Shilling', symbol: 'TSh', perUsd: 2630 },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh', perUsd: 129.5 },
  { code: 'UGX', name: 'Ugandan Shilling', symbol: 'USh', perUsd: 3680 },
  { code: 'EUR', name: 'Euro', symbol: '€', perUsd: 0.92 },
  { code: 'GBP', name: 'British Pound', symbol: '£', perUsd: 0.79 },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R', perUsd: 18.1 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', perUsd: 3.6725 },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', perUsd: 84.4 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', perUsd: 153.5 },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥', perUsd: 7.24 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', perUsd: 1.4 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', perUsd: 1.54 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF', perUsd: 0.88 },
];

const FX_STORAGE_KEY = 'travis_cached_fx_rates_v1';

export function loadCachedFxRates(): { rates: CurrencyRateEntry[]; updatedAt: number } {
  try {
    const raw = localStorage.getItem(FX_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { rates?: CurrencyRateEntry[]; updatedAt?: number };
      if (Array.isArray(parsed.rates) && parsed.rates.length > 0) {
        return { rates: parsed.rates, updatedAt: parsed.updatedAt ?? Date.now() };
      }
    }
  } catch {
    // Fallback to bundled offline reference rates
  }
  return { rates: DEFAULT_CURRENCY_RATES, updatedAt: Date.UTC(2026, 11, 1) };
}

export function saveCachedFxRates(rates: CurrencyRateEntry[]): number {
  const updatedAt = Date.now();
  try {
    localStorage.setItem(FX_STORAGE_KEY, JSON.stringify({ rates, updatedAt }));
  } catch {
    // Ignore storage limit
  }
  return updatedAt;
}

export const CODE_SYNTAX_REFS: CodeSyntaxRef[] = [
  {
    id: 'syn-ts-react',
    language: 'TypeScript / React',
    topic: 'Typed Hooks, Async Fetch & AbortController',
    keywords: ['typescript', 'react', 'useeffect', 'usestate', 'abortcontroller', 'fetch', 'async'],
    snippet: `const controller = new AbortController();
useEffect(() => {
  let active = true;
  fetch('/api/data', { signal: controller.signal })
    .then((r) => r.json())
    .then((data) => { if (active) setItems(data); })
    .catch((err) => { if (err.name !== 'AbortError') setErr(err.message); });
  return () => { active = false; controller.abort(); };
}, []);`,
    notes: 'Always guard async React state updates against unmount & abort cleanly in cleanup.',
  },
  {
    id: 'syn-python',
    language: 'Python',
    topic: 'Comprehensions, Context Managers & Dataclasses',
    keywords: ['python', 'list comprehension', 'dataclass', 'dict', 'with open', 'json'],
    snippet: `from dataclasses import dataclass
import json

@dataclass
class Sensor:
    id: str
    value: float

readings = [s.value * 1.8 + 32 for s in sensors if s.value > 0]
with open("log.json", "w", encoding="utf-8") as f:
    json.dump({"readings": readings}, f, indent=2)`,
    notes: 'Use `with` for automatic file cleanup and list comprehensions for fast filtering/mapping.',
  },
  {
    id: 'syn-bash',
    language: 'Bash / Linux',
    topic: 'Process Inspection, Search, Archives & Ports',
    keywords: ['bash', 'linux', 'grep', 'find', 'tar', 'curl', 'lsof', 'kill', 'chmod'],
    snippet: `grep -rnE "TODO|FIXME" src/ --exclude-dir=node_modules
find . -type f -name "*.log" -mtime +7 -delete
tar -czvf backup-$(date +%F).tar.gz ./data
lsof -i :3000    # check process on port 3000
curl -sS -X POST http://localhost:3000/api/health`,
    notes: 'Quote variables `"$VAR"` in shell scripts to protect paths containing spaces.',
  },
  {
    id: 'syn-sql',
    language: 'SQL (PostgreSQL)',
    topic: 'Joins, Aggregations, CTEs & Window Functions',
    keywords: ['sql', 'postgres', 'join', 'group by', 'cte', 'with', 'row_number', 'index'],
    snippet: `WITH ranked AS (
  SELECT user_id, total_cents, created_at,
         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC) AS rn
  FROM orders
  WHERE status = 'paid'
)
SELECT user_id, total_cents
FROM ranked
WHERE rn = 1;`,
    notes: 'Window functions (`OVER (PARTITION BY ...)`) rank rows without collapsing detail columns.',
  },
  {
    id: 'syn-git',
    language: 'Git',
    topic: 'Branching, Rebasing, Stashing & Undo',
    keywords: ['git', 'branch', 'rebase', 'stash', 'reset', 'cherry-pick', 'diff'],
    snippet: `git checkout -b feat/recon-radar
git add -p && git commit -m "Add satellite radar"
git fetch origin && git rebase origin/main
git stash push -m "wip" && git stash pop
git reset --soft HEAD~1   # undo last commit, keep staged files`,
    notes: 'Prefer `--soft` over `--hard` when undoing local commits so edits stay intact.',
  },
  {
    id: 'syn-regex',
    language: 'Regex',
    topic: 'Capture Groups, Lookarounds & Common Patterns',
    keywords: ['regex', 'pattern', 'email', 'ipv4', 'iso date', 'lookahead', 'match'],
    snippet: `ISO Date:       ^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$
UUID v4:        ^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$
Positive Lookahead:  (?=.*[A-Z])(?=.*\\d).{8,}
Non-capturing:       (?:https?|ftp)://[^\\s/$.?#].[^\\s]*`,
    notes: 'Anchor full-string validations with `^` and `$` to avoid partial substring false positives.',
  },
];
