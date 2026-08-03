/**
 * Portfolio Map API — REQ-024, REQ-025.
 * Returns 5-level hierarchy with OKR health rolled up per node.
 * Coverage gaps: domain nodes with healthPct < 50 and no active spec.
 * BR-004: no per-author data returned.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, portfolioNodes, keyResults, specs } from '@crucible/db';
import { eq, inArray } from 'drizzle-orm';
import { computeKrHealth, computeNodeHealth } from '@/lib/data/buildProductView';

interface SpecSummary {
  id: string;
  name: string;
  phase: string;
  status: string;
}

interface NodeWithHealth {
  id: string;
  name: string;
  objectiveText: string;
  level: string;
  parentNodeId: string | null;
  ownerId: string;
  validUntil: Date | string;
  status: string;
  activePlaybook: string;
  healthPct: number;
  keyResults: Array<{ id: string; name: string; target: number; current: number; unit: string; contributionWeightPct: number; inverse: boolean; healthPct: number }>;
  activeSpecCount: number;
  hasActiveSpec: boolean;
  coverageGap: boolean;
  isCurrentUserDomain: boolean;
  activeSpecs: SpecSummary[];
  children: NodeWithHealth[];
}


export async function GET(_request: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);

  const [nodes, allKrs, allActiveSpecs] = await Promise.all([
    db.select().from(portfolioNodes).where(eq(portfolioNodes.status, 'active')),
    db.select().from(keyResults),
    db.select({
      id: specs.id,
      name: specs.name,
      phase: specs.phase,
      status: specs.status,
      domainStrategyObjectId: specs.domainStrategyObjectId,
      authorId: specs.authorId,
    }).from(specs).where(inArray(specs.status, ['active', 'published'])),
  ]);

  const krsByNode = new Map<string, typeof allKrs>();
  for (const kr of allKrs) {
    if (!krsByNode.has(kr.nodeId)) krsByNode.set(kr.nodeId, []);
    krsByNode.get(kr.nodeId)!.push(kr);
  }

  // Group specs by domain node
  const specsByDomain = new Map<string, SpecSummary[]>();
  for (const spec of allActiveSpecs) {
    if (!specsByDomain.has(spec.domainStrategyObjectId)) specsByDomain.set(spec.domainStrategyObjectId, []);
    specsByDomain.get(spec.domainStrategyObjectId)!.push({
      id: spec.id,
      name: spec.name,
      phase: spec.phase,
      status: spec.status,
    });
  }

  // Domains where the current user has authored an active spec — used for "You Are Here"
  const currentUserDomains = new Set(
    allActiveSpecs.filter(s => s.authorId === session.userId).map(s => s.domainStrategyObjectId)
  );

  const nodeMap = new Map<string, NodeWithHealth>();
  for (const node of nodes) {
    const krs = krsByNode.get(node.id) ?? [];
    const healthPct = computeNodeHealth(krs);
    const domainSpecs = specsByDomain.get(node.id) ?? [];
    const hasActiveSpec = domainSpecs.length > 0;
    nodeMap.set(node.id, {
      ...node,
      name: node.name || node.objectiveText,
      healthPct,
      keyResults: krs.map((kr) => ({ ...kr, healthPct: computeKrHealth(kr.current, kr.target, kr.inverse) })),
      activeSpecCount: domainSpecs.length,
      hasActiveSpec,
      coverageGap: node.level === 'domain' && !hasActiveSpec,
      isCurrentUserDomain: currentUserDomains.has(node.id),
      activeSpecs: domainSpecs,
      children: [],
    });
  }

  const roots: NodeWithHealth[] = [];
  for (const node of nodeMap.values()) {
    if (!node.parentNodeId) {
      roots.push(node);
    } else {
      nodeMap.get(node.parentNodeId)?.children.push(node);
    }
  }

  const all = [...nodeMap.values()];
  return NextResponse.json({
    tree: roots,
    summary: {
      totalNodes: nodes.length,
      coverageGaps: all.filter((n) => n.coverageGap).length,
      avgHealthPct: nodes.length > 0
        ? Math.round(all.reduce((s, n) => s + n.healthPct, 0) / nodes.length)
        : 0,
    },
  });
}
