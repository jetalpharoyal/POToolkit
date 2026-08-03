/**
 * Types + pure logic for the scope-assessment agent response and the
 * deterministic scope signals. Kept llm-free so both the route and tests can
 * import this module safely (@/lib/llm throws at import time without
 * ANTHROPIC_API_KEY).
 */
import type { ImpactMapItem, ScopeAssessment, ScopeSignals, ScopeVerdict } from '@crucible/db';

export type ScopeBreadthLevel = 'focused' | 'broad' | 'very_broad';

export interface ScopeBreadth {
  level: ScopeBreadthLevel;
  reasons: string[];
}

/**
 * Deterministic scope signals — computed from the impact map itself, not the
 * LLM, so the breadth meter can't be talked out of flagging a sprawling spec.
 * Counts by deltaType; per-kind counts cover MODIFIED/NEW rows only (the rows
 * that propose changes to live behaviour).
 */
export function computeScopeSignals(impactMap: ImpactMapItem[] | null): ScopeSignals {
  const rows = impactMap ?? [];
  const changing = rows.filter(r => r.deltaType === 'MODIFIED' || r.deltaType === 'NEW');
  const countKind = (kind: string) => changing.filter(r => r.kind === kind).length;
  return {
    totalRows: rows.length,
    modified: rows.filter(r => r.deltaType === 'MODIFIED').length,
    added: rows.filter(r => r.deltaType === 'NEW').length,
    constrains: rows.filter(r => r.deltaType === 'CONSTRAINS').length,
    unchanged: rows.filter(r => r.deltaType === 'UNCHANGED' || r.deltaType === 'RETIRED').length,
    open: rows.filter(r => r.deltaType === 'OPEN').length,
    kindsTouched: new Set(changing.map(r => r.kind)).size,
    journeySteps: countKind('journey_step'),
    rules: countKind('business_rule'),
    entities: countKind('entity'),
    metrics: countKind('metric'),
    decisions: countKind('decision'),
  };
}

/**
 * Breadth score: (modified + added) + max(0, kindsTouched − 2) + (open ≥ 3 ? 1 : 0).
 * ≤4 focused, 5–8 broad, ≥9 very_broad. Reasons name each contributing factor.
 */
export function assessScopeBreadth(signals: ScopeSignals): ScopeBreadth {
  const changed = signals.modified + signals.added;
  const kindsExtra = Math.max(0, signals.kindsTouched - 2);
  const openPenalty = signals.open >= 3 ? 1 : 0;
  const score = changed + kindsExtra + openPenalty;

  const reasons: string[] = [];
  if (changed > 0) reasons.push(`${changed} proposed changes to live behaviour`);
  if (kindsExtra > 0) reasons.push(`touches ${signals.kindsTouched} kinds of current-state element`);
  if (openPenalty > 0) reasons.push(`${signals.open} unresolved current-state mappings`);

  if (score >= 9) return { level: 'very_broad', reasons };
  if (score >= 5) return { level: 'broad', reasons };
  return { level: 'focused', reasons };
}

const VERDICTS: ScopeVerdict[] = ['right_sized', 'borderline', 'too_big'];

/**
 * Parses the LLM JSON response into the verdict part of a ScopeAssessment.
 * Never throws; returns null on garbage, an invalid verdict, or missing
 * reasoning. Malformed slices are dropped rather than failing the parse.
 */
export function parseScopeAssessment(raw: string): {
  verdict: ScopeVerdict;
  reasoning: string;
  coherenceNotes: string[];
  splitSuggestion: ScopeAssessment['splitSuggestion'];
} | null {
  try {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]) as {
      verdict?: unknown;
      reasoning?: unknown;
      coherenceNotes?: unknown;
      splitSuggestion?: unknown;
    };
    if (typeof parsed.verdict !== 'string' || !VERDICTS.includes(parsed.verdict as ScopeVerdict)) return null;
    if (typeof parsed.reasoning !== 'string' || !parsed.reasoning.trim()) return null;

    const coherenceNotes = Array.isArray(parsed.coherenceNotes)
      ? parsed.coherenceNotes.filter((n): n is string => typeof n === 'string' && n.trim().length > 0).map(n => n.trim())
      : [];

    let splitSuggestion: ScopeAssessment['splitSuggestion'] = null;
    const ss = parsed.splitSuggestion;
    if (ss && typeof ss === 'object') {
      const o = ss as { approach?: unknown; slices?: unknown; parentNote?: unknown };
      if (typeof o.approach === 'string' && o.approach.trim() && Array.isArray(o.slices)) {
        const slices = o.slices
          .map(s => {
            if (!s || typeof s !== 'object') return null;
            const slice = s as { name?: unknown; scope?: unknown; rationale?: unknown; dependsOn?: unknown };
            if (typeof slice.name !== 'string' || !slice.name.trim()) return null;
            if (typeof slice.scope !== 'string' || !slice.scope.trim()) return null;
            return {
              name: slice.name.trim(),
              scope: slice.scope.trim(),
              rationale: typeof slice.rationale === 'string' ? slice.rationale.trim() : '',
              dependsOn: Array.isArray(slice.dependsOn)
                ? slice.dependsOn.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
                : [],
            };
          })
          .filter((s): s is NonNullable<typeof s> => s !== null);
        splitSuggestion = {
          approach: o.approach.trim(),
          slices,
          parentNote: typeof o.parentNote === 'string' ? o.parentNote.trim() : '',
        };
      }
    }

    return {
      verdict: parsed.verdict as ScopeVerdict,
      reasoning: parsed.reasoning.trim(),
      coherenceNotes,
      splitSuggestion,
    };
  } catch {
    return null;
  }
}
