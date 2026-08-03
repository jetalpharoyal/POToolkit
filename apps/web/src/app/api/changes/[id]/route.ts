import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, changePackages, changePackageLayers, keyResults, specs } from '@crucible/db';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  const { id } = await params;
  const db = getTenantDb(session.tenantId);

  const [pkg] = await db.select().from(changePackages).where(eq(changePackages.id, id)).limit(1);
  if (!pkg) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const [spec] = await db.select({ authorId: specs.authorId }).from(specs).where(eq(specs.id, pkg.specId)).limit(1);
  if (!spec || (spec.authorId !== session.userId && session.role !== 'admin')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const [layers, kr] = await Promise.all([
    db.select().from(changePackageLayers).where(eq(changePackageLayers.packageId, id)),
    pkg.linkedKrId
      ? db.select({ id: keyResults.id, name: keyResults.name }).from(keyResults).where(eq(keyResults.id, pkg.linkedKrId)).limit(1)
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    ...pkg,
    linkedKrName: (kr as { id: string; name: string }[])[0]?.name ?? null,
    layers: Object.fromEntries(layers.map(l => [l.layer, l.content])),
  });
}

const PatchSchema = z.object({
  title: z.string().min(3).max(200).optional(),
  rationale: z.string().max(2000).optional(),
  linkedKrId: z.string().nullable().optional(),
  qualityDimension: z.enum(['performance', 'security', 'reliability', 'maintainability', 'ux']).nullable().optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  const { id } = await params;

  const body = PatchSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: 'INVALID', detail: body.error.flatten() }, { status: 400 });

  const db = getTenantDb(session.tenantId);
  const [pkg] = await db.select({ id: changePackages.id, status: changePackages.status, specId: changePackages.specId }).from(changePackages).where(eq(changePackages.id, id)).limit(1);
  if (!pkg) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const [patchSpec] = await db.select({ authorId: specs.authorId }).from(specs).where(eq(specs.id, pkg.specId)).limit(1);
  if (!patchSpec || (patchSpec.authorId !== session.userId && session.role !== 'admin')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  if (pkg.status === 'merged') return NextResponse.json({ error: 'MERGED', message: 'Cannot edit a merged change package' }, { status: 409 });

  await db.update(changePackages).set({ ...body.data, updatedAt: new Date() }).where(eq(changePackages.id, id));
  return NextResponse.json({ ok: true });
}
