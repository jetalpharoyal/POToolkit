import { randomUUID } from 'node:crypto';
import { anthropic, MODELS } from './anthropic.js';
import { buildChallengePrompt, type ChallengePromptContext } from './challengePrompt.js';
import type { WsServerMessage, SpecPhase } from '@crucible/types';
import { getTenantDb, challengeLedger } from '@crucible/db';
import { tracer, SpanStatusCode } from './tracer.js';

interface RawChallengeOutput {
  challengeText: string;
  whyItMatters: string;
  resolutionPaths: string[];
  isMandatory: boolean;
}

/**
 * validateFR12 — enforces the constructive framing contract (FR-12).
 * Returns an error string if violated, null if valid.
 * Exported for unit testing without importing the full engine.
 */
export function validateFR12(raw: {
  challengeText: string;
  whyItMatters: string;
  resolutionPaths: string[];
}): string | null {
  if (!raw.challengeText || raw.challengeText.trim().length < 20) {
    return 'challengeText too short (minimum 20 chars)';
  }
  if (!raw.whyItMatters || raw.whyItMatters.trim().length < 20) {
    return 'whyItMatters missing or too short — FR-12 violation';
  }
  if (!Array.isArray(raw.resolutionPaths) || raw.resolutionPaths.length < 1) {
    return 'resolutionPaths must contain at least 1 path — FR-12 violation';
  }
  return null;
}

export interface ChallengeResult {
  challengeId: string;
  challengeText: string;
  whyItMatters: string;
  resolutionPaths: string[];
  isMandatory: boolean;
}

export async function generateAndStreamChallenge(opts: {
  tenantId: string;
  specId: string;
  sessionId: string;
  phase: SpecPhase;
  dimensionTarget: number | null;
  ctx: ChallengePromptContext;
  send: (msg: WsServerMessage) => void;
}): Promise<ChallengeResult> {
  const { tenantId, specId, sessionId, phase, dimensionTarget, ctx, send } = opts;
  const challengeId = randomUUID();
  const { system, user } = buildChallengePrompt(ctx);

  let accumulated = '';

  await tracer.startActiveSpan('gen_ai.challenge-engine', async (span) => {
    span.setAttributes({
      'gen_ai.system': 'anthropic',
      'gen_ai.operation.name': 'chat',
      'gen_ai.request.model': MODELS.challenge,
      'gen_ai.request.max_tokens': 600,
      'crucible.agent_key': 'challenge-engine',
      'crucible.spec_id': specId,
      'crucible.session_id': sessionId,
    });

    try {
      const stream = await anthropic.messages.stream({
        model: MODELS.challenge,
        max_tokens: 600,
        system,
        messages: [{ role: 'user', content: user }],
      });

      for await (const chunk of stream) {
        if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
          accumulated += chunk.delta.text;
        }
      }

      const finalMsg = await stream.finalMessage();
      span.setAttributes({
        'gen_ai.usage.input_tokens': finalMsg.usage.input_tokens,
        'gen_ai.usage.output_tokens': finalMsg.usage.output_tokens,
        'gen_ai.response.finish_reasons': finalMsg.stop_reason ?? '',
      });
      span.setStatus({ code: SpanStatusCode.OK });
    } catch (err) {
      span.recordException(err instanceof Error ? err : new Error(String(err)));
      span.setStatus({ code: SpanStatusCode.ERROR, message: String(err) });
      throw err;
    } finally {
      span.end();
    }
  });

  let raw: RawChallengeOutput;
  try {
    const jsonMatch = accumulated.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON found in response');
    raw = JSON.parse(jsonMatch[0]) as RawChallengeOutput;
  } catch {
    const { getNextChallenge } = await import('./playbook.js');
    const fallback = getNextChallenge(ctx.playbook, phase, []);
    if (!fallback) throw new Error('LLM response unparseable and no fallback challenge available');
    raw = {
      challengeText: fallback.challengeText,
      whyItMatters: fallback.whyItMatters,
      resolutionPaths: fallback.resolutionPaths,
      isMandatory: fallback.isMandatory,
    };
  }

  const fr12Error = validateFR12(raw);
  if (fr12Error) {
    send({ type: 'error', payload: { code: 'FR12_RETRY', message: 'Regenerating challenge...' } });
    throw new Error(`FR-12 violation: ${fr12Error}`);
  }

  const db = getTenantDb(tenantId);
  await db.insert(challengeLedger).values({
    id: challengeId,
    specId,
    sessionId,
    phase,
    dimensionTarget,
    challengeText: raw.challengeText,
    whyItMatters: raw.whyItMatters,
    resolutionPaths: raw.resolutionPaths,
    isMandatory: raw.isMandatory,
    createdAt: new Date(),
  });

  send({
    type: 'challenge',
    payload: {
      challengeId,
      phase,
      dimensionTarget,
      challengeText: raw.challengeText,
      whyItMatters: raw.whyItMatters,
      resolutionPaths: raw.resolutionPaths,
      isMandatory: raw.isMandatory,
    },
  });

  return { challengeId, ...raw };
}
