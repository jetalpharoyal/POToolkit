/**
 * POST /api/initiatives/[id]/epics/[epicId]/create-spec
 * Converts an epic into a seeded spec running the standard pipeline: spec +
 * foundation input + dimensions rows mirror POST /api/specs (plus an
 * elicitation session, so the spec appears in the sessions list like a
 * manually created one). One Haiku call drafts dimension content from the
 * epic + initiative PRD; on any LLM failure the spec is still created with
 * empty dimensions (seeded: false). The epic is locked (specId set) and a
 * 'planning' initiative moves to 'in_progress'.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { callLlm } from '@/lib/llm';
import { getTenantDb, initiatives, initiativeEpics, specs, foundationInputs, foundationDimensions, elicitationSessions } from '@crucible/db';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { BASE_DIMENSION_LABELS, REGULATORY_LABEL, type BaseDimensionLabel } from '@/lib/foundation-dimensions';
import { PLAYBOOK_DIM_INDICES } from '@/lib/phases';

const MODEL = 'claude-haiku-4-5-20251001';

type Pillar = 'desirability' | 'viability' | 'feasibility' | 'strategic_fit';

const PILLAR: Record<BaseDimensionLabel, Pillar> = {
  'Outcome / Purpose': 'desirability',
  'Friction / Problem': 'desirability',
  'Why Now': 'desirability',
  'Alternatives Considered': 'desirability',
  'Business Case': 'viability',
  'Rollout Scope': 'viability',
  'Solution Scope': 'feasibility',
  'Strategic Alignment': 'strategic_fit',
};

const REGULATED_PLAYBOOKS = new Set(['insurance', 'banking']);

const CreateSpecFromEpicSchema = z.object({
  playbook: z.enum(['insurance', 'banking', 'generic_saas', 'enhancement', 'bug_fix']).optional().default('generic_saas'),
});

const SEED_SYSTEM_PROMPT = `You are Crucible's initiative-planner. Draft foundation dimension content for a spec created from an epic of a larger initiative.

Rules:
- Ground every statement in the provided epic and initiative PRD. Never invent current-state facts.
- Write only for dimensions the epic genuinely informs; omit dimensions you cannot ground.
- Each value is 1-3 sentences of prose, written as the spec author's own words.

Return JSON only, no markdown — dimension label to content:
{"Outcome / Purpose": "...", "Friction / Problem": "..."}`;

/** Extracts {dimensionLabel: content} from the Haiku response. Never throws; null on garbage. */
function parseDimensionSeeds(raw: string): Record<string, string> | null {
  try {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [label, content] of Object.entries(parsed)) {
      if (typeof content === 'string' && content.trim()) out[label] = content.trim();
    }
    return out;
  } catch {
    return null;
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; epicId: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: initiativeId, epicId } = await params;
  const db = getTenantDb(session.tenantId);

  const body = CreateSpecFromEpicSchema.safeParse(await request.json().catch(() => ({})) ?? {});
  if (!body.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', details: body.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const [initiative] = await db
    .select()
    .from(initiatives)
    .where(eq(initiatives.id, initiativeId))
    .limit(1);

  if (!initiative) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (initiative.authorId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const [epic] = await db
    .select()
    .from(initiativeEpics)
    .where(and(eq(initiativeEpics.id, epicId), eq(initiativeEpics.initiativeId, initiativeId)))
    .limit(1);

  if (!epic) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (epic.specId !== null) {
    return NextResponse.json(
      { error: 'ALREADY_CREATED', message: 'Epic has already been converted to a spec' },
      { status: 409 }
    );
  }

  // Seed dimension content via Haiku; any failure degrades to an unseeded spec.
  let seeds: Record<string, string> | null = null;
  try {
    const prompt = [
      `EPIC: "${epic.name}"`,
      `\nSCOPE:\n${epic.scope}`,
      epic.rationale ? `\nRATIONALE:\n${epic.rationale}` : '',
      `\nINITIATIVE PRD (excerpt):\n${initiative.prdText.slice(0, 6000)}`,
      `\nDraft foundation dimension content for this epic's spec.`,
    ].filter(Boolean).join('\n');

    const result = await callLlm(
      { model: MODEL, max_tokens: 2500, temperature: 0.3, system: SEED_SYSTEM_PROMPT, messages: [{ role: 'user', content: prompt }] },
      { agentKey: 'initiative-planner', tenantId: session.tenantId },
    );
    const raw = result.content[0]?.type === 'text' ? result.content[0].text.trim() : '';
    seeds = parseDimensionSeeds(raw);
  } catch {
    seeds = null;
  }

  const specId = randomUUID();
  const foundationInputId = randomUUID();
  const sessionId = randomUUID();
  const now = new Date();
  const playbook = body.data.playbook;

  await db.transaction(async (tx) => {
    await tx.insert(specs).values({
      id: specId,
      name: epic.name,
      domainStrategyObjectId: initiative.domainStrategyObjectId,
      playbook,
      ideaDescription: epic.scope,
      phase: 'idea_capture',
      status: 'active',
      authorId: session.userId,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(foundationInputs).values({
      id: foundationInputId,
      specId,
      createdAt: now,
      updatedAt: now,
    });

    const isRegulated = REGULATED_PLAYBOOKS.has(playbook);
    const dimIndices = PLAYBOOK_DIM_INDICES[playbook] ?? [0, 1, 2, 3, 4, 5, 6, 7];
    const allDimIndices = [...dimIndices, ...(isRegulated ? [8] : [])];

    await tx.insert(foundationDimensions).values(
      allDimIndices.map((dimIdx, seqIdx) => {
        const isReg = dimIdx === 8;
        const label = isReg ? REGULATORY_LABEL : BASE_DIMENSION_LABELS[dimIdx]!;
        const pillar = isReg ? 'regulatory' as const : PILLAR[label as BaseDimensionLabel];
        const content = seeds?.[label] ?? '';
        return {
          id: randomUUID(),
          foundationInputId,
          dimensionIndex: seqIdx,
          label,
          pillar,
          content,
          wordCount: content ? content.split(/\s+/).length : 0,
          confidencePct: 0,
          isNonDeferrable: isReg,
          createdAt: now,
          updatedAt: now,
        };
      })
    );

    await tx.insert(elicitationSessions).values({
      id: sessionId,
      specId,
      phase: 'foundation_input',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });

    await tx.update(initiativeEpics)
      .set({ specId, updatedAt: now })
      .where(eq(initiativeEpics.id, epicId));

    if (initiative.status === 'planning') {
      await tx.update(initiatives)
        .set({ status: 'in_progress', updatedAt: now })
        .where(eq(initiatives.id, initiativeId));
    }
  });

  return NextResponse.json({ specId, seeded: seeds !== null }, { status: 201 });
}
