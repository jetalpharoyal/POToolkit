/**
 * Tests the pure scope-assessment logic (@/lib/scope-assessment —
 * computeScopeSignals, assessScopeBreadth, parseScopeAssessment, used by
 * api/specs/[id]/scope-assessment/route.ts). Mirror-of-implementation style
 * per repo convention: the module is llm-free so it is imported directly.
 */
import { describe, it, expect } from 'vitest';
import type { ImpactMapItem, ScopeSignals } from '@crucible/db';
import { computeScopeSignals, assessScopeBreadth, parseScopeAssessment } from './scope-assessment';

const row = (stableKey: string, kind: string, deltaType: ImpactMapItem['deltaType']): ImpactMapItem => ({
  stableKey, kind, summary: `${kind} ${stableKey}`, deltaType, note: '',
});

const zeroSignals: ScopeSignals = {
  totalRows: 0, modified: 0, added: 0, constrains: 0, unchanged: 0, open: 0,
  kindsTouched: 0, journeySteps: 0, rules: 0, entities: 0, metrics: 0, decisions: 0,
};

describe('computeScopeSignals', () => {
  it('returns zeros for null and empty impact maps', () => {
    expect(computeScopeSignals(null)).toEqual(zeroSignals);
    expect(computeScopeSignals([])).toEqual(zeroSignals);
  });

  it('counts deltaTypes, with RETIRED folded into unchanged', () => {
    const signals = computeScopeSignals([
      row('BR-1', 'business_rule', 'MODIFIED'),
      row('JS-1', 'journey_step', 'MODIFIED'),
      row('JS-2', 'journey_step', 'NEW'),
      row('BR-2', 'business_rule', 'CONSTRAINS'),
      row('EN-1', 'entity', 'UNCHANGED'),
      row('BR-3', 'business_rule', 'RETIRED'),
      row('JS-3', 'journey_step', 'OPEN'),
    ]);
    expect(signals.totalRows).toBe(7);
    expect(signals.modified).toBe(2);
    expect(signals.added).toBe(1);
    expect(signals.constrains).toBe(1);
    expect(signals.unchanged).toBe(2);
    expect(signals.open).toBe(1);
  });

  it('counts distinct kinds and per-kind totals over MODIFIED/NEW rows only', () => {
    const signals = computeScopeSignals([
      row('JS-1', 'journey_step', 'MODIFIED'),
      row('JS-2', 'journey_step', 'NEW'),
      row('BR-1', 'business_rule', 'NEW'),
      row('EN-1', 'entity', 'MODIFIED'),
      row('MT-1', 'metric', 'NEW'),
      row('DC-1', 'decision', 'NEW'),
      row('JS-9', 'journey_step', 'UNCHANGED'),
      row('BR-9', 'business_rule', 'CONSTRAINS'),
    ]);
    expect(signals.kindsTouched).toBe(5);
    expect(signals.journeySteps).toBe(2);
    expect(signals.rules).toBe(1);
    expect(signals.entities).toBe(1);
    expect(signals.metrics).toBe(1);
    expect(signals.decisions).toBe(1);
  });
});

describe('assessScopeBreadth', () => {
  const sig = (over: Partial<ScopeSignals>): ScopeSignals => ({ ...zeroSignals, ...over });

  it('empty signals are focused with no reasons', () => {
    expect(assessScopeBreadth(zeroSignals)).toEqual({ level: 'focused', reasons: [] });
  });

  it('score of exactly 4 is focused, 5 is broad, 9 is very_broad', () => {
    expect(assessScopeBreadth(sig({ modified: 4 })).level).toBe('focused');
    expect(assessScopeBreadth(sig({ modified: 5 })).level).toBe('broad');
    expect(assessScopeBreadth(sig({ modified: 9 })).level).toBe('very_broad');
  });

  it('extra kinds beyond two add to the score and the reasons', () => {
    // 2 changed + (4 kinds − 2) = 4 → focused; one more kind tips to broad
    const base = sig({ modified: 2, kindsTouched: 4 });
    expect(assessScopeBreadth(base).level).toBe('focused');
    const broader = assessScopeBreadth(sig({ modified: 2, kindsTouched: 5 }));
    expect(broader.level).toBe('broad');
    expect(broader.reasons).toContain('touches 5 kinds of current-state element');
  });

  it('three or more open rows add one to the score and a reason', () => {
    expect(assessScopeBreadth(sig({ modified: 4, open: 2 })).level).toBe('focused');
    const withOpen = assessScopeBreadth(sig({ modified: 4, open: 3 }));
    expect(withOpen.level).toBe('broad');
    expect(withOpen.reasons).toContain('3 unresolved current-state mappings');
  });

  it('names each contributing factor in the reasons', () => {
    const { reasons } = assessScopeBreadth(sig({ modified: 3, added: 2, kindsTouched: 4, open: 5 }));
    expect(reasons).toEqual([
      '5 proposed changes to live behaviour',
      'touches 4 kinds of current-state element',
      '5 unresolved current-state mappings',
    ]);
  });
});

describe('parseScopeAssessment', () => {
  const VALID = JSON.stringify({
    verdict: 'too_big',
    reasoning: 'Merges digital intake [JS-1] with a broker portal rebuild [JS-7] — two independent capabilities.',
    coherenceNotes: ['Intake changes cite JS-1..JS-4 only', 'Broker portal has no shared actors with intake'],
    splitSuggestion: {
      approach: 'Split along actor seams: claimant self-service vs broker operations.',
      slices: [
        { name: 'Digital intake', scope: 'FNOL self-service capture [JS-1..JS-4]', rationale: 'Ships independently to claimants', dependsOn: [] },
        { name: 'Broker portal', scope: 'Broker submission and tracking [JS-7]', rationale: 'Depends on shared claim entity from intake', dependsOn: ['Digital intake', 3, ''] },
      ],
      parentNote: 'Keep the parent spec as the umbrella OKR link.',
    },
  });

  it('parses a valid response with slices', () => {
    const out = parseScopeAssessment(VALID);
    expect(out).not.toBeNull();
    expect(out!.verdict).toBe('too_big');
    expect(out!.reasoning).toContain('broker portal');
    expect(out!.coherenceNotes).toHaveLength(2);
    expect(out!.splitSuggestion!.approach).toContain('actor seams');
    expect(out!.splitSuggestion!.slices).toHaveLength(2);
    expect(out!.splitSuggestion!.slices[0]!.name).toBe('Digital intake');
    // non-string / blank dependsOn entries are dropped
    expect(out!.splitSuggestion!.slices[1]!.dependsOn).toEqual(['Digital intake']);
    expect(out!.splitSuggestion!.parentNote).toContain('umbrella');
  });

  it('extracts JSON embedded in surrounding prose', () => {
    const out = parseScopeAssessment(`Assessment:\n${VALID}\nDone.`);
    expect(out).not.toBeNull();
    expect(out!.verdict).toBe('too_big');
  });

  it('returns null on an invalid verdict', () => {
    expect(parseScopeAssessment(JSON.stringify({ verdict: 'huge', reasoning: 'x' }))).toBeNull();
    expect(parseScopeAssessment(JSON.stringify({ reasoning: 'x' }))).toBeNull();
  });

  it('returns null on missing or blank reasoning', () => {
    expect(parseScopeAssessment(JSON.stringify({ verdict: 'right_sized' }))).toBeNull();
    expect(parseScopeAssessment(JSON.stringify({ verdict: 'right_sized', reasoning: '  ' }))).toBeNull();
  });

  it('returns null on garbage', () => {
    expect(parseScopeAssessment('not json at all')).toBeNull();
  });

  it('drops malformed slices but keeps well-formed ones', () => {
    const out = parseScopeAssessment(JSON.stringify({
      verdict: 'borderline',
      reasoning: 'Mostly coherent; reporting slice could ship later.',
      splitSuggestion: {
        approach: 'Defer reporting.',
        slices: [
          { name: 'Core claims', scope: 'Intake + triage' },
          { name: '', scope: 'no name' },
          { name: 'No scope' },
          'garbage',
        ],
      },
    }));
    expect(out!.splitSuggestion!.slices).toHaveLength(1);
    expect(out!.splitSuggestion!.slices[0]!).toEqual({
      name: 'Core claims', scope: 'Intake + triage', rationale: '', dependsOn: [],
    });
    expect(out!.splitSuggestion!.parentNote).toBe('');
  });

  it('nulls splitSuggestion when approach or slices are missing', () => {
    const noApproach = parseScopeAssessment(JSON.stringify({
      verdict: 'right_sized', reasoning: 'One capability.',
      splitSuggestion: { slices: [{ name: 'a', scope: 'b' }] },
    }));
    expect(noApproach!.splitSuggestion).toBeNull();
    const noSlices = parseScopeAssessment(JSON.stringify({
      verdict: 'right_sized', reasoning: 'One capability.',
      splitSuggestion: { approach: 'x' },
    }));
    expect(noSlices!.splitSuggestion).toBeNull();
  });

  it('defaults coherenceNotes to [] and filters blanks when absent or malformed', () => {
    const absent = parseScopeAssessment(JSON.stringify({ verdict: 'right_sized', reasoning: 'Fine.' }));
    expect(absent!.coherenceNotes).toEqual([]);
    const padded = parseScopeAssessment(JSON.stringify({
      verdict: 'right_sized', reasoning: 'Fine.', coherenceNotes: ['a', '', 3, 'b'],
    }));
    expect(padded!.coherenceNotes).toEqual(['a', 'b']);
  });
});
