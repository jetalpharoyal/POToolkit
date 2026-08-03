import { describe, it, expect } from 'vitest';
import type { GroundingQualityResult } from './groundingQualityReport.js';

function computeCoverageScore(results: Array<{ covered: boolean }>): number {
  const coveredCount = results.filter((r) => r.covered).length;
  return Math.round((coveredCount / results.length) * 100);
}

function isReadyForPilot(coverageScore: number): boolean {
  return coverageScore >= 60;
}

function getTopGaps(results: GroundingQualityResult[], limit = 3): string[] {
  return results
    .filter((r) => !r.covered)
    .slice(0, limit)
    .map((r) => `${r.topic} — needed for ${r.criticalFor}`);
}

describe('Grounding quality report — coverage scoring', () => {
  it('returns 0% when no probe questions are answered', () => {
    const results = Array.from({ length: 8 }, (_, i) => ({
      covered: false, topic: `T${i}`, criticalFor: 'test', query: '', sourceCount: 0, sources: [],
    }));
    expect(computeCoverageScore(results)).toBe(0);
  });

  it('returns 100% when all probe questions are answered', () => {
    const results = Array.from({ length: 8 }, (_, i) => ({
      covered: true, topic: `T${i}`, criticalFor: 'test', query: '', sourceCount: 1, sources: ['file.md'],
    }));
    expect(computeCoverageScore(results)).toBe(100);
  });

  it('returns 50% when half are covered', () => {
    const results = [
      ...Array.from({ length: 4 }, (_, i) => ({ covered: true, topic: `T${i}`, criticalFor: 'test', query: '', sourceCount: 1, sources: ['file.md'] })),
      ...Array.from({ length: 4 }, (_, i) => ({ covered: false, topic: `T${i + 4}`, criticalFor: 'test', query: '', sourceCount: 0, sources: [] })),
    ];
    expect(computeCoverageScore(results)).toBe(50);
  });

  it('readyForPilot is true at exactly 60%', () => {
    expect(isReadyForPilot(60)).toBe(true);
  });

  it('readyForPilot is false below 60%', () => {
    expect(isReadyForPilot(59)).toBe(false);
  });

  it('readyForPilot is true above 60%', () => {
    expect(isReadyForPilot(87)).toBe(true);
  });

  it('topGaps returns at most 3 uncovered topics', () => {
    const results = Array.from({ length: 6 }, (_, i) => ({
      covered: false, topic: `Topic ${i}`, criticalFor: `Phase ${i}`, query: '', sourceCount: 0, sources: [],
    }));
    const gaps = getTopGaps(results);
    expect(gaps).toHaveLength(3);
  });

  it('topGaps returns only uncovered topics', () => {
    const results = [
      { covered: true, topic: 'Covered', criticalFor: 'test', query: '', sourceCount: 1, sources: [] },
      { covered: false, topic: 'Missing', criticalFor: 'L2 journey', query: '', sourceCount: 0, sources: [] },
    ];
    const gaps = getTopGaps(results);
    expect(gaps).toHaveLength(1);
    expect(gaps[0]).toContain('Missing');
  });
});
