/**
 * Handoff context builders — pure derivations for the spec markdown export.
 * Decisions log, risk register, scope summary and impact map appended after the
 * five layers. Kept llm-free so the route and tests can import this module
 * safely. The derivation rules mirror apps/engine/src/lib/handoffContext.ts —
 * both surfaces must ship the exact same payload.
 */
import type { ImpactMapItem, ScopeAssessment } from '@crucible/db';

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

/** Closed challenges with a written response, insertion order preserved, capped at 25. */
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

/** Compact scope summary for the export; null when the spec has no assessment. */
export function summarizeScopeAssessment(sa: ScopeAssessment | null): ScopeAssessmentSummary | null {
  if (!sa) return null;
  return {
    verdict: sa.verdict,
    reasoning: sa.reasoning,
    override: sa.override ? { decision: sa.override.decision, rationale: sa.override.rationale } : null,
    splitSlices: (sa.splitSuggestion?.slices ?? []).map((s) => ({ name: s.name, dependsOn: s.dependsOn })),
  };
}

// ── Markdown renderers — section bodies only (the route adds ## headers). ────
// Each returns '' for empty/null input so the route omits the section cleanly.

export function decisionsToMd(decisions: DecisionEntry[]): string {
  if (!decisions.length) return '';
  const out: string[] = [];
  for (const d of decisions) {
    out.push(`- **[${d.phase ?? 'general'}]** ${d.title}${d.resolutionType ? ` — _${d.resolutionType}_` : ''}`);
    out.push(`  > ${d.response}`);
  }
  return out.join('\n');
}

export function riskRegisterToMd(register: RiskRegisterEntry[]): string {
  if (!register.length) return '';
  return register
    .map((r) => `- **${r.severity.toUpperCase()}** ${r.title} _(${r.resolutionType})_${r.rationale ? ` — ${r.rationale}` : ''}`)
    .join('\n');
}

export function scopeAssessmentToMd(summary: ScopeAssessmentSummary | null): string {
  if (!summary) return '';
  const out: string[] = [`**Verdict:** ${summary.verdict}`, '', summary.reasoning];
  if (summary.override) out.push('', `**Decision:** ${summary.override.decision} — ${summary.override.rationale}`);
  if (summary.splitSlices.length) {
    out.push('', '**Split suggestion:**');
    for (const s of summary.splitSlices) {
      out.push(`- **${s.name}**${s.dependsOn.length ? ` — dependsOn: ${s.dependsOn.join(', ')}` : ''}`);
    }
  }
  return out.join('\n');
}

export function impactMapToMd(rows: ImpactMapItem[] | null): string {
  if (!rows?.length) return '';
  return rows.map((r) => `- [\`${r.stableKey}\`] **${r.deltaType}** (${r.kind}): ${r.summary}`).join('\n');
}
