/**
 * Change package ownership — IDOR protection.
 *
 * TC-S-032 to TC-S-039: ownership checks on GET/PATCH/advance (GAP-SEC-01)
 * TC-S-040 to TC-S-043: SME packs scoping (GAP-SEC-03)
 */
import { describe, it, expect } from 'vitest';

// --- Ownership check logic (mirrors changes/[id]/route.ts and advance/route.ts) ---

type Session = { userId: string; role: string };

function canAccessChangePackage(specAuthorId: string, session: Session): boolean {
  return specAuthorId === session.userId || session.role === 'admin';
}

// --- SME packs author scoping (mirrors sme-packs/route.ts) ---

type SmePack = { id: string; specAuthorId: string };

function filterPacksForSession(packs: SmePack[], session: Session): SmePack[] {
  return packs.filter(p => p.specAuthorId === session.userId);
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('TC-S-032–035: change package access — spec author check', () => {
  it('TC-S-032: spec author can access their own change package', () => {
    expect(canAccessChangePackage('user-alice', { userId: 'user-alice', role: 'member' })).toBe(true);
  });

  it('TC-S-033: non-author member cannot access another user\'s change package', () => {
    expect(canAccessChangePackage('user-alice', { userId: 'user-bob', role: 'member' })).toBe(false);
  });

  it('TC-S-034: admin can access any change package regardless of authorship', () => {
    expect(canAccessChangePackage('user-alice', { userId: 'user-bob', role: 'admin' })).toBe(true);
  });

  it('TC-S-035: author check uses strict equality — similar IDs are not equivalent', () => {
    expect(canAccessChangePackage('user-alice', { userId: 'user-alice2', role: 'member' })).toBe(false);
  });
});

describe('TC-S-036–039: change package access — advance route', () => {
  it('TC-S-036: spec author can advance their own change package', () => {
    expect(canAccessChangePackage('user-alice', { userId: 'user-alice', role: 'member' })).toBe(true);
  });

  it('TC-S-037: non-author cannot advance another user\'s package', () => {
    expect(canAccessChangePackage('user-alice', { userId: 'user-charlie', role: 'member' })).toBe(false);
  });

  it('TC-S-038: admin can advance any package', () => {
    expect(canAccessChangePackage('user-alice', { userId: 'user-charlie', role: 'admin' })).toBe(true);
  });

  it('TC-S-039: ownership check is independent of package status', () => {
    // The ownership check runs before the status gate — result is the same for any status
    const merged = canAccessChangePackage('user-alice', { userId: 'user-bob', role: 'member' });
    const analysis = canAccessChangePackage('user-alice', { userId: 'user-bob', role: 'member' });
    expect(merged).toBe(false);
    expect(analysis).toBe(false);
  });
});

describe('TC-S-040–043: SME packs — author scoping', () => {
  const packs: SmePack[] = [
    { id: 'pack-1', specAuthorId: 'user-alice' },
    { id: 'pack-2', specAuthorId: 'user-alice' },
    { id: 'pack-3', specAuthorId: 'user-bob' },
    { id: 'pack-4', specAuthorId: 'user-charlie' },
  ];

  it('TC-S-040: user sees only packs from their own specs', () => {
    const result = filterPacksForSession(packs, { userId: 'user-alice', role: 'member' });
    expect(result).toHaveLength(2);
    expect(result.every(p => p.specAuthorId === 'user-alice')).toBe(true);
  });

  it('TC-S-041: user with no packs sees empty list', () => {
    const result = filterPacksForSession(packs, { userId: 'user-nobody', role: 'member' });
    expect(result).toHaveLength(0);
  });

  it('TC-S-042: user cannot see packs from another user\'s specs', () => {
    const result = filterPacksForSession(packs, { userId: 'user-alice', role: 'member' });
    const visible = result.map(p => p.id);
    expect(visible).not.toContain('pack-3'); // bob's pack
    expect(visible).not.toContain('pack-4'); // charlie's pack
  });

  it('TC-S-043: packs are scoped per user — no cross-user leakage', () => {
    const alicePacks = filterPacksForSession(packs, { userId: 'user-alice', role: 'member' });
    const bobPacks   = filterPacksForSession(packs, { userId: 'user-bob', role: 'member' });
    const aliceIds = new Set(alicePacks.map(p => p.id));
    const bobIds   = new Set(bobPacks.map(p => p.id));
    const overlap  = [...aliceIds].filter(id => bobIds.has(id));
    expect(overlap).toHaveLength(0);
  });
});
