import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, changePackages, specs } from '@crucible/db';
import { eq } from 'drizzle-orm';

const STATUS_ORDER = ['analysis', 'design', 'sign_off', 'in_keel', 'building', 'merged'] as const;
type Status = typeof STATUS_ORDER[number];

function nextStatus(current: Status): Status | null {
  const idx = STATUS_ORDER.indexOf(current);
  return idx >= 0 && idx < STATUS_ORDER.length - 1 ? STATUS_ORDER[idx + 1] ?? null : null;
}

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const session = await requireAuth();
  const { id } = await params;
  const db = getTenantDb(session.tenantId);

  const [pkg] = await db.select().from(changePackages).where(eq(changePackages.id, id)).limit(1);
  if (!pkg) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const [advSpec] = await db.select({ authorId: specs.authorId }).from(specs).where(eq(specs.id, pkg.specId)).limit(1);
  if (!advSpec || (advSpec.authorId !== session.userId && session.role !== 'admin')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  if (pkg.status === 'merged') return NextResponse.json({ error: 'ALREADY_MERGED' }, { status: 409 });

  // Gate: feature packages need a KR link before leaving analysis
  if (pkg.status === 'analysis' && pkg.type === 'feature' && !pkg.linkedKrId) {
    return NextResponse.json({
      error: 'GATE_FAILED',
      message: 'Feature change packages must link to a Key Result before moving to design. This ensures all new work is OKR-aligned.',
    }, { status: 422 });
  }

  // Gate: sign_off → in_keel requires admin
  const next = nextStatus(pkg.status as Status);
  if (!next) return NextResponse.json({ error: 'NO_NEXT_STATUS' }, { status: 409 });
  if ((pkg.status === 'sign_off' || pkg.status === 'in_keel') && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN', message: 'Only admins can advance past sign-off' }, { status: 403 });
  }

  const now = new Date();
  await db.update(changePackages)
    .set({ status: next, updatedAt: now, ...(next === 'merged' ? { mergedAt: now } : {}) })
    .where(eq(changePackages.id, id));

  return NextResponse.json({ status: next });
}
