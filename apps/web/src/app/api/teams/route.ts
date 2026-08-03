import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, teams, teamMembers, modules } from '@crucible/db';
import { eq, count, inArray } from 'drizzle-orm';
import { z } from 'zod';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);
  const mine = new URL(req.url).searchParams.get('mine') === 'true';

  // ?mine=true — only teams the current user belongs to
  let teamIds: string[] | null = null;
  if (mine) {
    const memberships = await db.select({ teamId: teamMembers.teamId }).from(teamMembers).where(eq(teamMembers.userId, session.userId));
    teamIds = memberships.map(m => m.teamId);
    if (teamIds.length === 0) return NextResponse.json([]);
  }

  const rows = await db.select({
    id: teams.id,
    name: teams.name,
    description: teams.description,
    createdAt: teams.createdAt,
  }).from(teams).where(teamIds ? inArray(teams.id, teamIds) : undefined);

  const [memberCounts, moduleCounts] = await Promise.all([
    db.select({ teamId: teamMembers.teamId, count: count() }).from(teamMembers).groupBy(teamMembers.teamId),
    db.select({ teamId: modules.teamId, count: count() }).from(modules).where(eq(modules.status, 'active')).groupBy(modules.teamId),
  ]);

  const memberMap = Object.fromEntries(memberCounts.map(r => [r.teamId, r.count]));
  const moduleMap = Object.fromEntries(moduleCounts.map(r => [r.teamId, r.count]));

  return NextResponse.json(rows.map(t => ({
    ...t,
    memberCount: memberMap[t.id] ?? 0,
    moduleCount: moduleMap[t.id] ?? 0,
  })));
}

const CreateSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).default(''),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });

  const body = CreateSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: 'INVALID', detail: body.error.flatten() }, { status: 400 });

  const db = getTenantDb(session.tenantId);
  const id = `team-${randomUUID()}`;
  const now = new Date();

  await db.insert(teams).values({ id, name: body.data.name, description: body.data.description, createdAt: now, updatedAt: now });
  await db.insert(teamMembers).values({ id: `tm-${randomUUID()}`, teamId: id, userId: session.userId, role: 'lead', createdAt: now });

  return NextResponse.json({ id }, { status: 201 });
}
