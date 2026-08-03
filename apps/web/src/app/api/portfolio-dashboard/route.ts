/**
 * Portfolio Dashboard — aggregate metrics only.
 * BR-004: NO per-author data. Enforced at the query level.
 */
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getPortfolioDashboard } from '@/lib/data/getPortfolioDashboard';

export async function GET(): Promise<NextResponse> {
  const session = await requireAuth();
  return NextResponse.json(await getPortfolioDashboard(session));
}
