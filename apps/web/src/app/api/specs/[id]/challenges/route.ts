/**
 * GET  /api/specs/[id]/challenges — list all challenges for a spec
 * POST /api/specs/[id]/challenges — create an author-raised challenge
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { getTenantDb, challenges, specs } from '@crucible/db';
import { eq, desc } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

const CreateSchema = z.object({
  type: z.enum(['assumption', 'design_risk', 'security', 'regulatory', 'technical', 'market']),
  severity: z.enum(['critical', 'high', 'medium', 'low']).default('medium'),
  title: z.string().min(3).max(200),
  description: z.string().min(10).max(2000),
  suggestion: z.string().max(1000).optional(),
  isBlocking: z.boolean().default(false),
  expiresAt: z.string().datetime().optional(),
});

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ authorId: specs.authorId, status: specs.status })
    .from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (spec.status !== 'published') {
    const access = await resolveSpecAccess(db, { id: specId, authorId: spec.authorId }, session);
    if (!hasCapability(access, 'read')) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
    }
  }

  const rows = await db
    .select()
    .from(challenges)
    .where(eq(challenges.specId, specId))
    .orderBy(desc(challenges.createdAt));

  return NextResponse.json({ challenges: rows });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ authorId: specs.authorId, phase: specs.phase })
    .from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  // Raising a challenge is a comment-level action — collaborators may do it.
  const access = await resolveSpecAccess(db, { id: specId, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'comment')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const body = CreateSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', details: body.error.flatten().fieldErrors }, { status: 400 });
  }

  const { type, severity, title, description, suggestion, isBlocking, expiresAt } = body.data;

  const [row] = await db.insert(challenges).values({
    id: randomUUID(),
    specId,
    source: 'author',
    type,
    severity,
    phase: spec.phase,
    title,
    description,
    suggestion: suggestion ?? null,
    isBlocking,
    expiresAt: expiresAt ? new Date(expiresAt) : null,
    createdAt: new Date(),
    updatedAt: new Date(),
  }).returning();

  return NextResponse.json({ challenge: row }, { status: 201 });
}
