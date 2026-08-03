/**
 * k6 performance test — spec session load test.
 * NFR-001: p99 first challenge response < 5000ms.
 * NFR-008: 500 concurrent spec sessions without degradation.
 *
 * Run: k6 run tests/performance/spec-session.k6.js
 * At full scale: k6 run --vus 500 --duration 60s tests/performance/spec-session.k6.js
 */
import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const firstChallengeLatency = new Trend('first_challenge_latency_ms', true);
const sessionEstablishLatency = new Trend('session_establish_latency_ms', true);
const challengeErrors = new Counter('challenge_errors');

export const options = {
  stages: [
    { duration: '30s', target: 50 },
    { duration: '60s', target: 500 }, // NFR-008: hold at 500 concurrent
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    first_challenge_latency_ms: ['p(99)<5000'],   // NFR-001
    session_establish_latency_ms: ['p(95)<2000'],
    challenge_errors: ['count<5'],
    http_req_failed: ['rate<0.01'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3001';
const ENGINE_WS = __ENV.ENGINE_WS || 'ws://localhost:3001';

export default function () {
  const health = http.get(`${BASE_URL}/health`);
  check(health, { 'engine healthy': (r) => r.status === 200 });

  const specId = `perf-test-spec-${__VU}-${__ITER}`;
  const sessionStart = Date.now();
  let firstChallengeReceived = false;

  const res = ws.connect(
    `${ENGINE_WS}/session/${specId}`,
    {
      headers: {
        'Cookie': `crucible_session=${__ENV.TEST_SESSION_TOKEN || 'test-token'}`,
        'Origin': 'http://localhost:3000',
      },
    },
    function (socket) {
      socket.on('open', () => {
        sessionEstablishLatency.add(Date.now() - sessionStart);
      });

      socket.on('message', (data) => {
        try {
          const msg = JSON.parse(data);
          if (msg.type === 'challenge' && !firstChallengeReceived) {
            firstChallengeLatency.add(Date.now() - sessionStart);
            firstChallengeReceived = true;
          }
          if (msg.type === 'error') challengeErrors.add(1);
        } catch (_e) {
          challengeErrors.add(1);
        }
      });

      socket.on('error', () => challengeErrors.add(1));

      socket.setTimeout(() => {
        socket.send(JSON.stringify({ type: 'ping' }));
      }, 500);

      socket.setTimeout(() => socket.close(), 10000);
    }
  );

  check(res, { 'WS connected': (r) => r && r.status !== undefined });
  sleep(1);
}
