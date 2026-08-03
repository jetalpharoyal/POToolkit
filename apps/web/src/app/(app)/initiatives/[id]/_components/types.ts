/** Shapes mirrored from GET /api/initiatives/[id] (flat initiative row + epics). */

export type InitiativeStatus = 'planning' | 'in_progress' | 'complete';

export type EpicSpec = {
  specId: string;
  specName: string;
  phase: string;
  status: string;
};

export type InitiativeEpic = {
  id: string;
  initiativeId: string;
  name: string;
  scope: string;
  rationale: string;
  dependsOn: string[];
  position: number;
  specId: string | null;
  createdAt: string;
  updatedAt: string;
  spec: EpicSpec | null;
};

export type InitiativeDetail = {
  id: string;
  name: string;
  prdText: string;
  domainStrategyObjectId: string;
  authorId: string;
  status: InitiativeStatus;
  coverageMatrix: Record<string, string> | null;
  requirementTexts: Record<string, string> | null;
  createdAt: string;
  updatedAt: string;
  epics: InitiativeEpic[];
};

export const STATUS_STYLES: Record<string, string> = {
  planning:    'bg-amber-100 text-amber-700',
  in_progress: 'bg-blue-100 text-blue-700',
  complete:    'bg-green-100 text-green-800',
};

export const STATUS_LABELS: Record<string, string> = {
  planning:    'Planning',
  in_progress: 'In progress',
  complete:    'Complete',
};
