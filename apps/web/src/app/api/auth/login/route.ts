import { type NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';

const STATE_COOKIE = 'crucible_oauth_state';
const STATE_MAX_AGE = 60 * 10;

export async function GET(request: NextRequest): Promise<NextResponse> {
  // Dev bypass: if CRUCIBLE_DEV_SESSION is set, skip WorkOS entirely
  if (process.env['NODE_ENV'] !== 'production' && process.env['CRUCIBLE_DEV_SESSION']) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // Production: full WorkOS CSRF-protected OAuth flow
  const { getWorkOS } = await import('@/lib/workos');
  const state = randomBytes(32).toString('base64url');

  const authorizationUrl = getWorkOS().userManagement.getAuthorizationUrl({
    provider: 'authkit',
    clientId: process.env['WORKOS_CLIENT_ID'] ?? '',
    redirectUri: process.env['WORKOS_REDIRECT_URI'] ?? 'http://localhost:3000/api/auth/callback',
    state,
  });

  const response = NextResponse.redirect(authorizationUrl);
  response.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env['NODE_ENV'] === 'production',
    sameSite: 'lax',
    maxAge: STATE_MAX_AGE,
    path: '/api/auth/callback',
  });
  return response;
}
