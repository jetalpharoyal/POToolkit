'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PHASE_LABELS, continueHref } from '@/lib/phases';
import type { DomainWithSpecs } from '@/lib/data/buildProductView';

type Props = { domain: DomainWithSpecs; productId: string; productObjective: string };
type KrRow = { id: string | null; name: string; target: string; unit: string; _delete: boolean };
type AlignmentResult = { aligned: boolean; confidence: string; message: string };

function healthColor(pct: number): string {
  if (pct >= 70) return 'bg-green-100 text-green-700';
  if (pct >= 40) return 'bg-amber-100 text-amber-700';
  return 'bg-red-100 text-red-700';
}

export default function DomainCard({ domain, productId, productObjective }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(domain.name);
  const [editObjective, setEditObjective] = useState(domain.objectiveText);
  const [editKrs, setEditKrs] = useState<KrRow[]>(
    domain.keyResults.map(kr => ({ id: kr.id, name: kr.name, target: String(kr.target), unit: kr.unit, _delete: false }))
  );
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [alignment, setAlignment] = useState<AlignmentResult | null>(null);
  const [error, setError] = useState('');

  function openEdit() {
    setEditName(domain.name);
    setEditObjective(domain.objectiveText);
    setEditKrs(domain.keyResults.map(kr => ({ id: kr.id, name: kr.name, target: String(kr.target), unit: kr.unit, _delete: false })));
    setAlignment(null);
    setError('');
    setEditing(true);
  }

  function updateKr(i: number, field: keyof Omit<KrRow, '_delete' | 'id'>, value: string) {
    setEditKrs(rows => rows.map((r, idx) => idx === i ? { ...r, [field]: value } : r));
    setAlignment(null);
  }

  function markDelete(i: number) {
    const activeCount = editKrs.filter(r => !r._delete).length;
    if (activeCount <= 1) {
      setError('A domain must have at least one key result.');
      return;
    }
    setEditKrs(rows => rows.map((r, idx) => idx === i ? { ...r, _delete: true } : r));
  }

  function addKr() {
    const active = editKrs.filter(r => !r._delete).length;
    if (active < 5) setEditKrs(rows => [...rows, { id: null, name: '', target: '', unit: '', _delete: false }]);
  }

  async function checkAlignment() {
    setError('');
    const activeKrs = editKrs.filter(r => !r._delete && r.name.trim() && r.unit.trim() && parseFloat(r.target) > 0);
    if (!editObjective.trim() || activeKrs.length === 0) {
      setError('Fill in the objective and at least one metric before checking alignment.');
      return;
    }
    setChecking(true);
    const res = await fetch(`/api/products/${productId}/check-alignment`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        domainName: editName.trim() || undefined,
        domainObjective: editObjective.trim(),
        domainKrs: activeKrs.map(kr => ({ name: kr.name.trim(), target: parseFloat(kr.target), unit: kr.unit.trim() })),
      }),
    });
    setChecking(false);
    if (res.ok) setAlignment(await res.json() as AlignmentResult);
  }

  async function save() {
    setError('');
    const activeKrs = editKrs.filter(r => !r._delete);
    if (!editObjective.trim() || editObjective.trim().length < 10) {
      setError('Objective must be at least 10 characters.'); return;
    }
    const validKrs = activeKrs.filter(r => r.name.trim() && r.unit.trim() && parseFloat(r.target) > 0);
    if (validKrs.length === 0) {
      setError('At least one complete key result is required.'); return;
    }
    if (activeKrs.some(r => !r.name.trim() || !r.unit.trim() || isNaN(parseFloat(r.target)) || parseFloat(r.target) <= 0)) {
      setError('Complete or remove all metric rows before saving.'); return;
    }

    setSaving(true);

    // 1. Update node objective/name
    const nodeRes = await fetch(`/api/strategy-objects/${domain.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: editName.trim(), objectiveText: editObjective.trim() }),
    });
    if (!nodeRes.ok) {
      setSaving(false);
      setError('Failed to update domain.'); return;
    }

    // 2. Delete, update, or create KRs
    const ops: Promise<Response>[] = [];
    for (const kr of editKrs) {
      if (kr.id && kr._delete) {
        ops.push(fetch(`/api/key-results/${kr.id}`, { method: 'DELETE' }));
      } else if (kr.id && !kr._delete) {
        ops.push(fetch(`/api/key-results/${kr.id}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name: kr.name.trim(), target: parseFloat(kr.target), unit: kr.unit.trim() }),
        }));
      } else if (!kr.id && !kr._delete && kr.name.trim()) {
        ops.push(fetch('/api/key-results', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ nodeId: domain.id, name: kr.name.trim(), target: parseFloat(kr.target), unit: kr.unit.trim() }),
        }));
      }
    }

    const results = await Promise.all(ops);
    setSaving(false);

    const failed = results.find(r => !r.ok);
    if (failed) {
      const body = await failed.json().catch(() => ({})) as { message?: string };
      setError(body.message ?? 'One or more updates failed.');
      return;
    }

    setEditing(false);
    router.refresh();
  }

  if (editing) {
    const activeKrs = editKrs.filter(r => !r._delete);
    return (
      <div className="bg-white rounded-xl border border-amber-200 p-4 col-span-1">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Editing domain</span>
          <button onClick={() => setEditing(false)} className="text-xs text-slate-400 hover:text-slate-600">Cancel</button>
        </div>

        <div className="space-y-3 mb-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Domain name</label>
            <input
              type="text" maxLength={100} value={editName}
              onChange={e => setEditName(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Objective</label>
            <textarea
              rows={2} maxLength={500} value={editObjective}
              onChange={e => { setEditObjective(e.target.value); setAlignment(null); }}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none"
            />
            <p className="text-xs text-slate-400 mt-0.5 truncate">Product: {productObjective}</p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-semibold text-slate-700">Key results</label>
              {activeKrs.length < 5 && (
                <button type="button" onClick={addKr} className="text-xs text-amber-600 hover:text-amber-700 font-semibold">
                  + Add
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              {editKrs.map((kr, i) => kr._delete ? null : (
                <div key={i} className="flex gap-1.5 items-center">
                  <input
                    type="text" value={kr.name}
                    onChange={e => updateKr(i, 'name', e.target.value)}
                    placeholder="Metric"
                    className="flex-1 border border-slate-200 rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-amber-400 focus:outline-none"
                  />
                  <input
                    type="number" value={kr.target}
                    onChange={e => updateKr(i, 'target', e.target.value)}
                    placeholder="Target" min={0.01} step="any"
                    className="w-20 border border-slate-200 rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-amber-400 focus:outline-none"
                  />
                  <input
                    type="text" value={kr.unit}
                    onChange={e => updateKr(i, 'unit', e.target.value)}
                    placeholder="Unit"
                    className="w-16 border border-slate-200 rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-amber-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => markDelete(i)}
                    className="text-slate-300 hover:text-red-400 text-base leading-none flex-shrink-0"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Alignment check */}
        <div className="mb-3">
          <button
            type="button" onClick={checkAlignment} disabled={checking}
            className="text-xs text-slate-500 hover:text-amber-600 font-semibold disabled:opacity-50 transition-colors"
          >
            {checking ? 'Checking…' : '◆ Check alignment'}
          </button>
          {alignment && (
            <div className={`mt-2 flex items-start gap-2 text-xs rounded-lg px-3 py-2 border ${alignment.aligned ? 'bg-green-50 border-green-200 text-green-800' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
              <span className="flex-shrink-0">{alignment.aligned ? '✓' : '⚠'}</span>
              <span className="flex-1">{alignment.message}</span>
              <span className="flex-shrink-0 text-slate-400">{alignment.confidence}</span>
            </div>
          )}
        </div>

        {error && <p className="text-xs text-red-600 mb-2">{error}</p>}

        <button
          onClick={save} disabled={saving}
          className="w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold py-2 rounded-lg text-xs transition-colors"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    );
  }

  // View mode
  return (
    <div className={`bg-white rounded-xl border p-4 ${domain.coverageGap ? 'border-red-200' : 'border-slate-100'}`}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 truncate">{domain.name}</div>
          {domain.objectiveText && domain.objectiveText !== domain.name && (
            <div className="text-xs text-slate-400 mt-0.5 line-clamp-1">{domain.objectiveText}</div>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${healthColor(domain.healthPct)}`}>
            {domain.healthPct}%
          </span>
          <button
            onClick={openEdit}
            className="text-slate-300 hover:text-amber-500 transition-colors text-xs font-semibold"
            title="Edit domain"
          >
            ✏
          </button>
        </div>
      </div>

      {domain.activeSpecs.length > 0 ? (
        <div className="space-y-1.5">
          {domain.activeSpecs.map(spec => (
            <Link
              key={spec.id}
              href={continueHref(spec)}
              className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-3 py-2 hover:bg-amber-50 transition-colors group"
            >
              <span className="text-slate-700 group-hover:text-amber-700 font-medium truncate mr-2">{spec.name}</span>
              <span className="text-slate-400 flex-shrink-0">{PHASE_LABELS[spec.phase] ?? spec.phase}</span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="flex items-center justify-between text-xs bg-red-50 rounded-lg px-3 py-2 border border-red-100">
          <span className="text-red-600">No active spec — coverage gap</span>
          <Link
            href={`/specs/new?domainId=${domain.id}`}
            className="text-amber-600 font-semibold hover:underline flex-shrink-0 ml-2"
          >
            Start spec →
          </Link>
        </div>
      )}

      {domain.assignedTeams.length > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap gap-1.5">
            {domain.assignedTeams.map(t => (
              <Link
                key={t.moduleId}
                href={`/teams`}
                className="flex items-center gap-1 text-xs bg-slate-100 hover:bg-amber-50 text-slate-600 hover:text-amber-700 px-2 py-1 rounded-md transition-colors"
              >
                <span>◈</span>
                <span className="font-medium">{t.teamName}</span>
                <span className="text-slate-400">· {t.moduleName}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
