import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, assumptions, specs } from '@crucible/db';
import { eq, and, inArray } from 'drizzle-orm';

export async function GET(): Promise<NextResponse> {
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);
  const mySpecs = await db.select({ id: specs.id }).from(specs).where(eq(specs.authorId, session.userId));
  const specIds = mySpecs.map(s => s.id);
  if (specIds.length === 0) return NextResponse.json({ assumptions: [] });
  const mine = await db.select().from(assumptions)
    .where(and(eq(assumptions.status, 'open'), inArray(assumptions.specId, specIds)));
  return NextResponse.json({ assumptions: mine });
}
