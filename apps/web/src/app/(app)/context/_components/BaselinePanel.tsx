'use client';
import { useState } from 'react';
import useSWR from 'swr';
import { fetcher } from '@/lib/api-client';

type BaselineItem = {
  id: string;
  domainNodeId: string | null;
  kind: 'business_rule' | 'decision' | 'journey_step' | 'entity' | 'metric';
  stableKey: string;
  summary: string;
  detail: string | null;
  sourceFile: string | null;
  freshnessDate: string | null;
  confidence: 'high' | 'medium' | 'low';
  status: string;
};

const KIND_META: Record<BaselineItem['kind'], { label: string }> = {
  business_rule: { label: 'Business rules' },
  decision: { label: 'Decisions' },
  journey_step: { label: 'Journey steps' },
  entity: { label: 'Entities' },
  metric: { label: 'Metrics' },
};

const CONFIDENCE_COLOR: Record<string, string> = {
  high: 'bg-green-100 text-green-700',
  medium: 'bg-amber-100 text-amber-700',
  low: 'bg-red-100 text-red-700',
};

export default function BaselinePanel() {
  const { data, mutate } = useSWR<{ items: BaselineItem[] }>('/api/context/baseline', fetcher);
  const { data: settings } = useSWR<{ currentUserRole: string }>('/api/settings', fetcher);
  const isAdmin = settings?.currentUserRole === 'admin';

  const [extracting, setExtracting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const items = (data?.items ?? []).filter(i => i.status === 'active');

  async function extract() {
    setExtracting(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch('/api/context/baseline/extract', { method: 'POST' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(d.error === 'FORBIDDEN' ? 'Only admins can extract the baseline.' : 'Extraction failed');
      }
      const d = await res.json() as { extracted: number; created?: number; updated?: number };
      setMessage(`Extracted ${d.extracted} items (${d.created ?? 0} new, ${d.updated ?? 0} updated).`);
      await mutate();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Extraction failed');
    } finally {
      setExtracting(false);
    }
  }

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">As-is baseline</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Current-state facts extracted from your context library — used to map new ideas onto what already exists.
            {data && <span className="ml-2 text-slate-500 font-semibold">{items.length} items</span>}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => void extract()}
            disabled={extracting}
            className="text-xs font-semibold text-amber-600 hover:text-amber-700 border border-amber-200 hover:border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg px-3 py-1.5 transition-colors disabled:opacity-50 flex-shrink-0"
          >
            {extracting ? 'Extracting…' : 'Extract from corpus'}
          </button>
        )}
      </div>

      {error && <p className="text-xs text-red-500 mb-2">{error}</p>}
      {message && <p className="text-xs text-green-600 mb-2">{message}</p>}

      {!data && (
        <div className="bg-white rounded-xl border border-slate-100 p-5 h-20 animate-pulse" />
      )}

      {data && items.length === 0 && (
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-10 text-center">
          <p className="text-slate-500 font-medium text-sm mb-1">No baseline items yet</p>
          <p className="text-slate-400 text-xs">No baseline items yet — extract from your context library to build the as-is baseline.</p>
        </div>
      )}

      {(Object.keys(KIND_META) as BaselineItem['kind'][]).map(kind => {
        const group = items.filter(i => i.kind === kind);
        if (group.length === 0) return null;
        return (
          <div key={kind} className="mb-4">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{KIND_META[kind].label}</p>
            <div className="space-y-2">
              {group.map(item => (
                <div key={item.id} className="bg-white rounded-xl border border-slate-100 px-4 py-3">
                  <div className="flex items-start gap-3">
                    <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 rounded px-1.5 py-0.5 flex-shrink-0 mt-0.5">
                      {item.stableKey}
                    </span>
                    <p className="text-sm text-slate-700 leading-snug min-w-0">{item.summary}</p>
                  </div>
                  <div className="flex items-center gap-2 mt-1.5 ml-1 flex-wrap">
                    {item.sourceFile && <span className="text-[10px] text-slate-400">{item.sourceFile}</span>}
                    {item.sourceFile && item.freshnessDate && <span className="text-[10px] text-slate-300">·</span>}
                    {item.freshnessDate && <span className="text-[10px] text-slate-400">{item.freshnessDate}</span>}
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${CONFIDENCE_COLOR[item.confidence] ?? ''}`}>
                      {item.confidence}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
