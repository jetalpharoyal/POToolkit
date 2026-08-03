import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, specModuleAssignments, modules, teams, specs } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ authorId: specs.authorId }).from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (spec.authorId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const rows = await db
    .select({
      id: specModuleAssignments.id,
      role: specModuleAssignments.role,
      moduleId: modules.id,
      moduleName: modules.name,
      teamId: teams.id,
      teamName: teams.name,
    })
    .from(specModuleAssignments)
    .innerJoin(modules, eq(modules.id, specModuleAssignments.moduleId))
    .innerJoin(teams, eq(teams.id, modules.teamId))
    .where(eq(specModuleAssignments.specId, specId));

  return NextResponse.json(rows);
}

const AssignSchema = z.object({
  moduleId: z.string().min(1),
  role: z.enum(['owner', 'contributor']).default('contributor'),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;

  const body = AssignSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: 'INVALID', detail: body.error.flatten() }, { status: 400 });

  const db = getTenantDb(session.tenantId);
  const [spec] = await db.select({ authorId: specs.authorId }).from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (spec.authorId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  await db.insert(specModuleAssignments).values({
    id: `sma-${specId}-${body.data.moduleId}`,
    specId, moduleId: body.data.moduleId, role: body.data.role, createdAt: new Date(),
  }).onConflictDoUpdate({ target: [specModuleAssignments.specId, specModuleAssignments.moduleId], set: { role: body.data.role } });

  return NextResponse.json({ ok: true }, { status: 201 });
}

const DeleteSchema = z.object({ moduleId: z.string().min(1) });

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const body = DeleteSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'INVALID', detail: body.error.flatten() }, { status: 400 });
  const { moduleId } = body.data;

  const db = getTenantDb(session.tenantId);
  const [spec] = await db.select({ authorId: specs.authorId }).from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (spec.authorId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  await db.delete(specModuleAssignments).where(
    and(eq(specModuleAssignments.specId, specId), eq(specModuleAssignments.moduleId, moduleId))
  );
  return NextResponse.json({ ok: true });
}
