/**
 * Portfolio OKR cascade health — pure logic, no DB.
 * SLA / business-day tests live in sign-off-logic.test.ts (canonical home).
 */
import { describe, it, expect } from 'vitest';

function computeKeyResultHealth(current: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(100, Math.round((current / target) * 100));
}

function computeNodeHealth(krs: Array<{ current: number; target: number }>): number {
  if (krs.length === 0) return 0;
  return Math.round(krs.reduce((sum, kr) => sum + computeKeyResultHealth(kr.current, kr.target), 0) / krs.length);
}

// Mirrors the coverageGap expression in portfolio-map/route.ts exactly:
// `node.level === 'domain' && healthPct < 50 && !hasActiveSpec`
function computeCoverageGap(level: string, healthPct: number, hasActiveSpec: boolean): boolean {
  return level === 'domain' && healthPct < 50 && !hasActiveSpec;
}

describe('OKR cascade health computation', () => {
  it('returns 0 for a node with no key results', () => {
    expect(computeNodeHealth([])).toBe(0);
  });

  it('returns 100 when current equals target', () => {
    expect(computeNodeHealth([{ current: 8, target: 8 }])).toBe(100);
  });

  it('computes 70% for a KR at 70/100', () => {
    expect(computeKeyResultHealth(70, 100)).toBe(70);
  });

  it('caps at 100% even when current exceeds target', () => {
    expect(computeKeyResultHealth(150, 100)).toBe(100);
  });

  it('averages multiple KRs correctly', () => {
    expect(computeNodeHealth([{ current: 78, target: 100 }, { current: 52, target: 100 }])).toBe(65);
  });

  it('returns 0 for zero target (division guard)', () => {
    expect(computeKeyResultHealth(10, 0)).toBe(0);
  });

});

describe('computeCoverageGap (FR-75)', () => {
  it('flags a gap: domain, health < 50, no active spec', () => {
    const health = computeNodeHealth([{ current: 31, target: 100 }]); // 31%
    expect(computeCoverageGap('domain', health, false)).toBe(true);
  });

  it('no gap when the domain has an active spec, regardless of health', () => {
    const health = computeNodeHealth([{ current: 31, target: 100 }]);
    expect(computeCoverageGap('domain', health, true)).toBe(false);
  });

  it('no gap when health is >= 50, even with no active spec', () => {
    const health = computeNodeHealth([{ current: 60, target: 100 }]); // 60%
    expect(computeCoverageGap('domain', health, false)).toBe(false);
  });

  it('no gap for a non-domain level, even if health < 50 and no active spec', () => {
    const health = computeNodeHealth([{ current: 31, target: 100 }]);
    expect(computeCoverageGap('product', health, false)).toBe(false);
    expect(computeCoverageGap('portfolio', health, false)).toBe(false);
    expect(computeCoverageGap('enterprise', health, false)).toBe(false);
  });

  it('boundary: health exactly 50 is not a gap (strict <50)', () => {
    expect(computeCoverageGap('domain', 50, false)).toBe(false);
  });
});

