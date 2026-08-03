/** Single source of truth for spec phase display logic. */
import type { Route } from 'next';

export const PHASE_ORDER = [
  'idea_capture', 'foundation_input', 'framing', 'journey', 'process',
  'data', 'edge_cases', 'nfr', 'regulatory', 'red_team',
  'synthesis', 'published',
] as const;

export type SpecPhase = typeof PHASE_ORDER[number];

export const PLAYBOOK_PHASES: Record<string, readonly SpecPhase[]> = {
  generic_saas: PHASE_ORDER,
  banking:      PHASE_ORDER,
  insurance:    PHASE_ORDER,
  enhancement:  ['idea_capture', 'foundation_input', 'framing', 'edge_cases', 'red_team', 'synthesis', 'published'],
  bug_fix:      ['idea_capture', 'foundation_input', 'red_team', 'synthesis', 'published'],
};

export function getPlaybookPhases(playbook: string): readonly SpecPhase[] {
  return PLAYBOOK_PHASES[playbook] ?? PHASE_ORDER;
}

/** Indices into BASE_DIMENSION_LABELS (0-7) + 8 = Regulatory Obligations */
export const PLAYBOOK_DIM_INDICES: Record<string, number[]> = {
  generic_saas: [0, 1, 2, 3, 4, 5, 6, 7],
  banking:      [0, 1, 2, 3, 4, 5, 6, 7],
  insurance:    [0, 1, 2, 3, 4, 5, 6, 7],
  enhancement:  [0, 1, 3, 6],
  bug_fix:      [1, 2, 6],
};

export const PLAYBOOK_DIM_MIN: Record<string, number> = {
  generic_saas: 5,
  banking:      5,
  insurance:    5,
  enhancement:  3,
  bug_fix:      2,
};

export const PHASE_LABELS: Record<string, string> = {
  idea_capture:      'Idea',
  foundation_input: 'Foundation',
  framing:          'Framing',
  journey:          'Journey',
  process:          'Process',
  data:             'Data',
  edge_cases:       'Edge Cases',
  nfr:              'NFR',
  regulatory:       'Regulatory',
  red_team:         'Red Team',
  synthesis:        'Synthesis',
  published:        'Published',
};

export const PHASE_COLORS: Record<string, string> = {
  idea_capture:     'bg-teal-100 text-teal-700',
  foundation_input: 'bg-blue-100 text-blue-700',
  framing:          'bg-indigo-100 text-indigo-700',
  journey:          'bg-purple-100 text-purple-700',
  process:          'bg-amber-100 text-amber-700',
  data:             'bg-orange-100 text-orange-700',
  edge_cases:       'bg-red-100 text-red-700',
  nfr:              'bg-slate-100 text-slate-700',
  regulatory:       'bg-rose-100 text-rose-700',
  red_team:         'bg-red-200 text-red-800',
  synthesis:        'bg-emerald-100 text-emerald-700',
  published:        'bg-green-100 text-green-800',
};

export function phaseProgress(phase: string): number {
  const idx = PHASE_ORDER.indexOf(phase as SpecPhase);
  return idx === -1 ? 0 : Math.round(((idx + 1) / PHASE_ORDER.length) * 100);
}

export function continueHref(spec: { id: string; phase: string }): Route {
  switch (spec.phase) {
    case 'idea_capture':     return `/specs/${spec.id}/idea` as Route;
    case 'foundation_input': return `/specs/${spec.id}/foundation` as Route;
    case 'red_team':         return `/specs/${spec.id}/red-team` as Route;
    case 'synthesis':        return `/specs/${spec.id}/publish` as Route;
    case 'published':        return `/specs/${spec.id}/view` as Route;
    default:                 return `/specs/${spec.id}/session` as Route;
  }
}
