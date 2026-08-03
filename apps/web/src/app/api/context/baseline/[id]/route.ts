import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, baselineItems } from '@crucible/db';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

const PatchSchema = z.object({
  kind: z.enum(['business_rule', 'decision', 'journey_step', 'entity', 'metric']).optional(),
  stableKey: z.string().min(2).optional(),
  summary: z.string().min(5).optional(),
  detail: z.string().optional(),
  sourceFile: z.string().optional(),
  freshnessDate: z.string().optional(),
  confidence: z.enum(['high', 'medium', 'low']).optional(),
  domainNodeId: z.string().optional(),
  status: z.enum(['active', 'retired']).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const db = getTenantDb(session.tenantId);
  const [item] = await db
    .select({ id: baselineItems.id })
    .from(baselineItems)
    .where(eq(baselineItems.id, id))
    .limit(1);

  if (!item) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  await db.update(baselineItems).set({
    ...(parsed.data.kind !== undefined && { kind: parsed.data.kind }),
    ...(parsed.data.stableKey !== undefined && { stableKey: parsed.data.stableKey }),
    ...(parsed.data.summary !== undefined && { summary: parsed.data.summary }),
    ...(parsed.data.detail !== undefined && { detail: parsed.data.detail }),
    ...(parsed.data.sourceFile !== undefined && { sourceFile: parsed.data.sourceFile }),
    ...(parsed.data.freshnessDate !== undefined && { freshnessDate: parsed.data.freshnessDate }),
    ...(parsed.data.confidence !== undefined && { confidence: parsed.data.confidence }),
    ...(parsed.data.domainNodeId !== undefined && { domainNodeId: parsed.data.domainNodeId }),
    ...(parsed.data.status !== undefined && { status: parsed.data.status }),
    updatedAt: new Date(),
  }).where(eq(baselineItems.id, id));

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const { id } = await params;
  const db = getTenantDb(session.tenantId);
  const [item] = await db
    .select({ id: baselineItems.id })
    .from(baselineItems)
    .where(eq(baselineItems.id, id))
    .limit(1);

  if (!item) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  await db.delete(baselineItems).where(eq(baselineItems.id, id));
  return NextResponse.json({ ok: true });
}
