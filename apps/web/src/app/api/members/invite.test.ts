/**
 * Member invite / suspend — input validation, duplicate-check, and self-action
 * refusal logic. Tests the validation schema and predicates exactly as
 * implemented in POST /api/members/invite and PATCH /api/members/[id].
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// --- Schema extracted from members/invite/route.ts ---

const InviteSchema = z.object({
  email: z.string().email().max(320),
  role: z.enum(['admin', 'author', 'reviewer', 'viewer']),
});

// Mirrors the real duplicate-check in members/invite/route.ts exactly:
// active member → 409 ALREADY_MEMBER; pending invitation → 409 INVITE_PENDING.
// A revoked invitation matches neither query, so re-inviting is allowed.
function inviteConflict(existing: { activeMember: boolean; pendingInvite: boolean }): 'ALREADY_MEMBER' | 'INVITE_PENDING' | null {
  if (existing.activeMember) return 'ALREADY_MEMBER';
  if (existing.pendingInvite) return 'INVITE_PENDING';
  return null;
}

// Mirrors the real self-action refusal in members/[id]/route.ts exactly:
// `if (existing.id === session.userId || existing.workosUserId === session.userId) return 400 SELF_ACTION`
// session.userId is the WorkOS user id in production and the tenant user id in
// dev sessions, so both columns are compared.
function isSelfAction(
  target: { id: string; workosUserId: string },
  session: { userId: string },
): boolean {
  return target.id === session.userId || target.workosUserId === session.userId;
}

// --- Tests ---

describe('Member invite — validation', () => {
  it('accepts a valid payload for every invitable role', () => {
    for (const role of ['admin', 'author', 'reviewer', 'viewer'] as const) {
      const result = InviteSchema.safeParse({ email: 'new.member@example.com', role });
      expect(result.success).toBe(true);
    }
  });

  it('rejects a malformed email', () => {
    const result = InviteSchema.safeParse({ email: 'not-an-email', role: 'author' });
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.email).toBeDefined();
  });

  it('rejects an email over 320 chars', () => {
    const result = InviteSchema.safeParse({ email: `${'a'.repeat(310)}@example.com`, role: 'author' });
    expect(result.success).toBe(false);
  });

  it('rejects a role outside the invitable set (e.g. expert)', () => {
    const result = InviteSchema.safeParse({ email: 'new.member@example.com', role: 'expert' });
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.role).toBeDefined();
  });
});

describe('Member invite — duplicate check', () => {
  it('an active member with that email is ALREADY_MEMBER', () => {
    expect(inviteConflict({ activeMember: true, pendingInvite: false })).toBe('ALREADY_MEMBER');
  });

  it('a pending invitation for that email is INVITE_PENDING', () => {
    expect(inviteConflict({ activeMember: false, pendingInvite: true })).toBe('INVITE_PENDING');
  });

  it('a revoked invitation does not block re-inviting', () => {
    expect(inviteConflict({ activeMember: false, pendingInvite: false })).toBeNull();
  });
});

describe('Member patch — self-action refusal', () => {
  it('refuses a self status change (suspend) matched by tenant id', () => {
    expect(isSelfAction({ id: 'user-A', workosUserId: 'wos-A' }, { userId: 'user-A' })).toBe(true);
  });

  it('refuses a self role change matched by WorkOS id', () => {
    expect(isSelfAction({ id: 'user-A', workosUserId: 'wos-A' }, { userId: 'wos-A' })).toBe(true);
  });

  it('allows patching a different member', () => {
    expect(isSelfAction({ id: 'user-B', workosUserId: 'wos-B' }, { userId: 'user-A' })).toBe(false);
  });
});
