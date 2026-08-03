import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { globalDb, agentConfigs } from '@crucible/db';
import { asc } from 'drizzle-orm';

export async function GET(_req: NextRequest): Promise<NextResponse> {
  await requireAuth();
  const agents = await globalDb.select().from(agentConfigs).orderBy(asc(agentConfigs.key));
  return NextResponse.json({ agents });
}
