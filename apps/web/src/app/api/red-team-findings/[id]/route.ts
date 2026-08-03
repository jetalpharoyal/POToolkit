/**
 * PATCH /api/red-team-findings/[id]
 * Resolves, defers, or marks a red-team finding as fixed.
 * Only members of the same tenant may resolve findings (any role).
 * Resolved findings are no longer blocking, but records are preserved.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, redTeamFindings, specVersions, specs } from '@crucible/db';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

const PatchSchema = z.object({
  resolutionType: z.enum(['accepted', 'deferred', 'fixed', 'wont_fix']),
  resolutionNote: z.string().min(5).max(1000),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id } = await params;

  const body = await request.json().catch(() => null);
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const db = getTenantDb(session.tenantId);

  // Verify the finding belongs to a spec version authored by this user
  const [finding] = await db
    .select({ id: redTeamFindings.id, isBlocking: redTeamFindings.isBlocking, specVersionId: redTeamFindings.specVersionId, specAuthorId: specs.authorId })
    .from(redTeamFindings)
    .innerJoin(specVersions, eq(specVersions.id, redTeamFindings.specVersionId))
    .innerJoin(specs, eq(specs.id, specVersions.specId))
    .where(eq(redTeamFindings.id, id))
    .limit(1);

  if (!finding) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (finding.specAuthorId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const now = new Date();
  await db.update(redTeamFindings)
    .set({
      resolutionType: parsed.data.resolutionType,
      resolutionNote: parsed.data.resolutionNote,
      resolvedAt: now,
      isBlocking: false, // resolution removes the blocking status
    })
    .where(eq(redTeamFindings.id, id));

  return NextResponse.json({ ok: true });
}
