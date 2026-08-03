/**
 * Spec Artifact Synthesizer — REQ-015, REQ-016.
 * Generates the five-layer spec artifact from elicitation session history.
 * Uses claude-sonnet-4-6 per layer. Output is JSONB — flexible across schema versions.
 * The artifact is the single source of truth; all rendered outputs are generated views.
 */
import { randomUUID } from 'node:crypto';
import { anthropic, MODELS } from './anthropic.js';
import {
  getTenantDb, specVersions, specLayers, elicitationSessions,
  foundationDimensions, foundationInputs, challengeLedger, assumptions,
} from '@crucible/db';
import { eq, and } from 'drizzle-orm';

const LAYER_PROMPTS = {
  L1: `Extract the L1 Strategic Intent layer from this spec session data.
Output JSON: {
  "title": "Strategic Intent",
  "summary": "string — 2–4 sentence narrative linking the initiative to portfolio OKRs",
  "outcomeStatement": "string — single precise outcome with measurable target, population, and deadline",
  "keyResultLinks": [{ "krId": "string", "krName": "string", "contribution": "Primary|Secondary|Indirect" }],
  "inScope": ["string — each item is one capability or integration that will be delivered"],
  "outOfScope": ["string — each item explicitly excluded from this initiative"]
}
Derive from session data only — do not invent content.`,

  L2: `Extract the L2 User Journeys layer from this spec session data.
Output JSON: {
  "title": "User Journeys",
  "journeys": [{
    "id": "string — j1, j2, etc.",
    "name": "string — short journey name",
    "actor": "string — who performs this journey",
    "steps": ["string — each step is one observable action or system event"],
    "successMetric": "string — measurable outcome for this journey"
  }]
}
Include the primary happy path and all key exception/fallback journeys.`,

  L3: `Extract the L3 Business Rules & Constraints layer from this spec session data.
Output JSON: {
  "title": "Business Rules & Constraints",
  "rules": [{
    "id": "string — BR-XXX-NNN format",
    "category": "string — e.g. Eligibility, Identity Verification, Data Retention",
    "rule": "string — precise, unambiguous rule statement with error codes where applicable"
  }],
  "systemBehaviors": [{
    "id": "string — SB-XXX-NNN format",
    "trigger": "string — the event or condition that initiates this behavior, starting with 'When'",
    "action": "string — exactly what the system does: API calls made, state transitions, data written, side-effects triggered",
    "errorBehavior": "string — what happens when the action fails, times out, or returns unexpected data; include fallback UI copy and error codes"
  }],
  "regulatoryConstraints": ["string — each item is one regulatory obligation with regime citation"]
}
systemBehaviors captures feature-level system interactions: 'When X happens, the system calls Y, writes Z, and shows message M. On failure: ...' These are the behaviors a developer needs that are currently missing from business rules and journey steps.`,

  L4: `Extract the L4 Data & Domain Model layer from this spec session data.
Output JSON: {
  "title": "Data & Domain Model",
  "entities": [{
    "name": "string",
    "description": "string — one sentence purpose",
    "fields": [{ "name": "string", "type": "string", "notes": "string — constraints, FK references, nullability" }]
  }],
  "dataFlows": ["string — each item describes one end-to-end data movement between actor/system/entity"],
  "retentionRules": ["string — each item is one data retention or deletion obligation with regulatory citation"]
}
Derive entities from the journeys, rules, and session data — model what is actually created, read, or mutated.`,

  L5: `Generate the L5 Acceptance Criteria layer from this spec session data.
Output JSON: {
  "title": "Acceptance Criteria",
  "criteria": [{
    "id": "string — AC-NNN",
    "priority": "MUST|SHOULD|COULD",
    "given": "string",
    "when": "string",
    "then": "string — must contain a measurable predicate: numeric threshold, named status, or specific system state"
  }],
  "nfrs": [{
    "id": "string — NFR-NNN",
    "category": "string — Performance|Availability|Security|Data Retention",
    "given": "string",
    "when": "string",
    "then": "string — with numeric threshold or named regulatory obligation"
  }]
}
CRITICAL: No vague criteria ("should handle gracefully", "works correctly") — these fail AC linting.`,
};

async function synthesiseLayer(
  layer: keyof typeof LAYER_PROMPTS,
  sessionContext: string,
): Promise<Record<string, unknown>> {
  const response = await anthropic.messages.create({
    model: MODELS.challenge,
    max_tokens: 2000,
    messages: [{ role: 'user', content: `${LAYER_PROMPTS[layer]}\n\nSESSION DATA:\n${sessionContext}` }],
  });

  const text = response.content[0]?.type === 'text' ? response.content[0].text : '{}';
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    return JSON.parse(jsonMatch?.[0] ?? '{}') as Record<string, unknown>;
  } catch {
    return { error: 'synthesis_parse_failed', raw: text.substring(0, 500) };
  }
}

async function buildSessionContext(db: ReturnType<typeof getTenantDb>, specId: string): Promise<string> {
  const [session] = await db.select().from(elicitationSessions)
    .where(eq(elicitationSessions.specId, specId)).limit(1);

  const [foundationInput] = await db.select().from(foundationInputs)
    .where(eq(foundationInputs.specId, specId)).limit(1);

  let dims: Array<{ label: string; content: string }> = [];
  if (foundationInput) {
    dims = await db.select({ label: foundationDimensions.label, content: foundationDimensions.content })
      .from(foundationDimensions)
      .where(eq(foundationDimensions.foundationInputId, foundationInput.id));
  }

  const challenges = await db.select({
    challengeText: challengeLedger.challengeText,
    response: challengeLedger.response,
    phase: challengeLedger.phase,
  }).from(challengeLedger).where(eq(challengeLedger.specId, specId));

  const openAssumptions = await db.select({ text: assumptions.text, owner: assumptions.owner })
    .from(assumptions).where(and(eq(assumptions.specId, specId), eq(assumptions.status, 'open')));

  return [
    '=== FOUNDATION INPUT ===',
    ...dims.map((d) => `${d.label}: ${d.content}`),
    '',
    '=== CHALLENGE-RESPONSE HISTORY ===',
    ...challenges.map((c) => `[${c.phase}] Q: ${c.challengeText}\nA: ${c.response ?? '(no response)'}`),
    '',
    '=== OPEN ASSUMPTIONS ===',
    ...openAssumptions.map((a) => `ASSUMPTION (owner: ${a.owner}): ${a.text}`),
    '',
    `Session phase: ${session?.phase ?? 'unknown'}`,
  ].join('\n');
}

export async function generateSpecArtifact(opts: {
  tenantId: string;
  specId: string;
  authorId: string;
}): Promise<{ specVersionId: string }> {
  const { tenantId, specId } = opts;
  const db = getTenantDb(tenantId);
  const sessionContext = await buildSessionContext(db, specId);
  const specVersionId = randomUUID();
  const now = new Date();

  await db.insert(specVersions).values({
    id: specVersionId,
    specId,
    versionNumber: 1,
    status: 'draft',
    createdAt: now,
    updatedAt: now,
  });

  const layers: Array<keyof typeof LAYER_PROMPTS> = ['L1', 'L2', 'L3', 'L4', 'L5'];
  for (const layer of layers) {
    const content = await synthesiseLayer(layer, sessionContext);
    await db.insert(specLayers).values({
      id: randomUUID(),
      specVersionId,
      layer,
      content,
      schemaVersion: 1,
      createdAt: now,
    });
  }

  return { specVersionId };
}
