import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, teams, teamMembers, modules, specModuleAssignments, specs, portfolioNodes, users } from '@crucible/db';
import { eq, and, inArray } from 'drizzle-orm';
import { z } from 'zod';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  const { id } = await params;
  const db = getTenantDb(session.tenantId);

  const [team] = await db.select().from(teams).where(eq(teams.id, id)).limit(1);
  if (!team) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const [memberRows, teamModules, allNodes] = await Promise.all([
    db.select({
      id: teamMembers.id,
      userId: teamMembers.userId,
      role: teamMembers.role,
      createdAt: teamMembers.createdAt,
      userName: users.name,
      userEmail: users.email,
      userSystemRole: users.role,
    }).from(teamMembers)
      .leftJoin(users, eq(users.workosUserId, teamMembers.userId))
      .where(eq(teamMembers.teamId, id)),
    db.select({ id: modules.id, name: modules.name, description: modules.description, domainNodeId: modules.domainNodeId, status: modules.status })
      .from(modules).where(and(eq(modules.teamId, id), eq(modules.status, 'active'))),
    db.select({ id: portfolioNodes.id, name: portfolioNodes.name, parentNodeId: portfolioNodes.parentNodeId }).from(portfolioNodes),
  ]);

  const nodeMap = Object.fromEntries(allNodes.map(n => [n.id, n]));

  const moduleIds = teamModules.map(m => m.id);
  const specAssignments = moduleIds.length === 0 ? [] : await db
    .select({ moduleId: specModuleAssignments.moduleId, specId: specModuleAssignments.specId, role: specModuleAssignments.role, specName: specs.name, specPhase: specs.phase, specStatus: specs.status })
    .from(specModuleAssignments)
    .innerJoin(specs, eq(specs.id, specModuleAssignments.specId))
    .where(inArray(specModuleAssignments.moduleId, moduleIds));

  const specsByModule = specAssignments.reduce<Record<string, typeof specAssignments>>((acc, s) => {
    (acc[s.moduleId] ??= []).push(s);
    return acc;
  }, {});

  const members = memberRows.map(m => ({
    id: m.id,
    userId: m.userId,
    role: m.role,
    createdAt: m.createdAt,
    name: m.userName ?? m.userId,
    email: m.userEmail ?? '',
    systemRole: m.userSystemRole ?? 'author',
  }));

  const enrichedModules = teamModules.map(m => {
    const domain = nodeMap[m.domainNodeId];
    const product = domain?.parentNodeId ? nodeMap[domain.parentNodeId] : undefined;
    return {
      ...m,
      domainName: domain?.name ?? m.domainNodeId,
      productName: product?.name ?? '',
      productId: product?.id ?? '',
      specs: specsByModule[m.id] ?? [],
    };
  });

  return NextResponse.json({ ...team, members, modules: enrichedModules });
}

const PatchSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });

  const { id } = await params;
  const body = PatchSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: 'INVALID', detail: body.error.flatten() }, { status: 400 });

  const db = getTenantDb(session.tenantId);
  const [existing] = await db.select({ id: teams.id }).from(teams).where(eq(teams.id, id)).limit(1);
  if (!existing) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  await db.update(teams).set({ ...body.data, updatedAt: new Date() }).where(eq(teams.id, id));
  return NextResponse.json({ ok: true });
}
