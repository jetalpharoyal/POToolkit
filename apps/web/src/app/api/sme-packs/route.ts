import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, smePacks, smeQuestions, specs } from '@crucible/db';
import { eq, desc, inArray, isNotNull, and } from 'drizzle-orm';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';

const CreatePackSchema = z.object({
  specId: z.string().min(1),
  assigneeName: z.string().min(1).max(200),
  assigneeEmail: z.string().email(),
  channel: z.enum(['email', 'slack']).default('email'),
  effortEstimateMinutes: z.number().int().min(1).max(120).default(12),
});

export async function GET(): Promise<NextResponse> {
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);

  const packs = await db
    .select({
      id: smePacks.id,
      specId: smePacks.specId,
      specName: specs.name,
      assigneeName: smePacks.assigneeName,
      assigneeEmail: smePacks.assigneeEmail,
      channel: smePacks.channel,
      effortEstimateMinutes: smePacks.effortEstimateMinutes,
      status: smePacks.status,
      sentAt: smePacks.sentAt,
      createdAt: smePacks.createdAt,
    })
    .from(smePacks)
    .innerJoin(specs, eq(smePacks.specId, specs.id))
    .where(eq(specs.authorId, session.userId))
    .orderBy(desc(smePacks.createdAt));

  if (packs.length === 0) {
    return NextResponse.json({ packs: [] });
  }

  const packIds = packs.map(p => p.id);

  const [allQuestions, answeredQuestions] = await Promise.all([
    db.select({ packId: smeQuestions.packId, id: smeQuestions.id })
      .from(smeQuestions)
      .where(inArray(smeQuestions.packId, packIds)),
    db.select({ packId: smeQuestions.packId, id: smeQuestions.id })
      .from(smeQuestions)
      .where(and(inArray(smeQuestions.packId, packIds), isNotNull(smeQuestions.answeredAt))),
  ]);

  const questionCounts: Record<string, number> = {};
  const answeredCounts: Record<string, number> = {};
  for (const q of allQuestions) questionCounts[q.packId] = (questionCounts[q.packId] ?? 0) + 1;
  for (const q of answeredQuestions) answeredCounts[q.packId] = (answeredCounts[q.packId] ?? 0) + 1;

  return NextResponse.json({
    packs: packs.map(p => ({
      ...p,
      sentAt: p.sentAt?.toISOString() ?? null,
      createdAt: p.createdAt.toISOString(),
      questionCount: questionCounts[p.id] ?? 0,
      answeredCount: answeredCounts[p.id] ?? 0,
    })),
  });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  const body = await request.json().catch(() => null);
  const parsed = CreatePackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ id: specs.id }).from(specs).where(eq(specs.id, parsed.data.specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND', message: 'Spec not found' }, { status: 404 });

  const packId = randomUUID();
  const now = new Date();
  await db.insert(smePacks).values({
    id: packId,
    specId: parsed.data.specId,
    assigneeName: parsed.data.assigneeName,
    assigneeEmail: parsed.data.assigneeEmail,
    channel: parsed.data.channel,
    effortEstimateMinutes: parsed.data.effortEstimateMinutes,
    status: 'draft',
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({ packId }, { status: 201 });
}
