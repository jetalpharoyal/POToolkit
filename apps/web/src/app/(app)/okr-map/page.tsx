'use client';
import { useState, useCallback } from 'react';
import useSWR, { mutate as globalMutate } from 'swr';
import Link from 'next/link';

import { fetcher } from '@/lib/api-client';

// ── Manage tab ────────────────────────────────────────────────────────

const LEVELS = ['enterprise', 'portfolio', 'product', 'domain'] as const;
type Level = typeof LEVELS[number];

const LEVEL_ICONS: Record<Level, string> = {
  enterprise: '🌐', portfolio: '📦', product: '📱', domain: '🔧',
};

const CHILD_LEVEL: Record<Level, Level | null> = {
  enterprise: 'portfolio', portfolio: 'product', product: 'domain', domain: null,
};

type MetricRow = { name: string; target: string; unit: string; inverse: boolean };
const EMPTY_METRIC: MetricRow = { name: '', target: '', unit: '%', inverse: false };

function nodeHealthColor(pct: number) {
  if (pct >= 70) return 'text-green-700 bg-green-50 border-green-200';
  if (pct >= 40) return 'text-amber-700 bg-amber-50 border-amber-200';
  return 'text-red-700 bg-red-50 border-red-200';
}

function ManageKrRow({ kr, onRefresh }: { kr: MapKr; onRefresh: () => void }) {
  const [editing, setEditing] = useState(false);
  const [vals, setVals] = useState({ current: String(kr.current), name: kr.name, target: String(kr.target), unit: kr.unit, inverse: kr.inverse });
  const [saving, setSaving] = useState(false);

  const pct = kr.target > 0
    ? (kr.inverse
        ? (kr.current <= kr.target ? 100 : Math.round((kr.target / kr.current) * 100))
        : Math.min(100, Math.round((kr.current / kr.target) * 100)))
    : 0;
  const bar = pct >= 70 ? 'bg-green-500' : pct >= 40 ? 'bg-amber-400' : 'bg-red-400';

  async function save() {
    setSaving(true);
    await fetch(`/api/key-results/${kr.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        current: Number(vals.current),
        name: vals.name.trim() || undefined,
        target: parseFloat(vals.target) || undefined,
        unit: vals.unit.trim() || undefined,
        inverse: vals.inverse,
      }),
    });
    setSaving(false);
    setEditing(false);
    onRefresh();
  }

  async function remove() {
    const res = await fetch(`/api/key-results/${kr.id}`, { method: 'DELETE' });
    if (!res.ok) {
      const body = await res.json().catch(() => ({})) as { message?: string };
      alert(body.message ?? 'Cannot delete — a node must have at least one key result.');
      return;
    }
    onRefresh();
  }

  if (editing) {
    return (
      <div className="bg-slate-50 rounded-lg p-3 space-y-2 border border-slate-200">
        <input
          value={vals.name}
          onChange={e => setVals(v => ({ ...v, name: e.target.value }))}
          className="w-full border border-slate-200 rounded px-2 py-1.5 text-xs bg-white focus:ring-1 focus:ring-amber-400 focus:outline-none"
          placeholder="KR name"
        />
        <div className="flex gap-2 items-center">
          <input type="number" value={vals.current} onChange={e => setVals(v => ({ ...v, current: e.target.value }))} className="w-24 border border-slate-200 rounded px-2 py-1.5 text-xs bg-white focus:ring-1 focus:ring-amber-400 focus:outline-none" placeholder="Current" />
          <span className="text-xs text-slate-400">/</span>
          <input type="number" value={vals.target} onChange={e => setVals(v => ({ ...v, target: e.target.value }))} className="w-24 border border-slate-200 rounded px-2 py-1.5 text-xs bg-white focus:ring-1 focus:ring-amber-400 focus:outline-none" placeholder="Target" min={0.01} step="any" />
          <input value={vals.unit} onChange={e => setVals(v => ({ ...v, unit: e.target.value }))} className="w-16 border border-slate-200 rounded px-2 py-1.5 text-xs bg-white focus:ring-1 focus:ring-amber-400 focus:outline-none" placeholder="Unit" />
        </div>
        <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
          <input type="checkbox" checked={vals.inverse} onChange={e => setVals(v => ({ ...v, inverse: e.target.checked }))} className="rounded" />
          Lower is better (inverse metric)
        </label>
        <div className="flex gap-2">
          <button onClick={save} disabled={saving} className="text-xs bg-slate-800 text-white px-3 py-1 rounded disabled:opacity-50 hover:bg-slate-700">{saving ? '…' : 'Save'}</button>
          <button onClick={() => setEditing(false)} className="text-xs text-slate-400 hover:text-slate-600">Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className="group flex items-center gap-3 bg-slate-50 rounded-lg px-3 py-2">
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-xs text-slate-700 truncate">{kr.name}</span>
          <span className={`text-xs font-bold flex-shrink-0 ${pct >= 70 ? 'text-green-700' : pct >= 40 ? 'text-amber-700' : 'text-red-700'}`}>{pct}%</span>
        </div>
        <div className="w-full bg-slate-200 rounded-full h-1 mb-1">
          <div className={`h-1 rounded-full ${bar}`} style={{ width: `${pct}%` }} />
        </div>
        <span className="text-xs text-slate-400">{kr.current} / {kr.target} {kr.unit}</span>
      </div>
      <div className="opacity-0 group-hover:opacity-100 flex gap-1 flex-shrink-0 transition-opacity">
        <button
          onClick={() => { setVals({ current: String(kr.current), name: kr.name, target: String(kr.target), unit: kr.unit, inverse: kr.inverse }); setEditing(true); }}
          className="text-xs text-slate-400 hover:text-blue-600 px-1.5 py-0.5 rounded hover:bg-blue-50"
        >
          Edit
        </button>
        <button onClick={remove} className="text-xs text-slate-400 hover:text-red-600 px-1.5 py-0.5 rounded hover:bg-red-50">×</button>
      </div>
    </div>
  );
}

function AddKrForm({ nodeId, onSaved, onCancel }: { nodeId: string; onSaved: () => void; onCancel: () => void }) {
  const [form, setForm] = useState({ name: '', target: '', unit: '%', inverse: false });
  const [saving, setSaving] = useState(false);

  async function submit() {
    const target = parseFloat(form.target);
    if (!form.name.trim() || !target) return;
    setSaving(true);
    await fetch('/api/key-results', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nodeId, name: form.name.trim(), target, unit: form.unit.trim() || '%', inverse: form.inverse }),
    });
    setSaving(false);
    onSaved();
  }

  return (
    <div className="border border-dashed border-slate-200 rounded-lg p-3 space-y-2 bg-white">
      <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="w-full border border-slate-200 rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-amber-400 focus:outline-none" placeholder="Key result name" />
      <div className="flex gap-2">
        <input type="number" value={form.target} onChange={e => setForm(f => ({ ...f, target: e.target.value }))} className="w-24 border border-slate-200 rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-amber-400 focus:outline-none" placeholder="Target" min={0.01} step="any" />
        <input value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))} className="w-16 border border-slate-200 rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-amber-400 focus:outline-none" placeholder="Unit" />
      </div>
      <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
        <input type="checkbox" checked={form.inverse} onChange={e => setForm(f => ({ ...f, inverse: e.target.checked }))} className="rounded" />
        Lower is better (inverse metric)
      </label>
      <div className="flex gap-2">
        <button onClick={submit} disabled={saving || !form.name.trim()} className="text-xs bg-amber-500 text-white px-3 py-1 rounded disabled:opacity-40 hover:bg-amber-600">{saving ? '…' : 'Add KR'}</button>
        <button onClick={onCancel} className="text-xs text-slate-400 hover:text-slate-600">Cancel</button>
      </div>
    </div>
  );
}

function EditNodeForm({ node, onSaved, onCancel }: { node: PortfolioNode; onSaved: () => void; onCancel: () => void }) {
  const [name, setName] = useState(node.name);
  const [objective, setObjective] = useState(node.objectiveText);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    if (!objective.trim()) return;
    setSaving(true);
    const res = await fetch(`/api/strategy-objects/${node.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ...(name.trim() && { name: name.trim() }),
        objectiveText: objective.trim(),
      }),
    });
    setSaving(false);
    if (!res.ok) { setError('Save failed — check your inputs'); return; }
    onSaved();
  }

  return (
    <div className="ml-9 my-1 bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
      <input value={name} onChange={e => setName(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:ring-2 focus:ring-amber-400 focus:outline-none" placeholder="Short name (optional)" />
      <textarea value={objective} onChange={e => setObjective(e.target.value)} rows={2} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none" placeholder="Objective statement" />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button onClick={save} disabled={saving || !objective.trim()} className="text-xs bg-slate-800 text-white px-3 py-1.5 rounded disabled:opacity-40 hover:bg-slate-700">{saving ? 'Saving…' : 'Save'}</button>
        <button onClick={onCancel} className="text-xs text-slate-400 hover:text-slate-600">Cancel</button>
      </div>
    </div>
  );
}

function AddNodeForm({
  level, parentId, onSaved, onCancel,
}: {
  level: Level; parentId: string | null; onSaved: () => void; onCancel: () => void;
}) {
  const [form, setForm] = useState({ name: '', objectiveText: '', validUntil: '' });
  const [metrics, setMetrics] = useState<MetricRow[]>([{ ...EMPTY_METRIC }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function updateMetric(i: number, field: keyof MetricRow, value: string | boolean) {
    setMetrics(rows => rows.map((r, idx) => idx === i ? { ...r, [field]: value } : r));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const validMetrics = metrics.filter(m => m.name.trim() && parseFloat(m.target) > 0);
    if (!form.objectiveText.trim()) { setError('Objective is required'); return; }
    if (!form.validUntil) { setError('Valid until date is required'); return; }
    if (validMetrics.length === 0) { setError('At least one complete key result is required'); return; }
    setSaving(true);
    const res = await fetch('/api/strategy-objects', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: form.name.trim() || undefined,
        objectiveText: form.objectiveText.trim(),
        level,
        parentNodeId: parentId || undefined,
        validUntil: form.validUntil + 'T00:00:00Z',
        metrics: validMetrics.map(m => ({ name: m.name.trim(), target: parseFloat(m.target), unit: m.unit.trim() || '%', inverse: m.inverse })),
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({})) as { message?: string };
      setError(body.message ?? 'Failed to create');
      return;
    }
    onSaved();
  }

  return (
    <form onSubmit={submit} className="border border-dashed border-amber-300 bg-amber-50/50 rounded-xl p-4 space-y-3">
      <p className="text-xs font-bold text-slate-700 uppercase tracking-wide">{LEVEL_ICONS[level]} New {level}</p>
      {error && <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2 py-1.5">{error}</div>}
      <div className="grid grid-cols-2 gap-2">
        <input
          value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
          className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:ring-2 focus:ring-amber-400 focus:outline-none"
          placeholder="Short name (optional)"
        />
        <input
          type="date" required
          value={form.validUntil}
          onChange={e => setForm(f => ({ ...f, validUntil: e.target.value }))}
          className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:ring-2 focus:ring-amber-400 focus:outline-none"
        />
        <textarea
          required rows={2}
          value={form.objectiveText}
          onChange={e => setForm(f => ({ ...f, objectiveText: e.target.value }))}
          className="col-span-2 border border-slate-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none"
          placeholder="Objective statement"
        />
      </div>
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Key Results</span>
          {metrics.length < 5 && (
            <button type="button" onClick={() => setMetrics(r => [...r, { ...EMPTY_METRIC }])} className="text-xs text-amber-600 hover:text-amber-700 font-semibold">+ Add</button>
          )}
        </div>
        <div className="space-y-2">
          {metrics.map((m, i) => (
            <div key={i} className="space-y-1">
              <div className="flex gap-2 items-center">
                <input value={m.name} onChange={e => updateMetric(i, 'name', e.target.value)} className="flex-1 border border-slate-200 rounded-lg px-2 py-1.5 text-xs bg-white focus:ring-1 focus:ring-amber-400 focus:outline-none" placeholder="KR name" />
                <input type="number" value={m.target} onChange={e => updateMetric(i, 'target', e.target.value)} className="w-20 border border-slate-200 rounded-lg px-2 py-1.5 text-xs bg-white focus:ring-1 focus:ring-amber-400 focus:outline-none" placeholder="Target" min={0.01} step="any" />
                <input value={m.unit} onChange={e => updateMetric(i, 'unit', e.target.value)} className="w-16 border border-slate-200 rounded-lg px-2 py-1.5 text-xs bg-white focus:ring-1 focus:ring-amber-400 focus:outline-none" placeholder="Unit" />
                {metrics.length > 1 && (
                  <button type="button" onClick={() => setMetrics(r => r.filter((_, j) => j !== i))} className="text-slate-300 hover:text-red-400 text-lg leading-none">×</button>
                )}
              </div>
              <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer pl-0.5">
                <input type="checkbox" checked={m.inverse} onChange={e => updateMetric(i, 'inverse', e.target.checked)} className="rounded" />
                Lower is better
              </label>
            </div>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="text-xs bg-amber-500 text-white px-4 py-1.5 rounded-lg disabled:opacity-40 hover:bg-amber-600 font-semibold">{saving ? 'Creating…' : `Create ${level}`}</button>
        <button type="button" onClick={onCancel} className="text-xs text-slate-400 hover:text-slate-600">Cancel</button>
      </div>
    </form>
  );
}

function ManageNode({ node, depth, onRefresh }: { node: PortfolioNode; depth: number; onRefresh: () => void }) {
  const [expanded, setExpanded] = useState(depth < 2);
  const [editing, setEditing] = useState(false);
  const [addingChild, setAddingChild] = useState(false);
  const [addingKr, setAddingKr] = useState(false);

  const childLevel = CHILD_LEVEL[node.level as Level];
  const pct = node.healthPct;
  const hasContent = node.keyResults.length > 0 || node.children.length > 0;

  return (
    <div className={depth > 0 ? 'ml-5 border-l border-slate-100 pl-3 mt-0.5' : 'mt-1'}>
      <div className="group flex items-center gap-2 py-1.5 rounded-lg hover:bg-slate-50 px-2 -mx-2">
        <button
          onClick={() => setExpanded(v => !v)}
          className="w-5 h-5 flex items-center justify-center text-slate-300 hover:text-slate-600 flex-shrink-0 text-xs"
        >
          {hasContent ? (expanded ? '▼' : '▶') : <span className="w-4" />}
        </button>
        <span className="flex-shrink-0 text-sm">{LEVEL_ICONS[node.level as Level] ?? '📌'}</span>
        <div className="flex-1 min-w-0">
          <span className="font-semibold text-slate-900 text-sm">{node.name || node.objectiveText}</span>
          {node.name && (
            <span className="ml-2 text-xs text-slate-400 truncate">{node.objectiveText}</span>
          )}
        </div>
        {pct > 0 && (
          <span className={`text-xs font-semibold px-2 py-0.5 rounded border flex-shrink-0 ${nodeHealthColor(pct)}`}>{pct}%</span>
        )}
        {node.keyResults.length > 0 && !expanded && (
          <span className="text-xs text-slate-300 flex-shrink-0">{node.keyResults.length} KR{node.keyResults.length !== 1 ? 's' : ''}</span>
        )}
        <div className="opacity-0 group-hover:opacity-100 flex gap-1 flex-shrink-0 transition-opacity">
          <button
            onClick={() => { setEditing(v => !v); setAddingChild(false); }}
            className="text-xs text-slate-400 hover:text-blue-600 px-2 py-0.5 rounded hover:bg-blue-50 font-medium"
          >
            Edit
          </button>
          {childLevel && (
            <button
              onClick={() => { setAddingChild(v => !v); setEditing(false); }}
              className="text-xs text-slate-400 hover:text-amber-700 px-2 py-0.5 rounded hover:bg-amber-50 font-medium whitespace-nowrap"
            >
              + {childLevel}
            </button>
          )}
        </div>
      </div>

      {editing && (
        <EditNodeForm
          node={node}
          onSaved={() => { setEditing(false); onRefresh(); }}
          onCancel={() => setEditing(false)}
        />
      )}

      {expanded && (
        <div className="ml-7 mt-1 mb-1 space-y-1.5">
          {node.keyResults.map(kr => (
            <ManageKrRow key={kr.id} kr={kr} onRefresh={onRefresh} />
          ))}
          {addingKr ? (
            <AddKrForm
              nodeId={node.id}
              onSaved={() => { setAddingKr(false); onRefresh(); }}
              onCancel={() => setAddingKr(false)}
            />
          ) : (
            <button
              onClick={() => setAddingKr(true)}
              className="text-xs text-slate-400 hover:text-amber-600 hover:bg-amber-50 px-2 py-1 rounded transition-colors"
            >
              + Add key result
            </button>
          )}
        </div>
      )}

      {addingChild && childLevel && (
        <div className="ml-7 mt-2 mb-2">
          <AddNodeForm
            level={childLevel}
            parentId={node.id}
            onSaved={() => { setAddingChild(false); onRefresh(); }}
            onCancel={() => setAddingChild(false)}
          />
        </div>
      )}

      {expanded && node.children.map(child => (
        <ManageNode key={child.id} node={child} depth={depth + 1} onRefresh={onRefresh} />
      ))}
    </div>
  );
}

function ManageTab() {
  const { data, mutate } = useSWR<PortfolioData>('/api/portfolio-map', fetcher);
  const [addingEnterprise, setAddingEnterprise] = useState(false);

  async function refresh() {
    await Promise.all([mutate(), globalMutate('/api/strategy-objects')]);
  }

  const tree = data?.tree ?? [];

  if (!data) {
    return (
      <div className="animate-pulse space-y-3 pt-2">
        <div className="h-6 bg-slate-100 rounded w-48" />
        <div className="ml-5 h-5 bg-slate-100 rounded w-40" />
        <div className="ml-10 h-5 bg-slate-100 rounded w-56" />
        <div className="ml-10 h-5 bg-slate-100 rounded w-48" />
      </div>
    );
  }

  return (
    <div>
      <div className="space-y-0.5">
        {tree.map(node => (
          <ManageNode key={node.id} node={node} depth={0} onRefresh={refresh} />
        ))}
      </div>
      <div className="mt-6">
        {addingEnterprise ? (
          <AddNodeForm
            level="enterprise"
            parentId={null}
            onSaved={() => { setAddingEnterprise(false); refresh(); }}
            onCancel={() => setAddingEnterprise(false)}
          />
        ) : (
          <button
            onClick={() => setAddingEnterprise(true)}
            className="text-xs text-slate-400 hover:text-amber-700 border border-dashed border-slate-200 hover:border-amber-300 rounded-lg px-4 py-2.5 w-full text-center transition-colors hover:bg-amber-50"
          >
            + Add enterprise
          </button>
        )}
      </div>
    </div>
  );
}

// ── Tree tab ──────────────────────────────────────────────────────────

type SpecSummary = { id: string; name: string; phase: string; status: string; };

type MapKr = {
  id: string; name: string; target: number; current: number;
  unit: string; contributionWeightPct: number; healthPct: number; inverse: boolean;
};

type PortfolioNode = {
  id: string; name: string; objectiveText: string; level: string;
  parentNodeId: string | null; healthPct: number; coverageGap: boolean;
  isCurrentUserDomain: boolean; hasActiveSpec: boolean; activeSpecCount: number;
  keyResults: MapKr[]; activeSpecs: SpecSummary[]; children: PortfolioNode[];
};

type PortfolioData = {
  tree: PortfolioNode[];
  summary: { totalNodes?: number; coverageGaps?: number; avgHealthPct?: number };
};

type FilterMode = 'all' | 'active' | 'offtrack';

const MAP_LEVEL_ICONS: Record<string, string> = {
  enterprise: '🌐', portfolio: '📦', product: '📱', domain: '🔧',
};

const MAP_PHASE_LABELS: Record<string, string> = {
  foundation_input: 'Foundation ⏳', framing: 'Framing ⏳', journey: 'Journey ⏳',
  process: 'Process ⏳', data: 'Data Model ⏳', edge_cases: 'Edge Cases ⏳',
  nfr: 'NFR ⏳', regulatory: 'Regulatory ⏳', red_team: 'Red Team ⏳',
  synthesis: 'Synthesis ⏳', published: 'Published ✅',
};

function healthPill(pct: number): { bg: string; text: string; dot: string } {
  if (pct >= 70) return { bg: 'bg-green-100', text: 'text-green-800', dot: '●' };
  if (pct >= 40) return { bg: 'bg-amber-100', text: 'text-amber-800', dot: '●' };
  return { bg: 'bg-red-100', text: 'text-red-800', dot: '●' };
}

function healthBarColor(pct: number): string {
  if (pct >= 70) return 'bg-green-500';
  if (pct >= 40) return 'bg-amber-400';
  return 'bg-red-400';
}

function nodeMatchesFilter(node: PortfolioNode, filter: FilterMode): boolean {
  if (filter === 'all') return true;
  if (filter === 'active') return node.hasActiveSpec || node.children.some(c => nodeMatchesFilter(c, filter));
  return (node.healthPct < 50 && node.healthPct > 0) || node.coverageGap || node.children.some(c => nodeMatchesFilter(c, filter));
}

function collectAllIds(nodes: PortfolioNode[]): string[] {
  return nodes.flatMap(n => [n.id, ...collectAllIds(n.children)]);
}

function DetailPanel({ node, onClose }: { node: PortfolioNode; onClose: () => void }) {
  const pill = healthPill(node.healthPct);
  return (
    <div className="w-96 flex-shrink-0 bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden sticky top-0">
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50">
        <div>
          <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
            {MAP_LEVEL_ICONS[node.level]} {node.level}
          </div>
          <div className="text-base font-bold text-gray-900">{node.name}</div>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl font-light leading-none">✕</button>
      </div>
      <div className="p-5 overflow-y-auto" style={{ maxHeight: '80vh' }}>
        <div className="flex items-center gap-2 mb-4">
          <span className={`px-2.5 py-1 rounded-full text-sm font-bold ${pill.bg} ${pill.text}`}>{node.healthPct}% {pill.dot}</span>
          {node.coverageGap && <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-semibold rounded-full">⚠ Coverage gap</span>}
          {node.isCurrentUserDomain && <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-xs font-bold rounded-full">📍 You</span>}
        </div>
        <div className="mb-4">
          <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">Objective</div>
          <p className="text-sm text-gray-800">{node.objectiveText}</p>
        </div>
        {node.keyResults.length > 0 && (
          <div className="mb-4">
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Key Results</div>
            <div className="space-y-3">
              {node.keyResults.map(kr => {
                const kpill = healthPill(kr.healthPct);
                return (
                  <div key={kr.id} className="bg-gray-50 rounded-lg p-3">
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <span className="text-xs text-gray-700 leading-snug">{kr.name}</span>
                      <span className={`text-xs font-bold whitespace-nowrap ${kpill.text}`}>{kr.healthPct}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-1.5 mb-1.5">
                      <div className={`h-1.5 rounded-full ${healthBarColor(kr.healthPct)}`} style={{ width: `${kr.healthPct}%` }} />
                    </div>
                    <div className="flex justify-between text-xs text-gray-400">
                      <span>Current: {kr.current} {kr.unit}</span>
                      <span>Target: {kr.target} {kr.unit}</span>
                    </div>
                    {kr.contributionWeightPct > 0 && (
                      <div className="mt-1 text-xs text-gray-400">↑ {kr.contributionWeightPct}% weight to parent</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {node.level === 'domain' && (
          <div className="mb-4">
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Active Specs</div>
            {node.activeSpecs.length === 0 ? (
              <div className="text-xs text-red-500 italic bg-red-50 rounded-lg p-3">
                No active specs — gap in coverage.{' '}
                <Link href="/specs/new" className="underline font-medium">Start one →</Link>
              </div>
            ) : (
              <div className="space-y-2">
                {node.activeSpecs.map(spec => (
                  <div key={spec.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2">
                    <span className="text-xs text-gray-800 font-medium truncate mr-2">{spec.name}</span>
                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full whitespace-nowrap font-medium">
                      {MAP_PHASE_LABELS[spec.phase] ?? spec.phase}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

type TreeNodeProps = {
  node: PortfolioNode; depth: number; filter: FilterMode; showContributions: boolean;
  expandedIds: Set<string>; onToggle: (id: string) => void;
  onSelect: (node: PortfolioNode) => void; selectedId: string | null;
};

function TreeNode({ node, depth, filter, showContributions, expandedIds, onToggle, onSelect, selectedId }: TreeNodeProps) {
  if (!nodeMatchesFilter(node, filter)) return null;

  const isExpanded = expandedIds.has(node.id);
  const isSelected = selectedId === node.id;
  const pill = healthPill(node.healthPct);
  const isAtRisk = node.healthPct < 40 && node.healthPct > 0;
  const visibleChildren = node.children.filter(c => nodeMatchesFilter(c, filter));
  const indent = depth > 0 ? 'ml-6 border-l border-gray-200 pl-2' : '';

  return (
    <div className={indent}>
      <div className="mt-1" data-node-id={node.id} data-level={depth + 1}>
        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
            node.isCurrentUserDomain
              ? 'border-l-4 border-amber-400 bg-amber-50'
              : isSelected ? 'bg-blue-50 border border-blue-200'
              : isAtRisk ? 'hover:bg-red-50 border border-transparent'
              : 'hover:bg-gray-50 border border-transparent'
          }`}
          onClick={() => { onSelect(node); onToggle(node.id); }}
        >
          {visibleChildren.length > 0 ? (
            <span className={`text-gray-400 text-xs w-4 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}>▶</span>
          ) : (
            <span className="w-4" />
          )}
          <span className="text-base flex-shrink-0">{MAP_LEVEL_ICONS[node.level] ?? '📌'}</span>
          <span className={`flex-1 min-w-0 font-medium text-sm truncate ${isAtRisk ? 'text-red-800' : 'text-gray-800'}`}>
            {node.name}
            {isAtRisk && (
              <span className="ml-1.5 text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-semibold">AT RISK</span>
            )}
          </span>
          {node.isCurrentUserDomain && (
            <span className="bg-amber-200 text-amber-900 text-xs font-bold px-1.5 py-0.5 rounded whitespace-nowrap">📍 You</span>
          )}
          {node.healthPct > 0 ? (
            <span className={`${pill.bg} ${pill.text} text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap`}>
              {node.healthPct}% {pill.dot}
            </span>
          ) : (
            <span className="bg-gray-100 text-gray-500 text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap">No OKR</span>
          )}
          {node.level === 'domain' && (
            node.coverageGap ? (
              <span className="bg-red-100 text-red-700 text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap">No specs ⚠</span>
            ) : node.activeSpecCount > 0 ? (
              <span className="bg-blue-100 text-blue-700 text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap">
                {node.activeSpecCount} spec{node.activeSpecCount !== 1 ? 's' : ''}
              </span>
            ) : null
          )}
        </div>
        {showContributions && node.keyResults.some(kr => kr.contributionWeightPct > 0) && (
          <div className="ml-8 text-xs text-gray-400 mt-0.5 mb-1">
            {node.keyResults.filter(kr => kr.contributionWeightPct > 0).map(kr => `↑ ${kr.contributionWeightPct}% → ${kr.name}`).join(' · ')}
          </div>
        )}
        {isExpanded && node.level === 'domain' && node.activeSpecs.length > 0 && (
          <div className="ml-6 border-l border-amber-200 pl-2">
            {node.activeSpecs.map(spec => (
              <div key={spec.id} className="mt-1 flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-gray-50 cursor-pointer border border-transparent">
                <span className="w-4" />
                <span className="text-sm">📄</span>
                <span className="text-sm text-gray-800 flex-1 min-w-0 truncate">{spec.name}</span>
                <span className="bg-blue-100 text-blue-700 text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap">
                  {MAP_PHASE_LABELS[spec.phase] ?? spec.phase}
                </span>
              </div>
            ))}
          </div>
        )}
        {isExpanded && node.level === 'domain' && node.activeSpecs.length === 0 && (
          <div className="ml-6 border-l border-red-200 pl-2">
            <div className="px-3 py-2 text-xs text-red-500 italic">
              No active specs — gap in coverage.{' '}
              <Link href="/specs/new" className="underline font-medium">Start one →</Link>
            </div>
          </div>
        )}
        {isExpanded && visibleChildren.length > 0 && (
          <div>
            {visibleChildren.map(child => (
              <TreeNode
                key={child.id} node={child} depth={depth + 1} filter={filter}
                showContributions={showContributions} expandedIds={expandedIds}
                onToggle={onToggle} onSelect={onSelect} selectedId={selectedId}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TreeTab({ onSwitchToManage }: { onSwitchToManage: () => void }) {
  const { data, isLoading } = useSWR<PortfolioData>('/api/portfolio-map', fetcher);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [showContributions, setShowContributions] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [selectedNode, setSelectedNode] = useState<PortfolioNode | null>(null);

  const tree = data?.tree ?? [];
  const summary = data?.summary ?? {};

  const toggleNode = useCallback((id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const expandAll = useCallback(() => setExpandedIds(new Set(collectAllIds(tree))), [tree]);
  const collapseAll = useCallback(() => setExpandedIds(new Set()), []);

  const youAreHereDomains: string[] = [];
  const findYouAreHere = (nodes: PortfolioNode[]) => {
    for (const n of nodes) {
      if (n.isCurrentUserDomain) youAreHereDomains.push(n.name);
      findYouAreHere(n.children);
    }
  };
  findYouAreHere(tree);

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-3">
        <div className="h-4 bg-slate-100 rounded w-64" />
        <div className="h-48 bg-slate-100 rounded-xl mt-4" />
      </div>
    );
  }

  return (
    <div>
      <p className="text-sm text-gray-500 mb-4">
        {summary.totalNodes ?? 0} nodes · {summary.coverageGaps ?? 0} coverage gaps · avg health {summary.avgHealthPct ?? 0}%
      </p>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-4 text-xs text-blue-800">
        <strong>How OKR cascade works:</strong> Each node&apos;s health is the average of its key results&apos; progress. A domain going off-track pulls down every level above it. Spec coverage matters — an off-track domain with no spec in flight has no mechanism to improve.
      </div>

      {youAreHereDomains.length > 0 && (
        <div className="mb-4 bg-amber-50 border border-amber-300 rounded-lg px-4 py-3 text-sm">
          <span className="text-amber-700 font-medium">📍 You have active specs in: {youAreHereDomains.join(', ')}</span>
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <button onClick={expandAll} className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-md hover:bg-gray-50 font-medium">Expand All</button>
        <button onClick={collapseAll} className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-md hover:bg-gray-50 font-medium">Collapse All</button>
        <button
          onClick={() => setShowContributions(v => !v)}
          className={`px-3 py-1.5 text-sm rounded-md font-medium border ${showContributions ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700' : 'bg-white border-gray-300 hover:bg-gray-50'}`}
        >
          Show Contributions {showContributions ? '✓' : ''}
        </button>
        <div className="flex items-center gap-1 ml-2">
          <span className="text-sm text-gray-500 mr-1">Filter:</span>
          {(['all', 'active', 'offtrack'] as FilterMode[]).map(f => (
            <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 text-sm rounded-md font-medium ${filter === f ? 'bg-blue-600 text-white' : 'bg-white border border-gray-300 hover:bg-gray-50'}`}>
              {f === 'all' ? 'All' : f === 'active' ? 'Active Specs Only' : 'Off-track Only'}
            </button>
          ))}
        </div>
      </div>

      <div className="text-xs text-slate-400 mb-4 italic">
        Click any node to see its full OKR detail. Red nodes are off-track. Nodes with &quot;No specs ⚠&quot; have an OKR but no spec in flight to improve it.
      </div>

      {tree.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-100 p-12 text-center">
          <div className="text-slate-400 mb-4">No portfolio hierarchy yet.</div>
          <button onClick={onSwitchToManage} className="bg-amber-500 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-amber-600">
            Create strategy objects →
          </button>
        </div>
      ) : (
        <div className="flex gap-6 items-start">
          <div className="flex-1 min-w-0">
            {tree.map(node => (
              <TreeNode
                key={node.id} node={node} depth={0} filter={filter}
                showContributions={showContributions} expandedIds={expandedIds}
                onToggle={toggleNode} onSelect={setSelectedNode} selectedId={selectedNode?.id ?? null}
              />
            ))}
          </div>
          {selectedNode && <DetailPanel node={selectedNode} onClose={() => setSelectedNode(null)} />}
        </div>
      )}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────

type Tab = 'tree' | 'manage';

export default function OkrMapPage() {
  const [tab, setTab] = useState<Tab>('tree');

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">OKR Map</h1>
          <p className="text-slate-500 text-sm mt-1">OKR hierarchy · specs link at Domain level (🔧)</p>
        </div>
        <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
          <button
            onClick={() => setTab('tree')}
            className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-colors ${tab === 'tree' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Tree
          </button>
          <button
            onClick={() => setTab('manage')}
            className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-colors ${tab === 'manage' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Manage
          </button>
        </div>
      </div>
      {tab === 'tree' ? <TreeTab onSwitchToManage={() => setTab('manage')} /> : <ManageTab />}
    </div>
  );
}
