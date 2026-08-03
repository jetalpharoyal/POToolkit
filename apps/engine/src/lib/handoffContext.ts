/**
 * Handoff context builders — pure derivations for the MCP GET /spec/:id payload.
 * Turns raw challenge rows + spec scope assessment into the decisions log, risk
 * register, caution instruction and scope summary shipped to consuming agents.
 * Kept side-effect free so the web surface can re-use the exact same rules.
 */
import type { ScopeAssessment } from '@crucible/db';

const MAX_ENTRIES = 25;
const MAX_RESPONSE_CHARS = 300;

/** Narrow row shape — the route selects exactly these fields from `challenges`. */
export interface ChallengeRow {
  phase: string | null;
  title: string;
  source: string;
  severity: string;
  resolutionType: string | null;
  response: string | null;
  status: string;
  createdAt: Date;
}

export interface DecisionEntry {
  phase: string | null;
  title: string;
  source: string;
  resolutionType: string | null;
  response: string;
}

export interface RiskRegisterEntry {
  severity: string;
  title: string;
  resolutionType: string;
  rationale: string;
}

export interface ScopeAssessmentSummary {
  verdict: ScopeAssessment['verdict'];
  reasoning: string;
  override: { decision: 'proceed' | 'split'; rationale: string } | null;
  splitSlices: { name: string; dependsOn: string[] }[];
}

const SEVERITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const RISK_RESOLUTION_TYPES = new Set(['deferred', 'accepted', 'wont_fix']);

/** Closed challenges with a written response, oldest-first order preserved, capped at 25. */
export function buildDecisionsLog(rows: ChallengeRow[]): DecisionEntry[] {
  return rows
    .filter((r) => r.status !== 'open' && r.response !== null && r.response.trim().length > 0)
    .slice(0, MAX_ENTRIES)
    .map((r) => ({
      phase: r.phase,
      title: r.title,
      source: r.source,
      resolutionType: r.resolutionType,
      response: r.response!.slice(0, MAX_RESPONSE_CHARS),
    }));
}

/** Deferred/accepted/wont_fix challenges, sorted critical → low, capped at 25. */
export function buildRiskRegister(rows: ChallengeRow[]): RiskRegisterEntry[] {
  return rows
    .filter((r) => r.resolutionType !== null && RISK_RESOLUTION_TYPES.has(r.resolutionType))
    .map((r) => ({
      severity: r.severity,
      title: r.title,
      resolutionType: r.resolutionType!,
      rationale: r.response ?? '',
    }))
    .sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 4) - (SEVERITY_ORDER[b.severity] ?? 4))
    .slice(0, MAX_ENTRIES);
}

/** Caution header text when high/critical risks ship with the spec; null when none. */
export function buildCautionInstruction(register: RiskRegisterEntry[]): string | null {
  const count = register.filter((r) => r.severity === 'high' || r.severity === 'critical').length;
  if (count === 0) return null;
  return `CAUTION: ${count} deferred/accepted high-or-critical risk(s) ship with this spec. Review the risk register before building on affected behaviour.`;
}

/** Compact scope summary for the handoff payload; null when the spec has no assessment. */
export function summarizeScopeAssessment(sa: ScopeAssessment | null): ScopeAssessmentSummary | null {
  if (!sa) return null;
  return {
    verdict: sa.verdict,
    reasoning: sa.reasoning,
    override: sa.override ? { decision: sa.override.decision, rationale: sa.override.rationale } : null,
    splitSlices: (sa.splitSuggestion?.slices ?? []).map((s) => ({ name: s.name, dependsOn: s.dependsOn })),
  };
}
