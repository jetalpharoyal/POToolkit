import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, portfolioNodes } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';

const PatchSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  objectiveText: z.string().min(10).max(500).optional(),
}).refine(d => d.name !== undefined || d.objectiveText !== undefined, {
  message: 'At least one field (name, objectiveText) is required',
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
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const db = getTenantDb(session.tenantId);
  const [node] = await db
    .select({ id: portfolioNodes.id, ownerId: portfolioNodes.ownerId })
    .from(portfolioNodes)
    .where(and(eq(portfolioNodes.id, id), eq(portfolioNodes.status, 'active')))
    .limit(1);

  if (!node) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  if (node.ownerId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  await db.update(portfolioNodes).set({
    ...(parsed.data.name !== undefined && { name: parsed.data.name }),
    ...(parsed.data.objectiveText !== undefined && { objectiveText: parsed.data.objectiveText }),
    updatedAt: new Date(),
  }).where(eq(portfolioNodes.id, id));
  return NextResponse.json({ ok: true });
}
