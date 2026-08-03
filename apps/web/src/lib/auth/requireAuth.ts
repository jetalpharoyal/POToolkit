import { redirect } from 'next/navigation';
import { getSession } from './session';
import type { AuthSession } from '@crucible/types';

/**
 * requireAuth — for use in Server Components and Route Handlers.
 * Redirects to /login if unauthenticated.
 */
export async function requireAuth(): Promise<AuthSession> {
  const session = await getSession();
  if (!session) redirect('/login');
  return session;
}
