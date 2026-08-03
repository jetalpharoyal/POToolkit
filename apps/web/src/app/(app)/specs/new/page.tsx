'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { Route } from 'next';

const SPEC_TYPES = [
  { value: 'feature',     label: 'Full Feature',  description: 'New capability or major change — 12-phase review with full challenge sessions' },
  { value: 'enhancement', label: 'Enhancement',   description: 'Scoped improvement within an existing feature — 7 phases, 4 dimensions' },
  { value: 'bug_fix',     label: 'Bug Fix',        description: 'Defect resolution — 5 phases, 3 dimensions focused on root cause and fix' },
] as const;

const INDUSTRIES = [
  { value: 'generic_saas', label: 'Generic SaaS' },
  { value: 'banking',      label: 'Banking' },
  { value: 'insurance',    label: 'Insurance' },
] as const;

type TeamModule = { id: string; name: string; domainNodeId: string };
type UserTeam   = { id: string; name: string; role: string; modules: TeamModule[] };
type Domain     = { id: string; name: string; objectiveText: string };
type KR         = { id: string; name: string; unit: string | null; current: number | null; target: number | null };

export default function NewSpecPage() {
  const router = useRouter();

  // ── Data ──────────────────────────────────────────────────────────────────
  const [userTeams,  setUserTeams]  = useState<UserTeam[]>([]);
  const [domains,    setDomains]    = useState<Domain[]>([]);
  const [domainKrs,  setDomainKrs]  = useState<KR[]>([]);
  const [loading,    setLoading]    = useState(false);
  const [initDone,   setInitDone]   = useState(false);

  // ── Form state ────────────────────────────────────────────────────────────
  const [specName,    setSpecName]    = useState('');
  const [problem,     setProblem]     = useState('');
  const [moduleId,    setModuleId]    = useState('');
  const [domainId,    setDomainId]    = useState('');
  const [linkedKrId,  setLinkedKrId]  = useState('');
  const [specType,    setSpecType]    = useState<'feature' | 'enhancement' | 'bug_fix'>('feature');
  const [industry,    setIndustry]    = useState<'generic_saas' | 'banking' | 'insurance'>('generic_saas');
  const [error,       setError]       = useState('');

  const playbook = specType === 'feature' ? industry : specType;

  // ── Derived ───────────────────────────────────────────────────────────────
  const allModules = userTeams.flatMap(t => t.modules.map(m => ({ ...m, teamName: t.name })));
  const selectedModule = allModules.find(m => m.id === moduleId);
  const selectedDomain = domains.find(d => d.id === domainId);

  // ── Init: load user's teams + all domains in parallel ─────────────────────
  useEffect(() => {
    Promise.all([
      fetch('/api/teams?mine=true').then(r => r.json()),
      fetch('/api/strategy-objects?level=domain').then(r => r.json()),
    ]).then(async ([teamsData, domainsData]) => {
      const domainList: Domain[] = Array.isArray(domainsData) ? domainsData : [];
      setDomains(domainList);

      if (!Array.isArray(teamsData) || teamsData.length === 0) {
        setInitDone(true);
        return;
      }

      // Fetch full team detail (includes modules with domainNodeId) for each team
      const teamDetails: UserTeam[] = await Promise.all(
        teamsData.map((t: { id: string; name: string }) =>
          fetch(`/api/teams/${t.id}`)
            .then(r => r.json())
            .then((d: { modules?: TeamModule[]; members?: { userId: string; role: string }[] }) => ({
              id: t.id,
              name: t.name,
              role: d.members?.find((m: { userId: string; role: string }) => m.role === 'lead') ? 'lead' : 'member',
              modules: (d.modules ?? []).map((m: TeamModule) => ({ id: m.id, name: m.name, domainNodeId: m.domainNodeId })),
            }))
        )
      );

      setUserTeams(teamDetails);

      // Pre-select first lead team's first module
      const leadTeam = teamDetails.find(t => t.role === 'lead') ?? teamDetails[0];
      const firstModule = leadTeam?.modules[0];
      if (firstModule) {
        setModuleId(firstModule.id);
        setDomainId(firstModule.domainNodeId);
      } else if (domainList[0]) {
        setDomainId(domainList[0].id);
      }
    }).catch(() => setError('Failed to load your context.')).finally(() => setInitDone(true));
  }, []);

  // ── When module changes → update domain ──────────────────────────────────
  useEffect(() => {
    if (!moduleId) return;
    const mod = allModules.find(m => m.id === moduleId);
    if (mod && mod.domainNodeId !== domainId) {
      setDomainId(mod.domainNodeId);
      setLinkedKrId('');
    }
  }, [moduleId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── When domain changes → load KRs ────────────────────────────────────────
  useEffect(() => {
    if (!domainId) { setDomainKrs([]); return; }
    setLinkedKrId('');
    fetch(`/api/strategy-objects/${domainId}/key-results`)
      .then(r => r.json())
      .then((krs: unknown) => setDomainKrs(Array.isArray(krs) ? krs : []))
      .catch(() => setDomainKrs([]));
  }, [domainId]);

  // ── Submit ─────────────────────────────────────────────────────────────────
  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    const name = specName.trim() || problem.trim().substring(0, 80);
    if (!name) { setError('Describe the problem first.'); return; }
    if (!domainId) { setError('A domain is required.'); return; }
    setLoading(true);
    try {
      const res = await fetch('/api/specs', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, domainStrategyObjectId: domainId, playbook, ideaDescription: problem.trim() }),
      });
      if (!res.ok) {
        const e2 = await res.json() as { message?: string };
        setError(e2.message ?? 'Failed to create spec');
        setLoading(false);
        return;
      }
      const { specId } = await res.json() as { specId: string };

      // Auto-assign to selected module if one was chosen
      if (moduleId) {
        await fetch(`/api/specs/${specId}/teams`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ moduleId, role: 'owner' }),
        }).catch(() => {/* non-fatal — can assign later */});
      }

      router.push(`/specs/${specId}/idea`);
    } catch {
      setError('Something went wrong. Is the server running?');
      setLoading(false);
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  function krHealthPct(kr: KR): number {
    if (!kr.target || kr.target <= 0) return 0;
    return Math.min(100, Math.round(((kr.current ?? 0) / kr.target) * 100));
  }

  const canSubmit = problem.trim().length > 0 && !!domainId && !loading && initDone;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">Start a new spec</h1>
        <p className="text-slate-500 text-sm">
          A spec in Crucible is a proposed solution to an OKR gap — not a blank-slate idea.
          Ground it in context before describing the problem.
        </p>
      </div>

      <form onSubmit={handleStart} className="space-y-4">

        {/* ── Context panel ──────────────────────────────────────────────── */}
        {!initDone ? (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
            <div className="h-4 bg-amber-200 rounded animate-pulse w-1/3 mb-3" />
            <div className="h-3 bg-amber-100 rounded animate-pulse w-full mb-2" />
            <div className="h-3 bg-amber-100 rounded animate-pulse w-4/5" />
          </div>
        ) : selectedDomain ? (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-amber-400">◎</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">
                {selectedDomain.name}
              </span>
              {selectedModule && (
                <>
                  <span className="text-amber-200">/</span>
                  <span className="text-[10px] text-amber-600 font-semibold">{selectedModule.name}</span>
                </>
              )}
            </div>
            <p className="text-sm font-semibold text-slate-800 leading-snug mb-4">
              {selectedDomain.objectiveText}
            </p>
            {domainKrs.length > 0 && (
              <div className="space-y-2">
                {domainKrs.map(kr => {
                  const pct = krHealthPct(kr);
                  const color = pct >= 70 ? 'bg-green-400' : pct >= 40 ? 'bg-amber-400' : 'bg-red-400';
                  return (
                    <div key={kr.id} className="flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-xs text-slate-600 truncate">{kr.name}</span>
                          <span className="text-xs tabular-nums text-slate-500 flex-shrink-0 ml-2">
                            {kr.current ?? 0} → {kr.target ?? '?'}{kr.unit ? ` ${kr.unit}` : ''}
                          </span>
                        </div>
                        <div className="bg-amber-100 rounded-full h-1.5">
                          <div className={`h-1.5 rounded-full ${color}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                      <span className="text-xs font-bold tabular-nums w-8 text-right flex-shrink-0 text-slate-600">
                        {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-5 text-center">
            <p className="text-xs text-slate-400">Select a module below to load your domain context.</p>
          </div>
        )}

        {/* ── Module (drives domain) ─────────────────────────────────────── */}
        <div className="bg-white rounded-xl border border-slate-100 p-5">
          <label className="block text-sm font-semibold text-slate-700 mb-1">Which module does this belong to?</label>
          <p className="text-xs text-slate-400 mb-3">Selects the domain and team responsible for this spec.</p>
          {!initDone ? (
            <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
          ) : allModules.length === 0 ? (
            <div>
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
                You&apos;re not in any team yet. Choose a domain manually below, or{' '}
                <a href="/teams" className="underline">join a team first</a>.
              </p>
              <select
                value={domainId}
                onChange={e => setDomainId(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none bg-white"
              >
                <option value="">Select a domain…</option>
                {domains.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          ) : (
            <select
              value={moduleId}
              onChange={e => setModuleId(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none bg-white"
            >
              <option value="">No module assigned</option>
              {userTeams.map(team => (
                <optgroup key={team.id} label={team.name}>
                  {team.modules.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          )}
        </div>

        {/* ── Problem statement ─────────────────────────────────────────── */}
        <div className="bg-white rounded-xl border border-slate-100 p-5">
          <label className="block text-sm font-semibold text-slate-700 mb-1">What problem are you solving?</label>
          <p className="text-xs text-slate-400 mb-3">
            Frame it against the objective above — what gap, friction, or shortfall needs addressing?
          </p>
          <textarea
            value={problem}
            onChange={e => setProblem(e.target.value)}
            className="w-full border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none"
            rows={5}
            maxLength={4000}
            placeholder="e.g. 62% of SME applicants abandon the onboarding flow at the Companies House verification step. The current manual cross-check takes 2–3 days and applicants don't know where they stand..."
            autoFocus
          />
          <div className="text-xs text-slate-400 mt-1">{problem.length} characters</div>
        </div>

        {/* ── Spec name (optional override) ──────────────────────────────── */}
        <div className="bg-white rounded-xl border border-slate-100 p-5">
          <label className="block text-sm font-semibold text-slate-700 mb-1">
            Spec name <span className="font-normal text-slate-400">(optional — defaults to first line of problem)</span>
          </label>
          <input
            type="text"
            value={specName}
            onChange={e => setSpecName(e.target.value)}
            maxLength={200}
            className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
            placeholder={problem.trim().substring(0, 80) || 'e.g. SME KYC Automation'}
          />
        </div>

        {/* ── KR alignment ──────────────────────────────────────────────── */}
        {domainKrs.length > 0 && (
          <div className="bg-white rounded-xl border border-slate-100 p-5">
            <label className="block text-sm font-semibold text-slate-700 mb-1">Which Key Result does this most directly advance?</label>
            <p className="text-xs text-slate-400 mb-3">Optional now — required before this spec can generate a change package that moves to design.</p>
            <div className="space-y-2">
              <label className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${linkedKrId === '' ? 'border-slate-300 bg-slate-50' : 'border-slate-200 hover:border-slate-300'}`}>
                <input
                  type="radio"
                  name="linkedKrId"
                  value=""
                  checked={linkedKrId === ''}
                  onChange={() => setLinkedKrId('')}
                  className="mt-0.5 accent-amber-500"
                />
                <span className="text-sm text-slate-500 italic">Not linked yet — set when creating a change package</span>
              </label>
              {domainKrs.map(kr => {
                const pct = krHealthPct(kr);
                const color = pct >= 70 ? 'bg-green-400' : pct >= 40 ? 'bg-amber-400' : 'bg-red-400';
                return (
                  <label key={kr.id} className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${linkedKrId === kr.id ? 'border-amber-400 bg-amber-50' : 'border-slate-200 hover:border-slate-300'}`}>
                    <input
                      type="radio"
                      name="linkedKrId"
                      value={kr.id}
                      checked={linkedKrId === kr.id}
                      onChange={() => setLinkedKrId(kr.id)}
                      className="mt-1 accent-amber-500 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-slate-900 mb-1">{kr.name}</div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-slate-100 rounded-full h-1.5">
                          <div className={`h-1.5 rounded-full ${color}`} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs tabular-nums text-slate-500 flex-shrink-0">
                          {kr.current ?? 0} → {kr.target ?? '?'}{kr.unit ? ` ${kr.unit}` : ''} · {pct}%
                        </span>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Spec type ─────────────────────────────────────────────────── */}
        <div className="bg-white rounded-xl border border-slate-100 p-5">
          <label className="block text-sm font-semibold text-slate-700 mb-1">What kind of change is this?</label>
          <p className="text-xs text-slate-400 mb-3">Controls the review depth — lighter types skip phases that don&apos;t apply.</p>
          <div className="space-y-2">
            {SPEC_TYPES.map(t => (
              <label key={t.value} className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${specType === t.value ? 'border-amber-400 bg-amber-50' : 'border-slate-200 hover:border-slate-300'}`}>
                <input
                  type="radio"
                  name="specType"
                  value={t.value}
                  checked={specType === t.value}
                  onChange={() => setSpecType(t.value)}
                  className="mt-0.5 accent-amber-500 flex-shrink-0"
                />
                <div>
                  <div className="text-sm font-semibold text-slate-800">{t.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{t.description}</div>
                </div>
              </label>
            ))}
          </div>

          {specType === 'feature' && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Industry context</p>
              <div className="flex gap-2">
                {INDUSTRIES.map(ind => (
                  <label key={ind.value} className={`flex-1 flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors text-sm font-medium ${industry === ind.value ? 'border-amber-400 bg-amber-50 text-slate-900' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>
                    <input
                      type="radio"
                      name="industry"
                      value={ind.value}
                      checked={industry === ind.value}
                      onChange={() => setIndustry(ind.value)}
                      className="accent-amber-500"
                    />
                    {ind.label}
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{error}</div>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-colors"
        >
          {loading ? 'Creating spec…' : 'Begin spec →'}
        </button>

        {!loading && (
          <p className="text-center text-xs text-slate-400">
            {specType === 'bug_fix'
              ? 'Next: Crucible will show domain context, then you\'ll fill in 3 dimensions (root cause, fix scope, trigger) before a focused red-team review.'
              : specType === 'enhancement'
                ? 'Next: Crucible will show domain context, then you\'ll fill in 4 dimensions before a 7-phase review.'
                : 'Next: Crucible will show what it already knows about this domain, then you\'ll fill in structured dimensions that give the challenge engine the context it needs.'}
          </p>
        )}

        <p className="text-center text-xs text-slate-400">
          Have a big PRD instead?{' '}
          <Link href={'/initiatives?new=1' as Route} className="text-amber-600 hover:text-amber-700 font-semibold">
            Plan it as an initiative →
          </Link>
        </p>

      </form>
    </div>
  );
}
