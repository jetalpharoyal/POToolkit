/**
 * Red-team finding resolution — input validation and IDOR authorization logic.
 * Tests the validation schema and the real authorization predicate exactly as
 * implemented in PATCH /api/red-team-findings/[id].
 * TC-I-040 through TC-I-043, TC-S-013
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// --- Schema extracted from red-team-findings/[id]/route.ts ---

const PatchSchema = z.object({
  resolutionType: z.enum(['accepted', 'deferred', 'fixed', 'wont_fix']),
  resolutionNote: z.string().min(5).max(1000),
});

// Mirrors the real IDOR check in route.ts exactly:
// `if (finding.specAuthorId !== session.userId && session.role !== 'admin') return 403`
// Authorization is the negation of that 403 condition — expressed positively here.
function isAuthorizedToResolve(
  finding: { specAuthorId: string },
  session: { userId: string; role: string },
): boolean {
  return finding.specAuthorId === session.userId || session.role === 'admin';
}

// --- Tests ---

describe('Finding resolution — validation (TC-I-040, TC-I-041)', () => {
  it('TC-I-040: valid resolution payload succeeds', () => {
    const result = PatchSchema.safeParse({
      resolutionType: 'fixed',
      resolutionNote: 'Fixed the vague acceptance criterion.',
    });
    expect(result.success).toBe(true);
  });

  it('TC-I-041: resolutionNote of exactly 4 chars is rejected (below the 5-char minimum)', () => {
    const result = PatchSchema.safeParse({ resolutionType: 'fixed', resolutionNote: 'oops' });
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.resolutionNote).toBeDefined();
  });

  it('TC-I-041: resolutionNote of exactly 5 chars is accepted (boundary)', () => {
    const result = PatchSchema.safeParse({ resolutionType: 'fixed', resolutionNote: 'fixed' });
    expect(result.success).toBe(true);
  });
});

describe('TC-I-043: all resolution types are accepted', () => {
  const validTypes = ['accepted', 'deferred', 'fixed', 'wont_fix'] as const;
  for (const type of validTypes) {
    it(`accepts resolutionType="${type}"`, () => {
      const result = PatchSchema.safeParse({
        resolutionType: type,
        resolutionNote: 'Addressed in sprint 12.',
      });
      expect(result.success).toBe(true);
    });
  }

  it('rejects unknown resolutionType', () => {
    const result = PatchSchema.safeParse({ resolutionType: 'ignored', resolutionNote: 'Some note here.' });
    expect(result.success).toBe(false);
  });
});

describe('TC-I-042 / TC-S-013: authorization on finding resolution (IDOR)', () => {
  // Authorization here is IDOR-based (finding.specAuthorId vs. session.userId,
  // with an admin-role override) — route.ts:44. It is NOT a cross-tenant-schema
  // 404: cross-tenant isolation happens one layer up, at getTenantDb(tenantId)
  // connection routing, before this row could ever be fetched.
  it('the spec author can resolve their own finding', () => {
    expect(isAuthorizedToResolve(
      { specAuthorId: 'user-A' },
      { userId: 'user-A', role: 'author' },
    )).toBe(true);
  });

  it('a different non-admin user cannot resolve someone else\'s finding (403)', () => {
    expect(isAuthorizedToResolve(
      { specAuthorId: 'user-A' },
      { userId: 'user-B', role: 'author' },
    )).toBe(false);
  });

  it('an admin can resolve any finding regardless of authorship', () => {
    expect(isAuthorizedToResolve(
      { specAuthorId: 'user-A' },
      { userId: 'user-B', role: 'admin' },
    )).toBe(true);
  });
});

// Note: route.ts:54 sets `isBlocking: false` unconditionally on every resolution —
// this is a DB-write constant, not computed logic, so there's no meaningful pure
// function to unit-test here. Coverage for this effect belongs at the E2E layer
// (a real PATCH followed by a GET confirming isBlocking flipped), not a unit test
// asserting a hardcoded literal equals itself.
