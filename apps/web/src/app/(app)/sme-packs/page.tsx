'use client';
import { useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { fetcher } from '@/lib/api-client';

type Pack = {
  id: string;
  specId: string;
  specName: string;
  assigneeName: string;
  assigneeEmail: string;
  channel: string;
  effortEstimateMinutes: number;
  status: string;
  sentAt: string | null;
  createdAt: string;
  questionCount: number;
  answeredCount: number;
};

const STATUS_BADGE: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-600',
  sent: 'bg-blue-100 text-blue-700',
  partially_answered: 'bg-amber-100 text-amber-700',
  complete: 'bg-green-100 text-green-700',
};

const STATUS_TABS = ['All', 'Pending', 'Answered'] as const;
type Tab = typeof STATUS_TABS[number];

function tabFilter(tab: Tab, status: string): boolean {
  if (tab === 'All') return true;
  if (tab === 'Pending') return status === 'draft' || status === 'sent';
  if (tab === 'Answered') return status === 'partially_answered' || status === 'complete';
  return true;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function SmePacksPage() {
  const { data, mutate, isLoading } = useSWR<{ packs: Pack[] }>('/api/sme-packs', fetcher);
  const [activeTab, setActiveTab] = useState<Tab>('All');
  const [sending, setSending] = useState<string | null>(null);

  const packs = (data?.packs ?? []).filter(p => tabFilter(activeTab, p.status));

  async function handleSend(packId: string) {
    setSending(packId);
    const res = await fetch(`/api/sme-packs/${packId}/send`, { method: 'POST' });
    setSending(null);
    if (res.ok) {
      mutate();
    } else {
      const body = await res.json().catch(() => ({})) as { message?: string };
      alert(body.message ?? 'Failed to send pack.');
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Expert Packs</h1>
        <p className="text-slate-500 text-sm mt-1">
          Outstanding expert consultations across all your specs. Create new packs from within a spec session.
        </p>
      </div>

      <div className="flex gap-1 mb-4">
        {STATUS_TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors ${activeTab === tab ? 'bg-slate-800 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="bg-white rounded-xl border p-5 h-24 animate-pulse" />)}
        </div>
      )}

      {!isLoading && packs.length === 0 && (
        <div className="bg-white rounded-xl border border-dashed border-slate-200 p-12 text-center">
          <p className="text-slate-400 text-sm mb-1">No expert packs{activeTab !== 'All' ? ` in "${activeTab}"` : ''} yet.</p>
          <p className="text-slate-400 text-xs">Open a spec session to invite an expert and create a pack.</p>
        </div>
      )}

      {!isLoading && packs.length > 0 && (
        <div className="space-y-3">
          {packs.map(pack => (
            <div key={pack.id} className="bg-white rounded-xl border border-slate-100 p-5">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900">{pack.assigneeName}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${STATUS_BADGE[pack.status] ?? 'bg-slate-100 text-slate-600'}`}>
                      {pack.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">{pack.assigneeEmail} · {pack.channel}</div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {pack.status === 'draft' && (
                    <button
                      onClick={() => handleSend(pack.id)}
                      disabled={sending === pack.id}
                      className="text-xs font-semibold bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg transition-colors"
                    >
                      {sending === pack.id ? 'Sending…' : 'Send →'}
                    </button>
                  )}
                  {(pack.status === 'complete' || pack.status === 'partially_answered') && (
                    <Link
                      href={`/specs/${pack.specId}/session`}
                      className="text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg transition-colors"
                    >
                      Merge in session →
                    </Link>
                  )}
                </div>
              </div>

              {pack.questionCount > 0 && (
                <div className="mb-3">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                    <span>Questions answered</span>
                    <span>{pack.answeredCount}/{pack.questionCount}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5">
                    <div
                      className="h-1.5 rounded-full bg-green-400"
                      style={{ width: `${pack.questionCount > 0 ? Math.round((pack.answeredCount / pack.questionCount) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="text-xs text-slate-400">
                  {pack.sentAt ? `Sent ${formatDate(pack.sentAt)}` : 'Not sent yet'} · Created {formatDate(pack.createdAt)}
                </div>
                <Link
                  href={`/specs/${pack.specId}/session`}
                  className="text-xs text-slate-400 hover:text-amber-600 font-medium transition-colors"
                >
                  {pack.specName} →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
