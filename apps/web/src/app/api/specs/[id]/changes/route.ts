import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, changePackages, changePackageLayers, keyResults, specs } from '@crucible/db';
import { eq, desc } from 'drizzle-orm';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ id: specs.id }).from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const packages = await db
    .select()
    .from(changePackages)
    .where(eq(changePackages.specId, specId))
    .orderBy(desc(changePackages.createdAt));

  const krIds = [...new Set(packages.map(p => p.linkedKrId).filter(Boolean))] as string[];
  const krs = krIds.length === 0 ? [] : await db
    .select({ id: keyResults.id, name: keyResults.name })
    .from(keyResults);

  const krMap = Object.fromEntries(krs.map(k => [k.id, k.name]));

  return NextResponse.json(packages.map(p => ({
    ...p,
    linkedKrName: p.linkedKrId ? (krMap[p.linkedKrId] ?? null) : null,
  })));
}

const CreateSchema = z.object({
  type: z.enum(['feature', 'tech_debt', 'hygiene']),
  title: z.string().min(3).max(200),
  rationale: z.string().max(2000).default(''),
  linkedKrId: z.string().optional(),
  qualityDimension: z.enum(['performance', 'security', 'reliability', 'maintainability', 'ux']).optional(),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;

  const body = CreateSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: 'INVALID', detail: body.error.flatten() }, { status: 400 });

  const db = getTenantDb(session.tenantId);
  const [spec] = await db.select({ id: specs.id }).from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const id = `cp-${randomUUID()}`;
  const now = new Date();

  await db.insert(changePackages).values({
    id, specId, type: body.data.type, title: body.data.title,
    rationale: body.data.rationale, linkedKrId: body.data.linkedKrId ?? null,
    qualityDimension: body.data.qualityDimension ?? null,
    status: 'analysis', createdById: session.userId, createdAt: now, updatedAt: now,
  });

  return NextResponse.json({ id }, { status: 201 });
}
