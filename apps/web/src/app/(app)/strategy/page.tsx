'use client';
import { useState } from 'react';
import useSWR, { mutate as globalMutate } from 'swr';

import { fetcher } from '@/lib/api-client';

const LEVELS = ['enterprise', 'portfolio', 'product', 'domain'] as const;
type Level = typeof LEVELS[number];

// Valid parent level for each level
const PARENT_LEVEL: Record<Level, Level | null> = {
  enterprise: null,
  portfolio: 'enterprise',
  product: 'portfolio',
  domain: 'product',
};

const LEVEL_ICONS: Record<Level, string> = {
  enterprise: '🌐',
  portfolio: '📦',
  product: '📱',
  domain: '🔧',
};

type KeyResult = {
  id: string;
  name: string;
  target: number;
  current: number;
  unit: string;
  contributionWeightPct: number;
};

type StrategyObject = {
  id: string;
  name: string;
  objectiveText: string;
  level: Level;
  parentNodeId: string | null;
  status: string;
  activePlaybook: string;
  validUntil: string;
  keyResults?: KeyResult[];
};

type FormState = {
  name: string;
  objectiveText: string;
  level: Level;
  parentNodeId: string;
  validUntil: string;
  metricName: string;
  metricTarget: string;
  metricUnit: string;
};

const EMPTY_FORM: FormState = {
  name: '',
  objectiveText: '',
  level: 'domain',
  parentNodeId: '',
  validUntil: '',
  metricName: '',
  metricTarget: '',
  metricUnit: '%',
};

function KrRow({ kr, nodeId }: { kr: KeyResult; nodeId: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(kr.current));
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    await fetch(`/api/key-results/${kr.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ current: Number(value) }),
    });
    setSaving(false);
    setEditing(false);
    await globalMutate('/api/strategy-objects');
    await globalMutate('/api/portfolio-map');
  }

  const pct = kr.target > 0 ? Math.min(100, Math.round((kr.current / kr.target) * 100)) : 0;
  const barColor = pct >= 70 ? 'bg-green-500' : pct >= 40 ? 'bg-amber-400' : 'bg-red-400';

  return (
    <div className="mt-2 bg-slate-50 rounded-lg px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-700 flex-1 truncate">{kr.name}</span>
        {editing ? (
          <div className="flex items-center gap-1">
            <input
              type="number"
              className="w-20 border border-slate-300 rounded px-2 py-0.5 text-xs"
              value={value}
              onChange={e => setValue(e.target.value)}
              min={0}
            />
            <span className="text-xs text-slate-400">/ {kr.target} {kr.unit}</span>
            <button
              onClick={save}
              disabled={saving}
              className="text-xs bg-blue-600 text-white px-2 py-0.5 rounded disabled:opacity-50"
            >
              {saving ? '…' : 'Save'}
            </button>
            <button onClick={() => setEditing(false)} className="text-xs text-slate-400 hover:text-slate-600">✕</button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">{kr.current} / {kr.target} {kr.unit}</span>
            <span className={`text-xs font-bold ${pct >= 70 ? 'text-green-700' : pct >= 40 ? 'text-amber-700' : 'text-red-700'}`}>{pct}%</span>
            <button
              onClick={() => { setValue(String(kr.current)); setEditing(true); }}
              className="text-xs text-blue-500 hover:text-blue-700 underline"
            >
              Update
            </button>
          </div>
        )}
      </div>
      <div className="w-full bg-slate-200 rounded-full h-1 mt-1.5">
        <div className={`h-1 rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function StrategyPage() {
  const { data: objects, mutate } = useSWR<StrategyObject[]>('/api/strategy-objects', fetcher);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm(f => ({ ...f, [key]: value }));
    if (key === 'level') setForm(f => ({ ...f, [key]: value, parentNodeId: '' }));
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!form.metricName.trim()) {
      setError('At least one key result is required.');
      return;
    }

    setCreating(true);
    const res = await fetch('/api/strategy-objects', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: form.name.trim() || undefined,
        objectiveText: form.objectiveText,
        level: form.level,
        parentNodeId: form.parentNodeId || undefined,
        validUntil: form.validUntil + 'T00:00:00Z',
        metrics: [{ name: form.metricName, target: Number(form.metricTarget) || 100, unit: form.metricUnit }],
      }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.message ?? 'Failed to create — check your inputs.');
      setCreating(false);
      return;
    }

    await mutate();
    setCreating(false);
    setShowForm(false);
    setForm(EMPTY_FORM);
  }

  const grouped = LEVELS.reduce<Record<Level, StrategyObject[]>>((acc, level) => {
    acc[level] = (objects ?? []).filter(o => o.level === level);
    return acc;
  }, { enterprise: [], portfolio: [], product: [], domain: [] });

  const parentLevel = PARENT_LEVEL[form.level];
  const eligibleParents = parentLevel ? (grouped[parentLevel] ?? []) : [];

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Strategy Objects</h1>
          <p className="text-slate-500 text-sm mt-1">OKR hierarchy · specs link at Domain level (🔧)</p>
        </div>
        <button
          onClick={() => { setShowForm(v => !v); setError(null); }}
          className="bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors"
        >
          + New
        </button>
      </div>

      {showForm && (
        <form onSubmit={create} className="bg-white rounded-xl border border-amber-200 p-5 mb-6 space-y-3">
          <h3 className="font-bold text-slate-900">New Strategy Object</h3>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-sm">{error}</div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wide">Level</label>
              <select
                value={form.level}
                onChange={e => setField('level', e.target.value as Level)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
              >
                {LEVELS.map(l => (
                  <option key={l} value={l}>{LEVEL_ICONS[l]} {l}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wide">Valid Until</label>
              <input
                required
                type="date"
                value={form.validUntil}
                onChange={e => setField('validUntil', e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
              />
            </div>

            {parentLevel && (
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wide">
                  Parent ({LEVEL_ICONS[parentLevel]} {parentLevel})
                </label>
                {eligibleParents.length === 0 ? (
                  <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    No {parentLevel}-level objects exist yet. Create one first.
                  </div>
                ) : (
                  <select
                    required
                    value={form.parentNodeId}
                    onChange={e => setField('parentNodeId', e.target.value)}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
                  >
                    <option value="">— select parent —</option>
                    {eligibleParents.map(p => (
                      <option key={p.id} value={p.id}>{p.name || p.objectiveText}</option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wide">Short name (optional)</label>
              <input
                value={form.name}
                onChange={e => setField('name', e.target.value)}
                maxLength={100}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
                placeholder="e.g. Claims Automation"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wide">Objective</label>
              <textarea
                required
                rows={2}
                value={form.objectiveText}
                onChange={e => setField('objectiveText', e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none"
                placeholder="What measurable outcome does this target?"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-2 uppercase tracking-wide">Key Result <span className="text-red-500">*</span></label>
              <div className="flex gap-2">
                <input
                  required
                  value={form.metricName}
                  onChange={e => setField('metricName', e.target.value)}
                  className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
                  placeholder="e.g. Cycle time (days)"
                />
                <input
                  type="number"
                  required
                  value={form.metricTarget}
                  onChange={e => setField('metricTarget', e.target.value)}
                  className="w-24 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
                  placeholder="Target"
                  min={1}
                />
                <input
                  value={form.metricUnit}
                  onChange={e => setField('metricUnit', e.target.value)}
                  className="w-20 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
                  placeholder="Unit"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              disabled={creating}
              className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold py-2 px-4 rounded-lg text-sm transition-colors"
            >
              {creating ? 'Creating…' : 'Create'}
            </button>
            <button
              type="button"
              onClick={() => { setShowForm(false); setError(null); }}
              className="text-slate-500 text-sm hover:text-slate-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="space-y-8">
        {LEVELS.map(level => (
          <div key={level}>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              {LEVEL_ICONS[level]} {level}
            </div>
            {grouped[level].length === 0 ? (
              <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-4 text-center text-xs text-slate-400">
                No {level}-level objects yet
              </div>
            ) : (
              <div className="space-y-3">
                {grouped[level].map(obj => (
                  <ObjectCard key={obj.id} obj={obj} />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ObjectCard({ obj }: { obj: StrategyObject }) {
  const { data: krs } = useSWR<KeyResult[]>(
    `/api/strategy-objects/${obj.id}/key-results`,
    fetcher
  );

  return (
    <div className="bg-white rounded-xl border border-slate-100 p-4">
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          {obj.name && <p className="font-bold text-slate-900 text-sm">{obj.name}</p>}
          <p className={`text-sm ${obj.name ? 'text-slate-500 mt-0.5' : 'font-semibold text-slate-900'}`}>
            {obj.objectiveText}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Valid: {obj.validUntil ? new Date(obj.validUntil).toLocaleDateString() : '—'}
          </p>
        </div>
        <span className={`ml-3 px-2 py-0.5 text-xs rounded-full font-semibold flex-shrink-0 ${
          obj.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'
        }`}>
          {obj.status}
        </span>
      </div>

      {krs && krs.length > 0 && (
        <div className="mt-3 border-t border-slate-100 pt-3">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Key Results</div>
          {krs.map(kr => <KrRow key={kr.id} kr={kr} nodeId={obj.id} />)}
        </div>
      )}
    </div>
  );
}
