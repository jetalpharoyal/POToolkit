'use client';
import { useState, use, useEffect, useRef } from 'react';
import Link from 'next/link';
import useSWR, { mutate as globalMutate } from 'swr';
import { fetcher } from '@/lib/api-client';
import { PHASE_LABELS, getPlaybookPhases } from '@/lib/phases';
import { useRouter, useSearchParams } from 'next/navigation';
import { ContextPanel } from '../_components/ContextPanel';
import PhaseOverviewBanner from '../_components/PhaseOverviewBanner';
import ScopeAssessmentCard from '../_components/ScopeAssessmentCard';
import type { Route } from 'next';

type Challenge = {
  id: string; specId: string; source: string; type: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  phase: string | null; title: string; description: string;
  suggestion: string | null; status: 'open' | 'resolved' | 'deferred' | 'wont_fix';
  isBlocking: boolean; response: string | null; resolutionType: string | null;
};

type SpecDetail = { id: string; name: string; phase: string; status: string; playbook: string };

const PHASE_DESCRIPTIONS: Record<string, string> = {
  framing:     'Stress-test how the spec is positioned: is the scope tight, the target persona well-defined, and the competitive assumptions grounded? Challenges here prevent rework later by catching strategic gaps before detailed design begins.',
  journey:     'Walk every user journey end to end and look for missing steps, uncovered actors, and undefined success states. A journey that cannot be fully described usually signals an unresolved design decision.',
  process:     'Examine the business processes the spec touches: approval chains, handoffs between teams, operational constraints, and failure recovery. Gaps here become operational incidents after launch.',
  data:        'Scrutinise the data model: entity ownership, lifecycle, migration risk, and privacy obligations. Data decisions are among the hardest to reverse once a spec ships to production.',
  edge_cases:  'Push the spec into its corners: error states, boundary conditions, concurrent requests, and degraded-mode behaviour. Every unaddressed edge case is a future on-call escalation.',
  nfr:         'Validate that non-functional requirements are concrete and testable: latency targets, throughput, availability SLAs, and security posture. Vague NFRs are not enforceable and will not be met.',
  regulatory:  'Confirm that every applicable regulation is cited by name, the specific obligation is stated, and any enforcement deadline is noted. Assumptions about compliance — without evidence — are a release blocker.',
};

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };
const SEVERITY_COLORS: Record<string, string> = {
  critical: 'bg-red-100 text-red-700 border border-red-200',
  high:     'bg-orange-100 text-orange-700 border border-orange-200',
  medium:   'bg-amber-100 text-amber-700 border border-amber-200',
  low:      'bg-slate-100 text-slate-600 border border-slate-200',
};
const SOURCE_LABELS: Record<string, string> = {
  ai_session: 'AI session', ai_phase_gate: 'Phase gate', ai_red_team: 'Red team',
  author: 'Author', reviewer: 'Reviewer', expert_pack: 'Expert',
};
const RESOLUTION_COLORS: Record<string, string> = {
  resolved: 'bg-green-100 text-green-700',
  deferred: 'bg-amber-100 text-amber-700',
  wont_fix: 'bg-slate-100 text-slate-500',
};

function ChallengeCard({
  challenge, specId, onResolved,
}: {
  challenge: Challenge; specId: string;
  onResolved: (id: string, status: string, resolutionType: string, response: string) => void;
}) {
  const [response, setResponse] = useState('');
  const [saving, setSaving] = useState<string | null>(null);
  const [assisting, setAssisting] = useState(false);
  const [error, setError] = useState('');

  async function resolve(status: 'resolved' | 'deferred' | 'wont_fix', resolutionType: 'fixed' | 'accepted' | 'deferred' | 'wont_fix') {
    if (response.trim().length < 20) { setError('Response must be at least 20 characters.'); return; }
    setSaving(resolutionType); setError('');
    try {
      const res = await fetch(`/api/challenges/${challenge.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status, resolutionType, response: response.trim() || undefined }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null) as { error?: string; details?: Record<string, string[]> } | null;
        if (body?.details) {
          const first = Object.values(body.details).flat()[0];
          setError(first ?? 'Validation failed.');
        } else if (res.status === 403) {
          setError('You do not have permission to resolve this challenge.');
        } else if (res.status === 404) {
          setError('Challenge not found.');
        } else {
          setError('Failed to save. Try again.');
        }
        return;
      }
      onResolved(challenge.id, status, resolutionType, response.trim());
    } catch {
      setError('Network error — check your connection and try again.');
    } finally {
      setSaving(null);
    }
  }

  async function handleAssist() {
    setAssisting(true); setError('');
    try {
      const res = await fetch(`/api/specs/${specId}/session/assist`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ challengeId: challenge.id }),
      });
      if (!res.ok) throw new Error('Assist failed');
      const { suggestion } = await res.json() as { suggestion: string };
      if (suggestion) setResponse(suggestion);
    } catch {
      setError('AI assist failed. Try again.');
    } finally {
      setAssisting(false);
    }
  }

  return (
    <div className={`bg-white rounded-xl border p-5 ${challenge.isBlocking ? 'border-red-200' : 'border-slate-100'}`}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-[10px] font-bold rounded px-1.5 py-0.5 ${SEVERITY_COLORS[challenge.severity]}`}>
            {challenge.severity.toUpperCase()}
          </span>
          <span className="text-[10px] text-slate-400 font-medium">{SOURCE_LABELS[challenge.source] ?? challenge.source}</span>
          <span className="text-[10px] text-slate-300">·</span>
          <span className="text-[10px] text-slate-400">{challenge.type.replace('_', ' ')}</span>
          {challenge.isBlocking && (
            <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">Blocking</span>
          )}
        </div>
      </div>

      <h3 className="text-sm font-semibold text-slate-900 mb-1">{challenge.title}</h3>
      <p className="text-sm text-slate-600 leading-relaxed mb-3">{challenge.description}</p>

      {challenge.suggestion && (
        <div className="bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 mb-3">
          <p className="text-[10px] font-semibold text-blue-600 uppercase tracking-wide mb-0.5">Suggestion</p>
          <p className="text-xs text-blue-900 leading-relaxed">{challenge.suggestion}</p>
        </div>
      )}

      {/* Response input */}
      <div className="mt-4">
        <div className="flex items-center justify-between mb-1">
          <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Your response</label>
          <button
            onClick={handleAssist}
            disabled={assisting}
            className="text-[10px] font-semibold text-amber-600 hover:text-amber-700 disabled:opacity-50 transition-colors"
          >
            {assisting ? 'Drafting…' : '✦ AI draft'}
          </button>
        </div>
        <textarea
          value={response}
          onChange={e => { setResponse(e.target.value); setError(''); }}
          placeholder="Explain how the spec addresses this, or describe the fix you've made…"
          rows={3}
          className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:border-amber-400 focus:outline-none resize-none"
        />
        {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
      </div>

      <div className="grid grid-cols-2 gap-2 mt-3 sm:grid-cols-4">
        <button
          onClick={() => resolve('resolved', 'fixed')}
          disabled={!!saving}
          className="flex flex-col items-start gap-0.5 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-3 py-2 rounded-lg transition-colors text-left"
        >
          <span className="text-xs font-semibold">{saving === 'fixed' ? 'Saving…' : 'Fix it'}</span>
          <span className="text-[10px] opacity-80 leading-tight">Spec updated to address this</span>
        </button>
        <button
          onClick={() => resolve('resolved', 'accepted')}
          disabled={!!saving}
          className="flex flex-col items-start gap-0.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-3 py-2 rounded-lg transition-colors text-left"
        >
          <span className="text-xs font-semibold">{saving === 'accepted' ? 'Saving…' : 'Accept it'}</span>
          <span className="text-[10px] opacity-80 leading-tight">Risk acknowledged, spec unchanged</span>
        </button>
        <button
          onClick={() => resolve('deferred', 'deferred')}
          disabled={!!saving}
          className="flex flex-col items-start gap-0.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white px-3 py-2 rounded-lg transition-colors text-left"
        >
          <span className="text-xs font-semibold">{saving === 'deferred' ? 'Saving…' : 'Defer it'}</span>
          <span className="text-[10px] opacity-80 leading-tight">Handle in a later phase</span>
        </button>
        <button
          onClick={() => resolve('wont_fix', 'wont_fix')}
          disabled={!!saving}
          className="flex flex-col items-start gap-0.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-600 px-3 py-2 rounded-lg transition-colors text-left"
        >
          <span className="text-xs font-semibold">{saving === 'wont_fix' ? 'Saving…' : "Won't fix it"}</span>
          <span className="text-[10px] opacity-60 leading-tight">Not applicable to this spec</span>
        </button>
      </div>
    </div>
  );
}

const RESOLUTION_LABELS: Record<string, string> = {
  fixed: 'Fixed', accepted: 'Accepted', deferred: 'Deferred', wont_fix: "Won't fix",
};

function ResolvedCard({
  challenge, onReopen, reopening,
}: {
  challenge: Challenge;
  onReopen: (id: string) => void;
  reopening: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const label = challenge.resolutionType ? RESOLUTION_LABELS[challenge.resolutionType] : (challenge.status === 'wont_fix' ? "Won't fix" : challenge.status);

  return (
    <div className="bg-white rounded-xl border border-slate-100 p-3">
      <div className="flex items-center gap-1.5 mb-1.5">
        <span className={`text-[10px] font-semibold rounded px-1.5 py-0.5 ${RESOLUTION_COLORS[challenge.status] ?? 'bg-slate-100 text-slate-500'}`}>
          {label}
        </span>
        <span className={`text-[10px] font-bold rounded px-1 py-0.5 ${SEVERITY_COLORS[challenge.severity]}`}>
          {challenge.severity[0]?.toUpperCase()}
        </span>
      </div>

      <p className="text-xs font-medium text-slate-700 leading-tight mb-1">{challenge.title}</p>

      {challenge.response && (
        <>
          <p className={`text-[10px] text-slate-500 leading-relaxed ${expanded ? '' : 'line-clamp-2'}`}>
            {challenge.response}
          </p>
          {challenge.response.length > 120 && (
            <button
              onClick={() => setExpanded(e => !e)}
              className="text-[10px] font-semibold text-slate-400 hover:text-slate-600 mt-0.5 transition-colors"
            >
              {expanded ? 'Show less ↑' : 'Read full response ↓'}
            </button>
          )}
        </>
      )}

      <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-50">
        <span className="text-[10px] text-slate-300">{challenge.type.replace('_', ' ')}</span>
        <button
          onClick={() => onReopen(challenge.id)}
          disabled={reopening}
          className="text-[10px] font-semibold text-slate-400 hover:text-amber-600 disabled:opacity-50 transition-colors"
        >
          {reopening ? 'Reopening…' : '↩ Re-open'}
        </button>
      </div>
    </div>
  );
}

const PHASE_HREFS: Record<string, string> = {
  idea_capture:     'idea',
  foundation_input: 'foundation',
  red_team:         'red-team',
  synthesis:        'publish',
  published:        'view',
};

function phaseHref(specId: string, phase: string): string {
  return `/specs/${specId}/${PHASE_HREFS[phase] ?? 'session'}`;
}

export default function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: challengeData, mutate } = useSWR<{ challenges: Challenge[] }>(
    `/api/specs/${id}/challenges`, fetcher
  );
  const { data: spec, mutate: mutateSpec } = useSWR<SpecDetail>(`/api/specs/${id}`, fetcher);
  const [advancing, setAdvancing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const [reopening, setReopening] = useState<string | null>(null);
  const autoGeneratedRef = useRef(false);

  // When ?phase= is set we're reviewing a completed past phase, not the active one
  const phaseParam = searchParams.get('phase');
  const viewPhase = phaseParam ?? spec?.phase;
  const isPastPhaseView = !!(spec && phaseParam && phaseParam !== spec.phase);

  // Filter to the viewed phase only
  const all = (challengeData?.challenges ?? []).filter(c => c.phase === viewPhase);
  const open = all.filter(c => c.status === 'open').sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
  const resolved = all.filter(c => c.status !== 'open').sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  function handleResolved(id: string, status: string, resolutionType: string, response: string) {
    mutate(prev => {
      if (!prev) return prev;
      return {
        challenges: prev.challenges.map(c =>
          c.id === id ? { ...c, status: status as Challenge['status'], resolutionType, response } : c
        ),
      };
    }, { revalidate: false });
  }

  // Auto-generate challenges when the page first loads with 0 for the active phase
  useEffect(() => {
    if (autoGeneratedRef.current) return;
    if (!challengeData || !spec) return;
    if (isPastPhaseView) return; // never auto-generate when reviewing history
    if (all.length === 0 && !generating) {
      autoGeneratedRef.current = true;
      void handleGenerate();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challengeData, spec, isPastPhaseView]);

  async function handleGenerate() {
    setGenerating(true);
    setGenerateError('');
    try {
      const res = await fetch(`/api/specs/${id}/generate-challenges`, { method: 'POST' });
      if (!res.ok) throw new Error('Generation failed');
      await mutate();
    } catch {
      setGenerateError('Failed to generate challenges. Try again.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleReopen(challengeId: string) {
    setReopening(challengeId);
    try {
      const res = await fetch(`/api/challenges/${challengeId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: 'open' }),
      });
      if (!res.ok) throw new Error('Failed');
      await mutate();
    } finally {
      setReopening(null);
    }
  }

  async function handleAdvance() {
    if (!spec) return;
    setAdvancing(true);
    try {
      const res = await fetch(`/api/specs/${id}/advance-phase`, { method: 'POST' });
      const data = await res.json() as { phase: string; advanced: boolean };
      if (data.advanced) {
        await Promise.all([mutateSpec(), globalMutate(`/api/specs/${id}/progress`)]);
        router.push(phaseHref(id, data.phase) as Route);
      }
    } finally {
      setAdvancing(false);
    }
  }

  // Build corpus query from spec + phase + challenge titles
  const contextQuery = [
    spec?.name ?? '',
    spec ? (PHASE_LABELS[viewPhase ?? ''] ?? viewPhase ?? '') : '',
    ...open.slice(0, 4).map(c => c.title),
  ].filter(Boolean).join(' ').slice(0, 400);

  // Compute next phase label using the spec's playbook phase list (not the global order)
  const playbookPhases = spec ? getPlaybookPhases(spec.playbook) : [];
  const currentPhaseIdx = spec ? playbookPhases.indexOf(spec.phase as typeof playbookPhases[number]) : -1;
  const nextPhase = currentPhaseIdx >= 0 && currentPhaseIdx < playbookPhases.length - 1
    ? playbookPhases[currentPhaseIdx + 1]
    : null;
  const nextLabel = nextPhase ? (PHASE_LABELS[nextPhase] ?? nextPhase) : null;

  const total = all.length;
  const doneCount = resolved.length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 100;

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <Link href="/specs" className="text-xs text-slate-400 hover:text-slate-600">← My Specs</Link>
        <div className="flex items-start justify-between mt-2 gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Challenge Session{viewPhase && PHASE_LABELS[viewPhase] ? <span className="text-slate-400 font-normal"> — {PHASE_LABELS[viewPhase]}</span> : null}
            </h1>
            {spec && <p className="text-slate-500 text-sm mt-0.5">{spec.name}</p>}
            {viewPhase && PHASE_DESCRIPTIONS[viewPhase] && (
              <p className="text-slate-400 text-sm mt-2 max-w-2xl leading-relaxed">{PHASE_DESCRIPTIONS[viewPhase]}</p>
            )}
          </div>
          {total > 0 && (
            <div className="text-right flex-shrink-0">
              <p className="text-xs text-slate-400">{doneCount}/{total} resolved</p>
              <div className="w-32 bg-slate-100 rounded-full h-1.5 mt-1">
                <div
                  className={`h-1.5 rounded-full transition-all ${pct === 100 ? 'bg-green-400' : 'bg-amber-400'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Past-phase review banner — first, so it's clear this is history before any AI panels */}
      {isPastPhaseView && spec && (
        <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Reviewing</span>
            <span className="text-sm font-semibold text-slate-700">{PHASE_LABELS[viewPhase ?? ''] ?? viewPhase}</span>
            <span className="text-xs text-slate-400">(completed)</span>
          </div>
          <Link
            href={`/specs/${id}/session` as Route}
            className="text-xs font-semibold text-amber-600 hover:text-amber-700"
          >
            Go to {PHASE_LABELS[spec.phase] ?? spec.phase} →
          </Link>
        </div>
      )}

      {/* Phase orientation: current state + implications for this phase */}
      {viewPhase && <PhaseOverviewBanner specId={id} phase={viewPhase} />}

      {/* Framing phase: scope coherence assessment (signals + verdict + split guidance) */}
      {viewPhase === 'framing' && <ScopeAssessmentCard specId={id} />}

      {!challengeData && (
        <div className="space-y-4">
          {[1, 2].map(i => <div key={i} className="bg-white rounded-xl border border-slate-100 p-5 h-40 animate-pulse" />)}
        </div>
      )}

      {challengeData && (
        <div className="grid grid-cols-3 gap-6">
          {/* Open challenges */}
          <div className="col-span-2 space-y-4">
            {all.length === 0 ? (
              /* Auto-generating or empty state */
              <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-8 text-center">
                {generating ? (
                  <>
                    <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                    <p className="text-slate-600 font-semibold text-sm mb-1">
                      Generating {spec ? (PHASE_LABELS[spec.phase] ?? spec.phase) : ''} challenges…
                    </p>
                    <p className="text-slate-400 text-xs">Analysing your spec and creating targeted challenge questions</p>
                  </>
                ) : isPastPhaseView ? (
                  <p className="text-slate-600 font-semibold text-sm">
                    No challenges were raised for {PHASE_LABELS[viewPhase ?? ''] ?? 'this phase'}.
                  </p>
                ) : (
                  <>
                    <p className="text-slate-600 font-semibold text-sm mb-1">
                      No challenges yet for {spec ? (PHASE_LABELS[spec.phase] ?? spec.phase) : 'this phase'}
                    </p>
                    <p className="text-slate-400 text-xs mb-5">
                      Generate AI-powered challenges specific to this phase, or add your own below.
                    </p>
                    <button
                      onClick={handleGenerate}
                      disabled={generating}
                      className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors"
                    >
                      {`Generate ${spec ? (PHASE_LABELS[spec.phase] ?? 'phase') : 'phase'} challenges →`}
                    </button>
                  </>
                )}
                {generateError && <p className="text-xs text-red-500 mt-3">{generateError}</p>}
              </div>
            ) : open.length === 0 ? (
              /* All existing challenges resolved */
              <div className="bg-green-50 border border-green-200 rounded-xl p-8 text-center">
                <p className="text-green-700 font-semibold text-lg mb-1">All challenges resolved</p>
                {isPastPhaseView ? (
                  <>
                    <p className="text-green-600 text-sm mb-6">
                      All {PHASE_LABELS[viewPhase ?? ''] ?? viewPhase} challenges are resolved.
                    </p>
                    <Link
                      href={`/specs/${id}/session` as Route}
                      className="text-sm font-semibold text-green-700 hover:text-green-800 underline"
                    >
                      Go to {spec ? (PHASE_LABELS[spec.phase] ?? spec.phase) : 'current phase'} →
                    </Link>
                  </>
                ) : (
                  <>
                    <p className="text-green-600 text-sm mb-6">
                      {spec ? `${PHASE_LABELS[spec.phase] ?? spec.phase} phase complete.` : 'Phase complete.'}
                      {nextLabel && ` Ready to advance to ${nextLabel}.`}
                    </p>
                    {nextLabel && (
                      <button
                        onClick={handleAdvance}
                        disabled={advancing}
                        className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-xl text-sm transition-colors"
                      >
                        {advancing ? 'Advancing…' : `Advance to ${nextLabel} →`}
                      </button>
                    )}
                    {!nextLabel && (
                      <Link href={`/specs/${id}/view`} className="text-sm font-semibold text-green-700 hover:text-green-800 underline">
                        View published spec →
                      </Link>
                    )}
                  </>
                )}
              </div>
            ) : (
              <>
                {open.map(c => (
                  <ChallengeCard key={c.id} challenge={c} specId={id} onResolved={handleResolved} />
                ))}
                <ContextPanel query={contextQuery} className="mt-2" />
                <p className="text-[10px] text-slate-400 leading-relaxed pt-1">
                  Challenges generated from your foundation input and context library.
                  If something looks off or outdated, update your context files.
                </p>
              </>
            )}
          </div>

          {/* Right panel: resolved */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Resolved ({doneCount})</p>
            {resolved.length === 0 ? (
              <p className="text-xs text-slate-300 italic">None yet</p>
            ) : (
              resolved.map(c => (
                <ResolvedCard
                  key={c.id}
                  challenge={c}
                  onReopen={handleReopen}
                  reopening={reopening === c.id}
                />
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
