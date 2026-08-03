import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, specs, foundationInputs, foundationDimensions, elicitationSessions, portfolioNodes, specModuleAssignments, modules, teams, specCollaborators, users } from '@crucible/db';
import { eq, and, ne, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { BASE_DIMENSION_LABELS, REGULATORY_LABEL, type BaseDimensionLabel } from '@/lib/foundation-dimensions';
import { PLAYBOOK_DIM_INDICES } from '@/lib/phases';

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

const CreateSpecSchema = z.object({
  name: z.string().min(3).max(200),
  domainStrategyObjectId: z.string().min(1),
  playbook: z.enum(['insurance', 'banking', 'generic_saas', 'enhancement', 'bug_fix']),
  ideaDescription: z.string().trim().min(1).max(4000),
});

export async function GET(_request: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);

  const rows = await db
    .select()
    .from(specs)
    .where(eq(specs.authorId, session.userId));

  const specIds = rows.map(s => s.id);
  const ownerAssignments = specIds.length === 0 ? [] : await db
    .select({ specId: specModuleAssignments.specId, moduleName: modules.name, teamName: teams.name })
    .from(specModuleAssignments)
    .innerJoin(modules, eq(modules.id, specModuleAssignments.moduleId))
    .innerJoin(teams, eq(teams.id, modules.teamId))
    .where(and(eq(specModuleAssignments.role, 'owner'), inArray(specModuleAssignments.specId, specIds)));

  const ownerMap = Object.fromEntries(ownerAssignments.map(a => [a.specId, { moduleName: a.moduleName, teamName: a.teamName }]));

  // Specs shared with the user as a collaborator (own + archived excluded)
  const sharedRows = await db
    .select({ spec: specs, accessRole: specCollaborators.role, ownerName: users.name })
    .from(specCollaborators)
    .innerJoin(specs, eq(specs.id, specCollaborators.specId))
    .innerJoin(users, eq(users.id, specs.authorId))
    .where(and(
      eq(specCollaborators.userId, session.userId),
      ne(specs.authorId, session.userId),
      ne(specs.status, 'archived'),
    ));

  return NextResponse.json({
    specs: rows.map(s => ({ ...s, ownerModule: ownerMap[s.id] ?? null })),
    shared: sharedRows.map(r => ({ ...r.spec, accessRole: r.accessRole, ownerName: r.ownerName })),
  });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();

  const body = await request.json().catch(() => null);
  const parsed = CreateSpecSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten().fieldErrors, timestamp: new Date().toISOString() },
      { status: 400 }
    );
  }

  const db = getTenantDb(session.tenantId);

  const [node] = await db
    .select({ id: portfolioNodes.id, level: portfolioNodes.level })
    .from(portfolioNodes)
    .where(eq(portfolioNodes.id, parsed.data.domainStrategyObjectId))
    .limit(1);

  if (!node) {
    return NextResponse.json(
      { error: 'NOT_FOUND', message: 'Strategy object not found', timestamp: new Date().toISOString() },
      { status: 404 }
    );
  }

  if (node.level !== 'domain') {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'Specs must link to domain-level strategy objects only', timestamp: new Date().toISOString() },
      { status: 400 }
    );
  }

  const specId = randomUUID();
  const foundationInputId = randomUUID();
  const sessionId = randomUUID();
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx.insert(specs).values({
      id: specId,
      name: parsed.data.name,
      domainStrategyObjectId: parsed.data.domainStrategyObjectId,
      playbook: parsed.data.playbook,
      ideaDescription: parsed.data.ideaDescription,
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

    const isRegulated = REGULATED_PLAYBOOKS.has(parsed.data.playbook);
    const dimIndices = PLAYBOOK_DIM_INDICES[parsed.data.playbook] ?? [0, 1, 2, 3, 4, 5, 6, 7];
    const allDimIndices = [...dimIndices, ...(isRegulated ? [8] : [])];

    await tx.insert(foundationDimensions).values(
      allDimIndices.map((dimIdx, seqIdx) => {
        const isReg = dimIdx === 8;
        const label = isReg ? REGULATORY_LABEL : BASE_DIMENSION_LABELS[dimIdx]!;
        const pillar = isReg ? 'regulatory' as const : PILLAR[label as BaseDimensionLabel];
        return {
          id: randomUUID(),
          foundationInputId,
          dimensionIndex: seqIdx,
          label,
          pillar,
          content: '',
          wordCount: 0,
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
  });

  return NextResponse.json({ specId, sessionId, foundationInputId }, { status: 201 });
}
