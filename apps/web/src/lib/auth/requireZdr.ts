import { requireAuth } from './requireAuth';
import { globalDb, tenants } from '@crucible/db';
import { eq } from 'drizzle-orm';
import type { AuthSession } from '@crucible/types';

export class ZdrRequiredError extends Error {
  constructor() { super('ZDR agreement required for LLM features'); }
}

/**
 * requireZdr — extends requireAuth with a ZDR agreement check.
 * Use on every route that makes an LLM call (CLAUDE.md: "No LLM call without ZDR agreement").
 * Throws ZdrRequiredError (not a redirect) so Route Handlers can return 403 cleanly.
 * Re-throws NEXT_REDIRECT from requireAuth unchanged.
 */
export async function requireZdr(): Promise<AuthSession> {
  const session = await requireAuth();
  const [tenant] = await globalDb
    .select({ zdrAgreement: tenants.zdrAgreement })
    .from(tenants)
    .where(eq(tenants.id, session.tenantId))
    .limit(1);
  if (!tenant?.zdrAgreement) throw new ZdrRequiredError();
  return session;
}
