/**
 * Dev-auth helpers — shared by session.ts, middleware and the dev-only
 * tenant-switcher API. Everything here is inert in production: the bypass
 * is only active when NODE_ENV !== 'production' AND CRUCIBLE_DEV_SESSION
 * is set (see session.ts for the original rationale).
 */

/** Cookie that overrides the env tenant when the dev bypass is active. */
export const DEV_TENANT_COOKIE = 'crucible_dev_tenant';

/** True only when the dev auth bypass is active (never in production). */
export function isDevBypassActive(): boolean {
  return process.env['NODE_ENV'] !== 'production' && !!process.env['CRUCIBLE_DEV_SESSION'];
}

/** Parses "userId:tenantId:role" from CRUCIBLE_DEV_SESSION; null when malformed. */
export function parseDevSessionEnv(): { userId: string; tenantId: string; role: string } | null {
  const bypass = process.env['CRUCIBLE_DEV_SESSION'];
  if (!bypass) return null;
  const [userId, tenantId, role] = bypass.split(':');
  if (!userId || !tenantId || !role) return null;
  return { userId, tenantId, role };
}

/** Slugifies a display name into a tenant id ("Acme Corp!" → "acme-corp"), max 40 chars. */
export function slugifyTenantId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
}

/** Appends -2, -3, … to a slug until it is not in `existing`. */
export function uniqueTenantId(slug: string, existing: ReadonlySet<string>): string {
  if (!existing.has(slug)) return slug;
  for (let n = 2; ; n++) {
    const candidate = `${slug}-${n}`;
    if (!existing.has(candidate)) return candidate;
  }
}
