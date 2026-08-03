/**
 * E2E — Tech Lead layer sign-off gate (Triad Spec Ownership plan).
 *
 * Auth: CRUCIBLE_DEV_SESSION bypass (dev-user-001:local-tenant-001:admin).
 * DB:   dev tenant. Mutation tests create a fresh spec per test.
 * LLM:  real Anthropic API (synthesize + red-team make actual calls).
 *
 * Note on authorization: the dev-session identity has role=admin, which
 * short-circuits isAuthorizedTechLead() to true — the single dev-bypass
 * identity cannot exercise the team-lead DB-join path, or a genuine 403 for
 * a non-lead/non-admin user. Covered by unit tests instead (see
 * isAuthorizedTechLead.test.ts), consistent with this codebase's documented
 * approach elsewhere (foundation-dimensions.spec.ts, red-team-findings.test.ts).
 */
import { test, expect } from '@playwright/test';
import { CrucibleApi } from './helpers/api';

test.describe('Synthesize auto-seeds the Tech Lead gate', () => {
  test('creates a sign-off workflow with 5 pending tech_lead rows, one per layer', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({ name: CrucibleApi.specName('TL gate auto-seed') });
    await api.fillMinimalFoundation(create.body.specId);

    const synth = await api.synthesize(create.body.specId);
    expect(synth.status).toBe(201);

    const signOff = await api.getSignOff(create.body.specId);
    expect(signOff.status).toBe(200);
    expect(signOff.body.workflowId).not.toBeNull();

    const techLeadRows = signOff.body.approvals.filter(a => a.reviewerRole === 'tech_lead');
    expect(techLeadRows).toHaveLength(5);
    expect(techLeadRows.every(a => a.status === 'pending')).toBe(true);
    expect(new Set(techLeadRows.map(a => a.layer))).toEqual(new Set(['L1', 'L2', 'L3', 'L4', 'L5']));
  });
});

test.describe('Publish is blocked without full Tech Lead sign-off', () => {
  test('publish fails and names the pending layers when no layers are approved', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({ name: CrucibleApi.specName('TL gate blocks publish') });
    await api.fillMinimalFoundation(create.body.specId);
    await api.synthesize(create.body.specId);

    const redTeam = await api.runRedTeam(create.body.specId);
    for (const f of redTeam.body.findings.filter(f => f.isBlocking)) {
      await api.resolveFinding(f.id);
    }

    const publish = await api.publish(create.body.specId);
    expect(publish.status).toBe(422);
    const body = publish.body as { failures: string[] };
    expect(body.failures.some(f => /Tech Lead sign-off pending for: L1, L2, L3, L4, L5/.test(f))).toBe(true);
  });

  test('publish names only the specific layers still pending after partial approval', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({ name: CrucibleApi.specName('TL gate partial approval') });
    await api.fillMinimalFoundation(create.body.specId);
    await api.synthesize(create.body.specId);

    const redTeam = await api.runRedTeam(create.body.specId);
    for (const f of redTeam.body.findings.filter(f => f.isBlocking)) {
      await api.resolveFinding(f.id);
    }

    // Approve only L1 and L3
    await api.approveSignOff(create.body.specId, { reviewerRole: 'tech_lead', layer: 'L1' });
    await api.approveSignOff(create.body.specId, { reviewerRole: 'tech_lead', layer: 'L3' });

    const publish = await api.publish(create.body.specId);
    expect(publish.status).toBe(422);
    const body = publish.body as { failures: string[] };
    const gateFailure = body.failures.find(f => /Tech Lead sign-off pending/.test(f));
    expect(gateFailure).toBe('Tech Lead sign-off pending for: L2, L4, L5');
  });
});

test.describe('Approving all 5 layers unblocks publish', () => {
  test('full flow: synthesize -> blocked -> approve all 5 -> publish succeeds', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({ name: CrucibleApi.specName('TL gate full flow') });
    await api.fillMinimalFoundation(create.body.specId);
    await api.synthesize(create.body.specId);

    const redTeam = await api.runRedTeam(create.body.specId);
    for (const f of redTeam.body.findings.filter(f => f.isBlocking)) {
      await api.resolveFinding(f.id);
    }

    // Blocked before approval
    const blocked = await api.publish(create.body.specId);
    expect(blocked.status).toBe(422);

    await api.approveAllTechLeadLayers(create.body.specId);

    const signOff = await api.getSignOff(create.body.specId);
    const techLeadRows = signOff.body.approvals.filter(a => a.reviewerRole === 'tech_lead');
    expect(techLeadRows.every(a => a.status === 'approved')).toBe(true);

    const published = await api.publish(create.body.specId);
    expect(published.status).toBe(200);
  });

  test('re-approving an already-approved layer returns 409', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({ name: CrucibleApi.specName('TL gate double approve') });
    await api.fillMinimalFoundation(create.body.specId);
    await api.synthesize(create.body.specId);

    const first = await api.approveSignOff(create.body.specId, { reviewerRole: 'tech_lead', layer: 'L2' });
    expect(first.status).toBe(200);

    const second = await api.approveSignOff(create.body.specId, { reviewerRole: 'tech_lead', layer: 'L2' });
    expect(second.status).toBe(409);
  });

  test('approving tech_lead without a layer is rejected (400)', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({ name: CrucibleApi.specName('TL gate missing layer') });
    await api.fillMinimalFoundation(create.body.specId);
    await api.synthesize(create.body.specId);

    const res = await api.approveSignOff(create.body.specId, { reviewerRole: 'tech_lead' });
    expect(res.status).toBe(400);
  });
});

test.describe('Tech Lead approval is independent of the governance approval certificate', () => {
  test('requesting compliance review does not require tech_lead layers to be approved first', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({ name: CrucibleApi.specName('TL gate independent of governance') });
    await api.fillMinimalFoundation(create.body.specId);
    await api.synthesize(create.body.specId);

    // Append a governance role to the auto-seeded workflow — should succeed
    // even though no tech_lead layers are approved yet (append, not 409).
    const initiate = await api.initiateSignOff(create.body.specId, ['compliance']);
    expect(initiate.status).toBe(201);

    const approveCompliance = await api.approveSignOff(create.body.specId, { reviewerRole: 'compliance' });
    expect(approveCompliance.status).toBe(200);
    // Certificate generation only considers governance roles — compliance alone completes it.
    expect((approveCompliance.body as { allApproved: boolean }).allApproved).toBe(true);
    expect((approveCompliance.body as { certificateId?: string }).certificateId).toBeTruthy();
  });
});

test.describe('PATCH /api/specs/[id]/layers — manual Tech Lead content', () => {
  test('shallow-merges technicalNotes into L3 content without touching other fields', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({ name: CrucibleApi.specName('PATCH layers technicalNotes'), playbook: 'banking' });
    await api.fillMinimalFoundation(create.body.specId);
    await api.synthesize(create.body.specId);

    const before = await api.getLayers(create.body.specId);
    const l3Before = before.body.layers['L3'] as Record<string, unknown>;

    const patchRes = await request.patch(`http://localhost:3000/api/specs/${create.body.specId}/layers`, {
      data: { layer: 'L3', patch: { technicalNotes: 'Architecture: event-driven, uses existing payments-gateway service.' } },
    });
    expect(patchRes.status()).toBe(200);

    const after = await api.getLayers(create.body.specId);
    const l3After = after.body.layers['L3'] as Record<string, unknown>;
    expect(l3After['technicalNotes']).toBe('Architecture: event-driven, uses existing payments-gateway service.');
    expect(l3After['rules']).toEqual(l3Before['rules']);
  });

  test('PATCH layers is rejected once the version is published (409)', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({ name: CrucibleApi.specName('PATCH layers after publish') });
    const lifecycle = await api.fullLifecycle(create.body.specId);
    expect(lifecycle.publishResult.status).toBe(200);

    const patchRes = await request.patch(`http://localhost:3000/api/specs/${create.body.specId}/layers`, {
      data: { layer: 'L3', patch: { technicalNotes: 'too late' } },
    });
    expect(patchRes.status()).toBe(409);
  });
});
