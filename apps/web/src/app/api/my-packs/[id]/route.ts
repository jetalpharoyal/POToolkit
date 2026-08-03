import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, smePacks, smeQuestions, smeAnswers, foundationDimensions, foundationInputs, specs } from '@crucible/db';
import { eq, and, isNull } from 'drizzle-orm';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'expert') {
    return NextResponse.json({ error: 'FORBIDDEN', message: 'Forbidden.' }, { status: 403 });
  }

  const { id: packId } = await params;
  const db = getTenantDb(session.tenantId);

  const [pack] = await db
    .select({
      id: smePacks.id,
      specId: smePacks.specId,
      specName: specs.name,
      assigneeName: smePacks.assigneeName,
      effortEstimateMinutes: smePacks.effortEstimateMinutes,
      status: smePacks.status,
      sentAt: smePacks.sentAt,
    })
    .from(smePacks)
    .innerJoin(specs, eq(smePacks.specId, specs.id))
    .where(and(eq(smePacks.id, packId), eq(smePacks.assigneeUserId, session.userId)))
    .limit(1);

  if (!pack) {
    return NextResponse.json({ error: 'NOT_FOUND', message: 'Pack not found.' }, { status: 404 });
  }

  // Load questions — unanswered first
  const questions = await db
    .select({
      id: smeQuestions.id,
      questionText: smeQuestions.questionText,
      dimensionLabel: smeQuestions.dimensionLabel,
      answeredAt: smeQuestions.answeredAt,
    })
    .from(smeQuestions)
    .where(eq(smeQuestions.packId, packId))
    .orderBy(smeQuestions.answeredAt, smeQuestions.createdAt);

  // Load existing answers keyed by questionId
  const answers = await db
    .select({ questionId: smeAnswers.questionId, answerText: smeAnswers.answerText })
    .from(smeAnswers)
    .where(eq(smeAnswers.packId, packId));
  const answerMap = new Map(answers.map(a => [a.questionId, a.answerText]));

  // Provide slim Foundation dimension summaries as read-only context
  const [foundationInput] = await db
    .select({ id: foundationInputs.id })
    .from(foundationInputs)
    .where(eq(foundationInputs.specId, pack.specId))
    .limit(1);

  const dims = foundationInput
    ? await db
        .select({
          dimensionIndex: foundationDimensions.dimensionIndex,
          label: foundationDimensions.label,
          content: foundationDimensions.content,
        })
        .from(foundationDimensions)
        .where(eq(foundationDimensions.foundationInputId, foundationInput.id))
        .orderBy(foundationDimensions.dimensionIndex)
    : [];

  return NextResponse.json({
    pack,
    questions: questions.map(q => ({
      ...q,
      existingAnswer: answerMap.get(q.id) ?? null,
    })),
    dimensions: dims,
  });
}
