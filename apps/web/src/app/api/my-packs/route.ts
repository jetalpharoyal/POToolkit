import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, smePacks, smeQuestions, specs } from '@crucible/db';
import { eq, and, isNotNull, count } from 'drizzle-orm';

export async function GET(): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'expert') {
    return NextResponse.json({ error: 'FORBIDDEN', message: 'Forbidden.' }, { status: 403 });
  }

  const db = getTenantDb(session.tenantId);

  const packs = await db
    .select({
      id: smePacks.id,
      specId: smePacks.specId,
      specName: specs.name,
      assigneeName: smePacks.assigneeName,
      channel: smePacks.channel,
      effortEstimateMinutes: smePacks.effortEstimateMinutes,
      status: smePacks.status,
      sentAt: smePacks.sentAt,
      createdAt: smePacks.createdAt,
    })
    .from(smePacks)
    .innerJoin(specs, eq(smePacks.specId, specs.id))
    .where(eq(smePacks.assigneeUserId, session.userId))
    .orderBy(smePacks.createdAt);

  // Fetch question counts for each pack in parallel
  const countResults = await Promise.all(
    packs.map(async p => {
      const [total] = await db.select({ n: count() }).from(smeQuestions).where(eq(smeQuestions.packId, p.id));
      const [answered] = await db.select({ n: count() }).from(smeQuestions).where(and(eq(smeQuestions.packId, p.id), isNotNull(smeQuestions.answeredAt)));
      return { packId: p.id, total: total?.n ?? 0, answered: answered?.n ?? 0 };
    })
  );

  const countMap = new Map(countResults.map(c => [c.packId, c]));

  return NextResponse.json({
    packs: packs.map(p => ({
      ...p,
      questionCount: countMap.get(p.id)?.total ?? 0,
      answeredCount: countMap.get(p.id)?.answered ?? 0,
    })),
  });
}
