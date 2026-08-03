import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, teams, teamMembers, modules, specModuleAssignments, portfolioNodes, users } from '@crucible/db';
import { eq, count } from 'drizzle-orm';

type EnrichedMember = { userId: string; name: string; email: string; role: string; systemRole: string };
type EnrichedModule = { id: string; name: string; domainId: string; domainName: string; productId: string; productName: string; specCount: number };
type EnrichedTeam = { id: string; name: string; description: string; members: EnrichedMember[]; modules: EnrichedModule[] };
type PersonEntry = { userId: string; name: string; email: string; systemRole: string; memberships: Array<{ teamId: string; teamName: string; role: string }>; straddling: boolean };

export type DeploymentData = { teams: EnrichedTeam[]; people: PersonEntry[] };

export async function GET(): Promise<NextResponse> {
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);

  const [allTeams, allMembers, allNodes, allModules, specCounts] = await Promise.all([
    db.select({ id: teams.id, name: teams.name, description: teams.description }).from(teams),
    db.select({
      teamId: teamMembers.teamId,
      userId: teamMembers.userId,
      role: teamMembers.role,
      userName: users.name,
      userEmail: users.email,
      userSystemRole: users.role,
    }).from(teamMembers).leftJoin(users, eq(users.workosUserId, teamMembers.userId)),
    db.select({ id: portfolioNodes.id, name: portfolioNodes.name, parentNodeId: portfolioNodes.parentNodeId }).from(portfolioNodes),
    db.select({ id: modules.id, name: modules.name, teamId: modules.teamId, domainNodeId: modules.domainNodeId }).from(modules).where(eq(modules.status, 'active')),
    db.select({ moduleId: specModuleAssignments.moduleId, cnt: count() }).from(specModuleAssignments).groupBy(specModuleAssignments.moduleId),
  ]);

  const nodeMap = Object.fromEntries(allNodes.map(n => [n.id, n]));
  const specCountMap = Object.fromEntries(specCounts.map(s => [s.moduleId, Number(s.cnt)]));

  const teamsMap = new Map<string, EnrichedTeam>(
    allTeams.map(t => [t.id, { id: t.id, name: t.name, description: t.description, members: [], modules: [] }])
  );

  for (const m of allMembers) {
    teamsMap.get(m.teamId)?.members.push({
      userId: m.userId,
      name: m.userName ?? m.userId,
      email: m.userEmail ?? '',
      role: m.role,
      systemRole: m.userSystemRole ?? 'author',
    });
  }

  for (const mod of allModules) {
    const domain = nodeMap[mod.domainNodeId];
    const product = domain?.parentNodeId ? nodeMap[domain.parentNodeId] : undefined;
    teamsMap.get(mod.teamId)?.modules.push({
      id: mod.id, name: mod.name,
      domainId: mod.domainNodeId,
      domainName: domain?.name ?? mod.domainNodeId,
      productId: product?.id ?? '',
      productName: product?.name ?? '',
      specCount: specCountMap[mod.id] ?? 0,
    });
  }

  const teamNameMap = Object.fromEntries(allTeams.map(t => [t.id, t.name]));
  const peopleMap = new Map<string, Omit<PersonEntry, 'straddling'> & { memberships: PersonEntry['memberships'] }>();

  for (const m of allMembers) {
    if (!peopleMap.has(m.userId)) {
      peopleMap.set(m.userId, {
        userId: m.userId,
        name: m.userName ?? m.userId,
        email: m.userEmail ?? '',
        systemRole: m.userSystemRole ?? 'author',
        memberships: [],
      });
    }
    peopleMap.get(m.userId)!.memberships.push({
      teamId: m.teamId,
      teamName: teamNameMap[m.teamId] ?? m.teamId,
      role: m.role,
    });
  }

  return NextResponse.json({
    teams: [...teamsMap.values()],
    people: [...peopleMap.values()].map(p => ({ ...p, straddling: p.memberships.length > 1 })),
  } satisfies DeploymentData);
}
