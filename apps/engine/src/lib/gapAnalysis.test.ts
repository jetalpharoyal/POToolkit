import { describe, it, expect } from 'vitest';
import {
  classifyDimension,
  computeCompleteness,
  computeHealth,
  analyseDimensions,
} from './gapAnalysis.js';
import type { FoundationDimension } from '@crucible/types';

describe('classifyDimension', () => {
  it('returns Missing when wordCount is 0', () => {
    expect(classifyDimension(0)).toBe('Missing');
  });
  it('returns Missing at 14 words', () => {
    expect(classifyDimension(14)).toBe('Missing');
  });
  it('returns NeedsDepth at 15 words', () => {
    expect(classifyDimension(15)).toBe('NeedsDepth');
  });
  it('returns NeedsDepth at 59 words', () => {
    expect(classifyDimension(59)).toBe('NeedsDepth');
  });
  it('returns Strong at 60 words', () => {
    expect(classifyDimension(60)).toBe('Strong');
  });
  it('returns Strong at 200 words', () => {
    expect(classifyDimension(200)).toBe('Strong');
  });
});

describe('computeHealth', () => {
  it('returns 0 when wordCount is 0', () => {
    expect(computeHealth(0, 100)).toBe(0);
  });
  it('returns 0 when confidence is 0', () => {
    expect(computeHealth(100, 0)).toBe(0);
  });
  it('returns 75 when completeness=100 and confidence=75', () => {
    expect(computeHealth(60, 75)).toBe(75);
  });
  it.each([
    [0, 80, 0],
    [10, 80, 16],
    [20, 80, 36],
    [40, 80, 60],
    [100, 80, 80],
  ] as const)('wordCount=%i confidence=%i → health=%i', (wordCount, confidence, expected) => {
    expect(computeHealth(wordCount, confidence)).toBe(expected);
  });
});

describe('analyseDimensions', () => {
  const makeDim = (index: number, wordCount: number): FoundationDimension => ({
    index,
    label: `Dimension ${index}`,
    pillar: 'desirability',
    content: 'word '.repeat(wordCount).trim(),
    wordCount,
    confidencePct: 80,
    completenessPct: wordCount < 15 ? 20 : wordCount < 60 ? 45 : 100,
    healthPct: computeHealth(wordCount, 80),
    gapClassification: classifyDimension(wordCount),
    isNonDeferrable: false,
  });

  it('accepts all Strong dimensions without challenge', () => {
    const dims = [makeDim(0, 100), makeDim(1, 80)];
    const result = analyseDimensions(dims);
    expect(result.targeted).toHaveLength(0);
    expect(result.accepted).toHaveLength(2);
  });

  it('targets Missing dimensions', () => {
    const dims = [makeDim(0, 0), makeDim(1, 100)];
    const result = analyseDimensions(dims);
    expect(result.targeted).toHaveLength(1);
    expect(result.targeted[0]?.index).toBe(0);
    expect(result.accepted).toHaveLength(1);
  });

  it('generates a challenge plan mentioning targeted dimension labels', () => {
    const dims = [makeDim(0, 0)];
    const result = analyseDimensions(dims);
    expect(result.challengePlan).toContain('Dimension 0');
  });

  it('generates all-clear message when all dimensions are Strong', () => {
    const dims = [makeDim(0, 100)];
    const result = analyseDimensions(dims);
    expect(result.challengePlan).toContain('light consistency pass');
  });
});
