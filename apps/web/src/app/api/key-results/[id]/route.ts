import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, keyResults, portfolioNodes } from '@crucible/db';
import { eq, and, count } from 'drizzle-orm';
import { z } from 'zod';

const PatchSchema = z.object({
  current: z.number().min(0).optional(),
  name: z.string().min(1).max(100).optional(),
  target: z.number().positive().optional(),
  unit: z.string().min(1).max(50).optional(),
  inverse: z.boolean().optional(),
  baselineSource: z.string().min(1).max(500).optional(),
  baselineMeasuredAt: z.string().datetime().optional(),
  baselineConfidence: z.enum(['high', 'medium', 'low']).optional(),
}).refine(d => d.current !== undefined || d.name !== undefined || d.target !== undefined || d.unit !== undefined || d.inverse !== undefined
  || d.baselineSource !== undefined || d.baselineMeasuredAt !== undefined || d.baselineConfidence !== undefined, {
  message: 'At least one field is required',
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

  // Verify the KR belongs to a node in this tenant. Also fetch ownerId to enforce
  // node ownership: only the node owner or an admin may update KR actuals.
  const [kr] = await db
    .select({ id: keyResults.id, nodeId: keyResults.nodeId, ownerId: portfolioNodes.ownerId })
    .from(keyResults)
    .innerJoin(portfolioNodes, and(
      eq(portfolioNodes.id, keyResults.nodeId),
      eq(portfolioNodes.status, 'active')
    ))
    .where(eq(keyResults.id, id))
    .limit(1);

  if (!kr) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  }

  if (kr.ownerId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  await db.update(keyResults).set({
    ...(parsed.data.current !== undefined && { current: parsed.data.current }),
    ...(parsed.data.name !== undefined && { name: parsed.data.name }),
    ...(parsed.data.target !== undefined && { target: parsed.data.target }),
    ...(parsed.data.unit !== undefined && { unit: parsed.data.unit }),
    ...(parsed.data.inverse !== undefined && { inverse: parsed.data.inverse }),
    ...(parsed.data.baselineSource !== undefined && { baselineSource: parsed.data.baselineSource }),
    ...(parsed.data.baselineMeasuredAt !== undefined && { baselineMeasuredAt: new Date(parsed.data.baselineMeasuredAt) }),
    ...(parsed.data.baselineConfidence !== undefined && { baselineConfidence: parsed.data.baselineConfidence }),
    updatedAt: new Date(),
  }).where(eq(keyResults.id, id));

  return NextResponse.json({
    ok: true,
    ...(parsed.data.baselineSource !== undefined && { baselineSource: parsed.data.baselineSource }),
    ...(parsed.data.baselineMeasuredAt !== undefined && { baselineMeasuredAt: parsed.data.baselineMeasuredAt }),
    ...(parsed.data.baselineConfidence !== undefined && { baselineConfidence: parsed.data.baselineConfidence }),
  });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id } = await params;

  const db = getTenantDb(session.tenantId);

  const [kr] = await db
    .select({ id: keyResults.id, nodeId: keyResults.nodeId, ownerId: portfolioNodes.ownerId })
    .from(keyResults)
    .innerJoin(portfolioNodes, and(
      eq(portfolioNodes.id, keyResults.nodeId),
      eq(portfolioNodes.status, 'active'),
    ))
    .where(eq(keyResults.id, id))
    .limit(1);

  if (!kr) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (kr.ownerId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  // Prevent deleting the last KR on a node (at least one is required by the data model)
  const countResult = await db
    .select({ n: count() })
    .from(keyResults)
    .where(eq(keyResults.nodeId, kr.nodeId));
  if ((countResult[0]?.n ?? 0) <= 1) {
    return NextResponse.json({ error: 'CONSTRAINT', message: 'A node must have at least one key result.' }, { status: 422 });
  }

  await db.delete(keyResults).where(eq(keyResults.id, id));
  return NextResponse.json({ ok: true });
}
