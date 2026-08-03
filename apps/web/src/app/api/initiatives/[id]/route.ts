/**
 * GET    /api/initiatives/[id] — initiative + epics (position order) + roadmap
 *         data: for each epic converted to a spec, the spec's name/phase/status.
 * DELETE /api/initiatives/[id] — delete the initiative (author/admin only;
 *         epics cascade, created specs are untouched).
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, initiatives, initiativeEpics, specs } from '@crucible/db';
import { eq, inArray, asc } from 'drizzle-orm';

async function resolveInitiative(initiativeId: string, tenantId: string) {
  const db = getTenantDb(tenantId);
  const [initiative] = await db
    .select()
    .from(initiatives)
    .where(eq(initiatives.id, initiativeId))
    .limit(1);
  return { db, initiative };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: initiativeId } = await params;
  const { db, initiative } = await resolveInitiative(initiativeId, session.tenantId);

  if (!initiative) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const epicRows = await db
    .select()
    .from(initiativeEpics)
    .where(eq(initiativeEpics.initiativeId, initiativeId))
    .orderBy(asc(initiativeEpics.position));

  const specIds = epicRows.map(e => e.specId).filter((s): s is string => s !== null);
  const specRows = specIds.length === 0 ? [] : await db
    .select({ id: specs.id, name: specs.name, phase: specs.phase, status: specs.status })
    .from(specs)
    .where(inArray(specs.id, specIds));
  const specMap = Object.fromEntries(specRows.map(s => [s.id, s]));

  return NextResponse.json({
    ...initiative,
    epics: epicRows.map(e => ({
      ...e,
      spec: e.specId && specMap[e.specId]
        ? { specId: e.specId, specName: specMap[e.specId]!.name, phase: specMap[e.specId]!.phase, status: specMap[e.specId]!.status }
        : null,
    })),
  });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: initiativeId } = await params;
  const { db, initiative } = await resolveInitiative(initiativeId, session.tenantId);

  if (!initiative) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (initiative.authorId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  await db.delete(initiatives).where(eq(initiatives.id, initiativeId));

  return NextResponse.json({ ok: true });
}
