/**
 * GET  /api/specs/[id]/collaborators — list the spec author + collaborators
 * POST /api/specs/[id]/collaborators — add a collaborator (manage: author/admin only)
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { getTenantDb, specs, specCollaborators, users, auditLog } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

const AddSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(['editor', 'commenter']),
});

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ authorId: specs.authorId })
    .from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const access = await resolveSpecAccess(db, { id: specId, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'read')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const [[author], collaborators] = await Promise.all([
    db.select({ userId: users.id, name: users.name, email: users.email })
      .from(users).where(eq(users.id, spec.authorId)).limit(1),
    db.select({
      userId: specCollaborators.userId,
      name: users.name,
      email: users.email,
      role: specCollaborators.role,
      createdAt: specCollaborators.createdAt,
    })
      .from(specCollaborators)
      .innerJoin(users, eq(users.id, specCollaborators.userId))
      .where(eq(specCollaborators.specId, specId)),
  ]);

  return NextResponse.json({ author: author ?? null, collaborators });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ authorId: specs.authorId })
    .from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const access = await resolveSpecAccess(db, { id: specId, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'manage')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const body = AddSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', details: body.error.flatten().fieldErrors }, { status: 400 });
  }

  const { userId, role } = body.data;

  const [member] = await db.select({ id: users.id }).from(users)
    .where(and(eq(users.id, userId), eq(users.status, 'active'))).limit(1);
  if (!member) return NextResponse.json({ error: 'NOT_FOUND', message: 'Not an active member of this workspace' }, { status: 404 });

  if (userId === spec.authorId) {
    return NextResponse.json({ error: 'AUTHOR_CANT_BE_COLLABORATOR' }, { status: 400 });
  }

  const [existing] = await db.select({ id: specCollaborators.id }).from(specCollaborators)
    .where(and(eq(specCollaborators.specId, specId), eq(specCollaborators.userId, userId))).limit(1);
  if (existing) return NextResponse.json({ error: 'ALREADY_COLLABORATOR' }, { status: 409 });

  const [row] = await db.insert(specCollaborators).values({
    id: randomUUID(),
    specId,
    userId,
    role,
    addedBy: session.userId,
    createdAt: new Date(),
  }).returning();

  // Audit — best-effort, never block the add
  try {
    await db.insert(auditLog).values({
      id: randomUUID(),
      actorId: session.userId,
      actorType: 'user',
      action: 'collaborator_added',
      resourceType: 'spec',
      resourceId: specId,
      ipAddress: request.headers.get('x-forwarded-for'),
      userAgent: request.headers.get('user-agent'),
    });
  } catch (err) {
    console.warn('audit log write failed:', String(err));
  }

  return NextResponse.json({ collaborator: row }, { status: 201 });
}
