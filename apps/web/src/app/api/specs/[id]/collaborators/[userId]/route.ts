/**
 * DELETE /api/specs/[id]/collaborators/[userId] — remove a collaborator.
 * Allowed for manage (author/admin) or the collaborator themselves (self-removal).
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { getTenantDb, specs, specCollaborators, auditLog } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; userId: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId, userId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ authorId: specs.authorId })
    .from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const access = await resolveSpecAccess(db, { id: specId, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'manage') && session.userId !== userId) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const [row] = await db.select({ id: specCollaborators.id }).from(specCollaborators)
    .where(and(eq(specCollaborators.specId, specId), eq(specCollaborators.userId, userId))).limit(1);
  if (!row) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  await db.delete(specCollaborators).where(eq(specCollaborators.id, row.id));

  // Audit — best-effort, never block the removal
  try {
    await db.insert(auditLog).values({
      id: randomUUID(),
      actorId: session.userId,
      actorType: 'user',
      action: 'collaborator_removed',
      resourceType: 'spec',
      resourceId: specId,
      ipAddress: request.headers.get('x-forwarded-for'),
      userAgent: request.headers.get('user-agent'),
    });
  } catch (err) {
    console.warn('audit log write failed:', String(err));
  }

  return NextResponse.json({ ok: true });
}
