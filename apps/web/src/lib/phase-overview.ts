/**
 * Types + pure logic for the phase-overview agent response and the
 * context-strength signal. Kept llm-free so both the route and tests can
 * import this module safely (@/lib/llm throws at import time without
 * ANTHROPIC_API_KEY).
 */

export type ContextStrength = 'weak' | 'fair' | 'strong';

export interface PhaseOverview {
  /** 2-4 sentences: relevant current state + what has been decided so far. */
  currentState: string;
  /** What the above means for the work of this specific phase. */
  implications: string;
  /** Set when the data provided so far is too thin to ground the overview. */
  thinContextNote: string | null;
  /** Specific information the author should supply to strengthen context. */
  missingInfo: string[];
}

/** Session phases that get an overview banner (PHASE_ORDER 3-9: framing..regulatory). */
export const OVERVIEW_PHASES = [
  'framing', 'journey', 'process', 'data', 'edge_cases', 'nfr', 'regulatory',
] as const;
export type OverviewPhase = typeof OVERVIEW_PHASES[number];

export interface ContextStrengthInput {
  /** Foundation dimensions with non-empty content. */
  filledDimensions: number;
  /** Resolved challenges with a response (decisions made so far). */
  decisions: number;
  /** Whether any as-is baseline items matched the phase query. */
  baselineMatched: boolean;
  /** Rows in the spec's stored impact map. */
  impactMapRows: number;
}

/**
 * Deterministic context-strength signal — computed from the data itself, not
 * the LLM, so it can't be talked out of flagging weak context.
 * Score: dims (0-2) + decisions ≥3 (1) + baseline matched (1) + impact map (1).
 * ≥4 strong, ≥2 fair, else weak.
 */
export function assessContextStrength(input: ContextStrengthInput): ContextStrength {
  let score = 0;
  if (input.filledDimensions >= 5) score += 2;
  else if (input.filledDimensions >= 3) score += 1;
  if (input.decisions >= 3) score += 1;
  if (input.baselineMatched) score += 1;
  if (input.impactMapRows > 0) score += 1;
  if (score >= 4) return 'strong';
  if (score >= 2) return 'fair';
  return 'weak';
}

/**
 * Parses the LLM JSON response into a PhaseOverview. Never throws;
 * returns null on garbage or missing required fields.
 */
export function parsePhaseOverview(raw: string): PhaseOverview | null {
  try {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]) as {
      currentState?: unknown;
      implications?: unknown;
      thinContextNote?: unknown;
      missingInfo?: unknown;
    };
    if (typeof parsed.currentState !== 'string' || !parsed.currentState.trim()) return null;
    if (typeof parsed.implications !== 'string' || !parsed.implications.trim()) return null;
    return {
      currentState: parsed.currentState.trim(),
      implications: parsed.implications.trim(),
      thinContextNote: typeof parsed.thinContextNote === 'string' && parsed.thinContextNote.trim()
        ? parsed.thinContextNote.trim()
        : null,
      missingInfo: Array.isArray(parsed.missingInfo)
        ? parsed.missingInfo.filter((m): m is string => typeof m === 'string' && m.trim().length > 0).map(m => m.trim()).slice(0, 4)
        : [],
    };
  } catch {
    return null;
  }
}
