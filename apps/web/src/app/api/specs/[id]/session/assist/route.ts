/**
 * POST /api/specs/[id]/session/assist
 * Returns an AI-drafted response for a specific open challenge on the spec.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { callLlm } from '@/lib/llm';
import { getTenantDb, specs, specVersions, specLayers, challenges, corpusFiles } from '@crucible/db';
import { eq, and, desc } from 'drizzle-orm';
import { z } from 'zod';
import { loadBaselineContext } from '@/lib/baseline-context';

const MODEL = 'claude-sonnet-4-6';

const SYSTEM_PROMPT = `You are a product specification advisor helping authors respond to review challenges. Draft concise, concrete responses — 2-4 sentences — written as if you are the spec author. Be authoritative and direct. Either explain how the spec already handles the challenge, propose a specific fix, or justify why it is acceptable. Return only the response text — no preamble.`;

async function loadCorpusExcerpts(db: ReturnType<typeof getTenantDb>, query: string): Promise<string> {
  try {
    const files = await db.select({ fileName: corpusFiles.fileName, content: corpusFiles.content }).from(corpusFiles);
    if (files.length === 0) return '';
    const keywords = query.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    const scored = files
      .map(f => ({ f, score: keywords.filter(kw => f.content.toLowerCase().includes(kw)).length }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 2);
    return scored.map(({ f }) => `[${f.fileName}]\n${f.content.slice(0, 500)}`).join('\n\n---\n\n');
  } catch {
    return '';
  }
}

const BodySchema = z.object({ challengeId: z.string().min(1) });

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const body = BodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'INVALID' }, { status: 400 });

  const [[spec], [challenge]] = await Promise.all([
    db.select({ name: specs.name, phase: specs.phase, authorId: specs.authorId, domainStrategyObjectId: specs.domainStrategyObjectId })
      .from(specs).where(eq(specs.id, specId)).limit(1),
    db.select({ title: challenges.title, description: challenges.description, suggestion: challenges.suggestion, type: challenges.type, severity: challenges.severity })
      .from(challenges).where(and(eq(challenges.id, body.data.challengeId), eq(challenges.specId, specId))).limit(1),
  ]);

  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (!challenge) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, { id: specId, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'edit')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  // Pull latest spec content + corpus excerpts + as-is baseline in parallel
  const corpusQuery = `${challenge.title} ${challenge.description}`;
  const [latestVersion, corpusExcerpts, baselineContext] = await Promise.all([
    db.select({ id: specVersions.id }).from(specVersions)
      .where(eq(specVersions.specId, specId)).orderBy(desc(specVersions.createdAt)).limit(1)
      .then(r => r[0]),
    loadCorpusExcerpts(db, corpusQuery),
    loadBaselineContext(db, `${spec.name} ${corpusQuery}`, spec.domainStrategyObjectId, 4),
  ]);

  let specContent = '';
  if (latestVersion) {
    const layers = await db.select({ content: specLayers.content, layer: specLayers.layer })
      .from(specLayers).where(eq(specLayers.specVersionId, latestVersion.id));
    specContent = layers.map(l => `## ${l.layer}\n${JSON.stringify(l.content)}`).join('\n\n');
  }

  const prompt = [
    `SPEC: "${spec.name}" (phase: ${spec.phase})`,
    specContent ? `\nSPEC CONTENT (excerpt):\n${specContent.substring(0, 3000)}` : '',
    baselineContext ? `\nAS-IS BASELINE (current state of the customer's systems — authoritative; cite the stableKey when relevant):\n${baselineContext}` : '',
    corpusExcerpts ? `\nCONTEXT LIBRARY (relevant background):\n${corpusExcerpts}` : '',
    `\nCHALLENGE (${challenge.severity} severity, type: ${challenge.type}):`,
    `Title: ${challenge.title}`,
    `Description: ${challenge.description}`,
    challenge.suggestion ? `Suggested fix: ${challenge.suggestion}` : '',
    '\nDraft a response that directly addresses this challenge.',
  ].filter(Boolean).join('\n');

  const result = await callLlm(
    { model: MODEL, max_tokens: 400, temperature: 0.7, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: prompt }] },
    { agentKey: 'session-assist', specId, tenantId: session.tenantId },
  );

  const suggestion = result.content[0]?.type === 'text' ? result.content[0].text.trim() : '';
  return NextResponse.json({ suggestion });
}
