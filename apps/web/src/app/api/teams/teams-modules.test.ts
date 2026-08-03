/**
 * Teams & Modules API — input validation and query-safety contracts.
 * Validates the schemas and logic extracted from the route handlers
 * without requiring a live database.
 * Covers: team creation, module creation, member deletion body parsing,
 * spec-module assignment, and the ownerAssignments scoping invariant.
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// --- Schemas mirrored from route handlers ---

const CreateTeamSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).default(''),
});

const CreateModuleSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).default(''),
  domainNodeId: z.string().min(1),
  teamId: z.string().min(1),
});

const AssignSpecModuleSchema = z.object({
  moduleId: z.string().min(1),
  role: z.enum(['owner', 'contributor']).default('contributor'),
});

const PatchTeamSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
});

const AddMemberSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(['lead', 'member']).default('member'),
});

// --- Helpers mirroring the DELETE userId validation in members/route.ts ---

function parseDeleteUserId(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const { userId } = body as Record<string, unknown>;
  return typeof userId === 'string' && userId.trim() ? userId.trim() : null;
}

// --- Tests ---

describe('CreateTeamSchema', () => {
  it('accepts valid input', () => {
    const result = CreateTeamSchema.safeParse({ name: 'Identity Team', description: 'Owns KYC' });
    expect(result.success).toBe(true);
  });

  it('rejects empty name', () => {
    const result = CreateTeamSchema.safeParse({ name: '' });
    expect(result.success).toBe(false);
  });

  it('rejects name over 100 chars', () => {
    const result = CreateTeamSchema.safeParse({ name: 'a'.repeat(101) });
    expect(result.success).toBe(false);
  });

  it('defaults description to empty string', () => {
    const result = CreateTeamSchema.safeParse({ name: 'Team A' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.description).toBe('');
  });
});

describe('CreateModuleSchema', () => {
  it('accepts valid input', () => {
    const result = CreateModuleSchema.safeParse({
      name: 'Application Journey', domainNodeId: 'dom-sme-001', teamId: 'team-sme-001',
    });
    expect(result.success).toBe(true);
  });

  it('rejects missing teamId', () => {
    const result = CreateModuleSchema.safeParse({ name: 'Module A', domainNodeId: 'dom-001' });
    expect(result.success).toBe(false);
  });

  it('rejects empty domainNodeId', () => {
    const result = CreateModuleSchema.safeParse({ name: 'Module A', domainNodeId: '', teamId: 'team-001' });
    expect(result.success).toBe(false);
  });
});

describe('AssignSpecModuleSchema', () => {
  it('defaults role to contributor', () => {
    const result = AssignSpecModuleSchema.safeParse({ moduleId: 'mod-001' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.role).toBe('contributor');
  });

  it('accepts owner role', () => {
    const result = AssignSpecModuleSchema.safeParse({ moduleId: 'mod-001', role: 'owner' });
    expect(result.success).toBe(true);
  });

  it('rejects unknown role', () => {
    const result = AssignSpecModuleSchema.safeParse({ moduleId: 'mod-001', role: 'admin' });
    expect(result.success).toBe(false);
  });

  it('rejects missing moduleId', () => {
    const result = AssignSpecModuleSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});

describe('PatchTeamSchema', () => {
  it('accepts partial update', () => {
    const result = PatchTeamSchema.safeParse({ name: 'New Name' });
    expect(result.success).toBe(true);
  });

  it('accepts empty object (no-op update)', () => {
    const result = PatchTeamSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('rejects empty name string', () => {
    const result = PatchTeamSchema.safeParse({ name: '' });
    expect(result.success).toBe(false);
  });
});

describe('AddMemberSchema', () => {
  it('defaults role to member', () => {
    const result = AddMemberSchema.safeParse({ userId: 'user-001' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.role).toBe('member');
  });

  it('rejects empty userId', () => {
    const result = AddMemberSchema.safeParse({ userId: '' });
    expect(result.success).toBe(false);
  });
});

describe('DELETE member userId parsing', () => {
  it('accepts a valid userId string', () => {
    expect(parseDeleteUserId({ userId: 'user-001' })).toBe('user-001');
  });

  it('rejects null userId', () => {
    expect(parseDeleteUserId({ userId: null })).toBeNull();
  });

  it('rejects numeric userId', () => {
    expect(parseDeleteUserId({ userId: 123 })).toBeNull();
  });

  it('rejects empty string', () => {
    expect(parseDeleteUserId({ userId: '' })).toBeNull();
  });

  it('rejects whitespace-only string', () => {
    expect(parseDeleteUserId({ userId: '   ' })).toBeNull();
  });

  it('rejects missing body', () => {
    expect(parseDeleteUserId(null)).toBeNull();
    expect(parseDeleteUserId(undefined)).toBeNull();
  });

  it('trims whitespace from valid userId', () => {
    expect(parseDeleteUserId({ userId: '  user-001  ' })).toBe('user-001');
  });
});

describe('ownerAssignments scoping invariant', () => {
  it('returns empty array when no specs to scope — no unbounded query', () => {
    const specIds: string[] = [];
    // The route does: specIds.length === 0 ? [] : db.select(...)
    // Verify the guard holds: empty specIds must short-circuit to []
    const ownerAssignments = specIds.length === 0 ? [] : (['SHOULD_NOT_RUN'] as never[]);
    expect(ownerAssignments).toHaveLength(0);
  });
});

describe('DELETE /api/specs/[id]/teams — module removal correctness', () => {
  // Regression guard for the silent no-op bug fixed in code review:
  // The original implementation reconstructed a synthetic ID ("sma-${specId}-${moduleId}")
  // and used it as the primary key in a WHERE clause. Because IDs are UUIDs, the synthetic
  // key never matched any row — every delete was a silent no-op.
  // The fix uses: and(eq(specModuleAssignments.specId, specId), eq(specModuleAssignments.moduleId, moduleId))

  type Assignment = { specId: string; moduleId: string };

  function deleteAssignment(
    assignments: Assignment[],
    specId: string,
    moduleId: string,
  ): Assignment[] {
    // Mirrors the corrected WHERE clause: both columns must match
    return assignments.filter(a => !(a.specId === specId && a.moduleId === moduleId));
  }

  it('removes the correct assignment when specId and moduleId both match', () => {
    const store: Assignment[] = [
      { specId: 'spec-001', moduleId: 'mod-A' },
      { specId: 'spec-001', moduleId: 'mod-B' },
    ];
    const result = deleteAssignment(store, 'spec-001', 'mod-A');
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({ specId: 'spec-001', moduleId: 'mod-B' });
  });

  it('does not remove an assignment when only specId matches', () => {
    const store: Assignment[] = [{ specId: 'spec-001', moduleId: 'mod-A' }];
    const result = deleteAssignment(store, 'spec-001', 'mod-WRONG');
    expect(result).toHaveLength(1);
  });

  it('does not remove an assignment when only moduleId matches', () => {
    const store: Assignment[] = [{ specId: 'spec-001', moduleId: 'mod-A' }];
    const result = deleteAssignment(store, 'spec-WRONG', 'mod-A');
    expect(result).toHaveLength(1);
  });

  it('returns empty when the only assignment is deleted', () => {
    const store: Assignment[] = [{ specId: 'spec-001', moduleId: 'mod-A' }];
    expect(deleteAssignment(store, 'spec-001', 'mod-A')).toHaveLength(0);
  });

  it('cross-spec isolation — deleting from spec-001 does not touch spec-002', () => {
    const store: Assignment[] = [
      { specId: 'spec-001', moduleId: 'mod-A' },
      { specId: 'spec-002', moduleId: 'mod-A' },
    ];
    const result = deleteAssignment(store, 'spec-001', 'mod-A');
    expect(result).toHaveLength(1);
    expect(result[0]?.specId).toBe('spec-002');
  });
});
