/**
 * POST /api/context/baseline/extract — baseline extraction parsing logic.
 * Tests parseBaselineExtraction from extract/parse-baseline.ts (the exact module
 * the route uses). Integration against a live DB/LLM is not covered here.
 */
import { describe, it, expect } from 'vitest';
import { parseBaselineExtraction } from './extract/parse-baseline';

describe('parseBaselineExtraction', () => {
  it('parses a valid mixed array', () => {
    const raw = JSON.stringify([
      { kind: 'business_rule', stableKey: 'BR-FNOL-001', summary: 'Automated FNOL limited to single-vehicle claims.', detail: 'Threshold £5,000.', sourceFile: 'rules.md', freshnessDate: '2026-07-10', confidence: 'high' },
      { kind: 'metric', stableKey: 'MET-FNOL-CYCLE', summary: 'Average FNOL cycle time is 4.2 days.', confidence: 'low' },
    ]);
    const items = parseBaselineExtraction(raw);
    expect(items).toHaveLength(2);
    expect(items[0]).toEqual({
      kind: 'business_rule',
      stableKey: 'BR-FNOL-001',
      summary: 'Automated FNOL limited to single-vehicle claims.',
      detail: 'Threshold £5,000.',
      sourceFile: 'rules.md',
      freshnessDate: '2026-07-10',
      confidence: 'high',
    });
    expect(items[1]?.detail).toBeNull();
    expect(items[1]?.sourceFile).toBeNull();
    expect(items[1]?.confidence).toBe('low');
  });

  it('extracts the array embedded in surrounding prose', () => {
    const raw = 'Here are the facts:\n[{"kind":"entity","stableKey":"ENT-CLAIM","summary":"Claim entity."}]\nDone.';
    const items = parseBaselineExtraction(raw);
    expect(items).toHaveLength(1);
    expect(items[0]?.stableKey).toBe('ENT-CLAIM');
  });

  it('returns [] on garbage input and never throws', () => {
    expect(() => parseBaselineExtraction('not json at all')).not.toThrow();
    expect(parseBaselineExtraction('not json at all')).toEqual([]);
    expect(parseBaselineExtraction('')).toEqual([]);
    expect(parseBaselineExtraction('[{broken json')).toEqual([]);
  });

  it('returns [] on non-array JSON', () => {
    expect(parseBaselineExtraction('{"kind":"entity","stableKey":"ENT-X","summary":"x"}')).toEqual([]);
    expect(parseBaselineExtraction('42')).toEqual([]);
    expect(parseBaselineExtraction('"a string"')).toEqual([]);
  });

  it('drops items missing stableKey or summary, keeps valid siblings', () => {
    const raw = JSON.stringify([
      { kind: 'entity', stableKey: 'ENT-OK', summary: 'Valid entity.' },
      { kind: 'entity', summary: 'Missing stable key.' },
      { kind: 'entity', stableKey: 'ENT-NO-SUMMARY' },
      'not-an-object',
      null,
    ]);
    const items = parseBaselineExtraction(raw);
    expect(items).toHaveLength(1);
    expect(items[0]?.stableKey).toBe('ENT-OK');
  });

  it('drops items with an invalid kind', () => {
    const raw = JSON.stringify([
      { kind: 'policy', stableKey: 'POL-001', summary: 'Not a valid kind.' },
      { kind: 'decision', stableKey: 'DEC-001', summary: 'Valid decision.' },
    ]);
    const items = parseBaselineExtraction(raw);
    expect(items).toHaveLength(1);
    expect(items[0]?.kind).toBe('decision');
  });

  it('clamps invalid confidence to medium and defaults missing optional fields', () => {
    const raw = JSON.stringify([
      { kind: 'journey_step', stableKey: 'JS-FNOL-1', summary: 'Policyholder reports claim.', confidence: 'very-high' },
      { kind: 'journey_step', stableKey: 'JS-FNOL-2', summary: 'Claim is triaged.' },
    ]);
    const items = parseBaselineExtraction(raw);
    expect(items).toHaveLength(2);
    expect(items[0]?.confidence).toBe('medium');
    expect(items[1]?.confidence).toBe('medium');
    expect(items[1]?.freshnessDate).toBeNull();
  });
});
