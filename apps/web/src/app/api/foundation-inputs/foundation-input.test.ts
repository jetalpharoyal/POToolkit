/**
 * Foundation input — mandatory gate, content hash, and drift detection.
 *
 * TC-F-001 to TC-F-012: gate enforcement
 * TC-F-013 to TC-F-018: hash computation
 * TC-F-019 to TC-F-023: foundationChanged drift detection
 */
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';

// ─── Gate logic (mirrors synthesize/route.ts) ─────────────────────────────────

const REQUIRED_FILLED = 3;
const MIN_WORD_COUNT = 10;

function countFilledDimensions(dims: Array<{ wordCount: number | null }>): number {
  return dims.filter(d => (d.wordCount ?? 0) >= MIN_WORD_COUNT).length;
}

function gateCheck(dims: Array<{ wordCount: number | null }>): { ok: boolean; filledCount: number } {
  const filledCount = countFilledDimensions(dims);
  return { ok: filledCount >= REQUIRED_FILLED, filledCount };
}

// ─── Hash computation (mirrors dimensions/route.ts) ───────────────────────────

function computeFoundationHash(contents: string[]): string {
  return createHash('sha256').update(contents.join('\0')).digest('hex');
}

// ─── Drift detection (mirrors layers/route.ts and red-team/route.ts) ──────────

function isFoundationChanged(
  versionHash: string | null,
  currentHash: string | null,
): boolean {
  if (versionHash === null) return false; // pre-feature spec version — no baseline
  if (currentHash === null) return false; // foundation never saved — treat as unchanged
  return versionHash !== currentHash;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('TC-F-001–004: mandatory gate — word count threshold', () => {
  it('TC-F-001: 9-word dimension does not count as filled', () => {
    const { ok } = gateCheck([
      { wordCount: 9 }, { wordCount: 15 }, { wordCount: 20 },
    ]);
    expect(ok).toBe(false);
  });

  it('TC-F-002: exactly 10 words counts as filled (boundary)', () => {
    const { ok, filledCount } = gateCheck([
      { wordCount: 10 }, { wordCount: 10 }, { wordCount: 10 },
    ]);
    expect(ok).toBe(true);
    expect(filledCount).toBe(3);
  });

  it('TC-F-003: null wordCount is treated as 0', () => {
    const { ok } = gateCheck([
      { wordCount: null }, { wordCount: null }, { wordCount: 50 },
    ]);
    expect(ok).toBe(false);
  });

  it('TC-F-004: wordCount of 0 does not count', () => {
    const { ok } = gateCheck([
      { wordCount: 0 }, { wordCount: 0 }, { wordCount: 0 },
    ]);
    expect(ok).toBe(false);
  });
});

describe('TC-F-005–008: mandatory gate — filled count threshold', () => {
  it('TC-F-005: 0 filled → gate blocks', () => {
    const dims = Array(9).fill({ wordCount: 0 });
    expect(gateCheck(dims).ok).toBe(false);
  });

  it('TC-F-006: 2 filled → gate blocks', () => {
    const dims = [{ wordCount: 15 }, { wordCount: 12 }, ...Array(7).fill({ wordCount: 0 })];
    const { ok, filledCount } = gateCheck(dims);
    expect(ok).toBe(false);
    expect(filledCount).toBe(2);
  });

  it('TC-F-007: exactly 3 filled → gate passes', () => {
    const dims = [{ wordCount: 15 }, { wordCount: 12 }, { wordCount: 20 }, ...Array(6).fill({ wordCount: 0 })];
    expect(gateCheck(dims).ok).toBe(true);
  });

  it('TC-F-008: all 9 filled → gate passes', () => {
    const dims = Array(9).fill({ wordCount: 25 });
    expect(gateCheck(dims).ok).toBe(true);
  });
});

describe('TC-F-009–012: gate returns structured error payload', () => {
  it('TC-F-009: filledCount returned correctly when gate fails', () => {
    const dims = [{ wordCount: 30 }, ...Array(8).fill({ wordCount: 0 })];
    const result = gateCheck(dims);
    expect(result.ok).toBe(false);
    expect(result.filledCount).toBe(1);
  });

  it('TC-F-010: filledCount returned correctly when gate passes', () => {
    const dims = Array(5).fill({ wordCount: 20 });
    const result = gateCheck(dims);
    expect(result.ok).toBe(true);
    expect(result.filledCount).toBe(5);
  });

  it('TC-F-011: high word counts do not double-count', () => {
    const dims = [{ wordCount: 1000 }, { wordCount: 500 }, { wordCount: 200 }];
    expect(gateCheck(dims).filledCount).toBe(3);
  });

  it('TC-F-012: mixed null and non-null wordCounts count correctly', () => {
    const dims = [{ wordCount: null }, { wordCount: 12 }, { wordCount: null }, { wordCount: 15 }, { wordCount: 20 }];
    expect(gateCheck(dims).filledCount).toBe(3);
  });
});

describe('TC-F-013–016: content hash — stability and sensitivity', () => {
  it('TC-F-013: same content produces the same hash (deterministic)', () => {
    const contents = ['outcome text here now', 'friction and problem', 'why now is urgent', '', '', '', '', '', ''];
    expect(computeFoundationHash(contents)).toBe(computeFoundationHash(contents));
  });

  it('TC-F-014: changing one dimension changes the hash', () => {
    const base = ['a', 'b', 'c', '', '', '', '', '', ''];
    const modified = ['a', 'b', 'CHANGED', '', '', '', '', '', ''];
    expect(computeFoundationHash(base)).not.toBe(computeFoundationHash(modified));
  });

  it('TC-F-015: dimension index matters — same content in different position produces different hash', () => {
    const first  = ['hello world content', '', '', '', '', '', '', '', ''];
    const eighth = ['', '', '', '', '', '', '', '', 'hello world content'];
    expect(computeFoundationHash(first)).not.toBe(computeFoundationHash(eighth));
  });

  it('TC-F-016: all-empty foundation has a stable hash', () => {
    const empty = Array(9).fill('');
    const hash1 = computeFoundationHash(empty);
    const hash2 = computeFoundationHash(empty);
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64); // SHA-256 hex = 64 chars
  });
});

describe('TC-F-017–018: hash format', () => {
  it('TC-F-017: hash is a 64-character hex string', () => {
    const hash = computeFoundationHash(['some content', 'more content']);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('TC-F-018: whitespace differences in content change the hash', () => {
    const trimmed = computeFoundationHash(['hello world', '', '', '', '', '', '', '', '']);
    const padded  = computeFoundationHash(['hello world ', '', '', '', '', '', '', '', '']);
    expect(trimmed).not.toBe(padded);
  });
});

describe('TC-F-019–023: foundationChanged drift detection', () => {
  it('TC-F-019: matching hashes → no drift', () => {
    const hash = 'abc123';
    expect(isFoundationChanged(hash, hash)).toBe(false);
  });

  it('TC-F-020: different hashes → drift detected', () => {
    expect(isFoundationChanged('hash-at-synthesis', 'hash-after-edit')).toBe(true);
  });

  it('TC-F-021: null versionHash (pre-feature spec) → no drift regardless of current hash', () => {
    expect(isFoundationChanged(null, 'any-current-hash')).toBe(false);
  });

  it('TC-F-022: null currentHash (foundation never saved) → no drift', () => {
    expect(isFoundationChanged('hash-at-synthesis', null)).toBe(false);
  });

  it('TC-F-023: both null → no drift', () => {
    expect(isFoundationChanged(null, null)).toBe(false);
  });
});
