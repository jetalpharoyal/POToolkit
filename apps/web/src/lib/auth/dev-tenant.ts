/**
 * Node-only dev-tenant helpers (DB access — do NOT import from middleware or
 * other edge code; dev.ts stays edge-safe for the middleware guard).
 */
import { getTenantDb, users } from '@crucible/db';
import { DEV_TENANT_COOKIE, parseDevSessionEnv } from './dev';

const ROLES = ['admin', 'author', 'reviewer', 'viewer', 'expert'] as const;
type DevRole = typeof ROLES[number];

/** Current dev tenant: cookie override wins, env default otherwise. */
export async function currentDevTenantId(): Promise<string | null> {
  const { cookies } = await import('next/headers');
  const cookieStore = await cookies();
  return cookieStore.get(DEV_TENANT_COOKIE)?.value ?? parseDevSessionEnv()?.tenantId ?? null;
}

/** Upsert the env dev user into a tenant so author/member behavior works there (idempotent). */
export async function upsertDevUser(tenantId: string): Promise<void> {
  const parsed = parseDevSessionEnv();
  if (!parsed) return;
  const role: DevRole = (ROLES as readonly string[]).includes(parsed.role) ? (parsed.role as DevRole) : 'admin';
  const db = getTenantDb(tenantId);
  await db.insert(users).values({
    id: parsed.userId,
    workosUserId: `workos_dev_${parsed.userId}`,
    email: 'dev@localhost',
    name: 'Dev Admin',
    role,
    status: 'active',
  }).onConflictDoNothing();
}
