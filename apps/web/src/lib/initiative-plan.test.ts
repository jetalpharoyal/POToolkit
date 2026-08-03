/**
 * Tests the pure initiative-plan logic (@/lib/initiative-plan —
 * parseInitiativePlan, detectCycle, breakCycles, validateCoverage, used by
 * api/initiatives routes). Mirror-of-implementation style per repo convention:
 * the module is llm-free so it is imported directly.
 */
import { describe, it, expect } from 'vitest';
import { parseInitiativePlan, detectCycle, breakCycles, validateCoverage } from './initiative-plan';

const VALID = JSON.stringify({
  epics: [
    { tempId: 'E1', name: 'Digital intake', scope: 'FNOL self-service capture', rationale: 'Ships to claimants first', dependsOn: [] },
    { tempId: 'E2', name: 'Broker portal', scope: 'Broker submission and tracking', rationale: 'Reuses intake claim entity', dependsOn: ['E1'] },
    { tempId: 'E3', name: 'Reporting', scope: 'MI extracts', dependsOn: ['E1', 'E2'] },
  ],
  coverageMatrix: { 'REQ-1': 'E1', 'REQ-2': 'E2', 'REQ-3': 'E3' },
  requirements: { 'REQ-1': 'Claimant can submit FNOL online', 'REQ-2': 'Broker can track submissions', 'REQ-3': 'Ops can export MI' },
});

describe('parseInitiativePlan', () => {
  it('parses a valid plan with epics, coverage and requirements', () => {
    const out = parseInitiativePlan(VALID);
    expect(out).not.toBeNull();
    expect(out!.epics).toHaveLength(3);
    expect(out!.epics[0]!).toEqual({
      tempId: 'E1', name: 'Digital intake', scope: 'FNOL self-service capture',
      rationale: 'Ships to claimants first', dependsOn: [],
    });
    expect(out!.epics[2]!.dependsOn).toEqual(['E1', 'E2']);
    expect(out!.epics[2]!.rationale).toBe(''); // missing rationale defaults to ''
    expect(out!.coverageMatrix).toEqual({ 'REQ-1': 'E1', 'REQ-2': 'E2', 'REQ-3': 'E3' });
    expect(out!.requirements['REQ-2']).toContain('Broker');
  });

  it('extracts JSON embedded in surrounding prose', () => {
    const out = parseInitiativePlan(`Here is the plan:\n${VALID}\nHope this helps.`);
    expect(out).not.toBeNull();
    expect(out!.epics).toHaveLength(3);
  });

  it('returns null on garbage', () => {
    expect(parseInitiativePlan('not json at all')).toBeNull();
    expect(parseInitiativePlan('{"epics": "nope"}')).toBeNull();
    expect(parseInitiativePlan('{"epics": []}')).toBeNull();
    expect(parseInitiativePlan('{}')).toBeNull();
  });

  it('drops malformed epics (missing scope/name/tempId) but keeps well-formed ones', () => {
    const out = parseInitiativePlan(JSON.stringify({
      epics: [
        { tempId: 'E1', name: 'Good', scope: 'Fine' },
        { tempId: 'E2', name: 'No scope' },
        { tempId: 'E3', scope: 'No name' },
        { name: 'No tempId', scope: 'x' },
        'garbage',
      ],
    }));
    expect(out!.epics).toHaveLength(1);
    expect(out!.epics[0]!.tempId).toBe('E1');
  });

  it('drops dangling dependsOn refs and coverage entries pointing at unknown tempIds', () => {
    const out = parseInitiativePlan(JSON.stringify({
      epics: [
        { tempId: 'E1', name: 'A', scope: 'a', dependsOn: ['E9', 3, '', 'E1'] },
        { tempId: 'E2', name: 'B', scope: 'b' },
      ],
      coverageMatrix: { 'REQ-1': 'E1', 'REQ-2': 'E9', 'REQ-3': 42 },
    }));
    // E9 / non-strings / self-deps are dropped; sibling ref would survive
    expect(out!.epics[0]!.dependsOn).toEqual([]);
    expect(out!.coverageMatrix).toEqual({ 'REQ-1': 'E1' });
  });

  it('breaks a dependency cycle deterministically instead of failing', () => {
    const out = parseInitiativePlan(JSON.stringify({
      epics: [
        { tempId: 'E1', name: 'A', scope: 'a', dependsOn: ['E3'] },
        { tempId: 'E2', name: 'B', scope: 'b', dependsOn: ['E1'] },
        { tempId: 'E3', name: 'C', scope: 'c', dependsOn: ['E2'] },
      ],
    }));
    expect(out).not.toBeNull();
    const edges = Object.fromEntries(out!.epics.map(e => [e.tempId, e.dependsOn]));
    // Cycle E1→E3→E2→E1: the back-edge that closes it (E2→E1) is removed.
    expect(detectCycle(edges)).toBeNull();
    expect(edges['E2']).toEqual([]);
    expect(out!.epics.reduce((n, e) => n + e.dependsOn.length, 0)).toBe(2);
  });
});

describe('detectCycle', () => {
  it('returns null on a DAG', () => {
    expect(detectCycle({ a: ['b'], b: ['c'], c: [] })).toBeNull();
    expect(detectCycle({})).toBeNull();
  });

  it('returns the cycle ids for a cyclic graph', () => {
    const cycle = detectCycle({ a: ['b'], b: ['c'], c: ['a'] });
    expect(cycle).toEqual(['a', 'b', 'c', 'a']);
  });

  it('detects a self-dependency', () => {
    expect(detectCycle({ a: ['a'] })).toEqual(['a', 'a']);
  });
});

describe('breakCycles', () => {
  it('removes the back-edge that closes the cycle (highest index in the cycle)', () => {
    const out = breakCycles({ a: ['b'], b: ['c'], c: ['a', 'x'] });
    expect(detectCycle(out)).toBeNull();
    // closing edge c→a removed; c→x (not part of the cycle) survives
    expect(out.c).toEqual(['x']);
    expect(out.a).toEqual(['b']);
  });

  it('breaks multiple cycles', () => {
    const out = breakCycles({ a: ['b'], b: ['a', 'c'], c: ['b'] });
    expect(detectCycle(out)).toBeNull();
  });
});

describe('validateCoverage', () => {
  it('reports uncovered and orphaned requirement ids', () => {
    const out = validateCoverage(['REQ-1', 'REQ-2', 'REQ-3'], { 'REQ-1': 'E1', 'REQ-9': 'E2' });
    expect(out.uncovered).toEqual(['REQ-2', 'REQ-3']);
    expect(out.orphaned).toEqual(['REQ-9']);
  });

  it('full coverage with no orphans is clean', () => {
    const out = validateCoverage(['REQ-1'], { 'REQ-1': 'E1' });
    expect(out).toEqual({ uncovered: [], orphaned: [] });
  });
});
