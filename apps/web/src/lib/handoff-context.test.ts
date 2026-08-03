/**
 * Tests the pure handoff-context builders and markdown renderers
 * (@/lib/handoff-context, used by api/specs/[id]/export/route.ts).
 * Mirror-of-implementation style per repo convention: the module is llm-free.
 * Derivation rules must stay in lockstep with
 * apps/engine/src/lib/handoffContext.ts (the MCP surface).
 */
import { describe, it, expect } from 'vitest';
import type { ScopeAssessment } from '@crucible/db';
import {
  buildDecisionsLog,
  buildRiskRegister,
  summarizeScopeAssessment,
  decisionsToMd,
  riskRegisterToMd,
  scopeAssessmentToMd,
  impactMapToMd,
} from './handoff-context';
import type { ChallengeRow } from './handoff-context';

function row(overrides: Partial<ChallengeRow> = {}): ChallengeRow {
  return {
    phase: 'framing',
    title: 'Some challenge',
    source: 'ai_session',
    severity: 'medium',
    resolutionType: 'fixed',
    response: 'We decided X.',
    status: 'resolved',
    createdAt: new Date('2026-01-01'),
    ...overrides,
  };
}

const SCOPE_ASSESSMENT: ScopeAssessment = {
  verdict: 'too_big',
  reasoning: 'Twelve modified entities and four touched kinds exceed a single slice.',
  coherenceNotes: [],
  splitSuggestion: {
    approach: 'by_journey',
    slices: [
      { name: 'Intake', scope: '...', rationale: '...', dependsOn: [] },
      { name: 'Decisioning', scope: '...', rationale: '...', dependsOn: ['Intake'] },
    ],
    parentNote: '...',
  },
  signals: {
    totalRows: 20, modified: 12, added: 3, constrains: 2, unchanged: 2, open: 1,
    kindsTouched: 4, journeySteps: 8, rules: 10, entities: 12, metrics: 2, decisions: 6,
  },
  override: null,
  generatedAt: '2026-01-01T00:00:00Z',
};

describe('buildDecisionsLog', () => {
  it('keeps closed challenges with a written response, mapped to the entry shape', () => {
    const out = buildDecisionsLog([row()]);
    expect(out).toEqual([{
      phase: 'framing',
      title: 'Some challenge',
      source: 'ai_session',
      resolutionType: 'fixed',
      response: 'We decided X.',
    }]);
  });

  it('excludes open challenges', () => {
    expect(buildDecisionsLog([row({ status: 'open' })])).toEqual([]);
  });

  it('excludes challenges without a non-empty response', () => {
    expect(buildDecisionsLog([row({ response: null })])).toEqual([]);
    expect(buildDecisionsLog([row({ response: '   ' })])).toEqual([]);
  });

  it('preserves insertion order', () => {
    const out = buildDecisionsLog([
      row({ title: 'first' }),
      row({ title: 'second' }),
      row({ title: 'third' }),
    ]);
    expect(out.map((d) => d.title)).toEqual(['first', 'second', 'third']);
  });

  it('caps at 25 entries', () => {
    expect(buildDecisionsLog(Array.from({ length: 30 }, () => row()))).toHaveLength(25);
  });

  it('truncates responses to 300 chars', () => {
    const out = buildDecisionsLog([row({ response: 'x'.repeat(400) })]);
    expect(out[0]!.response).toHaveLength(300);
  });
});

describe('buildRiskRegister', () => {
  it('keeps only deferred, accepted and wont_fix resolutions', () => {
    const out = buildRiskRegister([
      row({ resolutionType: 'deferred', title: 'kept-1' }),
      row({ resolutionType: 'accepted', title: 'kept-2' }),
      row({ resolutionType: 'wont_fix', title: 'kept-3' }),
      row({ resolutionType: 'fixed', title: 'dropped-1' }),
      row({ resolutionType: null, title: 'dropped-2' }),
    ]);
    expect(out.map((r) => r.title)).toEqual(['kept-1', 'kept-2', 'kept-3']);
  });

  it('sorts critical → high → medium → low', () => {
    const out = buildRiskRegister([
      row({ severity: 'low', resolutionType: 'accepted', title: 'low' }),
      row({ severity: 'critical', resolutionType: 'deferred', title: 'critical' }),
      row({ severity: 'medium', resolutionType: 'wont_fix', title: 'medium' }),
      row({ severity: 'high', resolutionType: 'accepted', title: 'high' }),
    ]);
    expect(out.map((r) => r.title)).toEqual(['critical', 'high', 'medium', 'low']);
  });

  it('uses the response as rationale, defaulting to empty string', () => {
    const withResponse = buildRiskRegister([row({ resolutionType: 'deferred', response: 'Ship without it.' })]);
    expect(withResponse[0]!.rationale).toBe('Ship without it.');
    const without = buildRiskRegister([row({ resolutionType: 'deferred', response: null })]);
    expect(without[0]!.rationale).toBe('');
  });

  it('caps at 25 entries', () => {
    expect(buildRiskRegister(Array.from({ length: 30 }, () => row({ resolutionType: 'deferred' })))).toHaveLength(25);
  });
});

describe('summarizeScopeAssessment', () => {
  it('returns null when there is no assessment', () => {
    expect(summarizeScopeAssessment(null)).toBeNull();
  });

  it('maps verdict, reasoning, null override and split slices', () => {
    const out = summarizeScopeAssessment(SCOPE_ASSESSMENT);
    expect(out).toEqual({
      verdict: 'too_big',
      reasoning: 'Twelve modified entities and four touched kinds exceed a single slice.',
      override: null,
      splitSlices: [
        { name: 'Intake', dependsOn: [] },
        { name: 'Decisioning', dependsOn: ['Intake'] },
      ],
    });
  });

  it('carries the override decision and rationale when present', () => {
    const out = summarizeScopeAssessment({
      ...SCOPE_ASSESSMENT,
      override: { decision: 'proceed', rationale: 'Deadline is fixed.', decidedAt: '2026-01-02T00:00:00Z' },
    });
    expect(out!.override).toEqual({ decision: 'proceed', rationale: 'Deadline is fixed.' });
  });

  it('maps a null split suggestion to an empty slice list', () => {
    const out = summarizeScopeAssessment({ ...SCOPE_ASSESSMENT, splitSuggestion: null });
    expect(out!.splitSlices).toEqual([]);
  });
});

describe('decisionsToMd', () => {
  it('renders phase label, title, resolution type and quoted response', () => {
    const md = decisionsToMd(buildDecisionsLog([row()]));
    expect(md).toContain('**[framing]** Some challenge — _fixed_');
    expect(md).toContain('> We decided X.');
  });

  it('returns an empty string for no decisions', () => {
    expect(decisionsToMd([])).toBe('');
  });
});

describe('riskRegisterToMd', () => {
  it('renders severity, title, resolution type and rationale as a list', () => {
    const md = riskRegisterToMd(buildRiskRegister([
      row({ severity: 'critical', resolutionType: 'deferred', title: 'No audit trail', response: 'Deferred to v2.' }),
    ]));
    expect(md).toBe('- **CRITICAL** No audit trail _(deferred)_ — Deferred to v2.');
  });

  it('returns an empty string for an empty register', () => {
    expect(riskRegisterToMd([])).toBe('');
  });
});

describe('scopeAssessmentToMd', () => {
  it('renders verdict, reasoning and split slices with dependsOn', () => {
    const md = scopeAssessmentToMd(summarizeScopeAssessment(SCOPE_ASSESSMENT));
    expect(md).toContain('**Verdict:** too_big');
    expect(md).toContain('Twelve modified entities');
    expect(md).toContain('- **Decisioning** — dependsOn: Intake');
  });

  it('renders the override decision line when present', () => {
    const md = scopeAssessmentToMd(summarizeScopeAssessment({
      ...SCOPE_ASSESSMENT,
      override: { decision: 'proceed', rationale: 'Deadline is fixed.', decidedAt: '2026-01-02T00:00:00Z' },
    }));
    expect(md).toContain('**Decision:** proceed — Deadline is fixed.');
  });

  it('returns an empty string when there is no assessment', () => {
    expect(scopeAssessmentToMd(null)).toBe('');
  });
});

describe('impactMapToMd', () => {
  it('renders stable key, delta type, kind and summary as bullets', () => {
    const md = impactMapToMd([
      { stableKey: 'BR-FNOL-001', kind: 'rule', summary: '30s ack requirement', deltaType: 'MODIFIED', note: '' },
    ]);
    expect(md).toBe('- [`BR-FNOL-001`] **MODIFIED** (rule): 30s ack requirement');
  });

  it('returns an empty string for null or empty input', () => {
    expect(impactMapToMd(null)).toBe('');
    expect(impactMapToMd([])).toBe('');
  });
});
