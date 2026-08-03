'use client';
import useSWR from 'swr';
import Link from 'next/link';
import { use } from 'react';
import { fetcher } from '@/lib/api-client';

type SpecRef = { specId: string; specName: string; role: string; specPhase: string; specStatus: string; moduleId: string };
type Module = {
  id: string; name: string; description: string;
  domainNodeId: string; domainName: string; productName: string; productId: string;
  status: string; specs: SpecRef[];
};
type Member = { id: string; userId: string; role: string; name: string; email: string; systemRole: string; createdAt: string };
type TeamDetail = { id: string; name: string; description: string; members: Member[]; modules: Module[] };

const SYSTEM_ROLE_COLORS: Record<string, string> = {
  admin:    'bg-purple-50 text-purple-700 border border-purple-200',
  author:   'bg-slate-50 text-slate-600 border border-slate-200',
  reviewer: 'bg-blue-50 text-blue-700 border border-blue-200',
  viewer:   'bg-slate-50 text-slate-400 border border-slate-200',
};

function initials(name: string): string {
  return name.split(' ').map(w => w[0] ?? '').join('').toUpperCase().slice(0, 2);
}

function Avatar({ name }: { name: string }) {
  const colors = ['bg-amber-400', 'bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-rose-500'];
  const color = colors[name.charCodeAt(0) % colors.length];
  return (
    <div className={`w-9 h-9 ${color} rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0`}>
      {initials(name)}
    </div>
  );
}

const PHASE_LABELS: Record<string, string> = {
  idea: 'Idea', foundation: 'Foundation', framing: 'Framing', journey: 'Journey',
  process: 'Process', data: 'Data', edge_cases: 'Edge Cases', nfr: 'NFR',
  regulatory: 'Regulatory', red_team: 'Red Team', synthesis: 'Synthesis', published: 'Published',
};

export default function TeamDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: team, isLoading } = useSWR<TeamDetail>(`/api/teams/${id}`, fetcher);

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        {[1, 2].map(i => (
          <div key={i} className="bg-white rounded-xl border border-slate-100 p-5 animate-pulse">
            <div className="h-4 bg-slate-200 rounded w-1/3 mb-3" />
            <div className="h-3 bg-slate-100 rounded w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  if (!team) return <div className="text-slate-500 text-sm p-8">Team not found.</div>;

  const leads = team.members.filter(m => m.role === 'lead');
  const members = team.members.filter(m => m.role === 'member');

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <Link href="/teams" className="text-xs text-slate-400 hover:text-slate-600">← Teams</Link>
        <h1 className="text-2xl font-bold text-slate-900 mt-2">{team.name}</h1>
        {team.description && <p className="text-slate-500 text-sm mt-1">{team.description}</p>}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-8">
        <div className="bg-white rounded-xl border border-slate-100 p-4">
          <p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Members</p>
          <p className="text-2xl font-bold text-slate-900">{team.members.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-100 p-4">
          <p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Modules</p>
          <p className="text-2xl font-bold text-slate-900">{team.modules.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-100 p-4">
          <p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Specs</p>
          <p className="text-2xl font-bold text-slate-900">{team.modules.reduce((acc, m) => acc + m.specs.length, 0)}</p>
        </div>
      </div>

      {/* Members */}
      <section className="mb-8">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Members</h2>
        {team.members.length === 0 ? (
          <p className="text-xs text-slate-400">No members yet.</p>
        ) : (
          <div className="space-y-3">
            {[...leads, ...members].map(m => (
              <div key={m.id} className="bg-white rounded-xl border border-slate-100 flex items-center gap-3 px-4 py-3">
                <Avatar name={m.name} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900">{m.name}</span>
                    <span className={`text-[10px] font-semibold rounded px-1.5 py-0.5 ${
                      m.role === 'lead'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-slate-50 text-slate-500 border border-slate-200'
                    }`}>
                      {m.role}
                    </span>
                    <span className={`text-[10px] font-semibold rounded px-1.5 py-0.5 ${SYSTEM_ROLE_COLORS[m.systemRole] ?? SYSTEM_ROLE_COLORS['author']}`}>
                      {m.systemRole}
                    </span>
                  </div>
                  {m.email && <p className="text-xs text-slate-400 mt-0.5">{m.email}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modules */}
      <section>
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Modules</h2>
        {team.modules.length === 0 ? (
          <p className="text-xs text-slate-400">No modules yet.</p>
        ) : (
          <div className="space-y-3">
            {team.modules.map(mod => (
              <div key={mod.id} className="bg-white rounded-xl border border-slate-100 p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{mod.name}</p>
                    {mod.description && <p className="text-xs text-slate-500 mt-0.5">{mod.description}</p>}
                    {/* Domain → Product breadcrumb */}
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      {mod.productName && (
                        <>
                          <span className="text-[10px] text-slate-400 font-medium">{mod.productName}</span>
                          <span className="text-slate-200 text-[10px]">›</span>
                        </>
                      )}
                      <span className="text-[10px] font-semibold text-slate-600 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5">
                        {mod.domainName}
                      </span>
                    </div>
                  </div>
                </div>

                {mod.specs.length > 0 && (
                  <div className="mt-3 space-y-1 border-t border-slate-50 pt-3">
                    {mod.specs.map(s => (
                      <Link
                        key={s.specId}
                        href={`/specs/${s.specId}/view`}
                        className="flex items-center justify-between gap-2 text-xs text-slate-500 hover:text-amber-600 transition-colors group"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-slate-300 group-hover:text-amber-400">◉</span>
                          <span className="truncate">{s.specName}</span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <span className="text-[10px] font-medium text-slate-400">{PHASE_LABELS[s.specPhase] ?? s.specPhase}</span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${s.role === 'owner' ? 'bg-amber-50 text-amber-700' : 'bg-slate-50 text-slate-500'}`}>
                            {s.role}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
                {mod.specs.length === 0 && (
                  <p className="text-xs text-slate-300 mt-2">No specs assigned</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
