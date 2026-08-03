'use client';
import useSWR from 'swr';
import Link from 'next/link';
import { use, useState } from 'react';

import { fetcher } from '@/lib/api-client';

type ChangePackage = {
  id: string;
  type: 'feature' | 'tech_debt' | 'hygiene';
  title: string;
  rationale: string;
  status: 'analysis' | 'design' | 'sign_off' | 'in_keel' | 'building' | 'merged';
  linkedKrId: string | null;
  linkedKrName: string | null;
  qualityDimension: string | null;
  createdAt: string;
  mergedAt: string | null;
};

const STATUS_LABELS: Record<string, string> = {
  analysis: 'Analysis', design: 'Design', sign_off: 'Sign-off',
  in_keel: 'In Keel', building: 'Building', merged: 'Merged',
};
const STATUS_COLORS: Record<string, string> = {
  analysis: 'bg-slate-100 text-slate-600',
  design: 'bg-amber-100 text-amber-700',
  sign_off: 'bg-blue-100 text-blue-700',
  in_keel: 'bg-purple-100 text-purple-700',
  building: 'bg-orange-100 text-orange-700',
  merged: 'bg-green-100 text-green-700',
};
const TYPE_LABELS: Record<string, string> = {
  feature: 'Feature', tech_debt: 'Tech Debt', hygiene: 'Hygiene',
};
const TYPE_COLORS: Record<string, string> = {
  feature: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  tech_debt: 'bg-rose-50 text-rose-700 border-rose-200',
  hygiene: 'bg-teal-50 text-teal-700 border-teal-200',
};

export default function ChangesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: specId } = use(params);
  const { data: packages, isLoading, mutate } = useSWR<ChangePackage[]>(`/api/specs/${specId}/changes`, fetcher);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ type: 'feature', title: '', rationale: '', linkedKrId: '', qualityDimension: '' });
  const [saving, setSaving] = useState(false);

  const active = packages?.filter(p => p.status !== 'merged') ?? [];
  const merged = packages?.filter(p => p.status === 'merged') ?? [];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await fetch(`/api/specs/${specId}/changes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: form.type,
        title: form.title,
        rationale: form.rationale,
        linkedKrId: form.linkedKrId || undefined,
        qualityDimension: form.qualityDimension || undefined,
      }),
    });
    await mutate();
    setShowForm(false);
    setForm({ type: 'feature', title: '', rationale: '', linkedKrId: '', qualityDimension: '' });
    setSaving(false);
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-2">
        <Link href={`/specs/${specId}/view`} className="text-xs text-slate-400 hover:text-slate-600">← Spec view</Link>
      </div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Change Packages</h1>
          <p className="text-slate-500 text-sm mt-1">New requirements tracked separately — merged back when complete</p>
        </div>
        <button
          onClick={() => setShowForm(v => !v)}
          className="bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors"
        >
          + New change
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="bg-white border border-amber-200 rounded-xl p-5 mb-6 space-y-4">
          <div className="flex gap-3">
            {(['feature', 'tech_debt', 'hygiene'] as const).map(t => (
              <label key={t} className={`flex items-center gap-2 cursor-pointer px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${form.type === t ? TYPE_COLORS[t] : 'border-slate-200 text-slate-500'}`}>
                <input type="radio" name="type" value={t} checked={form.type === t} onChange={() => setForm(f => ({ ...f, type: t }))} className="sr-only" />
                {TYPE_LABELS[t]}
              </label>
            ))}
          </div>
          <input
            required minLength={3} value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            placeholder="Title — e.g. Enhanced fraud screening for high-risk CRNs"
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
          <textarea
            value={form.rationale} rows={3}
            onChange={e => setForm(f => ({ ...f, rationale: e.target.value }))}
            placeholder="Rationale — why is this needed, what problem does it solve?"
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
          />
          {form.type === 'feature' && (
            <input
              value={form.linkedKrId}
              onChange={e => setForm(f => ({ ...f, linkedKrId: e.target.value }))}
              placeholder="Key Result ID (required before advancing to design)"
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          )}
          {(form.type === 'tech_debt' || form.type === 'hygiene') && (
            <select
              value={form.qualityDimension}
              onChange={e => setForm(f => ({ ...f, qualityDimension: e.target.value }))}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <option value="">Quality dimension (optional)</option>
              <option value="performance">Performance</option>
              <option value="security">Security</option>
              <option value="reliability">Reliability</option>
              <option value="maintainability">Maintainability</option>
              <option value="ux">UX</option>
            </select>
          )}
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShowForm(false)} className="text-sm text-slate-500 px-4 py-2 hover:text-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors">
              {saving ? 'Creating…' : 'Create'}
            </button>
          </div>
        </form>
      )}

      {isLoading && (
        <div className="space-y-3">{[1, 2].map(i => <div key={i} className="bg-white rounded-xl border border-slate-100 p-5 animate-pulse h-24" />)}</div>
      )}

      {!isLoading && active.length === 0 && merged.length === 0 && (
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-12 text-center">
          <p className="text-slate-500 text-sm">No change packages yet. All new requirements go here, never directly into the spec.</p>
        </div>
      )}

      {active.length > 0 && (
        <div className="space-y-3 mb-8">
          {active.map(pkg => <PackageCard key={pkg.id} pkg={pkg} specId={specId} />)}
        </div>
      )}

      {merged.length > 0 && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Merged into spec</div>
          <div className="space-y-2">
            {merged.map(pkg => <PackageCard key={pkg.id} pkg={pkg} specId={specId} />)}
          </div>
        </div>
      )}
    </div>
  );
}

function PackageCard({ pkg, specId }: { pkg: ChangePackage; specId: string }) {
  return (
    <Link href={`/specs/${specId}/changes/${pkg.id}`} className="block bg-white rounded-xl border border-slate-100 p-5 hover:border-amber-200 hover:shadow-sm transition-all">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded border ${TYPE_COLORS[pkg.type]}`}>{TYPE_LABELS[pkg.type]}</span>
            <span className="text-sm font-semibold text-slate-900">{pkg.title}</span>
          </div>
          {pkg.linkedKrName && (
            <p className="text-xs text-indigo-600 mb-1">→ {pkg.linkedKrName}</p>
          )}
          {pkg.qualityDimension && (
            <p className="text-xs text-slate-400 mb-1 capitalize">{pkg.qualityDimension}</p>
          )}
          {pkg.rationale && (
            <p className="text-xs text-slate-500 truncate">{pkg.rationale}</p>
          )}
        </div>
        <span className={`flex-shrink-0 text-xs font-semibold px-2 py-1 rounded-full ${STATUS_COLORS[pkg.status]}`}>
          {STATUS_LABELS[pkg.status]}
        </span>
      </div>
    </Link>
  );
}
