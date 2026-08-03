export type SpecPhase =
  | 'foundation_input'
  | 'framing'
  | 'journey'
  | 'process'
  | 'data'
  | 'edge_cases'
  | 'nfr'
  | 'regulatory'
  | 'red_team'
  | 'synthesis'
  | 'published';

export type PlaybookId = 'insurance' | 'banking' | 'generic_saas';
export type GapClassification = 'Missing' | 'NeedsDepth' | 'Strong';

export interface Spec {
  id: string;
  tenantId: string;
  name: string;
  domainStrategyObjectId: string;
  playbook: PlaybookId;
  phase: SpecPhase;
  status: 'active' | 'published' | 'archived';
  authorId: string;
  createdAt: string;
  updatedAt: string;
}

export interface FoundationDimension {
  index: number;
  label: string;
  pillar: 'desirability' | 'viability' | 'feasibility' | 'strategic_fit' | 'regulatory';
  content: string;
  wordCount: number;
  confidencePct: number;
  completenessPct: number;
  healthPct: number;
  gapClassification: GapClassification;
  isNonDeferrable: boolean;
}

export interface GapAnalysis {
  targeted: Array<{ index: number; label: string; reason: string }>;
  accepted: Array<{ index: number; label: string }>;
  challengePlan: string;
}
