import type { SpecPhase } from '@crucible/types';

export interface PlaybookChallenge {
  phase: SpecPhase;
  dimensionTarget: number | null;
  challengeText: string;
  whyItMatters: string;
  resolutionPaths: string[];
  isMandatory: boolean;
}

const INSURANCE_CHALLENGES: PlaybookChallenge[] = [
  {
    phase: 'framing',
    dimensionTarget: 0,
    challengeText: "Your outcome hypothesis states a time reduction target. However, your linked strategy object targets a broader claims cycle reduction. If this spec optimises one step in isolation but the downstream handoff is unchanged, the overall cycle-time target will not be met. How does this spec's scope contribute to the full cycle reduction?",
    whyItMatters: "The strategy object is your stated business commitment. A spec that optimises one step in isolation creates work that passes UAT but misses the portfolio target — a 'working but wrong' delivery.",
    resolutionPaths: [
      "Clarify that this spec's contribution is explicitly scoped and downstream steps will be addressed in subsequent specs",
      "Expand the scope to include the downstream handoff boundary condition",
      "Log as an assumption: 'downstream step will achieve equivalent improvement in a separate spec — owner: [name], due: [date]'"
    ],
    isMandatory: false,
  },
  {
    phase: 'framing',
    dimensionTarget: 4,
    challengeText: "The Business Case dimension does not specify the financial value of the outcome, nor who is sponsoring this work. Without a quantified ROI, this spec cannot be prioritised against other initiatives or demonstrate value at the portfolio level.",
    whyItMatters: "Your strategy object has KRs with measurable targets. The business case for this spec must connect to those KRs with enough specificity to justify the delivery investment.",
    resolutionPaths: [
      "Provide a quantified estimate of the value delivered",
      "Name the executive sponsor and their stated business outcome",
      "Log as assumption pending business case review"
    ],
    isMandatory: false,
  },
  {
    phase: 'framing',
    dimensionTarget: 6,
    challengeText: "The Solution Scope dimension lists what this spec covers but the non-goals section is empty. Without explicit non-goals, delivery teams will interpret scope expansively. Agents executing this spec will attempt to solve adjacent problems.",
    whyItMatters: "An empty non-goals section means the spec is ambiguous about its boundaries. Explicit non-goals are enforced as constraints and must appear in L1 of the published artifact.",
    resolutionPaths: [
      "List at minimum 3 things explicitly out of scope",
      "If everything is in scope, clarify by describing the system boundary at the input and output of this spec"
    ],
    isMandatory: false,
  },
];

const GENERIC_SAAS_CHALLENGES: PlaybookChallenge[] = [
  {
    phase: 'framing',
    dimensionTarget: 0,
    challengeText: "Your outcome hypothesis does not specify a measurable success metric. What is the quantitative indicator that would tell you this spec delivered value? Without a measurable outcome, the red-team review cannot validate alignment.",
    whyItMatters: "The five-layer spec artifact requires L1 to include measurable success metrics with baselines and targets. These must be present before synthesis can run.",
    resolutionPaths: [
      "Specify a primary metric with a current baseline and target",
      "If no metric exists yet, log as an assumption with an owner and date to confirm"
    ],
    isMandatory: false,
  },
];

const PLAYBOOK_MAP: Record<string, PlaybookChallenge[]> = {
  insurance: INSURANCE_CHALLENGES,
  banking: INSURANCE_CHALLENGES,
  generic_saas: GENERIC_SAAS_CHALLENGES,
};

/**
 * Returns the next undelivered challenge from the playbook for the given phase.
 * Phase 1: static sequential delivery. Phase 2: replaced by LLM prompt builder.
 */
export function getNextChallenge(
  playbook: string,
  phase: SpecPhase,
  deliveredChallengeIds: string[],
): PlaybookChallenge | null {
  const challenges = PLAYBOOK_MAP[playbook] ?? GENERIC_SAAS_CHALLENGES;
  const phaseChallenge = challenges.filter((c) => c.phase === phase);
  return phaseChallenge[deliveredChallengeIds.length] ?? null;
}
