import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getWorkOS } from '@/lib/workos';

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Best-effort WorkOS session revocation — logout always proceeds and the
  // cookie is always deleted, even if revocation fails.
  const token = request.cookies.get('crucible_session')?.value;
  if (token) {
    try {
      const cookieSession = getWorkOS().userManagement.loadSealedSession({
        sessionData: token,
        cookiePassword: process.env['WORKOS_COOKIE_PASSWORD'] ?? '',
      });
      const authResult = await cookieSession.authenticate();
      if (authResult.authenticated) {
        await getWorkOS().userManagement.revokeSession({ sessionId: authResult.sessionId });
      }
    } catch (err) {
      console.error('[auth/logout] WorkOS session revocation failed:', err);
    }
  }

  const response = NextResponse.redirect(new URL('/login', request.url));
  response.cookies.delete('crucible_session');
  return response;
}
