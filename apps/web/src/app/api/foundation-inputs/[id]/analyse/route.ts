import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireZdr, ZdrRequiredError } from '@/lib/auth/requireZdr';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { callLlm } from '@/lib/llm';
import { withLogging } from '@/lib/withLogging';
import { getTenantDb } from '@crucible/db';
import { foundationDimensions, foundationInputs, specs } from '@crucible/db';
import { eq } from 'drizzle-orm';
import type { AnyDimensionLabel } from '@/lib/foundation-dimensions';

// ─── Per-dimension assessment questions ───────────────────────────────────────

// Record is keyed by AnyDimensionLabel — TypeScript enforces completeness when labels are renamed.
const DIMENSION_QUESTIONS: Record<AnyDimensionLabel, string> = {
  'Outcome / Purpose':      'Is the outcome specific and measurable — not just what you want to do, but the quantified result for a named customer?',
  'Friction / Problem':     'Is the pain quantified with evidence? Does it explain how bad the problem is, not just that it exists?',
  'Why Now':                'Is there a specific trigger, deadline, or event — not just "it is important"?',
  'Alternatives Considered':'Are the alternatives named with explicit reasons why they were rejected?',
  'Business Case':          'Is there a quantified value (£, %, time saved) and a named sponsor who is asking for this?',
  'Rollout Scope':          'Is the first cohort named with specific criteria? Is the phasing concrete enough to plan against?',
  'Solution Scope':         'Are the non-goals as explicit as the goals? Could a developer read this and know what NOT to build?',
  'Strategic Alignment':    'Is the link to a specific strategy object traceable? Does it name the KR this contributes to?',
  'Regulatory Obligations': 'Are the regulatory instruments cited specifically (not just "we need to be compliant")? Are enforcement deadlines named?',
};

// ─── Pillar agent groups ───────────────────────────────────────────────────────

const SHARED_ASSESSMENT_RULES = `Classify each dimension as:
- "Strong": specific, grounded, answers the question with enough detail to proceed without challenge
- "NeedsDepth": content exists but is too vague, generic, or missing key specifics
- "Missing": no content, a placeholder, or completely off-topic

One direct sentence per dimension explaining exactly what is weak or missing. Name the specific gap — not a generic instruction.

Return a JSON array only, no markdown, no prose:
[{"index": number, "classification": "Strong"|"NeedsDepth"|"Missing", "reason": "string"}]`;

type PillarGroup = { name: string; labels: AnyDimensionLabel[]; expertise: string };

const PILLAR_GROUPS: PillarGroup[] = [
  {
    name: 'Desirability',
    labels: ['Outcome / Purpose', 'Friction / Problem', 'Why Now', 'Alternatives Considered'],
    expertise: 'user needs, problem evidence, urgency signals, and option analysis. You look for: measurable outcomes with named beneficiaries, quantified pain with root cause, specific trigger events or deadlines, and alternatives named with explicit rejection reasons.',
  },
  {
    name: 'Viability',
    labels: ['Business Case', 'Rollout Scope'],
    expertise: 'financial value and delivery planning. You look for: quantified value (£, %, time) with a named sponsor, phased cohort definitions with specific inclusion criteria and timelines.',
  },
  {
    name: 'Feasibility',
    labels: ['Solution Scope'],
    expertise: 'technical boundaries and build scope. You look for: explicit non-goals stated as clearly as goals, scope tight enough that a developer could determine what NOT to build.',
  },
  {
    name: 'Strategic Fit & Regulatory',
    labels: ['Strategic Alignment', 'Regulatory Obligations'],
    expertise: 'strategy traceability and compliance obligations. You look for: a named strategy object and specific KR the initiative advances, regulatory instruments cited by name with enforcement deadlines (not just "we need to comply").',
  },
];

type AssessmentRow = { index: number; classification: string; reason: string };

async function assessPillar(
  group: PillarGroup,
  dims: Array<{ dimensionIndex: number; label: string; content: string; wordCount: number }>,
  meta: { specId: string; tenantId: string },
): Promise<AssessmentRow[]> {
  if (dims.length === 0) return [];

  const userContent = dims.map(d => {
    const question = DIMENSION_QUESTIONS[d.label as AnyDimensionLabel] ?? `Does this adequately address: ${d.label}?`;
    return `INDEX ${d.dimensionIndex} — ${d.label}\nAssess against: ${question}\nContent: ${d.content}`;
  }).join('\n\n---\n\n');

  const system = `You are a ${group.name} specialist assessing product foundation inputs. Your expertise covers ${group.expertise}\n\n${SHARED_ASSESSMENT_RULES}`;

  try {
    const response = await callLlm(
      { model: 'claude-haiku-4-5-20251001', max_tokens: 800, temperature: 0.3, system, messages: [{ role: 'user', content: userContent }] },
      { agentKey: `foundation-assessor-${group.name.toLowerCase().replace(/\s+&\s+|\s+/g, '-')}`, specId: meta.specId, tenantId: meta.tenantId },
    );
    const text = response.content[0]?.type === 'text' ? response.content[0].text : '[]';
    const match = text.match(/\[[\s\S]*\]/);
    return JSON.parse(match?.[0] ?? '[]') as AssessmentRow[];
  } catch {
    // Fallback: word-count heuristic per dimension
    return dims.map(d => ({
      index: d.dimensionIndex,
      classification: d.wordCount < 30 ? 'NeedsDepth' : 'Strong',
      reason: 'Quality assessment unavailable.',
    }));
  }
}

async function synthesisePlan(
  allResults: Array<{ label: string; classification: string; reason: string }>,
  meta: { specId: string; tenantId: string },
): Promise<string> {
  const needsWork = allResults.filter(r => r.classification !== 'Strong');

  if (needsWork.length === 0) {
    return 'All dimensions assessed as strong. Crucible will run a light consistency pass only.';
  }

  const summary = allResults
    .map(r => `${r.label}: ${r.classification} — ${r.reason}`)
    .join('\n');

  try {
    const response = await callLlm(
      {
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 200,
        temperature: 0.7,
        system: 'You are a product strategy coach. Given dimension assessments, write exactly 2 sentences: (1) the primary area needing work and why it matters for the spec, (2) what the author should tackle first and why. Be direct, specific, and encouraging. No markdown, no lists.',
        messages: [{ role: 'user', content: `Assessments:\n${summary}\n\nWrite the challenge plan narrative.` }],
      },
      { agentKey: 'foundation-assessor-synthesis', specId: meta.specId, tenantId: meta.tenantId },
    );
    const text = response.content[0]?.type === 'text' ? response.content[0].text.trim() : '';
    return text || `Challenges will focus on ${needsWork.length} area${needsWork.length !== 1 ? 's' : ''}: ${needsWork.map(r => r.label).join(', ')}.`;
  } catch {
    return `Challenges will focus on ${needsWork.length} area${needsWork.length !== 1 ? 's' : ''}: ${needsWork.map(r => r.label).join(', ')}.`;
  }
}

// ─── Route handler ─────────────────────────────────────────────────────────────

async function handler(_req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await params;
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

  const [spec] = await db.select({ authorId: specs.authorId })
    .from(specs).where(eq(specs.id, id)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, { id, authorId: spec.authorId }, session);
  if (!hasCapability(access, 'edit')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const [fi] = await db.select().from(foundationInputs)
    .where(eq(foundationInputs.specId, id)).limit(1);
  if (!fi) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const dims = await db.select().from(foundationDimensions)
    .where(eq(foundationDimensions.foundationInputId, fi.id))
    .orderBy(foundationDimensions.dimensionIndex);

  // Empty dimensions are Missing without an LLM call
  const emptyResults: AssessmentRow[] = dims
    .filter(d => d.wordCount === 0)
    .map(d => ({ index: d.dimensionIndex, classification: 'Missing', reason: 'Nothing written yet — Crucible will challenge this area specifically.' }));

  const nonEmpty = dims.filter(d => d.wordCount > 0);

  const meta = { specId: id, tenantId: session.tenantId };
  let aiResults: AssessmentRow[] = [];

  if (nonEmpty.length > 0) {
    if (!process.env['ANTHROPIC_API_KEY']) {
      // No API key — word-count fallback
      aiResults = nonEmpty.map(d => ({
        index: d.dimensionIndex,
        classification: d.wordCount < 30 ? 'NeedsDepth' : 'Strong',
        reason: d.wordCount < 30 ? 'Add more specific detail.' : 'Sufficient for now.',
      }));
    } else {
      // Run one specialist agent per pillar in parallel
      const pillarCalls = PILLAR_GROUPS.map(group => {
        const pillarDims = nonEmpty
          .filter(d => (group.labels as string[]).includes(d.label))
          .map(d => ({ dimensionIndex: d.dimensionIndex, label: d.label, content: d.content ?? '', wordCount: d.wordCount ?? 0 }));
        return assessPillar(group, pillarDims, meta);
      });

      const pillarResults = await Promise.all(pillarCalls);
      aiResults = pillarResults.flat();
    }
  }

  const indexToLabel = Object.fromEntries(dims.map(d => [d.dimensionIndex, d.label]));
  const allResults = [...emptyResults, ...aiResults]
    .sort((a, b) => a.index - b.index)
    .map(r => ({ ...r, label: indexToLabel[r.index] ?? `Dimension ${r.index}` }));

  // Synthesis runs after pillar agents complete — produces a narrative challenge plan
  const challengePlan = await synthesisePlan(allResults, meta);

  const targeted = allResults.filter(r => r.classification !== 'Strong');
  const accepted  = allResults.filter(r => r.classification === 'Strong');

  return NextResponse.json({ targeted, accepted, challengePlan, dimensions: allResults });
}

export const POST = withLogging(handler);
