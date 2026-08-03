/**
 * specAccess — capability-based access control for collaborative draft specs.
 *
 * A spec's effective access level for a session is resolved in precedence order:
 *   1. tenant admin                    → 'admin'
 *   2. spec author                     → 'author'
 *   3. spec_collaborators row (editor|commenter) → that role
 *   4. otherwise                       → null (no access)
 *
 * Capabilities per level:
 *   admin/author : read, edit, comment, manage
 *   editor       : read, edit, comment
 *   commenter    : read, comment
 *
 * `hasCapability` is pure and import-safe anywhere; all DB access lives in
 * `resolveSpecAccess` (one spec_collaborators lookup, only when needed).
 */
import { and, eq } from 'drizzle-orm';
import { getTenantDb, specCollaborators } from '@crucible/db';

export type SpecAccess = 'admin' | 'author' | 'editor' | 'commenter';
export type SpecCapability = 'read' | 'edit' | 'comment' | 'manage';

const CAPABILITIES: Record<SpecAccess, ReadonlySet<SpecCapability>> = {
  admin: new Set(['read', 'edit', 'comment', 'manage']),
  author: new Set(['read', 'edit', 'comment', 'manage']),
  editor: new Set(['read', 'edit', 'comment']),
  commenter: new Set(['read', 'comment']),
};

export function hasCapability(access: SpecAccess | null, cap: SpecCapability): boolean {
  return access !== null && CAPABILITIES[access].has(cap);
}

export async function resolveSpecAccess(
  db: ReturnType<typeof getTenantDb>,
  spec: { id: string; authorId: string },
  session: { userId: string; role: string },
): Promise<SpecAccess | null> {
  if (session.role === 'admin') return 'admin';
  if (spec.authorId === session.userId) return 'author';

  const [row] = await db
    .select({ role: specCollaborators.role })
    .from(specCollaborators)
    .where(and(eq(specCollaborators.specId, spec.id), eq(specCollaborators.userId, session.userId)))
    .limit(1);

  return row?.role ?? null;
}
