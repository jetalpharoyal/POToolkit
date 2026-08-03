import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getProductSummaries } from '@/lib/data/buildProductView';

export async function GET(_request: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  const products = await getProductSummaries(session.tenantId);
  return NextResponse.json({ products });
}
