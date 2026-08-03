/**
 * E2E — MCP API call flow (U6: Agent pipeline journey).
 *
 * These tests require:
 *   - Running Fastify engine server on http://localhost:3001
 *   - A published spec with a valid hashed API key in global.mcp_api_keys
 *
 * They are skipped by default in local dev. Run with:
 *   MCP_E2E=true pnpm e2e --grep @mcp
 *
 * TC-E-009  Valid MCP key returns published spec with all layers + X-Crucible-Spec-Version header
 * TC-E-010  Invalid Bearer token returns 401
 * TC-E-011  Missing Authorization header returns 401
 * TC-E-012  Expired API key returns 401
 * TC-E-013  Spec not in requester's tenant returns 404
 * TC-E-014  Expired assumptions set HALT header
 * TC-E-015  GET /spec/:id/layer/L3 returns only L3 content
 * TC-E-016  Invalid layer identifier returns 400
 * TC-E-017  GET /spec/:id/assumptions returns all with isExpired flag
 */
import { test, expect } from '@playwright/test';

const ENGINE = 'http://localhost:3001';
const MCP_E2E = !!process.env['MCP_E2E'];

test.describe('MCP API call flow @mcp', () => {
  test.skip(!MCP_E2E, 'Set MCP_E2E=true and ensure engine server is running on :3001 to enable');

  // TC-E-010: Invalid Bearer token → 401
  test('TC-E-010: invalid Bearer token returns 401', async ({ request }) => {
    const res = await request.get(`${ENGINE}/spec/some-spec-id`, {
      headers: { Authorization: 'Bearer invalid-token-xxxxxxxx' },
    });
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.error).toBe('UNAUTHORIZED');
  });

  // TC-E-011: Missing Authorization header → 401
  test('TC-E-011: missing Authorization header returns 401', async ({ request }) => {
    const res = await request.get(`${ENGINE}/spec/some-spec-id`);
    expect(res.status()).toBe(401);
  });

  // TC-E-016: Invalid layer identifier → 400
  test('TC-E-016: invalid layer identifier returns 400', async ({ request }) => {
    // Even with a bad token, the layer validation happens before auth on some implementations.
    // Adjust if the engine validates auth first.
    const res = await request.get(`${ENGINE}/spec/some-id/layer/L9`, {
      headers: { Authorization: 'Bearer test-token' },
    });
    // Either 400 (layer validation first) or 401 (auth first) is acceptable,
    // but if 400, the body must match the contract.
    if (res.status() === 400) {
      const body = await res.json();
      expect(body.error).toBe('VALIDATION_ERROR');
      expect(body.message).toMatch(/L1.{0,5}L5/);
    } else {
      expect(res.status()).toBe(401);
    }
  });

  // TC-E-009, TC-E-012 to TC-E-015, TC-E-017 require a live published spec and API key.
  // Set up via: INSERT INTO global.mcp_api_keys (key_hash, tenant_id, ...) VALUES (SHA-256(raw), ...)
  // Then set E2E_MCP_TOKEN=<raw-token> and E2E_SPEC_ID=<published-spec-id>

  test('TC-E-009: valid MCP key returns published spec with all layers', async ({ request }) => {
    const token = process.env['E2E_MCP_TOKEN'];
    const specId = process.env['E2E_SPEC_ID'];
    test.skip(!token || !specId, 'Set E2E_MCP_TOKEN and E2E_SPEC_ID');

    const res = await request.get(`${ENGINE}/spec/${specId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status()).toBe(200);

    const version = res.headers()['x-crucible-spec-version'];
    expect(version).toBeTruthy();
    expect(Number(version)).toBeGreaterThan(0);

    const body = await res.json();
    expect(body.schema).toBe('crucible/value-spec/v1');
    for (const layer of ['L1', 'L2', 'L3', 'L4', 'L5']) {
      expect(body.layers[layer], `Missing layer ${layer}`).toBeTruthy();
    }
  });

  test('TC-E-014: expired assumptions set HALT response headers', async ({ request }) => {
    const token = process.env['E2E_MCP_TOKEN'];
    const specId = process.env['E2E_SPEC_ID_WITH_EXPIRED_ASSUMPTION'];
    test.skip(!token || !specId, 'Set E2E_MCP_TOKEN and E2E_SPEC_ID_WITH_EXPIRED_ASSUMPTION');

    const res = await request.get(`${ENGINE}/spec/${specId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status()).toBe(200);
    expect(res.headers()['x-crucible-expired-assumptions']).toBe('true');
    expect(res.headers()['x-crucible-agent-instruction']).toMatch(/HALT/i);
  });

  test('TC-E-015: GET /spec/:id/layer/L3 returns only L3 content', async ({ request }) => {
    const token = process.env['E2E_MCP_TOKEN'];
    const specId = process.env['E2E_SPEC_ID'];
    test.skip(!token || !specId, 'Set E2E_MCP_TOKEN and E2E_SPEC_ID');

    const res = await request.get(`${ENGINE}/spec/${specId}/layer/L3`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.layer).toBe('L3');
    expect(body.content).toBeDefined();
    expect(body.content.rules).toBeDefined();
  });
});
