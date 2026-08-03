/**
 * Attention Inbox — REQ-027.
 * Computed on every request (not materialised — avoids dual-maintenance).
 * Returns only items that genuinely require the author's action.
 */
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getAttentionInboxItems } from '@/lib/data/getAttentionInboxItems';

export async function GET(): Promise<NextResponse> {
  const session = await requireAuth();
  return NextResponse.json(await getAttentionInboxItems(session));
}
