import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, modules } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';

const PatchSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
}).refine(d => d.name !== undefined || d.description !== undefined, {
  message: 'At least one field (name, description) is required',
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const db = getTenantDb(session.tenantId);
  const [mod] = await db
    .select({ id: modules.id })
    .from(modules)
    .where(and(eq(modules.id, id), eq(modules.status, 'active')))
    .limit(1);

  if (!mod) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  await db.update(modules).set({
    ...(parsed.data.name !== undefined && { name: parsed.data.name }),
    ...(parsed.data.description !== undefined && { description: parsed.data.description }),
    updatedAt: new Date(),
  }).where(eq(modules.id, id));
  return NextResponse.json({ ok: true });
}
