import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, teamMembers } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';

const AddSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(['lead', 'member']).default('member'),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });

  const { id: teamId } = await params;
  const body = AddSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: 'INVALID', detail: body.error.flatten() }, { status: 400 });

  const db = getTenantDb(session.tenantId);
  const memberId = `tm-${randomUUID()}`;

  await db.insert(teamMembers).values({
    id: memberId, teamId, userId: body.data.userId,
    role: body.data.role, createdAt: new Date(),
  }).onConflictDoUpdate({ target: [teamMembers.teamId, teamMembers.userId], set: { role: body.data.role } });

  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });

  const { id: teamId } = await params;
  const body = await req.json().catch(() => ({})) as Record<string, unknown>;
  const userId = typeof body?.userId === 'string' && body.userId.trim() ? body.userId.trim() : null;
  if (!userId) return NextResponse.json({ error: 'INVALID', message: 'userId is required' }, { status: 400 });

  const db = getTenantDb(session.tenantId);
  await db.delete(teamMembers).where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)));
  return NextResponse.json({ ok: true });
}
