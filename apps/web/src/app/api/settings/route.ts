import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, globalDb, tenants, users, userInvitations } from '@crucible/db';
import { eq, ne, desc } from 'drizzle-orm';

export async function GET(): Promise<NextResponse> {
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);

  const [[workspace], members, pendingInvitations] = await Promise.all([
    globalDb.select({ id: tenants.id, name: tenants.name, domain: tenants.domain, plan: tenants.plan, status: tenants.status })
      .from(tenants).where(eq(tenants.id, session.tenantId)).limit(1),
    db.select({ id: users.id, workosUserId: users.workosUserId, name: users.name, email: users.email, role: users.role, status: users.status, createdAt: users.createdAt })
      .from(users).where(ne(users.status, 'offboarded')),
    db.select({ id: userInvitations.id, email: userInvitations.email, role: userInvitations.role, createdAt: userInvitations.createdAt })
      .from(userInvitations).where(eq(userInvitations.status, 'pending')).orderBy(desc(userInvitations.createdAt)),
  ]);

  if (!workspace) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  return NextResponse.json({ workspace, members, pendingInvitations, currentUserId: session.userId, currentUserRole: session.role });
}
