'use client';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fetcher, postJson } from '@/lib/api-client';
import type { Route } from 'next';

const STATUS_STYLES: Record<string, string> = {
  planning:    'bg-amber-100 text-amber-700',
  in_progress: 'bg-blue-100 text-blue-700',
  complete:    'bg-green-100 text-green-800',
};

const STATUS_LABELS: Record<string, string> = {
  planning:    'Planning',
  in_progress: 'In progress',
  complete:    'Complete',
};

const PRD_MIN = 200;

type InitiativeSummary = {
  id: string;
  name: string;
  status: string;
  createdAt: string;
  epicCount: number;
  createdSpecCount: number;
};

type Domain = { id: string; name: string };

export default function InitiativesPage() {
  const router = useRouter();
  const { data, isLoading, error } = useSWR<{ initiatives: InitiativeSummary[] }>('/api/initiatives', fetcher);
  const initiatives = data?.initiatives;
  const { data: domainsData } = useSWR<Domain[]>('/api/strategy-objects?level=domain', fetcher, { revalidateOnFocus: false });
  const domains = Array.isArray(domainsData) ? domainsData : [];

  const [showForm,   setShowForm]   = useState(false);
  const [name,       setName]       = useState('');
  const [domainId,   setDomainId]   = useState('');
  const [prdText,    setPrdText]    = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError,  setFormError]  = useState('');

  // /initiatives?new=1 opens the form directly (linked from specs/new)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('new') === '1') setShowForm(true);
  }, []);

  // Pre-select the first domain once loaded
  useEffect(() => {
    if (!domainId && domains.length > 0) setDomainId(domains[0]!.id);
  }, [domains, domainId]);

  const canSubmit = name.trim().length >= 3 && prdText.length >= PRD_MIN && !!domainId && !submitting;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true); setFormError('');
    try {
      const created = await postJson<{ id: string }>('/api/initiatives', {
        name: name.trim(),
        prdText,
        domainStrategyObjectId: domainId,
      });
      router.push(`/initiatives/${created.id}?tab=plan` as Route);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create initiative');
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Initiatives</h1>
          <p className="text-slate-500 text-sm mt-1">Big PRDs decomposed into epics and seeded specs</p>
        </div>
        <button
          onClick={() => setShowForm(v => !v)}
          className="bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors"
        >
          + New initiative
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white rounded-xl border border-slate-100 p-5 mb-6 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Initiative name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              maxLength={120}
              className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
              placeholder="e.g. SME Onboarding Overhaul"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Domain</label>
            <select
              value={domainId}
              onChange={e => setDomainId(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none bg-white"
            >
              <option value="">Select a domain…</option>
              {domains.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">PRD</label>
            <p className="text-xs text-slate-400 mb-2">
              Paste the full PRD — the planner will decompose it into epics along value seams.
            </p>
            <textarea
              value={prdText}
              onChange={e => setPrdText(e.target.value)}
              rows={10}
              maxLength={50_000}
              className="w-full border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none"
              placeholder="Background, goals, requirements, constraints…"
            />
            <div className={`text-xs mt-1 ${prdText.length >= PRD_MIN ? 'text-slate-400' : 'text-amber-600'}`}>
              {prdText.length} / {PRD_MIN} characters minimum
            </div>
          </div>
          {formError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{formError}</div>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!canSubmit}
              className="bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold px-5 py-2.5 rounded-lg text-sm transition-colors"
            >
              {submitting ? 'Creating…' : 'Create initiative →'}
            </button>
            <button
              type="button"
              onClick={() => { setShowForm(false); setFormError(''); }}
              className="text-sm font-semibold text-slate-500 hover:text-slate-700 px-3 py-2.5 transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-xl border border-slate-100 p-5 animate-pulse">
              <div className="h-4 bg-slate-200 rounded w-1/3 mb-3" />
              <div className="h-3 bg-slate-100 rounded w-1/4" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-5 text-sm text-red-700">
          Failed to load initiatives. Is the server running?
        </div>
      )}

      {!isLoading && !error && initiatives?.length === 0 && (
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-12 text-center">
          <p className="text-slate-500 text-sm mb-4">No initiatives yet. Plan a big PRD into epics and seeded specs.</p>
          <button
            onClick={() => setShowForm(true)}
            className="bg-amber-500 hover:bg-amber-600 text-white font-semibold px-5 py-2.5 rounded-lg text-sm transition-colors"
          >
            Create your first initiative
          </button>
        </div>
      )}

      {!isLoading && initiatives && initiatives.length > 0 && (
        <div className="space-y-3">
          {initiatives.map(i => (
            <Link
              key={i.id}
              href={`/initiatives/${i.id}` as Route}
              className="block bg-white rounded-xl border border-slate-100 p-5 hover:border-amber-200 transition-colors"
            >
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="font-semibold text-slate-900 text-sm truncate">{i.name}</span>
                <span className={`px-2 py-0.5 text-xs rounded-full font-semibold ${STATUS_STYLES[i.status] ?? 'bg-slate-100 text-slate-600'}`}>
                  {STATUS_LABELS[i.status] ?? i.status}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span>{i.epicCount} epic{i.epicCount !== 1 ? 's' : ''}</span>
                <span>{i.createdSpecCount} spec{i.createdSpecCount !== 1 ? 's' : ''} created</span>
                <span>Created {new Date(i.createdAt).toLocaleDateString()}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
