import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireZdr, ZdrRequiredError } from '@/lib/auth/requireZdr';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { callLlm } from '@/lib/llm';
import { withLogging } from '@/lib/withLogging';
import {
  getTenantDb, specs, portfolioNodes, keyResults, guardrails,
  foundationInputs, foundationDimensions, baselineItems,
} from '@crucible/db';
import type { ImpactMapItem } from '@crucible/db';
import { and, desc, eq, gt, inArray, isNull, ne, or } from 'drizzle-orm';

type Fact = { text: string; sourceType: 'prior_spec' | 'key_result' | 'guardrail'; sourceLabel: string };
type BaselineMatch = { kind: string; stableKey: string; summary: string; detail: string | null };
type GroundingResult = {
  ideaDescription: string;
  domain: { id: string; name: string; objectiveText: string } | null;
  facts: Fact[];
  gaps: Array<{ text: string }>;
  openQuestions: Array<{ text: string }>;
  impactMap: ImpactMapItem[];
  priorSpecsConsidered: number;
  llmAvailable: boolean;
};

const MAX_PRIOR_SPECS = 5;
const MAX_DIM_CONTENT_CHARS = 300;
const MAX_BASELINE_MATCHES = 8;

const DELTA_TYPES = ['NEW', 'MODIFIED', 'RETIRED', 'UNCHANGED', 'CONSTRAINS', 'OPEN'] as const;

function scoreBaselineMatches(ideaDescription: string, rows: BaselineMatch[]): BaselineMatch[] {
  const keywords = ideaDescription.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  return rows
    .map(item => {
      const haystack = `${item.stableKey} ${item.summary} ${item.detail ?? ''}`.toLowerCase();
      const score = keywords.filter(kw => haystack.includes(kw)).length;
      return { item, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_BASELINE_MATCHES)
    .map(({ item }) => item);
}

function parseImpactMap(raw: unknown, matched: BaselineMatch[]): ImpactMapItem[] {
  if (!Array.isArray(raw)) return [];
  const byStableKey = new Map(matched.map(m => [m.stableKey, m]));
  const rows: ImpactMapItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as { stableKey?: unknown; deltaType?: unknown; note?: unknown };
    if (typeof e.stableKey !== 'string') continue;
    const item = byStableKey.get(e.stableKey);
    if (!item) continue;
    const deltaType = typeof e.deltaType === 'string' && (DELTA_TYPES as readonly string[]).includes(e.deltaType)
      ? e.deltaType as ImpactMapItem['deltaType']
      : 'OPEN';
    rows.push({
      stableKey: item.stableKey,
      kind: item.kind,
      summary: item.summary,
      deltaType,
      note: typeof e.note === 'string' ? e.note : '',
    });
  }
  return rows;
}

function fallbackImpactMap(matched: BaselineMatch[]): ImpactMapItem[] {
  return matched.map(item => ({
    stableKey: item.stableKey,
    kind: item.kind,
    summary: item.summary,
    deltaType: 'OPEN' as const,
    note: 'AI classification unavailable — review manually',
  }));
}

const SYSTEM_PROMPT = `You are Crucible's grounding assistant. Given a new idea description, the domain's strategic objective, key results, guardrails, excerpts from prior specs in this same domain, and a list of current-state baseline elements relevant to the idea, produce four things:
(1) facts — concrete things Crucible already knows that are directly relevant to this idea, each citing its source (a prior spec's name, "Domain OKR", or "Guardrail");
(2) gaps — specific things NOT known from the provided data that matter for evaluating this idea;
(3) openQuestions — clarifying questions the author should resolve;
(4) impactMap — for each element in the CURRENT-STATE BASELINE list, classify how the idea relates to it: MODIFIED (the idea changes it), CONSTRAINS (the existing rule or decision bounds the idea), UNCHANGED (related but unaffected), RETIRED (the idea removes it), NEW (the idea introduces something with no current-state equivalent and this element would be superseded), OPEN (uncertain — when in doubt use OPEN).

Ground every fact strictly in the supplied data — never invent a fact about this tenant's business. If the provided context is thin or empty, say so explicitly as a gap rather than fabricating detail. You may draw on general product/industry knowledge only to explain *why* something is a gap, never to assert it as fact.

Return JSON only, no markdown, no prose:
{"facts":[{"text":"string","sourceType":"prior_spec"|"key_result"|"guardrail","sourceLabel":"string"}],"gaps":[{"text":"string"}],"openQuestions":[{"text":"string"}],"impactMap":[{"stableKey":"string","deltaType":"NEW"|"MODIFIED"|"RETIRED"|"UNCHANGED"|"CONSTRAINS"|"OPEN","note":"string"}]}`;

async function handler(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id: specId } = await params;
  let session;
  try {
    session = await requireZdr();
  } catch (e) {
    if (e instanceof ZdrRequiredError) {
      return NextResponse.json({ error: 'ZDR_REQUIRED' }, { status: 403 });
    }
    throw e;
  }

  const db = getTenantDb(session.tenantId);

  const [spec] = await db
    .select({
      id: specs.id,
      authorId: specs.authorId,
      ideaDescription: specs.ideaDescription,
      domainStrategyObjectId: specs.domainStrategyObjectId,
    })
    .from(specs)
    .where(eq(specs.id, specId))
    .limit(1);

  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, spec, session);
  if (!hasCapability(access, 'edit')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const ideaDescription = spec.ideaDescription ?? '';

  const [domainNode] = await db
    .select({ id: portfolioNodes.id, name: portfolioNodes.name, objectiveText: portfolioNodes.objectiveText })
    .from(portfolioNodes)
    .where(eq(portfolioNodes.id, spec.domainStrategyObjectId))
    .limit(1);

  const krs = await db
    .select({ id: keyResults.id, name: keyResults.name, target: keyResults.target, current: keyResults.current, unit: keyResults.unit })
    .from(keyResults)
    .where(eq(keyResults.nodeId, spec.domainStrategyObjectId));

  const domainGuardrails = await db
    .select({ id: guardrails.id, text: guardrails.text })
    .from(guardrails)
    .where(eq(guardrails.nodeId, spec.domainStrategyObjectId));

  const priorSpecs = await db
    .select({ id: specs.id, name: specs.name })
    .from(specs)
    .where(and(
      eq(specs.domainStrategyObjectId, spec.domainStrategyObjectId),
      inArray(specs.status, ['active', 'published']),
      ne(specs.id, specId),
    ))
    .orderBy(desc(specs.updatedAt))
    .limit(MAX_PRIOR_SPECS);

  const priorSpecIds = priorSpecs.map(s => s.id);
  const priorFIs = priorSpecIds.length === 0 ? [] : await db
    .select({ id: foundationInputs.id, specId: foundationInputs.specId })
    .from(foundationInputs)
    .where(inArray(foundationInputs.specId, priorSpecIds));

  const fiIdToSpecId = Object.fromEntries(priorFIs.map(fi => [fi.id, fi.specId]));
  const fiIds = priorFIs.map(fi => fi.id);
  const priorDims = fiIds.length === 0 ? [] : await db
    .select({ foundationInputId: foundationDimensions.foundationInputId, label: foundationDimensions.label, content: foundationDimensions.content })
    .from(foundationDimensions)
    .where(and(
      inArray(foundationDimensions.foundationInputId, fiIds),
      gt(foundationDimensions.wordCount, 0),
    ));

  const specNameById = Object.fromEntries(priorSpecs.map(s => [s.id, s.name]));
  const priorSpecDigest = priorSpecs.map(s => {
    const dims = priorDims
      .filter(d => fiIdToSpecId[d.foundationInputId] === s.id)
      .map(d => `  ${d.label}: ${(d.content ?? '').slice(0, MAX_DIM_CONTENT_CHARS)}`)
      .join('\n');
    return `Prior spec "${s.name}":\n${dims || '  (no populated dimensions)'}`;
  }).join('\n\n');

  const baselineRows = await db
    .select({
      kind: baselineItems.kind,
      stableKey: baselineItems.stableKey,
      summary: baselineItems.summary,
      detail: baselineItems.detail,
    })
    .from(baselineItems)
    .where(and(
      eq(baselineItems.status, 'active'),
      or(eq(baselineItems.domainNodeId, spec.domainStrategyObjectId), isNull(baselineItems.domainNodeId)),
    ));

  const matchedBaseline = scoreBaselineMatches(ideaDescription, baselineRows);

  async function persistImpactMap(rows: ImpactMapItem[]): Promise<void> {
    await db.update(specs).set({ impactMap: rows }).where(eq(specs.id, specId));
  }

  function fallbackResult(llmAvailable: boolean): GroundingResult {
    const facts: Fact[] = [];
    if (domainNode) {
      facts.push({ text: domainNode.objectiveText, sourceType: 'key_result', sourceLabel: 'Domain OKR' });
    }
    for (const kr of krs) {
      facts.push({ text: `${kr.name}: ${kr.current}/${kr.target} ${kr.unit}`, sourceType: 'key_result', sourceLabel: 'Domain OKR' });
    }
    for (const g of domainGuardrails) {
      facts.push({ text: g.text, sourceType: 'guardrail', sourceLabel: 'Guardrail' });
    }
    for (const s of priorSpecs) {
      const outcomeDim = priorDims.find(d => fiIdToSpecId[d.foundationInputId] === s.id && d.label === 'Outcome / Purpose');
      facts.push({
        text: outcomeDim ? `${s.name}: ${(outcomeDim.content ?? '').slice(0, MAX_DIM_CONTENT_CHARS)}` : s.name,
        sourceType: 'prior_spec',
        sourceLabel: s.name,
      });
    }
    return {
      ideaDescription,
      domain: domainNode ?? null,
      facts,
      gaps: [],
      openQuestions: [],
      impactMap: fallbackImpactMap(matchedBaseline),
      priorSpecsConsidered: priorSpecs.length,
      llmAvailable,
    };
  }

  if (!process.env['ANTHROPIC_API_KEY']) {
    const result = fallbackResult(false);
    await persistImpactMap(result.impactMap);
    return NextResponse.json(result);
  }

  const userContent = `IDEA: ${ideaDescription}

DOMAIN OBJECTIVE: ${domainNode ? `${domainNode.name} — ${domainNode.objectiveText}` : '(no domain objective found)'}

KEY RESULTS:
${krs.length > 0 ? krs.map(kr => `- ${kr.name}: ${kr.current}/${kr.target} ${kr.unit}`).join('\n') : '(none)'}

GUARDRAILS:
${domainGuardrails.length > 0 ? domainGuardrails.map(g => `- ${g.text}`).join('\n') : '(none)'}

CURRENT-STATE BASELINE:
${matchedBaseline.length > 0 ? matchedBaseline.map(m => `- ${m.stableKey} [${m.kind}] ${m.summary}`).join('\n') : '(none)'}

PRIOR SPECS IN THIS DOMAIN:
${priorSpecDigest || '(none)'}`;

  try {
    const response = await callLlm(
      { model: 'claude-haiku-4-5-20251001', max_tokens: 1600, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: userContent }] },
      { agentKey: 'idea-surfacer', specId, tenantId: session.tenantId },
    );
    const text = response.content[0]?.type === 'text' ? response.content[0].text : '{}';
    const match = text.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(match?.[0] ?? '{}') as { facts?: Fact[]; gaps?: Array<{ text: string }>; openQuestions?: Array<{ text: string }>; impactMap?: unknown };
    const impactMap = parseImpactMap(parsed.impactMap, matchedBaseline);
    await persistImpactMap(impactMap);

    return NextResponse.json({
      ideaDescription,
      domain: domainNode ?? null,
      facts: parsed.facts ?? [],
      gaps: parsed.gaps ?? [],
      openQuestions: parsed.openQuestions ?? [],
      impactMap,
      priorSpecsConsidered: priorSpecs.length,
      llmAvailable: true,
    } satisfies GroundingResult);
  } catch {
    const result = fallbackResult(false);
    await persistImpactMap(result.impactMap);
    return NextResponse.json(result);
  }
}

export const POST = withLogging(handler);
