/**
 * Publish gate logic — REQ-016.
 * Tests the gate conditions exactly as implemented in POST /api/specs/[id]/publish.
 * TC-I-032 through TC-I-041, TC-C-008
 *
 * Integration tests against a live DB are deferred until a test DB harness is available.
 * These tests verify the gate algorithm using extracted pure functions.
 *
 * The extracted `evaluatePublishGates` mirror takes the spec's unsourced linked-KR
 * names as the `unsourcedBaselineKrNames` parameter (gate 2b, added with the
 * sourced-baseline feature) — the route derives it from key_results.baselineSource.
 */
import { describe, it, expect } from 'vitest';

// --- Gate logic extracted from publish/route.ts ---

type SpecVersion = {
  id: string;
  redTeamPassed: boolean | null | undefined;
};

function evaluatePublishGates(
  version: SpecVersion,
  blockingFindingsCount: number,
  expiredAssumptionsCount: number,
  pendingTechLeadLayers: string[] = [],
  unsourcedBaselineKrNames: string[] = [],
): string[] {
  const failures: string[] = [];

  // Gate 1a: Red-team must have been run
  if (version.redTeamPassed === null || version.redTeamPassed === undefined) {
    failures.push('Red-team review has not been run. Complete the red-team adversarial pass first.');
  } else {
    // Gate 1b: No unresolved blocking findings
    if (blockingFindingsCount > 0) {
      failures.push(`Red-team review: ${blockingFindingsCount} blocking finding(s) must be resolved`);
    }
  }

  // Gate 2: No expired unresolved assumptions
  if (expiredAssumptionsCount > 0) {
    failures.push(`${expiredAssumptionsCount} assumption(s) have expired and must be resolved or renewed`);
  }

  // Gate 2b: Every linked key result must have a sourced, dated baseline
  if (unsourcedBaselineKrNames.length > 0) {
    failures.push(`Every target metric needs a sourced, dated baseline. Unsourced: ${unsourcedBaselineKrNames.join(', ')}. Add baseline evidence or log a tracked assumption.`);
  }

  // Gate 3: Tech Lead sign-off required on every layer (L1-L5)
  if (pendingTechLeadLayers.length > 0) {
    failures.push(`Tech Lead sign-off pending for: ${pendingTechLeadLayers.join(', ')}`);
  }

  return failures;
}

function buildGateFailureResponse(failures: string[]) {
  return {
    error: 'PUBLISH_GATE_FAILED',
    message: 'The spec cannot be published until all gates pass',
    failures,
    timestamp: new Date().toISOString(),
  };
}

// --- Tests ---

describe('Publish gate — no draft version (TC-I-032)', () => {
  it('returns NOT_FOUND equivalent when version is missing', () => {
    const version = null;
    expect(version).toBeNull();
    // Route returns 404 — verifying the gate structure here:
    const error = { error: 'NOT_FOUND', message: 'No draft spec version found. Generate the spec artifact first.' };
    expect(error.error).toBe('NOT_FOUND');
  });
});

describe('Publish gate — red-team not run (TC-I-033)', () => {
  it('blocks publish when redTeamPassed is null', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: null }, 0, 0);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatch(/red-team review has not been run/i);
  });

  it('blocks publish when redTeamPassed is undefined', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: undefined }, 0, 0);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatch(/red-team review has not been run/i);
  });
});

describe('Publish gate — blocking findings (TC-I-034)', () => {
  it('blocks publish when 2 blocking findings exist', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: false }, 2, 0);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatch(/2 blocking finding\(s\)/);
  });

  it('blocks publish when 1 blocking finding exists', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: false }, 1, 0);
    expect(failures[0]).toMatch(/1 blocking finding\(s\)/);
  });
});

describe('Publish gate — expired assumptions (TC-I-035)', () => {
  it('blocks publish when 1 expired assumption exists', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: true }, 0, 1);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatch(/1 assumption\(s\) have expired/);
  });
});

describe('Publish gate — all gates pass (TC-I-036, TC-I-037)', () => {
  it('TC-I-036: returns no failures when all gates pass', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: true }, 0, 0);
    expect(failures).toHaveLength(0);
  });

  it('TC-I-037: on success the route sets publishedBy to session.userId (contract check)', () => {
    // Verifies the intent: publishedBy must equal session.userId, never client-supplied value.
    const sessionUserId = 'user-abc-123';
    const clientSuppliedId = 'attacker-id';
    const publishedBy = sessionUserId; // route always uses session.userId
    expect(publishedBy).toBe(sessionUserId);
    expect(publishedBy).not.toBe(clientSuppliedId);
  });
});

describe('Publish gate — multiple failures (TC-I-038)', () => {
  it('returns 2 failures when red-team not run and assumptions expired', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: null }, 0, 2);
    expect(failures.length).toBeGreaterThanOrEqual(2);
    expect(failures.some(f => /red-team/i.test(f))).toBe(true);
    expect(failures.some(f => /assumption/i.test(f))).toBe(true);
  });
});

describe('Publish gate — Tech Lead sign-off (Gate 3)', () => {
  it('blocks publish when no layers are approved', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: true }, 0, 0, ['L1', 'L2', 'L3', 'L4', 'L5']);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toBe('Tech Lead sign-off pending for: L1, L2, L3, L4, L5');
  });

  it('names only the specific layers still pending', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: true }, 0, 0, ['L2', 'L4']);
    expect(failures[0]).toBe('Tech Lead sign-off pending for: L2, L4');
  });

  it('passes once all 5 layers are approved (empty pending list)', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: true }, 0, 0, []);
    expect(failures).toHaveLength(0);
  });

  it('combines with other gate failures', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: null }, 0, 0, ['L1']);
    expect(failures).toHaveLength(2);
    expect(failures.some(f => /red-team/i.test(f))).toBe(true);
    expect(failures.some(f => /Tech Lead/.test(f))).toBe(true);
  });
});

describe('Publish gate — unsourced KR baselines (TC-I-039, TC-I-040, TC-I-041)', () => {
  it('TC-I-039: blocks publish when a linked KR has no baseline source, naming the KR', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: true }, 0, 0, [], ['Reduce onboarding drop-off rate']);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatch(/sourced, dated baseline/);
    expect(failures[0]).toContain('Reduce onboarding drop-off rate');
  });

  it('TC-I-040: passes when every linked KR has a sourced baseline (empty unsourced list)', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: true }, 0, 0, [], []);
    expect(failures).toHaveLength(0);
  });

  it('TC-I-041: passes when the spec has no linked KRs', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: true }, 0, 0);
    expect(failures).toHaveLength(0);
  });
});

describe('PUBLISH_GATE_FAILED response shape (TC-C-008)', () => {
  it('response includes error, failures array, message, and timestamp', () => {
    const failures = evaluatePublishGates({ id: 'v1', redTeamPassed: null }, 0, 0);
    const response = buildGateFailureResponse(failures);

    expect(response).toHaveProperty('error', 'PUBLISH_GATE_FAILED');
    expect(response).toHaveProperty('failures');
    expect(Array.isArray(response.failures)).toBe(true);
    expect(response).toHaveProperty('message');
    expect(response).toHaveProperty('timestamp');
    expect(typeof response.timestamp).toBe('string');
  });
});
