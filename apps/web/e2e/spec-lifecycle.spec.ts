/**
 * E2E — Spec lifecycle journey (U1: First-time author → Publish).
 *
 * Auth: CRUCIBLE_DEV_SESSION bypass (dev-user-001:local-tenant-001:admin).
 * DB:   dev tenant schema — test specs prefixed [E2E] for manual cleanup.
 * LLM:  real Anthropic API (synthesize + red-team make actual calls).
 *
 * TC-E-001  Full lifecycle: create → synthesize → red-team → resolve blockers → publish
 * TC-E-002  Publish gate blocks when red-team not run
 * TC-E-003  Publish gate blocks when blocking findings remain unresolved
 * TC-E-004  GET /layers returns all 5 layers (L1–L5) for published spec
 * TC-E-006  Dashboard WIP swimlane includes newly created spec
 * TC-E-007  Red-team re-run replaces findings (no accumulation)
 * TC-E-008  Sign-off: initiate → GET returns in_review with approvals
 *
 * TC-E-005 (unauthenticated redirect) is intentionally omitted: CRUCIBLE_DEV_SESSION
 * bypasses the middleware for all requests to the dev server, so auth cannot be
 * independently disabled per-request. Test via manual curl or staging environment.
 */
import { test, expect } from '@playwright/test';
import { CrucibleApi, DEV_DOMAIN_NODE_ID } from './helpers/api';

test.describe('Spec lifecycle — U1 author journey', () => {

  // TC-E-002: Publish gate blocks when red-team not run
  test('TC-E-002: publish blocked — red-team not run', async ({ request }) => {
    const api = new CrucibleApi(request);

    const { body: created, status: createStatus } = await api.createSpec({
      name: CrucibleApi.specName('Gate: no red-team'),
    });
    expect(createStatus).toBe(201);
    const specId = (created as { specId: string }).specId;

    // Synthesize but do NOT run red-team
    await api.fillMinimalFoundation(specId);
    const synth = await api.synthesize(specId);
    expect(synth.status).toBe(201);

    // Publish must be blocked
    const publish = await api.publish(specId);
    expect(publish.status).toBe(422);

    const body = publish.body as { error: string; failures: string[] };
    expect(body.error).toBe('PUBLISH_GATE_FAILED');
    expect(body.failures.some(f => /red-team/i.test(f))).toBe(true);
  });

  // TC-E-006: Dashboard WIP swimlane includes newly created spec
  test('TC-E-006: dashboard WIP includes spec after creation', async ({ request }) => {
    const api = new CrucibleApi(request);
    const name = CrucibleApi.specName('Dashboard WIP check');

    await api.createSpec({ name });

    const dash = await api.getDashboard();
    expect(dash.status).toBe(200);

    const body = dash.body as { specs: { wip: Array<{ name: string; phase: string }> } };
    const found = body.specs.wip.some(s => s.name === name);
    expect(found, `Expected "${name}" in WIP list`).toBe(true);
  });

  // TC-E-008: Sign-off: initiate → GET returns in_review
  test('TC-E-008: sign-off flow — initiate and confirm status', async ({ request }) => {
    const api = new CrucibleApi(request);

    const { body: created, status: createStatus } = await api.createSpec({
      name: CrucibleApi.specName('Sign-off flow'),
    });
    expect(createStatus).toBe(201);
    const specId = (created as { specId: string }).specId;

    // Need a draft version to initiate sign-off
    await api.fillMinimalFoundation(specId);
    const synth = await api.synthesize(specId);
    expect(synth.status).toBe(201);

    // Initiate with two roles
    const signOff = await api.initiateSignOff(specId, ['compliance', 'risk']);
    expect(signOff.status).toBe(201);
    const workflowId = (signOff.body as { workflowId: string }).workflowId;
    expect(workflowId).toBeTruthy();

    // GET should reflect in_review, with the 2 requested governance roles present
    // alongside the 5 tech_lead layer rows auto-seeded at synthesis time.
    const status = await api.getSignOff(specId);
    expect(status.status).toBe(200);
    const statusBody = status.body as { workflowId: string; status: string; approvals: Array<{ reviewerRole: string }> };
    expect(statusBody.workflowId).toBe(workflowId);
    expect(statusBody.status).toBe('in_review');
    const governanceApprovals = statusBody.approvals.filter(a => a.reviewerRole !== 'tech_lead');
    expect(governanceApprovals).toHaveLength(2);
    const techLeadApprovals = statusBody.approvals.filter(a => a.reviewerRole === 'tech_lead');
    expect(techLeadApprovals).toHaveLength(5);
  });

  // TC-E-007: Red-team re-run replaces findings (no accumulation)
  test('TC-E-007: red-team re-run replaces findings, not accumulates', async ({ request }) => {
    const api = new CrucibleApi(request);

    const { body: created, status: createStatus } = await api.createSpec({
      name: CrucibleApi.specName('Red-team idempotency'),
    });
    expect(createStatus).toBe(201);
    const specId = (created as { specId: string }).specId;

    await api.fillMinimalFoundation(specId);
    const synth = await api.synthesize(specId);
    expect(synth.status).toBe(201);

    // First red-team run
    const run1 = await api.runRedTeam(specId);
    expect(run1.status).toBe(200);
    const count1 = run1.body.findings.length;

    // Second red-team run
    const run2 = await api.runRedTeam(specId);
    expect(run2.status).toBe(200);
    const count2 = run2.body.findings.length;

    // Primary idempotency assertion: live findings = second run's count (not sum of both runs)
    const get = await api.getRedTeam(specId);
    const liveCount = (get.body as { findings: unknown[] }).findings.length;
    expect(liveCount).toBe(count2); // second run replaced first — no accumulation
  });

  // TC-E-001 + TC-E-003 + TC-E-004: Full lifecycle
  // This test exercises the entire U1 journey and verifies all gate behaviours.
  // It runs last because it consumes the most LLM tokens.
  test('TC-E-001 / TC-E-003 / TC-E-004: full lifecycle — create → publish → layers', async ({ request }) => {
    const api = new CrucibleApi(request);

    // 1. Create spec
    const { body: created, status: createStatus } = await api.createSpec({
      name: CrucibleApi.specName('Full lifecycle'),
      domainStrategyObjectId: DEV_DOMAIN_NODE_ID,
      playbook: 'generic_saas',
    });
    expect(createStatus).toBe(201);
    const specId = (created as { specId: string }).specId;
    expect(specId).toBeTruthy();

    // 2. Synthesize → 201 with specVersionId (layers stored in DB, not in response body)
    await api.fillMinimalFoundation(specId);
    const synth = await api.synthesize(specId);
    expect(synth.status, `Synthesize failed: ${JSON.stringify(synth.body)}`).toBe(201);
    const synthBody = synth.body as { specVersionId: string };
    expect(synthBody.specVersionId).toBeTruthy();

    // TC-E-003 checkpoint: publish with unresolved blocking findings must fail
    const redTeam1 = await api.runRedTeam(specId);
    expect(redTeam1.status).toBe(200);
    const blockingBeforeResolve = redTeam1.body.findings.filter(f => f.isBlocking);
    if (blockingBeforeResolve.length > 0) {
      const gate = await api.publish(specId);
      expect(gate.status).toBe(422);
      const gateBody = gate.body as { error: string; failures: string[] };
      expect(gateBody.error).toBe('PUBLISH_GATE_FAILED');
      expect(gateBody.failures.some(f => /blocking finding/i.test(f))).toBe(true);
    }

    // 3. Resolve all blocking findings so gate passes
    for (const finding of blockingBeforeResolve) {
      const resolved = await api.resolveFinding(finding.id);
      expect(resolved.status).toBe(200);
    }

    // 4. Publish → 200 (Tech Lead sign-off required on all 5 layers first)
    await api.approveAllTechLeadLayers(specId);
    const publish = await api.publish(specId);
    expect(publish.status, `Publish failed: ${JSON.stringify(publish.body)}`).toBe(200);

    const publishBody = publish.body as { specId: string; specVersionId: string; publishedAt: string };
    expect(publishBody.specId).toBe(specId);
    expect(publishBody.specVersionId).toBeTruthy();
    expect(publishBody.publishedAt).toBeTruthy();

    // TC-E-004: GET /layers returns all 5 layers (response shape: { spec, version, layers: {L1..L5} })
    const layersRes = await api.getLayers(specId);
    expect(layersRes.status).toBe(200);
    const layersBody = layersRes.body as { spec: unknown; version: unknown; layers: Record<string, unknown> };
    expect(layersBody.spec).toBeDefined();
    expect(layersBody.version).toBeDefined();
    expect(Object.keys(layersBody.layers)).toHaveLength(5);
    for (const key of ['L1', 'L2', 'L3', 'L4', 'L5']) {
      expect(layersBody.layers[key], `Missing layer ${key}`).toBeTruthy();
    }
  });
});
