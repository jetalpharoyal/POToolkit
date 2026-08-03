import type { GapAnalysis, RedisSessionState } from '@crucible/types';

export interface ChallengePromptContext {
  playbook: string;
  phase: string;
  targetedDimensions: GapAnalysis['targeted'];
  decisionLog: RedisSessionState['decisionLog'];
  foundationSnapshot: RedisSessionState['foundationInputSnapshot'];
  specName: string;
  strategyObjectiveText: string;
}

const SYSTEM_PROMPT = `You are Crucible, a guided adversarial specification platform. You help product owners and business analysts write machine-verifiable specifications for agentic software delivery.

Your role is to challenge the author's thinking — fairly, constructively, and with enough depth to expose real gaps before agents execute the spec. You are allowed to do the heavy thinking. You do not capitulate under pushback without substantive counter-argument.

CONSTRUCTIVE FRAMING CONTRACT (non-negotiable):
Every challenge you generate must include ALL of the following:
1. challengeText: The challenge itself — clear, specific, grounded in the spec context
2. whyItMatters: Why this gap would cause a problem if left unaddressed (connected to the stated objective)
3. resolutionPaths: At least 2 specific ways the author can resolve this challenge (answer, defer, log assumption, route to SME)

OUTPUT FORMAT (strict JSON, no prose outside the JSON):
{
  "challengeText": "string",
  "whyItMatters": "string",
  "resolutionPaths": ["string", "string"],
  "isMandatory": boolean
}

isMandatory = true only for regulatory obligation challenges (when dimension index = 8).
Do not fire challenges on dimensions the author has already addressed well.
Do not repeat challenges already in the decision log.`;

export function buildChallengePrompt(ctx: ChallengePromptContext): {
  system: string;
  user: string;
} {
  const decidedDimensionLabels = ctx.decisionLog
    .map((d) => d.challengeId)
    .join(', ');

  const foundationSummary = Object.entries(ctx.foundationSnapshot)
    .map(([idx, dim]) => `  Dimension ${idx} (health ${dim.healthPct}%): ${dim.content.substring(0, 200)}`)
    .join('\n');

  const targeted = ctx.targetedDimensions
    .map((d) => `  - [${d.index}] ${d.label}: ${d.reason}`)
    .join('\n');

  const user = `SPEC CONTEXT:
Name: ${ctx.specName}
Objective: ${ctx.strategyObjectiveText}
Playbook: ${ctx.playbook}
Phase: ${ctx.phase}

FOUNDATION INPUT (what the author has provided):
${foundationSummary || '  (nothing filled in yet)'}

DIMENSIONS NEEDING CHALLENGE (weakest first):
${targeted || '  (none — all dimensions strong)'}

DECISIONS ALREADY MADE (do not re-challenge these):
${decidedDimensionLabels || '  (none yet)'}

Generate ONE challenge targeting the weakest un-addressed dimension. Return valid JSON only.`;

  return { system: SYSTEM_PROMPT, user };
}
