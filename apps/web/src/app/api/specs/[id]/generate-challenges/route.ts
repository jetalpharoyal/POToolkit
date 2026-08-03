/**
 * POST /api/specs/[id]/generate-challenges
 * Uses the spec's current phase, foundation/layer content, and tenant context
 * library to generate AI challenges targeted at that phase. Inserts them into
 * the challenges table.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { callLlm } from '@/lib/llm';
import {
  getTenantDb, specs, specVersions, specLayers, challenges,
  foundationInputs, foundationDimensions,
} from '@crucible/db';
import { eq, desc, ne, and } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { PHASE_LABELS } from '@/lib/phases';
import { corpusFiles } from '@crucible/db';
import { loadBaselineContext } from '@/lib/baseline-context';

async function loadCorpusExcerpts(db: ReturnType<typeof getTenantDb>, query: string): Promise<string> {
  try {
    const files = await db.select({
      fileName: corpusFiles.fileName,
      content: corpusFiles.content,
    }).from(corpusFiles);

    if (files.length === 0) return '';

    const keywords = query.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    const scored = files
      .map(f => ({
        f,
        score: keywords.filter(kw => f.content.toLowerCase().includes(kw)).length,
      }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    const top = scored.length > 0 ? scored.map(({ f }) => f) : files.slice(0, 2);
    return top.map(f => `[${f.fileName}]\n${f.content.slice(0, 800)}`).join('\n\n---\n\n');
  } catch {
    return '';
  }
}

const MODEL = 'claude-sonnet-4-6';

const SYSTEM_PROMPT = `You are a senior product reviewer generating targeted challenge questions for product specifications. Every challenge must be directly grounded in the specific spec content — no generic best-practice advice.

Output format: JSON array only, no markdown, no preamble. Follow the schema exactly.`;

const PHASE_FOCUS: Record<string, string> = {
  framing:     'product framing — scope, persona fit, competitive positioning, go-to-market assumptions',
  journey:     'user journeys — step completeness, actor coverage, edge-case paths, success metrics',
  process:     'business process — workflow gaps, handoff risks, approval chains, operational constraints',
  data:        'data model — entity relationships, data ownership, retention, migration, privacy risks',
  edge_cases:  'edge cases — error states, boundary conditions, concurrency issues, failure modes',
  nfr:         'non-functional requirements — performance targets, scalability, availability, security posture',
  regulatory:  'regulatory and compliance — data protection, industry regulations, audit requirements, consent flows',
};

type GeneratedChallenge = {
  title: string;
  description: string;
  suggestion: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  type: 'assumption' | 'design_risk' | 'security' | 'regulatory' | 'technical' | 'market';
  isBlocking: boolean;
};

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db
    .select({ id: specs.id, name: specs.name, phase: specs.phase, playbook: specs.playbook, ideaDescription: specs.ideaDescription, authorId: specs.authorId, domainStrategyObjectId: specs.domainStrategyObjectId })
    .from(specs).where(eq(specs.id, specId)).limit(1);

  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, spec, session);
  if (!hasCapability(access, 'edit')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const phaseFocus = PHASE_FOCUS[spec.phase];
  if (!phaseFocus) {
    return NextResponse.json({ error: 'INVALID_PHASE', message: 'Challenge generation is only available for session phases' }, { status: 400 });
  }

  // Gather context: foundation dimensions + latest spec layers + corpus + prior challenges
  const query = `${spec.name} ${spec.ideaDescription ?? ''} ${phaseFocus}`;
  const [foundationInput, latestVersion, corpusExcerpts, baselineContext, priorChallenges] = await Promise.all([
    db.select({ id: foundationInputs.id }).from(foundationInputs).where(eq(foundationInputs.specId, specId)).limit(1).then(r => r[0] ?? null),
    db.select({ id: specVersions.id }).from(specVersions).where(eq(specVersions.specId, specId)).orderBy(desc(specVersions.versionNumber)).limit(1).then(r => r[0] ?? null),
    loadCorpusExcerpts(db, query),
    loadBaselineContext(db, query, spec.domainStrategyObjectId),
    db.select({ title: challenges.title }).from(challenges)
      .where(and(eq(challenges.specId, specId), ne(challenges.phase, spec.phase))),
  ]);

  let foundationContext = '';
  if (foundationInput) {
    const dims = await db.select({ label: foundationDimensions.label, content: foundationDimensions.content })
      .from(foundationDimensions)
      .where(eq(foundationDimensions.foundationInputId, foundationInput.id));
    foundationContext = dims
      .filter(d => d.content?.trim())
      .map(d => `${d.label}: ${d.content}`)
      .join('\n');
  }

  let layerContext = '';
  if (latestVersion) {
    const layers = await db.select({ layer: specLayers.layer, content: specLayers.content })
      .from(specLayers).where(eq(specLayers.specVersionId, latestVersion.id));
    layerContext = layers.map(l => `## ${l.layer}\n${JSON.stringify(l.content)}`).join('\n\n');
  }

  const priorTitles = priorChallenges.map(c => c.title);

  const prompt = [
    `SPEC: "${spec.name}"`,
    `PHASE: ${PHASE_LABELS[spec.phase] ?? spec.phase}`,
    `PHASE FOCUS: ${phaseFocus}`,
    spec.ideaDescription ? `\nIDEA:\n${spec.ideaDescription}` : '',
    foundationContext ? `\nFOUNDATION DIMENSIONS:\n${foundationContext}` : '',
    layerContext ? `\nSPEC LAYERS (excerpt):\n${layerContext.substring(0, 3000)}` : '',
    baselineContext ? `\nAS-IS BASELINE (current state of the customer's systems — authoritative; cite the stableKey when a challenge relates to one):\n${baselineContext}` : '',
    corpusExcerpts ? `\nCONTEXT LIBRARY (excerpts — background only, not ground truth):\n${corpusExcerpts}` : '',
    priorTitles.length > 0 ? `\nALREADY RAISED IN PRIOR PHASES (do not duplicate):\n${priorTitles.map(t => `- ${t}`).join('\n')}` : '',
    `\nGenerate exactly 4-6 sharp, specific challenges for the ${PHASE_LABELS[spec.phase]} phase. Each challenge must:
- Be directly relevant to the spec content above (not generic)
- Identify a concrete gap, risk, or untested assumption
- Include a specific, actionable suggestion for resolution
- Be distinct from the others (no overlap)
- Where relevant, reference the as-is baseline (by stableKey) or the context library — flag if either appears outdated or contradicted

Return a JSON array (and nothing else):
[
  {
    "title": "Short title under 80 chars",
    "description": "2-3 sentence description of the specific gap or risk in this spec",
    "suggestion": "1-2 sentence concrete suggestion for resolution",
    "severity": "critical|high|medium|low",
    "type": "assumption|design_risk|security|regulatory|technical|market",
    "isBlocking": true|false
  }
]
Only isBlocking=true for severity critical or high risks that would block launch.`,
  ].filter(Boolean).join('\n');

  const result = await callLlm(
    { model: MODEL, max_tokens: 2000, temperature: 0.3, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: prompt }] },
    { agentKey: 'generate-challenges', specId, tenantId: session.tenantId },
  );

  const rawText = result.content[0]?.type === 'text' ? result.content[0].text.trim() : '';
  let generated: GeneratedChallenge[] = [];

  try {
    // Handle both bare JSON arrays and markdown-fenced responses
    const jsonMatch = rawText.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/) ?? rawText.match(/(\[[\s\S]*\])/);
    const jsonStr = jsonMatch?.[1] ?? jsonMatch?.[0];
    if (jsonStr) generated = JSON.parse(jsonStr) as GeneratedChallenge[];
  } catch {
    return NextResponse.json({ error: 'PARSE_ERROR', raw: rawText }, { status: 500 });
  }

  if (!generated.length) {
    return NextResponse.json({ error: 'NO_CHALLENGES' }, { status: 500 });
  }

  const now = new Date();
  const rows = generated.map(c => ({
    id: randomUUID(),
    specId,
    source: 'ai_session' as const,
    type: c.type,
    severity: c.severity,
    phase: spec.phase,
    title: c.title,
    description: c.description,
    suggestion: c.suggestion,
    status: 'open' as const,
    isBlocking: c.isBlocking,
    createdAt: now,
    updatedAt: now,
  }));

  await db.insert(challenges).values(rows);

  return NextResponse.json({ count: rows.length, challenges: rows, usedCorpus: corpusExcerpts.length > 0, usedBaseline: baselineContext.length > 0 });
}
