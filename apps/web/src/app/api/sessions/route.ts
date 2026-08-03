import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, elicitationSessions, specs, challengeLedger, assumptions } from '@crucible/db';
import { eq, and, desc, count, isNotNull, inArray } from 'drizzle-orm';

export async function GET(): Promise<NextResponse> {
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);

  const rows = await db
    .select({
      id: elicitationSessions.id,
      specId: elicitationSessions.specId,
      specName: specs.name,
      phase: specs.phase,
      status: elicitationSessions.status,
      updatedAt: elicitationSessions.updatedAt,
    })
    .from(elicitationSessions)
    .innerJoin(specs, eq(elicitationSessions.specId, specs.id))
    .where(and(eq(elicitationSessions.status, 'active'), eq(specs.authorId, session.userId)))
    .orderBy(desc(elicitationSessions.updatedAt));

  // Compute live counts for each session rather than trusting stale denormalized columns
  const specIds = rows.map(r => r.specId);

  const [challengeCounts, assumptionCounts] = specIds.length === 0
    ? [[], []]
    : await Promise.all([
        db.select({ specId: challengeLedger.specId, cnt: count() })
          .from(challengeLedger)
          .where(and(isNotNull(challengeLedger.response), inArray(challengeLedger.specId, specIds)))
          .groupBy(challengeLedger.specId),
        db.select({ specId: assumptions.specId, cnt: count() })
          .from(assumptions)
          .where(and(eq(assumptions.status, 'open'), inArray(assumptions.specId, specIds)))
          .groupBy(assumptions.specId),
      ]);

  const decisionsMap = Object.fromEntries(challengeCounts.map(r => [r.specId, Number(r.cnt)]));
  const openAssumptionsMap = Object.fromEntries(assumptionCounts.map(r => [r.specId, Number(r.cnt)]));

  return NextResponse.json({
    sessions: rows.map(r => ({
      ...r,
      decisionsCount: decisionsMap[r.specId] ?? 0,
      openAssumptionsCount: openAssumptionsMap[r.specId] ?? 0,
      updatedAt: r.updatedAt.toISOString(),
    })),
  });
}
