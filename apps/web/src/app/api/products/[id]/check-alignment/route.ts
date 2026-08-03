import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, portfolioNodes } from '@crucible/db';
import { and, eq } from 'drizzle-orm';
import { callLlm } from '@/lib/llm';
import { z } from 'zod';

const BodySchema = z.object({
  domainName: z.string().max(100).optional(),
  domainObjective: z.string().min(10).max(500),
  domainKrs: z.array(z.object({
    name: z.string().min(1),
    target: z.number().positive(),
    unit: z.string().min(1),
  })).min(1).max(5),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();

  const body = await request.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const { id: productId } = await params;
  const db = getTenantDb(session.tenantId);

  const [product] = await db
    .select({ objectiveText: portfolioNodes.objectiveText, name: portfolioNodes.name })
    .from(portfolioNodes)
    .where(and(eq(portfolioNodes.id, productId), eq(portfolioNodes.level, 'product'), eq(portfolioNodes.status, 'active')))
    .limit(1);

  if (!product) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const { domainName, domainObjective, domainKrs } = parsed.data;
  const krLines = domainKrs.map(kr => `  - ${kr.name}: target ${kr.target} ${kr.unit}`).join('\n');

  const prompt = `You are reviewing a proposed domain OKR for a product team. Assess whether it logically contributes to the product objective.

Product objective: "${product.objectiveText}"

Proposed domain${domainName ? ` ("${domainName}")` : ''}:
Objective: "${domainObjective}"
Key results:
${krLines}

Respond with JSON only — no explanation outside the JSON:
{"aligned": true or false, "confidence": "high" or "medium" or "low", "message": "One sentence: either confirm the logical link or name the specific gap."}`;

  try {
    const response = await callLlm(
      { model: 'claude-haiku-4-5-20251001', max_tokens: 256, messages: [{ role: 'user', content: prompt }] },
      { agentKey: 'domain_alignment_check', tenantId: session.tenantId },
    );

    const raw = response.content[0]?.type === 'text' ? response.content[0].text.trim() : '';
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in response');

    const result = JSON.parse(jsonMatch[0]) as { aligned: boolean; confidence: string; message: string };
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ aligned: true, confidence: 'low', message: 'Could not assess alignment — check manually.' });
  }
}
