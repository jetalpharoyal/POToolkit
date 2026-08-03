/**
 * E2E — Idea-first entry flow: spec creation with idea text, grounding, phase transition.
 *
 * Auth: CRUCIBLE_DEV_SESSION bypass (dev-user-001:local-tenant-001:admin).
 * DB:   dev tenant. Grounding tests use the seeded Payments domain (dom-payments-001),
 *       which already has prior specs with populated foundation dimensions.
 *       Mutation tests create a fresh spec per test to avoid polluting seed data.
 * LLM:  real Anthropic API (grounding synthesis makes an actual call).
 *
 * Note on IDOR / 403 tests: CRUCIBLE_DEV_SESSION bypasses auth for all requests
 * with a single identity — cross-user 403 scenarios cannot be tested without a
 * second session. Covered by unit tests instead (see spec-patch.test.ts's ownership
 * checks, following the same limitation documented in foundation-dimensions.spec.ts).
 */
import { test, expect } from '@playwright/test';
import { CrucibleApi, DEV_DOMAIN_NODE_ID } from './helpers/api';

test.describe('POST /api/specs — idea description required', () => {
  test('rejects spec creation without ideaDescription', async ({ request }) => {
    const res = await request.post('http://localhost:3000/api/specs', {
      data: { name: 'Missing Idea Spec', domainStrategyObjectId: DEV_DOMAIN_NODE_ID, playbook: 'generic_saas' },
    });
    expect(res.status()).toBe(400);
  });

  test('accepts spec creation with a valid ideaDescription, phase starts at idea_capture', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({
      name: CrucibleApi.specName('Idea capture create'),
      playbook: 'generic_saas',
      ideaDescription: 'Let SME customers pre-authorize recurring supplier payments.',
    });
    expect(create.status).toBe(201);

    const spec = await api.getSpec(create.body.specId);
    expect(spec.status).toBe(200);
    expect(spec.body.phase).toBe('idea_capture');
    expect(spec.body.ideaDescription).toBe('Let SME customers pre-authorize recurring supplier payments.');
  });
});

test.describe('POST /api/specs/[id]/grounding', () => {
  test('grounding for a spec in a domain with prior specs returns facts citing them', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({
      name: CrucibleApi.specName('Grounding with prior specs'),
      domainStrategyObjectId: DEV_DOMAIN_NODE_ID,
      playbook: 'banking',
      ideaDescription: 'Let SME customers pre-authorize recurring supplier payments via Open Banking.',
    });
    expect(create.status).toBe(201);

    const grounding = await api.grounding(create.body.specId);
    expect(grounding.status).toBe(200);
    // Deterministic: the DB query for prior specs in this domain ran and found data.
    expect(grounding.body.priorSpecsConsidered).toBeGreaterThan(0);
    expect(grounding.body.llmAvailable).toBe(true);
    expect(grounding.body.facts.length).toBeGreaterThan(0);
    // Structural correctness of every fact — not which source the LLM chose to
    // foreground in its narrative, which varies run to run and would make this flaky.
    for (const fact of grounding.body.facts) {
      expect(['prior_spec', 'key_result', 'guardrail']).toContain(fact.sourceType);
      expect(fact.sourceLabel.length).toBeGreaterThan(0);
    }
  });

  test('grounding response includes the idea description and domain', async ({ request }) => {
    const api = new CrucibleApi(request);
    const idea = 'A distinctive idea text to check round-trip.';
    const create = await api.createSpec({
      name: CrucibleApi.specName('Grounding round-trip'),
      domainStrategyObjectId: DEV_DOMAIN_NODE_ID,
      ideaDescription: idea,
    });
    const grounding = await api.grounding(create.body.specId);
    expect(grounding.status).toBe(200);
    expect(grounding.body.ideaDescription).toBe(idea);
    expect(grounding.body.domain?.id).toBe(DEV_DOMAIN_NODE_ID);
  });

  test('grounding for a non-existent spec returns 404', async ({ request }) => {
    const api = new CrucibleApi(request);
    const grounding = await api.grounding('nonexistent-spec-id');
    expect(grounding.status).toBe(404);
  });
});

test.describe('PATCH /api/specs/[id] — idea_capture -> foundation_input transition', () => {
  test('transitions from idea_capture to foundation_input', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({ name: CrucibleApi.specName('Phase transition') });
    expect((await api.getSpec(create.body.specId)).body.phase).toBe('idea_capture');

    const patch = await api.patchPhase(create.body.specId, 'foundation_input');
    expect(patch.status).toBe(200);

    const spec = await api.getSpec(create.body.specId);
    expect(spec.body.phase).toBe('foundation_input');
  });

  test('rejects a second phase transition once already past idea_capture', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({ name: CrucibleApi.specName('Double transition') });
    await api.patchPhase(create.body.specId, 'foundation_input');

    const secondPatch = await api.patchPhase(create.body.specId, 'foundation_input');
    expect(secondPatch.status).toBe(409);
    expect(secondPatch.body.error).toBe('INVALID_PHASE_TRANSITION');
  });

  test('foundation dimensions are unaffected by the phase transition', async ({ request }) => {
    const api = new CrucibleApi(request);
    const create = await api.createSpec({ name: CrucibleApi.specName('Dimensions intact'), playbook: 'banking' });
    await api.patchPhase(create.body.specId, 'foundation_input');

    const dims = await api.getDimensions(create.body.specId);
    expect(dims.status).toBe(200);
    expect(dims.body.dimensions).toHaveLength(9);
  });
});
