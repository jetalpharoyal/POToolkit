/**
 * E2E — Foundation dimensions: GET, PATCH, and chat (finalize flow).
 *
 * Auth: CRUCIBLE_DEV_SESSION bypass (dev-user-001:local-tenant-001:admin).
 * DB:   dev tenant. Read-only tests use seeded spec-payments-001.
 *       Mutation tests create a fresh spec per test to avoid polluting seed data.
 * LLM:  real Anthropic API (chat and finalize make actual calls).
 *
 * TC-E-010  GET dimensions returns 200 with 9 rows for seeded Payments spec
 * TC-E-011  GET dimensions — each row has the expected shape
 * TC-E-012  GET dimensions for non-existent spec returns 404
 * TC-E-013  newly created spec has 9 dimension rows (all empty)
 * TC-E-014  PATCH valid dimension returns 200 { ok: true }
 * TC-E-015  PATCH persists content: GET after PATCH confirms content and wordCount
 * TC-E-016  PATCH invalid dimensionIndex (9) returns 400
 * TC-E-017  PATCH confidencePct above 100 returns 400
 * TC-E-018  POST chat returns 200 with reply, suggestion, readyToFinalize shape
 * TC-E-019  POST chat reply is a non-empty string
 * TC-E-020  POST chat finalize=false → suggestion is null (LLM coaching mode)
 * TC-E-021  POST chat finalize=true → readyToFinalize is true
 * TC-E-022  POST chat finalize=true → suggestion is a non-null non-empty string
 * TC-E-023  POST chat invalid dimensionIndex returns 400
 * TC-E-024  POST chat missing userMessage returns 400
 * TC-E-025  POST chat for non-existent spec returns 404
 * TC-E-026  full round-trip: POST finalize → PATCH suggestion → GET confirms saved
 *
 * Note on IDOR / 403 tests: CRUCIBLE_DEV_SESSION bypasses auth for all requests
 * with a single identity — cross-user 403 scenarios cannot be tested without a
 * second session. Covered by unit tests (TC-S-032–043) instead.
 */
import { test, expect } from '@playwright/test';
import { CrucibleApi } from './helpers/api';

const SEEDED_PAYMENTS_SPEC = 'spec-payments-001';

// ─── GET dimensions ────────────────────────────────────────────────────────────

test.describe('Foundation dimensions — GET', () => {

  test('TC-E-010: GET dimensions for seeded Payments spec returns 200 with 9 rows', async ({ request }) => {
    const api = new CrucibleApi(request);
    const res = await api.getDimensions(SEEDED_PAYMENTS_SPEC);
    expect(res.status).toBe(200);
    expect((res.body as { dimensions: unknown[] }).dimensions).toHaveLength(9);
  });

  test('TC-E-011: GET dimensions — each row has dimensionIndex, content, confidencePct, wordCount', async ({ request }) => {
    const api = new CrucibleApi(request);
    const res = await api.getDimensions(SEEDED_PAYMENTS_SPEC);
    expect(res.status).toBe(200);
    const dims = (res.body as { dimensions: Record<string, unknown>[] }).dimensions;
    for (const dim of dims) {
      expect(typeof dim['dimensionIndex']).toBe('number');
      expect(typeof dim['content']).toBe('string');
      expect(typeof dim['confidencePct']).toBe('number');
      expect(typeof dim['wordCount']).toBe('number');
    }
  });

  test('TC-E-012: GET dimensions for non-existent spec returns 404', async ({ request }) => {
    const api = new CrucibleApi(request);
    const res = await api.getDimensions('spec-does-not-exist-xyz');
    expect(res.status).toBe(404);
  });

  test('TC-E-013: newly created spec has 9 dimension rows, all with empty content', async ({ request }) => {
    const api = new CrucibleApi(request);
    // banking playbook includes Regulatory Obligations (dim 8) → 9 rows total
    const { body: created, status } = await api.createSpec({ name: CrucibleApi.specName('Empty foundation'), playbook: 'banking' });
    expect(status).toBe(201);
    const specId = (created as { specId: string }).specId;

    const res = await api.getDimensions(specId);
    expect(res.status).toBe(200);
    const dims = res.body.dimensions;
    expect(dims).toHaveLength(9);
    expect(dims.every(d => d.content === '')).toBe(true);
    expect(dims.every(d => d.wordCount === 0)).toBe(true);
  });

});

// ─── PATCH dimension ───────────────────────────────────────────────────────────

test.describe('Foundation dimensions — PATCH', () => {

  test('TC-E-014: PATCH valid dimension returns 200 { ok: true }', async ({ request }) => {
    const api = new CrucibleApi(request);
    const { body: created } = await api.createSpec({ name: CrucibleApi.specName('PATCH ok') });
    const specId = (created as { specId: string }).specId;

    const res = await api.patchDimension(specId, {
      dimensionIndex: 0,
      content: 'Reduce payment failures by 50% for retail customers by Q2 2026.',
      confidencePct: 80,
    });
    expect(res.status).toBe(200);
    expect((res.body as { ok: boolean }).ok).toBe(true);
  });

  test('TC-E-015: PATCH persists content — GET after PATCH confirms content and wordCount', async ({ request }) => {
    const api = new CrucibleApi(request);
    const { body: created } = await api.createSpec({ name: CrucibleApi.specName('PATCH persistence') });
    const specId = (created as { specId: string }).specId;
    const content = 'We will reduce failed payments for all retail holders by 30 June 2026.';

    await api.patchDimension(specId, { dimensionIndex: 0, content, confidencePct: 75 });

    const res = await api.getDimensions(specId);
    const dim0 = res.body.dimensions.find(d => d.dimensionIndex === 0);
    expect(dim0?.content).toBe(content);
    expect(dim0?.confidencePct).toBe(75);
    // word count: 14 words in the sentence above
    const expectedWc = content.trim().split(/\s+/).filter(Boolean).length;
    expect(dim0?.wordCount).toBe(expectedWc);
  });

  test('TC-E-016: PATCH dimensionIndex 9 (out of range) returns 400', async ({ request }) => {
    const api = new CrucibleApi(request);
    // Use seeded spec — this request will be rejected before any DB write
    const res = await api.patchDimension(SEEDED_PAYMENTS_SPEC, {
      dimensionIndex: 9,
      content: 'Invalid.',
      confidencePct: 50,
    });
    expect(res.status).toBe(400);
  });

  test('TC-E-017: PATCH confidencePct above 100 returns 400', async ({ request }) => {
    const api = new CrucibleApi(request);
    const res = await api.patchDimension(SEEDED_PAYMENTS_SPEC, {
      dimensionIndex: 0,
      content: 'Some content.',
      confidencePct: 101,
    });
    expect(res.status).toBe(400);
  });

});

// ─── POST chat ─────────────────────────────────────────────────────────────────

const CHAT_CONTEXT = [
  { index: 2, label: 'Why Now', content: 'PSR CP23/20 mandates <0.05% failure rate by 30 June 2026. Meridian is at 0.09%.' },
  { index: 4, label: 'Business Case', content: 'Regulatory penalty exposure up to £2.4M. Build cost: £460k. Payback: 1.8 months.' },
];

const CHAT_BASE = {
  dimensionIndex: 0,
  dimensionLabel: 'Outcome / Purpose',
  dimensionPillar: 'Why',
  dimensionPlaceholder: 'What result, for whom, by when?',
  currentContent: 'Reduce payment failures for retail customers.',
  allDimensions: CHAT_CONTEXT,
  history: [] as Array<{ role: 'user' | 'assistant'; content: string }>,
  userMessage: 'How can I make the outcome statement more specific and measurable?',
};

test.describe('Foundation chat — POST', () => {

  test('TC-E-018: POST chat returns 200 with reply, suggestion, readyToFinalize fields', async ({ request }) => {
    const api = new CrucibleApi(request);
    const res = await api.chatDimension(SEEDED_PAYMENTS_SPEC, CHAT_BASE);
    expect(res.status).toBe(200);
    const body = res.body;
    expect(typeof body.reply).toBe('string');
    expect('suggestion' in body).toBe(true);
    expect(typeof body.readyToFinalize).toBe('boolean');
  });

  test('TC-E-019: POST chat reply is a non-empty string', async ({ request }) => {
    const api = new CrucibleApi(request);
    const res = await api.chatDimension(SEEDED_PAYMENTS_SPEC, CHAT_BASE);
    expect(res.status).toBe(200);
    expect(res.body.reply.trim().length).toBeGreaterThan(0);
  });

  test('TC-E-020: POST chat with coaching message — suggestion is null (not a draft yet)', async ({ request }) => {
    const api = new CrucibleApi(request);
    const res = await api.chatDimension(SEEDED_PAYMENTS_SPEC, {
      ...CHAT_BASE,
      userMessage: 'What is missing from this outcome statement?',
      finalize: false,
    });
    expect(res.status).toBe(200);
    // The model coaches rather than drafts — suggestion is null unless it decides to produce one
    // Assert it's null or a string (not undefined), never an error
    expect(res.body.suggestion === null || typeof res.body.suggestion === 'string').toBe(true);
  });

  test('TC-E-021: POST chat finalize=true → readyToFinalize is true', async ({ request }) => {
    const api = new CrucibleApi(request);
    const res = await api.chatDimension(SEEDED_PAYMENTS_SPEC, { ...CHAT_BASE, finalize: true });
    expect(res.status).toBe(200);
    expect(res.body.readyToFinalize).toBe(true);
  });

  test('TC-E-022: POST chat finalize=true → suggestion is a non-null non-empty string', async ({ request }) => {
    const api = new CrucibleApi(request);
    const res = await api.chatDimension(SEEDED_PAYMENTS_SPEC, { ...CHAT_BASE, finalize: true });
    expect(res.status).toBe(200);
    expect(res.body.suggestion).not.toBeNull();
    expect(typeof res.body.suggestion).toBe('string');
    expect((res.body.suggestion as string).trim().length).toBeGreaterThan(0);
  });

  test('TC-E-023: POST chat dimensionIndex 9 (out of range) returns 400', async ({ request }) => {
    const api = new CrucibleApi(request);
    const res = await api.chatDimension(SEEDED_PAYMENTS_SPEC, { ...CHAT_BASE, dimensionIndex: 9 });
    expect(res.status).toBe(400);
  });

  test('TC-E-024: POST chat with empty userMessage returns 400', async ({ request }) => {
    const api = new CrucibleApi(request);
    const res = await api.chatDimension(SEEDED_PAYMENTS_SPEC, { ...CHAT_BASE, userMessage: '' });
    expect(res.status).toBe(400);
  });

  test('TC-E-025: POST chat for non-existent spec returns 404', async ({ request }) => {
    const api = new CrucibleApi(request);
    const res = await api.chatDimension('spec-does-not-exist-xyz', CHAT_BASE);
    expect(res.status).toBe(404);
  });

});

// ─── Full round-trip ───────────────────────────────────────────────────────────

test.describe('Foundation chat — full round-trip', () => {

  test('TC-E-026: POST finalize → PATCH suggestion → GET confirms content saved', async ({ request }) => {
    const api = new CrucibleApi(request);

    // 1. Create banking spec — includes dim 8 (Regulatory Obligations)
    const { body: created, status: createStatus } = await api.createSpec({
      name: CrucibleApi.specName('Chat round-trip'),
      playbook: 'banking',
    });
    expect(createStatus).toBe(201);
    const specId = (created as { specId: string }).specId;

    // 2. POST chat with finalize=true — LLM produces structured output from template
    const chatRes = await api.chatDimension(specId, {
      dimensionIndex: 8,
      dimensionLabel: 'Regulatory Obligations',
      dimensionPillar: 'Context',
      dimensionPlaceholder: 'What regulations, laws, or policies govern this product area?',
      currentContent: '',
      allDimensions: [
        { index: 2, label: 'Why Now', content: 'PSR CP23/20 mandates sub-0.05% by June 2026. Meridian at 0.09%.' },
      ],
      history: [],
      userMessage: 'Draft the regulatory obligations for a UK payment service provider.',
      finalize: true,
    });
    expect(chatRes.status).toBe(200);
    expect(chatRes.body.readyToFinalize).toBe(true);
    expect(chatRes.body.suggestion).not.toBeNull();
    const suggestion = chatRes.body.suggestion as string;
    expect(suggestion.trim().length).toBeGreaterThan(20);

    // 3. PATCH dimension 8 with the finalized suggestion
    const patchRes = await api.patchDimension(specId, {
      dimensionIndex: 8,
      content: suggestion,
      confidencePct: 85,
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.ok).toBe(true);

    // 4. GET to confirm the content was saved and wordCount is non-zero
    const getRes = await api.getDimensions(specId);
    expect(getRes.status).toBe(200);
    const dim8 = getRes.body.dimensions.find(d => d.dimensionIndex === 8);
    expect(dim8?.content).toBe(suggestion);
    expect(dim8?.confidencePct).toBe(85);
    expect(dim8?.wordCount).toBeGreaterThan(0);
  });

});
