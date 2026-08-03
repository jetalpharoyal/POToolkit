import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { isDevBypassActive } from '@/lib/auth/dev';

const PUBLIC_PATHS = ['/api/auth/', '/login', '/api/health'];

export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }
  // Dev bypass — CRUCIBLE_DEV_SESSION skips cookie check entirely.
  // Never active in production (isDevBypassActive guards on NODE_ENV).
  if (isDevBypassActive()) {
    return NextResponse.next();
  }
  // Fast early-exit: redirect to login if session cookie is absent.
  // Full validation (signature, expiry, ZDR) happens server-side in requireAuth().
  if (!request.cookies.get('crucible_session')) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|prototype).*)'],
};
