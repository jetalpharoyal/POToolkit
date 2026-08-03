/**
 * Tests the pure parser for the phase-overview agent response
 * (@/lib/phase-overview parsePhaseOverview, used by
 * api/specs/[id]/phase-overview/route.ts). Mirror-of-implementation style per
 * repo convention: the parser itself is imported directly since this module is
 * llm-free.
 */
import { describe, it, expect } from 'vitest';
import { parsePhaseOverview, assessContextStrength, OVERVIEW_PHASES } from './phase-overview';

const VALID = JSON.stringify({
  currentState: 'FNOL intake today is phone-first; BR-FNOL-001 already requires a 30s ack. You have decided pre-fill comes from phone intake data.',
  implications: 'Journey mapping must treat phone capture as the data source and keep the 30s ack constraint visible per step.',
  thinContextNote: null,
  missingInfo: ['Current phone-intake data capture format (fields collected by agents)'],
});

describe('parsePhaseOverview', () => {
  it('parses a valid response', () => {
    const out = parsePhaseOverview(VALID);
    expect(out).not.toBeNull();
    expect(out!.currentState).toContain('BR-FNOL-001');
    expect(out!.implications).toContain('Journey mapping');
    expect(out!.thinContextNote).toBeNull();
  });

  it('extracts JSON embedded in surrounding prose', () => {
    const out = parsePhaseOverview(`Here you go:\n${VALID}\nHope that helps.`);
    expect(out).not.toBeNull();
    expect(out!.currentState).toContain('BR-FNOL-001');
  });

  it('keeps a non-empty thinContextNote', () => {
    const out = parsePhaseOverview(JSON.stringify({
      currentState: 'Little is known about the current journey.',
      implications: 'Elicit the as-is journey before proposing changes.',
      thinContextNote: 'No baseline journey steps and no answered journey challenges yet.',
    }));
    expect(out!.thinContextNote).toContain('No baseline journey steps');
  });

  it('normalises empty-string thinContextNote to null', () => {
    const out = parsePhaseOverview(JSON.stringify({
      currentState: 'x', implications: 'y', thinContextNote: '  ',
    }));
    expect(out!.thinContextNote).toBeNull();
  });

  it('returns null on garbage', () => {
    expect(parsePhaseOverview('not json at all')).toBeNull();
  });

  it('returns null when required fields are missing or blank', () => {
    expect(parsePhaseOverview(JSON.stringify({ implications: 'y' }))).toBeNull();
    expect(parsePhaseOverview(JSON.stringify({ currentState: '  ', implications: 'y' }))).toBeNull();
    expect(parsePhaseOverview(JSON.stringify({ currentState: 'x' }))).toBeNull();
  });

  it('parses missingInfo, dropping blanks and non-strings, capped at 4', () => {
    const out = parsePhaseOverview(VALID);
    expect(out!.missingInfo).toEqual(['Current phone-intake data capture format (fields collected by agents)']);

    const padded = parsePhaseOverview(JSON.stringify({
      currentState: 'x', implications: 'y',
      missingInfo: ['a', '', 3, 'b', 'c', 'd', 'e'],
    }));
    expect(padded!.missingInfo).toEqual(['a', 'b', 'c', 'd']);
  });

  it('defaults missingInfo to [] when absent or wrong shape', () => {
    const absent = parsePhaseOverview(JSON.stringify({ currentState: 'x', implications: 'y' }));
    expect(absent!.missingInfo).toEqual([]);
    const wrong = parsePhaseOverview(JSON.stringify({ currentState: 'x', implications: 'y', missingInfo: 'nope' }));
    expect(wrong!.missingInfo).toEqual([]);
  });
});

describe('assessContextStrength', () => {
  it('weak when almost nothing is provided', () => {
    expect(assessContextStrength({ filledDimensions: 0, decisions: 0, baselineMatched: false, impactMapRows: 0 })).toBe('weak');
    expect(assessContextStrength({ filledDimensions: 2, decisions: 1, baselineMatched: false, impactMapRows: 0 })).toBe('weak');
  });

  it('fair at the middle tiers', () => {
    expect(assessContextStrength({ filledDimensions: 3, decisions: 3, baselineMatched: false, impactMapRows: 0 })).toBe('fair');
    expect(assessContextStrength({ filledDimensions: 5, decisions: 0, baselineMatched: false, impactMapRows: 0 })).toBe('fair');
  });

  it('strong when foundation, decisions, baseline and impact map are all present', () => {
    expect(assessContextStrength({ filledDimensions: 8, decisions: 5, baselineMatched: true, impactMapRows: 6 })).toBe('strong');
    expect(assessContextStrength({ filledDimensions: 5, decisions: 3, baselineMatched: true, impactMapRows: 0 })).toBe('strong');
  });

  it('baseline match and impact map each lift the score by one', () => {
    const base = { filledDimensions: 3, decisions: 0, impactMapRows: 0 };
    expect(assessContextStrength({ ...base, baselineMatched: false })).toBe('weak');
    expect(assessContextStrength({ ...base, baselineMatched: true })).toBe('fair');
  });
});

describe('OVERVIEW_PHASES', () => {
  it('covers exactly the challenge-session phases framing..regulatory', () => {
    expect(OVERVIEW_PHASES).toEqual([
      'framing', 'journey', 'process', 'data', 'edge_cases', 'nfr', 'regulatory',
    ]);
  });
});
