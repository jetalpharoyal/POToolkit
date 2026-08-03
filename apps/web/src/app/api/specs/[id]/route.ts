/**
 * GET  /api/specs/[id]  — fetch spec metadata + latest version summary
 * PATCH /api/specs/[id] — rename a spec (author/admin only)
 * DELETE /api/specs/[id] — archive a spec (author/admin only, soft-delete)
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { getTenantDb, specs, specVersions } from '@crucible/db';
import { eq, and, desc, ne } from 'drizzle-orm';
import { z } from 'zod';

const SPEC_PHASES = ['idea_capture', 'foundation_input', 'framing', 'journey', 'process', 'data', 'edge_cases', 'nfr', 'regulatory', 'red_team', 'synthesis', 'published'] as const;

const PatchSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  phase: z.enum(SPEC_PHASES).optional(),
}).refine((d) => d.name !== undefined || d.phase !== undefined, {
  message: 'At least one field required',
});

async function resolveSpec(specId: string, tenantId: string) {
  const db = getTenantDb(tenantId);
  const [spec] = await db
    .select({
      id: specs.id,
      name: specs.name,
      phase: specs.phase,
      status: specs.status,
      playbook: specs.playbook,
      authorId: specs.authorId,
      domainStrategyObjectId: specs.domainStrategyObjectId,
      ideaDescription: specs.ideaDescription,
      createdAt: specs.createdAt,
      updatedAt: specs.updatedAt,
    })
    .from(specs)
    // Archived specs are hidden; active AND published specs resolve here —
    // the visibility check below decides who may read non-published ones.
    .where(and(eq(specs.id, specId), ne(specs.status, 'archived')))
    .limit(1);
  return { db, spec };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const { db, spec } = await resolveSpec(specId, session.tenantId);

  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  // Draft/session-phase specs are visible only to the author, admins, and
  // collaborators. Published specs are visible to all tenant users.
  if (spec.status !== 'published') {
    const access = await resolveSpecAccess(db, spec, session);
    if (!hasCapability(access, 'read')) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
    }
  }

  const [latestVersion] = await db
    .select({
      id: specVersions.id,
      versionNumber: specVersions.versionNumber,
      status: specVersions.status,
      redTeamPassed: specVersions.redTeamPassed,
      publishedAt: specVersions.publishedAt,
    })
    .from(specVersions)
    .where(eq(specVersions.specId, specId))
    .orderBy(desc(specVersions.versionNumber))
    .limit(1);

  return NextResponse.json({ ...spec, latestVersion: latestVersion ?? null });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const { db, spec } = await resolveSpec(specId, session.tenantId);

  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (spec.authorId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (parsed.data.phase !== undefined && spec.phase !== 'idea_capture' && session.role !== 'admin') {
    return NextResponse.json({ error: 'INVALID_PHASE_TRANSITION' }, { status: 409 });
  }

  await db.update(specs)
    .set({
      ...(parsed.data.name !== undefined && { name: parsed.data.name }),
      ...(parsed.data.phase !== undefined && { phase: parsed.data.phase }),
      updatedAt: new Date(),
    })
    .where(eq(specs.id, specId));

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const { db, spec } = await resolveSpec(specId, session.tenantId);

  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (spec.authorId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  if (spec.status === 'published') {
    return NextResponse.json(
      { error: 'FORBIDDEN', message: 'Published specs cannot be archived. Contact your admin.' },
      { status: 409 }
    );
  }

  await db.update(specs)
    .set({ status: 'archived', updatedAt: new Date() })
    .where(eq(specs.id, specId));

  return NextResponse.json({ ok: true });
}
