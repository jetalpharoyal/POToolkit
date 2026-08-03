/**
 * Change Packages — pure logic contracts for the advance, merge, layers, and create routes.
 * No DB required: mirrors the business rules extracted from each route handler.
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// ─── Shared types / constants mirrored from advance/route.ts ─────────────────

const STATUS_ORDER = ['analysis', 'design', 'sign_off', 'in_keel', 'building', 'merged'] as const;
type Status = typeof STATUS_ORDER[number];

function nextStatus(current: Status): Status | null {
  const idx = STATUS_ORDER.indexOf(current);
  return idx >= 0 && idx < STATUS_ORDER.length - 1 ? STATUS_ORDER[idx + 1] ?? null : null;
}

// ─── Gate logic mirrored from advance/route.ts ───────────────────────────────

type AdvanceGateInput = {
  status: Status;
  type: 'feature' | 'tech_debt' | 'hygiene';
  linkedKrId: string | null;
  sessionRole: 'admin' | 'member';
};

function checkAdvanceGates(pkg: AdvanceGateInput): { error: string; status: number } | null {
  if (pkg.status === 'merged') return { error: 'ALREADY_MERGED', status: 409 };
  if (!nextStatus(pkg.status)) return { error: 'NO_NEXT_STATUS', status: 409 };
  if (pkg.status === 'analysis' && pkg.type === 'feature' && !pkg.linkedKrId) {
    return { error: 'GATE_FAILED', status: 422 };
  }
  if ((pkg.status === 'sign_off' || pkg.status === 'in_keel') && pkg.sessionRole !== 'admin') {
    return { error: 'FORBIDDEN', status: 403 };
  }
  return null;
}

// ─── Merge guards mirrored from merge/route.ts ───────────────────────────────

function checkMergeGuards(status: Status): { error: string; status: number } | null {
  if (status === 'merged') return { error: 'ALREADY_MERGED', status: 409 };
  if (status !== 'building' && status !== 'in_keel') return { error: 'NOT_READY', status: 422 };
  return null;
}

// ─── Layers editability guard mirrored from layers/route.ts ──────────────────

function isLayerEditable(status: Status): boolean {
  return status === 'analysis' || status === 'design';
}

// ─── Schemas mirrored from route handlers ────────────────────────────────────

const VALID_LAYERS = ['L1', 'L2', 'L3', 'L4', 'L5'] as const;

const UpsertLayerSchema = z.object({
  layer: z.enum(VALID_LAYERS),
  content: z.record(z.unknown()),
});

const CreateSchema = z.object({
  type: z.enum(['feature', 'tech_debt', 'hygiene']),
  title: z.string().min(3).max(200),
  rationale: z.string().max(2000).default(''),
  linkedKrId: z.string().optional(),
  qualityDimension: z.enum(['performance', 'security', 'reliability', 'maintainability', 'ux']).optional(),
});

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('nextStatus — STATUS_ORDER linear progression', () => {
  it('analysis → design', () => expect(nextStatus('analysis')).toBe('design'));
  it('design → sign_off', () => expect(nextStatus('design')).toBe('sign_off'));
  it('sign_off → in_keel', () => expect(nextStatus('sign_off')).toBe('in_keel'));
  it('in_keel → building', () => expect(nextStatus('in_keel')).toBe('building'));
  it('building → merged', () => expect(nextStatus('building')).toBe('merged'));
  it('merged → null (terminal state)', () => expect(nextStatus('merged')).toBeNull());
});

describe('advance gate — OKR alignment (feature packages)', () => {
  it('feature package without linkedKrId in analysis → GATE_FAILED (422)', () => {
    const result = checkAdvanceGates({ status: 'analysis', type: 'feature', linkedKrId: null, sessionRole: 'member' });
    expect(result?.error).toBe('GATE_FAILED');
    expect(result?.status).toBe(422);
  });

  it('feature package with linkedKrId → gate passes', () => {
    const result = checkAdvanceGates({ status: 'analysis', type: 'feature', linkedKrId: 'kr-001', sessionRole: 'member' });
    expect(result).toBeNull();
  });

  it('tech_debt package without linkedKrId → gate passes (no OKR requirement)', () => {
    const result = checkAdvanceGates({ status: 'analysis', type: 'tech_debt', linkedKrId: null, sessionRole: 'member' });
    expect(result).toBeNull();
  });

  it('hygiene package without linkedKrId → gate passes', () => {
    const result = checkAdvanceGates({ status: 'analysis', type: 'hygiene', linkedKrId: null, sessionRole: 'member' });
    expect(result).toBeNull();
  });

  it('feature package not in analysis is not blocked by OKR gate', () => {
    const result = checkAdvanceGates({ status: 'design', type: 'feature', linkedKrId: null, sessionRole: 'member' });
    expect(result).toBeNull();
  });
});

describe('advance gate — admin-only transitions', () => {
  it('non-admin advancing from sign_off → FORBIDDEN (403)', () => {
    const result = checkAdvanceGates({ status: 'sign_off', type: 'tech_debt', linkedKrId: null, sessionRole: 'member' });
    expect(result?.error).toBe('FORBIDDEN');
    expect(result?.status).toBe(403);
  });

  it('non-admin advancing from in_keel → FORBIDDEN (403)', () => {
    const result = checkAdvanceGates({ status: 'in_keel', type: 'tech_debt', linkedKrId: null, sessionRole: 'member' });
    expect(result?.error).toBe('FORBIDDEN');
    expect(result?.status).toBe(403);
  });

  it('admin advancing from sign_off → gate passes', () => {
    const result = checkAdvanceGates({ status: 'sign_off', type: 'tech_debt', linkedKrId: null, sessionRole: 'admin' });
    expect(result).toBeNull();
  });

  it('admin advancing from in_keel → gate passes', () => {
    const result = checkAdvanceGates({ status: 'in_keel', type: 'tech_debt', linkedKrId: null, sessionRole: 'admin' });
    expect(result).toBeNull();
  });

  it('non-admin advancing from design → not blocked (admin gate only covers sign_off/in_keel)', () => {
    const result = checkAdvanceGates({ status: 'design', type: 'tech_debt', linkedKrId: null, sessionRole: 'member' });
    expect(result).toBeNull();
  });
});

describe('advance gate — terminal state', () => {
  it('already merged → ALREADY_MERGED (409)', () => {
    const result = checkAdvanceGates({ status: 'merged', type: 'tech_debt', linkedKrId: null, sessionRole: 'admin' });
    expect(result?.error).toBe('ALREADY_MERGED');
    expect(result?.status).toBe(409);
  });
});

describe('merge guards', () => {
  it('status=merged → ALREADY_MERGED (409)', () => {
    expect(checkMergeGuards('merged')?.error).toBe('ALREADY_MERGED');
    expect(checkMergeGuards('merged')?.status).toBe(409);
  });

  it('status=analysis → NOT_READY (422)', () => {
    expect(checkMergeGuards('analysis')?.error).toBe('NOT_READY');
    expect(checkMergeGuards('analysis')?.status).toBe(422);
  });

  it('status=design → NOT_READY (422)', () => {
    expect(checkMergeGuards('design')?.error).toBe('NOT_READY');
  });

  it('status=sign_off → NOT_READY (422)', () => {
    expect(checkMergeGuards('sign_off')?.error).toBe('NOT_READY');
  });

  it('status=in_keel → merge allowed', () => {
    expect(checkMergeGuards('in_keel')).toBeNull();
  });

  it('status=building → merge allowed', () => {
    expect(checkMergeGuards('building')).toBeNull();
  });
});

describe('layer editability guard', () => {
  it('analysis status → editable', () => expect(isLayerEditable('analysis')).toBe(true));
  it('design status → editable', () => expect(isLayerEditable('design')).toBe(true));
  it('sign_off status → NOT_EDITABLE', () => expect(isLayerEditable('sign_off')).toBe(false));
  it('in_keel status → NOT_EDITABLE', () => expect(isLayerEditable('in_keel')).toBe(false));
  it('building status → NOT_EDITABLE', () => expect(isLayerEditable('building')).toBe(false));
  it('merged status → NOT_EDITABLE', () => expect(isLayerEditable('merged')).toBe(false));
});

describe('UpsertLayerSchema', () => {
  it('accepts all valid layer values', () => {
    for (const layer of VALID_LAYERS) {
      const result = UpsertLayerSchema.safeParse({ layer, content: { key: 'value' } });
      expect(result.success).toBe(true);
    }
  });

  it('rejects invalid layer value', () => {
    expect(UpsertLayerSchema.safeParse({ layer: 'L6', content: {} }).success).toBe(false);
  });

  it('rejects missing content', () => {
    expect(UpsertLayerSchema.safeParse({ layer: 'L1' }).success).toBe(false);
  });

  it('accepts nested content object', () => {
    const result = UpsertLayerSchema.safeParse({ layer: 'L3', content: { rules: [{ id: 'R-001' }] } });
    expect(result.success).toBe(true);
  });
});

describe('CreateSchema', () => {
  it('accepts a minimal valid feature package', () => {
    const result = CreateSchema.safeParse({ type: 'feature', title: 'Add SSO login' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.rationale).toBe('');
  });

  it('rejects title shorter than 3 chars', () => {
    expect(CreateSchema.safeParse({ type: 'feature', title: 'ab' }).success).toBe(false);
  });

  it('rejects title longer than 200 chars', () => {
    expect(CreateSchema.safeParse({ type: 'feature', title: 'a'.repeat(201) }).success).toBe(false);
  });

  it('accepts title at exactly 3 chars (boundary)', () => {
    expect(CreateSchema.safeParse({ type: 'feature', title: 'abc' }).success).toBe(true);
  });

  it('accepts title at exactly 200 chars (boundary)', () => {
    expect(CreateSchema.safeParse({ type: 'feature', title: 'a'.repeat(200) }).success).toBe(true);
  });

  it('rejects invalid type', () => {
    expect(CreateSchema.safeParse({ type: 'spike', title: 'Valid title' }).success).toBe(false);
  });

  it('accepts all three valid types', () => {
    for (const type of ['feature', 'tech_debt', 'hygiene'] as const) {
      expect(CreateSchema.safeParse({ type, title: 'Valid title' }).success).toBe(true);
    }
  });

  it('accepts all valid qualityDimension values', () => {
    for (const qd of ['performance', 'security', 'reliability', 'maintainability', 'ux'] as const) {
      expect(CreateSchema.safeParse({ type: 'tech_debt', title: 'Fix perf', qualityDimension: qd }).success).toBe(true);
    }
  });

  it('rejects invalid qualityDimension', () => {
    expect(CreateSchema.safeParse({ type: 'tech_debt', title: 'Fix it', qualityDimension: 'scalability' }).success).toBe(false);
  });

  it('defaults rationale to empty string', () => {
    const result = CreateSchema.safeParse({ type: 'hygiene', title: 'Cleanup deps' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.rationale).toBe('');
  });

  it('rationale over 2000 chars is rejected', () => {
    expect(CreateSchema.safeParse({ type: 'feature', title: 'Title', rationale: 'x'.repeat(2001) }).success).toBe(false);
  });
});
