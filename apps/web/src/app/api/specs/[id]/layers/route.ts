/**
 * GET   /api/specs/[id]/layers — returns all spec layers for the latest
 *       published (or draft) spec version. Used by the published spec viewer.
 * PATCH /api/specs/[id]/layers — shallow-merges a manual edit into one
 *       layer's content on the draft version (e.g. a Tech Lead adding
 *       technicalNotes to L3 without re-running synthesis).
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { isAuthorizedTechLead } from '@/lib/auth/isAuthorizedTechLead';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { getTenantDb, specs, specVersions, specLayers, foundationInputs } from '@crucible/db';
import { eq, and, desc } from 'drizzle-orm';
import { z } from 'zod';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ id: specs.id, phase: specs.phase, playbook: specs.playbook, name: specs.name, authorId: specs.authorId })
    .from(specs).where(eq(specs.id, specId)).limit(1);

  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  // Prefer published version, fall back to latest draft
  const [version] = await db.select({ id: specVersions.id, versionNumber: specVersions.versionNumber, status: specVersions.status, publishedAt: specVersions.publishedAt, foundationContentHash: specVersions.foundationContentHash })
    .from(specVersions)
    .where(eq(specVersions.specId, specId))
    .orderBy(desc(specVersions.versionNumber))
    .limit(1);

  if (!version) {
    return NextResponse.json({ error: 'NOT_FOUND', message: 'No spec version found. Run synthesis first.' }, { status: 404 });
  }

  // Draft layers are readable only by the spec author, an admin, or a collaborator.
  // Published layers are visible to all tenant users (used by MCP consumers and reviewers).
  if (version.status === 'draft') {
    const access = await resolveSpecAccess(db, spec, session);
    if (!hasCapability(access, 'read')) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
    }
  }

  const layers = await db.select({ layer: specLayers.layer, content: specLayers.content, schemaVersion: specLayers.schemaVersion })
    .from(specLayers).where(eq(specLayers.specVersionId, version.id));

  // Detect foundation drift: compare hash at synthesis time vs current hash
  let foundationChanged = false;
  if (version.status === 'draft' && version.foundationContentHash !== null) {
    const [fi] = await db.select({ contentHash: foundationInputs.contentHash })
      .from(foundationInputs).where(eq(foundationInputs.specId, specId)).limit(1);
    foundationChanged = !!fi && fi.contentHash !== version.foundationContentHash;
  }

  return NextResponse.json({
    spec,
    version: { id: version.id, versionNumber: version.versionNumber, status: version.status, publishedAt: version.publishedAt, foundationChanged },
    layers: Object.fromEntries(layers.map(l => [l.layer, l.content])),
  });
}

const PatchSchema = z.object({
  layer: z.enum(['L1', 'L2', 'L3', 'L4', 'L5']),
  patch: z.record(z.unknown()),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;

  const body = PatchSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', detail: body.error.flatten() }, { status: 400 });
  }

  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ authorId: specs.authorId }).from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const access = await resolveSpecAccess(db, { id: specId, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'edit') && !(await isAuthorizedTechLead(session, specId))) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const [version] = await db.select({ id: specVersions.id, status: specVersions.status })
    .from(specVersions)
    .where(eq(specVersions.specId, specId))
    .orderBy(desc(specVersions.versionNumber))
    .limit(1);
  if (!version) {
    return NextResponse.json({ error: 'NOT_FOUND', message: 'No spec version found. Run synthesis first.' }, { status: 404 });
  }
  if (version.status !== 'draft') {
    return NextResponse.json({ error: 'NOT_EDITABLE', message: 'Layer content can only be edited on a draft version' }, { status: 409 });
  }

  const [layerRow] = await db.select({ id: specLayers.id, content: specLayers.content })
    .from(specLayers)
    .where(and(eq(specLayers.specVersionId, version.id), eq(specLayers.layer, body.data.layer)))
    .limit(1);
  if (!layerRow) return NextResponse.json({ error: 'NOT_FOUND', message: 'Layer not found on this version' }, { status: 404 });

  const mergedContent = { ...(layerRow.content as Record<string, unknown>), ...body.data.patch };
  await db.update(specLayers).set({ content: mergedContent }).where(eq(specLayers.id, layerRow.id));

  return NextResponse.json({ ok: true });
}
