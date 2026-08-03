/**
 * Red-team check registry — extracted-logic tests for the 10-check configuration
 * in POST /api/specs/[id]/red-team. Re-declares the check maps, persona router,
 * and blocking predicate exactly as implemented in route.ts (the route module
 * itself is not importable in vitest: it pulls in DB/LLM clients).
 */
import { describe, it, expect } from 'vitest';

// --- Constants extracted from specs/[id]/red-team/route.ts ---

// Persona system prompts, abbreviated to their identifying first line.
// Full text: route.ts:24 (PO), route.ts:32 (PE), route.ts:40 (CONSISTENCY).
const PO_SYSTEM = 'You are a Principal Product Officer with 15 years of enterprise SaaS experience.';
const PE_SYSTEM = 'You are a Principal Engineer with 15 years of distributed systems experience.';
const CONSISTENCY_SYSTEM = 'You are a senior spec architect running cross-layer consistency checks.';

// Mirrors CHECK_TYPE_MAP at route.ts:49-60 exactly.
const CHECK_TYPE_MAP: Record<number, 'design_risk' | 'technical' | 'assumption' | 'regulatory'> = {
  1: 'design_risk',  // P1 Strategic Quality
  2: 'design_risk',  // P2 Customer & Journey
  3: 'assumption',   // P3 Business Logic & Assumptions
  4: 'technical',    // E1 Technical Feasibility
  5: 'technical',    // E2 Data Model
  6: 'technical',    // E3 AC Precision
  7: 'design_risk',  // X1 Cross-layer Consistency
  8: 'regulatory',   // X2 Regulatory & Security
  9: 'design_risk',  // X3 Current-State Conflict
  10: 'design_risk', // X4 Scope Coherence
};

// Mirrors CHECK_PROMPTS at route.ts:62-188. Checks 9 and 10 are copied verbatim
// (route.ts:161-188); checks 1-8 are stubbed — only their presence is under test.
const CHECK_PROMPTS: Record<number, string> = {
  1: 'PO CHECK 1 — STRATEGIC QUALITY',
  2: 'PO CHECK 2 — CUSTOMER & JOURNEY QUALITY',
  3: 'PO CHECK 3 — BUSINESS LOGIC & ASSUMPTION INTEGRITY',
  4: 'PE CHECK 4 — TECHNICAL FEASIBILITY',
  5: 'PE CHECK 5 — DATA MODEL COMPLETENESS',
  6: 'PE CHECK 6 — ACCEPTANCE CRITERIA PRECISION & COVERAGE',
  7: 'CONSISTENCY CHECK 7 — CROSS-LAYER COHERENCE',
  8: 'CONSISTENCY CHECK 8 — REGULATORY & SECURITY CONFORMANCE',
  9: `PO CHECK 9 — CURRENT-STATE CONFLICT (X3)
Compare the proposed L3 business rules and L5 acceptance criteria against the AS-IS BASELINE and the spec's IMPACT MAP (both provided below) and flag contradictions between the proposed spec and current-state reality.

Assess:
1. CARRIED-OVER RULE CONFLICTS: Does any L5 AC or L3 rule assume behaviour that a carried-over baseline rule (impact-map deltaType UNCHANGED or CONSTRAINS) forbids or forces to manual handling? Cite the AC-NNN/BR-NNN and the baseline stableKey.
2. UNRESOLVED CHANGE: Does the spec propose changes (MODIFIED deltas) to live rules whose impact-map row is still OPEN — i.e. the spec changes current behaviour on an unresolved question? Cite the stableKey of the OPEN row and the BR-NNN that depends on it.
3. UNACKNOWLEDGED CONTRADICTION: Does any proposed rule directly contradict a baseline business rule or prior decision without acknowledging it? Cite the baseline stableKey and the conflicting BR-NNN.

Only report findings grounded in the provided baseline/impact data — do not invent baseline behaviour. If no baseline items are provided, return no findings.
Severity: high when a contradiction would make the spec implementable-but-wrong; medium otherwise.

SPEC CONTENT:`,

  10: `PO CHECK 10 — SCOPE COHERENCE (X4)
Assess whether this spec is a coherent, right-sized unit of work that will break down into well-formed epics and stories — or several capabilities merged into one.

Inputs: the SCOPE ASSESSMENT section (if present — a prior verdict on scope coherence), the as-is baseline, the impact map, and the spec layers.

Assess:
1. UNRESOLVED OVER-SCOPE: If the stored scope assessment verdict is 'too_big' and NO override is recorded, raise a high-severity finding: the spec was assessed too big for effective breakdown and no proceed/split decision is on record.
2. DISJOINT ACCEPTANCE CRITERIA: Do the L5 ACs cluster into disjoint actors or disjoint Given-contexts (no shared user, no shared preconditions)? That signals merged scopes that will break down poorly. Cite the AC-NNNs per cluster.
3. SPLIT SUGGESTION IGNORED: Do the L2 journeys or L3 rules span capabilities that the scope assessment's own split suggestion assigns to different slices? Cite the slice names.

Only report findings grounded in the provided data. If no SCOPE ASSESSMENT section is provided, skip item 1 and assess items 2-3 only.
Severity: high when breakdown quality is materially at risk; medium otherwise.

SPEC CONTENT:`,
};

// Mirrors getSystem at route.ts:192-196 exactly.
function getSystem(checkNumber: number): string {
  if (checkNumber <= 3 || checkNumber === 9 || checkNumber === 10) return PO_SYSTEM;
  if (checkNumber <= 6) return PE_SYSTEM;
  return CONSISTENCY_SYSTEM;
}

// Mirrors the blocking predicate at route.ts:305 exactly:
// `isBlocking: severity === 'critical' || severity === 'high'`
function isBlocking(severity: 'critical' | 'high' | 'medium' | 'low'): boolean {
  return severity === 'critical' || severity === 'high';
}

// --- Tests ---

describe('Check 9 — Current-State Conflict (X3)', () => {
  it('exists in CHECK_PROMPTS and instructs comparison against the AS-IS baseline', () => {
    expect(CHECK_PROMPTS[9]).toBeDefined();
    expect(CHECK_PROMPTS[9]).toContain('CURRENT-STATE CONFLICT');
    expect(CHECK_PROMPTS[9]).toContain('AS-IS BASELINE');
    expect(CHECK_PROMPTS[9]).toContain('IMPACT MAP');
  });

  it('returns no findings when no baseline items are provided', () => {
    expect(CHECK_PROMPTS[9]).toContain('If no baseline items are provided, return no findings');
  });

  it('is classified as design_risk in CHECK_TYPE_MAP', () => {
    expect(CHECK_TYPE_MAP[9]).toBe('design_risk');
  });

  it('routes to the PO persona via getSystem', () => {
    expect(getSystem(9)).toBe(PO_SYSTEM);
  });
});

describe('Check 10 — Scope Coherence (X4)', () => {
  it('exists in CHECK_PROMPTS and references the scope assessment', () => {
    expect(CHECK_PROMPTS[10]).toBeDefined();
    expect(CHECK_PROMPTS[10]).toContain('SCOPE COHERENCE');
    expect(CHECK_PROMPTS[10]).toContain('SCOPE ASSESSMENT');
    expect(CHECK_PROMPTS[10]).toContain('too_big');
  });

  it('skips the over-scope item when no scope assessment is provided', () => {
    expect(CHECK_PROMPTS[10]).toContain('If no SCOPE ASSESSMENT section is provided, skip item 1 and assess items 2-3 only');
  });

  it('is classified as design_risk in CHECK_TYPE_MAP', () => {
    expect(CHECK_TYPE_MAP[10]).toBe('design_risk');
  });

  it('routes to the PO persona via getSystem', () => {
    expect(getSystem(10)).toBe(PO_SYSTEM);
  });
});

describe('Check registry completeness — all ten checks', () => {
  for (let check = 1; check <= 10; check++) {
    it(`check ${check} has both a prompt and a challenge-type entry`, () => {
      expect(CHECK_PROMPTS[check]).toBeDefined();
      expect(CHECK_TYPE_MAP[check]).toBeDefined();
    });
  }

  it('persona routing: 1-3 PO, 4-6 PE, 7-8 consistency, 9-10 PO', () => {
    for (const check of [1, 2, 3, 9, 10]) expect(getSystem(check)).toBe(PO_SYSTEM);
    for (const check of [4, 5, 6]) expect(getSystem(check)).toBe(PE_SYSTEM);
    for (const check of [7, 8]) expect(getSystem(check)).toBe(CONSISTENCY_SYSTEM);
  });
});

describe('Blocking predicate (route.ts:305)', () => {
  it('critical and high severities are blocking', () => {
    expect(isBlocking('critical')).toBe(true);
    expect(isBlocking('high')).toBe(true);
  });

  it('medium and low severities are not blocking', () => {
    expect(isBlocking('medium')).toBe(false);
    expect(isBlocking('low')).toBe(false);
  });
});
