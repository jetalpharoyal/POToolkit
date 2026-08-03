/**
 * Collaborators API — validation and authorization predicates.
 * Mirror-of-implementation style per repo convention (route handlers need a
 * tenant DB, so the schema and predicates are mirrored from
 * api/specs/[id]/collaborators/route.ts and .../collaborators/[userId]/route.ts).
 * MUST stay in sync with those routes. DB-backed paths deferred until test DB harness.
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// --- Schema mirrored from api/specs/[id]/collaborators/route.ts ---

const AddSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(['editor', 'commenter']),
});

// --- Predicates mirrored from the POST route ---

type SpecRow = { authorId: string };

function canManage(access: 'admin' | 'author' | 'editor' | 'commenter' | null): boolean {
  return access === 'admin' || access === 'author';
}

function authorCantBeCollaborator(spec: SpecRow, userId: string): boolean {
  return userId === spec.authorId;
}

function alreadyCollaborator(existing: { id: string } | undefined): boolean {
  return existing !== undefined;
}

// --- Predicate mirrored from the DELETE route ---

function canRemove(access: 'admin' | 'author' | 'editor' | 'commenter' | null, sessionUserId: string, targetUserId: string): boolean {
  return canManage(access) || sessionUserId === targetUserId;
}

// --- Tests ---

describe('Add collaborator schema', () => {
  it('accepts a valid editor add', () => {
    expect(AddSchema.safeParse({ userId: 'user-1', role: 'editor' }).success).toBe(true);
  });

  it('accepts a valid commenter add', () => {
    expect(AddSchema.safeParse({ userId: 'user-1', role: 'commenter' }).success).toBe(true);
  });

  it('rejects an empty userId', () => {
    const result = AddSchema.safeParse({ userId: '', role: 'editor' });
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.userId).toBeDefined();
  });

  it('rejects a missing userId', () => {
    expect(AddSchema.safeParse({ role: 'editor' }).success).toBe(false);
  });

  it('rejects a role outside editor|commenter', () => {
    const result = AddSchema.safeParse({ userId: 'user-1', role: 'admin' });
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.role).toBeDefined();
  });

  it('rejects a missing role', () => {
    expect(AddSchema.safeParse({ userId: 'user-1' }).success).toBe(false);
  });
});

describe('POST authorization — manage capability required', () => {
  it('author and admin may add collaborators', () => {
    expect(canManage('author')).toBe(true);
    expect(canManage('admin')).toBe(true);
  });

  it('editor and commenter collaborators may NOT add collaborators', () => {
    expect(canManage('editor')).toBe(false);
    expect(canManage('commenter')).toBe(false);
  });

  it('non-collaborators may NOT add collaborators', () => {
    expect(canManage(null)).toBe(false);
  });
});

describe('AUTHOR_CANT_BE_COLLABORATOR predicate', () => {
  const spec = { authorId: 'author-1' };

  it('flags the author (route returns 400)', () => {
    expect(authorCantBeCollaborator(spec, 'author-1')).toBe(true);
  });

  it('allows any other member', () => {
    expect(authorCantBeCollaborator(spec, 'user-2')).toBe(false);
  });
});

describe('ALREADY_COLLABORATOR predicate (409)', () => {
  it('flags an existing collaborator row', () => {
    expect(alreadyCollaborator({ id: 'row-1' })).toBe(true);
  });

  it('allows a member with no existing row', () => {
    expect(alreadyCollaborator(undefined)).toBe(false);
  });
});

describe('DELETE authorization — manage or self-removal', () => {
  it('author and admin may remove any collaborator', () => {
    expect(canRemove('author', 'author-1', 'user-2')).toBe(true);
    expect(canRemove('admin', 'admin-1', 'user-2')).toBe(true);
  });

  it('a collaborator may remove themselves', () => {
    expect(canRemove('editor', 'user-2', 'user-2')).toBe(true);
    expect(canRemove('commenter', 'user-3', 'user-3')).toBe(true);
  });

  it('a collaborator may NOT remove another collaborator', () => {
    expect(canRemove('editor', 'user-2', 'user-3')).toBe(false);
    expect(canRemove('commenter', 'user-3', 'user-2')).toBe(false);
  });

  it('an outsider may NOT remove another user', () => {
    expect(canRemove(null, 'user-9', 'user-2')).toBe(false);
  });

  it('self-removal passes the guard even without a role; a missing row then 404s', () => {
    expect(canRemove(null, 'user-9', 'user-9')).toBe(true);
  });
});
