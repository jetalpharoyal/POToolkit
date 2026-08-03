import type { FoundationDimension, GapAnalysis, GapClassification } from '@crucible/types';

const THRESHOLDS = { missing: 15, needsDepth: 60 } as const;

export function classifyDimension(wordCount: number): GapClassification {
  if (wordCount < THRESHOLDS.missing) return 'Missing';
  if (wordCount < THRESHOLDS.needsDepth) return 'NeedsDepth';
  return 'Strong';
}

export function computeCompleteness(wordCount: number): number {
  if (wordCount === 0) return 0;
  if (wordCount < THRESHOLDS.missing) return 20;
  if (wordCount < 30) return 45;
  if (wordCount < THRESHOLDS.needsDepth) return 75;
  return 100;
}

export function computeHealth(wordCount: number, confidencePct: number): number {
  return Math.round(computeCompleteness(wordCount) * confidencePct / 100);
}

/**
 * Phase 1: deterministic word-count classification (no LLM).
 * Phase 2: replace body with Haiku 4.5 semantic analysis call.
 */
export function analyseDimensions(dimensions: FoundationDimension[]): GapAnalysis {
  const targeted: GapAnalysis['targeted'] = [];
  const accepted: GapAnalysis['accepted'] = [];

  for (const dim of dimensions) {
    const classification = classifyDimension(dim.wordCount);
    if (classification === 'Strong') {
      accepted.push({ index: dim.index, label: dim.label });
    } else {
      const reason = classification === 'Missing'
        ? `No content provided — Crucible will challenge this dimension specifically`
        : `Minimal content (${dim.wordCount} words) — more depth needed to generate targeted challenges`;
      targeted.push({ index: dim.index, label: dim.label, reason });
    }
  }

  const challengePlan = targeted.length === 0
    ? 'All dimensions are strong. Crucible will run a light consistency pass only.'
    : `Crucible will generate targeted challenges for ${targeted.length} dimension${targeted.length > 1 ? 's' : ''}: ${targeted.map((d) => d.label).join(', ')}. ${accepted.length > 0 ? accepted.map((d) => d.label).join(', ') + (accepted.length === 1 ? ' is' : ' are') + ' accepted without challenge.' : ''}`;

  return { targeted, accepted, challengePlan };
}
