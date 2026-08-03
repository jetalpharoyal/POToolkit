/**
 * BR-004: NO per-author data anywhere in this response.
 * Enforced at the query level — all queries are tenant-wide aggregates.
 */
import { getTenantDb, specs, assumptions, portfolioNodes, keyResults } from '@crucible/db';
import { eq, and, lt, count, ne } from 'drizzle-orm';
import type { AuthSession } from '@crucible/types';

export type PortfolioDashboardData = {
  specs: {
    total: number;
    published: number;
    active: number;
    publishedThisMonth: number;
    byPhase: Record<string, number>;
    wip: Array<{ id: string; name: string; phase: string; playbook: string }>;
  };
  assumptions: { open: number; expired: number };
  portfolio: {
    domainNodes: number;
    domainsWithNoActiveSpec: number;
    avgKrHealthPct: number | null;
    nodesWithKrs: number;
  };
  generatedAt: string;
  notice: string;
};

export async function getPortfolioDashboard(session: AuthSession): Promise<PortfolioDashboardData> {
  const db = getTenantDb(session.tenantId);
  const now = new Date();

  const [totalSpecs, publishedSpecs, openAssumptions, expiredAssumptions, domainNodes, allActiveSpecs, allKrs, wipSpecs] =
    await Promise.all([
      db.select({ total: count() }).from(specs),
      db.select({ total: count() }).from(specs).where(eq(specs.status, 'published')),
      db.select({ total: count() }).from(assumptions).where(eq(assumptions.status, 'open')),
      db.select({ total: count() }).from(assumptions).where(and(eq(assumptions.status, 'open'), lt(assumptions.expiresAt, now))),
      db.select({ id: portfolioNodes.id }).from(portfolioNodes).where(and(eq(portfolioNodes.level, 'domain'), eq(portfolioNodes.status, 'active'))),
      db.select({ domainStrategyObjectId: specs.domainStrategyObjectId }).from(specs).where(eq(specs.status, 'active')),
      db.select({ nodeId: keyResults.nodeId, target: keyResults.target, current: keyResults.current }).from(keyResults),
      db.select({ id: specs.id, name: specs.name, phase: specs.phase, playbook: specs.playbook })
        .from(specs).where(and(eq(specs.status, 'active'), ne(specs.phase, 'published'))).orderBy(specs.updatedAt),
    ]);

  const PHASES = ['foundation_input', 'framing', 'journey', 'process', 'data', 'edge_cases', 'nfr', 'regulatory', 'red_team', 'synthesis'] as const;
  const byPhase: Record<string, number> = Object.fromEntries(PHASES.map(p => [p, 0]));
  for (const s of wipSpecs) {
    if (s.phase in byPhase) byPhase[s.phase] = (byPhase[s.phase] ?? 0) + 1;
  }

  const krsByNode: Record<string, { totalProgress: number; count: number }> = {};
  for (const kr of allKrs) {
    const entry = krsByNode[kr.nodeId] ?? { totalProgress: 0, count: 0 };
    entry.totalProgress += kr.target > 0 ? Math.min(1, kr.current / kr.target) : 0;
    entry.count++;
    krsByNode[kr.nodeId] = entry;
  }
  const nodeHealthScores = Object.values(krsByNode).map(n => n.count > 0 ? n.totalProgress / n.count : 0);
  const avgKrHealthPct = nodeHealthScores.length > 0
    ? Math.round((nodeHealthScores.reduce((a, b) => a + b, 0) / nodeHealthScores.length) * 100)
    : null;

  const activeSpecNodeIds = new Set(allActiveSpecs.map(s => s.domainStrategyObjectId));

  return {
    specs: {
      total: totalSpecs[0]?.total ?? 0,
      published: publishedSpecs[0]?.total ?? 0,
      active: allActiveSpecs.length,
      publishedThisMonth: publishedSpecs[0]?.total ?? 0,
      byPhase,
      wip: wipSpecs,
    },
    assumptions: {
      open: openAssumptions[0]?.total ?? 0,
      expired: expiredAssumptions[0]?.total ?? 0,
    },
    portfolio: {
      domainNodes: domainNodes.length,
      domainsWithNoActiveSpec: domainNodes.filter(n => !activeSpecNodeIds.has(n.id)).length,
      avgKrHealthPct,
      nodesWithKrs: nodeHealthScores.length,
    },
    generatedAt: now.toISOString(),
    notice: 'Aggregate metrics only. Individual author data is not available (BR-004).',
  };
}
