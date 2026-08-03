import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, changePackages, changePackageLayers, specVersions, specLayers } from '@crucible/db';
import { eq, desc } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';

type SpecLayer = 'L1' | 'L2' | 'L3' | 'L4' | 'L5';
const VALID_LAYERS = new Set<string>(['L1', 'L2', 'L3', 'L4', 'L5']);

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });

  const { id: packageId } = await params;
  const db = getTenantDb(session.tenantId);

  const [pkg] = await db.select().from(changePackages).where(eq(changePackages.id, packageId)).limit(1);
  if (!pkg) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (pkg.status === 'merged') return NextResponse.json({ error: 'ALREADY_MERGED' }, { status: 409 });
  if (pkg.status !== 'building' && pkg.status !== 'in_keel') {
    return NextResponse.json({ error: 'NOT_READY', message: 'Package must be in building or in_keel status to merge' }, { status: 422 });
  }

  const [latestVersion] = await db
    .select()
    .from(specVersions)
    .where(eq(specVersions.specId, pkg.specId))
    .orderBy(desc(specVersions.versionNumber))
    .limit(1);

  if (!latestVersion) return NextResponse.json({ error: 'NO_VERSION', message: 'No spec version found to merge into' }, { status: 422 });

  const [currentLayers, deltaLayers] = await Promise.all([
    db.select().from(specLayers).where(eq(specLayers.specVersionId, latestVersion.id)),
    db.select().from(changePackageLayers).where(eq(changePackageLayers.packageId, packageId)),
  ]);

  const now = new Date();
  const newVersionId = `sv-${randomUUID()}`;

  const deltaByLayer = Object.fromEntries(deltaLayers.map(l => [l.layer, l]));

  // Build merged layer rows — only valid enum layers
  type LayerRow = { id: string; specVersionId: string; layer: SpecLayer; content: Record<string, unknown>; schemaVersion: number; createdAt: Date };
  const mergedLayers: LayerRow[] = [];

  for (const cl of currentLayers) {
    const delta = deltaByLayer[cl.layer];
    mergedLayers.push({
      id: `sl-${randomUUID()}`,
      specVersionId: newVersionId,
      layer: cl.layer,
      content: (delta?.content ?? cl.content) as Record<string, unknown>,
      schemaVersion: delta?.schemaVersion ?? cl.schemaVersion,
      createdAt: now,
    });
  }

  // Add delta layers for layers not in current version
  const existingLayerNames = new Set(currentLayers.map(l => l.layer as string));
  for (const delta of deltaLayers) {
    if (VALID_LAYERS.has(delta.layer) && !existingLayerNames.has(delta.layer)) {
      mergedLayers.push({
        id: `sl-${randomUUID()}`,
        specVersionId: newVersionId,
        layer: delta.layer as SpecLayer,
        content: delta.content as Record<string, unknown>,
        schemaVersion: delta.schemaVersion,
        createdAt: now,
      });
    }
  }

  await db.transaction(async (tx) => {
    await tx.insert(specVersions).values({
      id: newVersionId,
      specId: pkg.specId,
      versionNumber: latestVersion.versionNumber + 1,
      status: 'published',
      publishedAt: now,
      publishedBy: session.userId,
      createdAt: now,
      updatedAt: now,
    });

    if (mergedLayers.length > 0) {
      await tx.insert(specLayers).values(mergedLayers);
    }

    await tx.update(changePackages)
      .set({ status: 'merged', mergedAt: now, updatedAt: now })
      .where(eq(changePackages.id, packageId));
  });

  return NextResponse.json({ ok: true, newVersionId });
}
