import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { globalDb, agentConfigVersions } from '@crucible/db';
import { eq, desc } from 'drizzle-orm';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
): Promise<NextResponse> {
  await requireAuth();
  const { key } = await params;

  const versions = await globalDb
    .select()
    .from(agentConfigVersions)
    .where(eq(agentConfigVersions.agentKey, key))
    .orderBy(desc(agentConfigVersions.version));

  return NextResponse.json({ versions });
}
