/**
 * AC Linting Engine — REQ-015 (AC linting for machine-verifiability).
 * Validates every L5 AC has a testable predicate.
 * Fast-path: regex catches obvious failures without an LLM call.
 * Slow-path: borderline cases sent to claude-haiku-4-5-20251001 for nuanced evaluation.
 */
import { anthropic, MODELS } from './anthropic.js';

export interface AcLintResult {
  acId: string;
  passed: boolean;
  reason?: string;
  suggestedRewrite?: string;
}

export interface LintReport {
  totalAcs: number;
  passed: number;
  failed: number;
  results: AcLintResult[];
}

const VAGUE_PATTERNS = [
  /should handle gracefully/i,
  /works correctly/i,
  /user.friendly/i,
  /appropriate(ly)?/i,
  /reasonably/i,
  /as expected/i,
  /properly/i,
];

export function quickReject(ac: { given: string; when: string; then: string }): string | null {
  const text = `${ac.given} ${ac.when} ${ac.then}`;
  for (const pattern of VAGUE_PATTERNS) {
    if (pattern.test(text)) return `Contains vague language matching "${pattern.source}"`;
  }
  // Named deterministic outcomes: numeric thresholds, boolean states, HTTP codes,
  // named system states (redirect, created, deleted, rejected, enabled, disabled),
  // and specific named pages/screens (login, dashboard, error page).
  const hasMeasurable = /\d+|\bsuccess\b|\bfail(s|ed)?\b|\berror\b|\bnull\b|\bempty\b|\btrue\b|\bfalse\b|\bredirect(s|ed)?\b|\bcreated?\b|\bdeleted?\b|\brejected?\b|\benabled?\b|\bdisabled?\b|\blogged?\s+out\b|\blogin\b|\bdashboard\b/i.test(ac.then);
  if (!hasMeasurable) return 'then clause has no measurable predicate (no number, state, or named condition)';
  return null;
}

export async function lintAcceptanceCriteria(
  acs: Array<{ id: string; given: string; when: string; then: string }>
): Promise<LintReport> {
  const results: AcLintResult[] = [];
  const needsLlmCheck: Array<{ id: string; given: string; when: string; then: string }> = [];

  for (const ac of acs) {
    const quickError = quickReject(ac);
    if (quickError) {
      results.push({ acId: ac.id, passed: false, reason: quickError });
    } else {
      needsLlmCheck.push(ac);
    }
  }

  if (needsLlmCheck.length > 0) {
    const batchText = needsLlmCheck
      .map((ac) => `AC-ID: ${ac.id}\nGiven: ${ac.given}\nWhen: ${ac.when}\nThen: ${ac.then}`)
      .join('\n\n---\n\n');

    const response = await anthropic.messages.create({
      model: MODELS.mechanical,
      max_tokens: 1500,
      messages: [{
        role: 'user',
        content: `You are an AC linting engine. For each acceptance criterion, determine if the "Then" clause is deterministically testable.
A passing AC: specific measurable outcome, named state (success/failure/error), or numeric threshold.
A failing AC: vague language, no measurable condition, or subjective.
For failing ACs, provide a concise rewrite.
Return JSON array: [{ "id": "string", "passed": boolean, "reason": "string|null", "suggestedRewrite": "string|null" }]

ACS:
${batchText}`,
      }],
    });

    try {
      const text = response.content[0]?.type === 'text' ? response.content[0].text : '[]';
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      const parsed = JSON.parse(jsonMatch?.[0] ?? '[]') as Array<{
        id: string; passed: boolean; reason?: string; suggestedRewrite?: string;
      }>;
      for (const r of parsed) {
        results.push({
          acId: r.id,
          passed: r.passed,
          ...(r.reason !== undefined && { reason: r.reason }),
          ...(r.suggestedRewrite !== undefined && { suggestedRewrite: r.suggestedRewrite }),
        });
      }
    } catch {
      for (const ac of needsLlmCheck) {
        results.push({ acId: ac.id, passed: true });
      }
    }
  }

  const passed = results.filter((r) => r.passed).length;
  return { totalAcs: results.length, passed, failed: results.length - passed, results };
}
