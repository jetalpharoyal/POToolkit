/**
 * Red-Team Review Engine — REQ-009, Check 1–5.
 * Runs a 5-check adversarial pass over the complete spec draft before publish.
 * Uses claude-sonnet-4-6 (challenge-tier model — quality-critical review).
 */
import { randomUUID } from 'node:crypto';
import { anthropic, MODELS } from './anthropic.js';
import { getTenantDb, redTeamFindings } from '@crucible/db';

export type RedTeamSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface RedTeamFinding {
  checkNumber: number;
  severity: RedTeamSeverity;
  title: string;
  description: string;
  suggestion: string;
  isBlocking: boolean;
}

interface CheckResult {
  passed: boolean;
  findings: RedTeamFinding[];
}

const CHECK_PROMPTS: Record<number, string> = {
  1: `You are running CHECK 1 (CONSISTENCY) of a spec red-team review.
Identify any internal contradictions in the spec: places where two statements are logically incompatible,
where the scope boundary conflicts with a requirement, or where a business rule contradicts an acceptance criterion.
Return JSON: { "findings": [{ "title": string, "description": string, "suggestion": string, "severity": "high"|"medium"|"low" }] }
Return { "findings": [] } if no contradictions found.`,

  2: `You are running CHECK 2 (ALIGNMENT) of a spec red-team review.
Verify the spec still serves its stated strategy object objective. Look for: scope creep that no longer advances the KR,
missing connection between L5 ACs and the stated business outcome, non-goals that should actually be in scope given the objective.
Return JSON: { "findings": [{ "title": string, "description": string, "suggestion": string, "severity": "high"|"medium"|"low" }] }
Return { "findings": [] } if well-aligned.`,

  3: `You are running CHECK 3 (FEASIBILITY) of a spec red-team review.
Identify unchallenged assumptions: things the spec treats as true without evidence that could invalidate delivery
if they turn out to be false. Also flag any external dependencies mentioned without a confirmed interface contract.
Return JSON: { "findings": [{ "title": string, "description": string, "suggestion": string, "severity": "high"|"medium"|"low" }] }
Return { "findings": [] } if no critical assumptions found.`,

  4: `You are running CHECK 4 (AC VERIFIABILITY) of a spec red-team review.
Examine every acceptance criterion. Reject any AC that uses vague language ("should handle gracefully",
"works correctly", "is user-friendly") or has no measurable success condition.
For each failing AC, provide the rewrite in Given/When/Then format.
Return JSON: { "findings": [{ "title": string, "description": string, "suggestion": string, "severity": "high"|"medium"|"low" }] }
Return { "findings": [] } if all ACs are verifiable.`,

  5: `You are running CHECK 5 (REGULATORY CONFORMANCE) of a spec red-team review.
This check only applies to regulated playbooks (insurance, banking).
Verify: (a) every mandatory regulatory obligation has a corresponding L3 rule or L5 AC,
(b) every L3 rule from a regulatory requirement carries a citation,
(c) no non-deferrable requirement is unresolved.
Return JSON: { "findings": [{ "title": string, "description": string, "suggestion": string, "severity": "critical" }] }
Return { "findings": [] } if compliant.`,
};

async function runCheck(
  checkNumber: number,
  specContent: string,
  playbook: string,
): Promise<CheckResult> {
  if (checkNumber === 5 && !['insurance', 'banking'].includes(playbook)) {
    return { passed: true, findings: [] };
  }

  const prompt = CHECK_PROMPTS[checkNumber]!;
  const response = await anthropic.messages.create({
    model: MODELS.challenge,
    max_tokens: 1000,
    messages: [{ role: 'user', content: `${prompt}\n\nSPEC CONTENT:\n${specContent}` }],
  });

  const text = response.content[0]?.type === 'text' ? response.content[0].text : '{"findings":[]}';
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(jsonMatch?.[0] ?? '{"findings":[]}') as {
      findings: Array<{ title: string; description: string; suggestion: string; severity: string }>;
    };
    const findings: RedTeamFinding[] = parsed.findings.map((f) => ({
      checkNumber,
      severity: (f.severity?.toLowerCase() ?? 'medium') as RedTeamSeverity,
      title: f.title ?? 'Untitled finding',
      description: f.description ?? '',
      suggestion: f.suggestion ?? '',
      isBlocking: f.severity?.toLowerCase() === 'high' || f.severity?.toLowerCase() === 'critical',
    }));
    return { passed: findings.length === 0, findings };
  } catch {
    return { passed: true, findings: [] };
  }
}

export async function runRedTeamReview(opts: {
  tenantId: string;
  specVersionId: string;
  specContent: string;
  playbook: string;
}): Promise<{ passed: boolean; findings: RedTeamFinding[]; blockingCount: number }> {
  const { tenantId, specVersionId, specContent, playbook } = opts;
  const db = getTenantDb(tenantId);
  const allFindings: RedTeamFinding[] = [];

  for (let check = 1; check <= 5; check++) {
    const result = await runCheck(check, specContent, playbook);
    allFindings.push(...result.findings);
  }

  if (allFindings.length > 0) {
    await db.insert(redTeamFindings).values(
      allFindings.map((f) => ({
        id: randomUUID(),
        specVersionId,
        checkNumber: f.checkNumber,
        severity: f.severity,
        title: f.title,
        description: f.description,
        suggestion: f.suggestion,
        isBlocking: f.isBlocking,
        createdAt: new Date(),
      }))
    );
  }

  const blockingCount = allFindings.filter((f) => f.isBlocking).length;
  return { passed: blockingCount === 0, findings: allFindings, blockingCount };
}
