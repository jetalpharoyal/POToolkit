import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, userInvitations, auditLog } from '@crucible/db';
import { eq, and } from 'drizzle-orm';

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });

  const { id } = await params;
  const db = getTenantDb(session.tenantId);

  const [invitation] = await db.select({ id: userInvitations.id, email: userInvitations.email }).from(userInvitations)
    .where(and(eq(userInvitations.id, id), eq(userInvitations.status, 'pending'))).limit(1);
  if (!invitation) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  await db.update(userInvitations).set({ status: 'revoked' }).where(eq(userInvitations.id, id));

  // Audit — best-effort, never block the revoke
  try {
    await db.insert(auditLog).values({
      id: randomUUID(),
      actorId: session.userId,
      actorType: 'user',
      action: 'invite_revoked',
      resourceType: 'member',
      resourceId: invitation.email,
      ipAddress: req.headers.get('x-forwarded-for'),
      userAgent: req.headers.get('user-agent'),
    });
  } catch (err) {
    console.warn('audit log write failed:', String(err));
  }

  return NextResponse.json({ revoked: true });
}
