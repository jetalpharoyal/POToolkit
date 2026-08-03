import { getTenantDb, portfolioNodes, keyResults, specs, challenges, modules, teams } from '@crucible/db';
import { eq, and, inArray, count } from 'drizzle-orm';

export function computeKrHealth(current: number, target: number, inverse = false): number {
  if (target <= 0) return 0;
  if (inverse) {
    if (current <= target) return 100;
    return Math.round((target / current) * 100);
  }
  return Math.min(100, Math.round((current / target) * 100));
}

export function computeNodeHealth(krs: Array<{ current: number; target: number; inverse?: boolean }>): number {
  if (krs.length === 0) return 0;
  return Math.round(
    krs.reduce((sum, kr) => sum + computeKrHealth(kr.current, kr.target, kr.inverse ?? false), 0) / krs.length,
  );
}

export type ProductSummary = {
  id: string;
  name: string;
  objectiveText: string;
  healthPct: number;
  domainCount: number;
  activeSpecCount: number;
  coverageGaps: number;
};

export type DomainWithSpecs = {
  id: string;
  name: string;
  objectiveText: string;
  healthPct: number;
  keyResults: Array<{ id: string; name: string; target: number; current: number; unit: string; inverse: boolean; healthPct: number }>;
  activeSpecs: Array<{ id: string; name: string; phase: string; status: string }>;
  coverageGap: boolean;
  assignedTeams: Array<{ moduleId: string; moduleName: string; teamId: string; teamName: string }>;
};

export type SpecWithDomain = {
  id: string;
  name: string;
  phase: string;
  status: string;
  domainId: string;
  domainName: string;
};

export type ProductDetail = {
  product: {
    id: string;
    name: string;
    objectiveText: string;
    healthPct: number;
    keyResults: Array<{ id: string; name: string; target: number; current: number; unit: string; inverse: boolean; healthPct: number }>;
  };
  domains: DomainWithSpecs[];
  allSpecs: SpecWithDomain[];
  summary: {
    totalSpecs: number;
    byPhase: Record<string, number>;
    openAssumptions: number;
    coverageGaps: number;
  };
};

export async function getProductSummaries(tenantId: string): Promise<ProductSummary[]> {
  const db = getTenantDb(tenantId);

  const [allNodes, allKrs, allActiveSpecs] = await Promise.all([
    db.select().from(portfolioNodes).where(eq(portfolioNodes.status, 'active')),
    db.select().from(keyResults),
    db.select({
      domainStrategyObjectId: specs.domainStrategyObjectId,
    }).from(specs).where(inArray(specs.status, ['active', 'published'])),
  ]);

  const productNodes = allNodes.filter(n => n.level === 'product');
  const domainNodes = allNodes.filter(n => n.level === 'domain');

  const krsByNode = new Map<string, typeof allKrs>();
  for (const kr of allKrs) {
    if (!krsByNode.has(kr.nodeId)) krsByNode.set(kr.nodeId, []);
    krsByNode.get(kr.nodeId)!.push(kr);
  }

  const specCountByDomain = new Map<string, number>();
  for (const spec of allActiveSpecs) {
    specCountByDomain.set(spec.domainStrategyObjectId, (specCountByDomain.get(spec.domainStrategyObjectId) ?? 0) + 1);
  }

  return productNodes.map(product => {
    const productKrs = krsByNode.get(product.id) ?? [];
    const domains = domainNodes.filter(d => d.parentNodeId === product.id);

    let activeSpecCount = 0;
    let coverageGaps = 0;
    for (const domain of domains) {
      const domainKrs = krsByNode.get(domain.id) ?? [];
      const domainHealth = computeNodeHealth(domainKrs);
      const domainSpecCount = specCountByDomain.get(domain.id) ?? 0;
      activeSpecCount += domainSpecCount;
      if (domainSpecCount === 0) coverageGaps++;
    }

    return {
      id: product.id,
      name: product.name || product.objectiveText,
      objectiveText: product.objectiveText,
      healthPct: computeNodeHealth(productKrs),
      domainCount: domains.length,
      activeSpecCount,
      coverageGaps,
    };
  });
}

export async function getProductDetail(tenantId: string, productId: string): Promise<ProductDetail | null> {
  const db = getTenantDb(tenantId);

  const [allNodes, allKrs, allActiveSpecs] = await Promise.all([
    db.select().from(portfolioNodes).where(eq(portfolioNodes.status, 'active')),
    db.select().from(keyResults),
    db.select({
      id: specs.id,
      name: specs.name,
      phase: specs.phase,
      status: specs.status,
      domainStrategyObjectId: specs.domainStrategyObjectId,
    }).from(specs).where(inArray(specs.status, ['active', 'published'])),
  ]);

  const productNode = allNodes.find(n => n.id === productId && n.level === 'product');
  if (!productNode) return null;

  const domainNodes = allNodes.filter(n => n.level === 'domain' && n.parentNodeId === productId);

  // Fetch modules (team assignments) for all domains under this product
  const domainIds = domainNodes.map(d => d.id);
  const moduleRows = domainIds.length > 0
    ? await db
        .select({
          moduleId: modules.id,
          moduleName: modules.name,
          domainNodeId: modules.domainNodeId,
          teamId: teams.id,
          teamName: teams.name,
        })
        .from(modules)
        .innerJoin(teams, eq(teams.id, modules.teamId))
        .where(and(inArray(modules.domainNodeId, domainIds), eq(modules.status, 'active')))
    : [];

  const modulesByDomain = new Map<string, typeof moduleRows>();
  for (const row of moduleRows) {
    if (!modulesByDomain.has(row.domainNodeId)) modulesByDomain.set(row.domainNodeId, []);
    modulesByDomain.get(row.domainNodeId)!.push(row);
  }

  const krsByNode = new Map<string, typeof allKrs>();
  for (const kr of allKrs) {
    if (!krsByNode.has(kr.nodeId)) krsByNode.set(kr.nodeId, []);
    krsByNode.get(kr.nodeId)!.push(kr);
  }

  const specsByDomain = new Map<string, typeof allActiveSpecs>();
  for (const spec of allActiveSpecs) {
    const d = spec.domainStrategyObjectId;
    if (!specsByDomain.has(d)) specsByDomain.set(d, []);
    specsByDomain.get(d)!.push(spec);
  }

  const productKrs = krsByNode.get(productId) ?? [];

  const domains: DomainWithSpecs[] = domainNodes.map(domain => {
    const domainKrs = krsByNode.get(domain.id) ?? [];
    const domainHealthPct = computeNodeHealth(domainKrs);
    const domainSpecs = specsByDomain.get(domain.id) ?? [];
    const domainModules = modulesByDomain.get(domain.id) ?? [];
    return {
      id: domain.id,
      name: domain.name || domain.objectiveText,
      objectiveText: domain.objectiveText,
      healthPct: domainHealthPct,
      keyResults: domainKrs.map(kr => ({ ...kr, healthPct: computeKrHealth(kr.current, kr.target, kr.inverse) })),
      activeSpecs: domainSpecs.map(s => ({ id: s.id, name: s.name, phase: s.phase, status: s.status })),
      coverageGap: domainSpecs.length === 0,
      assignedTeams: domainModules.map(m => ({
        moduleId: m.moduleId,
        moduleName: m.moduleName,
        teamId: m.teamId,
        teamName: m.teamName,
      })),
    };
  });

  const allSpecs: SpecWithDomain[] = domains.flatMap(domain =>
    domain.activeSpecs.map(s => ({ ...s, domainId: domain.id, domainName: domain.name }))
  );
  const allDomainSpecIds = allSpecs.map(s => s.id);
  const byPhase: Record<string, number> = {};
  for (const spec of allSpecs) {
    byPhase[spec.phase] = (byPhase[spec.phase] ?? 0) + 1;
  }

  let openAssumptions = 0;
  if (allDomainSpecIds.length > 0) {
    const [row] = await db
      .select({ n: count() })
      .from(challenges)
      .where(and(inArray(challenges.specId, allDomainSpecIds), eq(challenges.status, 'open')));
    openAssumptions = row?.n ?? 0;
  }

  return {
    product: {
      id: productNode.id,
      name: productNode.name || productNode.objectiveText,
      objectiveText: productNode.objectiveText,
      healthPct: computeNodeHealth(productKrs),
      keyResults: productKrs.map(kr => ({ ...kr, healthPct: computeKrHealth(kr.current, kr.target, kr.inverse) })),
    },
    domains,
    allSpecs,
    summary: {
      totalSpecs: allDomainSpecIds.length,
      byPhase,
      openAssumptions,
      coverageGaps: domains.filter(d => d.coverageGap).length,
    },
  };
}
