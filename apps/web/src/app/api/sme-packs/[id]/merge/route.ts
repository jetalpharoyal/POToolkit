import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { callLlm } from '@/lib/llm';
import { getTenantDb, smePacks, smeQuestions, smeAnswers, foundationDimensions, foundationInputs, specs } from '@crucible/db';
import { eq, and, isNotNull } from 'drizzle-orm';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role === 'expert') {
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
      status: smePacks.status,
    })
    .from(smePacks)
    .innerJoin(specs, eq(smePacks.specId, specs.id))
    .where(and(eq(smePacks.id, packId), eq(specs.authorId, session.userId)))
    .limit(1);

  if (!pack) {
    return NextResponse.json({ error: 'NOT_FOUND', message: 'Pack not found.' }, { status: 404 });
  }
  if (pack.status !== 'complete' && pack.status !== 'partially_answered') {
    return NextResponse.json({ error: 'VALIDATION_ERROR', message: 'No answers to merge yet.' }, { status: 422 });
  }

  // Load answered questions with their answers
  const answered = await db
    .select({
      questionId: smeQuestions.id,
      questionText: smeQuestions.questionText,
      dimensionIndex: smeQuestions.dimensionIndex,
      dimensionLabel: smeQuestions.dimensionLabel,
      answerId: smeAnswers.id,
      answerText: smeAnswers.answerText,
    })
    .from(smeQuestions)
    .innerJoin(smeAnswers, eq(smeAnswers.questionId, smeQuestions.id))
    .where(and(eq(smeQuestions.packId, packId), isNotNull(smeQuestions.answeredAt)));

  if (answered.length === 0) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', message: 'No answered questions found.' }, { status: 422 });
  }

  // Load current Foundation dimensions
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

  const dimSummary = dims
    .map(d => `[${d.dimensionIndex}] ${d.label}: ${d.content.slice(0, 300) || '(empty)'}`)
    .join('\n');

  const answerSummary = answered
    .map(a => `Q (dimension ${a.dimensionLabel ?? a.dimensionIndex ?? 'general'}): ${a.questionText}\nA: ${a.answerText}`)
    .join('\n\n');

  const prompt = `You are helping a product manager incorporate expert domain knowledge into a product spec.

Spec: "${pack.specName}"
Expert: ${pack.assigneeName}

Current Foundation dimensions:
${dimSummary}

Expert answers:
${answerSummary}

For each answer that adds meaningful new information, suggest an update to the relevant Foundation dimension that:
1. Incorporates the expert's specific knowledge (facts, numbers, constraints, named examples)
2. Preserves the author's original intent and structure
3. Adds concrete specificity without changing the dimension's purpose

Return a JSON array of suggestions (only include dimensions that genuinely benefit from an update):
[{"dimensionIndex": number, "suggestedContent": string, "reasoning": string}]

Return only the JSON array, no markdown or prose.`;

  let suggestions: Array<{ dimensionIndex: number; suggestedContent: string; reasoning: string }> = [];
  try {
    const response = await callLlm(
      { model: 'claude-sonnet-4-6', max_tokens: 4000, messages: [{ role: 'user', content: prompt }] },
      { agentKey: 'sme-answer-merge', specId: pack.specId, tenantId: session.tenantId }
    );
    const text = response.content[0]?.type === 'text' ? response.content[0].text : '';
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      suggestions = JSON.parse(jsonMatch[0]);
    }
  } catch (err) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: String(err) }, { status: 500 });
  }

  // Stamp mergedIntoSpecAt on answers so PM can track what's been reviewed
  const answerIds = answered.map(a => a.answerId);
  if (answerIds.length > 0) {
    await Promise.all(
      answerIds.map(aid =>
        db.update(smeAnswers).set({ mergedIntoSpecAt: new Date() }).where(eq(smeAnswers.id, aid))
      )
    );
  }

  return NextResponse.json({ suggestions }, { status: 200 });
}
