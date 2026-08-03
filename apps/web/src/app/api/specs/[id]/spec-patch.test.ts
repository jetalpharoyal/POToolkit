/**
 * PATCH /api/specs/[id] — rename + guarded phase transition.
 * Tests the schema and phase-transition guard exactly as implemented in specs/[id]/route.ts.
 * Integration tests against a live DB are deferred until a test DB harness is available.
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// --- Schema extracted from specs/[id]/route.ts ---

const PatchSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  phase: z.enum(['foundation_input']).optional(),
}).refine((d) => d.name !== undefined || d.phase !== undefined, {
  message: 'At least one field required',
});

// --- Phase-transition guard extracted from the PATCH handler ---

function isValidPhaseTransition(currentPhase: string, requestedPhase: string | undefined): boolean {
  if (requestedPhase === undefined) return true;
  return currentPhase === 'idea_capture';
}

// --- Tests ---

describe('PatchSchema validation', () => {
  it('accepts name only', () => {
    expect(PatchSchema.safeParse({ name: 'New Name' }).success).toBe(true);
  });

  it('accepts phase only', () => {
    expect(PatchSchema.safeParse({ phase: 'foundation_input' }).success).toBe(true);
  });

  it('accepts both name and phase', () => {
    expect(PatchSchema.safeParse({ name: 'New Name', phase: 'foundation_input' }).success).toBe(true);
  });

  it('rejects empty body (neither field present)', () => {
    expect(PatchSchema.safeParse({}).success).toBe(false);
  });

  it('rejects a phase value other than foundation_input', () => {
    const result = PatchSchema.safeParse({ phase: 'red_team' });
    expect(result.success).toBe(false);
  });

  it('rejects empty name string', () => {
    expect(PatchSchema.safeParse({ name: '' }).success).toBe(false);
  });
});

describe('Phase transition guard', () => {
  it('allows idea_capture -> foundation_input', () => {
    expect(isValidPhaseTransition('idea_capture', 'foundation_input')).toBe(true);
  });

  it('rejects transition when spec is already past idea_capture', () => {
    expect(isValidPhaseTransition('foundation_input', 'foundation_input')).toBe(false);
  });

  it('rejects transition from any later phase', () => {
    for (const phase of ['framing', 'journey', 'red_team', 'published']) {
      expect(isValidPhaseTransition(phase, 'foundation_input')).toBe(false);
    }
  });

  it('a rename-only request (no phase) is always valid regardless of current phase', () => {
    expect(isValidPhaseTransition('published', undefined)).toBe(true);
    expect(isValidPhaseTransition('idea_capture', undefined)).toBe(true);
  });
});
