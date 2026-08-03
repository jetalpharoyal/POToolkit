import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createHash, randomUUID } from 'node:crypto';
import { requireAuth } from '@/lib/auth/requireAuth';
import { callLlm } from '@/lib/llm';
import { getTenantDb, smePacks, smeQuestions, userInvitations, foundationDimensions, foundationInputs, specs } from '@crucible/db';
import { eq, and } from 'drizzle-orm';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role === 'expert') {
    return NextResponse.json({ error: 'FORBIDDEN', message: 'Experts cannot send packs.' }, { status: 403 });
  }

  const { id: packId } = await params;
  const db = getTenantDb(session.tenantId);

  const [pack] = await db
    .select({
      id: smePacks.id,
      specId: smePacks.specId,
      specName: specs.name,
      assigneeEmail: smePacks.assigneeEmail,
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
  if (pack.status !== 'draft') {
    return NextResponse.json({ error: 'VALIDATION_ERROR', message: 'Pack has already been sent.' }, { status: 422 });
  }

  // Load Foundation dimensions — prefer thin/missing ones for question generation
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
          confidencePct: foundationDimensions.confidencePct,
          wordCount: foundationDimensions.wordCount,
        })
        .from(foundationDimensions)
        .where(eq(foundationDimensions.foundationInputId, foundationInput.id))
        .orderBy(foundationDimensions.dimensionIndex)
    : [];

  // Focus questions on thin or missing dimensions
  const thinDims = dims.filter(d => d.confidencePct < 50 || d.wordCount < 30);
  const targetDims = thinDims.length > 0 ? thinDims : dims;

  // Generate expert questions via Claude Haiku
  const questions = await generateQuestions(pack.specName, pack.assigneeName, targetDims);

  // Deduplicate and batch-insert questions
  const questionRows = questions.map(q => ({
    id: randomUUID(),
    packId,
    specId: pack.specId,
    questionText: q.questionText,
    dimensionIndex: q.dimensionIndex ?? null,
    dimensionLabel: q.dimension ?? null,
    deduplicationHash: createHash('sha256').update(`${pack.specId}\0${q.questionText}`).digest('hex'),
  }));

  if (questionRows.length > 0) {
    await db.insert(smeQuestions).values(questionRows).onConflictDoNothing();
  }

  // Send WorkOS invitation (if configured; no-op in dev without WorkOS secrets)
  let workosInvitationId: string | null = null;
  try {
    const { getWorkOS } = await import('@/lib/workos');
    const invite = await getWorkOS().userManagement.sendInvitation({
      email: pack.assigneeEmail,
      organizationId: session.tenantId,
      inviterUserId: session.userId,
    });
    workosInvitationId = invite.id;
  } catch (err) {
    console.warn('WorkOS invitation failed (likely not configured in dev):', String(err));
  }

  // Record invitation so auto-provisioning works on first login
  await db.insert(userInvitations).values({
    id: randomUUID(),
    email: pack.assigneeEmail,
    role: 'expert',
    packId,
    workosInvitationId: workosInvitationId ?? undefined,
    status: 'pending',
  }).onConflictDoNothing();

  // Advance pack status
  await db.update(smePacks)
    .set({ status: 'sent', sentAt: new Date(), workosInvitationId: workosInvitationId ?? undefined })
    .where(eq(smePacks.id, packId));

  return NextResponse.json({ sent: true, questionCount: questionRows.length }, { status: 200 });
}

type DimRow = {
  dimensionIndex: number;
  label: string;
  content: string;
  confidencePct: number;
  wordCount: number;
};

type GeneratedQuestion = {
  dimensionIndex?: number;
  dimension?: string;
  questionText: string;
};

async function generateQuestions(
  specName: string,
  assigneeName: string,
  dims: DimRow[]
): Promise<GeneratedQuestion[]> {
  const dimSummary = dims
    .map(d => `- [${d.dimensionIndex}] ${d.label} (confidence: ${d.confidencePct}%, words: ${d.wordCount})\n  Content: ${d.content.slice(0, 200) || '(empty)'}`)
    .join('\n');

  const prompt = `You are generating expert questions for a product spec called "${specName}".

The following Foundation dimensions lack depth and need domain expert input from ${assigneeName}:

${dimSummary}

Generate ${Math.min(dims.length * 2, 10)} focused questions. Each question should:
- Target a specific information gap in one of the dimensions above
- Be answerable in 2-3 sentences by a domain expert
- Ask for concrete facts, numbers, constraints, or named examples — not opinions
- Be written for a domain expert, not a product manager

Return a JSON array only, no markdown or prose:
[{"dimensionIndex": number, "dimension": string, "questionText": string}]`;

  try {
    const response = await callLlm(
      { model: 'claude-haiku-4-5-20251001', max_tokens: 1200, messages: [{ role: 'user', content: prompt }] },
      { agentKey: 'sme-question-gen', specId: undefined }
    );
    const text = response.content[0]?.type === 'text' ? response.content[0].text : '';
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return fallbackQuestions(dims);
    return JSON.parse(jsonMatch[0]) as GeneratedQuestion[];
  } catch {
    return fallbackQuestions(dims);
  }
}

function fallbackQuestions(dims: DimRow[]): GeneratedQuestion[] {
  return dims.slice(0, 5).map(d => ({
    dimensionIndex: d.dimensionIndex,
    dimension: d.label,
    questionText: `Can you provide specific details, numbers, or examples for "${d.label}" that would help clarify the scope and requirements?`,
  }));
}
