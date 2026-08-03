'use client';
import Link from 'next/link';
import useSWR from 'swr';
import { fetcher } from '@/lib/api-client';

type Pack = {
  id: string;
  specId: string;
  specName: string;
  assigneeName: string;
  effortEstimateMinutes: number;
  status: string;
  sentAt: string | null;
  createdAt: string;
  questionCount: number;
  answeredCount: number;
};

const STATUS_BADGE: Record<string, string> = {
  sent: 'bg-blue-100 text-blue-700',
  partially_answered: 'bg-amber-100 text-amber-700',
  complete: 'bg-green-100 text-green-700',
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function MyPacksPage() {
  const { data, isLoading } = useSWR<{ packs: Pack[] }>('/api/my-packs', fetcher);
  const packs = data?.packs ?? [];

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">My Packs</h1>
        <p className="text-slate-500 text-sm mt-1">
          You have been asked to provide expert input on these product specs. Answer the questions to help the team build with confidence.
        </p>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {[1, 2].map(i => <div key={i} className="bg-white rounded-xl border p-5 h-24 animate-pulse" />)}
        </div>
      )}

      {!isLoading && packs.length === 0 && (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center text-slate-400 text-sm">
          No packs assigned to you yet.
        </div>
      )}

      {!isLoading && packs.length > 0 && (
        <div className="space-y-3">
          {packs.map(pack => {
            const progressPct = pack.questionCount > 0
              ? Math.round((pack.answeredCount / pack.questionCount) * 100)
              : 0;
            const isComplete = pack.status === 'complete';

            return (
              <div key={pack.id} className="bg-white rounded-xl border border-slate-100 p-5">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-semibold text-slate-900">{pack.specName}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${STATUS_BADGE[pack.status] ?? 'bg-slate-100 text-slate-600'}`}>
                        {pack.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      {pack.effortEstimateMinutes} min estimate · Sent {pack.sentAt ? formatDate(pack.sentAt) : '—'}
                    </div>
                  </div>
                  {!isComplete && (
                    <Link
                      href={`/my-packs/${pack.id}`}
                      className="text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-lg transition-colors flex-shrink-0"
                    >
                      Answer questions →
                    </Link>
                  )}
                  {isComplete && (
                    <span className="text-xs font-semibold text-green-600 flex-shrink-0">All answered</span>
                  )}
                </div>

                {pack.questionCount > 0 && (
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                      <span>Progress</span>
                      <span>{pack.answeredCount}/{pack.questionCount} answered</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full ${isComplete ? 'bg-green-400' : 'bg-amber-400'}`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
