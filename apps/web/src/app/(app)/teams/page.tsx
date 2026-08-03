'use client';
import { useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { fetcher } from '@/lib/api-client';

type EnrichedMember = { userId: string; name: string; email: string; role: string; systemRole: string };
type EnrichedModule = { id: string; name: string; domainId: string; domainName: string; productId: string; productName: string; specCount: number };
type EnrichedTeam = { id: string; name: string; description: string; members: EnrichedMember[]; modules: EnrichedModule[] };
type PersonEntry = { userId: string; name: string; email: string; systemRole: string; memberships: Array<{ teamId: string; teamName: string; role: string }>; straddling: boolean };
type DeploymentData = { teams: EnrichedTeam[]; people: PersonEntry[] };

const TABS = ['Teams', 'People'] as const;
type Tab = typeof TABS[number];

const ROLE_COLORS: Record<string, string> = {
  admin:    'bg-purple-50 text-purple-700 border border-purple-200',
  author:   'bg-slate-50 text-slate-600 border border-slate-200',
  reviewer: 'bg-blue-50 text-blue-700 border border-blue-200',
  viewer:   'bg-slate-50 text-slate-400 border border-slate-200',
};

function initials(name: string): string {
  return name.split(' ').map(w => w[0] ?? '').join('').toUpperCase().slice(0, 2);
}

function Avatar({ name, size = 'sm' }: { name: string; size?: 'sm' | 'md' }) {
  const colors = ['bg-amber-400', 'bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-rose-500'];
  const color = colors[name.charCodeAt(0) % colors.length];
  const cls = size === 'sm' ? 'w-7 h-7 text-xs' : 'w-9 h-9 text-sm';
  return (
    <div className={`${cls} ${color} rounded-full flex items-center justify-center text-white font-bold flex-shrink-0`}>
      {initials(name)}
    </div>
  );
}

function TeamCard({ team }: { team: EnrichedTeam }) {
  const leads = team.members.filter(m => m.role === 'lead');
  const members = team.members.filter(m => m.role === 'member');

  return (
    <div className="bg-white rounded-xl border border-slate-100 hover:border-amber-200 hover:shadow-sm transition-all">
      <div className="p-5">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex-1 min-w-0">
            <Link href={`/teams/${team.id}`} className="font-semibold text-slate-900 hover:text-amber-600 transition-colors">
              {team.name}
            </Link>
            {team.description && <p className="text-xs text-slate-400 mt-0.5 truncate">{team.description}</p>}
          </div>
          <Link
            href={`/teams/${team.id}`}
            className="text-xs font-semibold text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 flex-shrink-0 hover:bg-amber-100 transition-colors"
          >
            View →
          </Link>
        </div>

        {/* Members */}
        {team.members.length > 0 && (
          <div className="mb-4">
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Members</p>
            <div className="flex flex-wrap gap-2">
              {[...leads, ...members].map(m => (
                <div key={m.userId} className="flex items-center gap-1.5 bg-slate-50 border border-slate-100 rounded-lg px-2 py-1">
                  <Avatar name={m.name} />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-800 leading-tight">{m.name}</p>
                    <p className="text-[10px] text-slate-400 leading-tight">{m.role === 'lead' ? 'Lead' : 'Member'}</p>
                  </div>
                  {m.role === 'lead' && (
                    <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 ml-1">Lead</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Modules / Deployment */}
        {team.modules.length > 0 && (
          <div>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Deployed to</p>
            <div className="space-y-1.5">
              {team.modules.map(mod => (
                <div key={mod.id} className="flex items-center justify-between gap-2 bg-slate-50 rounded-lg px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-slate-300 text-xs">◈</span>
                    <span className="text-xs font-medium text-slate-700 truncate">{mod.name}</span>
                    <span className="text-slate-300 text-[10px]">→</span>
                    <span className="text-[10px] text-slate-400 truncate">{mod.domainName}</span>
                    {mod.productName && (
                      <>
                        <span className="text-slate-200 text-[10px]">·</span>
                        <span className="text-[10px] text-slate-400 truncate">{mod.productName}</span>
                      </>
                    )}
                  </div>
                  {mod.specCount > 0 && (
                    <span className="text-[10px] font-semibold text-blue-600 bg-blue-50 border border-blue-100 rounded px-1.5 py-0.5 flex-shrink-0">
                      {mod.specCount} spec{mod.specCount !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {team.modules.length === 0 && (
          <p className="text-xs text-slate-300 italic">No active modules</p>
        )}
      </div>
    </div>
  );
}

function PeopleView({ people }: { people: PersonEntry[] }) {
  const straddlers = people.filter(p => p.straddling);
  const solo = people.filter(p => !p.straddling);

  function PersonRow({ person }: { person: PersonEntry }) {
    return (
      <div className="flex items-center gap-3 px-4 py-3">
        <Avatar name={person.name} size="md" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-slate-900">{person.name}</span>
            {person.straddling && (
              <span className="text-[10px] font-bold text-orange-700 bg-orange-50 border border-orange-200 rounded px-1.5 py-0.5">
                {person.memberships.length} teams
              </span>
            )}
            <span className={`text-[10px] font-semibold rounded px-1.5 py-0.5 ${ROLE_COLORS[person.systemRole] ?? ROLE_COLORS['author']}`}>
              {person.systemRole}
            </span>
          </div>
          {person.email && <p className="text-xs text-slate-400 truncate mt-0.5">{person.email}</p>}
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {person.memberships.map(mem => (
              <Link
                key={mem.teamId}
                href={`/teams/${mem.teamId}`}
                className={`text-[10px] font-semibold rounded-full px-2 py-0.5 transition-colors ${
                  mem.role === 'lead'
                    ? 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                    : 'bg-slate-50 text-slate-500 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {mem.role === 'lead' ? '★ ' : ''}{mem.teamName}
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {straddlers.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-sm font-semibold text-slate-700">Straddling multiple teams</h2>
            <span className="text-xs font-bold text-orange-700 bg-orange-50 border border-orange-200 rounded-full px-2 py-0.5">{straddlers.length}</span>
          </div>
          <div className="bg-white rounded-xl border border-orange-100 divide-y divide-slate-50">
            {straddlers.map(p => <PersonRow key={p.userId} person={p} />)}
          </div>
        </div>
      )}
      {solo.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Single team</h2>
          <div className="bg-white rounded-xl border border-slate-100 divide-y divide-slate-50">
            {solo.map(p => <PersonRow key={p.userId} person={p} />)}
          </div>
        </div>
      )}
      {people.length === 0 && (
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-12 text-center">
          <p className="text-slate-400 text-sm">No team members yet.</p>
        </div>
      )}
    </div>
  );
}

export default function TeamsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('Teams');
  const { data, isLoading } = useSWR<DeploymentData>('/api/teams/deployment', fetcher);

  const straddleCount = (data?.people ?? []).filter(p => p.straddling).length;

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Teams</h1>
          <p className="text-slate-500 text-sm mt-1">Team deployment map — modules, domains, and who's working where</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 mb-5">
        {TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`text-xs px-4 py-2 rounded-lg font-semibold transition-colors relative ${
              activeTab === tab ? 'bg-slate-800 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab}
            {tab === 'People' && straddleCount > 0 && (
              <span className={`ml-1.5 text-[10px] font-bold rounded-full px-1.5 py-0.5 ${activeTab === tab ? 'bg-orange-500 text-white' : 'bg-orange-100 text-orange-700'}`}>
                {straddleCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-xl border border-slate-100 p-5 animate-pulse">
              <div className="h-4 bg-slate-200 rounded w-1/3 mb-4" />
              <div className="flex gap-2 mb-4">
                {[1, 2].map(j => <div key={j} className="h-9 bg-slate-100 rounded-lg w-32" />)}
              </div>
              <div className="space-y-2">
                {[1, 2].map(j => <div key={j} className="h-8 bg-slate-50 rounded-lg" />)}
              </div>
            </div>
          ))}
        </div>
      )}

      {!isLoading && activeTab === 'Teams' && (
        <div className="space-y-4">
          {(data?.teams ?? []).length === 0 ? (
            <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-12 text-center">
              <p className="text-slate-500 text-sm">No teams yet. Teams are created by admins.</p>
            </div>
          ) : (
            (data?.teams ?? []).map(team => <TeamCard key={team.id} team={team} />)
          )}
        </div>
      )}

      {!isLoading && activeTab === 'People' && (
        <PeopleView people={data?.people ?? []} />
      )}
    </div>
  );
}
