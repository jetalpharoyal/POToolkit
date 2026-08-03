/**
 * Sign-off approve — reviewerRole validation and certificate generation.
 *
 * TC-S-020 to TC-S-028: reviewerRole enum enforcement (GAP-SEC-04)
 * TC-S-029 to TC-S-031: allApproved computation
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// --- Schema extracted from sign-off/approve/route.ts ---

const ApproveSchema = z.object({
  reviewerRole: z.enum(['compliance', 'legal', 'risk', 'domain_sme', 'tech_lead']),
  layer: z.enum(['L1', 'L2', 'L3', 'L4', 'L5']).optional(),
  notes: z.string().max(2000).optional(),
}).refine((d) => d.reviewerRole !== 'tech_lead' || d.layer !== undefined, {
  message: 'layer is required when reviewerRole is tech_lead',
});

// --- allApproved logic (mirrors route.ts) ---
// tech_lead rows are excluded upstream (route.ts filters them out of
// `allApprovals` before this check) — it never counts toward the
// compliance/legal/risk/domain_sme certificate.

type Approval = { id: string; status: string; reviewerRole?: string };

function computeAllApproved(
  approvals: Approval[],
  justApprovedId: string,
): boolean {
  return approvals.every(a => a.id === justApprovedId ? true : a.status === 'approved');
}

function excludeTechLead(approvals: Approval[]): Approval[] {
  return approvals.filter(a => a.reviewerRole !== 'tech_lead');
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('TC-S-020–024: reviewerRole enum — valid values', () => {
  const validRoles = ['compliance', 'legal', 'risk', 'domain_sme'] as const;
  for (const role of validRoles) {
    it(`TC-S-020: accepts valid role "${role}"`, () => {
      const result = ApproveSchema.safeParse({ reviewerRole: role });
      expect(result.success).toBe(true);
    });
  }
});

describe('tech_lead role — layer required', () => {
  it('rejects tech_lead without a layer', () => {
    const result = ApproveSchema.safeParse({ reviewerRole: 'tech_lead' });
    expect(result.success).toBe(false);
  });

  it('accepts tech_lead with a valid layer', () => {
    const result = ApproveSchema.safeParse({ reviewerRole: 'tech_lead', layer: 'L3' });
    expect(result.success).toBe(true);
  });

  it('rejects tech_lead with an invalid layer value', () => {
    const result = ApproveSchema.safeParse({ reviewerRole: 'tech_lead', layer: 'L6' });
    expect(result.success).toBe(false);
  });

  it('layer is optional (and ignored) for non-tech_lead roles', () => {
    const result = ApproveSchema.safeParse({ reviewerRole: 'compliance', layer: 'L3' });
    expect(result.success).toBe(true);
  });
});

describe('TC-S-025–028: reviewerRole enum — invalid values rejected', () => {
  const invalidRoles = ['executive', 'admin', '', 'COMPLIANCE'];
  for (const role of invalidRoles) {
    it(`TC-S-025: rejects invalid role "${role}"`, () => {
      const result = ApproveSchema.safeParse({ reviewerRole: role });
      expect(result.success).toBe(false);
      expect(result.error?.flatten().fieldErrors.reviewerRole).toBeDefined();
    });
  }

  it('TC-S-026: missing reviewerRole is rejected', () => {
    const result = ApproveSchema.safeParse({ notes: 'looks good' });
    expect(result.success).toBe(false);
  });

  it('TC-S-027: null reviewerRole is rejected', () => {
    const result = ApproveSchema.safeParse({ reviewerRole: null });
    expect(result.success).toBe(false);
  });

  it('TC-S-028: numeric reviewerRole is rejected', () => {
    const result = ApproveSchema.safeParse({ reviewerRole: 1 });
    expect(result.success).toBe(false);
  });
});

describe('TC-S-029–031: allApproved computation', () => {
  it('TC-S-029: single approver just approved → allApproved true', () => {
    const approvals: Approval[] = [{ id: 'a1', status: 'pending' }];
    expect(computeAllApproved(approvals, 'a1')).toBe(true);
  });

  it('TC-S-030: one pending approver remaining → allApproved false', () => {
    const approvals: Approval[] = [
      { id: 'a1', status: 'pending' }, // just approved
      { id: 'a2', status: 'pending' }, // still waiting
    ];
    expect(computeAllApproved(approvals, 'a1')).toBe(false);
  });

  it('TC-S-031: all prior approvers approved, just-approved is last → allApproved true', () => {
    const approvals: Approval[] = [
      { id: 'a1', status: 'approved' },
      { id: 'a2', status: 'approved' },
      { id: 'a3', status: 'pending' }, // just approved
    ];
    expect(computeAllApproved(approvals, 'a3')).toBe(true);
  });
});

describe('excludeTechLead — tech_lead rows never count toward the certificate', () => {
  it('removes tech_lead rows, keeps governance roles', () => {
    const approvals: Approval[] = [
      { id: 'a1', status: 'approved', reviewerRole: 'compliance' },
      { id: 'a2', status: 'pending', reviewerRole: 'tech_lead' },
      { id: 'a3', status: 'pending', reviewerRole: 'tech_lead' },
    ];
    expect(excludeTechLead(approvals)).toEqual([{ id: 'a1', status: 'approved', reviewerRole: 'compliance' }]);
  });

  it('pending tech_lead rows do not block allApproved for governance roles once filtered', () => {
    const approvals: Approval[] = [
      { id: 'a1', status: 'pending', reviewerRole: 'compliance' }, // just approved
      { id: 'a2', status: 'pending', reviewerRole: 'tech_lead' },  // still pending, but excluded
    ];
    expect(computeAllApproved(excludeTechLead(approvals), 'a1')).toBe(true);
  });
});
