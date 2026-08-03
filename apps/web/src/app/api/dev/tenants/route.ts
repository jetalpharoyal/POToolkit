/**
 * GET  /api/dev/tenants — list local tenants + current selection (dev-only).
 * POST /api/dev/tenants — create a blank tenant (schema + tenant row + dev user)
 *       and switch to it. Dev-only: 404 unless the CRUCIBLE_DEV_SESSION bypass
 *       is active (never in production — production tenancy binds to WorkOS orgs).
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import postgres from 'postgres';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  globalDb, getTenantDb, tenants, users, provisionTenantSchema,
} from '@crucible/db';
import {
  DEV_TENANT_COOKIE, isDevBypassActive, slugifyTenantId, uniqueTenantId,
} from '@/lib/auth/dev';
import { currentDevTenantId, upsertDevUser } from '@/lib/auth/dev-tenant';

const CreateSchema = z.object({
  name: z.string().min(3).max(80),
  playbook: z.enum(['generic_saas', 'insurance', 'banking']),
});

export async function GET(): Promise<NextResponse> {
  if (!isDevBypassActive()) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const rows = await globalDb
    .select({
      id: tenants.id, name: tenants.name, activePlaybook: tenants.activePlaybook,
      status: tenants.status, createdAt: tenants.createdAt,
    })
    .from(tenants)
    .where(eq(tenants.status, 'active'))
    .orderBy(asc(tenants.createdAt));

  return NextResponse.json({ tenants: rows, currentTenantId: await currentDevTenantId() });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isDevBypassActive()) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const body = CreateSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'INVALID', detail: body.error.flatten() }, { status: 400 });

  const existing = await globalDb.select({ id: tenants.id }).from(tenants);
  const slug = slugifyTenantId(body.data.name);
  if (!slug) return NextResponse.json({ error: 'INVALID', message: 'Name must contain letters or digits' }, { status: 400 });
  const tenantId = uniqueTenantId(slug, new Set(existing.map(t => t.id)));

  // Provision the per-tenant schema, then register the tenant.
  const sql = postgres(process.env['DATABASE_URL'] ?? '', { max: 1 });
  try {
    await provisionTenantSchema(sql, tenantId);
  } finally {
    await sql.end();
  }

  await globalDb.insert(tenants).values({
    id: tenantId,
    name: body.data.name,
    domain: `${tenantId}.local`,
    plan: 'team',
    status: 'active',
    zdrAgreement: true,
    activePlaybook: body.data.playbook,
  });

  await upsertDevUser(tenantId);

  const response = NextResponse.json({ tenantId, name: body.data.name, switched: true }, { status: 201 });
  response.cookies.set(DEV_TENANT_COOKIE, tenantId, {
    httpOnly: true, sameSite: 'lax', path: '/',
  });
  return response;
}
