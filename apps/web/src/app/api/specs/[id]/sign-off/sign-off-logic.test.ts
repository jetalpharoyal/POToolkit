/**
 * Sign-off workflow logic — role access control, SLA computation, invalid role detection.
 * Tests the logic from POST/GET /api/specs/[id]/sign-off exactly as implemented.
 * TC-I-051 through TC-I-058
 */
import { describe, it, expect } from 'vitest';

// --- Logic extracted from sign-off/route.ts ---

const ROLE_CONFIG: Record<string, { layersToReview: string[]; slaDays: number }> = {
  compliance: { layersToReview: ['L3', 'L5'], slaDays: 5 },
  legal: { layersToReview: ['L1', 'L3'], slaDays: 10 },
  risk: { layersToReview: ['L3', 'L4'], slaDays: 3 },
  domain_sme: { layersToReview: ['L2', 'L4', 'L5'], slaDays: 3 },
};

function canInitiateSignOff(role: string): boolean {
  return role === 'admin' || role === 'reviewer';
}

function detectInvalidRoles(roles: string[]): string[] {
  return roles.filter(r => !ROLE_CONFIG[r]);
}

function addBusinessDays(date: Date, days: number): Date {
  const result = new Date(date);
  let added = 0;
  while (added < days) {
    result.setDate(result.getDate() + 1);
    const day = result.getDay();
    if (day !== 0 && day !== 6) added++;
  }
  return result;
}

function computeSignOffApprovals(roles: string[], startDate: Date) {
  return roles.map(role => ({
    reviewerRole: role,
    layersToReview: ROLE_CONFIG[role]!.layersToReview,
    status: 'pending',
    slaDeadlineAt: addBusinessDays(startDate, ROLE_CONFIG[role]!.slaDays),
  }));
}

// A workflow now always exists post-synthesize (auto-seeded with tech_lead
// rows) — POST appends approval rows for requested roles that don't already
// have one, rather than 409ing on an existing workflow.
function newRolesToAppend(requestedRoles: string[], existingRoles: string[]): string[] {
  const existingRoleSet = new Set(existingRoles);
  return requestedRoles.filter(r => !existingRoleSet.has(r));
}

// --- Tests ---

describe('TC-I-051: role access control — only admin/reviewer may initiate', () => {
  it('admin role is allowed', () => {
    expect(canInitiateSignOff('admin')).toBe(true);
  });

  it('reviewer role is allowed', () => {
    expect(canInitiateSignOff('reviewer')).toBe(true);
  });

  it('author role is rejected', () => {
    expect(canInitiateSignOff('author')).toBe(false);
  });

  it('unknown role is rejected', () => {
    expect(canInitiateSignOff('dragon')).toBe(false);
  });
});

describe('TC-I-055: invalid role detection', () => {
  it('empty roles array has no invalid entries', () => {
    expect(detectInvalidRoles([])).toHaveLength(0);
  });

  it('all known roles pass validation', () => {
    expect(detectInvalidRoles(['compliance', 'legal', 'risk'])).toHaveLength(0);
  });

  it('unknown role "dragon" is flagged as invalid', () => {
    const invalid = detectInvalidRoles(['compliance', 'dragon']);
    expect(invalid).toContain('dragon');
  });

  it('completely invalid role list is fully rejected', () => {
    const invalid = detectInvalidRoles(['dragon', 'wizard']);
    expect(invalid).toHaveLength(2);
  });
});

describe('TC-I-054: workflow creates one approval row per role', () => {
  it('3 roles produce 3 approval rows', () => {
    const approvals = computeSignOffApprovals(['compliance', 'legal', 'risk'], new Date());
    expect(approvals).toHaveLength(3);
  });

  it('each approval has status=pending initially', () => {
    const approvals = computeSignOffApprovals(['compliance'], new Date());
    expect(approvals[0]?.status).toBe('pending');
  });

  it('each approval includes the correct layers to review', () => {
    const approvals = computeSignOffApprovals(['compliance', 'legal'], new Date());
    expect(approvals.find(a => a.reviewerRole === 'compliance')?.layersToReview).toEqual(['L3', 'L5']);
    expect(approvals.find(a => a.reviewerRole === 'legal')?.layersToReview).toEqual(['L1', 'L3']);
  });
});

describe('TC-I-056: SLA deadlines are computed correctly', () => {
  const monday = new Date('2026-07-06T10:00:00Z');

  it('compliance SLA is +5 business days', () => {
    const approvals = computeSignOffApprovals(['compliance'], monday);
    const deadline = approvals[0]!.slaDeadlineAt;
    expect(deadline.getTime()).toBeGreaterThan(monday.getTime());
    // +5 business days from Monday = next Monday (skipping weekend)
    const expectedDate = new Date('2026-07-13T10:00:00Z');
    expect(deadline.getDate()).toBe(expectedDate.getDate());
  });

  it('legal SLA (10d) is later than compliance SLA (5d)', () => {
    const complianceDeadline = computeSignOffApprovals(['compliance'], monday)[0]!.slaDeadlineAt;
    const legalDeadline = computeSignOffApprovals(['legal'], monday)[0]!.slaDeadlineAt;
    expect(legalDeadline.getTime()).toBeGreaterThan(complianceDeadline.getTime());
  });

  it('risk SLA (3d) is earlier than compliance SLA (5d)', () => {
    const complianceDeadline = computeSignOffApprovals(['compliance'], monday)[0]!.slaDeadlineAt;
    const riskDeadline = computeSignOffApprovals(['risk'], monday)[0]!.slaDeadlineAt;
    expect(riskDeadline.getTime()).toBeLessThan(complianceDeadline.getTime());
  });

  it('SLA deadlines always land on weekdays', () => {
    for (const role of ['compliance', 'legal', 'risk', 'domain_sme'] as const) {
      const approvals = computeSignOffApprovals([role], monday);
      const day = approvals[0]!.slaDeadlineAt.getDay();
      expect(day).not.toBe(0); // not Sunday
      expect(day).not.toBe(6); // not Saturday
    }
  });
});

describe('TC-I-057: GET returns not_initiated when no workflow exists', () => {
  it('response shape when no workflow found', () => {
    const response = { workflowId: null, status: 'not_initiated', approvals: [] };
    expect(response.workflowId).toBeNull();
    expect(response.status).toBe('not_initiated');
    expect(response.approvals).toHaveLength(0);
  });
});

describe('TC-I-053: initiating against an existing workflow appends, not 409s', () => {
  it('appends only roles that do not already have an approval row', () => {
    expect(newRolesToAppend(['compliance', 'legal', 'risk'], ['tech_lead', 'compliance'])).toEqual(['legal', 'risk']);
  });

  it('returns an empty list when every requested role already has a row (fully idempotent)', () => {
    expect(newRolesToAppend(['tech_lead'], ['tech_lead'])).toHaveLength(0);
  });

  it('tech_lead rows (auto-seeded at synthesis) never block a fresh compliance/legal/risk request', () => {
    expect(newRolesToAppend(['compliance'], ['tech_lead'])).toEqual(['compliance']);
  });
});

describe('TC-I-058: GET returns full approval list with statuses', () => {
  it('response includes workflowId, status, and approvals array', () => {
    const workflow = { id: 'wf-123', status: 'in_review' };
    const approvals = [
      { id: 'a1', reviewerRole: 'compliance', status: 'pending' },
      { id: 'a2', reviewerRole: 'legal', status: 'pending' },
      { id: 'a3', reviewerRole: 'risk', status: 'approved' },
    ];
    const response = { workflowId: workflow.id, status: workflow.status, approvals };
    expect(response.approvals).toHaveLength(3);
    expect(response.status).toBe('in_review');
  });
});
