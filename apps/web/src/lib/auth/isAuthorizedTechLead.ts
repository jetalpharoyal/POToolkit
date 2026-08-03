import { getTenantDb, specModuleAssignments, modules, teamMembers } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import type { AuthSession } from '@crucible/types';

/**
 * True if the session may act as Tech Lead for this spec: an admin, or the
 * 'lead' of a team that owns a module assigned to the spec. There is no
 * dedicated per-spec Tech Lead role in the schema — team lead on the owning
 * module is the closest existing concept, reused rather than adding a new
 * per-spec role-assignment table for a first cut.
 */
export async function isAuthorizedTechLead(session: AuthSession, specId: string): Promise<boolean> {
  if (session.role === 'admin') return true;

  const db = getTenantDb(session.tenantId);
  const [lead] = await db
    .select({ id: teamMembers.id })
    .from(specModuleAssignments)
    .innerJoin(modules, eq(modules.id, specModuleAssignments.moduleId))
    .innerJoin(teamMembers, and(eq(teamMembers.teamId, modules.teamId), eq(teamMembers.userId, session.userId)))
    .where(and(eq(specModuleAssignments.specId, specId), eq(teamMembers.role, 'lead')))
    .limit(1);

  return !!lead;
}
