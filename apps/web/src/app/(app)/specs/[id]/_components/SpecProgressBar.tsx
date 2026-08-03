'use client';
import { useState } from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import useSWR from 'swr';
import { usePathname } from 'next/navigation';
import { fetcher } from '@/lib/api-client';

type PhaseStatus = 'complete' | 'current' | 'upcoming';

type PhaseItem = {
  phase: string;
  label: string;
  index: number;
  status: PhaseStatus;
  canAdvance: boolean;
  missing: string[];
  href: string;
  openChallenges: number;
  totalChallenges: number;
};

type ProgressData = {
  currentPhase: string;
  redTeamPassed: boolean;
  versionStatus: string | null;
  phases: PhaseItem[];
};

function PhaseNode({ item }: { item: PhaseItem }) {
  const isComplete = item.status === 'complete';
  const isCurrent = item.status === 'current';

  const dotClass = isComplete
    ? 'bg-green-500 border-green-500 text-white'
    : isCurrent
      ? 'bg-amber-500 border-amber-500 text-white ring-4 ring-amber-100'
      : 'bg-white border-2 border-slate-200 text-slate-400';

  const labelClass = isComplete
    ? 'text-green-600'
    : isCurrent
      ? 'text-amber-700 font-bold'
      : 'text-slate-400';

  const dot = (
    <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 transition-all ${dotClass}`}>
      {isComplete ? '✓' : item.index + 1}
    </div>
  );

  return (
    <div className="flex flex-col items-center gap-1.5 flex-shrink-0 w-14">
      {(isComplete || isCurrent) ? (
        <Link href={item.href as Route} title={item.label} className={isComplete ? 'hover:opacity-75 transition-opacity' : ''}>
          {dot}
        </Link>
      ) : (
        dot
      )}
      <span className={`text-xs font-semibold text-center leading-tight w-full ${labelClass}`}>
        {item.label}
      </span>
    </div>
  );
}

export function SpecProgressBar({ specId }: { specId: string }) {
  const [expanded, setExpanded] = useState(true);
  const pathname = usePathname();
  const { data } = useSWR<ProgressData>(`/api/specs/${specId}/progress`, fetcher);

  if (!data) return null;

  const current = data.phases.find(p => p.status === 'current');
  const completedCount = data.phases.filter(p => p.status === 'complete').length;
  const totalPhases = data.phases.length;
  const pct = Math.round((completedCount / totalPhases) * 100);
  const currentIdx = data.phases.findIndex(p => p.status === 'current');

  return (
    <div className="bg-white rounded-xl border border-slate-100 mb-6 sticky top-0 z-20 shadow-sm">
      {/* Header row */}
      <div className="flex items-center justify-between px-5 py-4 gap-4">
        <div className="flex items-center gap-4 min-w-0 flex-1">
          {/* Progress bar */}
          <div className="flex-shrink-0 w-36">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500">{completedCount}/{totalPhases} phases</span>
              <span className="text-xs font-bold text-slate-600">{pct}%</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2">
              <div
                className={`h-2 rounded-full transition-all duration-500 ${pct === 100 ? 'bg-green-400' : 'bg-amber-400'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Current phase summary */}
          {current && (
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm text-slate-400 flex-shrink-0">Phase:</span>
              <span className="text-sm font-bold text-amber-700 truncate">{current.label}</span>
              {current.canAdvance && data.currentPhase !== 'published' ? (
                <span className="flex-shrink-0 text-xs font-semibold text-green-600 bg-green-50 border border-green-200 rounded-lg px-2 py-1">
                  Ready ✓
                </span>
              ) : current.canAdvance ? null : (
                <span className="flex-shrink-0 text-xs font-semibold text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                  {current.missing.length} item{current.missing.length !== 1 ? 's' : ''} needed
                </span>
              )}
            </div>
          )}
          {data.currentPhase === 'published' && (
            <span className="text-xs font-semibold text-green-600 bg-green-50 border border-green-200 rounded-lg px-2 py-1">
              Published ✓
            </span>
          )}
        </div>

        <button
          onClick={() => setExpanded(v => !v)}
          className="flex-shrink-0 text-xs font-semibold text-slate-400 hover:text-slate-600 transition-colors whitespace-nowrap"
        >
          {expanded ? '▲ Hide' : '▼ Show phases'}
        </button>
      </div>

      {/* Expanded phase stepper */}
      {expanded && (
        <div className="border-t border-slate-100 px-5 pt-5 pb-5">
          {/* Step dots — connectors flex-1 so the stepper fills full width */}
          <div className="flex items-start w-full">
            {data.phases.map((item, i) => (
              <div key={item.phase} className="flex items-start flex-1 min-w-0">
                <PhaseNode item={item} />
                {i < data.phases.length - 1 && (
                  <div
                    className={`flex-1 h-[3px] mt-[18px] ${i < currentIdx ? 'bg-green-300' : 'bg-slate-100'}`}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Gate detail for current phase */}
          {current && (
            <div className="mt-4">
              {current.canAdvance ? (
                <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
                  <span className="text-green-500 text-lg flex-shrink-0">✓</span>
                  <p className="text-sm font-semibold text-green-700 flex-1">
                    {current.label} complete — ready to advance.
                  </p>
                  {/* synthesis: stay on current page to hit the Publish button */}
                  {current.phase !== 'synthesis' && current.index + 1 < data.phases.length && (
                    <Link
                      href={(data.phases[current.index + 1]?.href ?? current.href) as Route}
                      className="text-sm font-semibold text-green-700 hover:text-green-800 whitespace-nowrap flex-shrink-0"
                    >
                      Next: {data.phases[current.index + 1]?.label} →
                    </Link>
                  )}
                  {current.phase === 'synthesis' && (
                    <Link
                      href={current.href as Route}
                      className="text-sm font-semibold text-green-700 hover:text-green-800 whitespace-nowrap flex-shrink-0"
                    >
                      Publish the spec →
                    </Link>
                  )}
                </div>
              ) : (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                  <p className="text-xs font-bold text-amber-600 uppercase tracking-wider mb-2">
                    Before advancing from {current.label}
                  </p>
                  <ul className="space-y-1.5 mb-3">
                    {current.missing.map((msg, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-amber-900">
                        <span className="text-amber-400 flex-shrink-0 mt-0.5">·</span>
                        {msg}
                      </li>
                    ))}
                  </ul>
                  {pathname !== current.href && (
                    <Link
                      href={current.href as Route}
                      className="text-sm font-semibold text-amber-700 hover:text-amber-800 underline-offset-2 hover:underline"
                    >
                      Go to {current.label} →
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
