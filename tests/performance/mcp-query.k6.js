/**
 * k6 performance test — MCP spec query load test.
 * Tests the agent-consumption path: GET /spec/:id/layer/L5.
 * Expected: p99 < 500ms (DB read only, no LLM).
 *
 * Run: k6 run tests/performance/mcp-query.k6.js
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';

const l5QueryLatency = new Trend('l5_query_latency_ms', true);

export const options = {
  vus: 100,
  duration: '60s',
  thresholds: {
    l5_query_latency_ms: ['p(99)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

const ENGINE_URL = __ENV.ENGINE_URL || 'http://localhost:3001';
const API_KEY = __ENV.MCP_API_KEY || 'test-key';
const SPEC_ID = __ENV.SPEC_ID || 'test-spec-id';

export default function () {
  const start = Date.now();
  const res = http.get(
    `${ENGINE_URL}/spec/${SPEC_ID}/layer/L5`,
    { headers: { 'Authorization': `Bearer ${API_KEY}`, 'X-Request-Id': `k6-${__VU}-${__ITER}` } }
  );
  l5QueryLatency.add(Date.now() - start);
  check(res, {
    'L5 query OK': (r) => r.status === 200 || r.status === 404,
    'response < 500ms': (r) => r.timings.duration < 500,
  });
  sleep(0.1);
}
