/**
 * POST /api/specs/[id]/phase-overview
 * Agent: phase-overview (Haiku). Produces the "current state and implications"
 * banner shown at the top of each challenge-session phase page (framing through
 * regulatory). Grounded strictly in data provided so far: foundation dimensions,
 * resolved challenges (decisions), open challenges, the as-is baseline and the
 * spec's impact map. Thin context is stated, never papered over.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { callLlm } from '@/lib/llm';
import { getTenantDb, specs, foundationInputs, foundationDimensions, challenges } from '@crucible/db';
import { eq, and, ne } from 'drizzle-orm';
import { z } from 'zod';
import { loadBaselineContext } from '@/lib/baseline-context';
import { parsePhaseOverview, assessContextStrength, OVERVIEW_PHASES } from '@/lib/phase-overview';

const MODEL = 'claude-haiku-4-5-20251001';

const BodySchema = z.object({ phase: z.enum(OVERVIEW_PHASES) });

const PHASE_FOCUS: Record<string, string> = {
  framing:    'scope, persona fit, positioning, go-to-market assumptions',
  journey:    'user journeys, step completeness, actors, success metrics',
  process:    'business process, workflow gaps, handoffs, operational constraints',
  data:       'data model, entity relationships, ownership, retention, privacy',
  edge_cases: 'error states, boundary conditions, failure modes',
  nfr:        'non-functional requirements — performance, scalability, availability, security',
  regulatory: 'regulatory and compliance obligations, audit requirements',
};

const SYSTEM_PROMPT = `You are Crucible's phase-overview agent. Given a spec's foundation input, decisions made so far, open questions, and the as-is baseline of the customer's current systems, write a short orientation for the phase the author is about to work on.

Rules:
- Ground every statement in the provided data. Never invent current-state facts.
- currentState: 2-4 sentences — the relevant current state (from the baseline/impact map) plus what the author has already decided that matters here. Cite baseline stableKeys where relevant.
- implications: 2-3 sentences — what the above concretely means for THIS phase's work: what it constrains, what it makes easy, what must be resolved here.
- If the provided data is too thin to say any of this with confidence, say what is missing in thinContextNote instead of guessing. Set thinContextNote to null when data is sufficient.
- missingInfo: up to 4 specific pieces of information the author must supply to strengthen the context for THIS phase — each one concrete and obtainable (a document, a measurement, a decision, an SME answer). Empty array when the context is already sufficient.
- Be direct and specific; no generic advice.

Return JSON only, no markdown:
{"currentState":"string","implications":"string","thinContextNote":"string | null","missingInfo":["string"]}`;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const body = BodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'INVALID' }, { status: 400 });
  const { phase } = body.data;

  const [spec] = await db
    .select({
      name: specs.name, ideaDescription: specs.ideaDescription, authorId: specs.authorId,
      domainStrategyObjectId: specs.domainStrategyObjectId, impactMap: specs.impactMap,
    })
    .from(specs).where(eq(specs.id, specId)).limit(1);

  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, { id: specId, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'edit')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const focus = PHASE_FOCUS[phase] ?? phase;
  const query = `${spec.name} ${spec.ideaDescription ?? ''} ${phase} ${focus}`;

  const [fi, specChallenges, baselineContext] = await Promise.all([
    db.select({ id: foundationInputs.id }).from(foundationInputs)
      .where(eq(foundationInputs.specId, specId)).limit(1).then(r => r[0] ?? null),
    db.select({
      title: challenges.title, phase: challenges.phase, status: challenges.status,
      resolutionType: challenges.resolutionType, response: challenges.response,
    }).from(challenges).where(and(eq(challenges.specId, specId), ne(challenges.source, 'ai_red_team'))),
    loadBaselineContext(db, query, spec.domainStrategyObjectId),
  ]);

  let foundationContext = '';
  let filledDimensions = 0;
  if (fi) {
    const dims = await db.select({ label: foundationDimensions.label, content: foundationDimensions.content })
      .from(foundationDimensions).where(eq(foundationDimensions.foundationInputId, fi.id));
    const filled = dims.filter(d => d.content?.trim());
    filledDimensions = filled.length;
    foundationContext = filled
      .map(d => `${d.label}: ${d.content}`).join('\n').substring(0, 3000);
  }

  const decidedRows = specChallenges.filter(c => c.status !== 'open' && c.response);
  const decided = decidedRows
    .slice(0, 15)
    .map(c => `- [${c.phase}] ${c.title} → ${c.response!.substring(0, 200)}`);
  const open = specChallenges.filter(c => c.status === 'open').slice(0, 10).map(c => `- ${c.title}`);

  const impactMapRows = spec.impactMap?.length ?? 0;
  const strength = assessContextStrength({
    filledDimensions,
    decisions: decidedRows.length,
    baselineMatched: baselineContext.length > 0,
    impactMapRows,
  });

  const impactContext = (spec.impactMap ?? [])
    .map(i => `- [${i.stableKey}] ${i.deltaType}: ${i.summary}${i.note ? ` (${i.note})` : ''}`)
    .join('\n');

  const prompt = [
    `SPEC: "${spec.name}"`,
    `TARGET PHASE: ${phase} — focus: ${focus}`,
    `CONTEXT STRENGTH (computed): ${strength} — ${strength === 'weak' ? 'data is thin; missingInfo is required and must name what would strengthen it.' : 'name residual gaps in missingInfo, or return an empty list.'}`,
    spec.ideaDescription ? `\nIDEA:\n${spec.ideaDescription}` : '',
    foundationContext ? `\nFOUNDATION DIMENSIONS:\n${foundationContext}` : '',
    decided.length > 0 ? `\nDECIDED SO FAR (resolved challenges):\n${decided.join('\n')}` : '',
    open.length > 0 ? `\nSTILL OPEN (unresolved challenges):\n${open.join('\n')}` : '',
    baselineContext ? `\nAS-IS BASELINE (current state):\n${baselineContext}` : '',
    impactContext ? `\nIMPACT MAP (idea ↔ current state):\n${impactContext}` : '',
    `\nWrite the orientation for the ${phase} phase.`,
  ].filter(Boolean).join('\n');

  const result = await callLlm(
    { model: MODEL, max_tokens: 700, temperature: 0.3, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: prompt }] },
    { agentKey: 'phase-overview', specId, tenantId: session.tenantId },
  );

  const raw = result.content[0]?.type === 'text' ? result.content[0].text.trim() : '';
  const overview = parsePhaseOverview(raw);
  if (!overview) return NextResponse.json({ error: 'PARSE_ERROR' }, { status: 500 });

  return NextResponse.json({ phase, ...overview, strength, usedBaseline: baselineContext.length > 0 });
}
