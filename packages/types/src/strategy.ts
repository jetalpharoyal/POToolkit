export type PortfolioLevel = 'enterprise' | 'portfolio' | 'product' | 'domain';

export interface KeyResult {
  id: string;
  name: string;
  target: number;
  current: number;
  unit: string;
  healthPct: number;
}

export interface StrategyObject {
  id: string;
  tenantId: string;
  objectiveText: string;
  level: PortfolioLevel;
  parentNodeId: string | null;
  ownerId: string;
  validUntil: string;
  status: 'active' | 'archived' | 'draft';
  activePlaybook: string;
  keyResults: KeyResult[];
  guardrails: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateStrategyObjectInput {
  objectiveText: string;
  level: PortfolioLevel;
  parentNodeId?: string;
  metrics: Array<{ name: string; target: number; unit: string }>;
  guardrails?: string[];
  ownerId: string;
  validUntil: string;
}
