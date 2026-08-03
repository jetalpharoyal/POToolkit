import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, users, userInvitations, auditLog } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';

const InviteSchema = z.object({
  email: z.string().email().max(320),
  role: z.enum(['admin', 'author', 'reviewer', 'viewer']),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });

  const body = InviteSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: 'INVALID', detail: body.error.flatten() }, { status: 400 });

  const email = body.data.email.trim().toLowerCase();
  const db = getTenantDb(session.tenantId);

  const [existingMember] = await db.select({ id: users.id }).from(users)
    .where(and(eq(users.email, email), eq(users.status, 'active'))).limit(1);
  if (existingMember) return NextResponse.json({ error: 'ALREADY_MEMBER' }, { status: 409 });

  const [pendingInvite] = await db.select({ id: userInvitations.id }).from(userInvitations)
    .where(and(eq(userInvitations.email, email), eq(userInvitations.status, 'pending'))).limit(1);
  if (pendingInvite) return NextResponse.json({ error: 'INVITE_PENDING' }, { status: 409 });

  // Send WorkOS invitation (if configured; no-op in dev without WorkOS secrets)
  let workosInvitationId: string | null = null;
  try {
    const { getWorkOS } = await import('@/lib/workos');
    const invite = await getWorkOS().userManagement.sendInvitation({
      email,
      organizationId: session.tenantId,
      inviterUserId: session.userId,
    });
    workosInvitationId = invite.id;
  } catch (err) {
    console.warn('WorkOS invitation failed (likely not configured in dev):', String(err));
  }

  await db.insert(userInvitations).values({
    id: randomUUID(),
    email,
    role: body.data.role,
    packId: null,
    workosInvitationId: workosInvitationId ?? undefined,
    status: 'pending',
  });

  // Audit — best-effort, never block the invite
  try {
    await db.insert(auditLog).values({
      id: randomUUID(),
      actorId: session.userId,
      actorType: 'user',
      action: 'member_invited',
      resourceType: 'member',
      resourceId: email,
      ipAddress: req.headers.get('x-forwarded-for'),
      userAgent: req.headers.get('user-agent'),
    });
  } catch (err) {
    console.warn('audit log write failed:', String(err));
  }

  return NextResponse.json({ invited: true, email, workosInvitationSent: workosInvitationId !== null });
}
