import { cookies } from 'next/headers';
import Link from 'next/link';
import { PHASE_LABELS, PHASE_COLORS as PHASE_BADGE, phaseProgress, continueHref } from '@/lib/phases';

type Session = {
  id: string;
  specId: string;
  specName: string;
  phase: string;
  status: string;
  decisionsCount: number;
  openAssumptionsCount: number;
  updatedAt: string;
};

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

async function getSessions(): Promise<Session[]> {
  const base = process.env['NEXT_PUBLIC_APP_URL'] ?? 'http://localhost:3000';
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.getAll().map(c => `${c.name}=${c.value}`).join('; ');
  const res = await fetch(`${base}/api/sessions`, { cache: 'no-store', headers: { Cookie: cookieHeader } });
  if (!res.ok) return [];
  const data = await res.json() as { sessions: Session[] };
  return data.sessions ?? [];
}

export default async function SessionsPage() {
  const sessions = await getSessions();

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Active sessions</h1>
          <p className="text-slate-500 text-sm mt-1">Elicitation sessions in progress for your specs.</p>
        </div>
        <Link href="/specs/new" className="bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors">
          + New spec
        </Link>
      </div>

      {sessions.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center">
          <p className="text-slate-500 text-sm mb-3">No active sessions. Start a new spec to begin.</p>
          <Link href="/specs/new" className="text-amber-600 hover:underline text-sm font-semibold">
            Start a spec →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map(s => {
            const pct = phaseProgress(s.phase);
            return (
              <div key={s.id} className="bg-white rounded-xl border border-slate-100 p-5 flex items-center gap-5">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">{s.specName}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold flex-shrink-0 ${PHASE_BADGE[s.phase] ?? 'bg-slate-100 text-slate-600'}`}>
                      {PHASE_LABELS[s.phase] ?? s.phase}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mb-2">
                    <div className="flex-1 bg-slate-100 rounded-full h-1.5">
                      <div className="h-1.5 rounded-full bg-amber-400 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-xs text-slate-400 w-8 text-right flex-shrink-0">{pct}%</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-400">
                    <span>{s.decisionsCount} decision{s.decisionsCount !== 1 ? 's' : ''}</span>
                    {s.openAssumptionsCount > 0 && (
                      <span className="text-amber-600">{s.openAssumptionsCount} open assumption{s.openAssumptionsCount !== 1 ? 's' : ''}</span>
                    )}
                    <span>Updated {relativeTime(s.updatedAt)}</span>
                  </div>
                </div>
                <Link
                  href={continueHref({ id: s.specId, phase: s.phase })}
                  className="flex-shrink-0 text-sm font-semibold text-amber-600 hover:text-amber-800 transition-colors"
                >
                  Continue →
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
