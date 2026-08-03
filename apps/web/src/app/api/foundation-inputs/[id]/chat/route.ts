/**
 * POST /api/foundation-inputs/[id]/chat
 * Context-aware conversational refinement for a foundation dimension.
 * Uses all 9 dimensions as context; produces per-dimension structured output on finalize.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { callLlm } from '@/lib/llm';
import { getTenantDb, specs, foundationInputs } from '@crucible/db';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { loadBaselineContext } from '@/lib/baseline-context';

const MessageSchema = z.object({ role: z.enum(['user', 'assistant']), content: z.string() });
const DimContextSchema = z.object({ index: z.number(), label: z.string(), content: z.string() });
const BodySchema = z.object({
  dimensionIndex: z.number().int().min(0).max(8),
  dimensionLabel: z.string(),
  dimensionPillar: z.string(),
  dimensionPlaceholder: z.string(),
  currentContent: z.string(),
  allDimensions: z.array(DimContextSchema).max(9),
  history: z.array(MessageSchema).max(40),
  userMessage: z.string().min(1).max(4000),
  finalize: z.boolean().optional().default(false),
});

// Per-dimension structured output templates
const DIMENSION_TEMPLATES: Record<string, string> = {
  'Outcome / Purpose': `One sentence: What result, for whom, by when? Then one measurable target (metric + baseline + goal). Example format:
"We will [verb] [outcome] for [audience] by [date], measured by [metric] moving from [X] to [Y]."`,

  'Friction / Problem': `Three parts: (1) What is broken or missing today — be specific. (2) Quantified impact (cost, time, frequency, scale). (3) Who feels this most and how often. Example format:
"[User group] currently [action] which takes [time/cost] and affects [N] users [frequency]. The root cause is [specific gap]."`,

  'Why Now': `Two sentences max: (1) The specific trigger event or signal. (2) The cost of delay. Name the event, deadline, or data point.
Example: "The [event] on [date] means [consequence]. Waiting past [date] will cost [specific outcome]."`,

  'Alternatives Considered': `Table-style list — for each alternative: name, reason considered, reason rejected. Minimum 2 alternatives.
Format: "[Option]: Considered because [reason]. Rejected because [specific gap or risk]."`,

  'Business Case': `Three numbers: (1) Quantified value (£/$/%, time saved, or risk reduced). (2) Investment required (rough). (3) Payback period or ROI. Name the sponsor.
Format: "Expected value: [£X] over [period]. Investment: [£Y]. Sponsor: [Name, Title]."`,

  'Rollout Scope': `Phased rollout description: Phase 1 — who, what criteria, what excluded. Phase 2+ — next cohort + timing. Include at least 2 phases.
Format: "Phase 1: [segment] when [criteria]. Phase 2: [next segment] by [date]."`,

  'Solution Scope': `Two sections: IN SCOPE — at least 3 specific capabilities being built. OUT OF SCOPE — at least 3 explicit non-goals. No ambiguity.
Format: "In scope: [1], [2], [3]. Out of scope: [A], [B], [C]."`,

  'Strategic Alignment': `Two links: (1) Which strategic objective (name it exactly). (2) Which OKR or KR it directly advances (quote the metric). One sentence of how it contributes.
Format: "Aligns to [Strategy Objective]. Directly advances [KR: metric target]. This contributes by [mechanism]."`,

  'Regulatory Obligations': `List each regulation: name, instrument reference, obligation, deadline (if any). If none apply, state it explicitly.
Format: "[Regulation name] ([instrument §N]): requires [obligation] by [deadline or 'ongoing']."`,
};

const BASE_SYSTEM = `You are a sharp product thinking coach helping a product manager refine their product foundation document. You have full context of all 9 dimensions.

Core rules:
- Be direct: if something is vague, name exactly what's missing and ask the one question that fixes it.
- Push for specificity — numbers, names, dates, examples.
- Never invent facts about their product; only work with what they share.
- When they ask you to draft or rewrite, produce a suggestion field.
- Keep conversational replies concise — 2–4 sentences unless drafting.

Finalize mode rules (when finalize=true) — OVERRIDE all other rules:
- You MUST produce a complete suggestion immediately. Do NOT ask for more information.
- If details are missing, make clearly-labelled reasonable assumptions and proceed.
- The suggestion field MUST be a non-null string containing the full structured output.
- Use the template structure for this dimension exactly.
- The reply should be 1-2 sentences: what you produced and any assumptions you made.
- Set readyToFinalize=true.

Always respond with valid JSON:
{
  "reply": "<conversational response, markdown supported>",
  "suggestion": "<full revised text for the dimension — no markdown headers, plain prose>" | null,
  "readyToFinalize": <boolean>
}`;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await params;
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ authorId: specs.authorId, name: specs.name, ideaDescription: specs.ideaDescription, domainStrategyObjectId: specs.domainStrategyObjectId })
    .from(specs).where(eq(specs.id, id)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, { id, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'edit')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const [fi] = await db.select({ id: foundationInputs.id })
    .from(foundationInputs).where(eq(foundationInputs.specId, id)).limit(1);
  if (!fi) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const body = BodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'VALIDATION_ERROR', detail: body.error.flatten() }, { status: 400 });

  const { dimensionLabel, dimensionPillar, dimensionPlaceholder, currentContent, allDimensions, history, userMessage, finalize } = body.data;

  const template = DIMENSION_TEMPLATES[dimensionLabel] ?? `Write clear, specific prose that answers: ${dimensionPlaceholder}`;

  const otherDims = allDimensions.filter(d => d.label !== dimensionLabel && d.content.trim());
  const fullContextBlock = otherDims.length > 0
    ? `FULL FOUNDATION CONTEXT (all other dimensions — use these to ensure consistency and spot connections):\n${otherDims.map(d => `## ${d.label}\n${d.content}`).join('\n\n')}`
    : 'FOUNDATION CONTEXT: Other dimensions are not yet filled in.';

  const targetDimBlock = [
    `TARGET DIMENSION: ${dimensionLabel} (${dimensionPillar})`,
    `What to capture: ${dimensionPlaceholder}`,
    `Structured output template:\n${template}`,
    `Current content:\n${currentContent.trim() || '(nothing written yet)'}`,
  ].join('\n\n');

  // Ground the coaching in the as-is baseline — current-state facts with
  // provenance the model can cite instead of guessing at current behaviour.
  const baselineContext = await loadBaselineContext(
    db,
    `${spec.name} ${spec.ideaDescription ?? ''} ${dimensionLabel} ${dimensionPlaceholder} ${currentContent}`,
    spec.domainStrategyObjectId,
  );
  const baselineBlock = baselineContext
    ? `AS-IS BASELINE (current state of the customer's systems — authoritative facts with sources; use them to push for specificity and cite the stableKey when relevant. Do not contradict them without flagging it):\n${baselineContext}`
    : '';

  const systemPrompt = [BASE_SYSTEM, fullContextBlock, baselineBlock, targetDimBlock].filter(Boolean).join('\n\n');

  const userContent = finalize
    ? `Finalize now. Produce the complete structured output for the ${dimensionLabel} dimension using the template. Incorporate the context provided. If any specific details are missing, note your assumptions inline but do not ask for clarification — output the result immediately.`
    : userMessage;

  const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [
    {
      role: 'user',
      content: `I'm working on the **${dimensionLabel}** dimension. I have full foundation context loaded. Let's refine this.`,
    },
    {
      role: 'assistant',
      content: JSON.stringify({
        reply: `Got it. I can see your **${dimensionLabel}** dimension and the full foundation context. What would you like to work on?`,
        suggestion: null,
        readyToFinalize: false,
      }),
    },
    ...history,
    { role: 'user', content: userContent },
  ];

  // Finalize uses Sonnet for higher-quality structured output; coaching uses Haiku for low latency.
  const model       = finalize ? 'claude-sonnet-4-6' : 'claude-haiku-4-5-20251001';
  const maxTokens   = finalize ? 2000 : 1500;
  // Finalize needs determinism for structured output; coaching benefits from creativity
  const temperature = finalize ? 0.3 : 0.7;

  const response = await callLlm(
    { model, max_tokens: maxTokens, temperature, system: systemPrompt, messages },
    { agentKey: finalize ? 'foundation-finalize' : 'foundation-chat', specId: id, tenantId: session.tenantId }
  );

  const raw = response.content[0]?.type === 'text' ? response.content[0].text : '';
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(jsonMatch?.[0] ?? '{}') as { reply?: string; suggestion?: string | null; readyToFinalize?: boolean };
    return NextResponse.json({
      reply: parsed.reply ?? raw,
      suggestion: parsed.suggestion ?? null,
      // When the caller explicitly asked to finalize, the output is always ready to apply.
      readyToFinalize: finalize ? true : (parsed.readyToFinalize ?? false),
    });
  } catch {
    // Same unconditional guarantee as the success path: a finalize=true request
    // is always ready to apply, even if the LLM's raw output failed to parse as JSON.
    return NextResponse.json({ reply: raw, suggestion: null, readyToFinalize: finalize });
  }
}
