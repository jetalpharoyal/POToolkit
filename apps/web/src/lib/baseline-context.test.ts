/**
 * Tests the pure scoring/formatting functions in @/lib/baseline-context
 * (scoreBaselineItems, formatBaselineContext) — the shared helper that feeds
 * the as-is baseline into generate-challenges, session/assist and the
 * foundation chat. The async DB loader (loadBaselineContext) is a thin
 * query+catch wrapper around these; its failure mode ('' on error) is a
 * constant and not unit-tested here.
 */
import { describe, it, expect } from 'vitest';
import { scoreBaselineItems, formatBaselineContext, type BaselineContextItem } from './baseline-context';

const ITEMS: BaselineContextItem[] = [
  { stableKey: 'BR-FNOL-001', kind: 'business_rule', summary: 'All FNOL submissions must receive a synchronous acknowledgement within 30 seconds.', sourceFile: 'product-business-rules.md', freshnessDate: '2026-07-10', confidence: 'high' },
  { stableKey: 'BR-UW-001', kind: 'business_rule', summary: 'Underwriting referrals over £50k require senior underwriter sign-off.', sourceFile: 'product-business-rules.md', freshnessDate: '2026-07-10', confidence: 'medium' },
  { stableKey: 'ADR-001', kind: 'decision', summary: 'Fraud scoring is asynchronous — acknowledgement does not wait for the fraud score.', sourceFile: 'prior-decisions.md', freshnessDate: null, confidence: 'medium' },
  { stableKey: 'JS-FNOL-001', kind: 'journey_step', summary: 'Claimant completes the digital FNOL form; 44% abandonment mid-session.', sourceFile: null, freshnessDate: '2026-07-10', confidence: 'low' },
];

describe('scoreBaselineItems', () => {
  it('returns only items sharing a >3-char keyword with the query, best first', () => {
    // BR-FNOL-001 scores 2 (fnol + acknowledgement); ADR-001 and JS-FNOL-001 score 1
    // (acknowledgement / fnol respectively); ties keep input order (stable sort).
    const matched = scoreBaselineItems('automate the FNOL acknowledgement flow', ITEMS);
    expect(matched.map(i => i.stableKey)).toEqual(['BR-FNOL-001', 'ADR-001', 'JS-FNOL-001']);
  });

  it('ignores keywords of 3 chars or fewer', () => {
    // "FNOL" is 4 chars and matches; "the"/"and" must not drive matches on their own
    const matched = scoreBaselineItems('the and for', ITEMS);
    expect(matched).toEqual([]);
  });

  it('is case-insensitive', () => {
    const matched = scoreBaselineItems('FNOL ACKNOWLEDGEMENT', ITEMS);
    expect(matched.length).toBeGreaterThan(0);
    expect(matched[0]!.stableKey).toBe('BR-FNOL-001');
  });

  it('caps the result at the limit', () => {
    const matched = scoreBaselineItems('FNOL acknowledgement fraud form', ITEMS, 2);
    expect(matched.length).toBe(2);
  });

  it('returns [] when nothing matches', () => {
    expect(scoreBaselineItems('quantum blockchain synergy', ITEMS)).toEqual([]);
  });
});

describe('formatBaselineContext', () => {
  it('renders stableKey, kind label, source, freshness and confidence', () => {
    const out = formatBaselineContext([ITEMS[0]!]);
    expect(out).toBe('- [BR-FNOL-001] (business rule · product-business-rules.md · 2026-07-10 · high confidence) All FNOL submissions must receive a synchronous acknowledgement within 30 seconds.');
  });

  it('maps kind codes to human labels', () => {
    expect(formatBaselineContext([ITEMS[3]!])).toContain('(journey step ·');
    expect(formatBaselineContext([ITEMS[2]!])).toContain('(decision ·');
  });

  it('omits missing provenance parts without dangling separators', () => {
    const out = formatBaselineContext([ITEMS[2]!]); // freshnessDate null
    expect(out).toContain('prior-decisions.md · medium confidence');
    expect(out).not.toContain('··');
    expect(out).not.toContain('null');
  });

  it('joins multiple items with newlines', () => {
    const out = formatBaselineContext(ITEMS.slice(0, 2));
    expect(out.split('\n')).toHaveLength(2);
  });
});
