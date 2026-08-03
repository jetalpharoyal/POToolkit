/**
 * MCP Server routes — REQ-017.
 * Agent-consumable REST API for spec of record queries.
 * Auth: per-tenant Bearer API key. TenantId is ALWAYS resolved server-side from the key —
 *   the client MUST NOT supply X-Tenant-Id to scope access (cross-tenant bypass prevention).
 *
 * Security model:
 * - API keys are stored as SHA-256 hashes in the global `mcp_api_keys` table
 * - Key lookup binds the request to a specific tenantId
 * - timingSafeEqual used for all token comparisons
 * - Any client-supplied X-Tenant-Id is ignored
 *
 * EH-007: expired assumptions → X-Crucible-Expired-Assumptions: true + halt instruction.
 *
 * Handoff payload: v1 responses may additionally carry decisions log, risk register,
 * scope assessment summary and impact map fields, plus X-Crucible-Deferred-Risks and
 * X-Crucible-Agent-Caution headers when deferred/accepted high-or-critical risks ship.
 */
import type { FastifyInstance } from 'fastify';
import { getTenantDb, specVersions, specLayers, assumptions, challenges, specs, globalDb, mcpApiKeys } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { hashTokenToBuffer, compareTokenHashes } from '../lib/mcpKey.js';
import { buildDecisionsLog, buildRiskRegister, buildCautionInstruction, summarizeScopeAssessment } from '../lib/handoffContext.js';

interface ResolvedKey {
  tenantId: string;
  keyId: string;
}

/**
 * resolveApiKey — looks up the hashed Bearer token in mcp_api_keys.
 * Returns { tenantId, keyId } on success, null on any failure.
 * Uses SHA-256 hash comparison — raw token is never compared in plaintext.
 * timingSafeEqual prevents timing attacks on the hash comparison.
 */
async function resolveApiKey(
  authHeader: string | undefined
): Promise<ResolvedKey | null> {
  if (!authHeader?.startsWith('Bearer ')) return null;
  const rawToken = authHeader.slice(7);
  if (!rawToken) return null;

  const tokenHashBuf = hashTokenToBuffer(rawToken);

  // Look up in global table — all active keys for cross-tenant safety
  const keys = await globalDb.select({
    id: mcpApiKeys.id,
    keyHash: mcpApiKeys.keyHash,
    tenantId: mcpApiKeys.tenantId,
    expiresAt: mcpApiKeys.expiresAt,
  }).from(mcpApiKeys).where(eq(mcpApiKeys.isActive, true));

  for (const key of keys) {
    const storedBuf = Buffer.from(key.keyHash, 'utf8');
    if (!compareTokenHashes(storedBuf, tokenHashBuf)) continue;
    // Check expiry
    if (key.expiresAt && new Date(key.expiresAt) < new Date()) continue;
    // Update last_used_at (fire-and-forget — don't block the request)
    void globalDb.update(mcpApiKeys)
      .set({ lastUsedAt: new Date() })
      .where(eq(mcpApiKeys.id, key.id))
      .catch(() => undefined);
    return { tenantId: key.tenantId, keyId: key.id };
  }
  return null;
}

export async function mcpRoutes(app: FastifyInstance): Promise<void> {

  // GET /spec/:id — full spec at latest published version
  app.get('/spec/:id', async (request, reply) => {
    const headers = request.headers as Record<string, string | undefined>;
    const resolved = await resolveApiKey(headers['authorization']);
    if (!resolved) {
      return reply.code(401).send({ error: 'UNAUTHORIZED', message: 'Valid Bearer API key required', timestamp: new Date().toISOString() });
    }

    // tenantId comes ONLY from the key lookup — never from the client
    const { tenantId } = resolved;
    const specId = (request.params as { id: string }).id;
    const db = getTenantDb(tenantId);

    const [version] = await db.select().from(specVersions)
      .where(and(eq(specVersions.specId, specId), eq(specVersions.status, 'published')))
      .orderBy(specVersions.versionNumber).limit(1);

    if (!version) return reply.code(404).send({ error: 'NOT_FOUND', message: 'No published version found for this spec in your tenant' });

    const [layers, openAssumptions, [spec], challengeRows] = await Promise.all([
      db.select().from(specLayers).where(eq(specLayers.specVersionId, version.id)),
      db.select().from(assumptions)
        .where(and(eq(assumptions.specId, specId), eq(assumptions.status, 'open'))),
      db.select({ impactMap: specs.impactMap, scopeAssessment: specs.scopeAssessment })
        .from(specs).where(eq(specs.id, specId)).limit(1),
      db.select({
        phase: challenges.phase,
        title: challenges.title,
        source: challenges.source,
        severity: challenges.severity,
        resolutionType: challenges.resolutionType,
        response: challenges.response,
        status: challenges.status,
        createdAt: challenges.createdAt,
      }).from(challenges).where(eq(challenges.specId, specId)),
    ]);
    const expiredCount = openAssumptions.filter((a) => new Date(a.expiresAt) < new Date()).length;

    const decisions = buildDecisionsLog(challengeRows);
    const riskRegister = buildRiskRegister(challengeRows);
    const caution = buildCautionInstruction(riskRegister);
    const deferredHighRisks = riskRegister.filter((r) => r.severity === 'high' || r.severity === 'critical').length;

    void reply.header('X-Crucible-Spec-Version', String(version.versionNumber));
    void reply.header('X-Crucible-Open-Assumptions', String(openAssumptions.length));
    void reply.header('X-Crucible-Expired-Assumptions', String(expiredCount > 0));
    void reply.header('X-Crucible-Deferred-Risks', String(riskRegister.length));
    if (expiredCount > 0) {
      void reply.header('X-Crucible-Agent-Instruction',
        'HALT: This spec contains expired assumptions. Route to assumption owners before proceeding.');
    }
    if (caution) {
      void reply.header('X-Crucible-Agent-Caution', caution);
    }

    return {
      specId,
      version: version.versionNumber,
      schema: 'crucible/value-spec/v1',
      layers: Object.fromEntries(layers.map((l) => [l.layer, l.content])),
      decisions,
      riskRegister,
      scopeAssessment: summarizeScopeAssessment(spec?.scopeAssessment ?? null),
      impactMap: spec?.impactMap ?? null,
      warnings: {
        expiredAssumptions: expiredCount > 0,
        openAssumptions: openAssumptions.length,
        deferredHighRisks,
      },
    };
  });

  // GET /spec/:id/layer/:layer — single layer query
  app.get('/spec/:id/layer/:layer', async (request, reply) => {
    const headers = request.headers as Record<string, string | undefined>;
    const resolved = await resolveApiKey(headers['authorization']);
    if (!resolved) return reply.code(401).send({ error: 'UNAUTHORIZED' });

    const { id: specId, layer } = request.params as { id: string; layer: string };
    if (!['L1', 'L2', 'L3', 'L4', 'L5'].includes(layer)) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', message: 'Layer must be L1–L5' });
    }

    const db = getTenantDb(resolved.tenantId);
    const [version] = await db.select().from(specVersions)
      .where(and(eq(specVersions.specId, specId), eq(specVersions.status, 'published'))).limit(1);

    if (!version) return reply.code(404).send({ error: 'NOT_FOUND' });

    const [specLayer] = await db.select().from(specLayers)
      .where(and(
        eq(specLayers.specVersionId, version.id),
        eq(specLayers.layer, layer as 'L1' | 'L2' | 'L3' | 'L4' | 'L5'),
      )).limit(1);

    if (!specLayer) return reply.code(404).send({ error: 'NOT_FOUND', message: `Layer ${layer} not found` });

    void reply.header('X-Crucible-Spec-Version', String(version.versionNumber));
    return { specId, version: version.versionNumber, layer, content: specLayer.content };
  });

  // GET /spec/:id/assumptions — assumption log (EH-007)
  app.get('/spec/:id/assumptions', async (request, reply) => {
    const headers = request.headers as Record<string, string | undefined>;
    const resolved = await resolveApiKey(headers['authorization']);
    if (!resolved) return reply.code(401).send({ error: 'UNAUTHORIZED' });

    const specId = (request.params as { id: string }).id;
    const db = getTenantDb(resolved.tenantId);

    const allAssumptions = await db.select().from(assumptions).where(eq(assumptions.specId, specId));
    const now = new Date();
    const withStatus = allAssumptions.map((a) => ({ ...a, isExpired: new Date(a.expiresAt) < now }));
    const expiredCount = withStatus.filter((a) => a.isExpired).length;

    void reply.header('X-Crucible-Expired-Assumptions', String(expiredCount > 0));
    return { specId, assumptions: withStatus, expiredCount };
  });
}
