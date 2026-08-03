import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, users, auditLog } from '@crucible/db';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

const PatchSchema = z.object({
  role: z.enum(['admin', 'author', 'reviewer', 'viewer']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
}).refine((d) => d.role !== undefined || d.status !== undefined, {
  message: 'At least one field required',
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });

  const { id } = await params;
  const body = PatchSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: 'INVALID', detail: body.error.flatten() }, { status: 400 });

  const db = getTenantDb(session.tenantId);
  const [existing] = await db.select({ id: users.id, workosUserId: users.workosUserId }).from(users).where(eq(users.id, id)).limit(1);
  if (!existing) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  // An admin cannot suspend or change their own role
  if (existing.id === session.userId || existing.workosUserId === session.userId) {
    return NextResponse.json({ error: 'SELF_ACTION' }, { status: 400 });
  }

  await db.update(users).set({ role: body.data.role, status: body.data.status, updatedAt: new Date() }).where(eq(users.id, id));

  // Audit — best-effort, never block the update
  try {
    const actions = [
      body.data.role ? 'member_role_changed' : null,
      body.data.status ? 'member_status_changed' : null,
    ].filter((a): a is string => a !== null);
    for (const action of actions) {
      await db.insert(auditLog).values({
        id: randomUUID(),
        actorId: session.userId,
        actorType: 'user',
        action,
        resourceType: 'member',
        resourceId: id,
        ipAddress: req.headers.get('x-forwarded-for'),
        userAgent: req.headers.get('user-agent'),
      });
    }
  } catch (err) {
    console.warn('audit log write failed:', String(err));
  }

  return NextResponse.json({ ok: true });
}
