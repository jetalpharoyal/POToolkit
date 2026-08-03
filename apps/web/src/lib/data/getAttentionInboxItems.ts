import { getTenantDb, challengeLedger, smePacks, assumptions, portfolioNodes, keyResults, specs } from '@crucible/db';
import { eq, and, isNull, lte, gt } from 'drizzle-orm';
import type { AuthSession } from '@crucible/types';

export type InboxItem = {
  type: 'challenge_waiting' | 'sme_pack_pending' | 'assumption_expiring' | 'coverage_gap';
  id: string;
  specId: string | null;
  message: string;
  preview?: string;
  priority: 'high' | 'medium';
};

export async function getAttentionInboxItems(session: AuthSession): Promise<{ items: InboxItem[]; totalCount: number; generatedAt: string }> {
  const db = getTenantDb(session.tenantId);
  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 3_600_000);

  const [unansweredChallenges, pendingSmePacks, expiringAssumptions, domainNodes, activeSpecs, allKrs] =
    await Promise.all([
      db.select({ id: challengeLedger.id, specId: challengeLedger.specId, phase: challengeLedger.phase, challengeText: challengeLedger.challengeText })
        .from(challengeLedger).where(isNull(challengeLedger.response)),
      db.select({ id: smePacks.id, specId: smePacks.specId, assigneeName: smePacks.assigneeName })
        .from(smePacks).where(eq(smePacks.status, 'sent')),
      db.select({ id: assumptions.id, specId: assumptions.specId, text: assumptions.text, owner: assumptions.owner, expiresAt: assumptions.expiresAt })
        .from(assumptions)
        .where(and(eq(assumptions.status, 'open'), lte(assumptions.expiresAt, sevenDaysFromNow), gt(assumptions.expiresAt, now))),
      db.select({ id: portfolioNodes.id, objectiveText: portfolioNodes.objectiveText })
        .from(portfolioNodes).where(and(eq(portfolioNodes.level, 'domain'), eq(portfolioNodes.status, 'active'))),
      db.select({ domainStrategyObjectId: specs.domainStrategyObjectId }).from(specs).where(eq(specs.status, 'active')),
      db.select({ nodeId: keyResults.nodeId, target: keyResults.target, current: keyResults.current }).from(keyResults),
    ]);

  const activeSpecNodeIds = new Set(activeSpecs.map(s => s.domainStrategyObjectId));
  const krsByNode = new Map<string, typeof allKrs>();
  for (const kr of allKrs) {
    if (!krsByNode.has(kr.nodeId)) krsByNode.set(kr.nodeId, []);
    krsByNode.get(kr.nodeId)!.push(kr);
  }

  const coverageGaps = domainNodes
    .filter(n => !activeSpecNodeIds.has(n.id))
    .filter(n => {
      const krs = krsByNode.get(n.id) ?? [];
      if (krs.length === 0) return false;
      const health = Math.round(krs.reduce((s, kr) => s + (kr.target > 0 ? Math.min(100, (kr.current / kr.target) * 100) : 0), 0) / krs.length);
      return health < 50;
    });

  const items: InboxItem[] = [
    ...unansweredChallenges.map(c => ({ type: 'challenge_waiting' as const, id: c.id, specId: c.specId, message: `Challenge waiting in ${c.phase} phase`, preview: c.challengeText.substring(0, 80) + '…', priority: 'high' as const })),
    ...pendingSmePacks.map(p => ({ type: 'sme_pack_pending' as const, id: p.id, specId: p.specId, message: `SME pack sent to ${p.assigneeName} — awaiting answers`, priority: 'medium' as const })),
    ...expiringAssumptions.map(a => ({ type: 'assumption_expiring' as const, id: a.id, specId: a.specId, message: `Assumption expiring soon — owner: ${a.owner}`, preview: a.text.substring(0, 80) + '…', priority: 'high' as const })),
    ...coverageGaps.map(n => ({ type: 'coverage_gap' as const, id: n.id, specId: null, message: 'Off-track OKR with no active spec in flight', preview: n.objectiveText.substring(0, 80) + '…', priority: 'medium' as const })),
  ];

  return { items, totalCount: items.length, generatedAt: now.toISOString() };
}
