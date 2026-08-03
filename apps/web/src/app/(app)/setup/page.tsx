'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { postJson } from '@/lib/api-client';

// ── Types ─────────────────────────────────────────────────────────────────────

type Step = 1 | 2 | 3 | 'done';

type SetupResult = {
  domainName: string;
  krName: string;
  teamName: string;
  moduleName: string;
  domainId: string;
  specId?: string;
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function oneYearOut(): string {
  return new Date(Date.now() + 365 * 24 * 3_600_000).toISOString();
}

// ── Step indicator ─────────────────────────────────────────────────────────────

function StepDots({ step }: { step: Step }) {
  const current = step === 'done' ? 4 : (step as number);
  return (
    <div className="flex items-center gap-2 mb-8">
      {[1, 2, 3].map(n => (
        <div key={n} className="flex items-center gap-2">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
            n < current ? 'bg-amber-500 text-white' :
            n === current ? 'bg-amber-500 text-white ring-4 ring-amber-100' :
            'bg-slate-100 text-slate-400'
          }`}>{n < current ? '✓' : n}</div>
          {n < 3 && <div className={`h-px w-8 ${n < current ? 'bg-amber-400' : 'bg-slate-200'}`} />}
        </div>
      ))}
      <span className="text-xs text-slate-400 ml-2">
        {step === 'done' ? 'Complete' : `Step ${step} of 3`}
      </span>
    </div>
  );
}

// ── Field component ────────────────────────────────────────────────────────────

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-semibold text-slate-700 mb-1">{label}</label>
      {hint && <p className="text-xs text-slate-400 mb-2">{hint}</p>}
      {children}
    </div>
  );
}

const inputCls = 'w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none';

// ── Main component ─────────────────────────────────────────────────────────────

export default function SetupPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SetupResult | null>(null);

  // Step 1 fields
  const [companyName,    setCompanyName]    = useState('');
  const [domainName,     setDomainName]     = useState('');
  const [domainObjective,setDomainObjective]= useState('');
  const [krName,         setKrName]         = useState('');
  const [krTarget,       setKrTarget]       = useState('');
  const [krUnit,         setKrUnit]         = useState('%');

  // Step 2 fields
  const [teamName, setTeamName] = useState('');

  // Step 3 fields — defaults to domain name once known
  const [moduleName, setModuleName] = useState('');

  // ── Step 1: create OKR hierarchy ──────────────────────────────────────────

  async function submitStep1(e: React.FormEvent) {
    e.preventDefault();
    if (!companyName.trim() || !domainName.trim() || domainObjective.trim().length < 10 || !krName.trim() || !krTarget.trim()) {
      setError('Fill in all fields. Objective must be at least 10 characters.');
      return;
    }
    const target = parseFloat(krTarget);
    if (isNaN(target) || target <= 0) { setError('KR target must be a positive number.'); return; }

    setSaving(true); setError('');
    try {
      const validUntil = oneYearOut();
      const scaffoldMetric = [{ name: 'Metric', target: 100, unit: '%' }];

      // Scaffold enterprise → portfolio → product, then the user's domain
      const { id: entId }  = await postJson('/api/strategy-objects', { name: companyName, objectiveText: `Enterprise strategy for ${companyName}`, level: 'enterprise', metrics: scaffoldMetric, validUntil });
      const { id: portId } = await postJson('/api/strategy-objects', { name: `${companyName} — Digital`, objectiveText: `Digital product portfolio for ${companyName}`, level: 'portfolio', parentNodeId: entId, metrics: scaffoldMetric, validUntil });
      const { id: prodId } = await postJson('/api/strategy-objects', { name: `${domainName} Platform`, objectiveText: `Product platform for the ${domainName} domain`, level: 'product', parentNodeId: portId, metrics: scaffoldMetric, validUntil });
      const { id: domainId } = await postJson('/api/strategy-objects', { name: domainName, objectiveText: domainObjective.trim(), level: 'domain', parentNodeId: prodId, metrics: [{ name: krName.trim(), target, unit: krUnit.trim() || '%' }], validUntil });

      setResult({ domainName: domainName.trim(), krName: krName.trim(), teamName: '', moduleName: '', domainId });
      setModuleName(domainName.trim());
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create OKR structure.');
    } finally {
      setSaving(false);
    }
  }

  // ── Step 2: create team ────────────────────────────────────────────────────

  async function submitStep2(e: React.FormEvent) {
    e.preventDefault();
    if (!teamName.trim()) { setError('Enter a team name.'); return; }
    setSaving(true); setError('');
    try {
      const { id: teamId } = await postJson('/api/teams', { name: teamName.trim() });
      setResult(r => r ? { ...r, teamName: teamName.trim(), _teamId: teamId } as SetupResult & { _teamId: string } : null);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create team.');
    } finally {
      setSaving(false);
    }
  }

  // ── Step 3: create module ──────────────────────────────────────────────────

  async function submitStep3(e: React.FormEvent) {
    e.preventDefault();
    if (!moduleName.trim()) { setError('Enter a module name.'); return; }
    const r = result as (SetupResult & { _teamId?: string }) | null;
    if (!r?.domainId || !r?._teamId) { setError('Setup state lost — please refresh and start again.'); return; }
    setSaving(true); setError('');
    try {
      await postJson('/api/modules', { name: moduleName.trim(), domainNodeId: r.domainId, teamId: r._teamId });
      setResult(prev => prev ? { ...prev, moduleName: moduleName.trim() } : null);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create module.');
    } finally {
      setSaving(false);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="max-w-lg mx-auto py-4">

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">Set up your workspace</h1>
        <p className="text-sm text-slate-500">
          Crucible needs three things before you can start speccing: your OKR context, your team, and your first module.
        </p>
      </div>

      <StepDots step={step} />

      {/* ── Step 1 ──────────────────────────────────────────────────────── */}
      {step === 1 && (
        <form onSubmit={submitStep1} className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-100 p-5 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-600 mb-1">OKR context</div>

            <Field label="Company or organisation name" hint="Used to scaffold the strategy hierarchy above your domain.">
              <input className={inputCls} value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder="e.g. Meridian Bank" autoFocus />
            </Field>

            <Field label="Domain" hint="The capability area you'll be speccing — maps to the lowest level of your OKR hierarchy.">
              <input className={inputCls} value={domainName} onChange={e => setDomainName(e.target.value)} placeholder="e.g. SME Onboarding, Payments, Identity" />
            </Field>

            <Field label="Objective" hint="What is this domain trying to achieve? Be specific — include a target state and a timeframe.">
              <textarea
                className={`${inputCls} resize-none`}
                rows={3}
                value={domainObjective}
                onChange={e => setDomainObjective(e.target.value)}
                placeholder="e.g. Increase digital onboarding completion rate from 62% to 85% for SMEs by Q2 2026 with no increase in fraud charge-offs."
              />
              {domainObjective.length > 0 && domainObjective.length < 10 && (
                <p className="text-[10px] text-red-500 mt-1">At least 10 characters required.</p>
              )}
            </Field>

            <Field label="First Key Result" hint="The primary metric this domain is measured on.">
              <div className="flex gap-2">
                <input className={`${inputCls} flex-1`} value={krName} onChange={e => setKrName(e.target.value)} placeholder="e.g. Onboarding completion rate" />
              </div>
              <div className="flex gap-2 mt-2">
                <div className="flex-1">
                  <input className={inputCls} type="number" min="0" value={krTarget} onChange={e => setKrTarget(e.target.value)} placeholder="Target (e.g. 85)" />
                </div>
                <div className="w-24">
                  <input className={inputCls} value={krUnit} onChange={e => setKrUnit(e.target.value)} placeholder="Unit (e.g. %)" />
                </div>
              </div>
            </Field>
          </div>

          {error && <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{error}</div>}

          <button type="submit" disabled={saving} className="w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors">
            {saving ? 'Creating OKR structure…' : 'Next: Create your team →'}
          </button>
        </form>
      )}

      {/* ── Step 2 ──────────────────────────────────────────────────────── */}
      {step === 2 && (
        <form onSubmit={submitStep2} className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-100 p-5 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-600 mb-1">Your team</div>

            {result && (
              <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 text-xs text-slate-600">
                ✓ <span className="font-semibold">{result.domainName}</span> domain created with KR: <span className="font-semibold">{result.krName}</span>
              </div>
            )}

            <Field label="Team name" hint="The team responsible for this domain. You'll be added as lead.">
              <input className={inputCls} value={teamName} onChange={e => setTeamName(e.target.value)} placeholder="e.g. SME Product Team, Identity Squad" autoFocus />
            </Field>
          </div>

          {error && <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{error}</div>}

          <div className="flex gap-3">
            <button type="button" onClick={() => { setStep(1); setError(''); }} className="flex-shrink-0 text-sm text-slate-500 hover:text-slate-700 px-4 py-3">
              ← Back
            </button>
            <button type="submit" disabled={saving} className="flex-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors">
              {saving ? 'Creating team…' : 'Next: Add your first module →'}
            </button>
          </div>
        </form>
      )}

      {/* ── Step 3 ──────────────────────────────────────────────────────── */}
      {step === 3 && (
        <form onSubmit={submitStep3} className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-100 p-5 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-600 mb-1">First module</div>

            {result && (
              <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 text-xs text-slate-600 space-y-0.5">
                <div>✓ Domain: <span className="font-semibold">{result.domainName}</span></div>
                <div>✓ Team: <span className="font-semibold">{result.teamName}</span></div>
              </div>
            )}

            <Field
              label="Module name"
              hint="A module is a named capability area within your domain — the stable unit of team ownership. You can add more later."
            >
              <input
                className={inputCls}
                value={moduleName}
                onChange={e => setModuleName(e.target.value)}
                placeholder={result?.domainName ?? 'e.g. Application Journey, KYC & Identity'}
                autoFocus
              />
            </Field>
          </div>

          {error && <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{error}</div>}

          <div className="flex gap-3">
            <button type="button" onClick={() => { setStep(2); setError(''); }} className="flex-shrink-0 text-sm text-slate-500 hover:text-slate-700 px-4 py-3">
              ← Back
            </button>
            <button type="submit" disabled={saving} className="flex-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors">
              {saving ? 'Creating module…' : 'Finish setup →'}
            </button>
          </div>
        </form>
      )}

      {/* ── Done ────────────────────────────────────────────────────────── */}
      {step === 'done' && result && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-100 p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-green-600 text-lg font-bold">✓</div>
              <div>
                <div className="font-bold text-slate-900">Workspace ready</div>
                <div className="text-xs text-slate-400">You can start speccing now.</div>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-start gap-3 p-3 bg-amber-50 rounded-lg">
                <span className="text-amber-400 mt-0.5">◎</span>
                <div>
                  <div className="font-semibold text-slate-800">{result.domainName}</div>
                  <div className="text-xs text-slate-500">KR: {result.krName}</div>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg">
                <span className="text-slate-400 mt-0.5">◈</span>
                <div>
                  <div className="font-semibold text-slate-800">{result.teamName}</div>
                  <div className="text-xs text-slate-500">Module: {result.moduleName}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => router.push('/dashboard')}
              className="bg-white border border-slate-200 hover:border-slate-300 text-slate-700 font-semibold py-3 rounded-xl text-sm transition-colors"
            >
              Go to dashboard
            </button>
            <button
              onClick={() => router.push('/specs/new')}
              className="bg-amber-500 hover:bg-amber-600 text-white font-semibold py-3 rounded-xl text-sm transition-colors"
            >
              Create first spec →
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
