/**
 * Initiative routes — input validation and epic lifecycle predicates.
 * Tests the validation schemas and guard predicates exactly as implemented in
 * api/initiatives routes (POST create, epic PATCH dependsOn cycle check,
 * EPIC_LOCKED delete, ALREADY_CREATED create-spec). DB tests deferred until
 * a test DB harness exists — same convention as specs-crud.test.ts.
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { detectCycle } from '@/lib/initiative-plan';

// --- Schemas extracted from api/initiatives routes ---

const CreateInitiativeSchema = z.object({
  name: z.string().min(3).max(120),
  prdText: z.string().min(200).max(50_000),
  domainStrategyObjectId: z.string().min(1),
});

const PatchEpicSchema = z.object({
  name: z.string().min(3).max(200).optional(),
  scope: z.string().trim().min(1).max(4000).optional(),
  rationale: z.string().max(2000).optional(),
  dependsOn: z.array(z.string()).optional(),
}).refine((d) => d.name !== undefined || d.scope !== undefined || d.rationale !== undefined || d.dependsOn !== undefined, {
  message: 'At least one field required',
});

const VALID_PRD = 'A'.repeat(200);

// --- Predicates extracted from api/initiatives/[id]/epics routes ---

// PATCH: dependsOn change is rejected when it closes a cycle (400 CYCLE).
function wouldCycle(siblings: { id: string; dependsOn: string[] }[], epicId: string, dependsOn: string[]): boolean {
  const edges = Object.fromEntries(siblings.map(s => [s.id, s.id === epicId ? dependsOn : s.dependsOn]));
  return detectCycle(edges) !== null;
}

// DELETE: only unlocked epics (specId IS NULL) can be deleted (409 EPIC_LOCKED).
function isEpicLocked(epic: { specId: string | null }): boolean {
  return epic.specId !== null;
}

// create-spec: an epic with specId already set is rejected (409 ALREADY_CREATED).
function isAlreadyCreated(epic: { specId: string | null }): boolean {
  return epic.specId !== null;
}

// --- Tests ---

describe('Initiative creation validation', () => {
  it('rejects prdText shorter than 200 chars (400 VALIDATION_ERROR)', () => {
    const result = CreateInitiativeSchema.safeParse({
      name: 'Valid Initiative',
      prdText: 'too short',
      domainStrategyObjectId: 'node-1',
    });
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.prdText).toBeDefined();
  });

  it('accepts prdText at exactly 200 chars (boundary)', () => {
    const result = CreateInitiativeSchema.safeParse({
      name: 'Valid Initiative',
      prdText: VALID_PRD,
      domainStrategyObjectId: 'node-1',
    });
    expect(result.success).toBe(true);
  });

  it('rejects prdText longer than 50,000 chars', () => {
    const result = CreateInitiativeSchema.safeParse({
      name: 'Valid Initiative',
      prdText: 'A'.repeat(50_001),
      domainStrategyObjectId: 'node-1',
    });
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.prdText).toBeDefined();
  });

  it('rejects name shorter than 3 / longer than 120 chars', () => {
    for (const name of ['ab', 'a'.repeat(121)]) {
      const result = CreateInitiativeSchema.safeParse({ name, prdText: VALID_PRD, domainStrategyObjectId: 'node-1' });
      expect(result.success).toBe(false);
      expect(result.error?.flatten().fieldErrors.name).toBeDefined();
    }
  });

  it('rejects a missing domainStrategyObjectId', () => {
    const result = CreateInitiativeSchema.safeParse({ name: 'Valid Initiative', prdText: VALID_PRD });
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.domainStrategyObjectId).toBeDefined();
  });
});

describe('Epic PATCH dependsOn cycle predicate', () => {
  const siblings = [
    { id: 'e1', dependsOn: [] as string[] },
    { id: 'e2', dependsOn: ['e1'] },
    { id: 'e3', dependsOn: ['e2'] },
  ];

  it('accepts a dependsOn change that keeps the graph acyclic', () => {
    expect(wouldCycle(siblings, 'e3', ['e1'])).toBe(false);
    expect(wouldCycle(siblings, 'e1', [])).toBe(false);
  });

  it('rejects a dependsOn change that closes a cycle (400 CYCLE)', () => {
    // e1 → e3 while e3 → e2 → e1 already exists closes e1→e3→e2→e1
    expect(wouldCycle(siblings, 'e1', ['e3'])).toBe(true);
  });

  it('rejects a self-dependency', () => {
    expect(wouldCycle(siblings, 'e2', ['e2'])).toBe(true);
  });

  it('PatchEpicSchema requires at least one field', () => {
    expect(PatchEpicSchema.safeParse({}).success).toBe(false);
    expect(PatchEpicSchema.safeParse({ dependsOn: [] }).success).toBe(true);
  });
});

describe('Epic DELETE — EPIC_LOCKED predicate', () => {
  it('unlocked epic (specId null) can be deleted', () => {
    expect(isEpicLocked({ specId: null })).toBe(false);
  });

  it('locked epic (specId set) returns 409 EPIC_LOCKED', () => {
    expect(isEpicLocked({ specId: 'spec-uuid' })).toBe(true);
  });
});

describe('create-spec — ALREADY_CREATED predicate', () => {
  it('epic without specId proceeds to spec creation', () => {
    expect(isAlreadyCreated({ specId: null })).toBe(false);
  });

  it('epic with specId returns 409 ALREADY_CREATED', () => {
    expect(isAlreadyCreated({ specId: 'spec-uuid' })).toBe(true);
  });
});

describe('author-or-admin write guard (contract check)', () => {
  // All initiative write routes use:
  //   initiative.authorId !== session.userId && session.role !== 'admin' → 403
  const canWrite = (authorId: string, session: { userId: string; role: string }) =>
    authorId === session.userId || session.role === 'admin';

  it('author can write, other users cannot, admin overrides', () => {
    expect(canWrite('u1', { userId: 'u1', role: 'author' })).toBe(true);
    expect(canWrite('u1', { userId: 'u2', role: 'author' })).toBe(false);
    expect(canWrite('u1', { userId: 'u2', role: 'admin' })).toBe(true);
  });
});
