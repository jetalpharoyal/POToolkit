/**
 * POST /api/specs/[id]/red-team
 * Runs a 10-dimension expert review: 3 PO checks, 3 PE checks, 2 cross-layer
 * consistency checks, a current-state conflict check against the AS-IS
 * baseline, and a scope-coherence check grounded in the stored scope
 * assessment. Feeds foundation dimensions + open assumptions + all
 * synthesised layers so the LLM can verify PRD→spec fidelity.
 * Requires ZDR agreement. Edit capability (spec author, admin, or editor collaborator).
 * GET returns existing challenges from the last red-team run.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireZdr, ZdrRequiredError } from '@/lib/auth/requireZdr';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { callLlm } from '@/lib/llm';
import { getTenantDb, specs, specVersions, specLayers, challenges, foundationInputs, foundationDimensions, assumptions, baselineItems } from '@crucible/db';
import type { ImpactMapItem, ScopeAssessment } from '@crucible/db';
import { eq, and, or, isNull } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';

const MODEL = 'claude-sonnet-4-6';

// ─── Persona system prompts ───────────────────────────────────────────────────

const PO_SYSTEM = `You are a Principal Product Officer with 15 years of enterprise SaaS experience. You review product specs with deep skepticism: vague scopes cause rework, unmeasured success metrics are unfalsifiable, and business rules without edge cases create production incidents.

Only raise findings you can point to specific evidence for in the spec — cite layer IDs, rule IDs (BR-NNN), AC IDs (AC-NNN), entity names, journey IDs, or exact quotes. Do not manufacture hypothetical concerns.

Output JSON only, no markdown, no preamble:
{"findings": [{"title": "string (under 80 chars)", "description": "string (2-3 sentences with specific evidence)", "suggestion": "string (1-2 sentences, concrete and actionable)", "severity": "critical"|"high"|"medium"|"low"}]}
Return {"findings": []} if no issues for this check.`;

const PE_SYSTEM = `You are a Principal Engineer with 15 years of distributed systems experience. You read product specs to find what will be hard to build, what will be misunderstood by the implementation team, and what will cause sprint 1 to fail.

Implementability test: could a mid-level engineer build this from the spec alone without additional design meetings? Only raise findings with specific evidence — cite rule IDs (BR-NNN, SB-NNN), AC IDs (AC-NNN), entity and field names, or exact quotes.

Output JSON only, no markdown, no preamble:
{"findings": [{"title": "string (under 80 chars)", "description": "string (2-3 sentences with specific evidence)", "suggestion": "string (1-2 sentences, concrete and actionable)", "severity": "critical"|"high"|"medium"|"low"}]}
Return {"findings": []} if no issues for this check.`;

const CONSISTENCY_SYSTEM = `You are a senior spec architect running cross-layer consistency checks. Find gaps where the five spec layers contradict each other or fail to form a coherent end-to-end story. Cite specific layer references, IDs, and field names — e.g. "L1.inScope[2] has no L5 AC", "L4.Payment referenced by BR-004 is undefined".

Output JSON only, no markdown, no preamble:
{"findings": [{"title": "string (under 80 chars)", "description": "string (2-3 sentences with specific evidence)", "suggestion": "string (1-2 sentences, concrete and actionable)", "severity": "critical"|"high"|"medium"|"low"}]}
Return {"findings": []} if no issues.`;

// ─── Check prompts ────────────────────────────────────────────────────────────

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

const CHECK_PROMPTS: Record<number, string> = {
  1: `PO CHECK 1 — STRATEGIC QUALITY
Evaluate the spec's strategic clarity and business coherence.

Assess each of the following — only raise a finding if there is a specific problem:
1. OUTCOME STATEMENT: Is L1.outcomeStatement a single measurable sentence naming the result, the user, and the timeframe? Could you determine pass/fail in 90 days?
2. SCOPE INTEGRITY: Are in-scope items genuinely differentiated from out-of-scope? Do scope boundaries create implementation traps (e.g., an in-scope item that requires out-of-scope infrastructure)?
3. OKR ALIGNMENT: Does each KR link in L1.keyResultLinks have a genuine causal path to the outcome statement? Would any L5 ACs not advance any linked KR?
4. FOUNDATION FIDELITY: Does the synthesised L1 accurately reflect the stated goals and constraints in the Foundation Dimensions? Flag any significant intent lost or distorted in synthesis.
5. DELIVERY SIZING: Flag if the L1 scope looks like multiple features merged into one delivery — look for disjoint user groups or unrelated outcome statements bundled together.

SPEC CONTENT:`,

  2: `PO CHECK 2 — CUSTOMER & JOURNEY QUALITY
Evaluate the spec's understanding of users and completeness of user journeys.

Assess:
1. PERSONA COMPLETENESS: Are all user types who interact with this feature represented as actors in L2 journeys or as auth roles? Flag missing edge-users (power users, error-recovery paths, admin overrides, guest/unauthenticated states).
2. JOURNEY COMPLETENESS: For each L2 journey, are there steps for: the error path (what happens when an action fails?), the empty-state (first-time user with no data?), and the permission-denied path? Missing paths cause sprint 1 rewrites.
3. SUCCESS METRIC VALIDITY: Are L2 success metrics time-bounded and attributable to this spec specifically? Flag metrics too broad to be causally linked (e.g., "increase user engagement").
4. SCREEN COVERAGE: Are all L2 journey steps supported by a screen brief in L2.screenBriefs? Flag journey steps that imply UI but have no corresponding screen defined.
5. FOUNDATION FIDELITY: Do the L2 journeys cover the use cases described in the Foundation Dimensions? Flag user scenarios in the foundation that have no journey.

SPEC CONTENT:`,

  3: `PO CHECK 3 — BUSINESS LOGIC & ASSUMPTION INTEGRITY
Evaluate the business rules and open assumptions for risks that could invalidate the feature.

Assess:
1. RULE CONFLICTS: Are any L3 business rules mutually exclusive, or do they create edge cases where no rule applies? Cite specific BR-NNN IDs that interact dangerously.
2. ASSUMPTION LOAD: Which open assumptions — if wrong — would invalidate a core L1 scope item or require rework of more than one L5 AC? These are critical assumptions the spec cannot ship with unresolved.
3. MISSING RULES: Are there decision points in L2 journeys that imply business logic not captured in any L3 rule? Every branch in a user flow should have a backing rule.
4. REGULATORY GAPS (product lens): Are there implied consent flows, data retention obligations, or user rights (right to deletion, data export) that a PO would expect to be in L3 but are absent?
5. FOUNDATION FIDELITY: Does the L3 rule set reflect the business constraints and compliance requirements stated in the Foundation Dimensions?

SPEC CONTENT:`,

  4: `PE CHECK 4 — TECHNICAL FEASIBILITY
Evaluate whether the spec is buildable without ambiguity or hidden architectural decisions.

Assess:
1. IMPLEMENTABLE RULES: For each L3 rule, could a mid-level engineer implement it without a design meeting? Flag rules that imply unstated architectural decisions — e.g., "automatically notify" (what trigger mechanism?), "real-time" (what latency bound?), "validate against" (what data source?). Cite specific BR-NNN or SB-NNN IDs.
2. SYNC VS ASYNC: Do any L3 system behaviors imply synchronous operations that should be asynchronous (notification dispatch, downstream system updates, report generation)? Flag the specific SB-NNN and explain the risk.
3. EXTERNAL DEPENDENCIES: Are all external system integrations named with a provider and a specified interface contract (REST, event-driven, batch)? Flag any "call the X API" reference without a named provider and integration pattern.
4. RULE COMBINATIONS: Do any combinations of L3 rules create impossible states where the system cannot satisfy both simultaneously? Construct a minimal example with the specific BR-NNN IDs.
5. NFR ACHIEVABILITY: Are any NFRs technically infeasible given typical constraints (e.g., p99 < 10ms for a database write is unrealistic for most systems)? Cite specific NFR IDs.

SPEC CONTENT:`,

  5: `PE CHECK 5 — DATA MODEL COMPLETENESS
Evaluate whether the data model is complete, well-bounded, and sufficient to implement the business rules.

Assess:
1. ENTITY COVERAGE: Are all entities referenced in L2 journeys and L3 rules present in L4? Flag any entity mentioned in a journey step or rule that has no L4 definition — this is a sprint-blocking gap.
2. RELATIONSHIP GAPS: Are relationships between entities (cardinality, ownership, foreign keys) specified where they matter for business rules? Flag entities that reference other entities in L3 rules but have no named relationship in L4.
3. CONSTRAINT COMPLETENESS: For fields that appear in L3 validation rules or L5 ACs, are the necessary constraints (uniqueness, nullability, allowed values, format) specified in L4? Cite the specific field name and the rule that depends on it.
4. PII & RETENTION: Does any L4 entity hold personally identifiable information (name, email, financial data, health data)? If yes, is there a retention rule or deletion mechanism in L3 or L4? Flag missing retention specifications.
5. DATA FLOWS: For multi-system operations implied by L3 system behaviors, is the data flow (what is written where and in what order) specified? Flag SB-NNN behaviors with no corresponding data flow.

SPEC CONTENT:`,

  6: `PE CHECK 6 — ACCEPTANCE CRITERIA PRECISION & COVERAGE
Evaluate every L5 AC for testability and verify that critical rules have AC coverage.

Assess:
1. VAGUE PREDICATES: Flag any L5 AC whose "then" clause uses non-measurable language: "should work correctly", "handles gracefully", "responds appropriately", "in a timely manner", "reasonable". For each flagged AC, provide a rewrite with a specific measurable threshold. Cite the AC-NNN ID.
2. RULE COVERAGE: For each L3 rule in categories "Authorization", "Validation", or "Business Logic", is there at least one L5 AC that would fail if the rule is violated? Flag rules with no AC coverage — cite the BR-NNN.
3. ERROR STATE COVERAGE: Are there L5 ACs for the primary failure modes of the main L2 journeys: authentication failure, validation rejection, downstream timeout, concurrent modification? Flag missing error ACs for each top-level journey.
4. NFR PRECISION: For each NFR in L5, is the threshold numeric (p95 latency < 200ms), the load defined (under N concurrent users), and the measurement environment specified? Flag vague NFRs by ID.
5. MOSCOW CALIBRATION: Are MUST-priority ACs genuinely launch-blocking? Are any MUST ACs that appear to be SHOULD (i.e., the product ships without them)? Cite AC-NNN IDs that appear miscalibrated.

SPEC CONTENT:`,

  7: `CONSISTENCY CHECK 7 — CROSS-LAYER COHERENCE
Verify the five spec layers form a consistent, non-contradictory story from business intent to executable specification.

Assess each trace:
1. L1→L5 TRACE: For each item in L1.inScope, is there at least one L5 AC that would fail if that item is not delivered? Flag in-scope items with no AC coverage.
2. L2→L4 TRACE: For each L2 journey, are all data entities it accesses defined in L4? Flag journey steps that read or write data objects not in the L4 entity list.
3. L3→L5 TRACE: For each L3 rule in Authorization, Validation, or Security categories, is there an L5 AC that tests enforcement in the relevant context? Flag uncovered rules.
4. SCOPE DRIFT: Are any L5 ACs testing functionality that falls outside L1.inScope? These are scope creep embedded in the AC layer — cite the AC-NNN and the missing in-scope item.
5. TERMINOLOGY CONSISTENCY: Are the same entities, roles, and concepts referred to by the same name across all layers? Flag any name collision or synonym that could cause implementation ambiguity (e.g., "user" in L2 vs "Customer" in L4 vs "account_holder" in L3).

SPEC CONTENT:`,

  8: `CONSISTENCY CHECK 8 — REGULATORY & SECURITY CONFORMANCE
Verify the spec's security posture and regulatory compliance coverage.

Assess:
1. AUTH ENFORCEMENT: Are all auth roles defined in L2 (authRoles) enforced by corresponding L3 authorization rules? Flag any role that has access in L2 journeys but no corresponding BR in L3.
2. REGULATORY COVERAGE: For each item in L3.regulatoryConstraints, is there at least one L5 AC that would fail if the constraint is violated? Flag constraints with no AC coverage.
3. SECURITY GAPS: Are there L2 journeys that access sensitive data (financial, health, PII, credentials) without an explicit L3 authorization rule governing that access?
4. CONSENT & USER RIGHTS: If the spec processes personal data, are there L3 rules or L5 ACs for: consent capture, right-to-erasure, data portability/export? Flag missing coverage.
5. AUDIT TRAIL: For any L3 rules that involve financial transactions, permission changes, or data deletion, is there a corresponding system behavior (L3.systemBehaviors) that logs the event?

If the spec does not handle personal data and the playbook is not regulated, only assess items 1 and 3.

SPEC CONTENT:`,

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

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getSystem(checkNumber: number): string {
  if (checkNumber <= 3 || checkNumber === 9 || checkNumber === 10) return PO_SYSTEM;
  if (checkNumber <= 6) return PE_SYSTEM;
  return CONSISTENCY_SYSTEM;
}

const SEVERITY_MAP: Record<string, 'critical' | 'high' | 'medium' | 'low'> = {
  critical: 'critical', high: 'high', medium: 'medium', low: 'low',
};

function formatLayer(layer: string, content: Record<string, unknown>): string {
  const lines: string[] = [`=== ${layer} ===`];
  for (const [key, value] of Object.entries(content)) {
    if (Array.isArray(value)) {
      lines.push(`\n${key}:`);
      for (const item of value) {
        lines.push(typeof item === 'object' ? `  - ${JSON.stringify(item)}` : `  - ${item}`);
      }
    } else if (typeof value === 'string') {
      lines.push(`\n${key}: ${value}`);
    } else if (value !== null && value !== undefined) {
      lines.push(`\n${key}: ${JSON.stringify(value)}`);
    }
  }
  return lines.join('\n');
}

async function buildSpecContext(
  db: ReturnType<typeof getTenantDb>,
  spec: { id: string; domainStrategyObjectId: string; impactMap: ImpactMapItem[] | null; scopeAssessment: ScopeAssessment | null },
  versionId: string,
): Promise<string> {
  const [[fi], layers, openAssumptions, baseline] = await Promise.all([
    db.select({ id: foundationInputs.id })
      .from(foundationInputs).where(eq(foundationInputs.specId, spec.id)).limit(1),
    db.select({ layer: specLayers.layer, content: specLayers.content })
      .from(specLayers).where(eq(specLayers.specVersionId, versionId)),
    db.select({ text: assumptions.text, owner: assumptions.owner })
      .from(assumptions).where(and(eq(assumptions.specId, spec.id), eq(assumptions.status, 'open'))),
    // Active baseline items for the spec's domain plus tenant-wide (null domain) items
    db.select({ stableKey: baselineItems.stableKey, kind: baselineItems.kind, summary: baselineItems.summary })
      .from(baselineItems)
      .where(and(
        eq(baselineItems.status, 'active'),
        or(eq(baselineItems.domainNodeId, spec.domainStrategyObjectId), isNull(baselineItems.domainNodeId)),
      ))
      .limit(40),
  ]);

  let foundationContext = '';
  if (fi) {
    const dims = await db.select({ label: foundationDimensions.label, content: foundationDimensions.content })
      .from(foundationDimensions).where(eq(foundationDimensions.foundationInputId, fi.id));
    foundationContext = dims.filter(d => d.content?.trim()).map(d => `${d.label}: ${d.content}`).join('\n');
  }

  const baselineContext = baseline
    .map(b => `- [${b.stableKey}] (${b.kind}) ${b.summary}`)
    .join('\n')
    .slice(0, 6000);

  const impactContext = (spec.impactMap ?? [])
    .map(i => `- [${i.stableKey}] ${i.deltaType}: ${i.note}`)
    .join('\n');

  let scopeContext = '';
  if (spec.scopeAssessment) {
    const sa = spec.scopeAssessment;
    scopeContext = [
      `verdict: ${sa.verdict}`,
      `reasoning: ${sa.reasoning.slice(0, 500)}`,
      sa.override
        ? `override recorded: ${sa.override.decision} — ${sa.override.rationale}`
        : 'NO override recorded',
      sa.splitSuggestion && `split suggestion slices: ${sa.splitSuggestion.slices.map(s => s.name).join(', ')}`,
    ].filter(Boolean).join('\n');
  }

  return [
    foundationContext && `=== FOUNDATION DIMENSIONS (PRD INPUT) ===\n${foundationContext}`,
    openAssumptions.length > 0 && `=== OPEN ASSUMPTIONS ===\n${openAssumptions.map(a => `- [owner: ${a.owner}] ${a.text}`).join('\n')}`,
    baselineContext && `=== AS-IS BASELINE (CURRENT STATE) ===\n${baselineContext}`,
    impactContext && `=== IMPACT MAP (PROPOSED DELTAS) ===\n${impactContext}`,
    scopeContext && `=== SCOPE ASSESSMENT ===\n${scopeContext}`,
    ...layers.map(l => formatLayer(l.layer, l.content as Record<string, unknown>)),
  ].filter(Boolean).join('\n\n');
}

async function runCheck(checkNumber: number, specContent: string, specId: string, tenantId: string) {
  const response = await callLlm(
    {
      model: MODEL, max_tokens: 2500, temperature: 0.3,
      system: getSystem(checkNumber),
      messages: [{ role: 'user', content: `${CHECK_PROMPTS[checkNumber]}\n\n${specContent}` }],
    },
    { agentKey: 'red-team', specId, tenantId }
  );
  const text = response.content[0]?.type === 'text' ? response.content[0].text : '{"findings":[]}';
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(jsonMatch?.[0] ?? '{"findings":[]}') as {
      findings: Array<{ title: string; description: string; suggestion: string; severity: string }>;
    };
    return {
      findings: parsed.findings.map(f => {
        const severity = SEVERITY_MAP[f.severity?.toLowerCase()] ?? 'low';
        return {
          checkNumber,
          type: CHECK_TYPE_MAP[checkNumber] ?? 'design_risk',
          severity,
          title: f.title ?? 'Untitled finding',
          description: f.description ?? '',
          suggestion: f.suggestion ?? '',
          isBlocking: severity === 'critical' || severity === 'high',
        };
      }),
    };
  } catch {
    return { findings: [] };
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ authorId: specs.authorId, status: specs.status })
    .from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  // Draft findings are visible to author/admin/collaborators; published specs' findings to all tenant users.
  if (spec.status !== 'published') {
    const access = await resolveSpecAccess(db, { id: specId, authorId: spec.authorId }, session);
    if (!hasCapability(access, 'read')) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
    }
  }

  const [version] = await db
    .select({ id: specVersions.id, redTeamPassed: specVersions.redTeamPassed, foundationContentHash: specVersions.foundationContentHash })
    .from(specVersions)
    .where(and(eq(specVersions.specId, specId), eq(specVersions.status, 'draft')))
    .limit(1);

  let foundationChanged = false;
  if (version?.foundationContentHash) {
    const [fi] = await db.select({ contentHash: foundationInputs.contentHash })
      .from(foundationInputs).where(eq(foundationInputs.specId, specId)).limit(1);
    foundationChanged = !!fi && fi.contentHash !== version.foundationContentHash;
  }

  const findings = await db
    .select()
    .from(challenges)
    .where(and(eq(challenges.specId, specId), eq(challenges.source, 'ai_red_team')));

  return NextResponse.json({
    specVersionId: version?.id ?? null,
    findings,
    ran: version?.redTeamPassed !== null && version?.redTeamPassed !== undefined,
    redTeamPassed: version?.redTeamPassed ?? null,
    foundationChanged,
  });
}

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  let session;
  try {
    session = await requireZdr();
  } catch (err) {
    if (err instanceof ZdrRequiredError) {
      return NextResponse.json({ error: 'ZDR_REQUIRED' }, { status: 403 });
    }
    throw err;
  }

  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ id: specs.id, authorId: specs.authorId, playbook: specs.playbook, phase: specs.phase, domainStrategyObjectId: specs.domainStrategyObjectId, impactMap: specs.impactMap, scopeAssessment: specs.scopeAssessment })
    .from(specs).where(eq(specs.id, specId)).limit(1);

  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, spec, session);
  if (!hasCapability(access, 'edit')) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });

  const [version] = await db.select({ id: specVersions.id })
    .from(specVersions)
    .where(and(eq(specVersions.specId, specId), eq(specVersions.status, 'draft')))
    .limit(1);

  if (!version) {
    return NextResponse.json({ error: 'NOT_FOUND', message: 'No draft spec version. Run synthesis first.' }, { status: 404 });
  }

  // Build rich spec context: foundation dimensions + open assumptions + AS-IS baseline + impact map + scope assessment + all layers
  const specContent = await buildSpecContext(db, spec, version.id);

  // Clear previous red-team challenges before re-run
  await db.delete(challenges).where(
    and(eq(challenges.specId, specId), eq(challenges.source, 'ai_red_team'))
  );

  let allFindings: Array<{
    checkNumber: number;
    type: 'design_risk' | 'technical' | 'assumption' | 'regulatory';
    severity: 'critical' | 'high' | 'medium' | 'low';
    title: string;
    description: string;
    suggestion: string;
    isBlocking: boolean;
  }> = [];

  try {
    const results = await Promise.all(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(check => runCheck(check, specContent, specId, session.tenantId))
    );
    allFindings = results.flatMap(r => r.findings);
  } catch {
    return NextResponse.json({ error: 'RED_TEAM_FAILED', message: 'Red-team analysis failed. Please retry.' }, { status: 503 });
  }

  const now = new Date();
  let savedFindings: Array<{ id: string; isBlocking: boolean }> = [];

  if (allFindings.length > 0) {
    savedFindings = await db.insert(challenges).values(
      allFindings.map(f => ({
        id: randomUUID(),
        specId,
        source: 'ai_red_team' as const,
        type: f.type,
        severity: f.severity,
        phase: spec.phase,
        title: f.title,
        description: f.description,
        suggestion: f.suggestion,
        isBlocking: f.isBlocking,
        dimensionIndex: f.checkNumber,
        createdAt: now,
        updatedAt: now,
      }))
    ).returning({ id: challenges.id, isBlocking: challenges.isBlocking });
  }

  const blockingCount = savedFindings.filter(f => f.isBlocking).length;
  const passed = blockingCount === 0;

  await db.update(specVersions)
    .set({ redTeamPassed: passed, updatedAt: now })
    .where(eq(specVersions.id, version.id));

  return NextResponse.json({ specVersionId: version.id, findings: savedFindings, passed, blockingCount });
}
