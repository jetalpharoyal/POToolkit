import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, changePackages, changePackageLayers } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';

const VALID_LAYERS = ['L1', 'L2', 'L3', 'L4', 'L5'] as const;

const UpsertSchema = z.object({
  layer: z.enum(VALID_LAYERS),
  content: z.record(z.unknown()),
});

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: packageId } = await params;

  const body = UpsertSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: 'INVALID', detail: body.error.flatten() }, { status: 400 });

  const db = getTenantDb(session.tenantId);
  const [pkg] = await db.select({ status: changePackages.status }).from(changePackages).where(eq(changePackages.id, packageId)).limit(1);
  if (!pkg) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (pkg.status !== 'analysis' && pkg.status !== 'design') {
    return NextResponse.json({ error: 'NOT_EDITABLE', message: 'Layer content can only be edited in analysis or design phase' }, { status: 409 });
  }

  const now = new Date();
  const [existing] = await db.select({ id: changePackageLayers.id })
    .from(changePackageLayers)
    .where(and(eq(changePackageLayers.packageId, packageId), eq(changePackageLayers.layer, body.data.layer)))
    .limit(1);

  if (existing) {
    await db.update(changePackageLayers)
      .set({ content: body.data.content, updatedAt: now })
      .where(eq(changePackageLayers.id, existing.id));
  } else {
    await db.insert(changePackageLayers).values({
      id: `cpl-${randomUUID()}`, packageId, layer: body.data.layer,
      content: body.data.content, schemaVersion: 2, createdAt: now, updatedAt: now,
    });
  }

  return NextResponse.json({ ok: true });
}
