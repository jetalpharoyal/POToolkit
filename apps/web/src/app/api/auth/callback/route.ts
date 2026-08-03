import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { timingSafeEqual, randomUUID } from 'node:crypto';
import { getWorkOS } from '@/lib/workos';
import { evaluateApproval } from '@/lib/auth/approval';
import { getTenantDb, auditLog, users, userInvitations } from '@crucible/db';
import { and, eq } from 'drizzle-orm';

const SESSION_COOKIE = 'crucible_session';
const STATE_COOKIE = 'crucible_oauth_state';

/**
 * Timing-safe string comparison — prevents timing attacks on the state token.
 * Returns true only when both strings are identical.
 */
function safeCompare(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    // Lengths must match; if they differ, compare same-length buffers to avoid
    // timing leak from early exit, then return false.
    if (bufA.length !== bufB.length) {
      timingSafeEqual(bufA, bufA); // dummy comparison — constant time
      return false;
    }
    return timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get('code');
  const returnedState = searchParams.get('state');

  // 1. Validate CSRF state — reject if missing or mismatched
  const expectedState = request.cookies.get(STATE_COOKIE)?.value;
  if (!expectedState || !returnedState || !safeCompare(expectedState, returnedState)) {
    console.warn('[auth/callback] OAuth state mismatch — possible CSRF attempt', {
      hasExpected: Boolean(expectedState),
      hasReturned: Boolean(returnedState),
    });
    return NextResponse.redirect(new URL('/login?error=state_mismatch', request.url));
  }

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=missing_code', request.url));
  }

  try {
    const authResult = await getWorkOS().userManagement.authenticateWithCode({
      code,
      clientId: process.env['WORKOS_CLIENT_ID'] ?? '',
      session: { sealSession: true, cookiePassword: process.env['WORKOS_COOKIE_PASSWORD'] ?? '' },
    });
    const { sealedSession, user: workosUser } = authResult;

    if (!sealedSession) {
      return NextResponse.redirect(new URL('/login?error=no_session', request.url));
    }

    // tenantId === WorkOS organizationId. Fall back to the sealed session's
    // organizationId if the top-level one is absent from the auth result.
    let tenantId = authResult.organizationId;
    if (!tenantId) {
      const cookieSession = getWorkOS().userManagement.loadSealedSession({
        sessionData: sealedSession,
        cookiePassword: process.env['WORKOS_COOKIE_PASSWORD'] ?? '',
      });
      const sessionAuth = await cookieSession.authenticate();
      if (sessionAuth.authenticated) tenantId = sessionAuth.organizationId;
    }
    if (!tenantId) {
      console.error('[auth/callback] no organizationId on auth result — cannot check approval');
      return NextResponse.redirect(new URL('/login?error=auth_failed', request.url));
    }

    // 2. Pre-approved-only gate — decide BEFORE issuing the session cookie
    const db = getTenantDb(tenantId);
    const [[user], [invitation]] = await Promise.all([
      db.select({ role: users.role, status: users.status })
        .from(users)
        .where(eq(users.workosUserId, workosUser.id))
        .limit(1),
      db.select({ role: userInvitations.role, status: userInvitations.status })
        .from(userInvitations)
        .where(and(eq(userInvitations.email, workosUser.email), eq(userInvitations.status, 'pending')))
        .limit(1),
    ]);

    const approval = evaluateApproval({ user: user ?? null, invitation: invitation ?? null });

    const ipAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
    const userAgent = request.headers.get('user-agent');
    // Best-effort audit — an audit failure must never block (or permit) login.
    const audit = async (action: 'login_denied' | 'login_success') => {
      try {
        await db.insert(auditLog).values({
          id: randomUUID(),
          actorId: workosUser.id,
          actorType: 'user',
          action,
          resourceType: 'auth',
          resourceId: workosUser.email,
          ipAddress,
          userAgent,
        });
      } catch (auditErr) {
        console.error(`[auth/callback] failed to write ${action} audit record:`, auditErr);
      }
    };

    if (approval.decision === 'deny') {
      await audit('login_denied');
      const denied = NextResponse.redirect(new URL('/login?error=not_approved', request.url));
      // Consume and clear the state cookie — single use (no session cookie is set)
      denied.cookies.delete(STATE_COOKIE);
      return denied;
    }

    // allow / provision — provisioning itself happens lazily in getSession()
    await audit('login_success');

    const response = NextResponse.redirect(new URL('/dashboard', request.url));

    // Set session cookie
    response.cookies.set(SESSION_COOKIE, sealedSession, {
      httpOnly: true,
      secure: process.env['NODE_ENV'] === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 8, // 8 hours
      path: '/',
    });

    // Consume and clear the state cookie — single use
    response.cookies.delete(STATE_COOKIE);

    return response;
  } catch (err) {
    console.error('[auth/callback] WorkOS exchange failed:', err);
    return NextResponse.redirect(new URL('/login?error=auth_failed', request.url));
  }
}
