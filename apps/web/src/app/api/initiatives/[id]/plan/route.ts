/**
 * POST /api/initiatives/[id]/plan
 * Agent: initiative-planner (Sonnet). Decomposes the initiative's PRD into
 * epics along value seams, with a coverage matrix mapping every minted
 * requirement id to exactly one epic. Re-planning replaces only unlocked
 * epics (specId IS NULL) — epics already converted to specs are locked and
 * preserved untouched; new epics are positioned after the highest existing
 * position so the (initiativeId, position) unique index is never violated.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { callLlm } from '@/lib/llm';
import { loadBaselineContext } from '@/lib/baseline-context';
import { parseInitiativePlan } from '@/lib/initiative-plan';
import { getTenantDb, initiatives, initiativeEpics, portfolioNodes, keyResults } from '@crucible/db';
import { and, eq, isNull, asc } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';

const MODEL = 'claude-sonnet-4-6';

const SYSTEM_PROMPT = `You are Crucible's initiative-planner. Decompose a large PRD into right-sized epics along value seams: actor, journey stage, rule cluster, or channel. Each epic must be independently shippable and verifiable on its own.

Rules:
- Aim for 3-8 epics. If the PRD is genuinely one capability, fewer is fine; never pad.
- Mint a short requirement id (REQ-1, REQ-2, ...) for every distinct requirement in the PRD, with a one-line text for each in the requirements map.
- Every requirement must map to exactly one epic via coverageMatrix — complete coverage, no orphans.
- dependsOn may only reference sibling epic tempIds within this plan, and must form a DAG (no cycles).
- Ground every epic in the provided PRD, OKRs and as-is baseline. Never invent current-state facts; cite baseline stableKeys in rationale when a claim draws on the baseline.

Return JSON only, no markdown:
{"epics":[{"tempId":"E1","name":"...","scope":"...","rationale":"...","dependsOn":["E2"]}],"coverageMatrix":{"REQ-1":"E1"},"requirements":{"REQ-1":"one-line requirement text"}}`;

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: initiativeId } = await params;
  const db = getTenantDb(session.tenantId);

  const [initiative] = await db
    .select()
    .from(initiatives)
    .where(eq(initiatives.id, initiativeId))
    .limit(1);

  if (!initiative) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (initiative.authorId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const [node] = await db
    .select({ name: portfolioNodes.name, objectiveText: portfolioNodes.objectiveText })
    .from(portfolioNodes)
    .where(eq(portfolioNodes.id, initiative.domainStrategyObjectId))
    .limit(1);

  const krs = await db
    .select({ name: keyResults.name, target: keyResults.target, current: keyResults.current, unit: keyResults.unit })
    .from(keyResults)
    .where(eq(keyResults.nodeId, initiative.domainStrategyObjectId));

  const baselineContext = await loadBaselineContext(
    db,
    `${initiative.name} ${initiative.prdText.slice(0, 500)}`,
    initiative.domainStrategyObjectId,
    8,
  );

  const prompt = [
    `INITIATIVE: "${initiative.name}"`,
    node ? `\nDOMAIN: ${node.name}\nOBJECTIVE: ${node.objectiveText}` : '',
    krs.length > 0 ? `\nKEY RESULTS:\n${krs.map(k => `- ${k.name}: ${k.current} → ${k.target} ${k.unit}`).join('\n')}` : '',
    baselineContext ? `\nAS-IS BASELINE:\n${baselineContext}` : '',
    `\nPRD:\n${initiative.prdText}`,
    `\nDecompose this PRD into epics.`,
  ].filter(Boolean).join('\n');

  const result = await callLlm(
    { model: MODEL, max_tokens: 4000, temperature: 0.3, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: prompt }] },
    { agentKey: 'initiative-planner', tenantId: session.tenantId },
  );

  const raw = result.content[0]?.type === 'text' ? result.content[0].text.trim() : '';
  const parsed = parseInitiativePlan(raw);
  if (!parsed) return NextResponse.json({ error: 'PARSE_ERROR' }, { status: 500 });

  // Locked epics (already converted to specs) survive re-planning untouched.
  const locked = await db
    .select()
    .from(initiativeEpics)
    .where(eq(initiativeEpics.initiativeId, initiativeId))
    .orderBy(asc(initiativeEpics.position));
  const lockedRows = locked.filter(e => e.specId !== null);
  const nextPosition = lockedRows.reduce((max, e) => Math.max(max, e.position), -1) + 1;

  const now = new Date();
  const tempToReal = new Map(parsed.epics.map(e => [e.tempId, randomUUID()]));
  const newRows = parsed.epics.map((e, idx) => ({
    id: tempToReal.get(e.tempId)!,
    initiativeId,
    name: e.name,
    scope: e.scope,
    rationale: e.rationale,
    dependsOn: e.dependsOn.map(d => tempToReal.get(d)!),
    position: nextPosition + idx,
    createdAt: now,
    updatedAt: now,
  }));

  const coverageMatrix: Record<string, string> = {};
  for (const [reqId, tempId] of Object.entries(parsed.coverageMatrix)) {
    const realId = tempToReal.get(tempId);
    if (realId) coverageMatrix[reqId] = realId;
  }

  await db.transaction(async (tx) => {
    await tx.delete(initiativeEpics).where(and(eq(initiativeEpics.initiativeId, initiativeId), isNull(initiativeEpics.specId)));
    if (newRows.length > 0) await tx.insert(initiativeEpics).values(newRows);
    await tx.update(initiatives)
      .set({ coverageMatrix, requirementTexts: parsed.requirements, updatedAt: now })
      .where(eq(initiatives.id, initiativeId));
  });

  const epics = await db
    .select()
    .from(initiativeEpics)
    .where(eq(initiativeEpics.initiativeId, initiativeId))
    .orderBy(asc(initiativeEpics.position));

  return NextResponse.json({
    epics,
    coverageMatrix,
    requirements: parsed.requirements,
  });
}
