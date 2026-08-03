'use client';
import type { InitiativeEpic } from './types';

type Props = {
  requirements: Record<string, string>;
  coverageMatrix: Record<string, string>;
  epics: InitiativeEpic[];
};

/** Requirement coverage: which planner-minted requirement maps to which epic. */
export default function CoveragePanel({ requirements, coverageMatrix, epics }: Props) {
  const epicById = new Map(epics.map(e => [e.id, e]));
  const reqIds = Object.keys(requirements).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const covered = reqIds.filter(reqId => {
    const epicId = coverageMatrix[reqId];
    return !!epicId && epicById.has(epicId);
  });

  return (
    <div className="bg-white rounded-xl border border-slate-100 p-5">
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-sm font-bold text-slate-900">Requirement coverage</h3>
        <span className={`text-xs font-semibold ${covered.length === reqIds.length ? 'text-green-600' : 'text-amber-600'}`}>
          {covered.length}/{reqIds.length} requirements covered
        </span>
      </div>
      <p className="text-xs text-slate-400 mb-4">Every PRD requirement must map to an epic before specs are created.</p>
      <div className="space-y-2">
        {reqIds.map(reqId => {
          const epicId = coverageMatrix[reqId];
          const epic = epicId ? epicById.get(epicId) : undefined;
          return (
            <div key={reqId} className="flex items-start gap-2 text-xs">
              <span className="font-bold text-slate-500 flex-shrink-0 w-14">{reqId}</span>
              <span className="flex-1 text-slate-600 leading-snug">{requirements[reqId]}</span>
              {epic ? (
                <span className="flex-shrink-0 px-2 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-700">
                  {epic.name}
                </span>
              ) : (
                <span className="flex-shrink-0 px-2 py-0.5 rounded-full font-semibold bg-red-100 text-red-700">
                  not covered
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
