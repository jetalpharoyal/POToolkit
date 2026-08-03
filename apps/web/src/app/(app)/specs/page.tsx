'use client';
import useSWR from 'swr';
import Link from 'next/link';
import { PHASE_LABELS, PHASE_COLORS, phaseProgress, continueHref } from '@/lib/phases';

const PLAYBOOK_LABELS: Record<string, string> = {
  generic_saas: 'SaaS / Product',
  banking:      'Banking',
  insurance:    'Insurance',
};

import { fetcher } from '@/lib/api-client';

type Spec = {
  id: string;
  name: string;
  phase: string;
  status: string;
  playbook: string;
  createdAt: string;
  updatedAt: string;
  ownerModule?: { moduleName: string; teamName: string } | null;
};

type SharedSpec = Spec & {
  accessRole: 'editor' | 'commenter';
  ownerName: string;
};

const ACCESS_ROLE_STYLES: Record<SharedSpec['accessRole'], string> = {
  editor:    'bg-blue-50 text-blue-700',
  commenter: 'bg-slate-100 text-slate-600',
};

type SessionSummary = {
  specId: string;
  decisionsCount: number;
  openAssumptionsCount: number;
};

export default function SpecsPage() {
  const { data, isLoading } = useSWR<{ specs: Spec[]; shared: SharedSpec[] }>('/api/specs', fetcher);
  const specs = data?.specs;
  const shared = data?.shared ?? [];
  const { data: sessionsData } = useSWR<{ sessions: SessionSummary[] }>('/api/sessions', fetcher);
  const sessionBySpecId = new Map((sessionsData?.sessions ?? []).map(s => [s.specId, s]));

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Specs</h1>
          <p className="text-slate-500 text-sm mt-1">All specs you are authoring</p>
        </div>
        <Link
          href="/specs/new"
          className="bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors"
        >
          + New spec
        </Link>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-xl border border-slate-100 p-5 animate-pulse">
              <div className="h-4 bg-slate-200 rounded w-1/3 mb-3" />
              <div className="h-3 bg-slate-100 rounded w-1/4" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && specs?.length === 0 && shared.length === 0 && (
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-12 text-center">
          <p className="text-slate-500 text-sm mb-4">No specs yet. Start by capturing an idea.</p>
          <Link
            href="/specs/new"
            className="bg-amber-500 hover:bg-amber-600 text-white font-semibold px-5 py-2.5 rounded-lg text-sm transition-colors"
          >
            Create your first spec
          </Link>
        </div>
      )}

      {!isLoading && specs && specs.length > 0 && (
        <div className="space-y-3">
          {specs.map(spec => {
            const pct = phaseProgress(spec.phase);
            const session = sessionBySpecId.get(spec.id);
            return (
              <div key={spec.id} className="bg-white rounded-xl border border-slate-100 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="font-semibold text-slate-900 text-sm truncate">{spec.name}</span>
                      <span className={`px-2 py-0.5 text-xs rounded-full font-semibold ${PHASE_COLORS[spec.phase] ?? 'bg-slate-100 text-slate-600'}`}>
                        {PHASE_LABELS[spec.phase] ?? spec.phase}
                      </span>
                      <span className="text-xs text-slate-400">{PLAYBOOK_LABELS[spec.playbook] ?? spec.playbook}</span>
                      {spec.ownerModule && (
                        <span className="text-xs text-slate-500 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-full">
                          {spec.ownerModule.teamName} / {spec.ownerModule.moduleName}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <span>Updated {new Date(spec.updatedAt).toLocaleDateString()}</span>
                      <span>{pct}% complete</span>
                      {session && session.decisionsCount > 0 && (
                        <span>{session.decisionsCount} decision{session.decisionsCount !== 1 ? 's' : ''}</span>
                      )}
                      {session && session.openAssumptionsCount > 0 && (
                        <span className="text-amber-600">{session.openAssumptionsCount} open assumption{session.openAssumptionsCount !== 1 ? 's' : ''}</span>
                      )}
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1 mt-2.5">
                      <div
                        className={`h-1 rounded-full transition-all ${spec.phase === 'published' ? 'bg-green-500' : 'bg-amber-400'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <Link
                    href={continueHref(spec)}
                    className="flex-shrink-0 text-xs font-semibold text-amber-600 hover:text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg px-3 py-1.5 transition-colors"
                  >
                    {spec.phase === 'published' ? 'View' : 'Continue'} →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!isLoading && shared.length > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-bold text-slate-900 mb-1">Shared with me</h2>
          <p className="text-slate-500 text-sm mb-4">Specs you are collaborating on</p>
          <div className="space-y-3">
            {shared.map(spec => {
              const pct = phaseProgress(spec.phase);
              return (
                <div key={spec.id} className="bg-white rounded-xl border border-slate-100 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="font-semibold text-slate-900 text-sm truncate">{spec.name}</span>
                        <span className={`px-2 py-0.5 text-xs rounded-full font-semibold ${PHASE_COLORS[spec.phase] ?? 'bg-slate-100 text-slate-600'}`}>
                          {PHASE_LABELS[spec.phase] ?? spec.phase}
                        </span>
                        <span className={`px-2 py-0.5 text-xs rounded-full font-semibold ${ACCESS_ROLE_STYLES[spec.accessRole]}`}>
                          {spec.accessRole === 'editor' ? 'Editor' : 'Commenter'}
                        </span>
                        <span className="text-xs text-slate-400">by {spec.ownerName}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-400">
                        <span>Updated {new Date(spec.updatedAt).toLocaleDateString()}</span>
                        <span>{pct}% complete</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1 mt-2.5">
                        <div
                          className={`h-1 rounded-full transition-all ${spec.phase === 'published' ? 'bg-green-500' : 'bg-amber-400'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <Link
                      href={continueHref(spec)}
                      className="flex-shrink-0 text-xs font-semibold text-amber-600 hover:text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg px-3 py-1.5 transition-colors"
                    >
                      {spec.phase === 'published' ? 'View' : 'Continue'} →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
