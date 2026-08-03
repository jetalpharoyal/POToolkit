/**
 * POST /api/initiatives/[id]/epics — add a manual epic (author/admin only).
 * dependsOn must reference sibling epics of the same initiative and keep the
 * dependency graph acyclic (400 CYCLE otherwise). New epics are appended
 * after the highest existing position.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, initiatives, initiativeEpics } from '@crucible/db';
import { eq, desc } from 'drizzle-orm';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { detectCycle } from '@/lib/initiative-plan';

const CreateEpicSchema = z.object({
  name: z.string().min(3).max(200),
  scope: z.string().trim().min(1).max(4000),
  rationale: z.string().max(2000).optional(),
  dependsOn: z.array(z.string()).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: initiativeId } = await params;
  const db = getTenantDb(session.tenantId);

  const body = await request.json().catch(() => null);
  const parsed = CreateEpicSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const [initiative] = await db
    .select({ id: initiatives.id, authorId: initiatives.authorId })
    .from(initiatives)
    .where(eq(initiatives.id, initiativeId))
    .limit(1);

  if (!initiative) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (initiative.authorId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const siblings = await db
    .select({ id: initiativeEpics.id, position: initiativeEpics.position, dependsOn: initiativeEpics.dependsOn })
    .from(initiativeEpics)
    .where(eq(initiativeEpics.initiativeId, initiativeId))
    .orderBy(desc(initiativeEpics.position));

  const dependsOn = parsed.data.dependsOn ?? [];
  const siblingIds = new Set(siblings.map(s => s.id));
  if (dependsOn.some(d => !siblingIds.has(d))) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'dependsOn must reference sibling epics of this initiative' },
      { status: 400 }
    );
  }

  const id = randomUUID();
  const edges = Object.fromEntries(siblings.map(s => [s.id, s.dependsOn]));
  edges[id] = dependsOn;
  if (detectCycle(edges)) {
    return NextResponse.json({ error: 'CYCLE', message: 'dependsOn would create a dependency cycle' }, { status: 400 });
  }

  const now = new Date();
  const position = (siblings[0]?.position ?? -1) + 1;

  await db.insert(initiativeEpics).values({
    id,
    initiativeId,
    name: parsed.data.name,
    scope: parsed.data.scope,
    rationale: parsed.data.rationale ?? '',
    dependsOn,
    position,
    createdAt: now,
    updatedAt: now,
  });

  const [row] = await db.select().from(initiativeEpics).where(eq(initiativeEpics.id, id)).limit(1);

  return NextResponse.json(row, { status: 201 });
}
