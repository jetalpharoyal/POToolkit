'use client';
import { use, useState } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { fetcher, postJson } from '@/lib/api-client';
import { PHASE_LABELS, PHASE_COLORS, continueHref } from '@/lib/phases';
import EpicCard from './_components/EpicCard';
import CoveragePanel from './_components/CoveragePanel';
import { STATUS_STYLES, STATUS_LABELS } from './_components/types';
import type { InitiativeDetail } from './_components/types';

type Domain = { id: string; name: string };
type Tab = 'prd' | 'plan' | 'roadmap';

const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'prd',     label: 'PRD' },
  { key: 'plan',    label: 'Plan' },
  { key: 'roadmap', label: 'Roadmap' },
];

export default function InitiativeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error, isLoading, mutate } = useSWR<InitiativeDetail>(
    `/api/initiatives/${id}`,
    fetcher,
    { revalidateOnFocus: false },
  );
  const { data: domainsData } = useSWR<Domain[]>('/api/strategy-objects?level=domain', fetcher, { revalidateOnFocus: false });
  const domains = Array.isArray(domainsData) ? domainsData : [];
  const domainName = domains.find(d => d.id === data?.domainStrategyObjectId)?.name;

  const [tab, setTab] = useState<Tab>(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === 'plan'
      ? 'plan'
      : 'prd',
  );

  // ── Plan tab state ──────────────────────────────────────────────────────
  const [planning,     setPlanning]     = useState(false);
  const [planError,    setPlanError]    = useState('');
  const [showAddEpic,  setShowAddEpic]  = useState(false);
  const [newEpicName,  setNewEpicName]  = useState('');
  const [newEpicScope, setNewEpicScope] = useState('');
  const [addingEpic,   setAddingEpic]   = useState(false);
  const [addEpicError, setAddEpicError] = useState('');

  const epics = data?.epics ?? [];
  const requirements = data?.requirementTexts ?? null;
  const coverageMatrix = data?.coverageMatrix ?? null;
  const epicIds = new Set(epics.map(e => e.id));
  const reqIds = requirements ? Object.keys(requirements) : [];
  const uncoveredCount = reqIds.filter(r => {
    const epicId = coverageMatrix?.[r];
    return !epicId || !epicIds.has(epicId);
  }).length;
  const createDisabled = uncoveredCount > 0;

  const speccedCount = epics.filter(e => e.specId !== null).length;
  const publishedCount = epics.filter(e => e.spec?.phase === 'published').length;

  async function generatePlan() {
    setPlanning(true); setPlanError('');
    try {
      await postJson(`/api/initiatives/${id}/plan`, {});
      await mutate();
    } catch (e) {
      setPlanError(e instanceof Error ? e.message : 'Planning failed');
    } finally {
      setPlanning(false);
    }
  }

  async function addEpic() {
    setAddingEpic(true); setAddEpicError('');
    try {
      await postJson(`/api/initiatives/${id}/epics`, { name: newEpicName.trim(), scope: newEpicScope.trim() });
      setNewEpicName(''); setNewEpicScope(''); setShowAddEpic(false);
      await mutate();
    } catch (e) {
      setAddEpicError(e instanceof Error ? e.message : 'Failed to add epic');
    } finally {
      setAddingEpic(false);
    }
  }

  // ── Loading / error ─────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto space-y-3">
        <div className="h-6 bg-slate-200 rounded w-1/3 animate-pulse mb-6" />
        {[1, 2].map(i => (
          <div key={i} className="bg-white rounded-xl border border-slate-100 p-5 animate-pulse">
            <div className="h-4 bg-slate-200 rounded w-1/2 mb-3" />
            <div className="h-3 bg-slate-100 rounded w-full mb-2" />
            <div className="h-3 bg-slate-100 rounded w-4/5" />
          </div>
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-xl p-5 text-sm text-red-700">
          Failed to load this initiative. It may not exist, or the server is unreachable.
        </div>
        <Link href="/initiatives" className="inline-block mt-4 text-xs font-semibold text-amber-600 hover:text-amber-700">
          ← Back to initiatives
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <Link href="/initiatives" className="text-xs font-semibold text-slate-400 hover:text-slate-600 transition-colors">
        ← Initiatives
      </Link>

      {/* ── Header (shared across tabs) ──────────────────────────────────── */}
      <div className="mt-2 mb-6">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <h1 className="text-2xl font-bold text-slate-900">{data.name}</h1>
          <span className={`px-2 py-0.5 text-xs rounded-full font-semibold ${STATUS_STYLES[data.status] ?? 'bg-slate-100 text-slate-600'}`}>
            {STATUS_LABELS[data.status] ?? data.status}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-400">
          {domainName && <span>◎ {domainName}</span>}
          <span>Created {new Date(data.createdAt).toLocaleDateString()}</span>
          <span>{speccedCount} of {epics.length} epics specced</span>
        </div>
      </div>

      {/* ── Tabs ─────────────────────────────────────────────────────────── */}
      <div className="flex gap-1 border-b border-slate-200 mb-6">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-semibold rounded-t-lg transition-colors ${
              tab === t.key
                ? 'text-amber-600 border-b-2 border-amber-500 -mb-px'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── PRD tab ──────────────────────────────────────────────────────── */}
      {tab === 'prd' && (
        <div className="bg-white rounded-xl border border-slate-100 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Source PRD</h3>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{data.prdText}</p>
        </div>
      )}

      {/* ── Plan tab ─────────────────────────────────────────────────────── */}
      {tab === 'plan' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              {epics.length === 0
                ? 'No plan yet — let the planner decompose the PRD into epics.'
                : `${epics.length} epic${epics.length !== 1 ? 's' : ''} · re-planning replaces epics not yet converted to specs.`}
            </p>
            <button
              onClick={generatePlan}
              disabled={planning}
              className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors"
            >
              {planning && (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              )}
              {planning ? 'Planning… (this can take a minute)' : epics.length === 0 ? 'Generate plan' : 'Re-generate plan'}
            </button>
          </div>

          {planError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{planError}</div>
          )}

          {epics.length === 0 && !planning && (
            <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-12 text-center">
              <p className="text-slate-500 text-sm">Generate a plan to decompose this PRD into epics along value seams.</p>
            </div>
          )}

          {epics.map(epic => (
            <EpicCard
              key={epic.id}
              initiativeId={id}
              epic={epic}
              allEpics={epics}
              createDisabled={createDisabled}
              onChanged={mutate}
            />
          ))}

          {/* ── Add epic ─────────────────────────────────────────────────── */}
          {showAddEpic ? (
            <div className="bg-white rounded-xl border border-slate-100 p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">New epic</h3>
              <input
                type="text"
                value={newEpicName}
                onChange={e => setNewEpicName(e.target.value)}
                maxLength={200}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold focus:ring-2 focus:ring-amber-400 focus:outline-none mb-2"
                placeholder="Epic name"
                autoFocus
              />
              <textarea
                value={newEpicScope}
                onChange={e => setNewEpicScope(e.target.value)}
                rows={3}
                maxLength={4000}
                className="w-full border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none mb-3"
                placeholder="Scope — what's in and out for this epic"
              />
              {addEpicError && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-2.5 text-xs text-red-700 mb-3">{addEpicError}</div>
              )}
              <div className="flex gap-2">
                <button
                  onClick={addEpic}
                  disabled={newEpicName.trim().length < 3 || newEpicScope.trim().length === 0 || addingEpic}
                  className="bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold px-4 py-1.5 rounded-lg text-xs transition-colors"
                >
                  {addingEpic ? 'Adding…' : 'Add epic'}
                </button>
                <button
                  onClick={() => { setShowAddEpic(false); setAddEpicError(''); }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-700 px-3 py-1.5 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowAddEpic(true)}
              className="w-full bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-200 rounded-xl p-4 text-sm font-semibold text-slate-500 hover:text-slate-700 transition-colors"
            >
              + Add epic
            </button>
          )}

          {/* ── Coverage ─────────────────────────────────────────────────── */}
          {requirements && reqIds.length > 0 && (
            <CoveragePanel requirements={requirements} coverageMatrix={coverageMatrix ?? {}} epics={epics} />
          )}
          {createDisabled && (
            <p className="text-xs text-red-600">
              {uncoveredCount} requirement{uncoveredCount !== 1 ? 's are' : ' is'} not covered by any epic — spec creation is blocked until every requirement is covered.
            </p>
          )}
        </div>
      )}

      {/* ── Roadmap tab ──────────────────────────────────────────────────── */}
      {tab === 'roadmap' && (
        <div>
          <p className="text-sm text-slate-500 mb-4">
            {speccedCount} of {epics.length} epics specced · {publishedCount} published
          </p>
          {epics.length === 0 ? (
            <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-12 text-center">
              <p className="text-slate-500 text-sm">No epics yet — generate a plan first.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {epics.map(epic => (
                <div key={epic.id} className="bg-white rounded-xl border border-slate-100 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="font-semibold text-slate-900 text-sm">{epic.name}</span>
                        {epic.spec && (
                          <span className={`px-2 py-0.5 text-xs rounded-full font-semibold ${PHASE_COLORS[epic.spec.phase] ?? 'bg-slate-100 text-slate-600'}`}>
                            {PHASE_LABELS[epic.spec.phase] ?? epic.spec.phase}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">
                        {epic.dependsOn.length > 0
                          ? `depends on: ${epic.dependsOn.map(d => epics.find(e => e.id === d)?.name ?? 'unknown').join(', ')}`
                          : 'no dependencies'}
                      </div>
                    </div>
                    {epic.spec ? (
                      <Link
                        href={continueHref({ id: epic.spec.specId, phase: epic.spec.phase })}
                        className="flex-shrink-0 text-xs font-semibold text-amber-600 hover:text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg px-3 py-1.5 transition-colors"
                      >
                        {epic.spec.specName} →
                      </Link>
                    ) : (
                      <span className="flex-shrink-0 text-xs text-slate-400 italic">not yet specced</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
