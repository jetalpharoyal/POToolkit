'use client';
import useSWR from 'swr';
import Link from 'next/link';
import { use, useState } from 'react';

import { fetcher } from '@/lib/api-client';

type LayerContent = Record<string, unknown>;
type PackageDetail = {
  id: string; specId: string;
  type: 'feature' | 'tech_debt' | 'hygiene';
  title: string; rationale: string;
  status: 'analysis' | 'design' | 'sign_off' | 'in_keel' | 'building' | 'merged';
  linkedKrId: string | null; linkedKrName: string | null;
  qualityDimension: string | null;
  createdAt: string; mergedAt: string | null;
  layers: Record<string, LayerContent>;
};

const PIPELINE = ['analysis', 'design', 'sign_off', 'in_keel', 'building', 'merged'] as const;
const PIPELINE_LABELS: Record<string, string> = {
  analysis: 'Analysis', design: 'Design', sign_off: 'Sign-off',
  in_keel: 'In Keel', building: 'Building', merged: 'Merged',
};
const TYPE_LABELS: Record<string, string> = { feature: 'Feature', tech_debt: 'Tech Debt', hygiene: 'Hygiene' };
const TYPE_COLORS: Record<string, string> = {
  feature: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  tech_debt: 'bg-rose-50 text-rose-700 border-rose-200',
  hygiene: 'bg-teal-50 text-teal-700 border-teal-200',
};

const ADVANCE_GATE_MESSAGES: Record<string, string> = {
  analysis: 'Move to Design',
  design: 'Submit for Sign-off',
  sign_off: 'Push to Keel',
  in_keel: 'Mark as Building',
  building: 'Merge into Spec',
};

export default function ChangePackageDetailPage({ params }: { params: Promise<{ id: string; packageId: string }> }) {
  const { id: specId, packageId } = use(params);
  const { data: pkg, isLoading, mutate } = useSWR<PackageDetail>(`/api/changes/${packageId}`, fetcher);
  const [advancing, setAdvancing] = useState(false);
  const [advanceError, setAdvanceError] = useState<string | null>(null);

  async function advance() {
    setAdvancing(true);
    setAdvanceError(null);
    const isMerge = pkg?.status === 'building';
    const url = isMerge ? `/api/changes/${packageId}/merge` : `/api/changes/${packageId}/advance`;
    const res = await fetch(url, { method: 'POST' });
    const json = await res.json();
    if (!res.ok) {
      setAdvanceError(json.message ?? json.error ?? 'Something went wrong');
    } else {
      await mutate();
    }
    setAdvancing(false);
  }

  if (isLoading) return <div className="max-w-3xl mx-auto animate-pulse space-y-4"><div className="h-8 bg-slate-200 rounded w-1/2" /><div className="h-40 bg-slate-100 rounded" /></div>;
  if (!pkg) return <div className="text-slate-500 text-sm p-8">Change package not found.</div>;

  const currentIdx = PIPELINE.indexOf(pkg.status as typeof PIPELINE[number]);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-2">
        <Link href={`/specs/${specId}/changes`} className="text-xs text-slate-400 hover:text-slate-600">← Change Packages</Link>
      </div>

      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded border ${TYPE_COLORS[pkg.type]}`}>{TYPE_LABELS[pkg.type]}</span>
            <h1 className="text-xl font-bold text-slate-900">{pkg.title}</h1>
          </div>
          {pkg.linkedKrName && (
            <p className="text-xs text-indigo-600 mb-1">→ OKR: {pkg.linkedKrName}</p>
          )}
          {pkg.qualityDimension && (
            <p className="text-xs text-slate-400 capitalize">{pkg.qualityDimension} improvement</p>
          )}
        </div>
      </div>

      {/* Status pipeline */}
      <div className="bg-white border border-slate-100 rounded-xl p-4 mb-6">
        <div className="flex items-center gap-0 overflow-x-auto">
          {PIPELINE.map((step, idx) => {
            const done = idx < currentIdx;
            const active = idx === currentIdx;
            const future = idx > currentIdx;
            return (
              <div key={step} className="flex items-center flex-shrink-0">
                <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${active ? 'bg-amber-500 text-white' : done ? 'bg-green-100 text-green-700' : 'bg-slate-50 text-slate-400'}`}>
                  {done && <span>✓</span>}
                  {PIPELINE_LABELS[step]}
                </div>
                {idx < PIPELINE.length - 1 && (
                  <div className={`w-5 h-px mx-0.5 flex-shrink-0 ${idx < currentIdx ? 'bg-green-300' : 'bg-slate-200'}`} />
                )}
              </div>
            );
          })}
        </div>

        {pkg.status !== 'merged' && (
          <div className="mt-4 pt-4 border-t border-slate-50">
            {advanceError && (
              <div className="mb-3 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 text-sm text-rose-700">
                {advanceError}
              </div>
            )}
            {pkg.status === 'analysis' && pkg.type === 'feature' && !pkg.linkedKrId && (
              <p className="text-xs text-amber-600 mb-2">Link a Key Result before advancing — feature work must be OKR-aligned.</p>
            )}
            <button
              onClick={advance}
              disabled={advancing}
              className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors"
            >
              {advancing ? 'Working…' : ADVANCE_GATE_MESSAGES[pkg.status]}
            </button>
          </div>
        )}
        {pkg.status === 'merged' && pkg.mergedAt && (
          <p className="mt-3 pt-3 border-t border-slate-50 text-xs text-green-600">Merged into spec on {new Date(pkg.mergedAt).toLocaleDateString()}</p>
        )}
      </div>

      {/* Rationale */}
      {pkg.rationale && (
        <div className="bg-slate-50 rounded-xl p-4 mb-6">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Rationale</div>
          <p className="text-sm text-slate-700 leading-relaxed">{pkg.rationale}</p>
        </div>
      )}

      {/* Delta layers */}
      {Object.keys(pkg.layers).length > 0 && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Layer deltas — what changes</div>
          <div className="space-y-3">
            {Object.entries(pkg.layers).map(([layer, content]) => (
              <div key={layer} className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">{layer}</span>
                  <span className="text-xs text-slate-500">{(content as { title?: string }).title ?? 'Delta'}</span>
                </div>
                <pre className="text-xs text-slate-600 whitespace-pre-wrap font-mono bg-slate-50 rounded-lg p-3 max-h-64 overflow-y-auto">
                  {JSON.stringify(content, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}

      {Object.keys(pkg.layers).length === 0 && pkg.status !== 'merged' && (
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-8 text-center">
          <p className="text-slate-400 text-sm">No layer deltas yet. Add the L1–L5 changes this package makes during the design phase.</p>
        </div>
      )}
    </div>
  );
}
