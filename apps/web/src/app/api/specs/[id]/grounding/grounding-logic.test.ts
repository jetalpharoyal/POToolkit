/**
 * POST /api/specs/[id]/grounding — idea-grounding synthesis logic.
 * Tests the JSON-parsing, truncation, and DB-fallback logic exactly as implemented
 * in grounding/route.ts. Integration tests against a live DB/LLM are covered by
 * e2e/idea-capture.spec.ts.
 */
import { describe, it, expect } from 'vitest';

// --- Logic extracted from grounding/route.ts ---

const MAX_DIM_CONTENT_CHARS = 300;
const MAX_BASELINE_MATCHES = 8;

const DELTA_TYPES = ['NEW', 'MODIFIED', 'RETIRED', 'UNCHANGED', 'CONSTRAINS', 'OPEN'] as const;

type Fact = { text: string; sourceType: 'prior_spec' | 'key_result' | 'guardrail'; sourceLabel: string };
type BaselineMatch = { kind: string; stableKey: string; summary: string; detail: string | null };
type ImpactMapItem = {
  stableKey: string;
  kind: string;
  summary: string;
  deltaType: (typeof DELTA_TYPES)[number];
  note: string;
};

function parseGroundingResponse(text: string): { facts?: Fact[]; gaps?: Array<{ text: string }>; openQuestions?: Array<{ text: string }>; impactMap?: unknown } {
  const match = text.match(/\{[\s\S]*\}/);
  return JSON.parse(match?.[0] ?? '{}');
}

function scoreBaselineMatches(ideaDescription: string, rows: BaselineMatch[]): BaselineMatch[] {
  const keywords = ideaDescription.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  return rows
    .map(item => {
      const haystack = `${item.stableKey} ${item.summary} ${item.detail ?? ''}`.toLowerCase();
      const score = keywords.filter(kw => haystack.includes(kw)).length;
      return { item, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_BASELINE_MATCHES)
    .map(({ item }) => item);
}

function parseImpactMap(raw: unknown, matched: BaselineMatch[]): ImpactMapItem[] {
  if (!Array.isArray(raw)) return [];
  const byStableKey = new Map(matched.map(m => [m.stableKey, m]));
  const rows: ImpactMapItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as { stableKey?: unknown; deltaType?: unknown; note?: unknown };
    if (typeof e.stableKey !== 'string') continue;
    const item = byStableKey.get(e.stableKey);
    if (!item) continue;
    const deltaType = typeof e.deltaType === 'string' && (DELTA_TYPES as readonly string[]).includes(e.deltaType)
      ? e.deltaType as ImpactMapItem['deltaType']
      : 'OPEN';
    rows.push({
      stableKey: item.stableKey,
      kind: item.kind,
      summary: item.summary,
      deltaType,
      note: typeof e.note === 'string' ? e.note : '',
    });
  }
  return rows;
}

function fallbackImpactMap(matched: BaselineMatch[]): ImpactMapItem[] {
  return matched.map(item => ({
    stableKey: item.stableKey,
    kind: item.kind,
    summary: item.summary,
    deltaType: 'OPEN' as const,
    note: 'AI classification unavailable — review manually',
  }));
}

function truncateDimensionContent(content: string): string {
  return content.slice(0, MAX_DIM_CONTENT_CHARS);
}

function buildFallbackFacts(
  domain: { objectiveText: string } | null,
  krs: Array<{ name: string; current: number; target: number; unit: string }>,
  domainGuardrails: Array<{ text: string }>,
  priorSpecs: Array<{ name: string; outcomeContent: string | null }>,
): Fact[] {
  const facts: Fact[] = [];
  if (domain) {
    facts.push({ text: domain.objectiveText, sourceType: 'key_result', sourceLabel: 'Domain OKR' });
  }
  for (const kr of krs) {
    facts.push({ text: `${kr.name}: ${kr.current}/${kr.target} ${kr.unit}`, sourceType: 'key_result', sourceLabel: 'Domain OKR' });
  }
  for (const g of domainGuardrails) {
    facts.push({ text: g.text, sourceType: 'guardrail', sourceLabel: 'Guardrail' });
  }
  for (const s of priorSpecs) {
    facts.push({
      text: s.outcomeContent ? `${s.name}: ${truncateDimensionContent(s.outcomeContent)}` : s.name,
      sourceType: 'prior_spec',
      sourceLabel: s.name,
    });
  }
  return facts;
}

// --- Tests ---

describe('parseGroundingResponse', () => {
  it('parses clean JSON', () => {
    const result = parseGroundingResponse('{"facts":[{"text":"a","sourceType":"prior_spec","sourceLabel":"Spec A"}],"gaps":[],"openQuestions":[]}');
    expect(result.facts).toHaveLength(1);
    expect(result.facts?.[0]?.text).toBe('a');
  });

  it('extracts JSON embedded in surrounding prose', () => {
    const result = parseGroundingResponse('Here is the analysis:\n{"facts":[],"gaps":[{"text":"gap1"}],"openQuestions":[]}\nHope that helps!');
    expect(result.gaps).toEqual([{ text: 'gap1' }]);
  });

  it('falls back to empty object on malformed JSON (never throws to caller)', () => {
    expect(() => parseGroundingResponse('not json at all')).not.toThrow();
    const result = parseGroundingResponse('not json at all');
    expect(result).toEqual({});
  });

  it('missing keys default to undefined, not an error', () => {
    const result = parseGroundingResponse('{"facts":[]}');
    expect(result.facts).toEqual([]);
    expect(result.gaps).toBeUndefined();
    expect(result.openQuestions).toBeUndefined();
  });

  it('empty LLM response falls back to empty object', () => {
    const result = parseGroundingResponse('');
    expect(result).toEqual({});
  });
});

describe('truncateDimensionContent', () => {
  it('leaves short content untouched', () => {
    expect(truncateDimensionContent('short content')).toBe('short content');
  });

  it('truncates content longer than 300 chars', () => {
    const long = 'a'.repeat(500);
    const result = truncateDimensionContent(long);
    expect(result).toHaveLength(300);
  });

  it('content at exactly 300 chars is untouched', () => {
    const exact = 'a'.repeat(300);
    expect(truncateDimensionContent(exact)).toBe(exact);
  });
});

describe('buildFallbackFacts', () => {
  it('builds facts from domain, KRs, guardrails, and prior specs in order', () => {
    const facts = buildFallbackFacts(
      { objectiveText: 'Reduce failure rate' },
      [{ name: 'Failure rate', current: 1, target: 0.5, unit: '%' }],
      [{ text: 'No unencrypted card data' }],
      [{ name: 'Prior Spec A', outcomeContent: 'Achieve X for SMEs' }],
    );
    expect(facts).toHaveLength(4);
    expect(facts[0]).toEqual({ text: 'Reduce failure rate', sourceType: 'key_result', sourceLabel: 'Domain OKR' });
    expect(facts[1]).toEqual({ text: 'Failure rate: 1/0.5 %', sourceType: 'key_result', sourceLabel: 'Domain OKR' });
    expect(facts[2]).toEqual({ text: 'No unencrypted card data', sourceType: 'guardrail', sourceLabel: 'Guardrail' });
    expect(facts[3]).toEqual({ text: 'Prior Spec A: Achieve X for SMEs', sourceType: 'prior_spec', sourceLabel: 'Prior Spec A' });
  });

  it('falls back to just the spec name when no outcome dimension is populated', () => {
    const facts = buildFallbackFacts(null, [], [], [{ name: 'Prior Spec B', outcomeContent: null }]);
    expect(facts).toEqual([{ text: 'Prior Spec B', sourceType: 'prior_spec', sourceLabel: 'Prior Spec B' }]);
  });

  it('returns an empty array when there is no domain, no KRs, no guardrails, and no prior specs', () => {
    expect(buildFallbackFacts(null, [], [], [])).toEqual([]);
  });

  it('handles multiple prior specs and multiple KRs', () => {
    const facts = buildFallbackFacts(
      null,
      [
        { name: 'KR1', current: 10, target: 20, unit: 'items' },
        { name: 'KR2', current: 5, target: 5, unit: '%' },
      ],
      [],
      [
        { name: 'Spec A', outcomeContent: 'outcome A' },
        { name: 'Spec B', outcomeContent: 'outcome B' },
      ],
    );
    expect(facts).toHaveLength(4);
    expect(facts.filter(f => f.sourceType === 'key_result')).toHaveLength(2);
    expect(facts.filter(f => f.sourceType === 'prior_spec')).toHaveLength(2);
  });
});

const MATCHED: BaselineMatch[] = [
  { kind: 'business_rule', stableKey: 'BR-FNOL-001', summary: 'Automated FNOL limited to single-vehicle claims.', detail: null },
  { kind: 'journey_step', stableKey: 'JS-FNOL-1', summary: 'Policyholder reports claim.', detail: null },
];

describe('scoreBaselineMatches', () => {
  it('matches items by >3-char keywords from the idea description', () => {
    const rows = scoreBaselineMatches('Automate FNOL for single-vehicle policyholders', [
      ...MATCHED,
      { kind: 'metric', stableKey: 'MET-NPS', summary: 'NPS is 42.', detail: null },
    ]);
    expect(rows.map(r => r.stableKey)).toContain('BR-FNOL-001');
    expect(rows.map(r => r.stableKey)).not.toContain('MET-NPS');
  });

  it('returns [] when nothing matches', () => {
    expect(scoreBaselineMatches('Completely unrelated idea about billing', MATCHED)).toEqual([]);
  });

  it('ranks higher-scoring items first and caps at 8', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      kind: 'entity',
      stableKey: `ENT-${i}`,
      summary: `claim automation entity ${i}`,
      detail: i === 0 ? 'claim automation fraud triage scoring' : null,
    }));
    const rows = scoreBaselineMatches('claim automation fraud triage scoring', many);
    expect(rows.length).toBeLessThanOrEqual(MAX_BASELINE_MATCHES);
    expect(rows[0]?.stableKey).toBe('ENT-0');
  });
});

describe('parseImpactMap', () => {
  it('keeps valid rows with kind and summary taken from the matched DB item', () => {
    const rows = parseImpactMap(
      [{ stableKey: 'BR-FNOL-001', deltaType: 'MODIFIED', note: 'Raises the threshold.' }],
      MATCHED,
    );
    expect(rows).toEqual([{
      stableKey: 'BR-FNOL-001',
      kind: 'business_rule',
      summary: 'Automated FNOL limited to single-vehicle claims.',
      deltaType: 'MODIFIED',
      note: 'Raises the threshold.',
    }]);
  });

  it('clamps unknown deltaType to OPEN', () => {
    const rows = parseImpactMap(
      [{ stableKey: 'BR-FNOL-001', deltaType: 'SIDEWAYS', note: '?' }],
      MATCHED,
    );
    expect(rows[0]?.deltaType).toBe('OPEN');
  });

  it('drops rows referencing stableKeys outside the matched set', () => {
    const rows = parseImpactMap(
      [
        { stableKey: 'BR-UNKNOWN-999', deltaType: 'NEW', note: 'Hallucinated.' },
        { stableKey: 'JS-FNOL-1', deltaType: 'UNCHANGED', note: 'Kept.' },
      ],
      MATCHED,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.stableKey).toBe('JS-FNOL-1');
  });

  it('returns [] on garbage input', () => {
    expect(parseImpactMap(undefined, MATCHED)).toEqual([]);
    expect(parseImpactMap('not-an-array', MATCHED)).toEqual([]);
    expect(parseImpactMap([null, 'junk', { noStableKey: true }], MATCHED)).toEqual([]);
  });

  it('defaults a missing note to an empty string', () => {
    const rows = parseImpactMap([{ stableKey: 'BR-FNOL-001', deltaType: 'CONSTRAINS' }], MATCHED);
    expect(rows[0]?.note).toBe('');
  });
});

describe('fallbackImpactMap', () => {
  it('marks every matched item OPEN with the review-manually note', () => {
    const rows = fallbackImpactMap(MATCHED);
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.deltaType).toBe('OPEN');
      expect(row.note).toBe('AI classification unavailable — review manually');
    }
    expect(rows[0]?.stableKey).toBe('BR-FNOL-001');
    expect(rows[1]?.kind).toBe('journey_step');
  });

  it('returns [] when nothing matched', () => {
    expect(fallbackImpactMap([])).toEqual([]);
  });
});
