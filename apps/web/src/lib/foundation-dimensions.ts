// Single source of truth for dimension label strings.
// Any rename here causes a compile error in analyse/route.ts (exhaustive Record)
// and a type error in specs/route.ts — preventing silent LLM quality degradation.

export const BASE_DIMENSION_LABELS = [
  'Outcome / Purpose',
  'Friction / Problem',
  'Why Now',
  'Alternatives Considered',
  'Business Case',
  'Rollout Scope',
  'Solution Scope',
  'Strategic Alignment',
] as const;

export const REGULATORY_LABEL = 'Regulatory Obligations' as const;

export type BaseDimensionLabel = (typeof BASE_DIMENSION_LABELS)[number];
export type AnyDimensionLabel = BaseDimensionLabel | typeof REGULATORY_LABEL;
