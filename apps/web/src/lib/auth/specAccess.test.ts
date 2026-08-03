/**
 * specAccess tests — the full access × capability matrix for hasCapability.
 * resolveSpecAccess precedence (admin → author → collaborator row → null) is
 * NOT unit-tested here: it needs a tenant DB and is covered by route-level
 * integration. DB test deferred until test DB harness (per repo convention).
 */
import { describe, it, expect } from 'vitest';
import { hasCapability, type SpecAccess, type SpecCapability } from './specAccess';

const LEVELS: Array<SpecAccess | null> = ['admin', 'author', 'editor', 'commenter', null];
const CAPS: SpecCapability[] = ['read', 'edit', 'comment', 'manage'];

// Expected matrix — mirrors the CAPABILITIES table in specAccess.ts.
const MATRIX: Record<SpecAccess, SpecCapability[]> = {
  admin: ['read', 'edit', 'comment', 'manage'],
  author: ['read', 'edit', 'comment', 'manage'],
  editor: ['read', 'edit', 'comment'],
  commenter: ['read', 'comment'],
};

describe('hasCapability — access × capability matrix', () => {
  for (const level of LEVELS) {
    for (const cap of CAPS) {
      const expected = level !== null && MATRIX[level].includes(cap);
      it(`${level ?? 'null'} ${expected ? 'can' : 'cannot'} ${cap}`, () => {
        expect(hasCapability(level, cap)).toBe(expected);
      });
    }
  }

  it('editor cannot manage (publish/archive/collaborators stay author/admin)', () => {
    expect(hasCapability('editor', 'manage')).toBe(false);
  });

  it('commenter can comment but not edit', () => {
    expect(hasCapability('commenter', 'comment')).toBe(true);
    expect(hasCapability('commenter', 'edit')).toBe(false);
  });
});
