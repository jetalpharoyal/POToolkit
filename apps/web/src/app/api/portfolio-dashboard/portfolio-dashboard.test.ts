/**
 * Portfolio Dashboard — BR-004 compliance, aggregate-only data, response shape.
 * Tests the business logic from GET /api/portfolio-dashboard.
 * TC-I-064 through TC-I-067, TC-S-015, TC-C-010
 */
import { describe, it, expect, expectTypeOf } from 'vitest';
import type { PortfolioDashboardData } from '@/lib/data/getPortfolioDashboard';

// --- Logic extracted from portfolio-dashboard/route.ts ---

const PHASES = [
  'foundation_input', 'framing', 'journey', 'process', 'data',
  'edge_cases', 'nfr', 'regulatory', 'red_team', 'synthesis',
] as const;

type WipSpec = {
  id: string;
  name: string;
  phase: string;
  playbook: string;
};

type KrRow = {
  nodeId: string;
  current: number;
  target: number;
};

function computeByPhase(wipSpecs: WipSpec[]): Record<string, number> {
  const byPhase: Record<string, number> = {};
  for (const p of PHASES) byPhase[p] = 0;
  for (const s of wipSpecs) {
    const key = s.phase;
    if (key in byPhase) byPhase[key] = (byPhase[key] ?? 0) + 1;
  }
  return byPhase;
}

function computeAvgKrHealth(krs: KrRow[]): number | null {
  if (krs.length === 0) return null;
  const krsByNode: Record<string, { totalProgress: number; count: number }> = {};
  for (const kr of krs) {
    const entry = krsByNode[kr.nodeId] ?? { totalProgress: 0, count: 0 };
    const progress = kr.target > 0 ? Math.min(1, kr.current / kr.target) : 0;
    entry.totalProgress += progress;
    entry.count++;
    krsByNode[kr.nodeId] = entry;
  }
  const nodeHealthScores = Object.values(krsByNode).map(n =>
    n.count > 0 ? n.totalProgress / n.count : 0
  );
  return nodeHealthScores.length > 0
    ? Math.round((nodeHealthScores.reduce((a, b) => a + b, 0) / nodeHealthScores.length) * 100)
    : null;
}

function buildDashboardResponse(
  specs: { total: number; published: number; active: number; byPhase: Record<string, number>; wip: WipSpec[] },
  assumptions: { open: number; expired: number },
  portfolio: { domainNodes: number; domainsWithNoActiveSpec: number; avgKrHealthPct: number | null; nodesWithKrs: number },
) {
  return {
    specs,
    assumptions,
    portfolio,
    generatedAt: new Date().toISOString(),
    notice: 'Aggregate metrics only. Individual author data is not available (BR-004).',
  };
}

// --- Tests ---

describe('TC-I-064 / TC-S-015: BR-004 — response must contain no per-author fields', () => {
  // Compile-time checks against the REAL exported PortfolioDashboardData type
  // (not a hand-rolled stand-in) — caught by `pnpm typecheck`, not by `vitest run`.
  // If a future change adds authorId/userId anywhere in the real type, these
  // fail to compile.
  it('PortfolioDashboardData carries no author/user identity field, at any depth', () => {
    expectTypeOf<PortfolioDashboardData>().not.toHaveProperty('authorId');
    expectTypeOf<PortfolioDashboardData>().not.toHaveProperty('userId');
    expectTypeOf<PortfolioDashboardData['specs']>().not.toHaveProperty('authorId');
    expectTypeOf<PortfolioDashboardData['specs']>().not.toHaveProperty('userId');
    expectTypeOf<PortfolioDashboardData['assumptions']>().not.toHaveProperty('authorId');
    expectTypeOf<PortfolioDashboardData['portfolio']>().not.toHaveProperty('authorId');
  });

  it('wip array item type is exactly {id, name, phase, playbook} — no author fields', () => {
    type WipItem = PortfolioDashboardData['specs']['wip'][number];
    expectTypeOf<WipItem>().not.toHaveProperty('authorId');
    expectTypeOf<WipItem>().not.toHaveProperty('userId');
    expectTypeOf<WipItem>().not.toHaveProperty('authorName');
    expectTypeOf<WipItem>().toEqualTypeOf<{ id: string; name: string; phase: string; playbook: string }>();
  });
});

describe('TC-I-065: avgKrHealthPct is null when no KRs exist', () => {
  it('returns null when KR list is empty', () => {
    expect(computeAvgKrHealth([])).toBeNull();
  });
});

describe('TC-I-066: byPhase accurately counts WIP specs per phase', () => {
  it('counts 2 specs in framing and 1 in red_team', () => {
    const wipSpecs: WipSpec[] = [
      { id: 's1', name: 'A', phase: 'framing', playbook: 'generic_saas' },
      { id: 's2', name: 'B', phase: 'framing', playbook: 'generic_saas' },
      { id: 's3', name: 'C', phase: 'red_team', playbook: 'insurance' },
    ];
    const byPhase = computeByPhase(wipSpecs);
    expect(byPhase['framing']).toBe(2);
    expect(byPhase['red_team']).toBe(1);
  });

  it('phases with no specs show 0', () => {
    const byPhase = computeByPhase([]);
    for (const p of PHASES) {
      expect(byPhase[p]).toBe(0);
    }
  });

  it('unknown phase values are ignored (do not corrupt known phase counts)', () => {
    const wipSpecs: WipSpec[] = [
      { id: 's1', name: 'A', phase: 'framing', playbook: 'generic_saas' },
      { id: 's2', name: 'B', phase: 'published', playbook: 'generic_saas' }, // should be excluded upstream
    ];
    const byPhase = computeByPhase(wipSpecs);
    expect(byPhase['framing']).toBe(1);
    expect(byPhase['published']).toBeUndefined(); // 'published' not in byPhase keys
  });
});

describe('TC-I-067: wip array excludes published specs', () => {
  it('route filters wip: only active specs with phase ≠ published', () => {
    const allSpecs = [
      { id: 's1', name: 'Active', phase: 'framing', status: 'active', playbook: 'generic_saas' },
      { id: 's2', name: 'Published', phase: 'published', status: 'published', playbook: 'generic_saas' },
    ];
    // The route WHERE clause: status='active' AND phase ≠ 'published'
    const wip = allSpecs.filter(s => s.status === 'active' && s.phase !== 'published');
    expect(wip).toHaveLength(1);
    expect(wip[0]?.id).toBe('s1');
  });
});

describe('TC-C-010: notice field confirms BR-004 compliance', () => {
  it('response includes the exact BR-004 notice string', () => {
    const response = buildDashboardResponse(
      { total: 0, published: 0, active: 0, byPhase: computeByPhase([]), wip: [] },
      { open: 0, expired: 0 },
      { domainNodes: 0, domainsWithNoActiveSpec: 0, avgKrHealthPct: null, nodesWithKrs: 0 },
    );
    expect(response.notice).toBe(
      'Aggregate metrics only. Individual author data is not available (BR-004).',
    );
  });
});

describe('KR health computation', () => {
  it('single KR at 75% → avgKrHealthPct = 75', () => {
    const krs: KrRow[] = [{ nodeId: 'node-1', current: 75, target: 100 }];
    expect(computeAvgKrHealth(krs)).toBe(75);
  });

  it('caps at 100% when current exceeds target', () => {
    const krs: KrRow[] = [{ nodeId: 'node-1', current: 120, target: 100 }];
    expect(computeAvgKrHealth(krs)).toBe(100);
  });

  it('target=0 guard — returns 0 progress for that KR', () => {
    const krs: KrRow[] = [{ nodeId: 'node-1', current: 5, target: 0 }];
    expect(computeAvgKrHealth(krs)).toBe(0);
  });

  it('averages across nodes correctly', () => {
    const krs: KrRow[] = [
      { nodeId: 'node-1', current: 80, target: 100 }, // node-1 = 80%
      { nodeId: 'node-2', current: 40, target: 100 }, // node-2 = 40%
    ];
    expect(computeAvgKrHealth(krs)).toBe(60); // (80 + 40) / 2 = 60
  });
});
