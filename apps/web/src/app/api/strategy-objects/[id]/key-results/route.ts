import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, keyResults, portfolioNodes } from '@crucible/db';
import { eq, and } from 'drizzle-orm';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id } = await params;

  const db = getTenantDb(session.tenantId);

  // Verify the node belongs to this tenant
  const [node] = await db
    .select({ id: portfolioNodes.id })
    .from(portfolioNodes)
    .where(and(eq(portfolioNodes.id, id), eq(portfolioNodes.status, 'active')))
    .limit(1);

  if (!node) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  }

  const krs = await db
    .select()
    .from(keyResults)
    .where(eq(keyResults.nodeId, id));

  return NextResponse.json(krs);
}
