import {
  getTenantDb,
  specs, assumptions, portfolioNodes, keyResults,
  teamMembers, teams, modules, specModuleAssignments,
  changePackages, challengeLedger, smePacks,
} from '@crucible/db';
import { eq, and, lte, gt, isNull, inArray } from 'drizzle-orm';
import type { AuthSession } from '@crucible/types';
import type { Route } from 'next';
import { computeKrHealth } from './buildProductView';

export type DecisionItem = {
  id: string;
  type: 'sign_off_waiting' | 'feature_no_kr' | 'assumption_expiring' | 'challenge_waiting' | 'sme_pack_pending';
  priority: 'critical' | 'high' | 'medium';
  title: string;
  subtitle: string;
  href: Route;
  action: string;
};

export type KrHealthRow = {
  id: string; name: string; unit: string;
  current: number; target: number; healthPct: number;
  nodeId: string; nodeName: string;
};

export type TeamSpec = {
  id: string; name: string; phase: string; status: string;
  moduleId: string; moduleName: string; moduleRole: string;
  activeChangeCount: number; mergedChangeCount: number;
};

export type ModuleGroup = {
  moduleId: string; moduleName: string; role: string;
  published: TeamSpec[]; wip: TeamSpec[];
};

export type DashboardData = {
  teamContext: { teamId: string; teamName: string; role: string } | null;
  decisionItems: DecisionItem[];
  stats: { inBuild: number; inDesign: number; krsLagging: number; coverageGaps: number };
  changePipeline: Record<string, number>;
  krHealth: KrHealthRow[];
  moduleGroups: ModuleGroup[];
  generatedAt: string;
};

export async function getDashboardData(session: AuthSession): Promise<DashboardData> {
  const db = getTenantDb(session.tenantId);
  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 3_600_000);

  // ── Tier 1 (parallel — nothing depends on each other) ───────────────────
  const [userTeams, domainNodes, allSpecDomainIds] = await Promise.all([
    db.select({ teamId: teamMembers.teamId, teamName: teams.name, role: teamMembers.role })
      .from(teamMembers)
      .innerJoin(teams, eq(teams.id, teamMembers.teamId))
      .where(eq(teamMembers.userId, session.userId)),

    db.select({ id: portfolioNodes.id, name: portfolioNodes.name })
      .from(portfolioNodes)
      .where(and(eq(portfolioNodes.level, 'domain'), eq(portfolioNodes.status, 'active'))),

    // All domain IDs that have at least one active/published spec (for coverage gap)
    db.select({ domainStrategyObjectId: specs.domainStrategyObjectId })
      .from(specs)
      .where(inArray(specs.status, ['active', 'published'])),
  ]);

  const teamContext = userTeams.find(t => t.role === 'lead') ?? userTeams[0] ?? null;
  const teamIds = userTeams.map(t => t.teamId);
  const coveredDomainIds = new Set(allSpecDomainIds.map(s => s.domainStrategyObjectId));
  const coverageGaps = domainNodes.filter(n => !coveredDomainIds.has(n.id)).length;
  const nodeNameMap = Object.fromEntries(domainNodes.map(n => [n.id, n.name]));

  // ── Tier 2: modules + assignments in one join (needs teamIds) ───────────
  const modulesWithAssignments = teamIds.length === 0 ? [] : await db
    .select({
      moduleId: modules.id,
      moduleName: modules.name,
      moduleTeamId: modules.teamId,
      specId: specModuleAssignments.specId,
      assignmentRole: specModuleAssignments.role,
    })
    .from(modules)
    .leftJoin(specModuleAssignments, eq(specModuleAssignments.moduleId, modules.id))
    .where(and(inArray(modules.teamId, teamIds), eq(modules.status, 'active')));

  // Deduplicate modules from the joined result
  const teamModuleMap = new Map<string, { id: string; name: string; teamId: string }>();
  for (const row of modulesWithAssignments) {
    if (!teamModuleMap.has(row.moduleId)) {
      teamModuleMap.set(row.moduleId, { id: row.moduleId, name: row.moduleName, teamId: row.moduleTeamId });
    }
  }
  const teamModules = [...teamModuleMap.values()];

  // Build specId set and role maps from join rows
  const specIdSet = new Set<string>();
  const specModuleMap: Record<string, { moduleId: string; moduleName: string; role: string }> = {};
  const moduleRoleMap: Record<string, string> = {};
  for (const row of modulesWithAssignments) {
    if (!row.specId || !row.assignmentRole) continue;
    specIdSet.add(row.specId);
    const existing = specModuleMap[row.specId];
    if (!existing || row.assignmentRole === 'owner') {
      specModuleMap[row.specId] = { moduleId: row.moduleId, moduleName: row.moduleName, role: row.assignmentRole };
    }
    if (!moduleRoleMap[row.moduleId] || row.assignmentRole === 'owner') {
      moduleRoleMap[row.moduleId] = row.assignmentRole;
    }
  }
  const specIds = [...specIdSet];

  // ── Tier 3 (parallel — all need specIds or are independent) ────────────
  const [teamSpecRows, teamChangePkgs, krRows, expiringAssumptions, unansweredChallenges, pendingSmePacks] = await Promise.all([
    specIds.length === 0 ? Promise.resolve([]) : db
      .select({ id: specs.id, name: specs.name, phase: specs.phase, status: specs.status })
      .from(specs)
      .where(inArray(specs.id, specIds)),

    specIds.length === 0 ? Promise.resolve([]) : db
      .select({ id: changePackages.id, specId: changePackages.specId, type: changePackages.type, status: changePackages.status, title: changePackages.title, linkedKrId: changePackages.linkedKrId })
      .from(changePackages)
      .where(inArray(changePackages.specId, specIds)),

    // All KRs — we filter to linked ones in-memory after getting teamChangePkgs
    db.select({ id: keyResults.id, name: keyResults.name, unit: keyResults.unit, current: keyResults.current, target: keyResults.target, inverse: keyResults.inverse, nodeId: keyResults.nodeId })
      .from(keyResults),

    db.select({ id: assumptions.id, specId: assumptions.specId, text: assumptions.text, owner: assumptions.owner, expiresAt: assumptions.expiresAt })
      .from(assumptions)
      .where(and(eq(assumptions.status, 'open'), lte(assumptions.expiresAt, sevenDaysFromNow), gt(assumptions.expiresAt, now))),

    specIds.length === 0 ? Promise.resolve([]) : db
      .select({ id: challengeLedger.id, specId: challengeLedger.specId, phase: challengeLedger.phase, challengeText: challengeLedger.challengeText })
      .from(challengeLedger)
      .where(and(isNull(challengeLedger.response), inArray(challengeLedger.specId, specIds))),

    specIds.length === 0 ? Promise.resolve([]) : db
      .select({ id: smePacks.id, specId: smePacks.specId, assigneeName: smePacks.assigneeName })
      .from(smePacks)
      .where(and(eq(smePacks.status, 'sent'), inArray(smePacks.specId, specIds))),
  ]);

  // ── Derive pipeline + spec data ────────────────────────────────────────
  const pipelineStatuses = ['analysis', 'design', 'sign_off', 'in_keel', 'building', 'merged'] as const;
  const changePipeline: Record<string, number> = Object.fromEntries(pipelineStatuses.map(s => [s, 0]));
  const changeCountBySpec: Record<string, { active: number; merged: number }> = {};
  for (const p of teamChangePkgs) {
    changePipeline[p.status] = (changePipeline[p.status] ?? 0) + 1;
    const entry = changeCountBySpec[p.specId] ?? { active: 0, merged: 0 };
    if (p.status === 'merged') entry.merged++; else entry.active++;
    changeCountBySpec[p.specId] = entry;
  }

  const teamSpecs: TeamSpec[] = (teamSpecRows as Array<{ id: string; name: string; phase: string; status: string }>).map(s => ({
    id: s.id, name: s.name, phase: s.phase, status: s.status,
    moduleId: specModuleMap[s.id]?.moduleId ?? '',
    moduleName: specModuleMap[s.id]?.moduleName ?? '',
    moduleRole: specModuleMap[s.id]?.role ?? 'contributor',
    activeChangeCount: changeCountBySpec[s.id]?.active ?? 0,
    mergedChangeCount: changeCountBySpec[s.id]?.merged ?? 0,
  }));

  const moduleGroupMap = new Map<string, ModuleGroup>();
  for (const mod of teamModules) {
    moduleGroupMap.set(mod.id, { moduleId: mod.id, moduleName: mod.name, role: moduleRoleMap[mod.id] ?? 'contributor', published: [], wip: [] });
  }
  for (const spec of teamSpecs) {
    const group = moduleGroupMap.get(spec.moduleId);
    if (!group) continue;
    if (spec.phase === 'published') group.published.push(spec); else group.wip.push(spec);
  }
  const moduleGroups = [...moduleGroupMap.values()].filter(g => g.published.length + g.wip.length > 0);

  // ── KR health — filter to linked KRs if available, else show all ───────
  const linkedKrIds = new Set(
    teamChangePkgs.map(p => p.linkedKrId).filter((id): id is string => !!id)
  );
  const filteredKrs = linkedKrIds.size > 0
    ? krRows.filter(kr => linkedKrIds.has(kr.id))
    : krRows;

  const krHealth: KrHealthRow[] = filteredKrs.map(kr => ({
    id: kr.id, name: kr.name, unit: kr.unit ?? '',
    current: kr.current ?? 0, target: kr.target ?? 0,
    healthPct: computeKrHealth(kr.current ?? 0, kr.target ?? 0, kr.inverse ?? false),
    nodeId: kr.nodeId, nodeName: nodeNameMap[kr.nodeId] ?? '',
  })).sort((a, b) => a.healthPct - b.healthPct);

  const krsLagging = krHealth.filter(k => k.healthPct < 50).length;

  // ── Stats ──────────────────────────────────────────────────────────────
  const inBuild = (changePipeline['in_keel'] ?? 0) + (changePipeline['building'] ?? 0);
  const inDesign = (changePipeline['analysis'] ?? 0) + (changePipeline['design'] ?? 0);

  // ── Decision inbox ─────────────────────────────────────────────────────
  const signOffPkgs = teamChangePkgs.filter(p => p.status === 'sign_off');
  const blockedFeatures = teamChangePkgs.filter(p => p.status === 'analysis' && p.type === 'feature' && !p.linkedKrId);

  const decisionItems: DecisionItem[] = [
    ...signOffPkgs.map(p => ({
      id: p.id, type: 'sign_off_waiting' as const, priority: 'critical' as const,
      title: `"${p.title}" is awaiting sign-off`,
      subtitle: 'Approve the delta layers and push to Keel to unblock delivery',
      href: `/specs/${p.specId}/changes/${p.id}` as Route,
      action: 'Review & approve →',
    })),
    ...expiringAssumptions.map(a => ({
      id: a.id, type: 'assumption_expiring' as const, priority: 'high' as const,
      title: `Assumption expires ${a.expiresAt ? new Date(a.expiresAt).toLocaleDateString() : 'soon'} — owner: ${a.owner}`,
      subtitle: a.text.substring(0, 100) + (a.text.length > 100 ? '…' : ''),
      href: `/specs/${a.specId}/session` as Route,
      action: 'Validate →',
    })),
    ...blockedFeatures.map(p => ({
      id: p.id, type: 'feature_no_kr' as const, priority: 'high' as const,
      title: `"${p.title}" is blocked — no Key Result linked`,
      subtitle: 'Feature change packages must link to a KR before moving to design. Add the KR link to unblock.',
      href: `/specs/${p.specId}/changes/${p.id}` as Route,
      action: 'Link KR →',
    })),
    ...(unansweredChallenges as Array<{ id: string; specId: string; phase: string; challengeText: string }>).map(c => ({
      id: c.id, type: 'challenge_waiting' as const, priority: 'medium' as const,
      title: `Challenge waiting in ${c.phase.replace('_', ' ')} phase`,
      subtitle: c.challengeText.substring(0, 100) + (c.challengeText.length > 100 ? '…' : ''),
      href: `/specs/${c.specId}/session` as Route,
      action: 'Respond →',
    })),
    ...(pendingSmePacks as Array<{ id: string; specId: string; assigneeName: string }>).map(p => ({
      id: p.id, type: 'sme_pack_pending' as const, priority: 'medium' as const,
      title: `SME pack sent to ${p.assigneeName} — no response yet`,
      subtitle: 'Follow up or reassign if overdue',
      href: (p.specId ? `/specs/${p.specId}/session` : '/sme-packs') as Route,
      action: 'Follow up →',
    })),
  ];

  return {
    teamContext,
    decisionItems,
    stats: { inBuild, inDesign, krsLagging, coverageGaps },
    changePipeline,
    krHealth,
    moduleGroups,
    generatedAt: now.toISOString(),
  };
}
