'use client';

/**
 * Scope coherence card — sits under the phase banner on the framing phase and
 * shows the scope-assessor verdict (right-sized / borderline / too big) next to
 * the deterministic breadth signal computed from the impact map. When the
 * assessor suggests a split, the slices are laid out with sequencing guidance;
 * the PO can override the verdict with a proceed/split decision + rationale,
 * or regenerate the assessment.
 * Renders nothing on error.
 */
import { useState } from 'react';
import useSWR from 'swr';
import type { ScopeAssessment } from '@crucible/db';
import type { ScopeBreadth, ScopeBreadthLevel } from '@/lib/scope-assessment';
import CollapsibleText from './CollapsibleText';

type AssessmentResponse = { assessment: ScopeAssessment; breadth: ScopeBreadth };

const BREADTH_META: Record<ScopeBreadthLevel, { chip: string; label: string }> = {
  focused:    { chip: 'bg-green-100 text-green-700', label: 'FOCUSED' },
  broad:      { chip: 'bg-amber-100 text-amber-700', label: 'BROAD' },
  very_broad: { chip: 'bg-red-100 text-red-700',     label: 'VERY BROAD' },
};

const VERDICT_META: Record<ScopeAssessment['verdict'], { chip: string; label: string }> = {
  right_sized: { chip: 'bg-green-100 text-green-700', label: 'RIGHT-SIZED' },
  borderline:  { chip: 'bg-amber-100 text-amber-700', label: 'BORDERLINE' },
  too_big:     { chip: 'bg-red-100 text-red-700',     label: 'TOO BIG' },
};

async function postAssessment([url, body]: [string, object]): Promise<AssessmentResponse> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('scope assessment failed');
  return res.json() as Promise<AssessmentResponse>;
}

export default function ScopeAssessmentCard({ specId }: { specId: string }) {
  const url = `/api/specs/${specId}/scope-assessment`;
  const { data, error, isLoading, mutate } = useSWR<AssessmentResponse>(
    [url, { regenerate: false }],
    postAssessment,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );
  const [pendingDecision, setPendingDecision] = useState<'proceed' | 'split' | null>(null);
  const [rationale, setRationale] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  if (error) return null;

  if (isLoading || !data) {
    return (
      <div className="bg-white border border-indigo-100 rounded-xl p-4 mb-4 animate-pulse">
        <div className="h-3 w-64 bg-slate-100 rounded mb-3" />
        <div className="h-3 w-full bg-slate-100 rounded mb-2" />
        <div className="h-3 w-1/2 bg-slate-100 rounded" />
      </div>
    );
  }

  const { assessment, breadth } = data;
  const { signals } = assessment;
  const breadthMeta = BREADTH_META[breadth.level] ?? BREADTH_META.broad;
  const verdictMeta = VERDICT_META[assessment.verdict] ?? VERDICT_META.borderline;
  const split = assessment.splitSuggestion;
  const changed = signals.modified + signals.added;

  async function postBody(body: object): Promise<boolean> {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) return false;
    await mutate();
    return true;
  }

  async function submitOverride(decision: 'proceed' | 'split') {
    setSubmitting(true);
    const ok = await postBody({ override: { decision, rationale: rationale.trim() } });
    setSubmitting(false);
    if (ok) { setPendingDecision(null); setRationale(''); }
  }

  async function regenerate() {
    setRegenerating(true);
    await postBody({ regenerate: true });
    setRegenerating(false);
  }

  return (
    <div className="bg-white border border-indigo-100 rounded-xl p-4 mb-4">
      <div className="flex items-center justify-between mb-2 flex-wrap gap-1">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="text-xs font-semibold text-indigo-700 uppercase tracking-wide">
            Scope assessment — is this the right-sized spec?
          </div>
          <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${breadthMeta.chip}`}>{breadthMeta.label}</span>
          <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${verdictMeta.chip}`}>{verdictMeta.label}</span>
        </div>
        <button
          onClick={regenerate}
          disabled={regenerating}
          className="text-xs text-slate-400 hover:text-slate-600 disabled:opacity-50"
        >
          {regenerating ? 'Regenerating…' : 'Regenerate'}
        </button>
      </div>

      {signals.totalRows > 0 && (
        <div className="flex items-center gap-2 flex-wrap mb-2 text-xs text-slate-500">
          <span className="bg-slate-100 rounded px-1.5 py-0.5">{changed} changes to live behaviour</span>
          <span className="bg-slate-100 rounded px-1.5 py-0.5">{signals.kindsTouched} element kinds</span>
          <span className="bg-slate-100 rounded px-1.5 py-0.5">{signals.journeySteps} journey steps</span>
          <span className="bg-slate-100 rounded px-1.5 py-0.5">{signals.rules} rules</span>
          {signals.open > 0 && (
            <span className="bg-amber-50 text-amber-700 rounded px-1.5 py-0.5">{signals.open} ⚠ open</span>
          )}
        </div>
      )}

      <CollapsibleText text={assessment.reasoning} lines={3} className="text-sm text-slate-700 leading-relaxed" />

      {assessment.coherenceNotes.length > 0 && (
        <>
          <ul className="mt-2 space-y-1 list-disc list-inside text-xs text-slate-600">
            {assessment.coherenceNotes.slice(0, 3).map((n, i) => <li key={i}>{n}</li>)}
          </ul>
          {assessment.coherenceNotes.length > 3 && (
            <div className="mt-1 text-xs text-slate-400">…and {assessment.coherenceNotes.length - 3} more</div>
          )}
        </>
      )}

      {split && (
        <div className="mt-3">
          <p className="text-xs font-semibold text-slate-600 mb-2">Suggested split: {split.approach}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {split.slices.slice(0, 4).map((s, i) => (
              <div key={i} className="border border-slate-200 rounded-lg p-3">
                <div className="text-sm font-semibold text-slate-800">{s.name}</div>
                <p className="text-sm text-slate-700 mt-0.5">{s.scope}</p>
                {s.rationale && <p className="text-xs text-slate-500 mt-1">{s.rationale}</p>}
                {s.dependsOn.length > 0 && (
                  <div className="flex items-center gap-1 flex-wrap mt-2 text-xs text-slate-500">
                    <span>depends on:</span>
                    {s.dependsOn.map((d, j) => (
                      <span key={j} className="bg-slate-100 rounded px-1.5 py-0.5">{d}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          {split.slices.length > 4 && (
            <div className="mt-1 text-xs text-slate-400">…and {split.slices.length - 4} more slices</div>
          )}
          {split.parentNote && <p className="text-xs text-slate-400 mt-2">{split.parentNote}</p>}
          <p className="text-xs text-slate-500 mt-2">
            Create one spec per slice, link each to the domain OKR, and sequence them via spec dependencies.
          </p>
        </div>
      )}

      {assessment.verdict !== 'right_sized' && (
        <div className="mt-3 border-t border-slate-100 pt-3">
          {assessment.override ? (
            <p className="text-xs text-slate-400">
              Decision recorded: {assessment.override.decision === 'proceed' ? 'proceeded with full scope' : 'will split'}
              {' '}— {assessment.override.rationale} ({new Date(assessment.override.decidedAt).toLocaleDateString()})
            </p>
          ) : pendingDecision === null ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPendingDecision('proceed')}
                className="text-xs font-semibold text-slate-600 border border-slate-200 rounded-lg px-3 py-1.5 hover:bg-slate-50"
              >
                Proceed with full scope
              </button>
              <button
                onClick={() => setPendingDecision('split')}
                className="text-xs font-semibold text-amber-700 border border-amber-200 rounded-lg px-3 py-1.5 hover:bg-amber-50"
              >
                We&rsquo;ll split this
              </button>
            </div>
          ) : (
            <div>
              <textarea
                value={rationale}
                onChange={e => setRationale(e.target.value)}
                rows={2}
                placeholder={`Why ${pendingDecision === 'proceed' ? 'proceed with full scope' : 'split this spec'}? (min 10 characters)`}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 mb-2 focus:outline-none focus:ring-1 focus:ring-indigo-300"
              />
              <div className="flex items-center gap-2">
                <button
                  onClick={() => submitOverride(pendingDecision)}
                  disabled={submitting || rationale.trim().length < 10}
                  className="text-xs font-semibold text-white bg-indigo-600 rounded-lg px-3 py-1.5 hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? 'Recording…' : 'Confirm decision'}
                </button>
                <button
                  onClick={() => { setPendingDecision(null); setRationale(''); }}
                  className="text-xs text-slate-400 hover:text-slate-600"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
