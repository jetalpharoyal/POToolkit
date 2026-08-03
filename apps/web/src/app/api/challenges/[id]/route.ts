/**
 * PATCH /api/challenges/[id] — resolve or update a challenge
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { getTenantDb, challenges, specs } from '@crucible/db';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

const PatchSchema = z.object({
  status: z.enum(['open', 'resolved', 'deferred', 'wont_fix']).optional(),
  resolutionType: z.enum(['fixed', 'accepted', 'deferred', 'wont_fix']).optional(),
  response: z.string().min(20).max(10_000).optional(),
  isBlocking: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id } = await params;
  const db = getTenantDb(session.tenantId);

  const [challenge] = await db.select({ specId: challenges.specId, status: challenges.status })
    .from(challenges).where(eq(challenges.id, id)).limit(1);
  if (!challenge) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const [spec] = await db.select({ authorId: specs.authorId })
    .from(specs).where(eq(specs.id, challenge.specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  // Comment-level capability: commenters may respond to/resolve challenges.
  const access = await resolveSpecAccess(db, { id: challenge.specId, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'comment')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const body = PatchSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', details: body.error.flatten().fieldErrors }, { status: 400 });
  }

  const { status, resolutionType, response, isBlocking } = body.data;
  const now = new Date();

  const isResolving = status && status !== 'open';

  const [updated] = await db.update(challenges).set({
    ...(status !== undefined && { status }),
    ...(resolutionType !== undefined && { resolutionType }),
    ...(response !== undefined && { response }),
    ...(isBlocking !== undefined && { isBlocking }),
    ...(isResolving && { resolvedAt: now, resolvedBy: session.userId }),
    updatedAt: now,
  }).where(eq(challenges.id, id)).returning();

  return NextResponse.json({ challenge: updated });
}
