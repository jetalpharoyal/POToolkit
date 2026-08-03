import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createHash } from 'node:crypto';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { getTenantDb } from '@crucible/db';
import { foundationDimensions, foundationInputs, specs } from '@crucible/db';
import { eq, and, asc } from 'drizzle-orm';
import { z } from 'zod';

const Schema = z.object({ dimensionIndex: z.number().int().min(0).max(8), content: z.string(), confidencePct: z.number().int().min(0).max(100) });

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await params;
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ authorId: specs.authorId })
    .from(specs).where(eq(specs.id, id)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, { id, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'read')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const [fi] = await db.select({ id: foundationInputs.id })
    .from(foundationInputs).where(eq(foundationInputs.specId, id)).limit(1);
  if (!fi) return NextResponse.json({ dimensions: [] });

  const dims = await db.select({
    dimensionIndex: foundationDimensions.dimensionIndex,
    content: foundationDimensions.content,
    confidencePct: foundationDimensions.confidencePct,
    wordCount: foundationDimensions.wordCount,
  })
    .from(foundationDimensions)
    .where(eq(foundationDimensions.foundationInputId, fi.id))
    .orderBy(asc(foundationDimensions.dimensionIndex));

  return NextResponse.json({ dimensions: dims });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await params;
  const session = await requireAuth();
  const body = Schema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'VALIDATION_ERROR' }, { status: 400 });
  const db = getTenantDb(session.tenantId);

  // Access check: edit capability (author, admin, or editor collaborator) may write dimensions
  const [spec] = await db.select({ authorId: specs.authorId })
    .from(specs).where(eq(specs.id, id)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, { id, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'edit')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const [fi] = await db.select({ id: foundationInputs.id }).from(foundationInputs).where(eq(foundationInputs.specId, id)).limit(1);
  if (!fi) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const wc = body.data.content.trim().split(/\s+/).filter(Boolean).length;
  await db.update(foundationDimensions).set({ content: body.data.content, wordCount: wc, confidencePct: body.data.confidencePct, updatedAt: new Date() })
    .where(and(eq(foundationDimensions.foundationInputId, fi.id), eq(foundationDimensions.dimensionIndex, body.data.dimensionIndex)));

  // Recompute and store content hash after any dimension changes
  const allDims = await db.select({ content: foundationDimensions.content })
    .from(foundationDimensions)
    .where(eq(foundationDimensions.foundationInputId, fi.id))
    .orderBy(asc(foundationDimensions.dimensionIndex));
  const contentHash = createHash('sha256')
    .update(allDims.map(d => d.content ?? '').join('\0'))
    .digest('hex');
  await db.update(foundationInputs).set({ contentHash, updatedAt: new Date() }).where(eq(foundationInputs.id, fi.id));

  return NextResponse.json({ ok: true });
}
