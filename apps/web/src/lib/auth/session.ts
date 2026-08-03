import type { AuthSession } from '@crucible/types';
import { evaluateApproval } from './approval';
import { DEV_TENANT_COOKIE, isDevBypassActive, parseDevSessionEnv } from './dev';

const COOKIE_NAME = 'crucible_session';

/**
 * DEV AUTH BYPASS — activated by CRUCIBLE_DEV_SESSION env var.
 * Format: "userId:tenantId:role" e.g. "dev-user-001:local-tenant-001:admin"
 * Never active in production (NODE_ENV check).
 * The crucible_dev_tenant cookie (set by the dev tenant switcher) overrides
 * the env tenantId so local products can be switched without a restart.
 */
async function getDevSession(): Promise<AuthSession | null> {
  if (!isDevBypassActive()) return null;
  const parsed = parseDevSessionEnv();
  if (!parsed) return null;
  const { cookies } = await import('next/headers');
  const cookieStore = await cookies();
  const tenantOverride = cookieStore.get(DEV_TENANT_COOKIE)?.value;
  return {
    userId: parsed.userId,
    tenantId: tenantOverride || parsed.tenantId,
    role: parsed.role as AuthSession['role'],
    expiresAt: new Date(Date.now() + 8 * 3_600_000).toISOString(),
  };
}

/**
 * getSession — validates the WorkOS sealed session cookie.
 * Returns AuthSession if valid, null if missing/invalid/expired.
 * Dynamically imports to avoid edge runtime issues.
 */
export async function getSession(): Promise<AuthSession | null> {
  // Dev bypass — skips WorkOS entirely in development
  const devSession = await getDevSession();
  if (devSession) return devSession;
  const { cookies } = await import('next/headers');
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { getWorkOS } = await import('../workos');
    const cookieSession = getWorkOS().userManagement.loadSealedSession({
      sessionData: token,
      cookiePassword: process.env['WORKOS_COOKIE_PASSWORD'] ?? '',
    });
    const authResult = await cookieSession.authenticate();

    if (!authResult.authenticated) return null;
    const { user: workosUser, organizationId } = authResult;
    if (!workosUser || !organizationId) return null;

    const { getTenantDb, auditLog, users, smePacks, userInvitations } = await import('@crucible/db');
    const { and, eq } = await import('drizzle-orm');
    const { randomUUID } = await import('node:crypto');

    const db = getTenantDb(organizationId);
    const [user] = await db
      .select({ role: users.role, status: users.status })
      .from(users)
      .where(eq(users.workosUserId, workosUser.id))
      .limit(1);

    // Only pending invitations can provision a user — an accepted/revoked
    // invite must not re-provision.
    let invitation: Pick<typeof userInvitations.$inferSelect, 'id' | 'role' | 'packId' | 'status'> | null = null;
    if (!user) {
      const [invite] = await db
        .select({ id: userInvitations.id, role: userInvitations.role, packId: userInvitations.packId, status: userInvitations.status })
        .from(userInvitations)
        .where(and(eq(userInvitations.email, workosUser.email), eq(userInvitations.status, 'pending')))
        .limit(1);
      invitation = invite ?? null;
    }

    const approval = evaluateApproval({ user: user ?? null, invitation });

    if (approval.decision === 'deny') {
      // Best-effort audit — an audit failure must never block session handling.
      try {
        await db.insert(auditLog).values({
          id: randomUUID(),
          actorId: workosUser.id,
          actorType: 'user',
          action: 'session_denied',
          resourceType: 'auth',
          resourceId: workosUser.email,
        });
      } catch (auditErr) {
        console.error('[auth/session] failed to write session_denied audit record:', auditErr);
      }
      return null;
    }

    // Auto-provision expert users who accepted a WorkOS invitation
    if (approval.decision === 'provision' && invitation) {
      const newUserId = randomUUID();
      await db.insert(users).values({
        id: newUserId,
        workosUserId: workosUser.id,
        email: workosUser.email,
        name: `${workosUser.firstName ?? ''} ${workosUser.lastName ?? ''}`.trim() || workosUser.email,
        role: invitation.role,
        status: 'active',
      });
      await db.update(userInvitations)
        .set({ status: 'accepted' })
        .where(eq(userInvitations.id, invitation.id));
      if (invitation.packId) {
        await db.update(smePacks)
          .set({ assigneeUserId: newUserId })
          .where(eq(smePacks.id, invitation.packId));
      }
    }

    const role = approval.role;
    if (!role) return null;

    return {
      userId: workosUser.id,
      tenantId: organizationId,
      role: role as AuthSession['role'],
      expiresAt: new Date(Date.now() + 8 * 3_600_000).toISOString(),
    };
  } catch {
    return null;
  }
}
