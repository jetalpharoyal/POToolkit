import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, smePacks, smeQuestions, smeAnswers } from '@crucible/db';
import { eq, and, count, isNotNull } from 'drizzle-orm';
import { z } from 'zod';

const AnswersSchema = z.object({
  answers: z.array(z.object({
    questionId: z.string().min(1),
    answerText: z.string().min(1, 'Answer cannot be empty'),
  })).min(1),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'expert') {
    return NextResponse.json({ error: 'FORBIDDEN', message: 'Forbidden.' }, { status: 403 });
  }

  const { id: packId } = await params;
  const body = await req.json().catch(() => null);
  const parsed = AnswersSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', message: 'Invalid payload.', details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const db = getTenantDb(session.tenantId);

  const [pack] = await db
    .select({ id: smePacks.id, assigneeName: smePacks.assigneeName })
    .from(smePacks)
    .where(and(eq(smePacks.id, packId), eq(smePacks.assigneeUserId, session.userId)))
    .limit(1);

  if (!pack) {
    return NextResponse.json({ error: 'NOT_FOUND', message: 'Pack not found.' }, { status: 404 });
  }

  // Verify all submitted questionIds belong to this pack (prevents IDOR cross-pack writes)
  const validIds = new Set(
    (await db.select({ id: smeQuestions.id }).from(smeQuestions).where(eq(smeQuestions.packId, packId)))
      .map(r => r.id)
  );
  const invalid = parsed.data.answers.find(a => !validIds.has(a.questionId));
  if (invalid) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', message: 'One or more questionIds do not belong to this pack.' }, { status: 400 });
  }

  const now = new Date();

  // Upsert each answer and stamp answeredAt on the question
  await Promise.all(
    parsed.data.answers.map(async ({ questionId, answerText }) => {
      await db.insert(smeAnswers).values({
        id: randomUUID(),
        questionId,
        packId,
        answerText,
        attributionName: pack.assigneeName,
      }).onConflictDoUpdate({
        target: smeAnswers.questionId,
        set: { answerText, updatedAt: now },
      });
      await db.update(smeQuestions)
        .set({ answeredAt: now })
        .where(and(eq(smeQuestions.id, questionId), eq(smeQuestions.packId, packId)));
    })
  );

  // Advance pack status based on how many questions are now answered
  const [totalRow] = await db.select({ n: count() }).from(smeQuestions).where(eq(smeQuestions.packId, packId));
  const [answeredRow] = await db.select({ n: count() }).from(smeQuestions).where(and(eq(smeQuestions.packId, packId), isNotNull(smeQuestions.answeredAt)));
  const total = totalRow?.n ?? 0;
  const answered = answeredRow?.n ?? 0;
  const newStatus = total > 0 && answered >= total ? 'complete' : 'partially_answered';

  await db.update(smePacks).set({ status: newStatus }).where(eq(smePacks.id, packId));

  return NextResponse.json({ saved: true, answeredCount: answered, totalCount: total, status: newStatus });
}
