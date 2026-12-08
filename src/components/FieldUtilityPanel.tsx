import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Calculator,
  Check,
  Code2,
  Coins,
  Copy,
  RefreshCw,
  Search,
  Volume2,
  WifiOff,
} from 'lucide-react';
import {
  CODE_SYNTAX_REFS,
  FIRST_AID_GUIDES,
  loadCachedFxRates,
  saveCachedFxRates,
  type CurrencyRateEntry,
} from '../lib/fieldPackData';
import { evaluateMathExpression } from '../lib/offlineKnowledge';

interface FieldUtilityPanelProps {
  isOnline: boolean;
  onSpeak?: (text: string) => void;
}

type FieldSubTab = 'first-aid' | 'converter' | 'calculator' | 'syntax';

const UNIT_GROUPS: Record<
  string,
  { label: string; units: Record<string, number> }
> = {
  length: {
    label: 'Length',
    units: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, yd: 0.9144, ft: 0.3048, in: 0.0254 },
  },
  mass: {
    label: 'Mass',
    units: { kg: 1000, g: 1, mg: 0.001, lb: 453.59237, oz: 28.349523 },
  },
  speed: {
    label: 'Speed',
    units: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, knots: 0.514444 },
  },
  data: {
    label: 'Data',
    units: { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 },
  },
};

export const FieldUtilityPanel: React.FC<FieldUtilityPanelProps> = ({
  isOnline,
  onSpeak,
}) => {
  const [subTab, setSubTab] = useState<FieldSubTab>('first-aid');
  const [aidQuery, setAidQuery] = useState('');
  const [selectedGuideId, setSelectedGuideId] = useState(FIRST_AID_GUIDES[0].id);

  // Currency & Unit Converter state
  const initialFx = useMemo(() => loadCachedFxRates(), []);
  const [fxRates, setFxRates] = useState<CurrencyRateEntry[]>(initialFx.rates);
  const [fxUpdatedAt, setFxUpdatedAt] = useState<number>(initialFx.updatedAt);
  const [fxAmount, setFxAmount] = useState('100');
  const [fxFrom, setFxFrom] = useState('USD');
  const [fxTo, setFxTo] = useState('TZS');
  const [fxSyncing, setFxSyncing] = useState(false);
  const [fxStatus, setFxStatus] = useState<string | null>(null);

  const [unitGroup, setUnitGroup] = useState<string>('length');
  const [unitValue, setUnitValue] = useState('5');
  const [unitFrom, setUnitFrom] = useState('km');
  const [unitTo, setUnitTo] = useState('mi');

  // Scientific & Graphing Calculator state
  const [sciExpr, setSciExpr] = useState('sqrt(144) * sin(pi/6) + 2^5');
  const [graphExpr, setGraphExpr] = useState('sin(x) * 2 + 0.2 * x');
  const [xRange, setXRange] = useState(8);
  const [hoverX, setHoverX] = useState<number | null>(null);

  // Code Syntax Ref state
  const [codeSearch, setCodeSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredGuides = useMemo(() => {
    const q = aidQuery.trim().toLowerCase();
    if (!q) return FIRST_AID_GUIDES;
    return FIRST_AID_GUIDES.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        g.keywords.some((k) => k.includes(q))
    );
  }, [aidQuery]);

  const activeGuide =
    filteredGuides.find((g) => g.id === selectedGuideId) ??
    filteredGuides[0] ??
    FIRST_AID_GUIDES[0];

  const fxResult = useMemo(() => {
    const amt = Number(fxAmount);
    if (!Number.isFinite(amt)) return null;
    const fromR = fxRates.find((r) => r.code === fxFrom);
    const toR = fxRates.find((r) => r.code === fxTo);
    if (!fromR || !toR || fromR.perUsd === 0) return null;
    return (amt / fromR.perUsd) * toR.perUsd;
  }, [fxAmount, fxFrom, fxTo, fxRates]);

  const handleSyncFxRates = async () => {
    if (!isOnline) {
      setFxStatus('Offline: using locally cached FX reference rates.');
      return;
    }
    setFxSyncing(true);
    setFxStatus(null);
    try {
      const resp = await fetch('https://open.er-api.com/v6/latest/USD');
      if (!resp.ok) throw new Error('FX service unavailable');
      const data = (await resp.json()) as { rates?: Record<string, number> };
      if (data.rates) {
        const updated = fxRates.map((entry) => ({
          ...entry,
          perUsd:
            typeof data.rates?.[entry.code] === 'number'
              ? data.rates[entry.code]
              : entry.perUsd,
        }));
        const ts = saveCachedFxRates(updated);
        setFxRates(updated);
        setFxUpdatedAt(ts);
        setFxStatus('FX rates updated & cached for zero-network use.');
      }
    } catch {
      setFxStatus('Could not reach live FX feed; cached offline rates preserved.');
    } finally {
      setFxSyncing(false);
    }
  };

  const unitResult = useMemo(() => {
    const val = Number(unitValue);
    if (!Number.isFinite(val)) return null;
    const grp = UNIT_GROUPS[unitGroup];
    if (!grp) return null;
    const f = grp.units[unitFrom];
    const t = grp.units[unitTo];
    if (!f || !t) return null;
    return (val * f) / t;
  }, [unitGroup, unitValue, unitFrom, unitTo]);

  const sciResult = useMemo(() => evaluateMathExpression(sciExpr), [sciExpr]);

  const graphPoints = useMemo(() => {
    const samples = 140;
    const minX = -xRange;
    const maxX = xRange;
    const pts: Array<{ x: number; y: number | null }> = [];
    for (let i = 0; i <= samples; i++) {
      const x = minX + ((maxX - minX) * i) / samples;
      const y = evaluateMathExpression(graphExpr, x);
      pts.push({
        x,
        y: y !== null && Math.abs(y) < 1000 ? y : null,
      });
    }
    const validYs = pts.map((p) => p.y).filter((y): y is number => y !== null);
    const minY = validYs.length > 0 ? Math.min(-2, ...validYs) : -5;
    const maxY = validYs.length > 0 ? Math.max(2, ...validYs) : 5;
    const pad = (maxY - minY) * 0.1 || 1;
    return {
      pts,
      minX,
      maxX,
      minY: minY - pad,
      maxY: maxY + pad,
    };
  }, [graphExpr, xRange]);

  const svgPath = useMemo(() => {
    const w = 520;
    const h = 220;
    const { pts, minX, maxX, minY, maxY } = graphPoints;
    let d = '';
    let drawing = false;
    for (const pt of pts) {
      if (pt.y === null) {
        drawing = false;
        continue;
      }
      const px = ((pt.x - minX) / (maxX - minX)) * w;
      const py = h - ((pt.y - minY) / (maxY - minY)) * h;
      if (!drawing) {
        d += `M ${px.toFixed(1)} ${py.toFixed(1)} `;
        drawing = true;
      } else {
        d += `L ${px.toFixed(1)} ${py.toFixed(1)} `;
      }
    }
    return d.trim();
  }, [graphPoints]);

  const filteredSyntax = useMemo(() => {
    const q = codeSearch.trim().toLowerCase();
    if (!q) return CODE_SYNTAX_REFS;
    return CODE_SYNTAX_REFS.filter(
      (s) =>
        s.language.toLowerCase().includes(q) ||
        s.topic.toLowerCase().includes(q) ||
        s.keywords.some((k) => k.includes(q))
    );
  }, [codeSearch]);

  const handleCopySnippet = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--j-border)] pb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-100">
            Zero-Network Survival & Field Utility Pack
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Works 100% offline during outages, travel, or zero-signal conditions—bundled locally on device.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-[var(--j-border)] bg-[var(--j-surface)] px-3 py-1.5 text-xs text-slate-300">
          <WifiOff className="w-3.5 h-3.5 text-[var(--j-accent)]" />
          <span>Zero-Network Ready</span>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'first-aid', label: 'First Aid & Survival', icon: Activity },
            { id: 'converter', label: 'Currency & Units', icon: Coins },
            { id: 'calculator', label: 'Sci & Graph Calc', icon: Calculator },
            { id: 'syntax', label: 'Code Syntax Refs', icon: Code2 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)]'
                  : 'border border-[var(--j-border)] bg-[var(--j-surface)] text-slate-300 hover:bg-[var(--j-surface-hover)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 1. First Aid & Emergency Guides */}
      {subTab === 'first-aid' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={aidQuery}
                onChange={(e) => setAidQuery(e.target.value)}
                placeholder="Search bleeding, CPR, burns, water..."
                className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[var(--j-accent)]"
              />
            </div>

            <div className="space-y-2">
              {filteredGuides.map((guide) => {
                const selected = guide.id === activeGuide.id;
                return (
                  <button
                    key={guide.id}
                    type="button"
                    onClick={() => setSelectedGuideId(guide.id)}
                    className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--j-accent-border)] bg-[var(--j-surface-hover)]'
                        : 'border-[var(--j-border)] bg-[var(--j-surface)] hover:bg-[var(--j-surface-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-100">
                        {guide.title}
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          guide.urgency === 'Critical'
                            ? 'text-rose-400'
                            : guide.urgency === 'Urgent'
                            ? 'text-amber-300'
                            : 'text-[var(--j-accent-text)]'
                        }`}
                      >
                        {guide.urgency}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400 line-clamp-2">
                      {guide.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--j-border)] pb-3">
              <div>
                <div className="text-xs font-medium text-[var(--j-accent-text)]">
                  {activeGuide.urgency} Protocol
                </div>
                <h2 className="mt-0.5 font-display text-xl font-semibold text-slate-100">
                  {activeGuide.title}
                </h2>
              </div>
              {onSpeak && (
                <button
                  type="button"
                  onClick={() =>
                    onSpeak(
                      `${activeGuide.title}. ${activeGuide.steps.join(' ')}`
                    )
                  }
                  className="flex items-center gap-1.5 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] cursor-pointer shrink-0"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Read Aloud
                </button>
              )}
            </div>

            <p className="text-sm text-slate-300">{activeGuide.summary}</p>

            <div className="space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Action Steps
              </div>
              <ol className="space-y-2">
                {activeGuide.steps.map((step, i) => (
                  <li
                    key={i}
                    className="flex gap-3 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-3 text-sm text-slate-200"
                  >
                    <span className="font-mono text-xs font-semibold text-[var(--j-accent-text)] pt-0.5">
                      0{i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                <AlertTriangle className="w-3.5 h-3.5" />
                Critical Warnings
              </div>
              <ul className="list-disc pl-5 text-xs text-rose-200/90 space-y-1">
                {activeGuide.doNot.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 2. Offline Currency & Unit Converters */}
      {subTab === 'converter' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Currency */}
          <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-100">
                  Offline Currency Converter
                </h2>
                <p className="text-xs text-slate-400">
                  Cached rates · Updated {new Date(fxUpdatedAt).toLocaleDateString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSyncFxRates()}
                disabled={fxSyncing}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${fxSyncing ? 'animate-spin' : ''}`} />
                Sync Rates
              </button>
            </div>

            {fxStatus && (
              <div className="rounded-lg border border-[var(--j-accent-border)] bg-[var(--j-accent-soft)] px-3 py-2 text-xs text-slate-200">
                {fxStatus}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Amount</label>
                <input
                  type="number"
                  value={fxAmount}
                  onChange={(e) => setFxAmount(e.target.value)}
                  className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm font-mono text-slate-100 focus:outline-none focus:border-[var(--j-accent)]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">From</label>
                <select
                  value={fxFrom}
                  onChange={(e) => setFxFrom(e.target.value)}
                  className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-[var(--j-accent)]"
                >
                  {fxRates.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.code} — {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">To</label>
                <select
                  value={fxTo}
                  onChange={(e) => setFxTo(e.target.value)}
                  className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-[var(--j-accent)]"
                >
                  {fxRates.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.code} — {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-4">
              <div className="text-xs text-slate-400">Converted Total</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[var(--j-accent-text)] tabular-nums">
                {fxResult !== null
                  ? `${fxResult.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${fxTo}`
                  : '—'}
              </div>
            </div>
          </div>

          {/* Physical Units */}
          <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-100">
                Engineering & Field Unit Converter
              </h2>
              <p className="text-xs text-slate-400">
                Zero-latency deterministic conversion across distance, weight, velocity, and data.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {Object.entries(UNIT_GROUPS).map(([key, grp]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setUnitGroup(key);
                    const keys = Object.keys(grp.units);
                    setUnitFrom(keys[0]);
                    setUnitTo(keys[1] ?? keys[0]);
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    unitGroup === key
                      ? 'bg-[var(--j-surface-hover)] text-[var(--j-accent-text)] border border-[var(--j-accent-border)]'
                      : 'border border-[var(--j-border)] bg-[var(--j-input)] text-slate-400'
                  }`}
                >
                  {grp.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Value</label>
                <input
                  type="number"
                  value={unitValue}
                  onChange={(e) => setUnitValue(e.target.value)}
                  className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm font-mono text-slate-100 focus:outline-none focus:border-[var(--j-accent)]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">From</label>
                <select
                  value={unitFrom}
                  onChange={(e) => setUnitFrom(e.target.value)}
                  className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-[var(--j-accent)]"
                >
                  {Object.keys(UNIT_GROUPS[unitGroup].units).map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">To</label>
                <select
                  value={unitTo}
                  onChange={(e) => setUnitTo(e.target.value)}
                  className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-[var(--j-accent)]"
                >
                  {Object.keys(UNIT_GROUPS[unitGroup].units).map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-4">
              <div className="text-xs text-slate-400">Result</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[var(--j-accent-text)] tabular-nums">
                {unitResult !== null
                  ? `${Number(unitResult.toPrecision(8))} ${unitTo}`
                  : '—'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Scientific & Graphing Calculator */}
      {subTab === 'calculator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Scientific Evaluator
            </h2>
            <p className="text-xs text-slate-400">
              Supports <code className="text-slate-300">sin, cos, tan, sqrt, log, ln, exp, abs, pi, e, ^</code>.
            </p>
            <input
              type="text"
              value={sciExpr}
              onChange={(e) => setSciExpr(e.target.value)}
              placeholder="e.g. sqrt(2025) + sin(pi/4)*10"
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2.5 text-sm font-mono text-slate-100 focus:outline-none focus:border-[var(--j-accent)]"
            />
            <div className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-4">
              <div className="text-xs text-slate-400">Exact Result</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[var(--j-accent-text)] tabular-nums">
                {sciResult !== null ? Number(sciResult.toPrecision(12)) : 'Invalid expression'}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                'sqrt(144) * 2^3',
                'sin(pi/3)^2 + cos(pi/3)^2',
                'ln(e^5)',
                'log(1000) + abs(-42)',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSciExpr(preset)}
                  className="rounded-md border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-1 text-xs font-mono text-slate-300 hover:border-[var(--j-accent-border)] cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-slate-100">
                Offline Function Plotter · y = f(x)
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Range ±{xRange}</span>
                <input
                  type="range"
                  min={2}
                  max={25}
                  value={xRange}
                  onChange={(e) => setXRange(Number(e.target.value))}
                  className="w-24 accent-[var(--j-accent)]"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={graphExpr}
                onChange={(e) => setGraphExpr(e.target.value)}
                placeholder="f(x), e.g. x^2 - 4"
                className="flex-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm font-mono text-slate-100 focus:outline-none focus:border-[var(--j-accent)]"
              />
              {['sin(x)*2', 'x^2 - 4', 'exp(-0.2*x^2)*3'].map((fn) => (
                <button
                  key={fn}
                  type="button"
                  onClick={() => setGraphExpr(fn)}
                  className="hidden sm:inline-flex rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-2 text-xs font-mono text-slate-300 hover:text-white cursor-pointer"
                >
                  {fn}
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-input)] p-3">
              <svg
                viewBox="0 0 520 220"
                className="w-full h-56 select-none"
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = (e.clientX - rect.left) / rect.width;
                  const x =
                    graphPoints.minX +
                    ratio * (graphPoints.maxX - graphPoints.minX);
                  setHoverX(x);
                }}
                onMouseLeave={() => setHoverX(null)}
              >
                {/* Horizontal zero axis */}
                {(() => {
                  const { minY, maxY, minX, maxX } = graphPoints;
                  const y0 = 220 - ((0 - minY) / (maxY - minY)) * 220;
                  const x0 = ((0 - minX) / (maxX - minX)) * 520;
                  return (
                    <>
                      {y0 >= 0 && y0 <= 220 && (
                        <line x1={0} y1={y0} x2={520} y2={y0} stroke="rgba(148,163,184,0.28)" strokeDasharray="4 4" />
                      )}
                      {x0 >= 0 && x0 <= 520 && (
                        <line x1={x0} y1={0} x2={x0} y2={220} stroke="rgba(148,163,184,0.28)" strokeDasharray="4 4" />
                      )}
                    </>
                  );
                })()}

                {svgPath && (
                  <path
                    d={svgPath}
                    fill="none"
                    stroke="var(--j-accent)"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                  />
                )}
              </svg>

              <div className="mt-2 flex items-center justify-between text-xs font-mono text-slate-400">
                <span>
                  Domain: [{graphPoints.minX}, {graphPoints.maxX}] · Y: [{graphPoints.minY.toFixed(1)}, {graphPoints.maxY.toFixed(1)}]
                </span>
                {hoverX !== null && (
                  <span className="text-[var(--j-accent-text)]">
                    x={hoverX.toFixed(2)} → y=
                    {(() => {
                      const val = evaluateMathExpression(graphExpr, hoverX);
                      return val !== null ? val.toFixed(3) : 'undef';
                    })()}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Offline Code Syntax References */}
      {subTab === 'syntax' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={codeSearch}
              onChange={(e) => setCodeSearch(e.target.value)}
              placeholder="Filter Python, TypeScript, SQL, Bash, Git, Regex..."
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[var(--j-accent)]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredSyntax.map((refItem) => (
              <div
                key={refItem.id}
                className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--j-accent-text)]">
                      {refItem.language}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopySnippet(refItem.id, refItem.snippet)}
                      className="flex items-center gap-1 rounded-md border border-[var(--j-border)] bg-[var(--j-input)] px-2 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                    >
                      {copiedId === refItem.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-100">{refItem.topic}</h3>
                  <pre className="overflow-x-auto rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-3 text-xs font-mono text-slate-200 leading-relaxed">
                    {refItem.snippet}
                  </pre>
                </div>
                <p className="text-xs text-slate-400">{refItem.notes}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
