/**
 * POST /api/dev/tenants/switch — point the dev session at another tenant.
 * Sets the crucible_dev_tenant cookie that getDevSession() honors over the
 * CRUCIBLE_DEV_SESSION env tenant. Dev-only: 404 unless the bypass is active.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { globalDb, tenants } from '@crucible/db';
import { DEV_TENANT_COOKIE, isDevBypassActive } from '@/lib/auth/dev';
import { upsertDevUser } from '@/lib/auth/dev-tenant';

const SwitchSchema = z.object({ tenantId: z.string().min(1) });

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isDevBypassActive()) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const body = SwitchSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'INVALID' }, { status: 400 });

  const [tenant] = await globalDb
    .select({ id: tenants.id })
    .from(tenants)
    .where(eq(tenants.id, body.data.tenantId))
    .limit(1);
  if (!tenant) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  // Keep the env dev user present in the target tenant so author/member
  // behavior works there (idempotent).
  await upsertDevUser(tenant.id);

  const response = NextResponse.json({ ok: true });
  response.cookies.set(DEV_TENANT_COOKIE, tenant.id, {
    httpOnly: true, sameSite: 'lax', path: '/',
  });
  return response;
}
