import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as globalSchema from './schema/global.js';
import * as identitySchema from './schema/tenant/identity.js';
import * as strategySchema from './schema/tenant/strategy.js';
import * as specSchema from './schema/tenant/spec.js';
import * as artifactSchema from './schema/tenant/artifact.js';
import * as collaborationSchema from './schema/tenant/collaboration.js';
import * as teamsSchema from './schema/tenant/teams.js';
import * as changePackagesSchema from './schema/tenant/changePackages.js';
import * as challengesSchema from './schema/tenant/challenges.js';
import * as corpusSchema from './schema/tenant/corpus.js';
import { trace } from '@opentelemetry/api';

const tenantSchema = {
  ...identitySchema,
  ...strategySchema,
  ...specSchema,
  ...artifactSchema,
  ...collaborationSchema,
  ...teamsSchema,
  ...changePackagesSchema,
  ...challengesSchema,
  ...corpusSchema,
};

const SLOW_QUERY_MS = parseInt(process.env['SLOW_QUERY_MS'] ?? '500', 10);

const drizzleLogger = {
  logQuery(query: string, params: unknown[]): void {
    const span = trace.getActiveSpan();
    const trimmed = query.substring(0, 500);
    const paramCount = params.length;

    // Attach every query as a span event — visible in any OTel-compatible backend
    span?.addEvent('db.query', {
      'db.system': 'postgresql',
      'db.statement': trimmed,
      'db.params_count': paramCount,
    });

    // Slow-query warning: Drizzle fires logQuery before execution so we use a
    // zero-delay callback to approximate post-execution timing.
    const t0 = Date.now();
    setTimeout(() => {
      const ms = Date.now() - t0;
      if (ms >= SLOW_QUERY_MS) {
        span?.addEvent('db.slow_query', { 'db.statement': trimmed, latencyMs: ms });
        console.warn(JSON.stringify({
          level: 'warn', time: Date.now(), service: 'crucible-db',
          msg: 'slow query', latencyMs: ms, paramCount, query: trimmed,
        }));
      }
    }, 0);
  },
};

export const globalDb = drizzle(
  postgres(process.env['DATABASE_URL'] ?? 'postgresql://localhost/crucible', { max: 5 }),
  { schema: globalSchema, logger: drizzleLogger }
);

const tenantDbCache = new Map<string, ReturnType<typeof drizzle>>();

/**
 * Returns a Drizzle client scoped to the tenant's Postgres schema.
 * Injection guard: tenantId must match ULID/UUID pattern (alphanumeric + hyphens only).
 */
export function getTenantDb(tenantId: string): ReturnType<typeof drizzle> {
  if (!/^[0-9a-zA-Z-]+$/.test(tenantId)) {
    throw new Error(`Invalid tenantId: ${tenantId}`);
  }
  const schemaName = `tenant_${tenantId.replace(/-/g, '_')}`;
  const cached = tenantDbCache.get(tenantId);
  if (cached) return cached;

  const client = postgres(process.env['DATABASE_URL'] ?? 'postgresql://localhost/crucible', {
    max: 3,
    connection: { search_path: schemaName },
  });
  const db = drizzle(client, { schema: tenantSchema, logger: drizzleLogger });
  tenantDbCache.set(tenantId, db);
  return db;
}
