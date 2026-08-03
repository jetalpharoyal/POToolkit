/**
 * GET  /api/initiatives — list tenant initiatives (newest first) with epic
 *        counts and per-initiative created-spec counts. Planning artifacts are
 *        visible tenant-wide, like portfolio nodes.
 * POST /api/initiatives — create an initiative from a raw PRD (any
 *        authenticated user; the author owns it from here on).
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, initiatives, initiativeEpics, portfolioNodes } from '@crucible/db';
import { eq, inArray, desc } from 'drizzle-orm';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';

const CreateInitiativeSchema = z.object({
  name: z.string().min(3).max(120),
  prdText: z.string().min(200).max(50_000),
  domainStrategyObjectId: z.string().min(1),
});

export async function GET(_request: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);

  const rows = await db
    .select()
    .from(initiatives)
    .orderBy(desc(initiatives.createdAt));

  const initiativeIds = rows.map(i => i.id);
  const epicRows = initiativeIds.length === 0 ? [] : await db
    .select({ initiativeId: initiativeEpics.initiativeId, specId: initiativeEpics.specId })
    .from(initiativeEpics)
    .where(inArray(initiativeEpics.initiativeId, initiativeIds));

  const epicCounts: Record<string, number> = {};
  const specCounts: Record<string, number> = {};
  for (const e of epicRows) {
    epicCounts[e.initiativeId] = (epicCounts[e.initiativeId] ?? 0) + 1;
    if (e.specId) specCounts[e.initiativeId] = (specCounts[e.initiativeId] ?? 0) + 1;
  }

  return NextResponse.json({
    initiatives: rows.map(i => ({
      ...i,
      epicCount: epicCounts[i.id] ?? 0,
      createdSpecCount: specCounts[i.id] ?? 0,
    })),
  });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();

  const body = await request.json().catch(() => null);
  const parsed = CreateInitiativeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten().fieldErrors, timestamp: new Date().toISOString() },
      { status: 400 }
    );
  }

  const db = getTenantDb(session.tenantId);

  const [node] = await db
    .select({ id: portfolioNodes.id, level: portfolioNodes.level })
    .from(portfolioNodes)
    .where(eq(portfolioNodes.id, parsed.data.domainStrategyObjectId))
    .limit(1);

  if (!node) {
    return NextResponse.json(
      { error: 'NOT_FOUND', message: 'Strategy object not found', timestamp: new Date().toISOString() },
      { status: 404 }
    );
  }

  if (node.level !== 'domain') {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'Initiatives must link to domain-level strategy objects only', timestamp: new Date().toISOString() },
      { status: 400 }
    );
  }

  const id = randomUUID();
  const now = new Date();

  await db.insert(initiatives).values({
    id,
    name: parsed.data.name,
    prdText: parsed.data.prdText,
    domainStrategyObjectId: parsed.data.domainStrategyObjectId,
    authorId: session.userId,
    status: 'planning',
    createdAt: now,
    updatedAt: now,
  });

  const [row] = await db.select().from(initiatives).where(eq(initiatives.id, id)).limit(1);

  return NextResponse.json(row, { status: 201 });
}
