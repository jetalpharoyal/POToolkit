import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, modules, teams, specModuleAssignments } from '@crucible/db';
import { eq, count, and } from 'drizzle-orm';
import { z } from 'zod';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);
  const domainNodeId = req.nextUrl.searchParams.get('domainNodeId');

  const rows = await db.select({
    id: modules.id,
    name: modules.name,
    description: modules.description,
    domainNodeId: modules.domainNodeId,
    teamId: modules.teamId,
    status: modules.status,
    createdAt: modules.createdAt,
  }).from(modules).where(
    domainNodeId
      ? and(eq(modules.domainNodeId, domainNodeId), eq(modules.status, 'active'))
      : eq(modules.status, 'active')
  );

  const [teamRows, specCounts] = await Promise.all([
    db.select({ id: teams.id, name: teams.name }).from(teams),
    db.select({ moduleId: specModuleAssignments.moduleId, count: count() })
      .from(specModuleAssignments).groupBy(specModuleAssignments.moduleId),
  ]);

  const teamMap = Object.fromEntries(teamRows.map(t => [t.id, t.name]));
  const specMap = Object.fromEntries(specCounts.map(r => [r.moduleId, r.count]));

  return NextResponse.json(rows.map(m => ({
    ...m,
    teamName: teamMap[m.teamId] ?? null,
    specCount: specMap[m.id] ?? 0,
  })));
}

const CreateSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).default(''),
  domainNodeId: z.string().min(1),
  teamId: z.string().min(1),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });

  const body = CreateSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: 'INVALID', detail: body.error.flatten() }, { status: 400 });

  const db = getTenantDb(session.tenantId);
  const [team] = await db.select({ id: teams.id }).from(teams).where(eq(teams.id, body.data.teamId)).limit(1);
  if (!team) return NextResponse.json({ error: 'NOT_FOUND', message: 'Team not found' }, { status: 404 });

  const id = `mod-${randomUUID()}`;
  const now = new Date();

  await db.insert(modules).values({
    id, name: body.data.name, description: body.data.description,
    domainNodeId: body.data.domainNodeId, teamId: body.data.teamId,
    status: 'active', createdAt: now, updatedAt: now,
  });

  return NextResponse.json({ id }, { status: 201 });
}
