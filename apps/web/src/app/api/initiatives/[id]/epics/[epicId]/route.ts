/**
 * PATCH  /api/initiatives/[id]/epics/[epicId] — edit an epic (author/admin
 *         only). dependsOn changes are validated against sibling epics and
 *         rejected when they would close a dependency cycle (400 CYCLE).
 * DELETE /api/initiatives/[id]/epics/[epicId] — remove an epic. Only unlocked
 *         epics (specId IS NULL) can be deleted — 409 EPIC_LOCKED once the
 *         epic has been converted to a spec. Remaining epics are renumbered
 *         to keep positions contiguous.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, initiatives, initiativeEpics } from '@crucible/db';
import { and, eq, asc } from 'drizzle-orm';
import { z } from 'zod';
import { detectCycle } from '@/lib/initiative-plan';

const PatchEpicSchema = z.object({
  name: z.string().min(3).max(200).optional(),
  scope: z.string().trim().min(1).max(4000).optional(),
  rationale: z.string().max(2000).optional(),
  dependsOn: z.array(z.string()).optional(),
}).refine((d) => d.name !== undefined || d.scope !== undefined || d.rationale !== undefined || d.dependsOn !== undefined, {
  message: 'At least one field required',
});

async function resolveEpic(initiativeId: string, epicId: string, tenantId: string) {
  const db = getTenantDb(tenantId);
  const [initiative] = await db
    .select({ id: initiatives.id, authorId: initiatives.authorId })
    .from(initiatives)
    .where(eq(initiatives.id, initiativeId))
    .limit(1);
  if (!initiative) return { db, initiative, epic: undefined };
  const [epic] = await db
    .select()
    .from(initiativeEpics)
    .where(and(eq(initiativeEpics.id, epicId), eq(initiativeEpics.initiativeId, initiativeId)))
    .limit(1);
  return { db, initiative, epic };
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; epicId: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: initiativeId, epicId } = await params;
  const { db, initiative, epic } = await resolveEpic(initiativeId, epicId, session.tenantId);

  if (!initiative || !epic) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (initiative.authorId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = PatchEpicSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (parsed.data.dependsOn !== undefined) {
    const dependsOn = parsed.data.dependsOn.filter(d => d !== epicId);
    const siblings = await db
      .select({ id: initiativeEpics.id, dependsOn: initiativeEpics.dependsOn })
      .from(initiativeEpics)
      .where(eq(initiativeEpics.initiativeId, initiativeId));

    const siblingIds = new Set(siblings.map(s => s.id));
    if (dependsOn.some(d => !siblingIds.has(d))) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'dependsOn must reference sibling epics of this initiative' },
        { status: 400 }
      );
    }

    const edges = Object.fromEntries(siblings.map(s => [s.id, s.id === epicId ? dependsOn : s.dependsOn]));
    if (detectCycle(edges)) {
      return NextResponse.json({ error: 'CYCLE', message: 'dependsOn would create a dependency cycle' }, { status: 400 });
    }
    parsed.data.dependsOn = dependsOn;
  }

  await db.update(initiativeEpics)
    .set({
      ...(parsed.data.name !== undefined && { name: parsed.data.name }),
      ...(parsed.data.scope !== undefined && { scope: parsed.data.scope }),
      ...(parsed.data.rationale !== undefined && { rationale: parsed.data.rationale }),
      ...(parsed.data.dependsOn !== undefined && { dependsOn: parsed.data.dependsOn }),
      updatedAt: new Date(),
    })
    .where(eq(initiativeEpics.id, epicId));

  const [row] = await db.select().from(initiativeEpics).where(eq(initiativeEpics.id, epicId)).limit(1);

  return NextResponse.json(row);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; epicId: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: initiativeId, epicId } = await params;
  const { db, initiative, epic } = await resolveEpic(initiativeId, epicId, session.tenantId);

  if (!initiative || !epic) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (initiative.authorId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  if (epic.specId !== null) {
    return NextResponse.json(
      { error: 'EPIC_LOCKED', message: 'Epic has been converted to a spec and can no longer be deleted' },
      { status: 409 }
    );
  }

  await db.transaction(async (tx) => {
    await tx.delete(initiativeEpics).where(eq(initiativeEpics.id, epicId));
    const remaining = await tx
      .select({ id: initiativeEpics.id, dependsOn: initiativeEpics.dependsOn })
      .from(initiativeEpics)
      .where(eq(initiativeEpics.initiativeId, initiativeId))
      .orderBy(asc(initiativeEpics.position));
    // Renumber to contiguous positions (ascending order keeps the unique
    // (initiativeId, position) index satisfied per statement); the deleted
    // epic is also dropped from sibling dependsOn lists.
    for (const [idx, row] of remaining.entries()) {
      await tx.update(initiativeEpics)
        .set({ position: idx, dependsOn: row.dependsOn.filter(d => d !== epicId), updatedAt: new Date() })
        .where(eq(initiativeEpics.id, row.id));
    }
  });

  return NextResponse.json({ ok: true });
}
