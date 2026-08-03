/**
 * Pure parsing logic for POST /api/context/baseline/extract.
 * Kept in a standalone module so both the route and its vitest coverage can
 * import it without pulling in the LLM client (which requires env at import).
 */

export type ParsedBaselineItem = {
  kind: 'business_rule' | 'decision' | 'journey_step' | 'entity' | 'metric';
  stableKey: string;
  summary: string;
  detail: string | null;
  sourceFile: string | null;
  freshnessDate: string | null;
  confidence: 'high' | 'medium' | 'low';
};

const KINDS = ['business_rule', 'decision', 'journey_step', 'entity', 'metric'] as const;
const CONFIDENCES = ['high', 'medium', 'low'] as const;

function asOptionalString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

/**
 * Extracts and validates the JSON array from a raw LLM response.
 * Never throws: garbage input, non-array JSON, and invalid items all degrade
 * to dropped items or an empty array.
 */
export function parseBaselineExtraction(raw: string): ParsedBaselineItem[] {
  const match = raw.match(/\[[\s\S]*\]/);
  let parsed: unknown;
  try {
    parsed = JSON.parse(match?.[0] ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const items: ParsedBaselineItem[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    if (typeof e['stableKey'] !== 'string' || e['stableKey'].trim().length === 0) continue;
    if (typeof e['summary'] !== 'string' || e['summary'].trim().length === 0) continue;
    if (typeof e['kind'] !== 'string' || !(KINDS as readonly string[]).includes(e['kind'])) continue;

    items.push({
      kind: e['kind'] as ParsedBaselineItem['kind'],
      stableKey: e['stableKey'],
      summary: e['summary'],
      detail: asOptionalString(e['detail']),
      sourceFile: asOptionalString(e['sourceFile']),
      freshnessDate: asOptionalString(e['freshnessDate']),
      confidence: typeof e['confidence'] === 'string' && (CONFIDENCES as readonly string[]).includes(e['confidence'])
        ? e['confidence'] as ParsedBaselineItem['confidence']
        : 'medium',
    });
  }
  return items;
}
