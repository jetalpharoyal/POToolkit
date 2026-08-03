/**
 * POST /api/specs/[id]/synthesize
 * Generates the 5-layer spec artifact (L1–L5) from elicitation session history.
 * Gated by ZDR agreement (LLM call). Idempotent — 409 if draft version exists.
 * Edit capability: the spec author, an admin, or an editor collaborator may trigger synthesis.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireZdr, ZdrRequiredError } from '@/lib/auth/requireZdr';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { callLlm } from '@/lib/llm';
import { getTenantDb, specs, specVersions, specLayers, elicitationSessions, foundationDimensions, foundationInputs, challengeLedger, assumptions, signOffWorkflows, signOffApprovals } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { addBusinessDays } from '@/lib/date';

const MODEL = 'claude-sonnet-4-6';
const LAYERS = ['L1', 'L2', 'L3', 'L4', 'L5'] as const;

const LAYER_PROMPTS: Record<string, string> = {
  L1: `Extract the L1 Strategic Intent layer from this spec session data.
Output JSON only — no markdown, no preamble:
{ "outcomeStatement": "string — one sentence: the result, for whom, by when", "summary": "string", "keyResultLinks": [{ "krId": "string", "krName": "string", "contribution": "Primary"|"Secondary" }], "inScope": ["string"], "outOfScope": ["string — explicit non-goals"] }
Derive from session data only — do not invent content.`,

  L2: `Extract the L2 Customer & Journey layer from this spec session data.
Output JSON only:
{ "journeys": [{ "id": "string", "name": "string", "actor": "string", "steps": ["string"], "successMetric": "string", "currentSteps": ["string — the as-is journey today, parallel to steps"], "deltaType": "NEW"|"MODIFIED"|"UNCHANGED", "wasNote": "string — what changes vs today" }], "authRoles": [{ "persona": "string", "permissionRole": "string — the auth/permission role this persona maps to" }], "screenBriefs": [{ "screen": "string", "components": ["string"], "notes": "string" }] }
Derive from session data only — do not invent content. authRoles and screenBriefs may be empty arrays if the session data doesn't cover them. Ground currentSteps in the session data's descriptions of current behaviour — omit it when the current state isn't described. deltaType classifies each journey against the current state.`,

  L3: `Extract the L3 Business Process & Rules layer from this spec session data.
Output JSON only:
{ "rules": [{ "id": "BR-001", "rule": "string", "category": "string", "deltaType": "NEW"|"MODIFIED"|"UNCHANGED", "currentState": "string — how this works today; required when deltaType is NEW or MODIFIED, cite the source when known" }], "systemBehaviors": [{ "id": "SB-001", "trigger": "string — the triggering event or API call", "action": "string — the system's response: state transitions, side-effects", "errorBehavior": "string — failure mode and handling" }], "regulatoryConstraints": ["string"] }
Derive from session data only — do not invent content. systemBehaviors may be an empty array if the session data doesn't cover technical/system-level behavior. deltaType classifies each rule against the current state; include currentState for NEW and MODIFIED rules.`,

  L4: `Extract the L4 Data & Domain Model layer from this spec session data.
Output JSON only:
{ "entities": [{ "name": "string", "description": "string", "fields": [{ "name": "string", "type": "string", "notes": "string — constraints, validation, source" }] }], "dataFlows": ["string"], "retentionRules": ["string"] }`,

  L5: `Generate the L5 Executable Specification from this spec session data.
Output JSON only:
{ "criteria": [{ "id": "AC-001", "priority": "MUST"|"SHOULD"|"COULD"|"WONT", "given": "string", "when": "string", "then": "string with measurable predicate" }], "nfrs": [{ "id": "NFR-001", "category": "slo", "given": "string", "when": "string", "then": "string with numeric threshold" }] }
Priority follows MoSCoW (MUST/SHOULD/COULD/WONT), not P0/P1/P2.
CRITICAL: No vague ACs ("should handle gracefully") — use measurable predicates only.`,
};

async function buildSessionContext(db: ReturnType<typeof getTenantDb>, specId: string): Promise<string> {
  const [[foundationInput], [session], challengeHistory, openAssumptions] = await Promise.all([
    db.select().from(foundationInputs).where(eq(foundationInputs.specId, specId)).limit(1),
    db.select({ phase: elicitationSessions.phase }).from(elicitationSessions).where(eq(elicitationSessions.specId, specId)).limit(1),
    db.select({ challengeText: challengeLedger.challengeText, response: challengeLedger.response, phase: challengeLedger.phase })
      .from(challengeLedger).where(eq(challengeLedger.specId, specId)),
    db.select({ text: assumptions.text, owner: assumptions.owner })
      .from(assumptions).where(and(eq(assumptions.specId, specId), eq(assumptions.status, 'open'))),
  ]);

  let dims: Array<{ label: string; content: string }> = [];
  if (foundationInput) {
    dims = await db.select({ label: foundationDimensions.label, content: foundationDimensions.content })
      .from(foundationDimensions)
      .where(eq(foundationDimensions.foundationInputId, foundationInput.id));
  }

  // Only include challenges that received a substantive response
  const answeredChallenges = challengeHistory.filter(c => c.response?.trim());

  return [
    '=== FOUNDATION INPUT ===',
    ...dims.map(d => `${d.label}: ${d.content}`),
    '',
    '=== CHALLENGE-RESPONSE HISTORY ===',
    ...answeredChallenges.map(c => `[${c.phase}] Q: ${c.challengeText}\nA: ${c.response}`),
    '',
    '=== OPEN ASSUMPTIONS ===',
    ...openAssumptions.map(a => `ASSUMPTION (owner: ${a.owner}): ${a.text}`),
    '',
    `Current phase: ${session?.phase ?? 'unknown'}`,
  ].join('\n');
}

async function synthesiseLayer(layer: string, sessionContext: string, specId: string, tenantId: string): Promise<Record<string, unknown>> {
  const response = await callLlm(
    {
      model: MODEL, max_tokens: layer === 'L5' ? 6000 : layer === 'L4' ? 4000 : 2000, temperature: 0.3,
      system: LAYER_PROMPTS[layer],
      messages: [{ role: 'user', content: `SESSION DATA:\n${sessionContext}` }],
    },
    { agentKey: 'spec-synthesizer', specId, tenantId }
  );
  const text = response.content[0]?.type === 'text' ? response.content[0].text : '{}';
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    return JSON.parse(jsonMatch?.[0] ?? '{}') as Record<string, unknown>;
  } catch {
    return { error: 'synthesis_parse_failed', raw: text.substring(0, 500) };
  }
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
      return NextResponse.json({ error: 'ZDR_REQUIRED', message: 'ZDR agreement required for LLM features' }, { status: 403 });
    }
    throw err;
  }

  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ id: specs.id, authorId: specs.authorId }).from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, spec, session);
  if (!hasCapability(access, 'edit')) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });

  // Gate: foundation input must be meaningfully populated before synthesis
  const [fi] = await db.select({ id: foundationInputs.id, contentHash: foundationInputs.contentHash })
    .from(foundationInputs).where(eq(foundationInputs.specId, specId)).limit(1);
  if (fi) {
    const dims = await db.select({ wordCount: foundationDimensions.wordCount })
      .from(foundationDimensions)
      .where(eq(foundationDimensions.foundationInputId, fi.id));
    const filledCount = dims.filter(d => (d.wordCount ?? 0) >= 10).length;
    if (filledCount < 3) {
      return NextResponse.json({
        error: 'FOUNDATION_INCOMPLETE',
        message: 'At least 3 foundation dimensions must have meaningful content (10+ words) before synthesis. Fill in what you know — Claude will challenge the gaps.',
        filledCount,
        required: 3,
      }, { status: 422 });
    }
  }

  const [existing] = await db.select({ id: specVersions.id, versionNumber: specVersions.versionNumber })
    .from(specVersions)
    .where(and(eq(specVersions.specId, specId), eq(specVersions.status, 'draft'))).limit(1);

  const sessionContext = await buildSessionContext(db, specId);
  const now = new Date();

  // If a draft already exists, re-generate its layers in-place rather than
  // creating a new version. This lets the author fix synthesis_parse_failed
  // layers without losing sign-off workflow state.
  const specVersionId = existing?.id ?? randomUUID();

  // Look up any existing sign-off workflow once — used to reset approvals on
  // re-synthesis and to skip seeding after layer insertion.
  let priorWorkflow: { id: string } | undefined;
  if (existing) {
    const [wf] = await db.select({ id: signOffWorkflows.id })
      .from(signOffWorkflows).where(eq(signOffWorkflows.specVersionId, existing.id)).limit(1);
    priorWorkflow = wf;

    // Reset metadata and all approvals — but keep old layers intact until new
    // ones are synthesised. If the LLM call fails, the version stays readable.
    // Layers are swapped atomically after synthesis succeeds (see below).
    await db.transaction(async (tx) => {
      await tx.update(specVersions)
        .set({ foundationContentHash: fi?.contentHash ?? null, redTeamPassed: null, updatedAt: now })
        .where(eq(specVersions.id, existing.id));
      if (priorWorkflow) {
        // Reset ALL approvals — every layer is being replaced, so every reviewer must re-approve.
        await tx.update(signOffApprovals)
          .set({ status: 'pending', reviewerId: null, approvedAt: null, notes: null, updatedAt: now })
          .where(eq(signOffApprovals.workflowId, priorWorkflow.id));
      }
    });
  } else {
    await db.insert(specVersions).values({ id: specVersionId, specId, versionNumber: 1, status: 'draft', foundationContentHash: fi?.contentHash ?? null, createdAt: now, updatedAt: now });
  }

  try {
    const layerResults = await Promise.all(
      LAYERS.map(async layer => ({
        layer,
        content: await synthesiseLayer(layer, sessionContext, specId, session.tenantId),
      }))
    );
    if (existing) {
      // Atomic layer swap: old content stays readable until this transaction
      // commits, so any failure above leaves the version in a valid (stale) state.
      await db.transaction(async (tx) => {
        await tx.delete(specLayers).where(eq(specLayers.specVersionId, specVersionId));
        await tx.insert(specLayers).values(
          layerResults.map(({ layer, content }) => ({ id: randomUUID(), specVersionId, layer, content, schemaVersion: 2, createdAt: now }))
        );
      });
    } else {
      await db.insert(specLayers).values(
        layerResults.map(({ layer, content }) => ({ id: randomUUID(), specVersionId, layer, content, schemaVersion: 2, createdAt: now }))
      );
    }

    // Engineering sign-off gate: seeded automatically at first synthesis — PO reviews
    // strategic intent + journey (L1+L2), PE reviews rules + model + spec (L3-L5).
    // Skipped on re-synthesis of an existing draft (workflow already exists).
    if (!priorWorkflow) {
      const workflowId = randomUUID();
      await db.insert(signOffWorkflows).values({
        id: workflowId, specVersionId, specId,
        status: 'in_review', requiredRoles: ['product_owner', 'principal_engineer'], createdAt: now, updatedAt: now,
      });
      await db.insert(signOffApprovals).values([
        {
          id: randomUUID(), workflowId, reviewerRole: 'product_owner', layer: null,
          layersToReview: ['L1', 'L2'], status: 'pending' as const,
          slaDeadlineAt: addBusinessDays(now, 3), createdAt: now, updatedAt: now,
        },
        {
          id: randomUUID(), workflowId, reviewerRole: 'principal_engineer', layer: null,
          layersToReview: ['L3', 'L4', 'L5'], status: 'pending' as const,
          slaDeadlineAt: addBusinessDays(now, 3), createdAt: now, updatedAt: now,
        },
      ]);
    }
  } catch {
    // Only delete the specVersion on failure if it was freshly created —
    // destroying an existing draft would lose sign-off workflow state.
    if (!existing) {
      await db.delete(specVersions).where(eq(specVersions.id, specVersionId));
    }
    return NextResponse.json({ error: 'SYNTHESIS_FAILED', message: 'LLM synthesis failed. Please retry.' }, { status: 503 });
  }

  return NextResponse.json({ specVersionId }, { status: 201 });
}
