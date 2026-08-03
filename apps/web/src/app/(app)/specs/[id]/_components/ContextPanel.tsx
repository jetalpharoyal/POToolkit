'use client';
import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import type { Route } from 'next';

type Excerpt = {
  id: string;
  fileName: string;
  tier: 'enterprise' | 'application' | 'product';
  snippet: string;
  score: number;
};

const TIER_COLORS: Record<string, string> = {
  enterprise:  'text-purple-600 bg-purple-50 border-purple-200',
  application: 'text-blue-600 bg-blue-50 border-blue-200',
  product:     'text-amber-600 bg-amber-50 border-amber-200',
};

export function ContextPanel({ query, className = '' }: { query: string; className?: string }) {
  const [excerpts, setExcerpts] = useState<Excerpt[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(true);
  const lastQuery = useRef('');

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || trimmed === lastQuery.current) return;
    lastQuery.current = trimmed;

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/context/search?q=${encodeURIComponent(trimmed)}&limit=4`);
        if (!res.ok) return;
        const data = await res.json() as { excerpts: Excerpt[] };
        setExcerpts(data.excerpts ?? []);
      } finally {
        setLoading(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [query]);

  if (!loading && excerpts.length === 0) return null;

  return (
    <div className={`bg-slate-50 border border-slate-200 rounded-xl overflow-hidden ${className}`}>
      {/* Header */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-100 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm">📚</span>
          <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Context Library</span>
          {loading && (
            <div className="w-3 h-3 border border-slate-400 border-t-transparent rounded-full animate-spin" />
          )}
          {!loading && excerpts.length > 0 && (
            <span className="text-[10px] font-semibold text-slate-400">{excerpts.length} relevant</span>
          )}
        </div>
        <span className="text-slate-400 text-xs">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-3">
          {excerpts.length === 0 && !loading && (
            <p className="text-xs text-slate-400 italic">No relevant context found.</p>
          )}
          {excerpts.map(e => (
            <div key={e.id} className="bg-white rounded-lg border border-slate-100 p-3">
              <div className="flex items-center gap-2 mb-1.5">
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${TIER_COLORS[e.tier] ?? ''}`}>
                  {e.tier}
                </span>
                <span className="text-[10px] font-semibold text-slate-500 truncate">{e.fileName}</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed line-clamp-4 font-mono whitespace-pre-wrap">
                {e.snippet}
              </p>
            </div>
          ))}
          <p className="text-[10px] text-slate-400 pt-1">
            From your{' '}
            <Link href="/context" className="underline hover:text-slate-600">
              context library
            </Link>
            {' '}— update files there if something looks wrong.
          </p>
        </div>
      )}
    </div>
  );
}
