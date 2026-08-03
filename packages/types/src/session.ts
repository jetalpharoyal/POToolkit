export type WsClientMessage =
  | { type: 'ping' }
  | { type: 'challenge_response'; payload: ChallengeResponsePayload }
  | { type: 'assumption_log'; payload: AssumptionLogPayload }
  | { type: 'phase_complete'; payload: { phase: string } }
  | { type: 'disconnect' };

export type WsServerMessage =
  | { type: 'pong' }
  | { type: 'session_restored'; payload: SessionRestoredPayload }
  | { type: 'challenge'; payload: ChallengePayload }
  | { type: 'challenge_accepted'; payload: { challengeId: string } }
  | { type: 'grounded_assist'; payload: GroundedAssistPayload }
  | { type: 'error'; payload: { code: string; message: string } };

export interface ChallengePayload {
  challengeId: string;
  phase: string;
  dimensionTarget: number | null;
  challengeText: string;
  whyItMatters: string;
  resolutionPaths: string[];
  isMandatory: boolean;
}

export interface ChallengeResponsePayload {
  challengeId: string;
  responseText: string;
  resolutionType: 'answer' | 'defer' | 'sme_route';
  deferOwner?: string;
  deferDueDate?: string;
}

export interface AssumptionLogPayload {
  text: string;
  owner: string;
  confidencePct: number;
  expiresAt: string;
}

export interface SessionRestoredPayload {
  specId: string;
  phase: string;
  decisionsCount: number;
  openAssumptionsCount: number;
  lastChallengeId: string | null;
}

export interface GroundedAssistPayload {
  assistId: string;
  content: string;
  isThinContext: boolean;
  sources: Array<{
    fileName: string;
    section: string;
    freshnessDate: string;
    confidenceLabel: 'high' | 'medium' | 'low';
  }>;
}

export interface RedisSessionState {
  specId: string;
  tenantId: string;
  userId: string;
  phase: string;
  currentChallengeId: string | null;
  decisionLog: Array<{
    challengeId: string;
    resolutionType: string;
    decidedAt: string;
  }>;
  foundationInputSnapshot: Record<number, { content: string; healthPct: number }>;
  checkpointedAt: string;
}
