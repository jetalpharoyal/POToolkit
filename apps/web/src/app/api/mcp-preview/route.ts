import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, globalDb, specs, specVersions, specLayers, mcpApiKeys } from '@crucible/db';
import { eq, and } from 'drizzle-orm';

export async function GET(): Promise<NextResponse> {
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);

  const publishedVersions = await db
    .select({
      versionId: specVersions.id,
      specId: specs.id,
      specName: specs.name,
      versionNumber: specVersions.versionNumber,
      publishedAt: specVersions.publishedAt,
    })
    .from(specVersions)
    .innerJoin(specs, eq(specVersions.specId, specs.id))
    .where(eq(specVersions.status, 'published'));

  const publishedSpecs = await Promise.all(
    publishedVersions.map(async v => {
      const layers = await db
        .select({ layer: specLayers.layer })
        .from(specLayers)
        .where(eq(specLayers.specVersionId, v.versionId));
      return {
        id: v.specId,
        name: v.specName,
        publishedAt: v.publishedAt?.toISOString() ?? '',
        versionNumber: v.versionNumber,
        layerKeys: layers.map(l => l.layer),
      };
    })
  );

  const apiKeys = await globalDb
    .select({ id: mcpApiKeys.id })
    .from(mcpApiKeys)
    .where(and(eq(mcpApiKeys.tenantId, session.tenantId), eq(mcpApiKeys.isActive, true)));

  return NextResponse.json({
    publishedSpecs,
    engineUrl: process.env['ENGINE_URL'] ?? 'http://localhost:3001',
    hasApiKey: apiKeys.length > 0,
  });
}
