/**
 * POST /api/specs/[id]/scope-assessment
 * Agent: scope-assessor (Haiku). Produces the framing-phase "scope coherence"
 * verdict — is this spec one coherent, independently-shippable capability, or
 * several merged together? Grounded in the idea, foundation dimensions, the
 * impact map and deterministic scope signals (computed in @/lib/scope-assessment,
 * never by the LLM). Stores the assessment on the spec; the PO can override the
 * verdict with a proceed/split decision and rationale.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { callLlm } from '@/lib/llm';
import { getTenantDb, specs, foundationInputs, foundationDimensions } from '@crucible/db';
import type { ScopeAssessment } from '@crucible/db';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { computeScopeSignals, assessScopeBreadth, parseScopeAssessment } from '@/lib/scope-assessment';

const MODEL = 'claude-haiku-4-5-20251001';

const BodySchema = z.object({
  regenerate: z.boolean().optional().default(false),
  override: z.object({
    decision: z.enum(['proceed', 'split']),
    rationale: z.string().min(10).max(2000),
  }).optional(),
});

const SYSTEM_PROMPT = `You are Crucible's scope-assessor. Judge scope COHERENCE, not size — a large spec about one actor/journey/domain can be right-sized; a small spec merging independent capabilities is not. Inputs include the idea, foundation dimensions, the impact map (idea ↔ current-state deltas), and deterministic scope signals with a computed breadth level.

Rules:
- verdict 'right_sized' when the spec is one coherent independently-shippable capability.
- verdict 'borderline' when coherence is strained but salvageable.
- verdict 'too_big' when it merges capabilities that should ship separately.
- Ground every claim in the provided data; cite stableKeys. Never invent current-state facts.
- splitSuggestion: required when too_big (null when right_sized, optional when borderline) — slices along value seams (actor / journey stage / rule cluster / channel), each independently shippable and verifiable, dependsOn referencing sibling slice names.

Return JSON only, no markdown:
{"verdict":"right_sized"|"borderline"|"too_big","reasoning":"string","coherenceNotes":["string"],"splitSuggestion":{"approach":"string","slices":[{"name":"string","scope":"string","rationale":"string","dependsOn":["string"]}],"parentNote":"string"} | null}`;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const body = BodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'INVALID' }, { status: 400 });
  const { regenerate, override } = body.data;

  const [spec] = await db
    .select({
      name: specs.name, ideaDescription: specs.ideaDescription, authorId: specs.authorId,
      domainStrategyObjectId: specs.domainStrategyObjectId, impactMap: specs.impactMap,
      scopeAssessment: specs.scopeAssessment,
    })
    .from(specs).where(eq(specs.id, specId)).limit(1);

  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, { id: specId, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'edit')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  // PO override: records the proceed/split decision on the stored assessment.
  if (override) {
    if (!spec.scopeAssessment) {
      return NextResponse.json({ error: 'NO_ASSESSMENT' }, { status: 404 });
    }
    const updated: ScopeAssessment = {
      ...spec.scopeAssessment,
      override: { ...override, decidedAt: new Date().toISOString() },
    };
    await db.update(specs).set({ scopeAssessment: updated }).where(eq(specs.id, specId));
    return NextResponse.json({ assessment: updated });
  }

  // Stored assessment: return as-is so page load stays cheap (no LLM call).
  if (spec.scopeAssessment && !regenerate) {
    return NextResponse.json({
      assessment: spec.scopeAssessment,
      breadth: assessScopeBreadth(spec.scopeAssessment.signals),
    });
  }

  const [fi] = await db.select({ id: foundationInputs.id }).from(foundationInputs)
    .where(eq(foundationInputs.specId, specId)).limit(1);

  let foundationContext = '';
  if (fi) {
    const dims = await db.select({ label: foundationDimensions.label, content: foundationDimensions.content })
      .from(foundationDimensions).where(eq(foundationDimensions.foundationInputId, fi.id));
    foundationContext = dims.filter(d => d.content?.trim())
      .map(d => `${d.label}: ${d.content}`).join('\n').substring(0, 3000);
  }

  const signals = computeScopeSignals(spec.impactMap);
  const breadth = assessScopeBreadth(signals);

  const impactContext = (spec.impactMap ?? [])
    .map(i => `- [${i.stableKey}] ${i.deltaType} (${i.kind}): ${i.summary}`)
    .join('\n');

  const prompt = [
    `SPEC: "${spec.name}"`,
    spec.ideaDescription ? `\nIDEA:\n${spec.ideaDescription}` : '',
    foundationContext ? `\nFOUNDATION DIMENSIONS:\n${foundationContext}` : '',
    impactContext ? `\nIMPACT MAP (idea ↔ current state):\n${impactContext}` : '',
    `\nSCOPE SIGNALS (computed):\n${JSON.stringify({ ...signals, breadthLevel: breadth.level, breadthReasons: breadth.reasons })}`,
    `\nJudge whether "${spec.name}" is the right-sized spec.`,
  ].filter(Boolean).join('\n');

  const result = await callLlm(
    { model: MODEL, max_tokens: 1500, temperature: 0.3, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: prompt }] },
    { agentKey: 'scope-assessor', specId, tenantId: session.tenantId },
  );

  const raw = result.content[0]?.type === 'text' ? result.content[0].text.trim() : '';
  const parsed = parseScopeAssessment(raw);
  if (!parsed) return NextResponse.json({ error: 'PARSE_ERROR' }, { status: 500 });

  const assessment: ScopeAssessment = {
    ...parsed,
    signals,
    override: null, // regeneration resets any previous PO decision
    generatedAt: new Date().toISOString(),
  };
  await db.update(specs).set({ scopeAssessment: assessment }).where(eq(specs.id, specId));

  return NextResponse.json({ assessment, breadth });
}
