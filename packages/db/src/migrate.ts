#!/usr/bin/env tsx
/**
 * Crucible DB migration runner.
 * Usage:
 *   pnpm db:push          — push schema to local Postgres (dev only, via drizzle-kit)
 *   tsx src/migrate.ts    — provision global schema + a local test tenant
 *
 * For production: use drizzle-kit generate + apply SQL migrations per deploy.
 * For development: drizzle-kit push is faster (no migration files needed).
 */
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import * as globalSchema from './schema/global.js';
import { randomUUID } from 'node:crypto';
import { getTenantDb, corpusFiles } from './index.js';

const DATABASE_URL = process.env['DATABASE_URL'];
// NOTE: the required-env check lives in main() — this module is also imported
// (for provisionTenantSchema) by the web app and test suites where exiting the
// process at import time would be fatal.

async function provisionGlobalSchema(sql: ReturnType<typeof postgres>): Promise<void> {
  // Create enum types (idempotent — ignore if they already exist)
  await sql.unsafe(`
    DO $$ BEGIN
      CREATE TYPE tenant_plan AS ENUM ('team', 'enterprise');
    EXCEPTION WHEN duplicate_object THEN null;
    END $$;
    DO $$ BEGIN
      CREATE TYPE tenant_status AS ENUM ('active', 'suspended', 'offboarded');
    EXCEPTION WHEN duplicate_object THEN null;
    END $$;
  `);

  // Create global tables
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS tenants (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      domain TEXT NOT NULL,
      plan tenant_plan NOT NULL DEFAULT 'team',
      status tenant_status NOT NULL DEFAULT 'active',
      zdr_agreement BOOLEAN NOT NULL DEFAULT false,
      zdr_agreed_at TIMESTAMPTZ,
      active_playbook TEXT NOT NULL DEFAULT 'generic_saas',
      workos_org_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS tenants_domain_idx ON tenants(domain);

    CREATE TABLE IF NOT EXISTS audit_master_log (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      actor_type TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT NOT NULL,
      metadata JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS audit_master_tenant_idx ON audit_master_log(tenant_id);
    CREATE INDEX IF NOT EXISTS audit_master_created_at_idx ON audit_master_log(created_at);

    CREATE TABLE IF NOT EXISTS mcp_api_keys (
      id TEXT PRIMARY KEY,
      key_hash TEXT NOT NULL,
      tenant_id TEXT NOT NULL,
      label TEXT NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT true,
      last_used_at TIMESTAMPTZ,
      expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS mcp_api_keys_hash_idx ON mcp_api_keys(key_hash);
    CREATE INDEX IF NOT EXISTS mcp_api_keys_tenant_idx ON mcp_api_keys(tenant_id);

    CREATE TABLE IF NOT EXISTS agent_configs (
      key TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      description TEXT NOT NULL,
      role TEXT NOT NULL,
      triggered_by TEXT NOT NULL,
      outputs_to TEXT NOT NULL,
      model TEXT NOT NULL,
      max_tokens TEXT NOT NULL,
      system_prompt TEXT NOT NULL,
      default_system_prompt TEXT NOT NULL,
      skills JSONB NOT NULL DEFAULT '[]',
      context_sources JSONB NOT NULL DEFAULT '[]',
      memory_type TEXT NOT NULL DEFAULT 'session',
      memory_description TEXT NOT NULL DEFAULT '',
      evals JSONB NOT NULL DEFAULT '[]',
      is_active BOOLEAN NOT NULL DEFAULT true,
      is_locked BOOLEAN NOT NULL DEFAULT false,
      version INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Append-only version history — one row per PATCH on agent_configs.
    -- Never updated or deleted.
    CREATE TABLE IF NOT EXISTS agent_config_versions (
      id TEXT PRIMARY KEY,
      agent_key TEXT NOT NULL,
      version INTEGER NOT NULL,
      system_prompt TEXT NOT NULL,
      model TEXT NOT NULL,
      max_tokens TEXT NOT NULL,
      skills JSONB NOT NULL DEFAULT '[]',
      context_sources JSONB NOT NULL DEFAULT '[]',
      memory_type TEXT NOT NULL DEFAULT 'none',
      memory_description TEXT NOT NULL DEFAULT '',
      evals JSONB NOT NULL DEFAULT '[]',
      is_active BOOLEAN NOT NULL DEFAULT true,
      changed_by TEXT,
      change_note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS agent_config_versions_agent_key_idx ON agent_config_versions(agent_key);
    CREATE UNIQUE INDEX IF NOT EXISTS agent_config_versions_key_version_idx ON agent_config_versions(agent_key, version);
  `);

  // Idempotent column additions for existing deployments that predate this schema revision.
  await sql.unsafe(`
    ALTER TABLE agent_configs ADD COLUMN IF NOT EXISTS is_locked BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE agent_configs ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;
  `);

  console.log('✓ Global schema tables created');
}

export async function provisionTenantSchema(sql: ReturnType<typeof postgres>, tenantId: string): Promise<void> {
  const schemaName = `tenant_${tenantId.replace(/-/g, '_')}`;

  await sql.unsafe(`CREATE SCHEMA IF NOT EXISTS "${schemaName}"`);
  await sql.unsafe(`SET search_path TO "${schemaName}"`);

  // Create all tenant-scoped enums and tables
  await sql.unsafe(`
    DO $$ BEGIN CREATE TYPE user_role AS ENUM ('admin', 'author', 'reviewer', 'viewer'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE user_status AS ENUM ('active', 'suspended', 'offboarded'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE portfolio_level AS ENUM ('enterprise', 'portfolio', 'product', 'domain'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE strategy_status AS ENUM ('active', 'archived', 'draft'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE spec_phase AS ENUM ('idea_capture','foundation_input','framing','journey','process','data','edge_cases','nfr','regulatory','red_team','synthesis','published'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE spec_status AS ENUM ('active', 'published', 'archived'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE gap_classification AS ENUM ('Missing', 'NeedsDepth', 'Strong'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE pillar AS ENUM ('desirability', 'viability', 'feasibility', 'strategic_fit', 'regulatory'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE spec_layer AS ENUM ('L1', 'L2', 'L3', 'L4', 'L5'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE artifact_status AS ENUM ('draft', 'published', 'superseded'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE sign_off_status AS ENUM ('pending', 'in_review', 'approved', 'rejected'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE sme_pack_status AS ENUM ('draft', 'sent', 'partially_answered', 'complete'); EXCEPTION WHEN duplicate_object THEN null; END $$;
  `);

  // Must run in its own statement: a newly-added enum value cannot be referenced
  // in the same implicit transaction that added it.
  await sql.unsafe(`
    ALTER TYPE spec_phase ADD VALUE IF NOT EXISTS 'idea_capture' BEFORE 'foundation_input';
  `);

  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, workos_user_id TEXT NOT NULL, email TEXT NOT NULL,
      name TEXT NOT NULL, role user_role NOT NULL DEFAULT 'author',
      status user_status NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS users_workos_user_id_idx ON users(workos_user_id);
    CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users(email);

    CREATE TABLE IF NOT EXISTS audit_log (
      id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, actor_type TEXT NOT NULL,
      action TEXT NOT NULL, resource_type TEXT NOT NULL, resource_id TEXT NOT NULL,
      ip_address TEXT, user_agent TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS portfolio_nodes (
      id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', objective_text TEXT NOT NULL, level portfolio_level NOT NULL,
      parent_node_id TEXT, owner_id TEXT NOT NULL,
      valid_until TIMESTAMPTZ NOT NULL, status strategy_status NOT NULL DEFAULT 'active',
      active_playbook TEXT NOT NULL DEFAULT 'generic_saas',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE portfolio_nodes ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '';
    CREATE INDEX IF NOT EXISTS portfolio_nodes_level_idx ON portfolio_nodes(level);

    CREATE TABLE IF NOT EXISTS key_results (
      id TEXT PRIMARY KEY, node_id TEXT NOT NULL, name TEXT NOT NULL,
      target REAL NOT NULL, current REAL NOT NULL DEFAULT 0, unit TEXT NOT NULL,
      contribution_weight_pct INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE key_results ADD COLUMN IF NOT EXISTS inverse BOOLEAN NOT NULL DEFAULT false;

    CREATE TABLE IF NOT EXISTS guardrails (
      id TEXT PRIMARY KEY, node_id TEXT NOT NULL, text TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS specs (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, domain_strategy_object_id TEXT NOT NULL,
      playbook TEXT NOT NULL DEFAULT 'generic_saas', phase spec_phase NOT NULL DEFAULT 'foundation_input',
      status spec_status NOT NULL DEFAULT 'active', author_id TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS foundation_inputs (
      id TEXT PRIMARY KEY, spec_id TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS foundation_inputs_spec_idx ON foundation_inputs(spec_id);

    CREATE TABLE IF NOT EXISTS foundation_dimensions (
      id TEXT PRIMARY KEY, foundation_input_id TEXT NOT NULL,
      dimension_index INTEGER NOT NULL, label TEXT NOT NULL, pillar pillar NOT NULL,
      content TEXT NOT NULL DEFAULT '', word_count INTEGER NOT NULL DEFAULT 0,
      confidence_pct INTEGER NOT NULL DEFAULT 0, is_non_deferrable BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS foundation_dimensions_unique_idx ON foundation_dimensions(foundation_input_id, dimension_index);

    CREATE TABLE IF NOT EXISTS elicitation_sessions (
      id TEXT PRIMARY KEY, spec_id TEXT NOT NULL, phase spec_phase NOT NULL DEFAULT 'foundation_input',
      status TEXT NOT NULL DEFAULT 'active', current_challenge_id TEXT,
      decisions_count INTEGER NOT NULL DEFAULT 0, open_assumptions_count INTEGER NOT NULL DEFAULT 0,
      session_data JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS assumptions (
      id TEXT PRIMARY KEY, spec_id TEXT NOT NULL, text TEXT NOT NULL,
      owner TEXT NOT NULL, confidence_pct INTEGER NOT NULL, expires_at TIMESTAMPTZ NOT NULL,
      status TEXT NOT NULL DEFAULT 'open', resolved_at TIMESTAMPTZ, resolution_note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS challenge_ledger (
      id TEXT PRIMARY KEY, spec_id TEXT NOT NULL, session_id TEXT NOT NULL,
      phase TEXT NOT NULL, dimension_target INTEGER, challenge_text TEXT NOT NULL,
      why_it_matters TEXT NOT NULL, resolution_paths JSONB NOT NULL,
      response TEXT, resolution_type TEXT, is_mandatory BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS spec_versions (
      id TEXT PRIMARY KEY, spec_id TEXT NOT NULL, version_number INTEGER NOT NULL DEFAULT 1,
      status artifact_status NOT NULL DEFAULT 'draft', ac_lint_passed BOOLEAN,
      ac_lint_errors JSONB, red_team_passed BOOLEAN, published_at TIMESTAMPTZ,
      published_by TEXT, approval_certificate_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS spec_versions_unique_idx ON spec_versions(spec_id, version_number);

    CREATE TABLE IF NOT EXISTS spec_layers (
      id TEXT PRIMARY KEY, spec_version_id TEXT NOT NULL, layer spec_layer NOT NULL,
      content JSONB NOT NULL, schema_version INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS spec_layers_unique_idx ON spec_layers(spec_version_id, layer);

    CREATE TABLE IF NOT EXISTS red_team_findings (
      id TEXT PRIMARY KEY, spec_version_id TEXT NOT NULL, check_number INTEGER NOT NULL,
      severity TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL,
      suggestion TEXT NOT NULL, resolution_type TEXT, resolution_note TEXT,
      resolved_at TIMESTAMPTZ, is_blocking BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS sign_off_workflows (
      id TEXT PRIMARY KEY, spec_version_id TEXT NOT NULL, spec_id TEXT NOT NULL,
      status sign_off_status NOT NULL DEFAULT 'pending', required_roles JSONB NOT NULL,
      completed_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS sign_off_workflows_version_idx ON sign_off_workflows(spec_version_id);

    CREATE TABLE IF NOT EXISTS sign_off_approvals (
      id TEXT PRIMARY KEY, workflow_id TEXT NOT NULL, reviewer_role TEXT NOT NULL,
      reviewer_id TEXT, layers_to_review JSONB NOT NULL, status sign_off_status NOT NULL DEFAULT 'pending',
      sla_deadline_at TIMESTAMPTZ NOT NULL, approved_at TIMESTAMPTZ, rejection_reason TEXT, notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS approval_certificates (
      id TEXT PRIMARY KEY, workflow_id TEXT NOT NULL, spec_version_id TEXT NOT NULL,
      approvers_snapshot JSONB NOT NULL, generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS approval_certificates_workflow_idx ON approval_certificates(workflow_id);

    CREATE TABLE IF NOT EXISTS sme_packs (
      id TEXT PRIMARY KEY, spec_id TEXT NOT NULL, assignee_email TEXT NOT NULL,
      assignee_name TEXT NOT NULL, channel TEXT NOT NULL DEFAULT 'email',
      channel_target TEXT, effort_estimate_minutes INTEGER NOT NULL DEFAULT 12,
      status sme_pack_status NOT NULL DEFAULT 'draft', sent_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS sme_questions (
      id TEXT PRIMARY KEY, pack_id TEXT NOT NULL, spec_id TEXT NOT NULL,
      question_text TEXT NOT NULL, deduplication_hash TEXT NOT NULL, answered_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS sme_questions_dedup_idx ON sme_questions(spec_id, deduplication_hash);

    CREATE TABLE IF NOT EXISTS sme_answers (
      id TEXT PRIMARY KEY, question_id TEXT NOT NULL, pack_id TEXT NOT NULL,
      answer_text TEXT NOT NULL, attribution_name TEXT NOT NULL,
      merged_into_spec_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS sme_answers_question_idx ON sme_answers(question_id);

    DO $$ BEGIN CREATE TYPE team_member_role AS ENUM ('lead', 'member'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE module_status AS ENUM ('active', 'archived'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE spec_module_role AS ENUM ('owner', 'contributor'); EXCEPTION WHEN duplicate_object THEN null; END $$;

    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id TEXT PRIMARY KEY, team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL, role team_member_role NOT NULL DEFAULT 'member',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS team_members_team_idx ON team_members(team_id);
    CREATE UNIQUE INDEX IF NOT EXISTS team_members_unique_idx ON team_members(team_id, user_id);

    CREATE TABLE IF NOT EXISTS modules (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
      domain_node_id TEXT NOT NULL, team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
      status module_status NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS modules_domain_idx ON modules(domain_node_id);
    CREATE INDEX IF NOT EXISTS modules_team_idx ON modules(team_id);

    CREATE TABLE IF NOT EXISTS spec_module_assignments (
      id TEXT PRIMARY KEY, spec_id TEXT NOT NULL REFERENCES specs(id) ON DELETE CASCADE, module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      role spec_module_role NOT NULL DEFAULT 'owner',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS spec_module_assignments_spec_idx ON spec_module_assignments(spec_id);
    CREATE INDEX IF NOT EXISTS spec_module_assignments_module_idx ON spec_module_assignments(module_id);
    CREATE UNIQUE INDEX IF NOT EXISTS spec_module_assignments_unique_idx ON spec_module_assignments(spec_id, module_id);

    DO $$ BEGIN CREATE TYPE change_package_type AS ENUM ('feature', 'tech_debt', 'hygiene'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE change_package_status AS ENUM ('analysis', 'design', 'sign_off', 'in_keel', 'building', 'merged'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE quality_dimension AS ENUM ('performance', 'security', 'reliability', 'maintainability', 'ux'); EXCEPTION WHEN duplicate_object THEN null; END $$;

    CREATE TABLE IF NOT EXISTS change_packages (
      id TEXT PRIMARY KEY,
      spec_id TEXT NOT NULL REFERENCES specs(id) ON DELETE CASCADE,
      type change_package_type NOT NULL,
      title TEXT NOT NULL,
      rationale TEXT NOT NULL DEFAULT '',
      linked_kr_id TEXT REFERENCES key_results(id) ON DELETE SET NULL,
      quality_dimension quality_dimension,
      status change_package_status NOT NULL DEFAULT 'analysis',
      created_by_id TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      merged_at TIMESTAMPTZ
    );
    CREATE INDEX IF NOT EXISTS change_packages_spec_idx ON change_packages(spec_id);
    CREATE INDEX IF NOT EXISTS change_packages_status_idx ON change_packages(status);

    CREATE TABLE IF NOT EXISTS change_package_layers (
      id TEXT PRIMARY KEY,
      package_id TEXT NOT NULL REFERENCES change_packages(id) ON DELETE CASCADE,
      layer TEXT NOT NULL,
      content JSONB NOT NULL DEFAULT '{}',
      schema_version INTEGER NOT NULL DEFAULT 2,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS change_package_layers_package_idx ON change_package_layers(package_id);
    CREATE UNIQUE INDEX IF NOT EXISTS change_package_layers_unique_idx ON change_package_layers(package_id, layer);
  `);

  // Phase 2a: Missing indexes
  await sql.unsafe(`
    CREATE INDEX IF NOT EXISTS team_members_user_idx ON team_members(user_id);
    CREATE INDEX IF NOT EXISTS portfolio_nodes_parent_idx ON portfolio_nodes(parent_node_id);
    CREATE INDEX IF NOT EXISTS portfolio_nodes_status_idx ON portfolio_nodes(status);
  `);

  // Phase 2b: changePackageLayers.layer TEXT → spec_layer enum
  await sql.unsafe(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'change_package_layers'
          AND column_name = 'layer'
          AND data_type = 'text'
      ) THEN
        ALTER TABLE change_package_layers ALTER COLUMN layer TYPE spec_layer USING layer::spec_layer;
      END IF;
    END $$;
  `);

  // Phase 2c: Add missing updatedAt columns
  await sql.unsafe(`
    ALTER TABLE spec_module_assignments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE sme_answers ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  `);

  // Phase 4: New FK constraints — idempotent via duplicate_object guard
  await sql.unsafe(`
    DO $$ BEGIN ALTER TABLE portfolio_nodes ADD CONSTRAINT portfolio_nodes_parent_fk FOREIGN KEY (parent_node_id) REFERENCES portfolio_nodes(id) ON DELETE SET NULL; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE key_results ADD CONSTRAINT key_results_node_fk FOREIGN KEY (node_id) REFERENCES portfolio_nodes(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE guardrails ADD CONSTRAINT guardrails_node_fk FOREIGN KEY (node_id) REFERENCES portfolio_nodes(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE specs ADD CONSTRAINT specs_domain_strategy_object_fk FOREIGN KEY (domain_strategy_object_id) REFERENCES portfolio_nodes(id) ON DELETE RESTRICT; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE foundation_inputs ADD CONSTRAINT foundation_inputs_spec_fk FOREIGN KEY (spec_id) REFERENCES specs(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE foundation_dimensions ADD CONSTRAINT foundation_dimensions_input_fk FOREIGN KEY (foundation_input_id) REFERENCES foundation_inputs(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE elicitation_sessions ADD CONSTRAINT elicitation_sessions_spec_fk FOREIGN KEY (spec_id) REFERENCES specs(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE assumptions ADD CONSTRAINT assumptions_spec_fk FOREIGN KEY (spec_id) REFERENCES specs(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE challenge_ledger ADD CONSTRAINT challenge_ledger_spec_fk FOREIGN KEY (spec_id) REFERENCES specs(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE challenge_ledger ADD CONSTRAINT challenge_ledger_session_fk FOREIGN KEY (session_id) REFERENCES elicitation_sessions(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE spec_versions ADD CONSTRAINT spec_versions_spec_fk FOREIGN KEY (spec_id) REFERENCES specs(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE spec_layers ADD CONSTRAINT spec_layers_version_fk FOREIGN KEY (spec_version_id) REFERENCES spec_versions(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE red_team_findings ADD CONSTRAINT red_team_findings_version_fk FOREIGN KEY (spec_version_id) REFERENCES spec_versions(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE sign_off_workflows ADD CONSTRAINT sign_off_workflows_spec_fk FOREIGN KEY (spec_id) REFERENCES specs(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE sign_off_workflows ADD CONSTRAINT sign_off_workflows_version_fk FOREIGN KEY (spec_version_id) REFERENCES spec_versions(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE sign_off_approvals ADD CONSTRAINT sign_off_approvals_workflow_fk FOREIGN KEY (workflow_id) REFERENCES sign_off_workflows(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE approval_certificates ADD CONSTRAINT approval_certificates_workflow_fk FOREIGN KEY (workflow_id) REFERENCES sign_off_workflows(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE approval_certificates ADD CONSTRAINT approval_certificates_version_fk FOREIGN KEY (spec_version_id) REFERENCES spec_versions(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE sme_packs ADD CONSTRAINT sme_packs_spec_fk FOREIGN KEY (spec_id) REFERENCES specs(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE sme_questions ADD CONSTRAINT sme_questions_pack_fk FOREIGN KEY (pack_id) REFERENCES sme_packs(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE sme_answers ADD CONSTRAINT sme_answers_question_fk FOREIGN KEY (question_id) REFERENCES sme_questions(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE modules ADD CONSTRAINT modules_domain_node_fk FOREIGN KEY (domain_node_id) REFERENCES portfolio_nodes(id) ON DELETE RESTRICT; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  `);

  // Phase 5: Drop stale counters — now computed live in sessions route
  await sql.unsafe(`
    ALTER TABLE elicitation_sessions DROP COLUMN IF EXISTS decisions_count;
    ALTER TABLE elicitation_sessions DROP COLUMN IF EXISTS open_assumptions_count;
  `);

  // Phase 6 pre-step: normalise stale/inconsistent values before enum casting.
  // Guarded per-column on data_type = 'text': once a column is cast to its enum
  // type (by a prior run of this script), '~' (regex match) is undefined for
  // enum types and errors on every subsequent run — these checks make the
  // normalisation idempotent, mirroring the data_type guard in the cast loop below.
  await sql.unsafe(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = current_schema() AND table_name = 'assumptions'
                   AND column_name = 'status' AND data_type = 'text') THEN
        UPDATE assumptions SET status = 'validated'
          WHERE status NOT IN ('open', 'validated', 'expired', 'invalidated');
      END IF;

      IF EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = current_schema() AND table_name = 'red_team_findings'
                   AND column_name = 'severity' AND data_type = 'text') THEN
        UPDATE red_team_findings SET severity = lower(severity)
          WHERE severity ~ '[A-Z]';
        UPDATE red_team_findings SET severity = 'low'
          WHERE lower(severity) NOT IN ('critical', 'high', 'medium', 'low');
      END IF;

      IF EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = current_schema() AND table_name = 'red_team_findings'
                   AND column_name = 'resolution_type' AND data_type = 'text') THEN
        UPDATE red_team_findings SET resolution_type = lower(resolution_type)
          WHERE resolution_type IS NOT NULL AND resolution_type ~ '[A-Z]';
        UPDATE red_team_findings SET resolution_type = NULL
          WHERE resolution_type IS NOT NULL
            AND lower(resolution_type) NOT IN ('accepted', 'deferred', 'fixed', 'wont_fix');
      END IF;
    END $$;
  `);

  // Phase 6: Create new enum types then cast TEXT columns (idempotent — skips if already cast)
  await sql.unsafe(`
    DO $$ BEGIN CREATE TYPE assumption_status AS ENUM ('open', 'validated', 'expired', 'invalidated'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE finding_severity AS ENUM ('critical', 'high', 'medium', 'low'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE rtf_resolution_type AS ENUM ('accepted', 'deferred', 'fixed', 'wont_fix'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$
    DECLARE r RECORD;
    BEGIN
      FOR r IN VALUES
        ('assumptions',       'status',          'assumption_status',   'open'),
        ('red_team_findings', 'severity',        'finding_severity',    NULL),
        ('red_team_findings', 'resolution_type', 'rtf_resolution_type', NULL),
        ('challenge_ledger',  'phase',           'spec_phase',          NULL)
      LOOP
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = current_schema()
                     AND table_name   = r.column1
                     AND column_name  = r.column2
                     AND data_type    = 'text') THEN
          -- Drop default before cast — PostgreSQL cannot auto-cast a text default to an enum
          EXECUTE format('ALTER TABLE %I ALTER COLUMN %I DROP DEFAULT', r.column1, r.column2);
          EXECUTE format('ALTER TABLE %I ALTER COLUMN %I TYPE %I USING %I::%I',
                         r.column1, r.column2, r.column3, r.column2, r.column3);
          -- Restore default if one was defined on this column
          IF r.column4 IS NOT NULL THEN
            EXECUTE format('ALTER TABLE %I ALTER COLUMN %I SET DEFAULT %L::%I',
                           r.column1, r.column2, r.column4, r.column3);
          END IF;
        END IF;
      END LOOP;
    END $$;
  `);

  // Foundation content hash + specVersion foundation snapshot
  await sql.unsafe(`
    ALTER TABLE foundation_inputs ADD COLUMN IF NOT EXISTS content_hash TEXT;
    ALTER TABLE spec_versions ADD COLUMN IF NOT EXISTS foundation_content_hash TEXT;
  `);

  // Idea-first entry flow: raw idea text captured before Foundation Input
  await sql.unsafe(`
    ALTER TABLE specs ADD COLUMN IF NOT EXISTS idea_description TEXT;
  `);

  // Tech-Lead layer gate: scopes a sign-off approval to one layer (tech_lead
  // gets 5 rows, one per L1-L5). Null for existing whole-version roles.
  await sql.unsafe(`
    ALTER TABLE sign_off_approvals ADD COLUMN IF NOT EXISTS layer spec_layer;
  `);

  // Expert Packs: invited-user role + invitation tracking + new pack/question columns
  await sql.unsafe(`
    ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'expert';
  `);

  await sql.unsafe(`
    ALTER TABLE sme_packs ADD COLUMN IF NOT EXISTS assignee_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
    ALTER TABLE sme_packs ADD COLUMN IF NOT EXISTS workos_invitation_id TEXT;
    CREATE INDEX IF NOT EXISTS sme_packs_assignee_user_idx ON sme_packs(assignee_user_id);

    ALTER TABLE sme_questions ADD COLUMN IF NOT EXISTS dimension_index INTEGER;
    ALTER TABLE sme_questions ADD COLUMN IF NOT EXISTS dimension_label TEXT;

    CREATE TABLE IF NOT EXISTS user_invitations (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      role user_role NOT NULL DEFAULT 'expert',
      pack_id TEXT REFERENCES sme_packs(id) ON DELETE SET NULL,
      workos_invitation_id TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS user_invitations_email_status_idx ON user_invitations(email, status);
  `);

  // Unified challenge system: collapses red_team_findings + challenge_ledger into one surface
  await sql.unsafe(`
    DO $$ BEGIN CREATE TYPE challenge_source AS ENUM ('ai_session', 'ai_phase_gate', 'ai_red_team', 'author', 'reviewer', 'expert_pack'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE challenge_type AS ENUM ('assumption', 'design_risk', 'security', 'regulatory', 'technical', 'market'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE challenge_severity AS ENUM ('critical', 'high', 'medium', 'low'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE challenge_status AS ENUM ('open', 'resolved', 'deferred', 'wont_fix'); EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN CREATE TYPE challenge_resolution AS ENUM ('fixed', 'accepted', 'deferred', 'wont_fix'); EXCEPTION WHEN duplicate_object THEN null; END $$;

    CREATE TABLE IF NOT EXISTS challenges (
      id TEXT PRIMARY KEY,
      spec_id TEXT NOT NULL REFERENCES specs(id) ON DELETE CASCADE,
      source challenge_source NOT NULL,
      type challenge_type NOT NULL,
      severity challenge_severity NOT NULL DEFAULT 'medium',
      phase TEXT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      suggestion TEXT,
      status challenge_status NOT NULL DEFAULT 'open',
      is_blocking BOOLEAN NOT NULL DEFAULT false,
      session_id TEXT,
      dimension_index INTEGER,
      response TEXT,
      resolution_type challenge_resolution,
      resolved_at TIMESTAMPTZ,
      resolved_by TEXT,
      expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS challenges_spec_idx ON challenges(spec_id);
    CREATE INDEX IF NOT EXISTS challenges_spec_status_idx ON challenges(spec_id, status);
    CREATE INDEX IF NOT EXISTS challenges_source_idx ON challenges(source);
  `);

  await sql.unsafe(`
    DO $$ BEGIN
      CREATE TYPE corpus_tier AS ENUM ('enterprise', 'application', 'product');
    EXCEPTION WHEN duplicate_object THEN null;
    END $$;
    CREATE TABLE IF NOT EXISTS corpus_files (
      id TEXT PRIMARY KEY,
      file_name TEXT NOT NULL,
      tier corpus_tier NOT NULL DEFAULT 'application',
      content TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      uploaded_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS corpus_files_name_idx ON corpus_files(file_name);
  `);

  await sql.unsafe(`
    DO $$ BEGIN
      CREATE TYPE baseline_kind AS ENUM ('business_rule', 'decision', 'journey_step', 'entity', 'metric');
    EXCEPTION WHEN duplicate_object THEN null;
    END $$;
    DO $$ BEGIN
      CREATE TYPE baseline_confidence AS ENUM ('high', 'medium', 'low');
    EXCEPTION WHEN duplicate_object THEN null;
    END $$;
    CREATE TABLE IF NOT EXISTS baseline_items (
      id TEXT PRIMARY KEY,
      domain_node_id TEXT,
      kind baseline_kind NOT NULL,
      stable_key TEXT NOT NULL,
      summary TEXT NOT NULL,
      detail TEXT,
      source_file TEXT,
      freshness_date TEXT,
      confidence baseline_confidence NOT NULL DEFAULT 'medium',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS baseline_items_stable_key_idx ON baseline_items(stable_key);
    CREATE INDEX IF NOT EXISTS baseline_items_domain_node_idx ON baseline_items(domain_node_id);
    CREATE INDEX IF NOT EXISTS baseline_items_kind_idx ON baseline_items(kind);
    DO $$ BEGIN ALTER TABLE baseline_items ADD CONSTRAINT baseline_items_domain_node_fk FOREIGN KEY (domain_node_id) REFERENCES portfolio_nodes(id) ON DELETE SET NULL; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    ALTER TABLE key_results ADD COLUMN IF NOT EXISTS baseline_source TEXT;
    ALTER TABLE key_results ADD COLUMN IF NOT EXISTS baseline_measured_at TIMESTAMPTZ;
    ALTER TABLE key_results ADD COLUMN IF NOT EXISTS baseline_confidence TEXT;
    ALTER TABLE specs ADD COLUMN IF NOT EXISTS impact_map JSONB;
    ALTER TABLE specs ADD COLUMN IF NOT EXISTS scope_assessment JSONB;
    DO $$ BEGIN
      CREATE TYPE collaborator_role AS ENUM ('editor', 'commenter');
    EXCEPTION WHEN duplicate_object THEN null;
    END $$;
    CREATE TABLE IF NOT EXISTS spec_collaborators (
      id TEXT PRIMARY KEY,
      spec_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role collaborator_role NOT NULL,
      added_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS spec_collaborators_spec_user_idx ON spec_collaborators(spec_id, user_id);
    CREATE INDEX IF NOT EXISTS spec_collaborators_user_idx ON spec_collaborators(user_id);
    DO $$ BEGIN ALTER TABLE spec_collaborators ADD CONSTRAINT spec_collaborators_spec_fk FOREIGN KEY (spec_id) REFERENCES specs(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN
      CREATE TYPE initiative_status AS ENUM ('planning', 'in_progress', 'complete');
    EXCEPTION WHEN duplicate_object THEN null;
    END $$;
    CREATE TABLE IF NOT EXISTS initiatives (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      prd_text TEXT NOT NULL,
      domain_strategy_object_id TEXT NOT NULL,
      author_id TEXT NOT NULL,
      status initiative_status NOT NULL DEFAULT 'planning',
      coverage_matrix JSONB,
      requirement_texts JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS initiatives_author_idx ON initiatives(author_id);
    CREATE INDEX IF NOT EXISTS initiatives_domain_idx ON initiatives(domain_strategy_object_id);
    DO $$ BEGIN ALTER TABLE initiatives ADD CONSTRAINT initiatives_domain_fk FOREIGN KEY (domain_strategy_object_id) REFERENCES portfolio_nodes(id) ON DELETE RESTRICT; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    CREATE TABLE IF NOT EXISTS initiative_epics (
      id TEXT PRIMARY KEY,
      initiative_id TEXT NOT NULL,
      name TEXT NOT NULL,
      scope TEXT NOT NULL,
      rationale TEXT NOT NULL DEFAULT '',
      depends_on JSONB NOT NULL DEFAULT '[]'::jsonb,
      position INTEGER NOT NULL DEFAULT 0,
      spec_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS initiative_epics_initiative_idx ON initiative_epics(initiative_id);
    CREATE UNIQUE INDEX IF NOT EXISTS initiative_epics_position_idx ON initiative_epics(initiative_id, position);
    DO $$ BEGIN ALTER TABLE initiative_epics ADD CONSTRAINT initiative_epics_initiative_fk FOREIGN KEY (initiative_id) REFERENCES initiatives(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN ALTER TABLE initiative_epics ADD CONSTRAINT initiative_epics_spec_fk FOREIGN KEY (spec_id) REFERENCES specs(id) ON DELETE SET NULL; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  `);

  await sql.unsafe(`
    ALTER TABLE specs ADD COLUMN IF NOT EXISTS linked_kr_ids JSONB NOT NULL DEFAULT '[]'::jsonb;
    ALTER TABLE initiatives ADD COLUMN IF NOT EXISTS requirement_texts JSONB;
  `);

  await sql.unsafe(`RESET search_path`);
  console.log(`✓ Tenant schema "${schemaName}" provisioned`);
}

async function seedCorpusFiles(tenantId: string): Promise<void> {
  const db = getTenantDb(tenantId);

  // Delete and re-insert so re-runs always reflect the latest content
  await db.delete(corpusFiles);

  const seeds = [
    {
      id: 'corpus-001',
      fileName: 'meridian-bank-strategy.md',
      tier: 'enterprise' as const,
      content: [
        '# Meridian Bank Group — Strategic Objectives FY2026',
        '',
        '## Mission',
        'Become the UK\'s most recommended retail and business bank — combining digital-first convenience with the trust and stability of a full-service institution.',
        '',
        '## Enterprise OKRs (December 2026)',
        '- O1: Digital NPS ≥ 68 (currently 54). #1 NPS detractor: payment failures (Q3 2025 Qualtrics n=14,200).',
        '- O2: SME NPS ≥ 42 (currently 31). SME abandonment rate 38% vs 28% peer-group average (PRA/FCA joint letter Oct 2025).',
        '- O3: Revenue per digital user ≥ £380/yr (currently £298). Primary driver: ancillary product adoption (savings, mortgages).',
        '',
        '## Digital Banking Platform OKRs',
        '- Platform availability ≥ 99.95% rolling 30 days (currently 99.87%)',
        '- Active digital users 3.1M by Q4 2026 (currently 2.14M)',
        '',
        '## Retail Banking OKRs (Q3 2026)',
        '- App active users 2.8M (currently 2.14M)',
        '- Retail churn rate < 4.2% (currently 5.8%) — inverse KR',
        '- Domestic payments failure rate < 0.05% (currently 0.09%) — inverse KR',
        '',
        '## Business Banking OKRs (Q4 2026)',
        '- SME net new accounts +35% YoY (currently +12%)',
        '- Business revenue per relationship £4,800/yr (currently £3,420)',
        '',
        '## Domain-level KRs',
        'Payments & Transfers: failure rate < 0.02% by Q2 2026; international payment tracking adoption > 65%.',
        'Current Account: mobile feature adoption 78% by Q3 2026 (currently 55%); support calls -30%.',
        'Savings & Interest: pot adoption 52% of current account holders (currently 23%); avg balance £3,200.',
        'SME Onboarding: digital completion rate 85% by Q2 2026 (currently 62%); application-to-approval ≤ 3 days.',
        'Trade Finance: digitised document collection 40% of volume (currently 8%); letter of credit ≤ 1 day (currently 4 days).',
        '',
        '## Regulatory Environment',
        'Active playbook: banking. Key obligations: FCA Consumer Duty PS22/9, PSD2 SCA, AML Regulations 2017, FSMA 2000, UK GDPR, PCI-DSS Level 1.',
        'PSR CP23/20: domestic payment failure rate < 0.05% mandatory by 30 June 2026 (Meridian currently non-compliant at 0.09%).',
        'PRA/FCA joint letter Oct 2025: SME onboarding abandonment rate flagged as outlier — remediation plan required by Q2 2026.',
      ].join('\n'),
    },
    {
      id: 'corpus-002',
      fileName: 'regulatory-framework.md',
      tier: 'enterprise' as const,
      content: [
        '# Meridian Bank — UK Regulatory Framework',
        '',
        '## FCA Consumer Duty (PS22/9)',
        'Effective: 31 July 2023. Applies to all retail and SME products.',
        'Key obligations:',
        '- No sludge practices: features must not obscure exit routes, cancellation options, or downgrade paths.',
        '- Each feature promotion must include a visible dismiss option.',
        '- Consumer understanding test: design must be assessed against a reasonable consumer standard.',
        '- Price and value outcome: products must deliver fair value vs cost. Annual assessment required.',
        '',
        '## PSD2 Strong Customer Authentication (SCA)',
        'Mandate: re-authentication required when a payment is initiated more than 90 seconds after the last SCA event.',
        'SCA methods: TOTP, biometric, and hardware key supported. SMS OTP deprecated for new implementations.',
        'Scope: all payment initiation and account access in the EEA and UK.',
        'Exemptions: low-value (< £30), recurring fixed amounts, whitelisted payees, low-risk transaction analysis.',
        'Non-compliance: FCA can impose enforcement action under PSRs 2017 Regulation 98.',
        '',
        '## AML Regulations 2017 (as amended)',
        'Schedule 3A: Customer Due Diligence (CDD) mandatory for all new business accounts.',
        'CDD components: identity verification, beneficial owner verification, source of funds.',
        'Enhanced Due Diligence (EDD): required for high-risk entities (PEPs, complex structures, high-risk jurisdictions).',
        'Ongoing monitoring: transaction patterns must be screened against Meridian Financial Crime risk model.',
        'Record retention: CDD records retained minimum 5 years from business relationship end (Regulation 40).',
        '',
        '## UK GDPR & Data Protection Act 2018',
        'Data minimisation (Article 5(1)(c)): collect only what is necessary for the specified purpose.',
        'Retention: FCA SYSC 9.1.1A requires 6-year retention for regulated activity records.',
        'Right to Erasure (Article 17): not applicable to records subject to regulatory retention requirements.',
        'Lawful basis for processing: legal obligation (regulatory requirements), legitimate interests (fraud prevention), contract (account management).',
        'At-rest encryption: mandatory for PII. Customer data stored EU-West-1 only.',
        '',
        '## PCI-DSS Level 1',
        'Applies to all card data flows (in transit and at rest).',
        'Zero-tolerance policy: any change causing unencrypted card data in any system triggers mandatory incident response.',
        'Annual QSA audit required. Penetration test minimum quarterly.',
        '',
        '## Equality Act 2010',
        'WCAG 2.2 AA compliance mandatory before any phased public launch.',
        'Reasonable adjustments: branch video ID appointment required as fallback for digital-only identity verification.',
        'Age discrimination: digital-only journeys must not exclude segments defined by device capability or digital literacy.',
        '',
        '## FSMA 2000 / PSR Enforcement',
        'Section 206: FCA can impose penalties up to 4% of annual revenues for prudential rule breaches.',
        'CP23/20 (PSR): domestic payment failure rate < 0.05% mandatory by 30 June 2026.',
        'Supervision framework: Meridian is Tier 1 supervised — significant rule changes require FCA notification under SUP 15.',
      ].join('\n'),
    },
    {
      id: 'corpus-003',
      fileName: 'tech-architecture.md',
      tier: 'application' as const,
      content: [
        '# Meridian Bank — Technology Architecture',
        '',
        '## Core Banking Platform',
        'Platform: Temenos T24 (core banking), Oracle FLEXCUBE (trade finance).',
        'API layer: internal RESTful APIs over mTLS. No direct DB access from product teams — all reads/writes via core banking API.',
        'Event bus: Kafka (customer events, payment events). Consumer teams subscribe to topic streams.',
        'Deployment: hybrid cloud (Azure UK South primary, UK West DR). On-premises data centre for core banking.',
        '',
        '## Channel Stack',
        '- Mobile: React Native (iOS + Android). Shared codebase 85%; platform-specific for biometrics and notifications.',
        '- Web: Angular 17 (retail). Separate React app for business banking (launched Q4 2025).',
        '- API gateway: Kong with mTLS between internal services. Rate limiting: 100 req/s per client application.',
        '- Auth: ForgeRock Identity Platform (SSO, MFA, FIDO2 biometric). SCA events managed through ForgeRock.',
        '',
        '## Payment Infrastructure',
        '- Faster Payments: Vocalink rails. Contract locked until 2028 — no gateway changes permitted.',
        '- CHAPS: direct Bank of England RTGS participant.',
        '- Open Banking: Ozone Bank Connect (FAPI 2.0-certified, Open Banking Directory member).',
        '- International: SWIFT MT103/MT202. SEPA Credit Transfer via correspondent bank.',
        '',
        '## Identity & KYC Stack',
        '- KYC: Equifax Identity Verification API v2 (deprecating Oct 2026; migration to v3 required).',
        '- Liveness: Onfido. Biometric selfie + document capture. SDK embedded in mobile and web.',
        '- Business verification: Companies House live API (direct, not cached — AML Regulations 2017 requirement).',
        '- Sanctions screening: Dow Jones Risk & Compliance (real-time, on every account open and daily batch).',
        '',
        '## Data & Analytics',
        '- Data warehouse: Snowflake (Azure UK South). All product analytics sourced from here.',
        '- Customer 360: CDP feeding Snowflake from Kafka event stream. 48-hour data freshness SLA.',
        '- A/B testing: Optimizely (web and mobile). Feature flags: LaunchDarkly.',
        '- Observability: Dynatrace APM. Real User Monitoring on mobile and web. Alerting: PagerDuty.',
        '',
        '## Key Constraints',
        '- No production data in development or staging environments (FCA requirement).',
        '- All customer PII encrypted at rest (AES-256) and in transit (TLS 1.3 minimum).',
        '- PCI-DSS scope: card data flows through dedicated CDE (Cardholder Data Environment) with quarterly penetration tests.',
        '- Vocalink gateway: no schema changes without 90-day change notice to Vocalink. Contract until 2028.',
        '- ForgeRock SCA timer: bound to navigation session, not payment initiation event. Known debt — decoupling in backlog.',
      ].join('\n'),
    },
    {
      id: 'corpus-004',
      fileName: 'product-business-rules.md',
      tier: 'application' as const,
      content: [
        '# Meridian Bank — Product Business Rules',
        '',
        '## Account Eligibility',
        'BR-ACC-001: Retail Current Account — UK resident aged 18+, credit check pass (Equifax score ≥ 450).',
        'BR-ACC-002: Business Current Account — entity must be registered with Companies House (Active status) or HMRC (sole trader with valid UTR). Excluded: partnerships, LLPs, PLCs in Phase 1 SME onboarding.',
        'BR-ACC-003: A CRN may not have more than 2 open applications simultaneously.',
        '',
        '## KYC & CDD',
        'BR-KYC-001: Identity verification mandatory for all new accounts. Equifax score ≥ 75 (0-100 scale v2; ≥ 750 on 0-1000 scale v3): automated pass. Score 50-74: manual document review. Score < 50: rejection + branch referral.',
        'BR-KYC-002: Companies House data must be fetched live at CRN submission — cached data not permissible for CDD under AML Regulations 2017.',
        'BR-KYC-003: Onfido liveness check mandatory for all director-level applicants for business accounts.',
        'BR-KYC-004: Financial Crime Compliance (FCC) review gate mandatory before any new product launch touching account opening or payment flows.',
        '',
        '## Payments',
        'BR-PAY-001: Faster Payments — real-time submission via Vocalink. Current failure rate 0.09% (target < 0.02% by Q2 2026 per PSR CP23/20).',
        'BR-PAY-002: Open Banking account verification via Ozone Bank Connect must precede every Faster Payment submission. 24-hour lookup cache with estimated 60% hit rate.',
        'BR-PAY-003: PSD2 SCA required on every payment initiation. SCA timer currently bound to navigation session — known gap, decoupling in backlog.',
        'BR-PAY-004: Zero-defect policy — any change causing > 0.01% increase in payment failure rate triggers automatic rollback via LaunchDarkly feature flag.',
        '',
        '## Data Retention',
        'BR-RET-001: Account data retained 6 years from account close date per FCA SYSC 9.1.',
        'BR-RET-002: CDD records retained 5 years from business relationship end per AML Regulations 2017 Regulation 40.',
        'BR-RET-003: Data minimisation at year 3: application content deleted; CDD record retained. Owned by DPO.',
        'BR-RET-004: Right to Erasure (UK GDPR Art 17) not applicable to regulatory retention records.',
        '',
        '## Mobile App',
        'BR-APP-001: Feature adoption measured as customer using ≥ 3 non-transactional features (Savings Pots, Spending Insights, Bill Manager, Card Controls) in a rolling 30-day window.',
        'BR-APP-002: WCAG 2.2 AA compliance mandatory before any public rollout — verified by accessibility team sign-off.',
        'BR-APP-003: SCA flows on payment initiation must not be altered without FCA SUP 15 notification and compliance review.',
        '',
        '## Access Control',
        'BR-ACL-001: Only spec author or platform admin can advance spec phases.',
        'BR-ACL-002: Financial Crime Compliance team must explicitly sign off before production launch of any feature in the payments or account-opening domain.',
        'BR-ACL-003: PCI-DSS scope changes require QSA pre-approval and 30-day change notice.',
      ].join('\n'),
    },
    {
      id: 'corpus-005',
      fileName: 'prior-decisions.md',
      tier: 'product' as const,
      content: [
        '# Meridian Bank — Prior Product Decisions & Architecture Record',
        '',
        '## SPEC-2025-047: Open Banking Directory Onboarding (Published Q3 2025)',
        'Integrated Ozone Bank Connect as Meridian\'s TPP (Third-Party Provider) for Open Banking data and payment initiation.',
        'Key decisions:',
        '- FAPI 2.0 (not 1.0) selected for new PSR compliance requirement CP23/20.',
        '- 24-hour lookup cache introduced to manage rate limits — 60% hit rate assumed (unvalidated at scale).',
        '- International payment tracking out of scope — separate SWIFT tracker programme.',
        'Known gaps: cache hit rate at peak load (4,200 payments/hour 12-2pm) not load-tested.',
        '',
        '## SPEC-2025-031: ForgeRock SCA Upgrade (Published Q2 2025)',
        'Upgraded PSD2 Strong Customer Authentication from legacy OTP to ForgeRock FIDO2 biometric + TOTP.',
        'Key decisions:',
        '- SCA timer bound to ForgeRock navigation session object, not payment initiation event. Known architectural debt.',
        '- SMS OTP deprecated as primary SCA method. Retained as fallback for non-biometric-capable devices only.',
        '- SCA re-authentication window: 90 seconds from last ForgeRock session event.',
        'Open issue: Move Money tab in CA redesign bypasses the 90-second timer — FCA compliance risk (logged as blocker in CA Redesign red team).',
        '',
        '## SPEC-2025-019: Equifax KYC Integration (Published Q1 2025)',
        'Replaced manual document-only KYC with Equifax Identity Verification API v2 (0-100 confidence score).',
        'Key decisions:',
        '- Score ≥ 75: automated pass. 50-74: manual document upload. < 50: rejection.',
        '- Onfido liveness check added for director-level business applicants.',
        '- v3 API migration deferred — Equifax v2 deprecation date confirmed October 2026.',
        'Outstanding: v3 uses 0-1000 scale (not 0-100). Migration spec in progress (cp-sme-002).',
        '',
        '## SPEC-2026-003: Vocalink Sort Code Database Refresh (In Progress)',
        'Root cause of 0.09% payment failure rate: 2019 sort code database snapshot missing 14% of accounts.',
        'Pipeline failure during AWS migration (February 2023) caused snapshot to go stale.',
        'Fix: replace snapshot lookup with Ozone Bank Connect real-time account verification before every submission.',
        'Open assumption: 85% of failures attributable to stale sort code data — not yet confirmed by independent analysis.',
        '',
        '## Architecture Decisions Log',
        'ADR-001: No cached Companies House data for CDD. Live API call mandatory at CRN submission per AML Regulations 2017.',
        'ADR-002: Vocalink gateway frozen until 2028. All payment failure reduction must work within existing gateway constraints.',
        'ADR-003: ForgeRock SCA timer-navigation coupling is architectural debt. Decoupling added to backlog but no funded spec yet.',
        'ADR-004: PCI-DSS CDE (Cardholder Data Environment) is isolated from general product development. Card flows may not be modified without QSA sign-off.',
        'ADR-005: Scotland and Northern Ireland excluded from Phase 1 SME onboarding — HMRC API unavailable for sole traders in those regions.',
      ].join('\n'),
    },
  ];

  for (const seed of seeds) {
    await db.insert(corpusFiles).values({
      id: seed.id,
      fileName: seed.fileName,
      tier: seed.tier,
      content: seed.content,
      fileSize: Buffer.byteLength(seed.content, 'utf8'),
      uploadedBy: 'dev-user-001',
    });
  }
  console.log(`✓ Corpus seed files ready (${seeds.length} files)`);
}

async function main(): Promise<void> {
  if (!DATABASE_URL) {
    console.error('DATABASE_URL environment variable is required');
    process.exit(1);
  }
  console.log('\n🔧 Crucible DB migration runner\n');
  const sql = postgres(DATABASE_URL!, { max: 1 });

  await provisionGlobalSchema(sql);

  // For local dev: auto-provision a test tenant
  if (process.env['NODE_ENV'] !== 'production') {
    const devTenantId = 'local-tenant-001';
    const existing = await sql`SELECT id FROM tenants WHERE id = ${devTenantId} LIMIT 1`;
    // Always run schema provisioning — fully idempotent (CREATE IF NOT EXISTS, ADD COLUMN IF NOT EXISTS).
    // This upgrades existing tenants when new tables or columns are added.
    await provisionTenantSchema(sql, devTenantId);

    if (existing.length === 0) {
      await sql`
        INSERT INTO tenants (id, name, domain, plan, status, zdr_agreement, active_playbook, created_at, updated_at)
        VALUES (${devTenantId}, 'Local Dev Tenant', 'localhost', 'enterprise', 'active', true, 'insurance', NOW(), NOW())
      `;
      // Create dev admin user
      const devUserId = 'dev-user-001';
      await sql.unsafe(`
        SET search_path TO "tenant_local_tenant_001";
        INSERT INTO users (id, workos_user_id, email, name, role, status, created_at, updated_at)
        VALUES ('${devUserId}', 'workos_dev_user', 'dev@localhost', 'Dev Admin', 'admin', 'active', NOW(), NOW())
        ON CONFLICT (workos_user_id) DO NOTHING;
        RESET search_path;
      `);
      console.log(`✓ Dev tenant created: ${devTenantId}`);
      console.log(`✓ Dev admin user: ${devUserId} (dev@localhost)`);

      // Create a dev domain strategy object
      await sql.unsafe(`
        SET search_path TO "tenant_local_tenant_001";
        INSERT INTO portfolio_nodes (id, objective_text, level, owner_id, valid_until, status, active_playbook, created_at, updated_at)
        VALUES (
          'dev-domain-001',
          'Local development test domain',
          'domain',
          '${devUserId}',
          NOW() + INTERVAL '1 year',
          'active',
          'insurance',
          NOW(),
          NOW()
        ) ON CONFLICT DO NOTHING;
        RESET search_path;
      `);
      console.log(`✓ Dev domain strategy object created`);
    } else {
      console.log(`✓ Dev tenant already exists — schema upgraded: ${devTenantId}`);
    }

    // Seed corpus files via Drizzle (idempotent — skips existing IDs)
    await seedCorpusFiles(devTenantId);
  }

  await sql.end();
  console.log('\n✅ Migration complete\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => { console.error('Migration failed:', err); process.exit(1); });
}
