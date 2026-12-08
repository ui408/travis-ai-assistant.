import type { CachedQA, ResponseSource, TaughtMemory, VaultNote } from '../types/jarvis';
import { CODE_SYNTAX_REFS, FIRST_AID_GUIDES, loadCachedFxRates } from './fieldPackData';
import {
  ACADEMIC_REFERENCES,
  AI_COMPARISON_ENTRIES,
  ALL_COUNTRY_CAPITALS,
  ELEMENT_BY_NAME,
  ELEMENT_BY_NUMBER,
  ELEMENT_BY_SYMBOL,
  formatAllAIsComparison,
  type PeriodicElement,
} from './academicPackData';

export interface OfflineQueryResult {
  answer: string;
  source: ResponseSource;
  modelLabel: string;
}

interface KnowledgeArticle {
  id: string;
  title: string;
  keywords: string[];
  body: string;
}

const ENCYCLOPEDIA: KnowledgeArticle[] = [
  {
    id: 'relativity',
    title: 'Theory of Relativity',
    keywords: ['relativity', 'einstein', 'spacetime', 'e=mc2', 'gravity', 'special', 'general', 'light speed'],
    body: 'Albert Einstein formulated Special Relativity (1905) and General Relativity (1915). Special relativity establishes that the laws of physics are identical for all non-accelerating observers and that the speed of light in a vacuum (299,792,458 m/s) is constant, yielding mass-energy equivalence E = mc². General relativity describes gravity not as a force, but as the curvature of four-dimensional spacetime caused by mass and energy.',
  },
  {
    id: 'quantum',
    title: 'Quantum Mechanics Fundamentals',
    keywords: ['quantum', 'wave', 'particle', 'superposition', 'entanglement', 'schrodinger', 'heisenberg', 'uncertainty', 'qubit'],
    body: 'Quantum mechanics governs physics at atomic and subatomic scales. Core principles include wave-particle duality, discrete energy quanta (photons, orbitals), quantum superposition (a state existing across multiple basis outcomes until measured), Heisenberg’s uncertainty principle (Δx·Δp ≥ ℏ/2), and entanglement, where correlated particles share joint state statistics regardless of distance.',
  },
  {
    id: 'thermodynamics',
    title: 'Laws of Thermodynamics',
    keywords: ['thermodynamics', 'entropy', 'heat', 'energy', 'conservation', 'kelvin', 'enthalpy'],
    body: 'Zeroth Law: Thermal equilibrium is transitive. First Law: Energy is conserved (ΔU = Q − W). Second Law: Total entropy of an isolated system never decreases; heat flows spontaneously from hot to cold. Third Law: As temperature approaches absolute zero (0 K / −273.15 °C), the entropy of a perfect crystal approaches zero.',
  },
  {
    id: 'newton',
    title: 'Newton’s Laws of Motion',
    keywords: ['newton', 'inertia', 'force', 'f=ma', 'acceleration', 'momentum', 'action', 'reaction', 'mechanics'],
    body: '1st Law (Inertia): An object stays at rest or uniform motion unless acted on by a net external force. 2nd Law: Net force equals mass times acceleration (F = ma, or F = dp/dt). 3rd Law: For every action force, there is an equal and opposite reaction force.',
  },
  {
    id: 'solar-system',
    title: 'Solar System & Planetary Reference',
    keywords: ['solar system', 'planets', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'sun', 'moon', 'orbit'],
    body: 'The Solar System orbits the Sun (a G-type main-sequence star, ~150 million km / 1 AU from Earth). The eight planets in order: Mercury, Venus, Earth, Mars (rocky terrestrials), Jupiter, Saturn (gas giants), Uranus, and Neptune (ice giants). Light from the Sun reaches Earth in ~8 minutes 20 seconds.',
  },
  {
    id: 'black-holes',
    title: 'Black Holes & Event Horizons',
    keywords: ['black hole', 'event horizon', 'singularity', 'hawking', 'schwarzschild', 'gravity'],
    body: 'A black hole forms when mass is compressed within its Schwarzschild radius (r_s = 2GM/c²), creating an event horizon from which not even light can escape. Stephen Hawking showed that quantum effects near the horizon emit faint thermal Hawking radiation, causing tiny black holes to evaporate faster than massive ones.',
  },
  {
    id: 'dna-genetics',
    title: 'DNA, RNA & Protein Synthesis',
    keywords: ['dna', 'rna', 'gene', 'genetics', 'crispr', 'mrna', 'cell', 'protein', 'double helix', 'nucleotide'],
    body: 'DNA stores hereditary instructions using four nucleotide bases: Adenine (A) pairs with Thymine (T), and Cytosine (C) pairs with Guanine (G). Through transcription, RNA polymerase copies a gene into messenger RNA (mRNA), which ribosomes translate into amino acid chains that fold into functional proteins.',
  },
  {
    id: 'photosynthesis',
    title: 'Photosynthesis & Cellular Respiration',
    keywords: ['photosynthesis', 'chlorophyll', 'atp', 'mitochondria', 'respiration', 'glucose', 'oxygen', 'carbon dioxide'],
    body: 'Photosynthesis converts light, water, and CO₂ into glucose and O₂ (6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂) inside plant chloroplasts. Cellular respiration reverses this inside mitochondria to synthesize ATP, the primary energy currency of living cells.',
  },
  {
    id: 'chemistry-periodic',
    title: 'Atomic Structure & Chemical Bonding',
    keywords: ['atom', 'chemistry', 'periodic', 'covalent', 'ionic', 'electron', 'proton', 'neutron', 'ph', 'acid', 'base', 'mole'],
    body: 'Atoms consist of protons (+) and neutrons in the nucleus surrounded by electrons (−). Ionic bonds transfer electrons (e.g., NaCl), covalent bonds share electron pairs (e.g., H₂O), and metallic bonds delocalize electrons. The pH scale measures acidity (−log₁₀[H⁺]): 7 is neutral, <7 acidic, >7 basic. One mole equals Avogadro’s number (6.022 × 10²³ particles).',
  },
  {
    id: 'programming-big-o',
    title: 'Algorithmic Complexity (Big-O)',
    keywords: ['big o', 'complexity', 'algorithm', 'binary search', 'sorting', 'quicksort', 'mergesort', 'hash table', 'time complexity', 'data structure'],
    body: 'Common time complexities from fastest to slowest: O(1) constant (hash map lookup), O(log n) logarithmic (binary search), O(n) linear (single pass), O(n log n) linearithmic (mergesort, heapsort), O(n²) quadratic (nested loops, bubble sort), and O(2ⁿ) exponential (naive recursion).',
  },
  {
    id: 'http-status',
    title: 'HTTP Status Codes Reference',
    keywords: ['http', 'status code', '404', '500', '401', '403', '200', '301', 'rest', 'api'],
    body: '2xx Success: 200 OK, 201 Created, 204 No Content. 3xx Redirect: 301 Moved Permanently, 304 Not Modified. 4xx Client Error: 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 429 Too Many Requests. 5xx Server Error: 500 Internal Server Error, 502 Bad Gateway, 503 Service Unavailable.',
  },
  {
    id: 'git-commands',
    title: 'Git Essential Workflow',
    keywords: ['git', 'commit', 'branch', 'merge', 'rebase', 'stash', 'checkout', 'pull', 'push', 'version control'],
    body: 'Core Git workflow: `git status` (inspect changes), `git checkout -b feature/name` (new branch), `git add -p` (stage interactively), `git commit -m "message"`, `git fetch && git rebase origin/main` (replay cleanly), `git stash` / `git stash pop` (temporarily shelve work), and `git log --oneline -n 10`.',
  },
  {
    id: 'linux-cli',
    title: 'Linux & Shell Essentials',
    keywords: ['linux', 'bash', 'shell', 'grep', 'chmod', 'ssh', 'curl', 'tar', 'ps', 'kill', 'find', 'terminal'],
    body: 'Key shell commands: `grep -rn "pattern" .` (recursive search), `find . -name "*.ts"` (locate files), `chmod 755 script.sh` (set permissions), `tar -czvf archive.tar.gz dir/` (compress), `ps aux | grep node` (inspect processes), `curl -I https://example.com` (inspect HTTP headers).',
  },
  {
    id: 'sql-basics',
    title: 'SQL Query Structure',
    keywords: ['sql', 'select', 'join', 'where', 'group by', 'index', 'postgres', 'database', 'query'],
    body: 'Standard SQL execution order: FROM / JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT. Use parameterized queries (`$1`, `?`) to prevent SQL injection, and create B-tree indexes on high-cardinality filter and foreign-key columns.',
  },
  {
    id: 'docker-containers',
    title: 'Docker & Container Basics',
    keywords: ['docker', 'container', 'dockerfile', 'image', 'compose', 'volume', 'port'],
    body: 'Common Docker commands: `docker build -t app:latest .`, `docker run -d -p 3000:3000 app:latest`, `docker ps`, `docker logs -f <container>`, `docker exec -it <container> sh`, and `docker compose up -d`. Use multi-stage builds to keep production images small.',
  },
  {
    id: 'networking-tcp',
    title: 'TCP/IP, DNS & Networking Layers',
    keywords: ['tcp', 'udp', 'ip', 'dns', 'http', 'tls', 'port', 'packet', 'subnet', 'websocket'],
    body: 'DNS resolves domain names to IP addresses (A/AAAA records). TCP establishes reliable, ordered connections via a 3-way handshake (SYN, SYN-ACK, ACK), whereas UDP prioritizes low latency without delivery guarantees. Standard ports: 22 (SSH), 53 (DNS), 80 (HTTP), 443 (HTTPS), 5432 (PostgreSQL).',
  },
  {
    id: 'regex-cheatsheet',
    title: 'Regular Expressions Quick Reference',
    keywords: ['regex', 'regexp', 'pattern', 'match', 'lookahead', 'character class', 'quantifier'],
    body: 'Anchors: `^` (start), `$` (end), `\\b` (word boundary). Classes: `\\d` (digit), `\\w` (word char), `\\s` (whitespace), `.` (any non-newline). Quantifiers: `*` (0+), `+` (1+), `?` (0 or 1), `{m,n}` (range). Non-capturing group: `(?:...)`; positive lookahead: `(?=...)`.',
  },
  {
    id: 'ai-transformers',
    title: 'Neural Networks & Transformer Architecture',
    keywords: ['ai', 'machine learning', 'neural network', 'transformer', 'llm', 'attention', 'backpropagation', 'gradient', 'token'],
    body: 'Modern large language models use the Transformer architecture (Vaswani et al., 2017). Self-attention weighs relationships between every token in a sequence simultaneously, enabling parallel training and long-range context reasoning. Quantization (like 4-bit q4f16) shrinks weights so LLMs run locally inside browser WebGPU memory.',
  },
  {
    id: 'cybersecurity',
    title: 'Encryption, Hashing & Security Hygiene',
    keywords: ['encryption', 'aes', 'rsa', 'sha256', 'hash', 'password', 'tls', 'https', 'security', 'zero trust'],
    body: 'Symmetric encryption (AES-256) uses one shared key for high-speed bulk confidentiality. Asymmetric encryption (RSA, Ed25519) uses public/private key pairs for identity and key exchange. Cryptographic hashes (SHA-256) are one-way digests; passwords should use slow salted KDFs like Argon2id or bcrypt.',
  },
  {
    id: 'finance-compound',
    title: 'Compound Interest & Personal Finance',
    keywords: ['compound interest', 'finance', 'invest', 'interest', 'apr', 'rule of 72', 'budget', 'inflation', 'savings'],
    body: 'Compound interest grows exponentially: A = P(1 + r/n)^(nt). The Rule of 72 estimates doubling time in years by dividing 72 by the annual percentage rate (e.g., 8% doubles in ~9 years). Core financial principles: maintain a 3–6 month liquid emergency reserve, eliminate high-APR debt first, and diversify low-cost index holdings.',
  },
  {
    id: 'first-aid',
    title: 'Emergency First Aid Essentials',
    keywords: ['first aid', 'cpr', 'burn', 'bleeding', 'choking', 'heimlich', 'shock', 'medical', 'emergency'],
    body: 'Severe bleeding: apply firm, direct continuous pressure with clean cloth/gauze; elevate if possible and call emergency services. Minor thermal burns: cool under cool (not ice-cold) running water for 10–20 minutes; do not pop blisters or apply butter. CPR: 30 chest compressions (100–120/min, 5–6 cm deep) followed by 2 rescue breaths if trained (or hands-only continuous compressions).',
  },
  {
    id: 'survival-water',
    title: 'Wilderness & Power-Outage Preparedness',
    keywords: ['survival', 'water', 'purify', 'boil', 'outage', 'shelter', 'fire', 'rule of 3', 'emergency'],
    body: 'Survival Rule of 3s: 3 minutes without breathable air, 3 hours without shelter in harsh exposure, 3 days without potable water, 3 weeks without food. To make questionable water safe, filter sediment through cloth and boil at a rolling boil for 1 full minute (3 minutes above 2,000 m elevation).',
  },
  {
    id: 'productivity-focus',
    title: 'Decision Frameworks & Focus Systems',
    keywords: ['productivity', 'pomodoro', 'eisenhower', 'focus', 'habit', 'study', 'memory', 'spaced repetition', 'feynman'],
    body: 'Feynman Technique: explain a topic in plain language to expose gaps, then refine. Spaced Repetition: review material at expanding intervals (1d, 3d, 7d, 21d) for long-term retention. Eisenhower Matrix: separate Urgent vs. Important tasks—schedule deep Important/Non-Urgent work before reacting to noise.',
  },
  {
    id: 'logic-fallacies',
    title: 'Logical Fallacies & Critical Thinking',
    keywords: ['fallacy', 'logic', 'strawman', 'ad hominem', 'slippery slope', 'confirmation bias', 'occams razor', 'critical thinking'],
    body: 'Key reasoning errors: Strawman (misrepresenting an argument to attack it), Ad Hominem (attacking the person instead of the claim), False Dilemma (presenting two options when more exist), Correlation ≠ Causation. Occam’s Razor favors the explanation requiring the fewest unverified assumptions.',
  },
  {
    id: 'history-timeline',
    title: 'Key Turning Points in World History',
    keywords: ['history', 'industrial revolution', 'renaissance', 'printing press', 'world war', 'cold war', 'space race', 'apollo'],
    body: 'Major inflection points: 1440 Gutenberg movable-type printing press; 1500s Scientific Revolution (Copernicus, Galileo, Newton); 1760s–1840s Industrial Revolution (steam, mechanization); 1945 end of WWII and birth of computing/UN; 1969 Apollo 11 Moon landing and ARPANET packet switching.',
  },
  {
    id: 'music-theory',
    title: 'Music Theory & Scales Reference',
    keywords: ['music', 'chord', 'scale', 'major', 'minor', 'octave', 'frequency', 'bpm', 'circle of fifths'],
    body: 'Concert pitch A4 is tuned to 440 Hz; each octave doubles frequency. A Major scale follows intervals Whole-Whole-Half-Whole-Whole-Whole-Half (W-W-H-W-W-W-H). A major triad combines root, major third (+4 semitones), and perfect fifth (+7 semitones); a minor triad lowers the third by one semitone (+3).',
  },
  {
    id: 'nutrition-basics',
    title: 'Macronutrients & Hydration Basics',
    keywords: ['nutrition', 'protein', 'carbohydrate', 'fat', 'calorie', 'hydration', 'vitamin', 'diet', 'sleep'],
    body: 'Energy yields: Carbohydrates ~4 kcal/g, Protein ~4 kcal/g, Dietary Fat ~9 kcal/g. Protein supports tissue repair and satiety; complex carbs provide steady glycogen fuel; essential fatty acids regulate hormones and cell membranes. Most adults need ~2–3.5 liters of total fluid daily depending on climate and exertion, plus 7–9 hours of sleep.',
  },
  {
    id: 'calculus-summary',
    title: 'Calculus: Derivatives & Integrals',
    keywords: ['calculus', 'derivative', 'integral', 'limit', 'chain rule', 'differential', 'slope', 'area'],
    body: 'A derivative f′(x) measures instantaneous rate of change (tangent slope): d/dx(xⁿ) = n·xⁿ⁻¹, d/dx(eˣ) = eˣ, d/dx(sin x) = cos x. An integral ∫f(x)dx accumulates area under a curve. By the Fundamental Theorem of Calculus, differentiation and integration are inverse operations.',
  },
  {
    id: 'electricity-ohms',
    title: 'Electronics: Ohm’s Law & Power',
    keywords: ['ohm', 'voltage', 'current', 'resistance', 'watt', 'amp', 'circuit', 'capacitor', 'battery', 'electricity'],
    body: 'Ohm’s Law: V = I × R (Voltage in Volts = Current in Amperes × Resistance in Ohms). Electrical Power: P = V × I = I²R = V²/R (in Watts). Series resistance adds (R_total = R₁ + R₂); parallel resistance adds reciprocals (1/R_total = 1/R₁ + 1/R₂).',
  },
  {
    id: 'metric-prefixes',
    title: 'SI Metric Prefixes Reference',
    keywords: ['metric', 'prefix', 'nano', 'micro', 'milli', 'kilo', 'mega', 'giga', 'tera', 'peta', 'si units'],
    body: 'Powers of 10: pico (10⁻¹²), nano (10⁻⁹), micro (10⁻⁶), milli (10⁻³), centi (10⁻²), kilo (10³), mega (10⁶), giga (10⁹), tera (10¹²), peta (10¹⁵).',
  },
  {
    id: 'physics-constants',
    title: 'Fundamental Physics & Earth Constants',
    keywords: ['speed of light', 'speed of sound', 'gravity', 'earth', 'moon', 'distance', 'boiling', 'freezing', 'constants'],
    body: 'Speed of light in vacuum: **299,792,458 m/s** (~300,000 km/s). Speed of sound in dry air (20 °C): **343 m/s** (~1,235 km/h). Standard Earth gravity: **9.80665 m/s²**. Water freezes at **0 °C (32 °F)** and boils at **100 °C (212 °F)** at sea level. Average Earth–Moon distance: **384,400 km**.',
  },
  {
    id: 'world-geography',
    title: 'World Continents, Oceans & Major Capitals',
    keywords: ['continents', 'oceans', 'capital', 'capitals', 'geography', 'country', 'countries', 'paris', 'tokyo', 'london', 'washington'],
    body: 'Seven continents: Asia, Africa, North America, South America, Antarctica, Europe, Oceania. Five oceans: Pacific (largest), Atlantic, Indian, Southern, Arctic. Key capitals: USA (Washington, D.C.), UK (London), France (Paris), Germany (Berlin), Japan (Tokyo), China (Beijing), India (New Delhi), Brazil (Brasília), Canada (Ottawa), Australia (Canberra).',
  },
  {
    id: 'human-anatomy',
    title: 'Human Body & Vital Reference',
    keywords: ['human body', 'heart', 'heart rate', 'blood pressure', 'lungs', 'brain', 'bones', 'temperature', 'vital'],
    body: 'Adult humans have **206 bones** and ~37 trillion cells. Normal resting heart rate: **60–100 bpm**; normal body temperature: **37 °C (98.6 °F)**; typical resting blood pressure: **<120/80 mmHg**. The brain uses ~20% of the body’s energy while accounting for ~2% of body weight.',
  },
  {
    id: 'programming-languages',
    title: 'Core Programming Languages Overview',
    keywords: ['python', 'javascript', 'typescript', 'java', 'rust', 'go', 'c++', 'react', 'html', 'css', 'coding'],
    body: '**Python** excels at AI/data science and automation; **TypeScript/JavaScript** powers interactive web apps and Node.js servers; **React** builds component-driven UIs; **Rust** and **C++** deliver memory-safe or zero-overhead systems speed; **Go** shines in concurrent cloud backends; **SQL** manages relational databases.',
  },
  {
    id: 'water-cycle-climate',
    title: 'Atmosphere, Weather & Water Cycle',
    keywords: ['atmosphere', 'sky blue', 'rain', 'water cycle', 'evaporation', 'condensation', 'oxygen', 'nitrogen', 'weather'],
    body: 'Earth’s dry atmosphere is ~78% nitrogen, ~21% oxygen, and ~1% argon/CO₂/other gases. The sky looks blue because shorter blue wavelengths scatter more strongly off air molecules (Rayleigh scattering). The water cycle continuously moves water via evaporation, condensation into clouds, precipitation, and runoff.',
  },
  {
    id: 'probability-bayes',
    title: 'Probability & Bayes’ Theorem',
    keywords: ['probability', 'bayes', 'odds', 'statistics', 'expected value', 'normal distribution', 'variance'],
    body: 'Bayes’ Theorem updates belief given new evidence: `P(A|B) = [P(B|A) · P(A)] / P(B)`. In a normal (bell) distribution, ~68% of values fall within ±1 standard deviation of the mean, ~95% within ±2σ, and ~99.7% within ±3σ.',
  },
  {
    id: 'math-geometry',
    title: 'Essential Math & Geometry Formulas',
    keywords: ['pythagorean', 'circle area', 'circumference', 'pi', 'sphere', 'triangle', 'quadratic formula', 'golden ratio'],
    body: '**Pythagorean Theorem**: a² + b² = c². **Circle**: Area = πr², Circumference = 2πr (π ≈ 3.14159265359). **Sphere**: Volume = (4/3)πr³, Surface Area = 4πr². **Quadratic Formula**: x = (−b ± √(b² − 4ac)) / (2a). **Euler’s number**: e ≈ 2.7182818.',
  },
  {
    id: 'world-records',
    title: 'Earth Extremes & World Geography Records',
    keywords: ['mount everest', 'tallest mountain', 'longest river', 'nile', 'amazon', 'sahara', 'mariana trench', 'largest ocean', 'pacific'],
    body: 'Tallest mountain above sea level: **Mount Everest** (8,848.86 m). Deepest ocean point: **Challenger Deep, Mariana Trench** (~10,935 m). Largest ocean: **Pacific Ocean**. Longest rivers: **Nile** (~6,650 km) and **Amazon** (~6,400 km, largest by water discharge). Largest hot desert: **Sahara**. Largest country by area: **Russia**.',
  },
  {
    id: 'famous-scientists',
    title: 'Landmark Scientists & Inventors',
    keywords: ['alan turing', 'nikola tesla', 'isaac newton', 'albert einstein', 'marie curie', 'ada lovelace', 'galileo', 'charles darwin', 'alexander graham bell', 'wright brothers'],
    body: '**Isaac Newton**: gravity & laws of motion. **Albert Einstein**: relativity & photoelectric effect. **Marie Curie**: radioactivity (2 Nobel Prizes). **Nikola Tesla**: alternating current (AC). **Alan Turing**: theoretical computer science & Turing machine. **Ada Lovelace**: first published computer algorithm. **Charles Darwin**: evolution by natural selection. **Alexander Graham Bell**: telephone (1876).',
  },
  {
    id: 'hardware-computing',
    title: 'CPU, GPU, RAM & Storage Architecture',
    keywords: ['cpu', 'gpu', 'ram', 'ssd', 'memory', 'processor', 'clock speed', 'cache', 'webgpu'],
    body: '**CPU** handles sequential general-purpose logic and OS scheduling; **GPU** runs thousands of parallel math operations (graphics & AI neural networks); **RAM** is fast volatile working memory; **SSD/NVMe** provides persistent flash storage; **WebGPU** lets browsers run local GPU inference directly on-device.',
  },
];

function formatPeriodicElement(el: PeriodicElement): string {
  return `**${el.name} (${el.symbol})** — Atomic Number **${el.number}**, Atomic Mass **${el.mass} u**\n- **Category:** ${el.category} (${el.groupPeriod})\n- **Key Properties:** ${el.summary}`;
}

function tryFellowAIWeaknesses(raw: string): OfflineQueryResult | null {
  const lower = raw.toLowerCase();
  const asksAboutAIs =
    /\b(other ai|fellow ai|other artificial intelligence|compare ai|ai weaknesses|weakness of|weaknesses of|vs chatgpt|vs claude|vs gemini|vs siri|vs alexa|vs grok|vs deepseek|vs copilot|vs perplexity)\b/i.test(
      lower
    ) ||
    (/\b(chatgpt|openai|claude|anthropic|siri|alexa|grok|deepseek|perplexity|copilot|llama|mistral)\b/i.test(
      lower
    ) &&
      /\b(weakness|weaknesses|flaw|flaws|limit|limitations|problem|problems|cons|drawback|drawbacks|bad at|compare|better than|worse than|versus|vs)\b/i.test(
        lower
      ));

  if (!asksAboutAIs) return null;

  const matched = AI_COMPARISON_ENTRIES.filter((entry) =>
    entry.keywords.some((kw) => lower.includes(kw))
  );

  if (matched.length > 0 && matched.length <= 2) {
    const body = matched
      .map(
        (ai) =>
          `**${ai.name}** *(${ai.maker})*\n- **Strengths:** ${ai.strengths}\n- **Weaknesses:**\n${ai.weaknesses
            .map((w) => `  - ${w}`)
            .join('\n')}\n- **How TRAVIS Solves This:** ${ai.travisAdvantage}`
      )
      .join('\n\n');
    return {
      answer: body,
      source: 'offline-core',
      modelLabel: 'Instant Core · AI Intelligence',
    };
  }

  return {
    answer: formatAllAIsComparison(),
    source: 'offline-core',
    modelLabel: 'Instant Core · AI Intelligence',
  };
}

// Safe recursive-descent math expression evaluator (no eval / Function constructor)
export function evaluateMathExpression(expr: string, xVal?: number): number | null {
  let cleaned = expr
    .toLowerCase()
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\bpi\b/g, String(Math.PI))
    .replace(/\be\b/g, String(Math.E));

  if (typeof xVal === 'number' && Number.isFinite(xVal)) {
    // Support implicit multiplication like 2x or 3(x+1)
    cleaned = cleaned
      .replace(/(\d)(x\b)/g, '$1*$2')
      .replace(/\b(x)\b/g, `(${xVal})`);
  }
  cleaned = cleaned.replace(/\s+/g, '');

  if (!cleaned || !/^[0-9+\-*/^().,a-z]+$/.test(cleaned)) {
    return null;
  }

  let pos = 0;

  function peek(): string {
    return cleaned[pos] ?? '';
  }

  function consume(): string {
    return cleaned[pos++] ?? '';
  }

  function parseExpression(): number {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parsePower();
      if (op === '/' && right === 0) throw new Error('Division by zero');
      val = op === '*' ? val * right : val / right;
    }
    return val;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new Error('Mismatched parenthesis');
      return val;
    }

    const funcMatch = cleaned.slice(pos).match(/^(sqrt|sin|cos|tan|log|ln|abs|ceil|floor|round|exp)\(/);
    if (funcMatch) {
      const fn = funcMatch[1];
      pos += fn.length + 1;
      const arg = parseExpression();
      if (consume() !== ')') throw new Error('Mismatched parenthesis');
      switch (fn) {
        case 'sqrt': return Math.sqrt(arg);
        case 'sin': return Math.sin(arg);
        case 'cos': return Math.cos(arg);
        case 'tan': return Math.tan(arg);
        case 'log': return Math.log10(arg);
        case 'ln': return Math.log(arg);
        case 'exp': return Math.exp(arg);
        case 'abs': return Math.abs(arg);
        case 'ceil': return Math.ceil(arg);
        case 'floor': return Math.floor(arg);
        case 'round': return Math.round(arg);
      }
    }

    const numMatch = cleaned.slice(pos).match(/^\d+(\.\d+)?/);
    if (!numMatch) {
      throw new Error('Unexpected token');
    }
    pos += numMatch[0].length;
    return Number(numMatch[0]);
  }

  try {
    const result = parseExpression();
    if (pos !== cleaned.length || !Number.isFinite(result)) {
      return null;
    }
    return result;
  } catch {
    return null;
  }
}

function tryCurrencyConversion(query: string): string | null {
  const m = query
    .trim()
    .match(/^(?:convert\s+)?(-?\d+(?:\.\d+)?)\s*([a-z]{3})\s+(?:to|in|into)\s+([a-z]{3})\??$/i);
  if (!m) return null;

  const amount = Number(m[1]);
  const fromCode = m[2].toUpperCase();
  const toCode = m[3].toUpperCase();
  const { rates, updatedAt } = loadCachedFxRates();
  const fromEntry = rates.find((r) => r.code === fromCode);
  const toEntry = rates.find((r) => r.code === toCode);
  if (!fromEntry || !toEntry) return null;

  const usdAmount = amount / fromEntry.perUsd;
  const converted = usdAmount * toEntry.perUsd;
  const dateLabel = new Date(updatedAt).toLocaleDateString();
  return `${amount.toLocaleString()} ${fromCode} equals **${converted.toLocaleString(undefined, {
    maximumFractionDigits: 4,
  })} ${toCode}** *(offline cached FX rates · ${dateLabel})*.`;
}

function tryUnitConversion(query: string): string | null {
  const m = query
    .trim()
    .match(/^(?:convert\s+)?(-?\d+(?:\.\d+)?)\s*([a-z°/]+)\s+(?:to|in|into)\s+([a-z°/]+)\??$/i);
  if (!m) return null;

  const value = Number(m[1]);
  const from = m[2].toLowerCase().replace('°', '');
  const to = m[3].toLowerCase().replace('°', '');

  const tempUnits = new Set(['c', 'celsius', 'f', 'fahrenheit', 'k', 'kelvin']);
  if (tempUnits.has(from) && tempUnits.has(to)) {
    const norm = (u: string) => (u.startsWith('c') ? 'c' : u.startsWith('f') ? 'f' : 'k');
    const fU = norm(from);
    const tU = norm(to);
    let celsius = value;
    if (fU === 'f') celsius = (value - 32) * (5 / 9);
    if (fU === 'k') celsius = value - 273.15;
    let out = celsius;
    if (tU === 'f') out = celsius * (9 / 5) + 32;
    if (tU === 'k') out = celsius + 273.15;
    return `${value} °${fU.toUpperCase()} equals **${Number(out.toFixed(4))} °${tU.toUpperCase()}**.`;
  }

  const lengthMap: Record<string, number> = {
    mm: 0.001, cm: 0.01, m: 1, meter: 1, meters: 1, km: 1000,
    in: 0.0254, inch: 0.0254, inches: 0.0254,
    ft: 0.3048, foot: 0.3048, feet: 0.3048,
    yd: 0.9144, yard: 0.9144, yards: 0.9144,
    mi: 1609.344, mile: 1609.344, miles: 1609.344,
  };
  if (from in lengthMap && to in lengthMap) {
    const out = (value * lengthMap[from]) / lengthMap[to];
    return `${value} ${from} equals **${Number(out.toFixed(6))} ${to}**.`;
  }

  const massMap: Record<string, number> = {
    mg: 0.001, g: 1, gram: 1, grams: 1, kg: 1000,
    oz: 28.349523125, lb: 453.59237, lbs: 453.59237, pound: 453.59237, pounds: 453.59237,
  };
  if (from in massMap && to in massMap) {
    const out = (value * massMap[from]) / massMap[to];
    return `${value} ${from} equals **${Number(out.toFixed(6))} ${to}**.`;
  }

  const dataMap: Record<string, number> = {
    b: 1, byte: 1, bytes: 1,
    kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4,
  };
  if (from in dataMap && to in dataMap) {
    const out = (value * dataMap[from]) / dataMap[to];
    return `${value} ${from.toUpperCase()} equals **${Number(out.toFixed(6))} ${to.toUpperCase()}**.`;
  }

  const speedMap: Record<string, number> = {
    'm/s': 1, 'km/h': 1 / 3.6, kph: 1 / 3.6, mph: 0.44704, knots: 0.514444, kt: 0.514444,
  };
  if (from in speedMap && to in speedMap) {
    const out = (value * speedMap[from]) / speedMap[to];
    return `${value} ${from} equals **${Number(out.toFixed(4))} ${to}**.`;
  }

  return null;
}

// Local extractive TF-IDF sentence summarizer (zero external dependencies)
function summarizeTextLocally(rawText: string, maxSentences = 4): string {
  const sentences = rawText
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);

  if (sentences.length <= maxSentences) {
    return sentences.map((s) => `- ${s}`).join('\n');
  }

  const freq = new Map<string, number>();
  for (const s of sentences) {
    for (const tok of tokenize(s)) {
      freq.set(tok, (freq.get(tok) ?? 0) + 1);
    }
  }

  const scored = sentences.map((s, idx) => {
    const toks = tokenize(s);
    const tfSum = toks.reduce((acc, t) => acc + (freq.get(t) ?? 0), 0);
    const normalized = toks.length > 0 ? tfSum / Math.sqrt(toks.length) : 0;
    const positionBoost = idx === 0 ? 1.25 : idx === sentences.length - 1 ? 1.1 : 1.0;
    return { s, idx, score: normalized * positionBoost };
  });

  const top = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.idx - b.idx);

  return top.map((item) => `- ${item.s}`).join('\n');
}

function tryQuadraticSolve(query: string): string | null {
  const m = query
    .replace(/\s+/g, '')
    .match(/^(?:solve)?([+-]?\d*(?:\.\d+)?)x\^2([+-]\d*(?:\.\d+)?)x([+-]\d+(?:\.\d+)?)=0$/i);
  if (!m) return null;

  const parseCoeff = (s: string) => {
    if (s === '' || s === '+') return 1;
    if (s === '-') return -1;
    return Number(s);
  };
  const a = parseCoeff(m[1]);
  const b = parseCoeff(m[2]);
  const c = Number(m[3]);
  if (a === 0 || Number.isNaN(a) || Number.isNaN(b) || Number.isNaN(c)) return null;

  const disc = b * b - 4 * a * c;
  if (disc > 0) {
    const r1 = (-b + Math.sqrt(disc)) / (2 * a);
    const r2 = (-b - Math.sqrt(disc)) / (2 * a);
    return `Two real roots for \`${a}x² ${b >= 0 ? '+' : ''}${b}x ${c >= 0 ? '+' : ''}${c} = 0\`:\n- **x₁ = ${Number(r1.toFixed(6))}**\n- **x₂ = ${Number(r2.toFixed(6))}**`;
  }
  if (disc === 0) {
    const r = -b / (2 * a);
    return `One repeated real root: **x = ${Number(r.toFixed(6))}**`;
  }
  const real = -b / (2 * a);
  const imag = Math.sqrt(-disc) / (2 * a);
  return `Two complex roots:\n- **x₁ = ${Number(real.toFixed(4))} + ${Number(imag.toFixed(4))}i**\n- **x₂ = ${Number(real.toFixed(4))} − ${Number(imag.toFixed(4))}i**`;
}

function tokenize(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));

  const expanded: string[] = [];
  for (const w of words) {
    expanded.push(w);
    if (w.length > 4 && w.endsWith('s') && !w.endsWith('ss')) {
      expanded.push(w.slice(0, -1));
    } else if (w.length > 5 && w.endsWith('ing')) {
      expanded.push(w.slice(0, -3));
    } else if (w.length > 4 && w.endsWith('ed')) {
      expanded.push(w.slice(0, -2));
    }
  }
  return Array.from(new Set(expanded));
}

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'of', 'to', 'in',
  'for', 'with', 'how', 'what', 'why', 'when', 'where', 'who', 'can', 'you',
  'tell', 'me', 'about', 'please', 'travis', 'do', 'does', 'did', 'are', 'was',
  'were', 'be', 'this', 'that', 'it', 'my', 'your', 'we', 'they', 'from', 'into',
  'not', 'no', 'yes', 'should', 'would', 'could', 'explain', 'define', 'describe',
  'give', 'show', 'make', 'know', 'want', 'need', 'use', 'using', 'has', 'have',
  'had', 'question', 'answer', 'formula', 'rule', 'example',
]);

function scoreMatch(queryTokens: string[], targetText: string, extraKeywords: string[] = []): number {
  if (queryTokens.length === 0) return 0;
  const targetTokens = new Set(tokenize(targetText));
  const kwTokens = new Set(extraKeywords.flatMap((k) => tokenize(k)));
  let score = 0;

  for (const qt of queryTokens) {
    if (kwTokens.has(qt)) {
      score += 3;
    } else if (targetTokens.has(qt)) {
      score += 1.5;
    } else if (qt.length >= 4) {
      for (const kw of kwTokens) {
        if (
          kw.length >= 4 &&
          Math.min(kw.length, qt.length) / Math.max(kw.length, qt.length) >= 0.6 &&
          (kw.includes(qt) || qt.includes(kw))
        ) {
          score += 1.2;
          break;
        }
      }
      for (const tt of targetTokens) {
        if (
          tt.length >= 4 &&
          Math.min(tt.length, qt.length) / Math.max(tt.length, qt.length) >= 0.65 &&
          (tt.includes(qt) || qt.includes(tt))
        ) {
          score += 0.7;
          break;
        }
      }
    }
  }
  return score;
}

async function computeSha256(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSecurePassword(length: number): string {
  const clamped = Math.max(8, Math.min(64, length));
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+';
  const bytes = new Uint32Array(clamped);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < clamped; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function findRelevantVaultContext(query: string, vaultNotes: VaultNote[]): string {
  const tokens = tokenize(query);
  if (tokens.length === 0 || vaultNotes.length === 0) return '';

  const scored = vaultNotes
    .map((note) => ({
      note,
      score: scoreMatch(tokens, `${note.title} ${note.category} ${note.content}`, [note.title, note.category]),
    }))
    .filter((item) => item.score >= 1.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  if (scored.length === 0) return '';
  return scored
    .map((s) => `[${s.note.title} (${s.note.category})]: ${s.note.content}`)
    .join('\n\n');
}

function tryNaturalMath(raw: string): string | null {
  const cleaned = raw.trim().replace(/\?+$/, '').trim();

  // "what is 25% of 840" / "15 percent of 200"
  const pctOf = cleaned.match(
    /^(?:what\s+is\s+|calculate\s+|find\s+)?(-?\d+(?:\.\d+)?)\s*(?:%|percent)\s+of\s+(-?\d+(?:\.\d+)?)$/i
  );
  if (pctOf) {
    const p = Number(pctOf[1]);
    const total = Number(pctOf[2]);
    const val = (p / 100) * total;
    return `${p}% of ${total} = **${Number(val.toPrecision(12))}**`;
  }

  // "20 is what percent of 80"
  const isWhatPct = cleaned.match(
    /^(-?\d+(?:\.\d+)?)\s+is\s+what\s+(?:%|percent)\s+of\s+(-?\d+(?:\.\d+)?)$/i
  );
  if (isWhatPct && Number(isWhatPct[2]) !== 0) {
    const part = Number(isWhatPct[1]);
    const whole = Number(isWhatPct[2]);
    const pct = (part / whole) * 100;
    return `${part} is **${Number(pct.toFixed(4))}%** of ${whole}.`;
  }

  // "square root of 625" / "cube root of 27"
  const rootMatch = cleaned.match(
    /^(?:what\s+is\s+(?:the\s+)?)?(square|cube)\s+root\s+of\s+(-?\d+(?:\.\d+)?)$/i
  );
  if (rootMatch) {
    const n = Number(rootMatch[2]);
    if (rootMatch[1].toLowerCase() === 'square') {
      if (n < 0) return `√(${n}) = **${Number(Math.sqrt(-n).toPrecision(10))}i**`;
      return `√${n} = **${Number(Math.sqrt(n).toPrecision(12))}**`;
    }
    return `∛${n} = **${Number(Math.cbrt(n).toPrecision(12))}**`;
  }

  // "5 squared" / "4 cubed" / "2 to the power of 10"
  const powerWords = cleaned.match(
    /^(?:what\s+is\s+)?(-?\d+(?:\.\d+)?)\s+(?:to\s+the\s+power\s+of|raised\s+to(?:\s+the\s+power\s+of)?)\s+(-?\d+(?:\.\d+)?)$/i
  );
  if (powerWords) {
    const base = Number(powerWords[1]);
    const exp = Number(powerWords[2]);
    const res = Math.pow(base, exp);
    if (Number.isFinite(res)) {
      return `${base}^${exp} = **${Number(res.toPrecision(12))}**`;
    }
  }

  const sqCube = cleaned.match(/^(?:what\s+is\s+)?(-?\d+(?:\.\d+)?)\s+(squared|cubed)$/i);
  if (sqCube) {
    const base = Number(sqCube[1]);
    const exp = sqCube[2].toLowerCase() === 'squared' ? 2 : 3;
    return `${base}^${exp} = **${Number(Math.pow(base, exp).toPrecision(12))}**`;
  }

  // Natural word arithmetic: "12 times 15", "144 divided by 12", "85 plus 47", "100 minus 37"
  const wordArith = cleaned.match(
    /^(?:what\s+is\s+|calculate\s+)?(-?\d+(?:\.\d+)?)\s+(plus|add|minus|subtract|times|multiplied\s+by|divided\s+by|over|mod|modulo)\s+(-?\d+(?:\.\d+)?)$/i
  );
  if (wordArith) {
    const a = Number(wordArith[1]);
    const op = wordArith[2].toLowerCase();
    const b = Number(wordArith[3]);
    let res: number | null = null;
    let sym = '';
    if (op === 'plus' || op === 'add') { res = a + b; sym = '+'; }
    else if (op === 'minus' || op === 'subtract') { res = a - b; sym = '−'; }
    else if (op === 'times' || op.startsWith('multiplied')) { res = a * b; sym = '×'; }
    else if ((op.startsWith('divided') || op === 'over') && b !== 0) { res = a / b; sym = '÷'; }
    else if ((op === 'mod' || op === 'modulo') && b !== 0) { res = a % b; sym = 'mod'; }
    if (res !== null && Number.isFinite(res)) {
      return `${a} ${sym} ${b} = **${Number(res.toPrecision(12))}**`;
    }
  }

  return null;
}

function tryBaseConversion(raw: string): string | null {
  const cleaned = raw.trim().replace(/\?+$/, '').trim();
  const decToBase = cleaned.match(
    /^(?:convert\s+)?(\d+)\s+(?:to|in|into)\s+(binary|hex|hexadecimal|octal)$/i
  );
  if (decToBase) {
    const n = Number(decToBase[1]);
    if (!Number.isSafeInteger(n)) return null;
    const target = decToBase[2].toLowerCase();
    if (target === 'binary') return `${n} in binary = **\`0b${n.toString(2)}\`**`;
    if (target === 'octal') return `${n} in octal = **\`0o${n.toString(8)}\`**`;
    return `${n} in hexadecimal = **\`0x${n.toString(16).toUpperCase()}\`**`;
  }

  const binToDec = cleaned.match(/^(?:convert\s+)?(?:0b)?([01]+)\s+(?:from\s+binary\s+)?(?:to|in)\s+decimal$/i);
  if (binToDec) {
    const val = parseInt(binToDec[1], 2);
    return `Binary \`${binToDec[1]}\` in decimal = **${val}**`;
  }

  const hexToDec = cleaned.match(/^(?:convert\s+)?0x([0-9a-f]+)\s+(?:to|in)\s+decimal$/i);
  if (hexToDec) {
    const val = parseInt(hexToDec[1], 16);
    return `Hexadecimal \`0x${hexToDec[1].toUpperCase()}\` in decimal = **${val}**`;
  }

  return null;
}

export async function tryInstantLocalTool(params: {
  query: string;
  userName: string;
}): Promise<OfflineQueryResult | null> {
  const raw = params.query.trim();
  const lower = raw.toLowerCase().replace(/[?!.]+$/, '').trim();
  const addressAs = params.userName.trim() || 'Sir';

  // 1. Greetings, Creator / Identity & Conversational Fast-Path (< 1ms)
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|greetings|yo|travis)$/i.test(lower)) {
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    return {
      answer: `${greeting}, ${addressAs}. All systems are ready—what would you like to know?`,
      source: 'offline-core',
      modelLabel: 'Instant Core',
    };
  }

  if (/\b(angetile\s+mwaisaka|angetile|mwaisaka)\b/i.test(lower) && raw.length < 110) {
    return {
      answer: `**Angetile Mwaisaka** is my creator—that is the one who made me (with Gemini assistant), ${addressAs}.`,
      source: 'offline-core',
      modelLabel: 'Instant Core · Identity',
    };
  }

  if (/\b(who made you|who created you|who built you|who designed you|who programmed you|your creator|who owns you)\b/i.test(lower) && raw.length < 90) {
    return {
      answer: `I was made by **Angetile Mwaisaka** with Gemini assistant, ${addressAs}.`,
      source: 'offline-core',
      modelLabel: 'Instant Core',
    };
  }

  const aiComp = tryFellowAIWeaknesses(raw);
  if (aiComp) {
    return aiComp;
  }

  if (/\b(what is your name|what's your name|your name)\b/i.test(lower) && raw.length < 60) {
    return {
      answer: `My name is **TRAVIS**, ${addressAs}.`,
      source: 'offline-core',
      modelLabel: 'Instant Core',
    };
  }

  if (/^(how are you|how's it going|how are things|are you okay|you good)$/i.test(lower)) {
    return {
      answer: `Operating at peak speed, ${addressAs}. What can I handle for you?`,
      source: 'offline-core',
      modelLabel: 'Instant Core',
    };
  }

  if (/^(thanks|thank you|thx|appreciate it|great job|nice)$/i.test(lower)) {
    return {
      answer: `Anytime, ${addressAs}.`,
      source: 'offline-core',
      modelLabel: 'Instant Core',
    };
  }

  if (/^(bye|goodbye|see you|later)$/i.test(lower)) {
    return {
      answer: `Standing by whenever you need me, ${addressAs}.`,
      source: 'offline-core',
      modelLabel: 'Instant Core',
    };
  }

  if (/\b(who are you|what are you|what can you do|your capabilities|help)\b/i.test(lower) && raw.length < 75) {
    return {
      answer: `I am **TRAVIS**, built for instant answers across any domain.\n\n- **Open-Ended Q&A**: Answers questions in science, coding, history, writing, and strategy (online via Gemini or offline via an on-device WebGPU neural model).\n- **Instant Local Tools (< 1ms)**: Math, algebra (\`solve x^2 - 5x + 6 = 0\`), percentages, unit & binary/hex conversions (\`72 F to C\`), statistics (\`stats 12, 18, 24\`), summarization (\`summarize: ...\`), \`uuid\`, \`sha256\`, \`base64\`, and \`format json\`.\n- **Mark HUD Scan & Wake-Up Protocol**: Camera visual scanning, proactive daily briefings, natural-language reminders, Knowledge Vault, and hands-free voice (\`"Hey Travis"\`).`,
      source: 'offline-core',
      modelLabel: 'Instant Core',
    };
  }

  // 2. Local Extractive Summarizer & Quick Text Utilities
  const summarizeMatch = raw.match(/^(?:summarize|summary|tl;?dr)[:\s]+([\s\S]+)$/i);
  if (summarizeMatch && summarizeMatch[1].trim().length > 60) {
    const summary = summarizeTextLocally(summarizeMatch[1].trim(), 4);
    return {
      answer: `**Summary**\n\n${summary}`,
      source: 'offline-core',
      modelLabel: 'Instant Core · Summarizer',
    };
  }

  const wordCountMatch = raw.match(/^(?:word\s*count|count\s+words)[:\s]+([\s\S]+)$/i);
  if (wordCountMatch) {
    const body = wordCountMatch[1].trim();
    const words = body ? body.split(/\s+/).length : 0;
    return {
      answer: `**${words} words** · **${body.length} characters** (${body.replace(/\s+/g, '').length} without spaces).`,
      source: 'offline-core',
      modelLabel: 'Instant Core · Text',
    };
  }

  // 3. Date, Time & Countdown
  if (/\b(what time is it|current time|time now|what is the date|today'?s date|day of the week)\b/i.test(lower)) {
    const now = new Date();
    const formattedDate = now.toLocaleDateString(undefined, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const formattedTime = now.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    return {
      answer: `Certainly, ${addressAs}. Your local system clock reads **${formattedTime}** on **${formattedDate}**.`,
      source: 'offline-core',
      modelLabel: 'Instant Core · Clock',
    };
  }

  const daysUntilMatch = lower.match(/^days\s+(?:until|to|since)\s+(\d{4}-\d{2}-\d{2})\??$/);
  if (daysUntilMatch) {
    const target = new Date(`${daysUntilMatch[1]}T00:00:00`);
    if (!Number.isNaN(target.getTime())) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const diffDays = Math.round((target.getTime() - today.getTime()) / 86_400_000);
      const weekday = target.toLocaleDateString(undefined, { weekday: 'long' });
      return {
        answer:
          diffDays >= 0
            ? `**${daysUntilMatch[1]}** (${weekday}) is **${diffDays} days** from today.`
            : `**${daysUntilMatch[1]}** (${weekday}) was **${Math.abs(diffDays)} days** ago.`,
        source: 'offline-core',
        modelLabel: 'Instant Core · Calendar',
      };
    }
  }

  // 4. Developer, Random & Crypto Utilities
  if (/^(flip\s+(?:a\s+)?coin|coin\s+flip|heads\s+or\s+tails)$/i.test(lower)) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const side = buf[0] % 2 === 0 ? 'Heads' : 'Tails';
    return {
      answer: `Coin flip: **${side}**.`,
      source: 'offline-core',
      modelLabel: 'Instant Core · RNG',
    };
  }

  if (/^(roll\s+(?:a\s+)?(?:die|dice)|dice\s+roll)$/i.test(lower)) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const roll = (buf[0] % 6) + 1;
    return {
      answer: `Rolled a 6-sided die: **${roll}**.`,
      source: 'offline-core',
      modelLabel: 'Instant Core · RNG',
    };
  }

  const randMatch = lower.match(/^random\s+(?:number\s+)?(?:between\s+|from\s+)?(-?\d+)\s+(?:to|and|-)\s+(-?\d+)$/);
  if (randMatch) {
    const min = Math.min(Number(randMatch[1]), Number(randMatch[2]));
    const max = Math.max(Number(randMatch[1]), Number(randMatch[2]));
    const span = max - min + 1;
    if (span > 0 && span <= 1_000_000_000) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      const picked = min + (buf[0] % span);
      return {
        answer: `Random integer (${min}–${max}): **${picked}**.`,
        source: 'offline-core',
        modelLabel: 'Instant Core · RNG',
      };
    }
  }

  if (/^(uuid|generate uuid|new uuid)$/i.test(raw)) {
    return {
      answer: `Generated UUID v4:\n\`\`\`\n${crypto.randomUUID()}\n\`\`\``,
      source: 'offline-core',
      modelLabel: 'Instant Core · Utility',
    };
  }

  const pwMatch = lower.match(/^(?:generate\s+)?password(?:\s+(\d+))?$/);
  if (pwMatch) {
    const len = pwMatch[1] ? Number(pwMatch[1]) : 18;
    const pw = generateSecurePassword(len);
    return {
      answer: `Generated ${Math.max(8, Math.min(64, len))}-character cryptographic password:\n\`\`\`\n${pw}\n\`\`\``,
      source: 'offline-core',
      modelLabel: 'Instant Core · Crypto',
    };
  }

  const jsonMatch = raw.match(/^(?:format|validate|pretty)\s+json\s+([\s\S]+)$/i);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1]);
      return {
        answer: `Valid JSON:\n\`\`\`json\n${JSON.stringify(parsed, null, 2)}\n\`\`\``,
        source: 'offline-core',
        modelLabel: 'Instant Core · JSON',
      };
    } catch (err) {
      return {
        answer: `Invalid JSON, ${addressAs}: ${(err as Error).message}`,
        source: 'offline-core',
        modelLabel: 'Instant Core · JSON',
      };
    }
  }

  const shaMatch = raw.match(/^(?:sha256|hash)\s+(.+)$/i);
  if (shaMatch) {
    const digest = await computeSha256(shaMatch[1]);
    return {
      answer: `SHA-256 digest:\n\`\`\`\n${digest}\n\`\`\``,
      source: 'offline-core',
      modelLabel: 'Instant Core · Crypto',
    };
  }

  const b64EncodeMatch = raw.match(/^base64\s+encode\s+(.+)$/i);
  if (b64EncodeMatch) {
    const encoded = btoa(unescape(encodeURIComponent(b64EncodeMatch[1])));
    return {
      answer: `Base64 encoded output:\n\`\`\`\n${encoded}\n\`\`\``,
      source: 'offline-core',
      modelLabel: 'Instant Core · Utility',
    };
  }

  const b64DecodeMatch = raw.match(/^base64\s+decode\s+(.+)$/i);
  if (b64DecodeMatch) {
    try {
      const decoded = decodeURIComponent(escape(atob(b64DecodeMatch[1].trim())));
      return {
        answer: `Base64 decoded output:\n\`\`\`\n${decoded}\n\`\`\``,
        source: 'offline-core',
        modelLabel: 'Instant Core · Utility',
      };
    } catch {
      return {
        answer: `That string does not appear to be valid Base64, ${addressAs}.`,
        source: 'offline-core',
        modelLabel: 'Instant Core · Utility',
      };
    }
  }

  // 5. Statistics Solver
  const statsMatch = raw.match(/^(?:stats|statistics|mean|average|median)\s+([0-9.,\s-]+)$/i);
  if (statsMatch) {
    const nums = statsMatch[1]
      .split(/[,\s]+/)
      .map((n) => Number(n.trim()))
      .filter((n) => !Number.isNaN(n));
    if (nums.length > 0) {
      const sorted = [...nums].sort((a, b) => a - b);
      const sum = nums.reduce((a, b) => a + b, 0);
      const mean = sum / nums.length;
      const mid = Math.floor(sorted.length / 2);
      const median =
        sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
      const variance =
        nums.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / nums.length;
      const stdDev = Math.sqrt(variance);
      return {
        answer: `**Statistical Summary (${nums.length} values)**\n- **Mean:** ${Number(mean.toFixed(4))}\n- **Median:** ${Number(median.toFixed(4))}\n- **Std Dev:** ${Number(stdDev.toFixed(4))}\n- **Min / Max:** ${sorted[0]} / ${sorted[sorted.length - 1]}\n- **Sum:** ${Number(sum.toFixed(4))}`,
        source: 'offline-core',
        modelLabel: 'Instant Core · Statistics',
      };
    }
  }

  // 6. Quadratic Equation Solver
  const quadratic = tryQuadraticSolve(raw);
  if (quadratic) {
    return {
      answer: quadratic,
      source: 'offline-core',
      modelLabel: 'Instant Core · Algebra',
    };
  }

  // 7. Number Base & Unit Conversions
  const baseConv = tryBaseConversion(raw);
  if (baseConv) {
    return {
      answer: baseConv,
      source: 'offline-core',
      modelLabel: 'Instant Core · Converter',
    };
  }

  const fxConv = tryCurrencyConversion(raw);
  if (fxConv) {
    return {
      answer: fxConv,
      source: 'offline-core',
      modelLabel: 'Field Pack · Offline FX',
    };
  }

  const conversion = tryUnitConversion(raw);
  if (conversion) {
    return {
      answer: conversion,
      source: 'offline-core',
      modelLabel: 'Instant Core · Converter',
    };
  }

  // 8. Natural-Language & Symbolic Math
  const naturalMath = tryNaturalMath(raw);
  if (naturalMath) {
    return {
      answer: naturalMath,
      source: 'offline-core',
      modelLabel: 'Instant Core · Math Engine',
    };
  }

  const mathCandidate = raw
    .replace(/^(what is|calculate|compute|eval|solve)\s+/i, '')
    .replace(/\?+$/, '')
    .trim();
  const mathResult = evaluateMathExpression(mathCandidate);
  if (mathResult !== null && /[+\-*/^()]|sqrt|sin|cos|tan|log|ln/.test(mathCandidate)) {
    return {
      answer: `\`${mathCandidate}\` = **${Number(mathResult.toPrecision(12))}**`,
      source: 'offline-core',
      modelLabel: 'Instant Core · Math Engine',
    };
  }

  // Prime check
  const primeMatch = lower.match(/^(?:is\s+)?(\d+)\s+(?:a\s+)?prime\??$/);
  if (primeMatch) {
    const n = Number(primeMatch[1]);
    if (n < 2) {
      return {
        answer: `**${n}** is not a prime number.`,
        source: 'offline-core',
        modelLabel: 'Instant Core · Math Engine',
      };
    }
    let divisor = 0;
    for (let i = 2; i * i <= n; i++) {
      if (n % i === 0) {
        divisor = i;
        break;
      }
    }
    return {
      answer:
        divisor === 0
          ? `**${n}** is a prime number.`
          : `**${n}** is composite (divisible by **${divisor}**).`,
      source: 'offline-core',
      modelLabel: 'Instant Core · Math Engine',
    };
  }

  return null;
}

export function parseTeachMemoryCommand(
  rawText: string
): { trigger: string; correction: string } | null {
  const text = rawText.trim();
  const arrowMatch = text.match(/^(?:teach|correct|remember(?:\s+that)?)\s*:?\s+(.+?)\s*(?:=>|->|=)\s*(.+)$/i);
  if (arrowMatch) {
    return {
      trigger: arrowMatch[1].trim(),
      correction: arrowMatch[2].trim(),
    };
  }

  const factIsMatch = text.match(
    /^(?:please\s+)?(?:remember\s+that|note\s+that|correct\s+that|no,?\s*actually)\s+(.+?)\s+(?:is|are|was|means)\s+(.+)$/i
  );
  if (factIsMatch) {
    return {
      trigger: factIsMatch[1].trim(),
      correction: `${factIsMatch[1].trim()} is ${factIsMatch[2].trim().replace(/\.$/, '')}.`,
    };
  }

  const genericRemember = text.match(/^(?:please\s+)?(?:remember\s+that|remember:|teach:|correct:)\s+(.+)$/i);
  if (genericRemember) {
    const body = genericRemember[1].trim();
    return {
      trigger: body.slice(0, 80),
      correction: body,
    };
  }

  return null;
}

export function findRelevantTaughtMemories(
  query: string,
  memories: TaughtMemory[]
): string {
  if (!memories || memories.length === 0) return '';
  const tokens = tokenize(query);
  const scored = memories
    .map((m) => ({
      m,
      score: scoreMatch(tokens, `${m.trigger} ${m.correction} ${m.note ?? ''}`, [m.trigger]),
    }))
    .filter((x) => x.score >= 1.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const chosen = scored.length > 0 ? scored.map((s) => s.m) : memories.slice(0, 5);
  return chosen
    .map((m) => `- When asked about "${m.trigger}": ${m.correction}`)
    .join('\n');
}

export function tryFastMemoryLookup(params: {
  query: string;
  vaultNotes: VaultNote[];
  cachedQAs: CachedQA[];
  taughtMemories?: TaughtMemory[];
}): OfflineQueryResult | null {
  const normQuery = params.query.toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim();
  if (!normQuery) return null;

  // 0. User-taught Permanent Memory & Corrections (Highest priority, < 0.2ms)
  if (params.taughtMemories && params.taughtMemories.length > 0) {
    for (const mem of params.taughtMemories) {
      const normTrig = mem.trigger.toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim();
      if (normTrig && (normQuery === normTrig || normQuery.includes(normTrig) || normTrig.includes(normQuery))) {
        return {
          answer: mem.correction,
          source: 'memory',
          modelLabel: 'Permanent Memory (Taught)',
        };
      }
    }

    const memTokens = tokenize(params.query);
    if (memTokens.length > 0) {
      const scored = params.taughtMemories
        .map((mem) => ({
          mem,
          score: scoreMatch(memTokens, `${mem.trigger} ${mem.correction}`, [mem.trigger]),
        }))
        .filter((h) => h.score >= 3.2)
        .sort((a, b) => b.score - a.score);
      if (scored.length > 0) {
        return {
          answer: scored[0].mem.correction,
          source: 'memory',
          modelLabel: 'Permanent Memory (Taught)',
        };
      }
    }
  }

  // 1. Exact cached answer hit (< 1ms)
  for (const qa of params.cachedQAs) {
    const normCached = qa.question.toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim();
    if (normCached === normQuery && qa.answer.trim()) {
      return {
        answer: qa.answer,
        source: 'offline-core',
        modelLabel: 'Instant Memory Cache',
      };
    }
  }

  // 2. High-confidence Knowledge Vault hit (< 1ms)
  const tokens = tokenize(params.query);
  if (tokens.length > 0 && params.vaultNotes.length > 0) {
    const vaultHits = params.vaultNotes
      .filter((n) => n.id !== 'vault-protocol-2')
      .map((note) => ({
        note,
        score: scoreMatch(tokens, `${note.title} ${note.category} ${note.content}`, [
          note.title,
          note.category,
        ]),
      }))
      .filter((h) => h.score >= 4.2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 2);

    if (vaultHits.length > 0) {
      const formatted = vaultHits
        .map((h) => `**${h.note.title}** (${h.note.category})\n${h.note.content}`)
        .join('\n\n');
      return {
        answer: formatted,
        source: 'vault',
        modelLabel: 'Knowledge Vault (Instant)',
      };
    }
  }

  return null;
}

export function tryInstantFactualAnswer(query: string): OfflineQueryResult | null {
  const lower = query.toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim();
  if (!lower) return null;

  // Guard: never intercept live-web queries about schools/principals/headmasters or named people
  if (
    /\b(school|schools|secondary school|high school|primary school|academy|college|university|universities|headmaster|headmaster's|headmistress|principal|principals|headteacher|chancellor|dean)\b/i.test(
      lower
    )
  ) {
    return null;
  }

  // 1. Country -> Capital O(1) lookup (< 0.05ms across ~195 countries)
  const capMatch = lower.match(
    /^(?:what\s+is\s+)?(?:the\s+)?capital(?:\s+city)?\s+of\s+(?:the\s+)?([a-z\s'-]+?)$/i
  );
  if (capMatch) {
    const countryKey = capMatch[1].trim();
    const capital = ALL_COUNTRY_CAPITALS[countryKey];
    if (capital) {
      const displayCountry = countryKey.replace(/\b\w/g, (c) => c.toUpperCase());
      return {
        answer: `The capital of **${displayCountry}** is **${capital}**.`,
        source: 'offline-core',
        modelLabel: 'Academic Pack · Geography',
      };
    }
  }

  // 2. Complete 118-Element Periodic Table O(1) lookup by name, symbol, or atomic number (< 0.05ms)
  const elemByNumMatch = lower.match(
    /^(?:what\s+is\s+)?(?:element|atomic\s+number)\s+#?(\d{1,3})$/i
  );
  if (elemByNumMatch) {
    const el = ELEMENT_BY_NUMBER.get(Number(elemByNumMatch[1]));
    if (el) {
      return {
        answer: formatPeriodicElement(el),
        source: 'offline-core',
        modelLabel: 'Academic Pack · Periodic Table',
      };
    }
  }

  const elemMatch = lower.match(
    /^(?:what\s+is\s+(?:the\s+)?)?(?:chemical\s+symbol|symbol|atomic\s+number|atomic\s+mass|element|periodic\s+element)\s+(?:for|of|named)?\s*([a-z]{1,20})$/i
  );
  if (elemMatch) {
    const key = elemMatch[1].trim();
    const el = ELEMENT_BY_NAME.get(key) ?? ELEMENT_BY_SYMBOL.get(key);
    if (el) {
      return {
        answer: formatPeriodicElement(el),
        source: 'offline-core',
        modelLabel: 'Academic Pack · Periodic Table',
      };
    }
  }

  // Also match bare element questions like "what is Au" or "tell me about Carbon"
  const bareElem = lower.match(/^(?:what\s+is|explain|tell\s+me\s+about)\s+([a-z]{1,20})$/i);
  if (bareElem) {
    const el = ELEMENT_BY_NAME.get(bareElem[1]) ?? ELEMENT_BY_SYMBOL.get(bareElem[1]);
    if (el) {
      return {
        answer: formatPeriodicElement(el),
        source: 'offline-core',
        modelLabel: 'Academic Pack · Periodic Table',
      };
    }
  }

  // 3. Direct mathematical constants
  if (/^(?:what\s+is\s+)?(?:the\s+value\s+of\s+)?pi$/i.test(lower)) {
    return {
      answer: `**π (Pi)** ≈ **3.141592653589793**.`,
      source: 'offline-core',
      modelLabel: 'Academic Pack · Mathematics',
    };
  }

  // If asking "who is <person>" (not Angetile Mwaisaka), let Google Search Grounding answer online
  if (/^who\s+(is|was|are)\s+/i.test(lower) && !/\b(newton|einstein|curie|turing|tesla|lovelace|galileo|darwin|bell|mendel|mansa\s+musa|nyerere|nkrumah|mandela)\b/i.test(lower)) {
    return null;
  }

  // 4. Instant Academic Reference Pack + Code Syntax + Encyclopedia (< 0.1s)
  const tokens = tokenize(query);
  if (tokens.length > 0 && tokens.length <= 12) {
    const acadHits = ACADEMIC_REFERENCES.map((entry) => ({
      entry,
      score: scoreMatch(
        tokens,
        `${entry.subject} ${entry.title} ${entry.formulaOrLaw} ${entry.explanation}`,
        [...entry.keywords, entry.title, entry.subject]
      ),
    }))
      .filter((h) => h.score >= 3.0)
      .sort((a, b) => b.score - a.score);

    if (acadHits.length > 0) {
      const top = acadHits[0].entry;
      return {
        answer: `**${top.subject} — ${top.title}**\n- **Key Formula / Law:** \`${top.formulaOrLaw}\`\n- **Explanation:** ${top.explanation}\n- **Worked Example:** ${top.workedExample}`,
        source: 'offline-core',
        modelLabel: `Academic Pack · ${top.subject}`,
      };
    }

    const synHits = CODE_SYNTAX_REFS.map((s) => ({
      s,
      score: scoreMatch(tokens, `${s.language} ${s.topic} ${s.notes}`, s.keywords),
    }))
      .filter((h) => h.score >= 4.5)
      .sort((a, b) => b.score - a.score);
    if (synHits.length > 0) {
      const s = synHits[0].s;
      return {
        answer: `**${s.language} — ${s.topic}**\n\`\`\`\n${s.snippet}\n\`\`\`\n${s.notes}`,
        source: 'offline-core',
        modelLabel: 'Field Pack · Code Ref',
      };
    }

    const isMedicalAidIntent =
      /\b(first aid|cpr|bleeding|choking|burn|burns|fracture|shock|heatstroke|hypothermia|water purif|poison|wound|seizure|heimlich|tourniquet|cardiac arrest)\b/i.test(
        query
      );
    if (isMedicalAidIntent) {
      const aidHits = FIRST_AID_GUIDES.map((g) => ({
        g,
        score: scoreMatch(tokens, `${g.title} ${g.summary} ${g.steps.join(' ')}`, g.keywords),
      }))
        .filter((h) => h.score >= 3.5)
        .sort((a, b) => b.score - a.score);
      if (aidHits.length > 0) {
        const g = aidHits[0].g;
        return {
          answer: `**${g.title}** (${g.urgency})\n${g.summary}\n\n${g.steps
            .map((s, idx) => `${idx + 1}. ${s}`)
            .join('\n')}`,
          source: 'offline-core',
          modelLabel: 'Field Pack · First Aid',
        };
      }
    }

    const hits = ENCYCLOPEDIA.map((article) => ({
      article,
      score: scoreMatch(tokens, `${article.title} ${article.body}`, article.keywords),
    }))
      .filter((h) => h.score >= 4.6)
      .sort((a, b) => b.score - a.score);

    if (hits.length > 0) {
      const top = hits[0].article;
      return {
        answer: `**${top.title}**\n\n${top.body}`,
        source: 'offline-core',
        modelLabel: 'Instant Knowledge Base',
      };
    }
  }

  return null;
}

export async function runOfflineCoreQuery(params: {
  query: string;
  userName: string;
  vaultNotes: VaultNote[];
  cachedQAs: CachedQA[];
  taughtMemories?: TaughtMemory[];
  hasWebGPUModelReady: boolean;
}): Promise<OfflineQueryResult> {
  const instantHit = await tryInstantLocalTool({
    query: params.query,
    userName: params.userName,
  });
  if (instantHit) return instantHit;

  const fastMemory = tryFastMemoryLookup({
    query: params.query,
    vaultNotes: params.vaultNotes,
    cachedQAs: params.cachedQAs,
    taughtMemories: params.taughtMemories,
  });
  if (fastMemory) return fastMemory;

  const instantFact = tryInstantFactualAnswer(params.query);
  if (instantFact) return instantFact;

  const raw = params.query.trim();
  const addressAs = params.userName.trim() || 'Sir';

  // 9. Search Personal Knowledge Vault (multi-note synthesis, high relevance only)
  const queryTokens = tokenize(raw);
  if (queryTokens.length > 0 && params.vaultNotes.length > 0) {
    const vaultHits = params.vaultNotes
      .filter((n) => n.id !== 'vault-protocol-2')
      .map((note) => ({
        note,
        score: scoreMatch(queryTokens, `${note.title} ${note.category} ${note.content}`, [
          note.title,
          note.category,
        ]),
      }))
      .filter((h) => h.score >= 3.0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 2);

    if (vaultHits.length > 0) {
      const formatted = vaultHits
        .map((h) => `**${h.note.title}** (${h.note.category})\n${h.note.content}`)
        .join('\n\n');
      return {
        answer: formatted,
        source: 'vault',
        modelLabel: 'Knowledge Vault (Offline)',
      };
    }
  }

  // 10. Search Cached Previous Answers
  if (queryTokens.length > 0 && params.cachedQAs.length > 0) {
    const qaHits = params.cachedQAs
      .map((qa) => ({
        qa,
        score: scoreMatch(queryTokens, `${qa.question} ${qa.answer}`, [qa.question]),
      }))
      .filter((h) => h.score >= 2.2)
      .sort((a, b) => b.score - a.score);

    if (qaHits.length > 0) {
      return {
        answer: qaHits[0].qa.answer,
        source: 'offline-core',
        modelLabel: 'Offline Memory Cache',
      };
    }
  }

  // 11. Search Academic Reference Pack & Built-in Encyclopedia
  if (queryTokens.length > 0) {
    const acadFallback = ACADEMIC_REFERENCES.map((entry) => ({
      entry,
      score: scoreMatch(
        queryTokens,
        `${entry.subject} ${entry.title} ${entry.formulaOrLaw} ${entry.explanation}`,
        entry.keywords
      ),
    }))
      .filter((h) => h.score >= 2.2)
      .sort((a, b) => b.score - a.score);

    if (acadFallback.length > 0) {
      const top = acadFallback[0].entry;
      return {
        answer: `**${top.subject} — ${top.title}**\n- **Key Formula / Law:** \`${top.formulaOrLaw}\`\n- **Explanation:** ${top.explanation}\n- **Worked Example:** ${top.workedExample}`,
        source: 'offline-core',
        modelLabel: `Academic Pack · ${top.subject}`,
      };
    }

    const articleHits = ENCYCLOPEDIA.map((article) => ({
      article,
      score: scoreMatch(queryTokens, `${article.title} ${article.body}`, article.keywords),
    }))
      .filter((h) => h.score >= 2.2)
      .sort((a, b) => b.score - a.score);

    if (articleHits.length > 0) {
      const top = articleHits[0].article;
      return {
        answer: `**${top.title}**\n\n${top.body}`,
        source: 'offline-core',
        modelLabel: 'Offline Encyclopedia',
      };
    }
  }

  // 12. Direct, concise offline guidance
  const needsLiveGoogle = /\b(school|schools|headmaster|principal|headteacher|college|university)\b/i.test(raw) || /^who\s+(is|was)\s+/i.test(raw);
  return {
    answer: needsLiveGoogle
      ? `Looking up live details on schools, principals/headmasters, or specific individuals uses **Google Search Grounding**, ${addressAs}. Toggle **Offline Mode: Off** (or reconnect to the internet) and ask again for live verified results.`
      : params.hasWebGPUModelReady
      ? `My on-device neural model isn't active on this browser session yet, ${addressAs}. Open **Offline Brain** to activate it, or toggle **Offline Mode: Off** for instant cloud answers.`
      : `That question needs either an on-device model downloaded in **Offline Brain** or **Offline Mode: Off** (click **Go Online** above) to answer directly, ${addressAs}.`,
    source: 'offline-core',
    modelLabel: 'Offline Core',
  };
}
