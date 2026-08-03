'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { PHASE_LABELS, PHASE_ORDER, continueHref } from '@/lib/phases';
import type { SpecWithDomain } from '@/lib/data/buildProductView';

type Props = {
  totalSpecs: number;
  byPhase: Record<string, number>;
  openAssumptions: number;
  coverageGaps: number;
  allSpecs: SpecWithDomain[];
};

const PHASE_BAR_COLOR: Record<string, string> = {
  idea_capture:     'bg-teal-400',
  foundation_input: 'bg-blue-400',
  framing:          'bg-indigo-400',
  journey:          'bg-purple-400',
  process:          'bg-amber-400',
  data:             'bg-orange-400',
  edge_cases:       'bg-red-400',
  nfr:              'bg-slate-400',
  regulatory:       'bg-rose-400',
  red_team:         'bg-red-600',
  synthesis:        'bg-emerald-400',
  published:        'bg-green-500',
};

export default function SpecPipelinePanel({ totalSpecs, byPhase, openAssumptions, coverageGaps, allSpecs }: Props) {
  const [activePhase, setActivePhase] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!activePhase) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setActivePhase(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [activePhase]);

  const filteredSpecs = activePhase === 'all'
    ? allSpecs
    : allSpecs.filter(s => s.phase === activePhase);

  const drawerTitle = activePhase === 'all'
    ? `All specs (${totalSpecs})`
    : `${PHASE_LABELS[activePhase ?? ''] ?? activePhase} (${byPhase[activePhase ?? ''] ?? 0})`;

  const drawer = activePhase && mounted ? createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setActivePhase(null)} />
      <div className="relative bg-white w-full max-w-md h-full shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900">{drawerTitle}</h2>
          <button onClick={() => setActivePhase(null)} className="text-slate-400 hover:text-slate-600 text-xl leading-none">×</button>
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {filteredSpecs.length === 0 && (
            <p className="px-6 py-8 text-sm text-slate-400 text-center">No specs found.</p>
          )}
          {filteredSpecs.map(spec => (
            <Link
              key={spec.id}
              href={continueHref(spec)}
              onClick={() => setActivePhase(null)}
              className="flex items-start justify-between gap-3 px-6 py-4 hover:bg-slate-50 transition-colors group"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 group-hover:text-amber-700 transition-colors truncate">
                  {spec.name}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">{spec.domainName}</div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0 mt-0.5">
                <span className={`inline-block w-2 h-2 rounded-full ${PHASE_BAR_COLOR[spec.phase] ?? 'bg-slate-300'}`} />
                <span className="text-xs text-slate-500">{PHASE_LABELS[spec.phase] ?? spec.phase}</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  ) : null;

  return (
    <>
      <div className="bg-white rounded-xl border border-slate-100 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-slate-900">Spec pipeline</h2>
          <div className="flex items-center gap-3 text-xs">
            <button
              onClick={() => setActivePhase('all')}
              className="text-slate-500 hover:text-amber-600 font-medium transition-colors"
            >
              {totalSpecs} spec{totalSpecs !== 1 ? 's' : ''}
            </button>
            {openAssumptions > 0 && (
              <span className="text-amber-600 font-semibold">
                {openAssumptions} open assumption{openAssumptions !== 1 ? 's' : ''}
              </span>
            )}
            {coverageGaps > 0 && (
              <span className="text-red-600 font-semibold">
                {coverageGaps} coverage gap{coverageGaps !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
        <div className="space-y-2">
          {PHASE_ORDER.filter(phase => byPhase[phase]).map(phase => {
            const phaseCount = byPhase[phase]!;
            return (
              <button
                key={phase}
                onClick={() => setActivePhase(phase)}
                className="w-full flex items-center gap-3 group"
              >
                <div className="w-28 text-xs text-slate-500 flex-shrink-0 text-left truncate group-hover:text-amber-600 transition-colors">
                  {PHASE_LABELS[phase]}
                </div>
                <div className="flex-1 bg-slate-100 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-opacity group-hover:opacity-80 ${PHASE_BAR_COLOR[phase] ?? 'bg-slate-400'}`}
                    style={{ width: `${Math.round((phaseCount / totalSpecs) * 100)}%` }}
                  />
                </div>
                <div className="text-xs text-slate-500 w-4 text-right flex-shrink-0 group-hover:text-amber-600 transition-colors">
                  {phaseCount}
                </div>
              </button>
            );
          })}
        </div>
      </div>
      {drawer}
    </>
  );
}
