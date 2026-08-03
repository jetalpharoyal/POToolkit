/**
 * Handoff context builders — pure derivations imported from handoffContext.ts
 * (also used by GET /spec/:id in routes/mcp.ts), not re-derived here.
 * TC-U-053 through TC-U-064
 */
import { describe, it, expect } from 'vitest';
import {
  buildDecisionsLog,
  buildRiskRegister,
  buildCautionInstruction,
  summarizeScopeAssessment,
  type ChallengeRow,
} from './handoffContext.js';
import type { ScopeAssessment } from '@crucible/db';

function makeRow(overrides: Partial<ChallengeRow> = {}): ChallengeRow {
  return {
    phase: 'framing',
    title: 'Challenge title',
    source: 'ai_session',
    severity: 'medium',
    resolutionType: null,
    response: null,
    status: 'open',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

function makeScopeAssessment(overrides: Partial<ScopeAssessment> = {}): ScopeAssessment {
  return {
    verdict: 'borderline',
    reasoning: 'Twelve modified journey steps push this past a single slice.',
    coherenceNotes: [],
    splitSuggestion: null,
    signals: {
      totalRows: 0, modified: 0, added: 0, constrains: 0, unchanged: 0, open: 0,
      kindsTouched: 0, journeySteps: 0, rules: 0, entities: 0, metrics: 0, decisions: 0,
    },
    override: null,
    generatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('buildDecisionsLog', () => {
  it('TC-U-053: open rows are excluded even when they have a response', () => {
    const rows = [makeRow({ status: 'open', response: 'answered' })];
    expect(buildDecisionsLog(rows)).toEqual([]);
  });

  it('TC-U-054: non-open rows without a non-empty trimmed response are excluded', () => {
    const rows = [
      makeRow({ status: 'resolved', resolutionType: 'fixed', response: null }),
      makeRow({ status: 'resolved', resolutionType: 'fixed', response: '   ' }),
    ];
    expect(buildDecisionsLog(rows)).toEqual([]);
  });

  it('maps resolved rows with responses and preserves insertion order', () => {
    const rows = [
      makeRow({ status: 'resolved', resolutionType: 'fixed', response: 'first', title: 'A' }),
      makeRow({ status: 'deferred', resolutionType: 'deferred', response: 'second', title: 'B' }),
    ];
    const log = buildDecisionsLog(rows);
    expect(log.map((d) => d.title)).toEqual(['A', 'B']);
    expect(log[0]).toEqual({
      phase: 'framing',
      title: 'A',
      source: 'ai_session',
      resolutionType: 'fixed',
      response: 'first',
    });
  });

  it('TC-U-055: caps the log at 25 entries', () => {
    const rows = Array.from({ length: 30 }, (_, i) =>
      makeRow({ status: 'resolved', resolutionType: 'fixed', response: `r${i}` }));
    expect(buildDecisionsLog(rows)).toHaveLength(25);
  });

  it('TC-U-056: truncates responses to 300 characters', () => {
    const rows = [makeRow({ status: 'resolved', resolutionType: 'fixed', response: 'x'.repeat(400) })];
    expect(buildDecisionsLog(rows)[0]!.response).toHaveLength(300);
  });
});

describe('buildRiskRegister', () => {
  it('TC-U-057: resolved+fixed rows are excluded; deferred/accepted/wont_fix are included', () => {
    const rows = [
      makeRow({ status: 'resolved', resolutionType: 'fixed', title: 'fixed' }),
      makeRow({ status: 'deferred', resolutionType: 'deferred', title: 'deferred' }),
      makeRow({ status: 'resolved', resolutionType: 'accepted', title: 'accepted' }),
      makeRow({ status: 'wont_fix', resolutionType: 'wont_fix', title: 'wont_fix' }),
    ];
    expect(buildRiskRegister(rows).map((r) => r.title)).toEqual(['deferred', 'accepted', 'wont_fix']);
  });

  it('TC-U-058: sorts by severity critical → high → medium → low', () => {
    const rows = [
      makeRow({ resolutionType: 'deferred', severity: 'low', title: 'low' }),
      makeRow({ resolutionType: 'deferred', severity: 'critical', title: 'critical' }),
      makeRow({ resolutionType: 'deferred', severity: 'medium', title: 'medium' }),
      makeRow({ resolutionType: 'deferred', severity: 'high', title: 'high' }),
    ];
    expect(buildRiskRegister(rows).map((r) => r.title)).toEqual(['critical', 'high', 'medium', 'low']);
  });

  it('TC-U-059: caps the register at 25 entries', () => {
    const rows = Array.from({ length: 30 }, () => makeRow({ resolutionType: 'deferred' }));
    expect(buildRiskRegister(rows)).toHaveLength(25);
  });

  it('uses an empty rationale when the response is null', () => {
    const rows = [makeRow({ resolutionType: 'accepted', response: null })];
    expect(buildRiskRegister(rows)[0]!.rationale).toBe('');
  });
});

describe('buildCautionInstruction', () => {
  it('TC-U-060: returns null when the register has only low/medium risks', () => {
    const register = buildRiskRegister([
      makeRow({ resolutionType: 'deferred', severity: 'low' }),
      makeRow({ resolutionType: 'deferred', severity: 'medium' }),
    ]);
    expect(buildCautionInstruction(register)).toBeNull();
  });

  it('TC-U-061: counts high and critical risks in the instruction', () => {
    const register = buildRiskRegister([
      makeRow({ resolutionType: 'deferred', severity: 'critical' }),
      makeRow({ resolutionType: 'accepted', severity: 'high' }),
      makeRow({ resolutionType: 'deferred', severity: 'medium' }),
    ]);
    expect(buildCautionInstruction(register)).toBe(
      'CAUTION: 2 deferred/accepted high-or-critical risk(s) ship with this spec. Review the risk register before building on affected behaviour.'
    );
  });
});

describe('summarizeScopeAssessment', () => {
  it('TC-U-062: returns null for a null assessment', () => {
    expect(summarizeScopeAssessment(null)).toBeNull();
  });

  it('TC-U-063: maps verdict, reasoning, override and split slice names/dependsOn', () => {
    const summary = summarizeScopeAssessment(makeScopeAssessment({
      override: { decision: 'split', rationale: 'Too broad for one release.', decidedAt: '2026-01-02T00:00:00Z' },
      splitSuggestion: {
        approach: 'by_journey',
        parentNote: 'note',
        slices: [
          { name: 'Slice 1', scope: 's1', rationale: 'r1', dependsOn: [] },
          { name: 'Slice 2', scope: 's2', rationale: 'r2', dependsOn: ['Slice 1'] },
        ],
      },
    }));
    expect(summary).toEqual({
      verdict: 'borderline',
      reasoning: 'Twelve modified journey steps push this past a single slice.',
      override: { decision: 'split', rationale: 'Too broad for one release.' },
      splitSlices: [
        { name: 'Slice 1', dependsOn: [] },
        { name: 'Slice 2', dependsOn: ['Slice 1'] },
      ],
    });
  });

  it('TC-U-064: missing splitSuggestion yields an empty splitSlices array', () => {
    const summary = summarizeScopeAssessment(makeScopeAssessment({ splitSuggestion: null }));
    expect(summary?.splitSlices).toEqual([]);
    expect(summary?.override).toBeNull();
  });
});
