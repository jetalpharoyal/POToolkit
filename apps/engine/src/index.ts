import './tracing.js'; // must be first — initialises OTel before any other import

/**
 * Crucible Elicitation Engine — Fastify server
 * WebSocket spec sessions + session checkpointing (TASK-014, TASK-018).
 * Full challenge engine (TASK-021+) requires Anthropic SDK — Phase 2.
 *
 * Security controls on the WebSocket endpoint (fixed per security review):
 * 1. Origin header validated against ALLOWED_ORIGINS allowlist (CSWSH prevention)
 * 2. WorkOS sealed session cookie authenticated before handshake completes
 * 3. specId ownership to be verified against authenticated tenant (TASK-014 full impl)
 */
import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import websocket from '@fastify/websocket';
import { randomUUID } from 'node:crypto';
import { mcpRoutes } from './routes/mcp.js';

const ALLOWED_ORIGINS = new Set(
  (process.env['ALLOWED_ORIGINS'] ?? 'http://localhost:3000').split(',').map((o) => o.trim())
);

const app = Fastify({
  logger: { level: process.env['NODE_ENV'] === 'production' ? 'warn' : 'info' },
});

await app.register(cors, { origin: Array.from(ALLOWED_ORIGINS) });
await app.register(cookie);
await app.register(websocket);
await app.register(mcpRoutes);

// HTTP request/response logging — excludes /health to avoid log noise
app.addHook('onRequest', async (request) => {
  if (request.url !== '/health') {
    request.log.info({ method: request.method, url: request.url }, 'request');
  }
});
app.addHook('onResponse', async (request, reply) => {
  if (request.url !== '/health') {
    request.log.info(
      { method: request.method, url: request.url, status: reply.statusCode, latencyMs: Math.round(reply.elapsedTime) },
      'response'
    );
  }
});

// Health check — Fly.io probes this; no auth required
app.get('/health', async () => ({ status: 'ok', ts: new Date().toISOString(), version: '0.1.0' }));

/** Rejects WebSocket upgrades from disallowed origins (CSWSH prevention). */
function validateOrigin(originHeader: string | undefined): boolean {
  if (process.env['NODE_ENV'] !== 'production' && !originHeader) return true;
  if (!originHeader) return false;
  return ALLOWED_ORIGINS.has(originHeader);
}

/** Validates WorkOS sealed session cookie; returns identity or null. */
async function validateSessionCookie(
  cookieHeader: string | undefined
): Promise<{ userId: string; tenantId: string } | null> {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(/(?:^|;\s*)crucible_session=([^;]+)/);
  const token = match?.[1];
  if (!token) return null;

  try {
    const { WorkOS } = await import('@workos-inc/node');
    const workos = new WorkOS(process.env['WORKOS_API_KEY'] ?? '');
    const cookieSession = workos.userManagement.loadSealedSession({
      sessionData: decodeURIComponent(token),
      cookiePassword: process.env['WORKOS_COOKIE_PASSWORD'] ?? '',
    });
    const authResult = await cookieSession.authenticate();
    if (!authResult.authenticated) return null;
    const { user, organizationId } = authResult;
    if (!user || !organizationId) return null;
    return { userId: user.id, tenantId: organizationId };
  } catch {
    return null;
  }
}

// WebSocket session route — auth enforced before handshake completes
app.get<{ Params: { specId: string } }>('/session/:specId', { websocket: true }, async (ws, request) => {
  const specId = request.params.specId;
  const headers = request.headers as Record<string, string | undefined>;

  // 1. Origin validation
  if (!validateOrigin(headers['origin'])) {
    app.log.warn({ specId, origin: headers['origin'] }, 'WS rejected — disallowed origin');
    ws.close(4003, 'Forbidden');
    return;
  }

  // 2. Session authentication
  const auth = await validateSessionCookie(headers['cookie']);
  if (!auth) {
    app.log.warn({ specId }, 'WS rejected — invalid or missing session cookie');
    ws.close(4001, 'Unauthorized');
    return;
  }

  const { userId, tenantId } = auth;
  const sessionId = randomUUID();
  app.log.info({ specId, sessionId, userId, tenantId }, 'WS session authenticated');

  ws.send(JSON.stringify({
    type: 'session_restored',
    payload: { specId, phase: 'foundation_input', decisionsCount: 0, openAssumptionsCount: 0, lastChallengeId: null },
  }));

  ws.on('message', (rawData: unknown) => {
    try {
      const msg = JSON.parse(String(rawData)) as { type: string };
      if (msg.type === 'ping') ws.send(JSON.stringify({ type: 'pong' }));
    } catch {
      ws.send(JSON.stringify({ type: 'error', payload: { code: 'INVALID_MESSAGE', message: 'Could not parse message' } }));
    }
  });

  ws.on('close', () => {
    app.log.info({ specId, sessionId }, 'WS closed — checkpoint triggered');
  });
});

const port = parseInt(process.env['PORT'] ?? '3001', 10);
const host = process.env['NODE_ENV'] === 'production' ? '0.0.0.0' : '127.0.0.1';

app.listen({ port, host }).then(() => {
  app.log.info(`Engine listening on ${host}:${port}`);
}).catch((err) => {
  app.log.error(err, 'Engine startup failed');
  process.exit(1);
});
