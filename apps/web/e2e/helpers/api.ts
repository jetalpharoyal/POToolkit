/**
 * Typed API client for Crucible E2E tests.
 * Auth is handled by the dev bypass (CRUCIBLE_DEV_SESSION in .env.local).
 * No cookies or auth headers needed from the test side.
 */
import type { APIRequestContext } from '@playwright/test';

export const BASE = 'http://localhost:3000';

// Domain node present in the Meridian Bank seed (dom-payments-001)
export const DEV_DOMAIN_NODE_ID = 'dom-payments-001';

// Dev session identity (mirrors CRUCIBLE_DEV_SESSION in .env.local)
export const DEV_USER_ID = 'dev-user-001';
export const DEV_TENANT_ID = 'local-tenant-001';

export type ApiResult<T = unknown> = { status: number; body: T };

export class CrucibleApi {
  constructor(private readonly req: APIRequestContext) {}

  // ---- Specs ----

  async createSpec(params: {
    name: string;
    domainStrategyObjectId?: string;
    playbook?: 'generic_saas' | 'insurance' | 'banking';
    ideaDescription?: string;
  }): Promise<ApiResult<{ specId: string; sessionId: string; foundationInputId: string }>> {
    const res = await this.req.post(`${BASE}/api/specs`, {
      data: {
        name: params.name,
        domainStrategyObjectId: params.domainStrategyObjectId ?? DEV_DOMAIN_NODE_ID,
        playbook: params.playbook ?? 'generic_saas',
        ideaDescription: params.ideaDescription ?? 'E2E test idea description for automated testing.',
      },
    });
    return { status: res.status(), body: await res.json() };
  }

  // ---- Idea capture / grounding ----

  async grounding(specId: string): Promise<ApiResult<{
    ideaDescription: string;
    domain: { id: string; name: string; objectiveText: string } | null;
    facts: Array<{ text: string; sourceType: string; sourceLabel: string }>;
    gaps: Array<{ text: string }>;
    openQuestions: Array<{ text: string }>;
    priorSpecsConsidered: number;
    llmAvailable: boolean;
  }>> {
    const res = await this.req.post(`${BASE}/api/specs/${specId}/grounding`);
    return { status: res.status(), body: await res.json() };
  }

  async patchPhase(specId: string, phase: 'foundation_input'): Promise<ApiResult<{ ok?: boolean; error?: string }>> {
    const res = await this.req.patch(`${BASE}/api/specs/${specId}`, { data: { phase } });
    return { status: res.status(), body: await res.json() };
  }

  async getSpec(specId: string): Promise<ApiResult<{ id: string; phase: string; ideaDescription: string | null }>> {
    const res = await this.req.get(`${BASE}/api/specs/${specId}`);
    return { status: res.status(), body: await res.json() };
  }

  async listSpecs(): Promise<ApiResult<unknown[]>> {
    const res = await this.req.get(`${BASE}/api/specs`);
    return { status: res.status(), body: await res.json() };
  }

  // ---- Synthesize ----

  async synthesize(specId: string): Promise<ApiResult<{ specVersionId: string; layers: Record<string, unknown> }>> {
    const res = await this.req.post(`${BASE}/api/specs/${specId}/synthesize`);
    return { status: res.status(), body: await res.json() };
  }

  // ---- Red-team ----

  async runRedTeam(specId: string): Promise<ApiResult<{
    ran: boolean;
    passed: boolean;
    findings: Array<{ id: string; isBlocking: boolean; severity: string; title: string }>;
    specVersionId: string;
  }>> {
    const res = await this.req.post(`${BASE}/api/specs/${specId}/red-team`);
    return { status: res.status(), body: await res.json() };
  }

  async getRedTeam(specId: string): Promise<ApiResult<unknown>> {
    const res = await this.req.get(`${BASE}/api/specs/${specId}/red-team`);
    return { status: res.status(), body: await res.json() };
  }

  // ---- Findings ----

  async resolveFinding(findingId: string, note = 'Resolved during E2E test run.'): Promise<ApiResult<{ ok: boolean }>> {
    const res = await this.req.patch(`${BASE}/api/red-team-findings/${findingId}`, {
      data: { resolutionType: 'accepted', resolutionNote: note },
    });
    return { status: res.status(), body: await res.json() };
  }

  // ---- Publish ----

  async publish(specId: string): Promise<ApiResult<unknown>> {
    const res = await this.req.post(`${BASE}/api/specs/${specId}/publish`);
    return { status: res.status(), body: await res.json() };
  }

  // ---- Layers ----

  async getLayers(specId: string): Promise<ApiResult<{ spec: unknown; version: unknown; layers: Record<string, unknown> }>> {
    const res = await this.req.get(`${BASE}/api/specs/${specId}/layers`);
    return { status: res.status(), body: await res.json() };
  }

  // ---- Sign-off ----

  async initiateSignOff(specId: string, roles: string[]): Promise<ApiResult<{ workflowId: string; specVersionId: string; roles: string[] }>> {
    const res = await this.req.post(`${BASE}/api/specs/${specId}/sign-off`, { data: { roles } });
    return { status: res.status(), body: await res.json() };
  }

  async getSignOff(specId: string): Promise<ApiResult<{
    workflowId: string | null;
    status: string;
    approvals: Array<{ id: string; reviewerRole: string; status: string; layer: 'L1' | 'L2' | 'L3' | 'L4' | 'L5' | null }>;
  }>> {
    const res = await this.req.get(`${BASE}/api/specs/${specId}/sign-off`);
    return { status: res.status(), body: await res.json() };
  }

  async approveSignOff(specId: string, data: { reviewerRole: string; layer?: string; notes?: string }): Promise<ApiResult<{
    approved?: boolean;
    allApproved?: boolean;
    certificateId?: string;
    remaining?: number;
    error?: string;
  }>> {
    const res = await this.req.post(`${BASE}/api/specs/${specId}/sign-off/approve`, { data });
    return { status: res.status(), body: await res.json() };
  }

  /** Approve all 5 Tech Lead layer gates (L1-L5) — required before publish will succeed. */
  async approveAllTechLeadLayers(specId: string): Promise<void> {
    for (const layer of ['L1', 'L2', 'L3', 'L4', 'L5']) {
      const res = await this.approveSignOff(specId, { reviewerRole: 'tech_lead', layer });
      if (res.status !== 200) throw new Error(`approveAllTechLeadLayers: approve ${layer} failed: ${JSON.stringify(res.body)}`);
    }
  }

  // ---- Portfolio Dashboard ----

  async getDashboard(): Promise<ApiResult<unknown>> {
    const res = await this.req.get(`${BASE}/api/portfolio-dashboard`);
    return { status: res.status(), body: await res.json() };
  }

  // ---- Foundation dimensions ----

  async getDimensions(specId: string): Promise<ApiResult<{
    dimensions: Array<{ dimensionIndex: number; content: string; confidencePct: number; wordCount: number }>;
  }>> {
    const res = await this.req.get(`${BASE}/api/foundation-inputs/${specId}/dimensions`);
    return { status: res.status(), body: await res.json() };
  }

  async patchDimension(specId: string, data: {
    dimensionIndex: number;
    content: string;
    confidencePct: number;
  }): Promise<ApiResult<{ ok: boolean }>> {
    const res = await this.req.patch(`${BASE}/api/foundation-inputs/${specId}/dimensions`, { data });
    return { status: res.status(), body: await res.json() };
  }

  async chatDimension(specId: string, data: {
    dimensionIndex: number;
    dimensionLabel: string;
    dimensionPillar: string;
    dimensionPlaceholder: string;
    currentContent: string;
    allDimensions: Array<{ index: number; label: string; content: string }>;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
    userMessage: string;
    finalize?: boolean;
  }): Promise<ApiResult<{ reply: string; suggestion: string | null; readyToFinalize: boolean }>> {
    const res = await this.req.post(`${BASE}/api/foundation-inputs/${specId}/chat`, { data });
    return { status: res.status(), body: await res.json() };
  }

  // ---- Helpers ----

  /**
   * Fill the first 3 dimensions with content meeting the synthesize gate
   * (REQUIRED_FILLED=3, MIN_WORD_COUNT=10 — see foundation-input.test.ts).
   * Call before synthesize() in any test that doesn't otherwise populate dimensions.
   */
  async fillMinimalFoundation(specId: string): Promise<void> {
    const content = 'This is a sufficiently detailed answer with more than ten words for the gate.';
    for (let dimensionIndex = 0; dimensionIndex < 3; dimensionIndex++) {
      const res = await this.patchDimension(specId, { dimensionIndex, content, confidencePct: 80 });
      if (res.status !== 200) throw new Error(`fillMinimalFoundation: PATCH dimension ${dimensionIndex} failed: ${JSON.stringify(res.body)}`);
    }
  }

  /** Run synthesize + red-team + resolve all blocking findings, then publish. */
  async fullLifecycle(specId: string): Promise<{
    specVersionId: string;
    redTeamResult: Awaited<ReturnType<CrucibleApi['runRedTeam']>>;
    publishResult: Awaited<ReturnType<CrucibleApi['publish']>>;
  }> {
    await this.fillMinimalFoundation(specId);
    const synth = await this.synthesize(specId);
    if (synth.status !== 201) throw new Error(`Synthesize failed: ${JSON.stringify(synth.body)}`);
    const specVersionId = (synth.body as { specVersionId: string }).specVersionId;

    const redTeamResult = await this.runRedTeam(specId);
    if (redTeamResult.status !== 200) throw new Error(`Red-team failed: ${JSON.stringify(redTeamResult.body)}`);

    // Resolve any blocking findings so publish gate passes
    const blockingFindings = redTeamResult.body.findings.filter(f => f.isBlocking);
    for (const f of blockingFindings) {
      await this.resolveFinding(f.id);
    }

    await this.approveAllTechLeadLayers(specId);
    const publishResult = await this.publish(specId);
    return { specVersionId, redTeamResult, publishResult };
  }

  /** Generate a unique E2E test spec name (prefix makes them identifiable for cleanup). */
  static specName(label: string): string {
    return `[E2E] ${label} ${Date.now()}`;
  }
}
