/**
 * POST /api/specs/[id]/advance-phase
 * Advances the spec to the next phase in its playbook's phase list.
 * No-op if the spec is already at the last phase.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { getTenantDb, specs } from '@crucible/db';
import { eq } from 'drizzle-orm';
import { getPlaybookPhases, type SpecPhase } from '@/lib/phases';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db
    .select({ phase: specs.phase, playbook: specs.playbook, authorId: specs.authorId })
    .from(specs).where(eq(specs.id, specId)).limit(1);

  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, { id: specId, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'edit')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const playbookPhases = getPlaybookPhases(spec.playbook);
  const currentIdx = playbookPhases.indexOf(spec.phase as SpecPhase);
  if (currentIdx === -1 || currentIdx >= playbookPhases.length - 1) {
    return NextResponse.json({ phase: spec.phase, advanced: false });
  }

  const nextPhase = playbookPhases[currentIdx + 1];
  await db.update(specs).set({ phase: nextPhase, updatedAt: new Date() }).where(eq(specs.id, specId));

  return NextResponse.json({ phase: nextPhase, advanced: true });
}
