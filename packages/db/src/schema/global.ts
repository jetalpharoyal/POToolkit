import {
  pgTable, text, boolean, timestamp, jsonb, pgEnum, index, uniqueIndex, integer,
} from 'drizzle-orm/pg-core';

// NOTE: mcpApiKeys is imported by apps/engine/src/routes/mcp.ts

export const tenantPlanEnum = pgEnum('tenant_plan', ['team', 'enterprise']);
export const tenantStatusEnum = pgEnum('tenant_status', ['active', 'suspended', 'offboarded']);

export const tenants = pgTable('tenants', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  domain: text('domain').notNull(),
  plan: tenantPlanEnum('plan').notNull().default('team'),
  status: tenantStatusEnum('status').notNull().default('active'),
  zdrAgreement: boolean('zdr_agreement').notNull().default(false),
  zdrAgreedAt: timestamp('zdr_agreed_at', { withTimezone: true }),
  activePlaybook: text('active_playbook').notNull().default('generic_saas'),
  workosOrgId: text('workos_org_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  domainIdx: uniqueIndex('tenants_domain_idx').on(t.domain),
}));

/**
 * Per-tenant MCP API keys — hashed (SHA-256 hex) before storage.
 * TenantId is resolved server-side from the key; never trust client-supplied tenant scope.
 * Key is never stored in plaintext — only the hash. Issue new keys via admin API.
 */
export const mcpApiKeys = pgTable('mcp_api_keys', {
  id: text('id').primaryKey(),
  /** SHA-256 hex of the raw Bearer token — raw value never persisted. */
  keyHash: text('key_hash').notNull(),
  tenantId: text('tenant_id').notNull(),
  label: text('label').notNull(), // human-readable name e.g. "Claude Code pipeline"
  isActive: boolean('is_active').notNull().default(true),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  keyHashIdx: uniqueIndex('mcp_api_keys_hash_idx').on(t.keyHash),
  tenantIdx: index('mcp_api_keys_tenant_idx').on(t.tenantId),
}));

// ── Agent configuration types ────────────────────────────────────────────────

export interface AgentSkill {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
}

export interface ContextSource {
  id: string;
  name: string;
  description: string;
  required: boolean;
}

export interface AgentEval {
  id: string;
  name: string;
  description: string;
  target: string;
  current?: string;
  testCases?: Array<{ input: string; expected: string; why: string }>;
}

/**
 * Platform-level agent configuration.
 * One row per agent key. System prompt, model, skills, and evals are all editable.
 * defaultSystemPrompt is never overwritten — it drives the "Reset to default" button.
 * isLocked = true prevents deletion; the agent can still be configured.
 * version increments on every PATCH and triggers a snapshot in agent_config_versions.
 */
export const agentConfigs = pgTable('agent_configs', {
  key: text('key').primaryKey(),
  displayName: text('display_name').notNull(),
  description: text('description').notNull(),
  role: text('role').notNull(),
  triggeredBy: text('triggered_by').notNull(),
  outputsTo: text('outputs_to').notNull(),
  model: text('model').notNull(),
  maxTokens: text('max_tokens').notNull(),
  systemPrompt: text('system_prompt').notNull(),
  defaultSystemPrompt: text('default_system_prompt').notNull(),
  skills: jsonb('skills').notNull().$type<AgentSkill[]>(),
  contextSources: jsonb('context_sources').notNull().$type<ContextSource[]>(),
  memoryType: text('memory_type').notNull().default('session'),
  memoryDescription: text('memory_description').notNull(),
  evals: jsonb('evals').notNull().$type<AgentEval[]>(),
  isActive: boolean('is_active').notNull().default(true),
  isLocked: boolean('is_locked').notNull().default(false),
  version: integer('version').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Append-only version history for agent_configs.
 * Each row is a snapshot of the agent's editable fields at the moment before a PATCH.
 * Never updated or deleted — provides a full audit trail of every change.
 */
export const agentConfigVersions = pgTable('agent_config_versions', {
  id: text('id').primaryKey(),
  agentKey: text('agent_key').notNull(),
  /** The version number of this snapshot (matches the version field on agent_configs at snapshot time). */
  version: integer('version').notNull(),
  systemPrompt: text('system_prompt').notNull(),
  model: text('model').notNull(),
  maxTokens: text('max_tokens').notNull(),
  skills: jsonb('skills').notNull().$type<AgentSkill[]>(),
  contextSources: jsonb('context_sources').notNull().$type<ContextSource[]>(),
  memoryType: text('memory_type').notNull(),
  memoryDescription: text('memory_description').notNull(),
  evals: jsonb('evals').notNull().$type<AgentEval[]>(),
  isActive: boolean('is_active').notNull(),
  changedBy: text('changed_by'),
  changeNote: text('change_note'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  agentKeyIdx: index('agent_config_versions_agent_key_idx').on(t.agentKey),
  agentKeyVersionIdx: uniqueIndex('agent_config_versions_key_version_idx').on(t.agentKey, t.version),
}));

export const auditMasterLog = pgTable('audit_master_log', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  actorType: text('actor_type').notNull(),
  actorId: text('actor_id').notNull(),
  action: text('action').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id').notNull(),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  tenantIdx: index('audit_master_tenant_idx').on(t.tenantId),
  createdAtIdx: index('audit_master_created_at_idx').on(t.createdAt),
}));
