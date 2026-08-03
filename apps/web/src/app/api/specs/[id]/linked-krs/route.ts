/**
 * GET  /api/specs/[id]/linked-krs — returns domain KRs + which ones are linked to this spec
 * PUT  /api/specs/[id]/linked-krs — sets the linked KR IDs for this spec
 * POST /api/specs/[id]/linked-krs — creates a new KR on the domain and links it
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, specs, keyResults, portfolioNodes } from '@crucible/db';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

async function getSpecAndDb(specId: string, tenantId: string, userId: string, role: string) {
  const db = getTenantDb(tenantId);
  const [spec] = await db
    .select({ id: specs.id, authorId: specs.authorId, domainStrategyObjectId: specs.domainStrategyObjectId, linkedKrIds: specs.linkedKrIds })
    .from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return { db, spec: null, error: NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 }) };
  if (spec.authorId !== userId && role !== 'admin') return { db, spec: null, error: NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 }) };
  return { db, spec, error: null };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const { db, spec, error } = await getSpecAndDb(specId, session.tenantId, session.userId, session.role);
  if (error) return error;

  const [domainKrs, domainNode] = await Promise.all([
    db.select({ id: keyResults.id, name: keyResults.name, target: keyResults.target, current: keyResults.current, unit: keyResults.unit, baselineSource: keyResults.baselineSource, baselineMeasuredAt: keyResults.baselineMeasuredAt, baselineConfidence: keyResults.baselineConfidence })
      .from(keyResults).where(eq(keyResults.nodeId, spec!.domainStrategyObjectId)),
    db.select({ id: portfolioNodes.id, name: portfolioNodes.name })
      .from(portfolioNodes).where(eq(portfolioNodes.id, spec!.domainStrategyObjectId)).limit(1).then(r => r[0] ?? null),
  ]);

  const linkedIds: string[] = Array.isArray(spec!.linkedKrIds) ? spec!.linkedKrIds : [];

  return NextResponse.json({
    domain: domainNode,
    keyResults: domainKrs.map(kr => ({ ...kr, linked: linkedIds.includes(kr.id) })),
    linkedKrIds: linkedIds,
  });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const { db, spec, error } = await getSpecAndDb(specId, session.tenantId, session.userId, session.role);
  if (error) return error;

  const body = z.object({ linkedKrIds: z.array(z.string()) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'INVALID' }, { status: 400 });

  await db.update(specs).set({ linkedKrIds: body.data.linkedKrIds, updatedAt: new Date() }).where(eq(specs.id, specId));
  return NextResponse.json({ ok: true, linkedKrIds: body.data.linkedKrIds });
}

const CreateKrSchema = z.object({
  name: z.string().min(3).max(200),
  target: z.number().positive(),
  unit: z.string().min(1).max(50),
  current: z.number().default(0),
  baselineSource: z.string().min(1).max(500).optional(),
  baselineMeasuredAt: z.string().datetime().optional(),
  baselineConfidence: z.enum(['high', 'medium', 'low']).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const { db, spec, error } = await getSpecAndDb(specId, session.tenantId, session.userId, session.role);
  if (error) return error;

  const body = CreateKrSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'INVALID', details: body.error.flatten().fieldErrors }, { status: 400 });

  const now = new Date();
  const krId = randomUUID();
  await db.insert(keyResults).values({
    id: krId,
    nodeId: spec!.domainStrategyObjectId,
    name: body.data.name,
    target: body.data.target,
    current: body.data.current,
    unit: body.data.unit,
    baselineSource: body.data.baselineSource ?? null,
    baselineMeasuredAt: body.data.baselineMeasuredAt ? new Date(body.data.baselineMeasuredAt) : null,
    baselineConfidence: body.data.baselineConfidence ?? null,
    createdAt: now,
    updatedAt: now,
  });

  // Auto-link the new KR to this spec
  const currentLinked: string[] = Array.isArray(spec!.linkedKrIds) ? spec!.linkedKrIds : [];
  const newLinked = [...new Set([...currentLinked, krId])];
  await db.update(specs).set({ linkedKrIds: newLinked, updatedAt: now }).where(eq(specs.id, specId));

  return NextResponse.json({ ok: true, krId, linkedKrIds: newLinked });
}
