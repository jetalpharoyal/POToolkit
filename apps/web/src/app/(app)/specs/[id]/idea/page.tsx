'use client';
import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { continueHref } from '@/lib/phases';

type Spec = { id: string; phase: string; name: string; ideaDescription: string | null };
type Fact = { text: string; sourceType: 'prior_spec' | 'key_result' | 'guardrail'; sourceLabel: string };
type Grounding = {
  ideaDescription: string;
  domain: { id: string; name: string; objectiveText: string } | null;
  facts: Fact[];
  gaps: Array<{ text: string }>;
  openQuestions: Array<{ text: string }>;
  impactMap: ImpactMapRow[];
  priorSpecsConsidered: number;
  llmAvailable: boolean;
};

type KR = { id: string; name: string; target: number; current: number; unit: string; linked: boolean };
type LinkedKrsData = { domain: { id: string; name: string } | null; keyResults: KR[]; linkedKrIds: string[] };

type ImpactMapRow = {
  stableKey: string;
  kind: string;
  summary: string;
  deltaType: 'NEW' | 'MODIFIED' | 'RETIRED' | 'UNCHANGED' | 'CONSTRAINS' | 'OPEN';
  note: string;
};

const DELTA_BADGE: Record<ImpactMapRow['deltaType'], { label: string; color: string }> = {
  MODIFIED: { label: 'MODIFIED', color: 'bg-amber-100 text-amber-700' },
  UNCHANGED: { label: 'UNCHANGED', color: 'bg-slate-100 text-slate-500' },
  CONSTRAINS: { label: 'CONSTRAINS', color: 'bg-blue-100 text-blue-700' },
  NEW: { label: 'NEW', color: 'bg-emerald-100 text-emerald-700' },
  RETIRED: { label: 'RETIRED', color: 'bg-red-100 text-red-700' },
  OPEN: { label: '⚠ OPEN', color: 'bg-red-100 text-red-600' },
};

const IMPACT_KIND_LABELS: Record<string, string> = {
  journey_step: 'Journey steps',
  business_rule: 'Business rules',
  decision: 'Prior decisions',
  entity: 'Entities',
  metric: 'Metrics',
};

const SOURCE_LABELS: Record<Fact['sourceType'], string> = {
  prior_spec: 'Prior spec',
  key_result: 'Domain OKR',
  guardrail: 'Guardrail',
};

function KrProgress({ current, target, unit }: { current: number; target: number; unit: string }) {
  const pct = Math.min(100, Math.round((current / target) * 100));
  return (
    <div className="flex items-center gap-2 mt-1">
      <div className="flex-1 bg-slate-100 rounded-full h-1.5">
        <div className="bg-blue-400 h-1.5 rounded-full transition-all" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[10px] font-semibold text-slate-400 whitespace-nowrap">
        {current}/{target} {unit}
      </span>
    </div>
  );
}

export default function IdeaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [spec, setSpec] = useState<Spec | null>(null);
  const [grounding, setGrounding] = useState<Grounding | null>(null);
  const [krData, setKrData] = useState<LinkedKrsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [continuing, setContinuing] = useState(false);
  const [error, setError] = useState('');
  const [fatalError, setFatalError] = useState('');

  // KR state
  const [linkedIds, setLinkedIds] = useState<Set<string>>(new Set());
  const [savingKrs, setSavingKrs] = useState(false);
  const [showCreateKr, setShowCreateKr] = useState(false);
  const [newKrName, setNewKrName] = useState('');
  const [newKrTarget, setNewKrTarget] = useState('');
  const [newKrUnit, setNewKrUnit] = useState('');
  const [newKrBaselineSource, setNewKrBaselineSource] = useState('');
  const [creatingKr, setCreatingKr] = useState(false);
  const [krError, setKrError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function run() {
      const specRes = await fetch(`/api/specs/${id}`).catch(() => null);
      if (cancelled) return;
      if (!specRes?.ok) { setFatalError('Could not load this spec.'); setLoading(false); return; }
      const specData = await specRes.json() as Spec;
      if (cancelled) return;

      if (specData.phase !== 'idea_capture') {
        router.replace(continueHref(specData));
        return;
      }
      setSpec(specData);

      const [groundingRes, krRes] = await Promise.all([
        fetch(`/api/specs/${id}/grounding`, { method: 'POST' }).catch(() => null),
        fetch(`/api/specs/${id}/linked-krs`).catch(() => null),
      ]);
      if (cancelled) return;

      if (groundingRes?.ok) setGrounding(await groundingRes.json() as Grounding);
      else setError('AI grounding unavailable — showing known facts only. You can still continue.');

      if (krRes?.ok) {
        const data = await krRes.json() as LinkedKrsData;
        setKrData(data);
        setLinkedIds(new Set(data.linkedKrIds));
      }

      setLoading(false);
    }

    void run();
    return () => { cancelled = true; };
  }, [id, router]);

  async function toggleKr(krId: string) {
    const next = new Set(linkedIds);
    if (next.has(krId)) next.delete(krId); else next.add(krId);
    setLinkedIds(next);
    setSavingKrs(true);
    await fetch(`/api/specs/${id}/linked-krs`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ linkedKrIds: [...next] }),
    });
    setSavingKrs(false);
  }

  async function createKr() {
    if (!newKrName.trim() || !newKrTarget || !newKrUnit.trim()) { setKrError('Fill in all fields.'); return; }
    const target = parseFloat(newKrTarget);
    if (isNaN(target) || target <= 0) { setKrError('Target must be a positive number.'); return; }
    setCreatingKr(true); setKrError('');
    try {
      const baselineSource = newKrBaselineSource.trim();
      const res = await fetch(`/api/specs/${id}/linked-krs`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: newKrName.trim(),
          target,
          unit: newKrUnit.trim(),
          current: 0,
          ...(baselineSource && {
            baselineSource,
            baselineMeasuredAt: new Date().toISOString(),
            baselineConfidence: 'medium',
          }),
        }),
      });
      if (!res.ok) throw new Error('Failed');
      const data = await res.json() as { krId: string; linkedKrIds: string[] };
      // Refresh KR list
      const fresh = await fetch(`/api/specs/${id}/linked-krs`).then(r => r.json()) as LinkedKrsData;
      setKrData(fresh);
      setLinkedIds(new Set(data.linkedKrIds));
      setNewKrName(''); setNewKrTarget(''); setNewKrUnit(''); setNewKrBaselineSource('');
      setShowCreateKr(false);
    } catch {
      setKrError('Failed to create KR. Try again.');
    } finally {
      setCreatingKr(false);
    }
  }

  async function continueToFoundation() {
    setContinuing(true);
    setError('');
    const res = await fetch(`/api/specs/${id}/advance-phase`, { method: 'POST' }).catch(() => null);
    if (!res?.ok) {
      setError('Could not continue — please try again.');
      setContinuing(false);
      return;
    }

    // Seed open questions as foundation challenge cards (fire-and-forget, non-blocking)
    const questions = grounding?.openQuestions.map(q => q.text).filter(Boolean) ?? [];
    if (questions.length > 0) {
      fetch(`/api/specs/${id}/seed-challenges`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questions }),
      }).catch(() => null);
    }

    router.push(`/specs/${id}/foundation`);
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto animate-pulse">
        <div className="h-8 bg-slate-200 rounded w-72 mb-2" />
        <div className="h-4 bg-slate-100 rounded w-96 mb-8" />
        <div className="space-y-3">
          <div className="h-24 bg-slate-100 rounded-xl" />
          <div className="h-24 bg-slate-100 rounded-xl" />
        </div>
      </div>
    );
  }

  if (fatalError) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
          <p className="text-red-700 font-semibold text-sm mb-1">{fatalError}</p>
          <p className="text-red-500 text-xs mb-4">It may have been archived, or you may not have access to it.</p>
          <Link href="/specs" className="text-sm font-semibold text-amber-600 hover:text-amber-700">← Back to My Specs</Link>
        </div>
      </div>
    );
  }

  const hasGroundingData = grounding && (grounding.facts.length > 0 || grounding.priorSpecsConsidered > 0);

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-slate-900">Here&apos;s what we know</h1>
      <p className="text-slate-500 text-sm mt-1 mb-6">
        Before filling in the structured foundation, review strategic context and tag the OKRs this idea will advance.
      </p>

      {spec?.ideaDescription && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-6">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide block mb-1">Your idea</span>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{spec.ideaDescription}</p>
        </div>
      )}

      {error && <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800 mb-5">{error}</div>}

      {/* ── OKR Tagging ── */}
      <section className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide">Tag OKRs</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Which key results will this spec directly advance?
              {savingKrs && <span className="ml-2 text-amber-500">Saving…</span>}
            </p>
          </div>
          <button
            onClick={() => { setShowCreateKr(v => !v); setKrError(''); }}
            className="text-xs font-semibold text-amber-600 hover:text-amber-700 border border-amber-200 hover:border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg px-3 py-1.5 transition-colors"
          >
            {showCreateKr ? 'Cancel' : '+ New OKR'}
          </button>
        </div>

        {/* Create new KR form */}
        {showCreateKr && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-3">
            <p className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-3">Create a new key result</p>
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Key result name (e.g. Reduce onboarding drop-off rate from 38% to 15%)"
                value={newKrName}
                onChange={e => setNewKrName(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:border-amber-400 focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  placeholder="Target value"
                  value={newKrTarget}
                  onChange={e => setNewKrTarget(e.target.value)}
                  className="w-36 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:border-amber-400 focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Unit (e.g. %, days, £k)"
                  value={newKrUnit}
                  onChange={e => setNewKrUnit(e.target.value)}
                  className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <input
                type="text"
                placeholder="Baseline source (optional — e.g. northgate-strategy.md)"
                value={newKrBaselineSource}
                onChange={e => setNewKrBaselineSource(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:border-amber-400 focus:outline-none"
              />
              {krError && <p className="text-xs text-red-500">{krError}</p>}
              <button
                onClick={createKr}
                disabled={creatingKr}
                className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold text-sm px-4 py-2 rounded-lg transition-colors"
              >
                {creatingKr ? 'Creating…' : 'Create & link KR'}
              </button>
            </div>
          </div>
        )}

        {/* Existing KRs */}
        {krData && krData.keyResults.length > 0 ? (
          <div className="space-y-2">
            {krData.keyResults.map(kr => {
              const isLinked = linkedIds.has(kr.id);
              return (
                <button
                  key={kr.id}
                  onClick={() => toggleKr(kr.id)}
                  className={`w-full text-left rounded-xl border px-4 py-3 transition-all ${
                    isLinked
                      ? 'bg-blue-50 border-blue-300 ring-2 ring-blue-200'
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                      isLinked ? 'bg-blue-500 border-blue-500 text-white' : 'border-slate-300'
                    }`}>
                      {isLinked && <span className="text-[10px] font-bold">✓</span>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-semibold leading-snug ${isLinked ? 'text-blue-900' : 'text-slate-700'}`}>
                        {kr.name}
                      </p>
                      <KrProgress current={kr.current} target={kr.target} unit={kr.unit} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-5 text-center">
            <p className="text-sm text-slate-500">No key results defined for this domain yet.</p>
            <p className="text-xs text-slate-400 mt-1">Create one above, or add OKRs via the OKR Map.</p>
          </div>
        )}

        {linkedIds.size > 0 && (
          <p className="text-xs text-blue-600 font-semibold mt-2">
            {linkedIds.size} OKR{linkedIds.size !== 1 ? 's' : ''} tagged ✓
          </p>
        )}
      </section>

      {/* ── Grounding context ── */}
      {grounding && !grounding.llmAvailable && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-500 mb-4">
          AI synthesis unavailable — showing known facts only.
        </div>
      )}

      {grounding && !hasGroundingData && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-center mb-6">
          <p className="text-sm text-slate-600">No prior specs or strategic data found for this domain yet — you&apos;re the first here.</p>
        </div>
      )}

      {grounding && grounding.facts.length > 0 && (
        <section className="mb-5">
          <h2 className="text-sm font-bold text-green-700 uppercase tracking-wide mb-2">What we already know</h2>
          <div className="space-y-2">
            {grounding.facts.map((f, i) => (
              <div key={i} className="bg-green-50 border border-green-200 rounded-lg p-3">
                <p className="text-sm text-slate-700 leading-relaxed">{f.text}</p>
                <span className="text-[10px] font-semibold text-green-600 uppercase tracking-wide">{f.sourceLabel || SOURCE_LABELS[f.sourceType]}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {grounding && grounding.impactMap.length > 0 && (
        <section className="mb-5">
          <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wide mb-1">What this idea touches — impact map</h2>
          <p className="text-xs text-slate-400 mb-3">
            Crucible maps your idea onto the current state it knows. ⚠ OPEN rows become blocking challenges — resolve them before publish.
          </p>
          {Object.keys(IMPACT_KIND_LABELS).map(kind => {
            const rows = grounding.impactMap.filter(r => r.kind === kind);
            if (rows.length === 0) return null;
            return (
              <div key={kind} className="mb-3">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">{IMPACT_KIND_LABELS[kind]}</p>
                <div className="space-y-2">
                  {rows.map(row => {
                    const badge = DELTA_BADGE[row.deltaType];
                    return (
                      <div key={row.stableKey} className="bg-white border border-slate-200 rounded-lg p-3 flex items-start gap-3">
                        <span className={`w-24 text-center font-bold text-xs rounded px-1.5 py-0.5 flex-shrink-0 mt-0.5 ${badge?.color ?? ''}`}>
                          {badge?.label ?? row.deltaType}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm text-slate-700 leading-snug">
                            <span className="font-mono text-xs font-bold text-slate-500 mr-1.5">{row.stableKey}</span>
                            {row.summary}
                          </p>
                          {row.note && <p className="text-xs text-slate-400 mt-1">{row.note}</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {grounding && grounding.gaps.length > 0 && (
        <section className="mb-5">
          <h2 className="text-sm font-bold text-amber-700 uppercase tracking-wide mb-2">What we don&apos;t know yet</h2>
          <div className="space-y-2">
            {grounding.gaps.map((g, i) => (
              <div key={i} className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-sm text-slate-700 leading-relaxed">{g.text}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-amber-600 mt-2">
            Use these to guide what you write in your Foundation Input dimensions.
          </p>
        </section>
      )}

      {grounding && grounding.openQuestions.length > 0 && (
        <section className="mb-6">
          <h2 className="text-sm font-bold text-slate-600 uppercase tracking-wide mb-2">Questions to resolve</h2>
          <div className="space-y-2">
            {grounding.openQuestions.map((q, i) => (
              <div key={i} className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <p className="text-sm text-slate-700 leading-relaxed">{q.text}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-2">
            These will become challenge cards in your first session — you&apos;ll address each one before advancing.
          </p>
        </section>
      )}

      <button
        onClick={() => void continueToFoundation()}
        disabled={continuing}
        className="w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors"
      >
        {continuing ? 'Continuing…' : 'Continue to Foundation Input →'}
      </button>
    </div>
  );
}
