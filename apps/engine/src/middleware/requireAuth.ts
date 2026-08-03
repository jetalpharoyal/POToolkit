import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AuthSession } from '@crucible/types';

/**
 * DEV AUTH BYPASS — activated by CRUCIBLE_DEV_SESSION env var.
 * Same logic as apps/web — both services honour the same bypass in development.
 */
function getDevSession(): AuthSession | null {
  if (process.env['NODE_ENV'] === 'production') return null;
  const bypass = process.env['CRUCIBLE_DEV_SESSION'];
  if (!bypass) return null;
  const [userId, tenantId, role] = bypass.split(':');
  if (!userId || !tenantId || !role) return null;
  return {
    userId,
    tenantId,
    role: role as AuthSession['role'],
    expiresAt: new Date(Date.now() + 8 * 3_600_000).toISOString(),
  };
}

/**
 * requireAuth — Fastify preHandler hook.
 * In development: CRUCIBLE_DEV_SESSION bypass skips WorkOS.
 * In production: validates WorkOS sealed session cookie.
 */
export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  // Dev bypass
  const devSession = getDevSession();
  if (devSession) {
    (request as FastifyRequest & { auth: AuthSession }).auth = devSession;
    return;
  }

  const cookieHeader = (request.headers as Record<string, string | undefined>)['cookie'];
  const match = cookieHeader?.match(/(?:^|;\s*)crucible_session=([^;]+)/);
  const token = match?.[1];

  if (!token) {
    await reply.code(401).send({ error: 'UNAUTHORIZED', message: 'Authentication required', timestamp: new Date().toISOString() });
    return;
  }

  try {
    const { WorkOS } = await import('@workos-inc/node');
    const workos = new WorkOS(process.env['WORKOS_API_KEY'] ?? '');
    const cookieSession = workos.userManagement.loadSealedSession({
      sessionData: decodeURIComponent(token),
      cookiePassword: process.env['WORKOS_COOKIE_PASSWORD'] ?? '',
    });
    const authResult = await cookieSession.authenticate();
    if (!authResult.authenticated || !authResult.organizationId) throw new Error('Invalid session');

    const { getTenantDb } = await import('@crucible/db');
    const { users } = await import('@crucible/db');
    const { eq } = await import('drizzle-orm');
    const db = getTenantDb(authResult.organizationId);
    const [user] = await db.select({ role: users.role, status: users.status })
      .from(users).where(eq(users.workosUserId, authResult.user.id)).limit(1);

    if (!user || user.status !== 'active') {
      await reply.code(403).send({ error: 'FORBIDDEN', message: 'Account suspended', timestamp: new Date().toISOString() });
      return;
    }

    (request as FastifyRequest & { auth: AuthSession }).auth = {
      userId: authResult.user.id,
      tenantId: authResult.organizationId,
      role: user.role,
      expiresAt: new Date(Date.now() + 8 * 3_600_000).toISOString(),
    };
  } catch {
    await reply.code(401).send({ error: 'UNAUTHORIZED', message: 'Session invalid', timestamp: new Date().toISOString() });
  }
}
