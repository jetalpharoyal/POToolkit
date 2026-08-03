'use client';
import { useState, use } from 'react';
import useSWR, { mutate as globalMutate } from 'swr';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fetcher } from '@/lib/api-client';
import ChallengesPanel from '../_components/ChallengesPanel';

type RedTeamStatus = {
  specVersionId: string | null;
  ran: boolean;
  redTeamPassed?: boolean | null;
  foundationChanged?: boolean;
  findings: Array<{ id: string; isBlocking: boolean; status: string }>;
};

export default function RedTeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data, mutate, isLoading } = useSWR<RedTeamStatus>(`/api/specs/${id}/red-team`, fetcher);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState('');
  const [synthesizing, setSynthesizing] = useState(false);
  const [synthError, setSynthError] = useState('');

  async function synthesize() {
    setSynthesizing(true);
    setSynthError('');
    const res = await fetch(`/api/specs/${id}/synthesize`, { method: 'POST' });
    if (!res.ok && res.status !== 409) {
      const body = await res.json().catch(() => ({})) as Record<string, unknown>;
      setSynthError(String(body['message'] ?? 'Synthesis failed'));
    }
    setSynthesizing(false);
    mutate();
  }

  async function runRedTeam() {
    setRunning(true);
    setRunError('');
    const res = await fetch(`/api/specs/${id}/red-team`, { method: 'POST' });
    if (!res.ok) {
      const body = await res.json().catch(() => ({})) as Record<string, unknown>;
      setRunError(String(body['message'] ?? 'Red-team failed'));
    }
    setRunning(false);
    mutate();
  }

  const openBlocking = (data?.findings ?? []).filter(f => f.isBlocking && f.status === 'open').length;
  const canPublish = data?.ran && openBlocking === 0;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
          <Link href="/specs" className="hover:text-slate-600">Specs</Link>
          <span>/</span>
          <Link href={`/specs/${id}/foundation`} className="hover:text-slate-600">Foundation</Link>
          <span>/</span>
          <span className="text-slate-600">Red Team</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-900 mt-1">Red-Team Review</h1>
        <p className="text-slate-500 text-sm mt-1">8-dimension expert review — PO quality checks (strategic, journey, assumptions), PE quality checks (feasibility, data model, AC precision), cross-layer consistency</p>
      </div>

      {/* Status bar */}
      {isLoading ? (
        <div className="bg-white rounded-xl border border-slate-100 p-4 animate-pulse h-16" />
      ) : (
        <div className="bg-white rounded-xl border border-slate-100 p-4 flex items-center gap-4 flex-wrap">
          {!data?.specVersionId && (
            <div className="flex-1">
              <p className="text-sm text-slate-600 mb-2">No spec version yet. Generate the spec artifact first.</p>
              {synthError && <p className="text-xs text-red-600 mb-2">{synthError}</p>}
              <button
                onClick={synthesize}
                disabled={synthesizing}
                className="text-sm bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold px-4 py-2 rounded-lg transition-colors"
              >
                {synthesizing ? 'Synthesizing…' : 'Generate spec artifact'}
              </button>
            </div>
          )}

          {data?.specVersionId && !data.ran && (
            <div className="flex-1">
              <p className="text-sm text-slate-600 mb-2">Spec artifact ready. Run the expert PO + PE review — 8 parallel checks across all layers.</p>
              {runError && <p className="text-xs text-red-600 mb-2">{runError}</p>}
              <button
                onClick={runRedTeam}
                disabled={running}
                className="text-sm bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold px-4 py-2 rounded-lg transition-colors"
              >
                {running ? 'Running checks…' : 'Run red-team review'}
              </button>
            </div>
          )}

          {data?.ran && (
            <>
              <div className="flex items-center gap-2">
                <span className={`w-3 h-3 rounded-full ${openBlocking === 0 ? 'bg-green-500' : 'bg-red-500'}`} />
                <span className="text-sm font-semibold text-slate-900">
                  {openBlocking === 0 ? 'No blocking challenges' : `${openBlocking} blocking challenge${openBlocking > 1 ? 's' : ''}`}
                </span>
              </div>
              {data.foundationChanged && (
                <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-0.5">
                  Foundation changed — re-run recommended
                </span>
              )}
              {runError && <span className="text-xs text-red-600">{runError}</span>}
              <button
                onClick={runRedTeam}
                disabled={running}
                className="ml-auto text-xs border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-600 px-3 py-1.5 rounded-lg transition-colors"
              >
                {running ? 'Running…' : 'Re-run'}
              </button>
            </>
          )}
        </div>
      )}

      {/* Unified challenge panel — shows all challenges for this spec */}
      <ChallengesPanel specId={id} />

      {/* Publish CTA */}
      {canPublish && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-5 flex items-center justify-between">
          <div>
            <p className="font-semibold text-green-800">Ready to publish</p>
            <p className="text-sm text-green-700 mt-0.5">No blocking challenges remain. Complete the publish checklist.</p>
          </div>
          <button
            onClick={async () => {
              await fetch(`/api/specs/${id}/advance-phase`, { method: 'POST' });
              await globalMutate(`/api/specs/${id}/progress`);
              router.push(`/specs/${id}/publish`);
            }}
            className="bg-green-600 hover:bg-green-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors"
          >
            Proceed to Publish →
          </button>
        </div>
      )}
    </div>
  );
}
