#!/usr/bin/env tsx
/**
 * Minimal local-dev tenant creator.
 * Usage: tsx src/createTenant.ts <tenantId> <name> <domain> <plan> <playbook>
 * Not the full onboarding flow (see stories-wave1-onboarding.md) — just enough
 * to stand up a clean tenant + admin user for local dev.
 */
import postgres from 'postgres';
import { randomUUID } from 'node:crypto';
import { provisionTenantSchema } from './migrate.js';

const DATABASE_URL = process.env['DATABASE_URL'];
if (!DATABASE_URL) {
  console.error('DATABASE_URL environment variable is required');
  process.exit(1);
}

const [tenantId, name, domain, plan, playbook] = process.argv.slice(2);
if (!tenantId || !name || !domain || !plan || !playbook) {
  console.error('Usage: tsx src/createTenant.ts <tenantId> <name> <domain> <plan> <playbook>');
  process.exit(1);
}
if (plan !== 'team' && plan !== 'enterprise') {
  console.error(`--plan must be 'team' or 'enterprise', got: ${plan}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const sql = postgres(DATABASE_URL!, { max: 1 });
  const schemaName = `tenant_${tenantId!.replace(/-/g, '_')}`;

  const existing = await sql`SELECT id FROM tenants WHERE id = ${tenantId!} LIMIT 1`;
  if (existing.length > 0) {
    console.log(`Tenant already exists: ${tenantId}`);
    await sql.end();
    return;
  }

  await provisionTenantSchema(sql, tenantId!);

  await sql`
    INSERT INTO tenants (id, name, domain, plan, status, zdr_agreement, active_playbook, created_at, updated_at)
    VALUES (${tenantId!}, ${name!}, ${domain!}, ${plan as 'team' | 'enterprise'}, 'active', true, ${playbook!}, NOW(), NOW())
  `;

  const adminUserId = `user-${randomUUID()}`;
  await sql.unsafe(`
    SET search_path TO "${schemaName}";
    INSERT INTO users (id, workos_user_id, email, name, role, status, created_at, updated_at)
    VALUES ('${adminUserId}', 'workos_dev_${adminUserId}', 'admin@${domain}', 'Admin', 'admin', 'active', NOW(), NOW());
    RESET search_path;
  `);

  console.log(`✓ Tenant created: ${tenantId} (${name})`);
  console.log(`✓ Admin user: ${adminUserId}`);
  console.log(`\nSet CRUCIBLE_DEV_SESSION=${adminUserId}:${tenantId}:admin`);

  await sql.end();
}

main().catch((err) => { console.error('Tenant creation failed:', err); process.exit(1); });
