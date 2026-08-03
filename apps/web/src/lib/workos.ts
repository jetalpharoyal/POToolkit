import { WorkOS } from '@workos-inc/node';

/**
 * Lazy WorkOS client — instantiated on first call, not at module load.
 * This prevents NoApiKeyProvidedException during startup when WORKOS_API_KEY
 * is not set (e.g. local dev with CRUCIBLE_DEV_SESSION bypass active).
 * Routes that actually need WorkOS will fail at call time with a clear error.
 */
let _workos: WorkOS | null = null;

export function getWorkOS(): WorkOS {
  if (_workos) return _workos;
  const apiKey = process.env['WORKOS_API_KEY'];
  if (!apiKey) {
    throw new Error(
      'WORKOS_API_KEY is not set. Set it in .env.local or activate the dev bypass: CRUCIBLE_DEV_SESSION=userId:tenantId:role'
    );
  }
  _workos = new WorkOS(apiKey, { clientId: process.env['WORKOS_CLIENT_ID'] });
  return _workos;
}

/** @deprecated use getWorkOS() — kept for compatibility with existing imports */
export const workos = new Proxy({} as WorkOS, {
  get(_target, prop) {
    return (getWorkOS() as unknown as Record<string | symbol, unknown>)[prop];
  },
});
