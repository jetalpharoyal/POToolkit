import {
  pgTable, text, boolean, timestamp, pgEnum, index, uniqueIndex,
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['admin', 'author', 'reviewer', 'viewer', 'expert']);
export const userStatusEnum = pgEnum('user_status', ['active', 'suspended', 'offboarded']);

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  workosUserId: text('workos_user_id').notNull(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  role: userRoleEnum('role').notNull().default('author'),
  status: userStatusEnum('status').notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  workosUserIdx: uniqueIndex('users_workos_user_id_idx').on(t.workosUserId),
  emailIdx: uniqueIndex('users_email_idx').on(t.email),
}));

export const ssoConfigs = pgTable('sso_configs', {
  id: text('id').primaryKey(),
  workosOrgId: text('workos_org_id').notNull(),
  domain: text('domain').notNull(),
  providerType: text('provider_type').notNull().default('saml'),
  isActive: boolean('is_active').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const auditLog = pgTable('audit_log', {
  id: text('id').primaryKey(),
  actorId: text('actor_id').notNull(),
  actorType: text('actor_type').notNull(),
  action: text('action').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  actorIdx: index('audit_log_actor_idx').on(t.actorId),
  actionIdx: index('audit_log_action_idx').on(t.action),
  createdAtIdx: index('audit_log_created_at_idx').on(t.createdAt),
}));
