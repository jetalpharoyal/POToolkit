import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, keyResults, portfolioNodes } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

const CreateSchema = z.object({
  nodeId: z.string().min(1),
  name: z.string().min(1).max(100),
  target: z.number().positive(),
  unit: z.string().min(1).max(50),
  current: z.number().min(0).default(0),
  inverse: z.boolean().default(false),
  baselineSource: z.string().min(1).max(500).optional(),
  baselineMeasuredAt: z.string().datetime().optional(),
  baselineConfidence: z.enum(['high', 'medium', 'low']).optional(),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();

  const body = await request.json().catch(() => null);
  const parsed = CreateSchema.safeParse(body);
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
    .where(and(eq(portfolioNodes.id, parsed.data.nodeId), eq(portfolioNodes.status, 'active')))
    .limit(1);

  if (!node) {
    return NextResponse.json({ error: 'NOT_FOUND', message: 'Node not found' }, { status: 404 });
  }

  if (node.ownerId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const id = randomUUID();
  const now = new Date();

  await db.insert(keyResults).values({
    id,
    nodeId: parsed.data.nodeId,
    name: parsed.data.name,
    target: parsed.data.target,
    current: parsed.data.current,
    unit: parsed.data.unit,
    inverse: parsed.data.inverse,
    contributionWeightPct: 0,
    baselineSource: parsed.data.baselineSource ?? null,
    baselineMeasuredAt: parsed.data.baselineMeasuredAt ? new Date(parsed.data.baselineMeasuredAt) : null,
    baselineConfidence: parsed.data.baselineConfidence ?? null,
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({
    id,
    baselineSource: parsed.data.baselineSource ?? null,
    baselineMeasuredAt: parsed.data.baselineMeasuredAt ?? null,
    baselineConfidence: parsed.data.baselineConfidence ?? null,
  }, { status: 201 });
}
