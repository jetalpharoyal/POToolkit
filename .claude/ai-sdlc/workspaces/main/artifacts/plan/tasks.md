# Keel Phase 1 — Task List
*Generated: 2026-06-25 | 173 tasks across 5 phases · 10 domains*

---

## Summary

| Phase | Tasks |
|---|---|
| Phase 1 | 173 |

Effort breakdown: 16L (4-8hr) · 118M (1-4hr) · 39S (<1hr)
Estimated effort: ~410 hours · ~6.8 weeks for a 2-engineer team

---

## Phase 1 — Foundation
*173 tasks*

### TASK-001: Create Postgres DDL: context_entry_vectors table + partial hnsw index
*(originally CL-001 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | M |
| Risk | LOW |
| Depends | none |
| AC refs | CL-AC014 |

**Verification:** `psql $DATABASE_URL -c "SELECT indexname, indexdef FROM pg_indexes WHERE tablename='context_entry_vectors';" | grep 'retired_at IS NULL'`

**Done when:** Two hnsw indexes exist on context_entry_vectors: one full, one partial WHERE retired_at IS NULL; the table accepts a VECTOR(1536) column insert without error.

*Note: Table: vectorId UUID PK, tenantId UUID NOT NULL, entryId UUID NOT NULL, entryVersion INT NOT NULL, embeddingModelVersion VARCHAR(128) NOT NULL, vector VECTOR(1536), retiredAt TIMESTAMPTZ, createdAt TIMESTAMPTZ. Two indexes: full hnsw on vector for rebuild scenarios; partial hnsw WHERE retired_at IS NULL for live retrieval. Dimensionality locked to 1536 per ADR-TA-004 (text-embedding-3-small). Runs against the shared RDS Postgres 15 instance with pgvector extension.*

### TASK-002: Create Neo4j schema: ContextEntry node with all Phase 1 fields and indexes
*(originally CL-002 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | M |
| Risk | LOW |
| Depends | none |
| AC refs | CL-AC012, CL-AC013 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/schema' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest integration test passes confirming that a ContextEntry node write without taint is rejected, entryId uniqueness is enforced, and all required fields are present on a valid insert.

*Note: Apply Cypher constraint and index DDL for ContextEntry: UNIQUE constraint on entryId, composite index on (tenantId, scope, scopeRefId, state), index on reviewSlaDate for staleness job. Fields per data-model §1.5: entryId, tenantId, version, scope, scopeRefId, title, body, contentType, state, ownerId, certifiedBy, certifiedAt, retiredAt, reviewSlaDate, vectorId, embeddingModelVersion, injectionScanStatus, conflictedWith (UUID array), taint (JSONB), createdAt. Must enforce taint field presence via application-layer schema validation (Neo4j has no NOT NULL for JSONB; enforce in service layer).*

### TASK-003: Implement tenant-aware Neo4j connection pool with per-tenant database routing
*(originally GQ-002 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-114 |
| AC refs | GQ-AC012, GQ-AC015 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='graph-query-service/src/__tests__/neo4j-pool' --coverage --coverageThreshold='{"global":{"lines":80}}'`

**Done when:** Unit tests verify that getDriver(tenantId) selects the correct named database and that a cross-tenant tenantId mismatch throws TenantIsolationError before any query executes

*Note: Uses neo4j-driver v5. Connection string resolves to neo4j://neo4j:7687. Database name derived from tenantId slug. Pool evicts connections on tenant offboarding event. Never falls back to the default database.*

### TASK-004: Implement AaC YAML loader: parse committed target-state YAML from Git and upsert ArchitectureState + ArchitectureElement nodes into Neo4j
*(originally GQ-007 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-003 |
| AC refs | GQ-AC010, GQ-AC013 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='graph-query-service/src/__tests__/aac-loader' && node -e "const l=require('./dist/aac-loader'); l.loadAaC({appId:'test',gitPath:'aac/target.yaml'}).then(r=>console.assert(r.elementsUpserted>0,'no elements'))"`

**Done when:** Tests verify: valid AaC YAML with stateType=target is parsed into ArchitectureElement nodes with elementId, name, elementType, c4Level; MERGE prevents duplicate nodes on re-load; malformed YAML returns a structured parse error without partial graph write

*Note: AaC YAML schema: {stateType, ordinal, elements: [{elementId, name, elementType, c4Level, description, allowedDependencies[]}]}. Git read via GitHub API using app credentials. Triggered on AaC change event (GitHub webhook on aac/** path). stateType=transitional elements stored with in-transition stability flag.*

### TASK-005: Postgres schema: AgentRole, Session, ModelCall, BudgetEvent, BypassEvent, HumanRoleAssignment, DeclassificationEvent tables
*(originally MR-001 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | M |
| Risk | LOW |
| Depends | none |
| AC refs | MR-AC003, MR-AC004, MR-AC005, MR-AC010, MR-AC014, MR-AC015 |

**Verification:** `npm run test -- --testPathPattern='src/router/__tests__/schema.test.ts' && psql $DATABASE_URL -c "\dt" | grep -E 'agent_roles|sessions|model_calls|budget_events|bypass_events|human_role_assignments|declassification_events|context_truncated_events'`

**Done when:** All 8 tables exist in the database with correct column types, constraints, and indexes; no DELETE privilege granted on append-only tables; migration runs idempotently

*Note: Create Postgres DDL for all operational control-plane tables. AgentRole includes contextPriorityStack JSONB and fallbackHierarchy JSONB. BudgetEvent and BypassEvent must be append-only (no DELETE privilege granted). HumanRoleAssignment includes grantedBy and revokedAt. DeclassificationEvent from tech-arch DM-OQ-05. Include ContextTruncatedEvent table for FR-MOD-09 logging. All tables include tenantId for secondary filtering.*

### TASK-006: Create neo4j-client and pg-client shared packages
*(originally QI-003 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-050 |
| AC refs | QI-AC003 |

**Verification:** `cd packages/neo4j-client && npx tsc --noEmit && cd ../pg-client && npx tsc --noEmit && echo ok`

**Done when:** packages/neo4j-client exposes a tenant-aware Neo4j driver factory (selectDatabase by tenantId) and packages/pg-client exposes a typed Postgres pool factory; both compile without errors; both have Jest unit tests covering connection lifecycle and tenant isolation logic (≥80% coverage)

*Note: neo4j-client wraps neo4j-driver 5.x; selects the per-tenant database at connection time per ADR-DM-001. pg-client wraps pg with typed query helpers. Neither package imports from any service — no circular deps.*

### TASK-007: Write Terraform RDS Postgres 15 + pgvector module
*(originally QI-016 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-105 |
| AC refs | QI-AC004, QI-AC014 |

**Verification:** `cd terraform/modules/rds-postgres && terraform init -backend=false && terraform validate && echo ok`

**Done when:** terraform validate exits 0; module provisions RDS Postgres 15 Multi-AZ (staging: db.t3.medium, prod: db.r6g.xlarge); pgvector extension enabled via aws_db_parameter_group with shared_preload_libraries=pgvector; storage encrypted with customer-managed KMS key; automated backups enabled (7-day retention); DB credentials stored in Secrets Manager (not in Terraform state)

*Note: Connection string constructed from Secrets Manager ARN at ECS task startup — never hardcoded. Module also creates the keel_migrations IAM user with only CONNECT and ALTER privileges for migration runs.*

### TASK-008: Write Terraform Neo4j EC2 cluster module (3-node, EBS encrypted)
*(originally QI-017 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-105 |
| AC refs | QI-AC004 |

**Verification:** `cd terraform/modules/neo4j && terraform init -backend=false && terraform validate && echo ok`

**Done when:** terraform validate exits 0; module provisions 3 EC2 r6i.2xlarge instances in private subnets across 2 AZs; EBS gp3 volumes encrypted with KMS; security group allows inbound on Neo4j bolt port (7687) from re-ingestion-sg and graph-query-sg only; weekly automated EBS snapshot with 14-day retention via AWS Data Lifecycle Manager

*Note: Neo4j Enterprise license key injected from Secrets Manager at instance startup via user_data script. Multi-database feature requires Enterprise. Causal cluster config (dbms.mode=CORE) for 3-node HA per tech-arch §8.1. Instance IAM role grants Secrets Manager read for keel/neo4j/admin-credentials only.*

### TASK-009: Implement Postgres migration system (forward + rollback scripts, smoke test in CI)
*(originally QI-019 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-006, TASK-007 |
| AC refs | QI-AC005 |

**Verification:** `docker-compose up -d postgres && npm run db:migrate:up && npm run db:migrate:down && npm run db:migrate:up && psql $DATABASE_URL -c '\dt' | wc -l`

**Done when:** A migrations/ directory contains numbered SQL files (e.g. 0001_initial_schema.sql, 0001_initial_schema.down.sql) for all Postgres entities from data-model.md v1.1.0; npm run db:migrate:up applies all migrations cleanly; npm run db:migrate:down rolls back the last migration; npm run db:migrate:smoke runs up→down→up in sequence and exits 0; CI job runs db:migrate:smoke against a Docker Postgres container on every PR that touches a migration file

*Note: Migration tool: node-pg-migrate or custom script. Schema covers: sessions, workflow_runs, model_calls, prompt_templates, agent_roles, budget_events, bypass_events, declassification_events, sync_policies, tenant_onboarding_status, ground_zero_checklist_status, release_checklists, ingestion_secret_scan_events, test_runs, notifications, metric_samples, human_role_assignments, data_deletion_certificates. pgvector extension enabled via migration. Seed data (dev environment) includes one test tenant and one test application.*

### TASK-010: Implement Neo4j schema constraints and indexes via migration scripts
*(originally QI-020 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-006, TASK-008 |
| AC refs | QI-AC005 |

**Verification:** `docker-compose up -d neo4j && npm run neo4j:migrate:up && npx cypher-shell -a bolt://localhost:7687 -u neo4j -p password 'SHOW CONSTRAINTS' | grep nodeId`

**Done when:** npm run neo4j:migrate:up creates all Neo4j constraints (UNIQUE on nodeId for L1_CodeNode, conceptId for L2_SemanticConcept, entryId for ContextEntry, tenantId for Tenant, etc.) and composite indexes per data-model.md §3.4 (idx_codenode_tenant_app, idx_codenode_filepath, idx_codenode_qualified, idx_codenode_language_tier, idx_codenode_ingest_run); SHOW CONSTRAINTS returns ≥15 constraints; each migration script is idempotent (re-running does not error)

*Note: Neo4j migration tool: custom node script using neo4j-driver that applies .cypher files in sequence, tracking applied migrations in a Migration node in the default (system) database. L1_ and L2_ namespace labels are enforced by naming convention; no cross-namespace relationship labels allowed.*

### TASK-011: Define CodeNode Neo4j schema migration and index DDL
*(originally RG-001 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | M |
| Risk | LOW |
| Depends | none |
| AC refs | RG-AC005, RG-AC016, RG-AC017 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/db/migrations' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest migration tests pass: all constraints and indexes exist in a running local Neo4j instance; idx_codenode_qualified enforces uniqueness on (appId, qualifiedName)

*Note: Create Neo4j Cypher constraint and index scripts for L1_CodeNode including all core fields, TS-specific fields, Python-specific fields, composite indexes idx_codenode_tenant_app, idx_codenode_filepath, idx_codenode_qualified, idx_codenode_language_tier, idx_codenode_ingest_run. Also create CodeEdge relationship property constraints. Scripts live in src/re-ingestion/db/migrations/. Must enforce L1_ namespace labelling and L1/L2 separation invariant.*

### TASK-012: Postgres schema: HumanRoleAssignment, TenantOnboardingStatus, DataDeletionCertificate, Notification tables
*(originally TA-001 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | M |
| Risk | LOW |
| Depends | none |
| AC refs | TA-AC005, TA-AC006, TA-AC007, TA-AC015 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/data/migrations/__tests__/TA-001' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest migration test suite passes: all four tables exist with correct columns, indexes, and constraints verified against a local Postgres instance

*Note: Covers data-model §9.3 (HumanRoleAssignment), §9.4 (TenantOnboardingStatus, DataDeletionCertificate). Include indexes: (tenantId, userId, revokedAt) on HumanRoleAssignment; (tenantId) on TenantOnboardingStatus; append-only constraint on DataDeletionCertificate. Also add Notification table from DM-OQ-07 resolution.*

### TASK-013: Neo4j tenant routing table: provisioning and connection-pool router
*(originally TA-003 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | M |
| Risk | HIGH |
| Depends | TASK-012 |
| AC refs | TA-AC004, TA-AC016 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/infrastructure/neo4j/__tests__/tenant-routing' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test asserts that a Cypher query issued on tenant A's connection pool returns zero nodes from a database pre-seeded with tenant B data; routing table lookup is O(1) via PK index

*Note: Implements ADR-DM-001. Postgres table tenant_db_routing (tenantId UUID PK, neo4jDatabase VARCHAR, createdAt). Connection pool router selects database by tenantId at connection open time. Verify that removing the tenantId WHERE clause from a query against tenant A's database cannot return tenant B's nodes. This is the structural isolation guarantee — must be tested adversarially.*

### TASK-014: Create Neo4j schema: Standard and ApprovedLibrary nodes with indexes
*(originally CL-003 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | S |
| Risk | LOW |
| Depends | none |
| AC refs | CL-AC009, CL-AC010, CL-AC015 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/standards-schema' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest integration test passes confirming Standard uniqueness on code, ApprovedLibrary insert with status=prohibited, and CONFLICTS_WITH relationship creation.

*Note: Standard: UNIQUE on standardId, UNIQUE on (tenantId, code), index on (tenantId, scope, status). ApprovedLibrary: UNIQUE on libraryId, composite index on (tenantId, packageName, ecosystem). Relationship DDL: ContextEntry CONFLICTS_WITH ContextEntry, Standard APPLIES_TO Application, ApprovedLibrary REGISTERED_IN Standard. All per data-model §1.5.*

### TASK-015: Implement pgvector Postgres connection pool and context_entry_vectors query layer
*(originally GQ-003 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-114 |
| AC refs | GQ-AC003 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='graph-query-service/src/__tests__/pgvector-pool' && psql $DATABASE_URL -c "SELECT count(*) FROM context_entry_vectors WHERE retired_at IS NULL LIMIT 1"`

**Done when:** Tests verify cosine similarity query executes against the hnsw index with a retiredAt IS NULL filter and returns results within 200ms on a seeded local dataset

*Note: Uses pg + pgvector. Query uses operator <=> (cosine distance). Always includes WHERE retired_at IS NULL AND tenant_id = $tenantId. Dimensionality 1536 (text-embedding-3-small per ADR-TA-004 / DM-OQ-04).*

### TASK-016: Define SyncPolicy Postgres schema and seed default Jira policy
*(originally IJ-001 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | S |
| Risk | LOW |
| Depends | none |
| AC refs | IJ-AC003, IJ-AC004, IJ-AC013 |

**Verification:** `cd /Users/seanlew/keel && npm run db:migrate && psql $DATABASE_URL -c "SELECT policy_id, connector_type, sync_window_minutes, is_default FROM sync_policies WHERE connector_type = 'jira' AND is_default = true;" | grep -q 'jira'`

**Done when:** Postgres migration creates sync_policies table with all fields from data-model section 5.1 and seeds the default Jira SyncPolicy record from section 5.3; migration runs cleanly against a local Postgres instance

*Note: SyncPolicy lives in Postgres per data-model ADR-DM-002. fieldPolicies is a JSONB column. Seed the exact JSON from data-model section 5.3.*

### TASK-017: Extend WorkItem Neo4j schema and Jest schema test
*(originally IJ-002 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-016 |
| AC refs | IJ-AC001, IJ-AC002, IJ-AC005 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/jira-connector/workitem.schema.test' --no-coverage 2>&1 | tail -5 | grep -q 'PASS'`

**Done when:** A WorkItem node can be created in Neo4j with all fields from data-model section 1.7 including externalId, connectorType, syncPolicyId, syncState, syncConflictFields, and lastSyncedAt; a Jest test asserts round-trip write and read of a conflict-state WorkItem against local Neo4j

### TASK-018: Define and validate L2 Neo4j schema invariants and namespace guard
*(originally L2-001 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-011 |
| AC refs | L2-AC013 |

**Verification:** `npx jest --testPathPattern='packages/re-ingestion/src/__tests__/l2-namespace-guard.test.ts' --no-coverage`

**Done when:** All namespace guard tests pass and the Cypher constraint exists in the tenant DB init script

*Note: Write a Cypher APOC constraint that prevents any node from carrying both an L1_ and L2_ label. Also write a unit test for the graph writer service that asserts any attempt to create a co-mingled node throws a validation error before the Cypher write. Mirrors data-model.md §1.4 namespace constraint and ADR-DM-003.*

### TASK-019: Define IngestRun and IngestionSecretScanEvent Postgres schema
*(originally RG-002 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | S |
| Risk | LOW |
| Depends | none |
| AC refs | RG-AC012, RG-AC015 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/db/postgres' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest tests confirm both tables exist with correct columns, types, and NOT NULL constraints; ingest_runs.status CHECK constraint accepts only {queued,running,completed,failed}

*Note: Create SQL migration files for: ingest_runs table (runId, appId, tenantId, triggeredBy, headSha, filesProcessed, nodesUpserted, edgesUpserted, durationMs, status, createdAt) and ingestion_secret_scan_events table per data-model §9.6. Add indexes on (appId, createdAt) for both tables. Migration files live in src/re-ingestion/db/postgres/migrations/.*

### TASK-020: Postgres schema: MetricSample table and MetricSample indexes for time-series queries
*(originally TA-002 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `data` |
| Effort | S |
| Risk | LOW |
| Depends | none |
| AC refs | TA-AC014 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/data/migrations/__tests__/TA-002' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** MetricSample table exists in Postgres with correct schema; time-range query for (tenantId, metricId, last-30d) completes under 50ms against a seeded 100k-row test dataset

*Note: data-model §1.11. Partition by tenantId + sampledAt month. Add composite index (tenantId, metricId, sampledAt DESC). Retention policy job scaffold (90-day hot, archive to S3 after 2 years per DM-OQ-08).*

### TASK-021: Implement injection-scan pipeline: pattern-based + LLM-judge, quarantine state machine
*(originally CL-004 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | L |
| Risk | HIGH |
| Depends | TASK-002 |
| AC refs | CL-AC005, CL-AC006 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/injection-scan' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest unit tests pass for: (a) body containing 'ignore previous instructions' triggers quarantine-pending; (b) clean body sets status=clean; (c) quarantined entry returns empty from a retrieve call; (d) cleared entry proceeds to embedding.

*Note: Implement InjectionScanService: (1) pattern-based detection using a curated adversarial-prompt regex bank (e.g. ignore-previous-instructions, jailbreak delimiters, role-confusion patterns); (2) LLM-judge step for novel patterns — judge agent runs in isolated context with no tool access, receives only the candidate body and a classification prompt; (3) state machine: clean -> no quarantine, body proceeds to embedding; flagged -> injectionScanStatus=quarantine-pending, Notification written, embedding blocked. Quarantine clearance path: human reviewer calls PATCH /api/v1/context/entries/{entryId}/injection-scan with {action: 'clear'} — sets injectionScanStatus=cleared and triggers embedding. The LLM-judge must use the Model Router (for budget enforcement); it must NOT have tool access. Per FR-ING-07.*

### TASK-022: Implement deterministic AaC graph-diff engine and GET /api/v1/graph/aac-diff/{appId} endpoint
*(originally GQ-008 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | L |
| Risk | HIGH |
| Depends | TASK-036, TASK-004 |
| AC refs | GQ-AC006, GQ-AC007, GQ-AC010, GQ-AC013 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='graph-query-service/src/__tests__/aac-diff' --verbose && curl -sf -H 'Authorization: Bearer $TEST_JWT' http://localhost:3004/api/v1/graph/aac-diff/$TEST_APP_ID | jq '.posture'`

**Done when:** Tests verify: a CALLS edge between two modules not in the same AaC boundary produces a DriftItem with driftType=unexpected-dependency; a module in the L1 graph with no matching ArchitectureElement in the target state produces driftType=missing-element; no AaC YAML returns posture=clean with empty driftItems; all DriftItems have severity=advisory

*Note: Diff algorithm: (1) load target-state ArchitectureElements for appId; (2) load all L1 CodeNodes and CALLS/DEPENDS_ON edges for appId; (3) for each edge, check if both source and target are in the same or an allowed ArchitectureElement boundary per allowedDependencies[]; (4) for each target ArchitectureElement, check a matching CodeNode cluster exists. Output: DriftItem[]. posture derived from: 0 items=clean, any items=advisory. Severity always advisory in Phase 1. Results cached in Postgres AaCImpactAnalysis table with TTL 1h.*

### TASK-023: Implement EvidenceItem clustering and SemanticConcept candidate generator
*(originally L2-005 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | L |
| Risk | HIGH |
| Depends | TASK-040, TASK-041, TASK-042 |
| AC refs | L2-AC001, L2-AC003 |

**Verification:** `npx jest --testPathPattern='packages/re-ingestion/src/__tests__/semantic-concept-generator.test.ts' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test suite passes including a contract test that verifies conceptType is always one of the six ENUM values and is never free text; SemanticConcept nodes written to local Neo4j with correct L2_ label

*Note: Cluster EvidenceItems harvested from the same file/module boundary using proximity (co-location in same function scope, same class, or same git commit touching same lines) as the grouping signal. For each cluster, call the Model Router to synthesise a SemanticConcept candidate: the prompt must include ONLY the evidence text (no code generation), instruct the model to pick ONE conceptType from the ENUM {BusinessRule, Requirement, Process, Capability, DataInvariant, ApiContract}, and output a concise statement. The REIngestionAgent role has ModelCall dispatch access per the privilege matrix (data-model.md §4). Create GROUNDED_BY EvidenceEdge from SemanticConcept to each contributing EvidenceItem with weight proportional to evidence type reliability (testAssertion=0.9, schemaConstraint=0.85, errorString=0.8, predicate=0.75, gitCommit=0.6). Per FR-RE-07, FR-RE-12.*

### TASK-024: Implement back-translation characterisation test generator
*(originally L2-007 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | L |
| Risk | HIGH |
| Depends | TASK-043, TASK-025 |
| AC refs | L2-AC005 |

**Verification:** `npx jest --testPathPattern='packages/re-ingestion/src/__tests__/characterisation-test-generator.test.ts' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test suite passes; a TestCase node with type=characterisation is created in Neo4j; the generated test file is readable from S3 and contains a valid Jest or pytest assertion structure

*Note: For each SemanticConcept dequeued from the back-translation queue (certificationState=corroborated, confidence≥0.7): (1) call the Model Router with the concept statement + cited code spans as context to generate a characterisation test in the appropriate language (Jest/TypeScript for TS codebases, pytest for Python); (2) create a TestCase record with type=characterisation, verificationConceptRef=conceptId, status=draft, certificationState mirroring SemanticConcept.certificationState; (3) write test file to S3 artifact store in a temp path under the appId; (4) set SemanticConcept.verificationTestRef to the S3 path and verificationStatus=not-run. The generated test must import only from the target repo's own modules — no external API calls. Per FR-RE-09, FR-RE-16. tech-arch DM-OQ-01: TestCase schema is canonical.*

### TASK-025: Implement LSP adapter interface and lifecycle management
*(originally RG-004 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | L |
| Risk | HIGH |
| Depends | TASK-051 |
| AC refs | RG-AC005, RG-AC014 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/domain/lsp-adapter' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest integration tests pass against a real typescript-language-server process: a sample TS file produces correct LSPFileAnalysis with symbols, references, and call hierarchy; crash recovery test confirms server restarts and retries correctly; after 3 failures file is marked error without stopping the run

*Note: Implement LSPAdapter interface (initialize, shutdown, analyseFile) as defined in tech-arch §5.2. Implement TypescriptLSPAdapter and PyrightLSPAdapter concrete classes. Handle: child process spawn with serverCommand and workspaceRoot; workspace/initialize on startup with tsconfig.json / pyrightconfig.json detection at repo root; the 5 ordered LSP requests per file (documentSymbol, references, definition, incomingCalls, outgoingCalls); LSP response normalisation (SymbolKind int → enum, URI → filePath, ranges → 1-based lines, qualifiedName construction). Crash recovery: restart on null response or process exit, retry affected batch max 3x with backoff 1s/2s/4s, mark files languageTier='error' after 3 failures. Single-file errors do NOT restart the server. Files: src/re-ingestion/domain/lsp-adapter/.*

### TASK-026: Implement Graph Delta Writer with MERGE semantics and transactional batch writes
*(originally RG-006 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | L |
| Risk | HIGH |
| Depends | TASK-011, TASK-051 |
| AC refs | RG-AC007, RG-AC008, RG-AC017, RG-AC018 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/domain/graph-delta-writer' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest integration tests against local Neo4j pass: idempotent re-ingest of the same file produces exactly one CodeNode; soft-delete sets deletedAt; CALLS edge exists after two connected functions are ingested; transaction rollback leaves no partial writes

*Note: Implement GraphDeltaWriter service. Per tenant: select correct Neo4j database at connection time. For each CodeNode candidate: MERGE (:L1_CodeNode {nodeId}) ON CREATE SET all fields; ON MATCH SET updatable fields only (never overwrite nodeId, tenantId, appId). For each CodeEdge: MERGE relationship by (fromNodeId, toNodeId, edgeType); ON MATCH SET lastVerifiedAt, ingestRunId. Deleted files: SET deletedAt = now() on all nodes for that filePath; cascade soft-delete to all CodeEdge relationships involving those nodes. Transaction scope: per file batch (default 50 files per transaction). On transaction failure: full rollback, requeue batch (max 2 retries). After each delta write, run Cypher staleness propagation to mark L2_SemanticConcepts stale whose GROUNDED_BY EvidenceEdges reference changed CodeNodes. File: src/re-ingestion/domain/graph-delta-writer.ts.*

### TASK-027: Implement ContextEntry curation lifecycle state machine with immutable-by-version semantics
*(originally CL-006 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-002, TASK-021 |
| AC refs | CL-AC002, CL-AC003, CL-AC016 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/lifecycle' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest unit tests pass for: (a) certify creates version+1; (b) edit on certified entry creates new version; (c) retire sets retiredAt on both Neo4j node and pgvector row; (d) retired entry absent from retrieve results.

*Note: State transitions: draft -> reviewed -> certified -> stale -> retired. Certified entries are immutable: any body/title/contentType change creates a NEW version record (version N+1) rather than mutating the existing node. Certify action: requires certifiedBy (human identity with Tech Lead or Architect Lead role), sets certifiedAt. Stale auto-flag: scheduled daily job queries WHERE state=certified AND reviewSlaDate < NOW() and transitions to stale. Retire action: sets retiredAt on ContextEntry node AND retiredAt on context_entry_vectors row (atomic Postgres + Neo4j write, Postgres first). Per FR-CTX-02, FR-CTX-03, FR-CTX-07.*

### TASK-028: Implement atomic vector version swap: embed new version, tombstone old, with rollback on failure
*(originally CL-007 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-001, TASK-027 |
| AC refs | CL-AC003, CL-AC017 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/vector-swap' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest integration tests pass for: (a) happy path produces exactly one live vector row (retiredAt IS NULL) per entryId after swap; (b) simulated embedding API failure leaves old vector live and untombstoned; (c) idempotent retry of a completed swap produces no duplicate rows.

*Note: When a new ContextEntry version is certified and injection scan is clean: (1) call OpenAI text-embedding-3-small API to generate embedding for the new body; (2) INSERT new row into context_entry_vectors with retiredAt=NULL; (3) confirm insert success; (4) only then UPDATE old row SET retiredAt=NOW(); (5) UPDATE ContextEntry.vectorId to the new vectorId. If step 1 or 2 fails: no tombstone is written; old vector remains active. Operation must be idempotent: if new version row already exists, skip to tombstone step. Per FR-CTX-07.*

### TASK-029: Implement pgvector semantic search: retrieve endpoint with retiredAt exclusion and scope filtering
*(originally CL-008 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-001, TASK-028 |
| AC refs | CL-AC011, CL-AC012, CL-AC013 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/retrieve' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest integration tests pass for: (a) retired entries never appear in results; (b) certifiedOnly=true returns zero draft/stale entries; (c) certified entries rank above uncertified when certifiedOnly=false; (d) response contains taint field on all entries; (e) assemblyNotes includes conflicted flag on conflicting entries.

*Note: POST /api/v1/context/retrieve: embed the incoming query string using text-embedding-3-small; run pgvector cosine similarity search against context_entry_vectors WHERE retired_at IS NULL AND tenant_id=$tenantId AND entry_version = (SELECT version FROM context_entries WHERE entry_id = entry_id AND state IN ('certified','stale','reviewed','draft') AND scope IN (requested tiers)); join ContextEntry metadata; apply certifiedOnly filter; apply scope filter (enterprise and application tiers only in Phase 1); sort by score DESC with certified entries ranked above uncertified when certifiedOnly=false. Return taint field on every entry. Per FR-CTX-05, FR-MOD-09.*

### TASK-030: Implement same-tier certified conflict detection and ContextConflict surfacing
*(originally CL-009 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-001, TASK-002, TASK-027 |
| AC refs | CL-AC008, CL-AC018 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/conflict-detection' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest integration tests pass for: (a) certifying a contradictory entry updates conflictedWith on both; (b) conflict entries return with conflicted=true in retrieve; (c) resolution retires the losing entry and clears conflictedWith on winner; (d) recency alone does not auto-resolve.

*Note: At the time a ContextEntry transitions to state=certified: run a pgvector similarity search among all certified entries with the same (tenantId, scope, scopeRefId) to find potential contradictions (cosine similarity above contradiction threshold, configurable default 0.92). For each candidate pair found, check if bodies express contradictory claims using a lightweight deterministic signal (semantic negation patterns) before escalating to LLM-judge. On confirmed conflict: (1) update conflictedWith[] array on both entries in Neo4j; (2) write a Notification record (type=context-conflict) for the tenant context library owner; (3) emit OTel event keel.context.conflict.detected. GET /api/v1/context/conflicts returns all entries WHERE conflictedWith IS NOT EMPTY. Conflict resolution path: human calls PATCH endpoint to resolve, which retires the losing entry. Per FR-CTX-08, DM-OQ-07.*

### TASK-031: Implement taint metadata enforcement: write-time validation and propagation rule
*(originally CL-010 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | HIGH |
| Depends | TASK-002 |
| AC refs | CL-AC012, CL-AC013 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/taint' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest unit tests pass for: (a) missing taint returns HTTP 422; (b) missing classification key returns HTTP 422; (c) aggregate taint of {INTERNAL} + {CONFIDENTIAL} sources produces CONFIDENTIAL; (d) retrieve response includes taint on every entry.

*Note: Implement TaintService: (1) write-time validation: reject ContextEntry write if taint JSONB is missing or does not contain all four keys {tenant, scope, classification, residency}; (2) propagation rule for derived artifacts (embedding chunks, retrieved context): aggregateTaint = {tenant: source.tenant, scope: min_scope(all sources), classification: max_classification(all sources), residency: max_restrictive(all sources)} — monotonic, most restrictive wins; (3) expose aggregate taint on all retrieve responses; (4) the OPA egress check in the Model Router reads this field — ensure the taint JSONB schema matches the Rego policy input shape exactly. Per FR-MOD-05, DM-OQ-03.*

### TASK-032: Implement embedding model governance: version pinning, cost-gate, stale-embedding downweight
*(originally CL-011 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-001, TASK-028 |
| AC refs | CL-AC007, CL-AC014 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/embedding-governance' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest unit tests pass for: (a) upgrade without approval returns HTTP 403; (b) stale-model vectors are downweighted in retrieval score by the configured factor; (c) cost estimate is computed and returned before upgrade proceeds; (d) re-embedding progress is persisted and resumable.

*Note: Per FR-ING-03a: (1) Tenant.embeddingModelVersion is read-only after tenant creation except via a governed upgrade workflow; (2) upgrade workflow: Platform Admin requests upgrade -> system queries OpenAI for cost estimate (count of live vectors * estimated cost per vector) -> surfaces to governance approver -> on approval, batch re-embed all live (retiredAt IS NULL) vectors for the tenant -> mark old vectors with retiredAt; (3) vectors with embeddingModelVersion != Tenant.embeddingModelVersion have their similarity scores downweighted by a configurable factor (default 0.7) in retrieval; (4) batch re-embedding must be resumable (track progress in Postgres by vectorId). All re-embed actions logged in Notification table.*

### TASK-033: Implement Standards registry CRUD: create, certify, deprecate, anti-duplication check
*(originally CL-012 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-014 |
| AC refs | CL-AC009, CL-AC015 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/standards' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest integration tests pass for: (a) create with isMachineEnforceable=true and no opaRuleRef returns HTTP 422; (b) create with a similar existing standard returns advisory without blocking; (c) certify sets certifiedAt; (d) deprecated standard is excluded from agent retrieval.

*Note: POST /api/v1/context/standards: create Standard node with code, title, body, scope, isMachineEnforceable, opaRuleRef (required if isMachineEnforceable=true), version=1, state=draft. Anti-duplication check on submit: query all certified Standards in the same scope tier and run pgvector similarity against their bodies; if similarity > 0.85 (configurable), return advisory {code: STD_DUPLICATE_ADVISORY} without blocking creation. PATCH certify endpoint: sets state=certified, certifiedBy, certifiedAt. PATCH deprecate: sets state=deprecated. Per FR-STD-01, FR-STD-03, FR-STD-04.*

### TASK-034: Implement node lookup endpoint: GET /api/v1/graph/nodes/{nodeId} with full edge projection
*(originally GQ-004 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-003 |
| AC refs | GQ-AC001, GQ-AC012, GQ-AC015 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='graph-query-service/src/__tests__/node-lookup' && curl -sf -H 'Authorization: Bearer $TEST_JWT' http://localhost:3004/api/v1/graph/nodes/$TEST_NODE_ID | jq '.edges.calls | length'`

**Done when:** Test fixtures verify: known nodeId returns full CodeNode with edges; unknown nodeId returns HTTP 404 with structured error containing requestId and tenantId; cross-tenant nodeId returns HTTP 403

*Note: Cypher: MATCH (n:L1_CodeNode {nodeId: $nodeId}) with OPTIONAL MATCH for CALLS, CALLEDBY, DEPENDS_ON, DEPENDED_ON_BY edges. Filters soft-deleted nodes (deletedAt IS NULL). Returns tsFields or pyFields based on language.*

### TASK-035: Implement semantic search endpoint: POST /api/v1/graph/search with pgvector cosine similarity and filter support
*(originally GQ-005 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-015, TASK-034 |
| AC refs | GQ-AC002, GQ-AC003, GQ-AC009, GQ-AC014 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='graph-query-service/src/__tests__/semantic-search' && curl -sf -X POST -H 'Content-Type: application/json' -H 'Authorization: Bearer $TEST_JWT' -d '{"query":"authentication middleware","appId":"$TEST_APP_ID","topK":5}' http://localhost:3004/api/v1/graph/search | jq '.results | length'`

**Done when:** Tests verify: results are sorted by score descending; language and lspSymbolKind filters exclude non-matching nodes; retiredAt IS NULL filter is applied; all results belong to the requesting tenantId; response time < 500ms on local seeded dataset

*Note: Embedding for the query string generated via OpenAI text-embedding-3-small. Cosine similarity via pgvector. Joins to Neo4j to return full CodeNode fields not stored in pgvector (qualifiedName, lspSymbolKind, docComment). topK default 10, max 50.*

### TASK-036: Implement BFS call-graph traversal endpoint: POST /api/v1/graph/callgraph with cycle detection and depth cap
*(originally GQ-006 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-003, TASK-034 |
| AC refs | GQ-AC004, GQ-AC005 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='graph-query-service/src/__tests__/callgraph' --verbose`

**Done when:** Tests verify: BFS with a cyclic graph (A->B->A) returns both nodes without duplication and without infinite loop; maxDepth=5 returns no nodes beyond depth 5; direction=incoming returns CALLS edges in reverse; response contains truncatedAtDepth=5 when depth limit is hit

*Note: Implemented as Cypher APOC path traversal with cycle detection, or as application-layer BFS with a visited Set. Max configurable depth: 10. Default: 5. appId is mandatory to scope within tenant graph. Soft-deleted nodes excluded.*

### TASK-037: Implement JiraTicketConnector and Jira REST API v3 adapter
*(originally IJ-003 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-017 |
| AC refs | IJ-AC001, IJ-AC012 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/jira-connector/jira-ticket-connector.test' --no-coverage 2>&1 | tail -5 | grep -q 'PASS'`

**Done when:** JiraTicketConnector class implements the TicketConnector interface (createWorkItem, updateWorkItem, getWorkItem, listChangedSince, mapToWorkItem); unit tests cover happy-path and Jira 429/401/404 error cases with mocked HTTP (no real Jira calls in tests)

*Note: Use Jira REST API v3. Jira API token stored in AWS Secrets Manager as keel/jira/{tenantId}/api-token per IJ-OQ-02 recommendation. listChangedSince uses JQL: updated >= {timestamp-minus-60s} with pagination at 100 items per page.*

### TASK-038: Implement SyncPolicy enforcement engine with conflict detection
*(originally IJ-004 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-016, TASK-037 |
| AC refs | IJ-AC003, IJ-AC004, IJ-AC005 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/jira-connector/sync-policy-engine.test' --no-coverage 2>&1 | tail -5 | grep -q 'PASS'`

**Done when:** SyncPolicyEngine class correctly routes field updates per fieldPolicies: keel-wins fields are not overwritten; ticket-wins fields update WorkItem; human-required fields with both-side timestamps within syncWindowMinutes are flagged as conflict; unit tests cover all three owner types and the boundary condition at exactly syncWindowMinutes

### TASK-039: Implement deterministic broken-link traceability checker
*(originally IJ-010 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-058 |
| AC refs | IJ-AC010, IJ-AC011 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/jira-connector/traceability-link-checker.test' --no-coverage 2>&1 | tail -5 | grep -q 'PASS'`

**Done when:** TraceabilityLinkChecker service runs a bounded Cypher query (LIMIT 500) to find Requirements with no MIRRORS WorkItem edge; for each gap it creates an advisory DriftItem (type traceability-broken-link) in Neo4j; if the Requirement's parent Feature.status = released the DriftItem severity is set to blocking; a Jest integration test against local Neo4j asserts advisory created for unlinked REQ and blocking for released-feature REQ

### TASK-040: Implement EvidenceItem harvester — testAssertion signal extractor
*(originally L2-002 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-018, TASK-019 |
| AC refs | L2-AC001 |

**Verification:** `npx jest --testPathPattern='packages/re-ingestion/src/__tests__/evidence-harvester-test-assertion.test.ts' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test suite passes; EvidenceItem records with evidenceType=testAssertion are written to local Neo4j for a fixture TypeScript test file and a fixture Python pytest file

*Note: Parse Jest test files (TypeScript) and pytest files (Python) already fetched by the RE Ingestion Service's file content fetch step. Extract: test name (describe block + it/test name for TS; class + method name for pytest), the assertion text (expect().toBe / assert statements), and the file:line sourceRef. Create EvidenceItem nodes in the L2 namespace with evidenceType=testAssertion. Re-use Tree-sitter WASM parser already instantiated in the RE Ingestion Service for AST traversal — do not spawn a second parser. Per FR-RE-07: 'test names + assertions show expected behaviour with examples'.*

### TASK-041: Implement EvidenceItem harvester — gitCommit signal extractor
*(originally L2-003 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-018, TASK-051 |
| AC refs | L2-AC001, L2-AC002 |

**Verification:** `npx jest --testPathPattern='packages/re-ingestion/src/__tests__/evidence-harvester-git-commit.test.ts' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test suite passes; EvidenceItem records with evidenceType=gitCommit are created for a fixture commit list with at least one commit message containing a Jira-style key

*Note: Query the GitHub API (already authenticated via the Git Integration Layer) for commit messages on changed files between lastIngestedSha and headSha. Extract commit SHA, message body, and any referenced issue/PR keys (pattern: JIRA-\d+ or #\d+). Create EvidenceItem with evidenceType=gitCommit, content='{sha}: {message}', sourceRef=commitSha. Per FR-RE-07: 'git history + tickets — commits link to issues revealing the why'. No ticket API call in Phase 1 — issue key extraction from message is sufficient.*

### TASK-042: Implement EvidenceItem harvester — predicate, schemaConstraint, and errorString extractors
*(originally L2-004 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-018, TASK-019 |
| AC refs | L2-AC001 |

**Verification:** `npx jest --testPathPattern='packages/re-ingestion/src/__tests__/evidence-harvester-predicates.test.ts' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test suite passes with fixtures covering all three evidence sub-types; each produces EvidenceItem records with correct evidenceType and sourceRef

*Note: Three extractors in one task (each is a Tree-sitter visitor): (1) predicate/constant: named constants with domain-significant names (e.g. GRACE_PERIOD_DAYS, MAX_RETRY_COUNT) via Tree-sitter variable_declarator nodes with UPPER_SNAKE naming; (2) schemaConstraint: TypeScript type guards / zod schemas / Python Pydantic validators / raw SQL DDL strings containing NOT NULL, UNIQUE, CHECK; (3) errorString: string literals passed to Error constructors or throw statements that contain domain-readable rules. Create EvidenceItem nodes with the appropriate evidenceType ENUM and sourceRef=file:line. Per FR-RE-07.*

### TASK-043: Implement corroboration-count confidence scorer with abstention logic
*(originally L2-006 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-023 |
| AC refs | L2-AC003, L2-AC004, L2-AC015 |

**Verification:** `npx jest --testPathPattern='packages/re-ingestion/src/__tests__/confidence-scorer.test.ts' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test suite passes; a single-evidence concept is never enqueued for back-translation; a concept with 3 evidence types across testAssertion+schemaConstraint+errorString reaches certificationState=corroborated

*Note: Compute SemanticConcept.confidence as a weighted sum: sum(evidenceEdge.weight) normalised to 0.0–1.0 across all GROUNDED_BY edges. Apply thresholds: confidence < 0.5 AND corroboration count (number of distinct evidenceType categories) < 2 → certificationState=inferred-low-confidence, do NOT enqueue for back-translation; 0.5 ≤ confidence < 0.7 → certificationState=inferred-unverified (back-translation can run but is not auto-triggered); confidence ≥ 0.7 AND corroboration count ≥ 2 → certificationState=corroborated, enqueue for back-translation. Write certificationState, confidence, and blast_radius (derived from conceptType: BusinessRule/DataInvariant=high, Process=medium, Capability/ApiContract=medium, Requirement=low) to the SemanticConcept node. Per FR-RE-10, FR-RE-11.*

### TASK-044: Implement ConflictEvent detector and emitter
*(originally L2-009 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-023, TASK-025 |
| AC refs | L2-AC011 |

**Verification:** `npx jest --testPathPattern='packages/re-ingestion/src/__tests__/conflict-detector.test.ts' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test passes: a SemanticConcept claiming function A calls function B when the L1 graph has no CALLS edge between them results in a ConflictEvent with severity=high and resolutionState=open in Neo4j

*Note: After each SemanticConcept is created or updated, run a deterministic Cypher check: for any GROUNDED_BY edge that cites a CodeNode via an EvidenceEdge, verify that the structural claim implied by the conceptType is consistent with the L1 graph. Specific checks: (1) if concept implies a CALLS relationship between two qualified names, verify that L1 CALLS edge exists; (2) if concept implies a function is exported, verify L1 CodeNode.isExported=true; (3) if concept implies a module dependency, verify L1 DEPENDS_ON edge exists. When a check fails: create ConflictEvent with severity=high, link to conceptId and the conflicting nodeId, resolutionState=open, description stating which L1 fact contradicts the hypothesis. Per FR-RE-07: 'Contradictions (rule conflicts with certified requirement) surface as discovered bug/hallucination — surfaced, not hidden'. Per data-model.md §1.4 ConflictEvent schema.*

### TASK-045: Implement staleness propagation on L1 graph updates
*(originally L2-010 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-023, TASK-052 |
| AC refs | L2-AC012, L2-AC016 |

**Verification:** `npx jest --testPathPattern='packages/re-ingestion/src/__tests__/staleness-propagation.test.ts' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Integration test passes: update a L1_CodeNode referenced by an EvidenceEdge of a certified SemanticConcept; the concept transitions to stale-pending-reverification with staledAt set; a corroborated concept transitions to corroborated-stale

*Note: Extend the Graph Delta Writer (tech-arch §3.1) staleness propagation already noted in the component: after each delta write, run a bounded Cypher query to find L2_SemanticConcepts whose GROUNDED_BY edges reference changed CodeNodes. For each found concept: if certificationState=certified → set certificationState=stale-pending-reverification and staledAt=now(); if certificationState=corroborated → set certificationState=corroborated-stale and staledAt=now(). Cap the Cypher query to 500 results per run to prevent runaway traversals (consistent with DM-OQ-09 pattern). Enqueue stale-pending-reverification concepts for re-verification (re-run back-translation). Per FR-RE-17. data-model.md §1.4: 'stale-pending-reverification and corroborated-stale as additional certificationState values'.*

### TASK-046: OPA Rego bundle: taint egress policy (keel/taint/taint_policy.rego)
*(originally MR-002 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | HIGH |
| Depends | TASK-005 |
| AC refs | MR-AC001, MR-AC002, MR-AC017 |

**Verification:** `cd opa && opa check policies/keel/taint/ && opa test policies/keel/taint/ -v | grep -E 'PASS|FAIL' && opa test policies/keel/taint/ | grep '0 failures'`

**Done when:** opa check passes with zero errors; opa test reports 0 failures; known cross-tenant, residency, classification, and out-of-boundary deny cases all produce allow=false with correct denial_reason

*Note: Implement the four sub-rules: cross_tenant_violation, residency_violation, classification_violation, out_of_boundary_model. Include denial_reason rule for audit logging. Input schema: {assembledContext[], tenantId, targetProvider, targetModel, agentRole}. Load approved_providers_for_classification and tenants[tenantId].approvedModels from OPA data bundle (data.keel.*). Rego must pass opa fmt and opa check. Add unit tests using opa test with known-allow and known-deny fixtures.*

### TASK-047: OPA Rego bundle: agent privilege policy (keel/privilege/privilege_policy.rego)
*(originally MR-003 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | HIGH |
| Depends | TASK-005 |
| AC refs | MR-AC013 |

**Verification:** `cd opa && opa check policies/keel/privilege/ && opa test policies/keel/privilege/ | grep '0 failures'`

**Done when:** opa check and opa test pass with 0 failures; VerificationAgent write denied; ContextLibrary write denied for all agents; ModelRouter graph read denied all confirmed by test cases

*Note: Implement privilege/allow rule that validates agentRole against allowedReadScopes, allowedWriteScopes, allowedExecuteScopes from AgentRole data. Input: {agentRole, requestedScope, requestedOperation}. Key invariant: VerificationAgent has zero write access to any resource; ContextLibrary write is denied to all agents. Use data.keel.agent_roles lookup keyed by agentRole name. Include opa test cases for all 7 agent roles × key scope combinations from the privilege matrix in data-model §4.*

### TASK-048: OPA Rego bundle: anti-pattern detection policy (keel/standards/antipatterns.rego)
*(originally MR-004 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-046, TASK-047 |
| AC refs | MR-AC016, MR-AC018 |

**Verification:** `cd opa && opa check policies/keel/standards/ && opa test policies/keel/standards/ | grep '0 failures'`

**Done when:** opa check and opa test pass; each of the 6 anti-patterns produces the correct violation entry in the output array when the corresponding input condition is met

*Note: Implement violations rule detecting: VIBE_CODING (agent call with no RE graph query in context), NO_PROVENANCE (artifact produced with no modelCallRef), AGENT_AS_ENGINEER (BuildAgent writing directly to production paths), DIRECT_MODEL_COUPLING (model identity hardcoded in prompt), STALE_ECL (uncertified context entry used in certified-only context), UNGOVERNED_AI_TOOL (context entry with injectionScanStatus != clean or missing). Each violation carries {antiPatternId, severity, affectedArtifactId, detectedAt}. Advisory only — no allow/deny — returns violations array.*

### TASK-049: Context assembly pipeline: Priority Stack Loader and Truncation Engine
*(originally MR-005 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-005 |
| AC refs | MR-AC009 |

**Verification:** `npm run test -- --testPathPattern='src/router/__tests__/contextAssembly.test.ts' --verbose 2>&1 | grep -E 'PASS|FAIL|truncation'`

**Done when:** Unit tests confirm: stack assembled in correct priority order; truncation fires when token threshold crossed; ContextTruncatedEvent row written per dropped tier; ModelCall.contextAssembly.tiersTruncated array populated correctly

*Note: Implement the 6-tier priority stack assembly for BuildAgent per FR-MOD-09: [system-prompt, aac-constraints, certified-context, re-graph-results, standards, uncertified-context]. Stack is loaded from AgentRole.contextPriorityStack JSONB. Token counting uses model-specific tokenizer (tiktoken for OpenAI-compatible; estimate for others). Truncation drops from bottom upward when assembled tokens > 75% of model context window. Each dropped tier writes a row to context_truncated_events. Record tiersIncluded and tiersTruncated in ModelCall.contextAssembly JSONB.*

### TASK-050: Create shared-types package with canonical entity TypeScript interfaces
*(originally QI-002 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-101 |
| AC refs | QI-AC003 |

**Verification:** `cd packages/shared-types && npx tsc --noEmit && echo ok`

**Done when:** packages/shared-types/dist contains .d.ts files for all data-model entities (Tenant, Application, CodeNode, ContextEntry, AgentRole, ModelCall, Session, WorkflowRun, BypassEvent, TenantOnboardingStatus, GroundZeroChecklistStatus, TestCase, TestRun, IngestRun) and npx tsc --noEmit exits 0

*Note: Interfaces mirror the canonical schemas from data-model.md v1.1.0. Enums are TypeScript const enums. No runtime dependencies — types only. Version-bumped on any schema change via changesets.*

### TASK-051: Implement CodeNode normalisation domain model and invariant validators
*(originally RG-003 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-011 |
| AC refs | RG-AC005, RG-AC006, RG-AC016, RG-AC017 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/domain/normaliser' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest unit tests pass: normaliser correctly populates all fields for a TypeScript class, a Python decorated function, and a barrel file; lspSymbolKind is never a raw integer; nodeId for the same qualifiedName+appId is stable across two invocations

*Note: Implement TypeScript types: CodeNodeCandidate (pre-write), CodeNode (post-write), LSPSymbol, LSPSymbolKind enum, CodeEdge. Implement NormaliserService.merge(lspResult: LSPFileAnalysis, treeSitterResult: TreeSitterFileResult): CodeNodeCandidate[]. Enforce invariants: (1) lspSymbolKind must be enum string not integer; (2) treeSitterType retains raw string; (3) no raw LSP JSON on any field; (4) nodeId = UUID-v5 from (appId + qualifiedName). Language-specific field population logic: TS fields null for Python nodes and vice versa. File lives at src/re-ingestion/domain/normaliser.ts.*

### TASK-052: Implement Tree-sitter parser for TypeScript and Python
*(originally RG-005 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-051 |
| AC refs | RG-AC006 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/domain/tree-sitter-parser' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest tests pass: a Python file with @app.route decorator has decorators=['@app.route'] in output; an index.ts re-exporting 3 symbols has isBarrelFile=true and reExports.length=3; cyclomatic complexity of a function with 3 branches is 4

*Note: Implement TreeSitterParser using node-tree-sitter with tree-sitter-typescript and tree-sitter-python grammars. Extract per-file: function_definition, class_declaration, import_statement, decorator_list (Python), type_annotation, isAsync (Python async def), isBarrelFile (TS index.ts detection via re-export pattern), moduleSystem (ESM/CJS via import/require analysis), reExports (TS re-export statements), cyclomatic complexity. Returns TreeSitterFileResult typed struct. Parse errors: log advisory, skip file, continue. File: src/re-ingestion/domain/tree-sitter-parser.ts.*

### TASK-053: OIDC JWT validation middleware: JWKS fetch, signature verification, claim extraction
*(originally TA-004 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-012 |
| AC refs | TA-AC001 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/gateway/auth/__tests__/oidc-jwt' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Tests pass for: valid JWT accepted, expired JWT rejected 401, wrong issuer rejected 401, missing tenantId claim rejected 401, JWKS cache hit avoids refetch, downstream headers X-Tenant-Id and X-Actor-Id present on valid request

*Note: API Gateway (tech-arch §4.1). Fetch JWKS from tenant's OIDC provider URL (stored in Postgres tenant config). Validate JWT signature, expiry, and issuer. Extract tenantId, userId, roles from claims. Cache JWKS with 5-minute TTL; rotate on 401 from downstream. Reject malformed or expired JWTs with HTTP 401. Add X-Tenant-Id and X-Actor-Id to forwarded headers.*

### TASK-054: RBAC enforcement middleware: HumanRoleAssignment lookup, route-to-required-role map, OPA privilege check
*(originally TA-005 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-012, TASK-053 |
| AC refs | TA-AC002, TA-AC015 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/gateway/rbac/__tests__/role-enforcement' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Tests cover: platform-admin can reach admin routes; team-lead denied platform-admin route (403); compliance-officer can reach audit-export route; revoked role denied immediately; OPA deny path triggers CRITICAL audit log

*Note: Reads HumanRoleAssignment from Postgres (tenantId + userId + revokedAt IS NULL). Compares resolved role against a route-level required-role configuration object. Calls OPA sidecar POST /v1/data/keel/privilege/allow for secondary enforcement. Returns HTTP 403 on denial. Audit log written on both allow and deny. Role revocation (revokedAt set) must take effect on the next request without cache stale.*

### TASK-055: Implement terse-by-policy token count warning at entry submission
*(originally CL-005 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-002 |
| AC refs | CL-AC004 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/terse-policy' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest unit tests pass for: (a) body with 501 tokens returns HTTP 200 with warning payload {code: TERSE_POLICY_WARN, tokenCount: 501}; (b) body with 499 tokens returns HTTP 201 with no warning; (c) entry is created in draft state in both cases.

*Note: At POST /api/v1/context/entries, count tokens in body field using the tiktoken library (cl100k_base encoding, consistent with text-embedding-3-small). If count > 500: include warning object in response but still create the entry in draft state. Threshold is configurable per tenant via TenantConfig (default 500). Per FR-CTX-04.*

### TASK-056: Implement ApprovedLibrary catalog CRUD and anti-duplication enforcement hook
*(originally CL-013 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-014 |
| AC refs | CL-AC010 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/approved-libraries' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest integration tests pass for: (a) prohibited package returns PROHIBITED advisory; (b) unapproved package returns NOT_IN_CATALOG advisory; (c) approved package within semver range returns APPROVED; (d) GET by packageName+ecosystem returns correct entry.

*Note: POST /api/v1/context/approved-libraries: create ApprovedLibrary with packageName, ecosystem, approvedVersionRange (semver range), purpose, status=approved, certifiedBy=null. PATCH certify: sets certifiedBy, certifiedAt. PATCH /status: transitions to deprecated or prohibited. GET /api/v1/context/approved-libraries?packageName=X&ecosystem=npm returns matching entries. Anti-duplication hook for RE Ingestion Service: the Graph Query Service calls this endpoint when a new dependency is detected in an ingested file; if the package is prohibited or not in the approved list, an advisory is attached to the relevant CodeNode. Per FR-STD-03.*

### TASK-057: Implement graph freshness endpoint: GET /api/v1/graph/freshness/{appId}
*(originally GQ-009 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-003 |
| AC refs | GQ-AC008 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='graph-query-service/src/__tests__/freshness' && curl -sf -H 'Authorization: Bearer $TEST_JWT' http://localhost:3004/api/v1/graph/freshness/$TEST_APP_ID | jq '{stale: .graphStalenessFlag, sha: .lastIngestedSha}'`

**Done when:** Tests verify: an app with lastIngestedAt > 1 working day ago returns graphStalenessFlag=true and staleDurationMinutes > 480; a recently ingested app returns graphStalenessFlag=false; staleDurationMinutes is 0 when not stale; the endpoint reads Application.lastIngestedAt and Application.graphStalenessFlag from Postgres without touching Neo4j

*Note: Working day computation: staleness clock pauses outside 09:00-18:00 tenant timezone (from Tenant config). Endpoint is Postgres-only read — no Neo4j call. Returns headSha by calling GitHub API if available, otherwise null. Rate-limited to 300 req/min per tenant.*

### TASK-058: Implement WorkItem MIRRORS Requirement Neo4j edge creation
*(originally IJ-005 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-017 |
| AC refs | IJ-AC002, IJ-AC008 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/jira-connector/workitem-traceability.test' --no-coverage 2>&1 | tail -5 | grep -q 'PASS'`

**Done when:** WorkItemTraceabilityService creates MIRRORS edges between WorkItem and Requirement nodes using reqCode lookup when a Jira issue has a Keel REQ-ID in the configured custom field; a Jest integration test against local Neo4j confirms the edge exists after sync

### TASK-059: Context assembly pipeline: Taint Aggregator (monotonic union across assembled context objects)
*(originally MR-006 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | S |
| Risk | HIGH |
| Depends | TASK-049 |
| AC refs | MR-AC001, MR-AC002, MR-AC017 |

**Verification:** `npm run test -- --testPathPattern='src/router/__tests__/taintAggregator.test.ts' --verbose`

**Done when:** Unit tests confirm monotonic aggregation: CONFIDENTIAL + INTERNAL = CONFIDENTIAL; on-prem + cloud = on-prem; cross-tenant input throws before aggregation completes

*Note: Implement monotonic taint propagation per FR-MOD-05: aggregateTaint.tenant = source.taint.tenant (single tenant invariant); aggregateTaint.scope = most restrictive scope across all inputs; aggregateTaint.classification = most restrictive (RESTRICTED > CONFIDENTIAL > INTERNAL > PUBLIC); aggregateTaint.residency = most restrictive (on-prem > cloud). Output is the aggregate taint struct passed to OPA. Taint is read from ContextEntry.taint JSONB at retrieval time; no re-computation at OPA call time.*

### TASK-060: Per-request audit log writer: immutable append-only audit records to Postgres
*(originally TA-006 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-053, TASK-054 |
| AC refs | TA-AC003 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/gateway/audit/__tests__/audit-log-writer' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** After 1000 synthetic requests, every request has exactly one audit record; no record is missing; p99 write latency is below 50ms measured in the test; no UPDATE or DELETE SQL is issued to the audit table

*Note: Every request through the API Gateway appends an audit record: actorId, tenantId, httpMethod, path, statusCode, latencyMs, requestId (UUID), createdAt. Write is synchronous before returning response. Postgres table has no UPDATE or DELETE grants for the application role (append-only). Must not add >50ms to p99 request latency.*

### TASK-061: Rate limiter: 100 req/min per tenant with configurable override, Redis sliding-window
*(originally TA-007 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `domain` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-053 |
| AC refs | TA-AC008 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/gateway/ratelimit/__tests__/rate-limiter' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test sends 101 requests in 60 seconds for tenant A; the 101st returns 429; tenant B's requests are unaffected; Retry-After header is present and correct

*Note: Sliding-window counter keyed by tenantId in Redis (or in-memory with ECS task-local fallback for Phase 1). Default 100 req/min per tech-arch §4.1 note (1000 req/min in tech-arch; PRD scope says 100 req/min default — use PRD; make configurable). HTTP 429 with Retry-After on breach. Log rate-limit event to audit table.*

### TASK-062: Implement Context Service HTTP API: all endpoints with RBAC enforcement and human-write guard
*(originally CL-014 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | L |
| Risk | MEDIUM |
| Depends | TASK-021, TASK-055, TASK-027, TASK-029, TASK-030, TASK-031, TASK-033, TASK-056 |
| AC refs | CL-AC001, CL-AC013 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/api' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest integration tests pass for: (a) agent JWT on POST /entries returns 403; (b) human JWT with correct role creates entry; (c) retrieve returns correct shape per AC-011; (d) all endpoints return correct error shape on invalid input.

*Note: Expose all Context Service endpoints behind the API Gateway: POST /api/v1/context/entries, GET /api/v1/context/entries/{entryId}, PATCH /api/v1/context/entries/{entryId}/certify, PATCH /api/v1/context/entries/{entryId}/retire, PATCH /api/v1/context/entries/{entryId}/injection-scan, POST /api/v1/context/retrieve, GET /api/v1/context/conflicts, PATCH /api/v1/context/conflicts/{entryId}/resolve, POST /api/v1/context/standards, PATCH /api/v1/context/standards/{standardId}/certify, GET /api/v1/context/approved-libraries. RBAC rules: all write endpoints require a human JWT (not an agent JWT); agent JWTs attempting writes return HTTP 403. Read endpoints are accessible to all authenticated principals. All writes are logged to the audit trail (Postgres). Rate limit: 200 req/min per tenant per tech-arch §7.2.*

### TASK-063: Tenant offboarding workflow: data export, destruction sequence, dual-auth, DataDeletionCertificate issuance
*(originally TA-009 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | L |
| Risk | HIGH |
| Depends | TASK-012, TASK-013, TASK-054 |
| AC refs | TA-AC007 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/application/offboarding/__tests__/offboarding-workflow' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Integration test verifies: single-auth attempt rejected; dual-auth proceeds; Neo4j database absent after completion; DataDeletionCertificate exists with correct SHA-256 hash; all API keys invalidated; idempotent re-run produces no error

*Note: FR-MT-07. Steps: (1) data export to tenant S3/GCS path in JSON/YAML; (2) Neo4j database drop; (3) pgvector partition purge; (4) Postgres session/model-call archival then delete; (5) API key invalidation; (6) IdP federation disconnect. Requires dual-auth: Platform Admin + Compliance Officer (or second Platform Admin). DataDeletionCertificate written with certificateHash (SHA-256). Tenant.offboardingStatus transitions active → offboarding-in-progress → data-exported → deleted. Must be idempotent: re-run after partial failure restarts from last completed step.*

### TASK-064: Implement context priority stack assembly for Model Router context assembly pipeline
*(originally CL-016 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-029, TASK-031 |
| AC refs | CL-AC011, CL-AC012 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/assembler' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest unit tests pass for: (a) assembly with a retired entry omits it; (b) conflicted entries appear in assemblyNotes with human-clarification instruction; (c) aggregate taint is computed as most restrictive across all entries; (d) certifiedOnly=true produces no uncertified entries.

*Note: The Model Router's context assembly pipeline (tech-arch §6.1) calls the Context Service to populate the certified-context and uncertified-context tiers of the priority stack. Implement the ContextAssembler module within the Context Service: given (agentRole, appId, tenantId, query, topK), retrieve certified entries (priority 3) then uncertified entries (priority 6), merge into an ordered array with taint metadata, return along with aggregate taint. The assembler enforces: Phase 1 = enterprise + application tiers only; project and team tiers are stubbed and return empty. conflictedWith entries are flagged in assemblyNotes with instruction text for agents. Per FR-MOD-09, FR-CTX-05.*

### TASK-065: Implement AaC impact analysis Cypher query and async trigger on AaC change events
*(originally GQ-010 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-004, TASK-022 |
| AC refs | GQ-AC011 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='graph-query-service/src/__tests__/aac-impact' && psql $DATABASE_URL -c "SELECT affected_items FROM aac_impact_analysis WHERE app_id='$TEST_APP_ID' ORDER BY computed_at DESC LIMIT 1" | jq '.'`

**Done when:** Tests verify: after simulating an AaC target-state change event, the Cypher query runs asynchronously, results (affectedReqCodes, affectedWorkItems, affectedFeatures) are stored in aac_impact_analysis Postgres table, and a Notification record of type 'aac-drift-propagation' is inserted for each affected team; query is bounded at LIMIT 500

*Note: Cypher query from tech-arch §9 DM-OQ-09 verbatim. Triggered by AaC YAML commit event (webhook on aac/** Git paths). Runs fully asynchronously — does not block the AaC write. Results paginated in UI if > 100 items. Phase 1 is advisory-only: no team is blocked. AaCImpactAnalysis Postgres table schema: {id UUID, tenantId UUID, appId UUID, elementId UUID, affectedItems JSONB, computedAt TIMESTAMP}.*

### TASK-066: Implement anti-duplication cross-check: query L1 graph and standards registry for proposed symbol or library name
*(originally GQ-011 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-035 |
| AC refs | GQ-AC009 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='graph-query-service/src/__tests__/anti-duplication' && curl -sf -X POST -H 'Content-Type: application/json' -H 'Authorization: Bearer $TEST_JWT' -d '{"proposedName":"calculateTax","appId":"$TEST_APP_ID"}' http://localhost:3004/api/v1/graph/search | jq '.results[0].qualifiedName'`

**Done when:** Tests verify: proposedName matching an existing CodeNode qualifiedName returns that node in results with filePath and startLine; proposedName matching an ApprovedLibrary packageName returns the library entry with its purpose field; no match returns empty results without error

*Note: FR-RE-06 and FR-STD-03. The anti-duplication check is a thin wrapper over the existing semantic search endpoint plus a direct qualifiedName lookup. No separate endpoint — the calling agent (MCP tool keel_find_node_by_symbol or keel_search_codebase) invokes graph search. Standards registry query runs against the Standard and ApprovedLibrary Neo4j nodes for the tenant.*

### TASK-067: Implement incremental sync orchestrator (POST /jira/sync/:tenantId)
*(originally IJ-006 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-037, TASK-038, TASK-058 |
| AC refs | IJ-AC001, IJ-AC009, IJ-AC012 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/jira-connector/sync-orchestrator.test' --no-coverage 2>&1 | tail -5 | grep -q 'PASS'`

**Done when:** SyncOrchestrator service: reads lastSyncedAt from Postgres, calls listChangedSince, runs SyncPolicyEngine per item, writes/updates WorkItem nodes and MIRRORS edges, writes sync run record to Postgres, and updates WorkItem.lastSyncedAt on success; a Jest integration test against mocked Jira and local Neo4j asserts correct WorkItem upsert, conflict detection, and audit record

### TASK-068: Implement Keel-to-Jira write-back for keel-wins fields
*(originally IJ-007 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-037, TASK-038, TASK-058 |
| AC refs | IJ-AC007, IJ-AC003 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/jira-connector/writeback-service.test' --no-coverage 2>&1 | tail -5 | grep -q 'PASS'`

**Done when:** WritebackService pushes reqCode to Jira custom field, MIRRORS-linked reqCodes to issuelinks, and formatted AC Gherkin to description via Jira REST API PUT /issue/{issueKey}; unit tests mock the Jira API and assert correct payload; a test asserts write-back is NOT attempted for ticket-wins fields

*Note: Jira custom field ID for REQ-ID is per-tenant config (IJ-OQ-01). All Jira writes are per-item with individual error handling, never bulk. Dry-run mode must be supported via env var JIRA_WRITEBACK_DRY_RUN=true.*

### TASK-069: Implement SemanticConcept certification API endpoints
*(originally L2-011 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-023, TASK-043 |
| AC refs | L2-AC009, L2-AC010, L2-AC014 |

**Verification:** `npx jest --testPathPattern='packages/graph-query/src/__tests__/l2-concept-certification-api.test.ts' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test suite passes including: a request without a valid JWT returns 401; a request with an Engineer JWT (no Team Lead role) returns 403; a valid Team Lead certify request transitions the concept to certified and creates a Provenance record

*Note: Add to the Graph Query Service (tech-arch §4.4): POST /api/v1/l2/concepts/{conceptId}/certify — validates the calling user holds at minimum the Team Lead role (FR-MT-05), transitions certificationState to certified, records certifyingUserId and certifiedAt, creates Provenance record. POST /api/v1/l2/concepts/{conceptId}/reject — same role check, transitions certificationState to rejected. PATCH /api/v1/l2/concepts/{conceptId}/edit — allows editing the concept statement before certifying; creates a new SemanticConcept version (monotonically incrementing conceptVersion field). GET /api/v1/l2/concepts?appId={uuid}&state={enum}&blast_radius={enum}&page={int} — paginated list for the code map overlay. All writes go through the API Gateway RBAC check; the REIngestionAgent has NO write access to certified states (privilege matrix data-model.md §4). Per FR-RE-13.*

### TASK-070: Wire L2 harvesting pipeline into RE Ingestion Service post-L1 write
*(originally L2-012 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-040, TASK-041, TASK-042, TASK-023, TASK-043, TASK-044, TASK-045 |
| AC refs | L2-AC001, L2-AC003, L2-AC011 |

**Verification:** `npx jest --testPathPattern='packages/re-ingestion/src/__tests__/l2-pipeline-integration.test.ts' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Integration test passes: a complete ingestion run on a fixture TypeScript repo produces L1 CodeNodes AND L2 SemanticConcept nodes in local Neo4j; an intentional L2 step failure does not prevent the IngestRun from completing with status=completed

*Note: Extend the Ingest Run Recorder in the RE Ingestion Service (tech-arch §3.1) to trigger the L2 pipeline after each successful L1 delta write. The L2 pipeline runs asynchronously (does not block the L1 ingestion run response). Pipeline sequence: (1) harvest EvidenceItems from changed files; (2) cluster and generate SemanticConcept candidates; (3) compute confidence scores; (4) run conflict detection; (5) trigger staleness propagation; (6) enqueue high-confidence concepts for back-translation. If any L2 step fails, log an advisory OTel event (keel.l2.pipeline.step_failed) and continue — L2 failures must never block L1 ingestion per the progressive availability principle (FR-RE-15). Update IngestRun record in Postgres to include l2ConceptsCreated and l2ConflictsDetected counts.*

### TASK-071: OPA sidecar integration: synchronous egress check call in Model Router before every dispatch
*(originally MR-007 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | HIGH |
| Depends | TASK-046, TASK-059 |
| AC refs | MR-AC001, MR-AC002, MR-AC017 |

**Verification:** `npm run test -- --testPathPattern='src/router/__tests__/taintEgressCheck.integration.test.ts' --verbose 2>&1 | grep -E 'cross.tenant|residency|CRITICAL|TAINT_VIOLATION'`

**Done when:** Integration test with a real OPA sidecar confirms: cross-tenant context produces TaintViolationError and a CRITICAL audit row in Postgres; allowed context proceeds to dispatch; OPA call completes in under 500ms in 99th percentile

*Note: Implement the synchronous HTTP call from Model Router service to OPA sidecar POST /v1/data/keel/taint/allow. Input payload: {assembledContext, tenantId, targetProvider, targetModel, agentRole}. On DENY: log CRITICAL audit event to Postgres (actor, tenantId, denialReason, aggregateTaint, timestamp), throw TaintViolationError, return TAINT_VIOLATION error to caller, no dispatch. OPA sidecar is a localhost sidecar container on the same Fargate task — use http://localhost:8181. Timeout: 500ms (OPA is stateless evaluator; any longer indicates a misconfiguration).*

### TASK-072: Budget enforcement gate: pre-dispatch Session read, threshold evaluation, BudgetEvent writes
*(originally MR-008 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-005, TASK-071 |
| AC refs | MR-AC003, MR-AC004, MR-AC005 |

**Verification:** `npm run test -- --testPathPattern='src/router/__tests__/budgetEnforcement.test.ts' --verbose 2>&1 | grep -E '80%|95%|exhausted|paused|warned'`

**Done when:** Unit tests confirm: 82% triggers warned+BudgetEvent(budget-warning-80)+dispatch proceeds; 96% triggers paused+BudgetEvent(budget-paused-95)+dispatch blocked; exhausted blocks immediately; totalTokensSpent incremented post-dispatch

*Note: Implement pre-dispatch budget check per tech-arch §6.3 sequence: (1) SELECT session FOR UPDATE; (2) compute percentUsed; (3) branch on exhausted/paused/warned/active; (4) write BudgetEvent on threshold crossing; (5) return appropriate result. Post-dispatch: UPDATE session.totalTokensSpent += (inputTokens + outputTokens). Session-level cap enforcement is synchronous and blocking. Tenant monthly cap is advisory-only in Phase 1 (alert at 80%, no hard enforcement). Implement human approval flow for paused state: a Platform Admin or Team Lead can call POST /router/budget/resume/{sessionId} to transition paused → active.*

### TASK-073: Model version pinning and regression suite trigger (FR-MOD-07)
*(originally MR-009 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-005, TASK-072 |
| AC refs | MR-AC006 |

**Verification:** `npm run test -- --testPathPattern='src/router/__tests__/versionPinning.test.ts' --verbose 2>&1 | grep -E 'pinned|regression|confirm'`

**Done when:** Unit tests confirm: pinnedModelVersion recorded on every ModelCall; provider version change detected on startup triggers regression suite; dispatch is held during regression window; confirmed version activates after tenant approval action

*Note: Implement Version Pin Resolver: read AgentRole.pinnedModelVersion; on first dispatch after startup, call provider healthcheck API to verify pinned version is active; if version no longer available, trigger async regression suite (load golden-prompt bank from S3 keel-opa-bundles/regression/, run each prompt against candidate new version, compare output similarity > 0.85 threshold); dispatch holds or uses previous pin until tenant confirms via UI action POST /router/model-version/confirm/{agentRoleId}. Record ModelCall.pinnedModelVersion at call time (immutable). Rollback: Platform Admin may update AgentRole.pinnedModelVersion to any version available within 30 days.*

### TASK-074: Fallback hierarchy and circuit breaker (FR-MOD-10)
*(originally MR-010 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-072, TASK-073 |
| AC refs | MR-AC007, MR-AC008 |

**Verification:** `npm run test -- --testPathPattern='src/router/__tests__/fallbackHierarchy.test.ts' --verbose 2>&1 | grep -E 'circuit|fallback|degraded|graph-diff'`

**Done when:** Unit tests confirm: 3 failures open circuit for 60s; secondary model tried on open primary circuit; all providers exhausted → DegradedResponse with fallbackReason=all-providers-unavailable; ModelCall.fallbackUsed=true written on each fallback step

*Note: Implement per-provider circuit breaker (in-process per Fargate task): track failure counts; 3 consecutive failures within 60s → OPEN; 60s later → HALF-OPEN (1 probe); probe success → CLOSE; probe failure → re-OPEN. Fallback selection: iterate AgentRole.fallbackHierarchy ordered by priority; skip OPEN circuits; on all exhausted activate lowest-priority degradationMode=graph-diff-only. Each fallback step writes to ModelCall.fallbackUsed=true and ModelCall.fallbackReason. Deterministic-only mode returns a structured DegradedResponse to the calling agent with a human-readable advisory. Surface ModelFallbackEvent on tenant dashboard via Notification table.*

### TASK-075: HumanRoleAssignment CRUD and SCIM provisioning bridge
*(originally MR-014 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-005 |
| AC refs | MR-AC014 |

**Verification:** `npm run test -- --testPathPattern='src/tenant/__tests__/humanRoleAssignment.test.ts' --verbose 2>&1 | grep -E 'grantedBy|revokedAt|SCIM'`

**Done when:** Unit tests confirm: assignment creation requires Platform Admin caller; revokedAt is set (not deleted) on revoke; SCIM group event creates correct role assignment; active assignments returned in RBAC middleware lookup; revoked assignments excluded

*Note: Implement HumanRoleAssignmentService: createAssignment (Platform Admin only), revokeAssignment (sets revokedAt), listByTenant. SCIM provisioning bridge: map enterprise IdP group names to Keel roles via a configurable TenantConfig.scimGroupMapping JSONB (e.g. {"keel-admins": "platform-admin"}). On SCIM Group member add/remove events, create/revoke HumanRoleAssignment records. Roles used for RBAC middleware are resolved from active (revokedAt IS NULL) assignments. Expose GET /admin/rbac/assignments for audit export (Platform Admin and Compliance Officer only).*

### TASK-076: Escalation ladder scheduler: advisory finding SLA clock and notification writes
*(originally MR-016 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-005, TASK-093 |
| AC refs | MR-AC011 |

**Verification:** `npm run test -- --testPathPattern='src/governance/__tests__/escalationLadder.test.ts' --verbose 2>&1 | grep -E 'notified-owner|notified-lead|escalated-governance|Notification'`

**Done when:** Unit tests with mocked time confirm: finding at openedAt - 25h transitions to notified-owner; at openedAt - 97h transitions to notified-lead; at openedAt - 169h transitions to escalated-governance; Notification record written at each transition

*Note: Implement an ECS scheduled task (cron, default every 1h) that: (1) queries advisory findings with escalationState=open and openedAt older than the tier-1 SLA (configurable per tenant, default critical=24h, high=72h); (2) transitions escalationState to notified-owner and writes a Notification record; (3) for findings at notified-owner state past the tier-2 SLA, transitions to notified-lead and writes Notification; (4) for findings at notified-lead past the tier-3 SLA, transitions to escalated-governance and writes Notification. Advisory findings are read from the drift items in the posture API response (stored in Neo4j). Notification type: bypass-escalation.*

### TASK-077: Implement GroundZeroChecklistStatus record for Keel's own repositories (FR-SCAF-01..05)
*(originally QI-025 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-009, TASK-098, TASK-142, TASK-150 |
| AC refs | QI-AC013 |

**Verification:** `psql $DATABASE_URL -c "SELECT overall_status, items::json FROM ground_zero_checklist_status WHERE app_id = (SELECT app_id FROM applications WHERE slug = 'keel-platform')" | grep complete`

**Done when:** A GroundZeroChecklistStatus Postgres record exists for the keel-platform application with applicableTrack=greenfield-new, all five items (repo, cicd, environments, iam, observability) in status=complete, and overallStatus=complete; a one-time seed script (scripts/seed-ground-zero.ts) creates this record with evidence fields populated pointing to the GitHub repo URL, ci.yml workflow URL, Terraform staging outputs, IAM role ARNs, and OTel Collector service URL

*Note: This is the dogfood validation of FR-SCAF-01..05 against Keel's own repos. provisioningApprovedBy is set to the Platform Admin who ran terraform apply for the first time. rollbackPlanGitPath points to docs/ops/rollback-runbook.md.*

### TASK-078: Implement Diff Computation Engine (GitHub API file diff)
*(originally RG-007 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-051 |
| AC refs | RG-AC013, RG-AC019, RG-AC020 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/application/diff-computation' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest tests with mocked GitHub API pass: a diff containing .ts, .py, and .rb files produces changedFiles with only .ts and .py entries; deletedFiles correctly identified; 429 response triggers retry with backoff

*Note: Implement DiffComputationEngine using GitHub API GET /repos/{owner}/{repo}/compare/{lastSha}...{headSha}. Produces: changedFiles[] and deletedFiles[]. Filter: only Tier 1 files (.ts, .tsx, .js, .mjs, .cjs, .py). Files of unsupported languages are surfaced in the coverage-gap advisory output but excluded from LSP/Tree-sitter processing. Handle rate-limit (429): exponential backoff, keep event queued, emit OTel alert if delay > 30 minutes. Also fetch file content from GitHub API for each changed file (base64 decode). File: src/re-ingestion/application/diff-computation.ts.*

### TASK-079: Implement full ingestion pipeline orchestrator with progress tracking
*(originally RG-008 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-025, TASK-052, TASK-026, TASK-078 |
| AC refs | RG-AC009, RG-AC015, RG-AC019 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/application/ingestion-orchestrator' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest integration test passes: ingest a 10-file fixture repo; after first 3 files complete, GET /api/v1/ingestion/status returns percentComplete between 20-35; after full run, all 10 files appear as CodeNodes in Neo4j; IngestRun record shows status=completed

*Note: Implement IngestionOrchestrator that wires DiffComputationEngine → (LSPAdapter || TreeSitterParser) → Normaliser → GraphDeltaWriter → IngestRunRecorder. Run LSP and Tree-sitter concurrently per file (Promise.all). Worker pool: configurable concurrency (default 4 concurrent files). Progress tracking: update IngestRun.filesProcessed after each file batch commit; compute percentComplete = filesProcessed / totalFiles * 100. Partial availability: already-written nodes are queryable immediately. Cold-start SLA: <4 hours for 1M LoC (enforced by concurrency sizing, not this task). Emit OTel span per ingestion run with phase timings and node counts. File: src/re-ingestion/application/ingestion-orchestrator.ts.*

### TASK-080: Implement secret-scrub pass at ingestion (FR-ING-08)
*(originally RG-010 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-019 |
| AC refs | RG-AC012 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/application/secret-scrub' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest tests pass: a file containing a mock AWS access key pattern (AKIA[0-9A-Z]{16}) returns scrubbed content with [REDACTED:aws-access-key:line:N] and secretsDetected=1, secretsRedacted=1 in IngestionSecretScanEvent; a clean file produces secretsDetected=0 and Application.lastSecretScanStatus='clean'

*Note: Implement SecretScrubService: (1) run regex + entropy analysis (gitleaks-compatible patterns: AWS keys, GitHub tokens, private keys, generic high-entropy strings) over file content before any embedding call; (2) redact detected values (replace with [REDACTED:<type>:<location>]); (3) write IngestionSecretScanEvent to Postgres (scanEventId, tenantId, appId, ingestRunId, secretsDetected, secretsRedacted, status, scanToolVersion); (4) update Application.lastSecretScanStatus. The scrub runs on raw file content before LSP analysis. Scrub is applied to: commit messages, test names, error strings when extracted. Use truffleHog regex patterns vendored as a dependency. File: src/re-ingestion/application/secret-scrub.ts.*

### TASK-081: Tenant onboarding workflow: five-step state machine with completion gates (TenantOnboardingStatus)
*(originally TA-008 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-012, TASK-013, TASK-054 |
| AC refs | TA-AC005, TA-AC006 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/application/onboarding/__tests__/onboarding-workflow' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Tests verify: steps cannot be skipped (step 3 blocked if step 2 pending); completedAt null until all five steps done; step 2 creates the Neo4j routing table entry; non-platform-admin POST returns 403

*Note: FR-MT-06. State machine: step1_identity → step2_dataPlane → step3_repoEnrollment → step4_standardsSeeding → step5_pilotOnboarding. Each step has a completion gate check before advancing. Step 2 triggers Neo4j database provisioning (TA-003) and pgvector partition creation. completedAt set only when all five steps are 'complete'. Platform Admin role required for all mutations. Dashboard endpoint GET /api/v1/onboarding/{tenantId}/status.*

### TASK-082: HumanRoleAssignment service: grant, revoke, and lookup with IdP SCIM sync
*(originally TA-010 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-012, TASK-053, TASK-054 |
| AC refs | TA-AC015, TA-AC002 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/application/roles/__tests__/human-role-assignment' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Tests verify: grant by non-admin rejected; grant by admin succeeds; revoke sets revokedAt; revoked role no longer returned in lookup; SCIM add/remove events create/revoke assignments correctly

*Note: FR-MT-05. CRUD for HumanRoleAssignment. grantedBy must hold platform-admin role. Revoke sets revokedAt (never deletes). SCIM provisioning: on SCIM group-member-added event, create HumanRoleAssignment for the mapped role. On SCIM group-member-removed, set revokedAt. Role lookup is (tenantId, userId, revokedAt IS NULL). A user can hold multiple roles. POST /api/v1/roles/assign; DELETE /api/v1/roles/revoke; GET /api/v1/roles/{tenantId}/{userId}.*

### TASK-083: Session management: Session entity lifecycle, budget state machine, BudgetEvent emission
*(originally TA-011 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-012, TASK-054 |
| AC refs | TA-AC010, TA-AC011 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/application/sessions/__tests__/session-budget' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Tests verify: warning at 80%, pause at 95%, hard kill at 100% with no dispatch; BudgetEvent written for each transition; concurrent budget check race condition resolved correctly by row-lock (concurrent test with 10 parallel threads)

*Note: data-model §1.9. Session created on first request requiring model dispatch. budgetState machine: active → warned (80%) → paused (95%) → exhausted (100%). BudgetEvent written before state transitions. POST /api/v1/sessions (create); GET /api/v1/sessions/{sessionId}; PATCH /api/v1/sessions/{sessionId}/approve-resume (for paused sessions). budgetCap default from tenant config. Postgres row-lock on budget check to prevent race conditions.*

### TASK-084: Trust-tier derivation job: compute Team.trustTier from bypass rate, CFR, and drift incidents
*(originally TA-012 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-012, TASK-020 |
| AC refs | TA-AC009 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/application/trust/__tests__/trust-tier-derivation' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Unit test seeds 90 days of bypass/CFR/drift samples for three teams at known values; job assigns expected tiers (new/established/trusted); Team.trustTier in Neo4j matches expected values; output MetricSample exists for each team

*Note: FR-GOV-07. Scheduled ECS task (daily). Queries MetricSample for last-30d bypass rate, change-failure rate, and drift incident count per team. Applies configurable threshold table (stored in Postgres TenantConfig) to derive new/established/trusted. Updates Team.trustTier in Neo4j. Writes a MetricSample record for the trust-tier computation event. No manual override path — tier is always data-derived.*

### TASK-085: Measurement plane: MetricSample ingestion API and lifecycle/DORA metric definitions seeding
*(originally TA-013 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-020 |
| AC refs | TA-AC014 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/application/metrics/__tests__/metric-sample-ingestion' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Tests verify: batch POST of 100 MetricSamples succeeds; invalid category returns 400; seeded Metric definitions present in Neo4j; GET /api/v1/metrics/definitions returns all seeded metrics

*Note: FR-MEAS-01/02/03. POST /api/v1/metrics/samples (write one or batch of MetricSamples). Validate metric category enum. Pre-seed standard Metric definitions for lifecycle metrics (cycle-time, gate-pass-rate, drift-incident-count) and DORA metrics (deployment-frequency, lead-time, CFR, MTTR). Metric definitions stored in Neo4j. MetricSamples stored in Postgres. Source field validates against an enum (github-actions, keel-internal, datadog etc.).*

### TASK-086: Degraded-mode cache: deterministic blocking controls from last-known-good state when services down
*(originally TA-014 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | HIGH |
| Depends | TASK-013, TASK-053 |
| AC refs | TA-AC012 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/application/degraded/__tests__/degraded-mode' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Integration test: with Neo4j connection killed, secrets-regex check still rejects a hardcoded secret; advisory endpoint returns 'Keel advisory unavailable' (not 500); engineer commit is not blocked; Notification record exists for the degradation event

*Note: FR-AVAIL-01, NFR-10. When Neo4j or Model Router health-check fails, the API Gateway and MCP Server serve cached: (1) secrets-regex patterns (in-memory, refreshed every 5 min from Postgres when healthy); (2) link-existence check results (per-app cache, TTL 15 min). All LLM advisory calls return a structured 'Keel advisory unavailable' response. Engineers are never blocked. Degradation event written to Notification table. Recovery to live state is automatic on health-check restoration.*

### TASK-087: Audit export job: SOC 2 / ISO 27001 examiner-ready JSON-Lines export to S3
*(originally TA-015 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-012, TASK-060 |
| AC refs | TA-AC013 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/application/compliance/__tests__/audit-export' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test seeds 10k audit records across all five types; export job completes under 30s for the seed set; S3 output contains exactly 10k lines; line count matches Postgres count; unauthorized role returns 403

*Note: FR-MT-04. On-demand and scheduled (monthly) export job. Exports BypassEvent, ModelCall, DeclassificationEvent, BudgetEvent, and request audit records for a tenant to S3 in JSON-Lines format. Compliance Officer or Platform Admin role required to trigger. Export job runs as an ECS scheduled task. Supports date-range filtering. Must complete within 30 minutes for up to 2 years of records. Writes a completion record to Postgres with S3 path, record count, and export timestamp.*

### TASK-088: Implement MCP tools: graph_search, graph_callgraph, graph_freshness
*(originally VS-003 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-112 |
| AC refs | VS-AC012, VS-AC013 |

**Verification:** `cd services/mcp-server && npm test -- --testPathPattern=tools/graph && echo 'graph tools tests pass'`

**Done when:** All three tool handler tests pass with mock Graph Query Service; input validation rejects malformed calls with VALIDATION_ERROR

*Note: Each tool proxies to Graph Query Service REST API using the tenantId from JWT claims. graph_search → POST /api/v1/graph/search; graph_callgraph → POST /api/v1/graph/callgraph; graph_freshness → GET /api/v1/graph/freshness/{appId}. Tool input/output schemas must match tech-arch §7.5 tool definitions exactly. Include integration tests using a mock Graph Query Service.*

### TASK-089: Implement MCP tools: graph_aac_diff and context_retrieve
*(originally VS-004 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-112 |
| AC refs | VS-AC013, VS-AC017 |

**Verification:** `cd services/mcp-server && npm test -- --testPathPattern=tools/context && npm test -- --testPathPattern=tools/aac`

**Done when:** context_retrieve always sends certifiedOnly:true regardless of caller input; both tool tests pass with mock services

*Note: graph_aac_diff → GET /api/v1/graph/aac-diff/{appId}. context_retrieve → POST /api/v1/context/retrieve with certifiedOnly: true enforced server-side (the MCP layer always sets certifiedOnly — callers cannot override this). Response shapes must match tech-arch §7.5 tool definitions.*

### TASK-090: Build typed API client module with JWT injection and typed error handling
*(originally WD-003 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-133 |
| AC refs | WD-AC002, WD-AC019 |

**Verification:** `cd services/web-ui && npx jest --testPathPattern='api-client' --coverage 2>&1 | grep -E '(PASS|FAIL|Coverage)'`

**Done when:** All six API Gateway base paths (graph, context, ingestion, posture, router, onboarding) have typed fetch wrappers; every wrapper extracts the JWT from the server-side cookie and adds it as Bearer; error shapes matching the tech-arch §7 error schema are typed and thrown as typed errors; unit tests cover 200, 4xx, and 5xx cases for at least 2 endpoints

*Note: Implement as a server-side module (lib/api-client.ts). Never expose JWT to client-side JS — all API calls go through Next.js Server Actions or Route Handlers. Type definitions for all API response shapes should be auto-generated or manually typed from tech-arch §7 schemas.*

### TASK-091: Implement staleness auto-flag scheduled job
*(originally CL-015 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-027 |
| AC refs | CL-AC016 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service/staleness-job' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest unit test with mocked date advances reviewSlaDate to past and confirms: state transitions to stale, Notification is written, re-running the job on already-stale entries produces no duplicate Notification records.

*Note: ECS scheduled task (runs daily at 03:00 UTC): Cypher query across per-tenant Neo4j databases to find ContextEntry nodes WHERE state='certified' AND reviewSlaDate < date(). For each match: SET state='stale'. Write Notification record for ownerId (type: context-conflict, payload: {entryId, reason: 'review-sla-breached', reviewSlaDate}). Emit OTel counter metric keel.context.stale_entries_flagged with tenant label. Job is idempotent (already-stale entries are not re-processed). Per FR-CTX-02.*

### TASK-092: Implement conflict resolution endpoint and audit log write
*(originally IJ-011 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-141 |
| AC refs | IJ-AC006, IJ-AC014 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/jira-connector/conflict-resolution.test' --no-coverage 2>&1 | tail -5 | grep -q 'PASS'`

**Done when:** POST /jira/conflicts/:tenantId/:workItemId/resolve accepts {field, chosenOwner: keel|jira} payload; sets WorkItem.syncState = synced, clears syncConflictFields for the resolved field, writes chosen value to the losing side, and writes a resolution audit record to Postgres with actorId, field, chosenOwner, resolvedAt; a supertest test asserts state transitions and audit write

### TASK-093: BypassEvent ledger: append-only write on break-glass override and advisory escalation
*(originally MR-013 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-005, TASK-123 |
| AC refs | MR-AC010 |

**Verification:** `npm run test -- --testPathPattern='src/governance/__tests__/bypassEvent.test.ts' --verbose && psql $DATABASE_URL -c "SELECT COUNT(*) FROM bypass_events WHERE expires_at IS NULL" | grep ' 0'`

**Done when:** Unit tests confirm: bypass with empty justification is rejected; bypass without expiresAt is rejected; valid bypass writes to Postgres before returning; expiresAt IS NULL count is 0 (all bypass events are time-bounded)

*Note: Implement BypassEventService.record(bypass: BypassEventInput): writes to bypass_events table. bypassId UUID generated server-side. actorId from JWT. justification validated non-empty. expiresAt required; blocking controls require expiresAt <= now() + 24h (configurable). controlTier derived from FR-GOV-04 blocking list membership. Bypass write must occur before the bypassed action proceeds (write-first ordering per tech-arch §11.4). POST /governance/bypass endpoint authenticated; requires team-lead role or above per FR-MT-05 approval matrix.*

### TASK-094: Provenance record creation on every ModelCall completion
*(originally MR-015 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-122 |
| AC refs | MR-AC015 |

**Verification:** `npm run test -- --testPathPattern='src/traceability/__tests__/provenance.test.ts' --verbose 2>&1 | grep -E 'Provenance|modelCallRef|contextSourceIds'`

**Done when:** Unit tests confirm: Provenance node created for every successful ModelCall; contextSourceIds and reGraphQueryIds populated; Provenance is immutable (no update method exists on the entity); broken-link query returns empty set after a full dispatch cycle

*Note: Implement ProvenanceService.record(call: ModelCall, artifact: {type, id}, contextSourceIds: UUID[], reGraphQueryIds: UUID[]): creates an immutable Provenance Neo4j node. Called by the orchestrating service after ModelCall completion and artifact persistence. contextSourceIds populated from the ContextEntry.entryId list used in context assembly. reGraphQueryIds populated from Graph Query Service call IDs logged during context assembly. reviewedBy remains null until a human reviews. Provenance node is linked to the artifact via a PRODUCED_BY edge. Broken link detection: periodic Cypher query finds artifacts with no Provenance node and surfaces as advisory.*

### TASK-095: Implement Ingest Run Recorder (Postgres write + Application metadata update)
*(originally RG-009 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `application` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-019, TASK-079 |
| AC refs | RG-AC012, RG-AC015 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/application/ingest-run-recorder' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest unit tests pass: after a successful ingestion, ingest_runs row has status=completed and nodesUpserted > 0; Application.lastIngestedSha equals the headSha from the IngestionEvent; Application.graphStalenessFlag = false

*Note: Implement IngestRunRecorder: (1) INSERT ingest_runs row at run start with status=running; (2) UPDATE ingest_runs on completion with final counts and durationMs; (3) UPDATE Application SET lastIngestedSha, lastIngestedAt, graphStalenessFlag=false; (4) emit OTel span {appId, triggeredBy, filesProcessed, durationMs}. Postgres writes use a transaction. File: src/re-ingestion/application/ingest-run-recorder.ts.*

### TASK-096: Implement back-translation test executor with OCI container isolation
*(originally L2-008 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | L |
| Risk | HIGH |
| Depends | TASK-024 |
| AC refs | L2-AC006, L2-AC007, L2-AC008 |

**Verification:** `npx jest --testPathPattern='packages/re-ingestion/src/__tests__/back-translation-executor.test.ts' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Integration test passes: a fixture characterisation test that intentionally fails sets SemanticConcept.certificationState=rejected; a passing fixture test leaves it as corroborated; a timeout fixture sets it to inferred-unverified

*Note: Spawn an isolated OCI container (using AWS ECS RunTask with a 5-minute timeout per FR-RE-16) to execute the characterisation test generated in L2-007: mount only the target repo source (fetched from GitHub API to a temp S3 prefix) and inject test secrets via ECS task parameter store injection (never hardcoded). Container image is a minimal Node.js 20 or Python 3.11 image with Jest or pytest pre-installed (stored in keel-artifacts ECR). On completion: (a) passed → SemanticConcept.verificationStatus=passed, certificationState remains corroborated, TestRun written to Postgres with triggeredBy=back-translation; (b) failed → verificationStatus=failed, certificationState=rejected, TestRun written; (c) timeout or provisioning failure → verificationStatus=environment-unavailable, certificationState=inferred-unverified. tech-arch OQ-TA-09 notes this design must be ready for Phase 2 sprint 1.*

### TASK-097: Write multi-stage Dockerfiles for all 9 services
*(originally QI-008 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | L |
| Risk | LOW |
| Depends | TASK-101, TASK-006 |
| AC refs | QI-AC009 |

**Verification:** `for svc in api-gateway web-ui re-ingestion graph-query context-service model-router git-integration jira-connector mcp-server; do docker build -t keel-$svc:test services/$svc && docker run --rm keel-$svc:test id | grep -v 'uid=0'; done && echo all-ok`

**Done when:** All 9 services have a multi-stage Dockerfile (build stage: node:20-alpine, final stage: node:20-alpine distroless or nonroot); docker run id confirms uid != 0; .dockerignore excludes node_modules, .git, .env, *.test.ts; built images are all under 300MB; base image tags are pinned to specific digest

*Note: Build stage installs devDependencies and compiles TypeScript; production stage copies only dist/ and production node_modules. OPA sidecar uses official openpolicyagent/opa image, also pinned. Python services (none in Phase 1 beyond Tree-sitter WASM) may require python:3.12-slim base.*

### TASK-098: Write Terraform ECS cluster + reusable fargate-service module for all 9 services
*(originally QI-015 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | L |
| Risk | MEDIUM |
| Depends | TASK-105, TASK-106 |
| AC refs | QI-AC004 |

**Verification:** `cd terraform/modules/fargate-service && terraform init -backend=false && terraform validate && echo ok`

**Done when:** terraform validate exits 0 for ecs-cluster module and fargate-service module; fargate-service module accepts variables: service_name, image_uri, cpu, memory, port, desired_count, min_count, max_count, environment_secrets (ARN refs), health_check_path; auto-scaling policy triggers on CPU > 70%; module is instantiated 9 times in environments/staging/main.tf and environments/production/main.tf with service-specific sizing per tech-arch §8.1

*Note: Task definitions use ECS secrets injection (valueFrom Secrets Manager ARN) — no plaintext env vars. OPA sidecar container added to each task definition that requires policy evaluation. IAM execution role grants secretsmanager:GetSecretValue for the relevant secret ARNs.*

### TASK-099: Implement OPA Rego policy: taint egress check for context entries (context-specific rules)
*(originally CL-017 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | HIGH |
| Depends | TASK-031 |
| AC refs | CL-AC012 |

**Verification:** `cd /Users/seanlew/keel && opa test infra/opa/keel/taint/ -v 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** opa test reports all Rego unit tests passing including: allow_same_tenant_internal, deny_cross_tenant, deny_confidential_unapproved_provider, deny_on_prem_to_external; zero FAIL lines in output.

*Note: Write Rego policy additions in keel/taint/taint_policy.rego that handle context-specific taint scenarios: (1) cross-tenant check already covered by base policy; (2) classification_violation: CONFIDENTIAL entries must not go to providers not in approved_providers_for_classification['CONFIDENTIAL']; (3) residency_violation: on-prem entries must not leave to external providers. Write a parallel Rego unit test file (taint_policy_test.rego) with test cases for: known-allow, cross-tenant-deny, confidential-to-unapproved-provider-deny, on-prem-to-external-deny. Policy bundle is loaded from S3 keel-opa-bundles bucket. Per FR-MOD-05, ADR-TA-002.*

### TASK-100: Seed enterprise-tier context library from ai-sdlc references/ and ARCH-STD-001
*(originally CL-018 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-062 |
| AC refs | CL-AC009 |

**Verification:** `cd /Users/seanlew/keel && npx ts-node scripts/seed-context.ts --tenant-id=test-tenant-id --dry-run 2>&1 | grep -E 'would create|already exists'`

**Done when:** Dry-run output lists at least 10 would-create entries from references/ files and 1 for ARCH-STD-001; actual run creates those entries in Neo4j as confirmed by GET /api/v1/context/entries?scope=enterprise returning count >= 10.

*Note: One-time seed script (TypeScript, runs as part of tenant onboarding Step 4 per FR-MT-06): parse all .md files in the ai-sdlc references/ directory; for each document, extract standards sections as individual ContextEntry records (contentType=standard-ref) and Standard nodes; taint each with {tenant: tenantId, scope: enterprise, classification: INTERNAL, residency: cloud}; inject them into the Context Service via the human-authenticated POST endpoints (seed script runs with a provisioned platform-admin service account); set state=draft, ownerId=platform-admin. A separate seed step creates the ARCH-STD-001 Standard node with isMachineEnforceable=false and scope=enterprise. Seed is idempotent: existing entries with matching (tenantId, title, scope) are skipped. Per FR-STD-01.*

### TASK-101: Bootstrap npm workspaces monorepo structure
*(originally QI-001 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | LOW |
| Depends | none |
| AC refs | QI-AC003 |

**Verification:** `npm install && npm run build --workspaces 2>&1 | tail -5; echo exit=$?`

**Done when:** npm install and npm run build --workspaces both exit 0; packages/shared-types, packages/neo4j-client, packages/pg-client exist and are symlinked in each service's node_modules

*Note: Root package.json defines workspaces: ['packages/*', 'services/*']. Each service package.json lists @keel/shared-types, @keel/neo4j-client, or @keel/pg-client as workspace:* dependencies. TypeScript project references (tsconfig.json references array) enable incremental compilation across the monorepo.*

### TASK-102: Write GitHub Actions ci.yml workflow (lint, typecheck, test, build, sast, sca, opa-lint, tf-validate)
*(originally QI-006 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-155, TASK-156 |
| AC refs | QI-AC001, QI-AC002 |

**Verification:** `gh workflow run ci.yml --ref main && gh run list --workflow=ci.yml --limit 1 --json conclusion | jq '.[0].conclusion'`

**Done when:** ci.yml triggers on pull_request and push to main; all 8 stages (lint, test:unit, test:integration, build, sast, sca, opa-lint, tf-validate) run in parallel where independent; workflow exits 0 on a green branch; PR merge is blocked if any stage fails; Jest coverage threshold 80% is enforced via --coverage --coverageThreshold

*Note: Uses GitHub Actions matrix strategy to run Jest per service in parallel. sast stage uses semgrep with the p/typescript and p/python rulesets. sca uses npm audit --audit-level=high. opa-lint runs opa fmt --diff and opa check on all .rego files. tf-validate runs terraform init -backend=false && terraform validate on all modules.*

### TASK-103: Write GitHub Actions deploy-staging.yml and deploy-prod.yml workflows
*(originally QI-007 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-102, TASK-007 |
| AC refs | QI-AC015 |

**Verification:** `gh workflow run deploy-staging.yml --ref main && sleep 120 && gh run list --workflow=deploy-staging.yml --limit 1 --json conclusion | jq '.[0].conclusion'`

**Done when:** deploy-staging.yml runs on merge to main and completes all 5 stages (build-push, tf-plan, tf-apply, deploy-ecs, smoke-test) successfully; deploy-prod.yml requires manual trigger and a named GitHub Environment approver; smoke tests (health checks, ingest test, semantic search, context retrieval, OPA allow+deny) all pass before deploy-staging.yml marks success

*Note: ECR image tags use the git commit SHA (not 'latest'). ECS task definition update uses the AWS CLI ecs update-service with force-new-deployment. Smoke test script is a separate npm script in packages/smoke-tests.*

### TASK-104: Configure OTel Collector Fargate service and Dynatrace OTLP forwarding
*(originally QI-012 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-150, TASK-010 |
| AC refs | QI-AC006 |

**Verification:** `aws ecs describe-services --cluster keel-staging --services keel-otel-collector --query 'services[0].status' | grep ACTIVE`

**Done when:** OTel Collector ECS Fargate service is running; collector config (otel-collector-config.yaml) defines OTLP receiver on 4317, a batch processor, and Dynatrace exporter with the keel/dynatrace/api-token secret; at least one trace from the smoke test is visible in Dynatrace within 2 minutes of deploy

*Note: OTel Collector image: otel/opentelemetry-collector-contrib pinned to specific version. Collector config in S3; loaded at startup. IAM role grants collector read access to keel/dynatrace/api-token from Secrets Manager.*

### TASK-105: Write Terraform networking module (VPC, subnets, NAT GW, security groups)
*(originally QI-013 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | LOW |
| Depends | none |
| AC refs | QI-AC004 |

**Verification:** `cd terraform/modules/networking && terraform init -backend=false && terraform validate && echo ok`

**Done when:** terraform validate exits 0; module outputs VPC ID, public subnet IDs (x2 AZs), private subnet IDs (x2 AZs), NAT Gateway ID; security groups created: alb-sg (inbound 443 from 0.0.0.0/0), api-gateway-sg (inbound from alb-sg only), neo4j-sg (inbound from re-ingestion-sg and graph-query-sg only), rds-sg (inbound from all ECS task SGs only)

*Note: CIDR: VPC 10.0.0.0/16, public subnets 10.0.1.0/24 + 10.0.2.0/24, private subnets 10.0.10.0/24 + 10.0.11.0/24. VPC Flow Logs enabled to keel-logs S3 bucket.*

### TASK-106: Write Terraform ALB + WAF module
*(originally QI-014 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-105 |
| AC refs | QI-AC004 |

**Verification:** `cd terraform/modules/alb && terraform init -backend=false && terraform validate && echo ok`

**Done when:** terraform validate exits 0; module provisions ALB with HTTPS listener on port 443, ACM certificate, WAF v2 WebACL with AWS-AWSManagedRulesCommonRuleSet and rate limit rule (1000 req/min per IP), and Route 53 A record; HTTP→HTTPS redirect rule on port 80

*Note: TLS 1.3 only (ELBSecurityPolicy-TLS13-1-2-2021-06). WAF also includes AWS-AWSManagedRulesSQLiRuleSet and AWS-AWSManagedRulesKnownBadInputsRuleSet.*

### TASK-107: Write Terraform IAM roles, ECR repositories, S3 buckets, and Secrets Manager stubs
*(originally QI-018 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-105 |
| AC refs | QI-AC004, QI-AC014 |

**Verification:** `cd terraform/modules/iam && terraform init -backend=false && terraform validate && cd ../s3 && terraform validate && cd ../secrets && terraform validate && echo ok`

**Done when:** terraform validate exits 0 for iam, s3, and secrets modules; IAM task execution roles follow least-privilege (each service role grants only the specific Secrets Manager ARNs it needs); ECR repositories exist for all 9 services; S3 buckets exist: keel-artifacts, keel-opa-bundles, keel-logs (all private, versioning enabled, SSE-S3 encryption); Secrets Manager secret ARN stubs are created (values set manually post-deploy per §8.4)

*Note: IAM boundary: no service IAM role has iam:*, s3:*, or ec2:* permissions. The secrets module creates placeholder secrets with dummy values; actual values are set via aws secretsmanager put-secret-value in the deployment runbook — never via Terraform.*

### TASK-108: Implement GitHub webhook receiver HTTP handler (Git Integration Layer)
*(originally RG-011 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-079 |
| AC refs | RG-AC001, RG-AC002, RG-AC019 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/git-integration/infrastructure/webhook-handler' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest tests pass: valid HMAC returns 202 and emits IngestionEvent; invalid HMAC returns 401 with no event emitted; duplicate {appId, headSha} is dropped without creating a second IngestRun

*Note: Implement Express route POST /git/webhook. Validate X-Hub-Signature-256 HMAC using the per-Application webhookSecret (fetched from AWS Secrets Manager by ARN). Extract {repoUrl, headSha, pusher, commits[]} from GitHub push event payload. Resolve Application record by repoUrl. Reject invalid signatures with HTTP 401 + WARN audit log (source IP, timestamp, raw header). On success: emit IngestionEvent to in-process queue, return HTTP 202. Deduplication: drop duplicate {appId, headSha} if already queued. File: src/git-integration/infrastructure/webhook-handler.ts.*

### TASK-109: Implement polling scheduler with staleness detection (FR-RE-18)
*(originally RG-012 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-108 |
| AC refs | RG-AC003, RG-AC004, RG-AC010 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/git-integration/infrastructure/polling-scheduler' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest tests with fake timers pass: scheduler detects SHA drift and emits IngestionEvent with triggeredBy='poll'; an Application with lastIngestedAt > 8h ago has graphStalenessFlag set to true and a Notification inserted; deduplication prevents double-emission when webhook and poll fire for the same SHA

*Note: Implement PollingScheduler using node-cron (default 6h, configurable via env var POLLING_INTERVAL_HOURS). For each enrolled Application: call GitHub API GET /repos/{owner}/{repo}/commits/{defaultBranch} to get latest SHA; compare vs Application.lastIngestedSha; if different, emit IngestionEvent {triggeredBy: 'poll'}. After each scheduler run, staleness detection: for any Application where now() - lastIngestedAt > 1 working day (pause outside 09:00-18:00 tenant timezone, configurable via Application.timezone field or default UTC): set graphStalenessFlag=true, insert Notification {type: 'graph-stale'}. File: src/git-integration/infrastructure/polling-scheduler.ts.*

### TASK-110: OIDC tenant configuration: per-tenant IdP federation config schema and Keycloak dev stub
*(originally TA-018 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-012, TASK-053 |
| AC refs | TA-AC001, TA-AC005 |

**Verification:** `cd /Users/seanlew/keel && docker compose up -d keycloak && npx jest --testPathPattern='src/infrastructure/oidc/__tests__/oidc-config' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test obtains a JWT from local Keycloak; API Gateway middleware validates it and extracts tenantId and role; role maps correctly from configured SCIM group; invalid issuer JWT rejected 401

*Note: OQ-TA-03 from tech-arch §12. Postgres table tenant_oidc_config (tenantId, issuerUrl, jwksUri, clientId, groupRoleMappings JSONB, createdAt). Keycloak container in docker-compose for local dev and staging (tech-arch §8.3 confirms dev OIDC stub). groupRoleMappings maps SCIM group names to Keel roles. Validated at onboarding step 1 completion. Migration script seeds default Keycloak realm for development.*

### TASK-111: Scaffold MCP Server service (services/mcp-server)
*(originally VS-001 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | LOW |
| Depends | none |
| AC refs | VS-AC011, VS-AC012 |

**Verification:** `cd services/mcp-server && npm run build && npm test -- --testPathPattern=health && curl -s http://localhost:3100/health | grep '"status":"ok"'`

**Done when:** npm run build exits 0, jest health test passes, and curl returns {status:'ok'}

*Note: Node.js 20 LTS + TypeScript + Express. Initialise package.json with npm, tsconfig.json (strict), jest config. Include health endpoint GET /health returning {status:'ok'}. Wire up stdio transport using @modelcontextprotocol/sdk. No business logic in this task — scaffold and connectivity only.*

### TASK-112: Implement MCP Server authentication middleware (Bearer JWT validation via API Gateway)
*(originally VS-002 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-111 |
| AC refs | VS-AC011 |

**Verification:** `cd services/mcp-server && npm test -- --testPathPattern=auth && curl -s -X POST http://localhost:3100/mcp -H 'Content-Type: application/json' -d '{"method":"tools/call","params":{"name":"graph_search"}}' | grep 'UNAUTHORIZED'`

**Done when:** Auth middleware unit tests pass and unauthenticated call returns UNAUTHORIZED error without touching any downstream service

*Note: All MCP tool calls require a valid Bearer JWT issued by the API Gateway. Middleware reads Authorization header, validates JWT against the API Gateway JWKS endpoint (KEEL_JWKS_URL env var), extracts tenantId and agentRole claims. Returns UNAUTHORIZED MCP error on failure. No downstream calls are made if auth fails.*

### TASK-113: Scaffold VS Code extension package (extensions/keel-vscode)
*(originally VS-006 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | M |
| Risk | LOW |
| Depends | none |
| AC refs | VS-AC001, VS-AC002, VS-AC013, VS-AC014 |

**Verification:** `cd extensions/keel-vscode && npm install && npm run compile && npx vsce package --no-dependencies 2>&1 | grep 'keel-vscode-'`

**Done when:** npm run compile exits 0 and vsce package produces a .vsix file without errors

*Note: Use vsce scaffold. package.json: publisher keel-internal, engines.vscode >=1.85.0, activationEvents [onStartupFinished]. TypeScript strict mode. Jest for unit tests. Contribute commands: keel.whatCallsThis, keel.findExistingUtil, keel.viewOnCodeMap, keel.grillMe. Register keelMcpUrl, keelApiToken (password type), driftDebounceMs (default 1500), antiDupDebounceMs (default 2000), appId, docsUrl settings in contributes.configuration.*

### TASK-114: Define Graph Query Service TypeScript project skeleton with Express router, health endpoint, and Jest config
*(originally GQ-001 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | S |
| Risk | LOW |
| Depends | none |
| AC refs | — |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='packages/graph-query-service' --passWithNoTests && curl -sf http://localhost:3004/health | jq '.status'`

**Done when:** Jest runs without error and /health returns {status:'ok'} from the running service

*Note: ECS Fargate service shell. Port 3004. Uses Node.js 20 LTS + TypeScript + Express. Includes OTel middleware stub and structured JSON logger. docker-compose entry for local dev with local Neo4j + Postgres.*

### TASK-115: Implement sync scheduler (cron, per-tenant, 5-minute default)
*(originally IJ-009 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-141 |
| AC refs | IJ-AC001 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/jira-connector/sync-scheduler.test' --no-coverage 2>&1 | tail -5 | grep -q 'PASS'`

**Done when:** A node-cron job fires every 5 minutes and calls POST /jira/sync/:tenantId for each active tenant with a Jira connector configured; scheduler is enabled only when JIRA_SYNC_ENABLED=true env var is set; a Jest test using sinon fake timers asserts the scheduler fires the correct tenantIds on the 5-minute tick

*Note: Phase 1 in-process cron (node-cron). Default interval 5 minutes matches conflict detection window. Phase 2 can migrate to SQS/EventBridge.*

### TASK-116: Configure local development docker-compose stack with all dependencies
*(originally QI-027 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-097, TASK-009, TASK-010 |
| AC refs | QI-AC005 |

**Verification:** `docker-compose up -d && sleep 20 && curl -s http://localhost:3000/health | jq '.status' | grep ok`

**Done when:** docker-compose up -d starts: Neo4j single node, Postgres 15 with pgvector, OTel Collector (stdout exporter for dev), Keycloak (dev OIDC stub); all services start without error; npm run db:migrate:up && npm run neo4j:migrate:up run successfully against docker-compose services; developer README documents the one-command local setup

*Note: docker-compose.yml uses named volumes for data persistence between restarts. .env.example provided with all required env vars; .env is gitignored globally per secrets rules. Keycloak pre-configured with a keel-dev realm, test users, and client credentials via realm-export.json.*

### TASK-117: MCP Server Dockerfile, ECS task definition, and local docker-compose entry
*(originally VS-005 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `infrastructure` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-088, TASK-089 |
| AC refs | VS-AC011, VS-AC012 |

**Verification:** `docker build -t keel-mcp-server ./services/mcp-server && docker run --rm -e KEEL_JWKS_URL=stub keel-mcp-server node -e 'console.log("ok")' | grep ok`

**Done when:** Docker image builds without error and container starts without crash when required env vars are set

*Note: Multi-stage Dockerfile (build → distroless Node.js 20). ECS Fargate task definition: 512 CPU / 1024 MB memory, secrets injected from AWS Secrets Manager (KEEL_API_GATEWAY_URL, KEEL_JWKS_URL). Add to local docker-compose.yml on port 3100. ALB routing: /mcp path prefix routes to this service.*

### TASK-118: Implement interactive code map page with D3/react-force-graph renderer and filter controls
*(originally WD-006 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | L |
| Risk | HIGH |
| Depends | TASK-090, TASK-147 |
| AC refs | WD-AC003, WD-AC004, WD-AC019 |

**Verification:** `cd services/web-ui && npx jest --testPathPattern='code-map' 2>&1 | grep -E '(PASS|FAIL)' && npx playwright test tests/code-map.spec.ts --reporter=list 2>&1 | tail -10`

**Done when:** The /apps/[appId]/map route renders a force-directed graph; L1 CodeNodes are blue circles, L2 SemanticConcept nodes are amber circles with a confidence badge; filter controls (L1-only, L1+L2, confidence tier slider, certification state dropdown) correctly hide/show node sets; clicking a node triggers the inspection panel; graph renders up to 2000 nodes without browser freeze on a MacBook Pro M-series at 60 fps (measured via Lighthouse performance audit)

*Note: Use react-force-graph (wraps D3 force simulation) for the graph renderer. Load graph data via POST /api/v1/graph/callgraph and GET /api/v1/graph/nodes/{nodeId}. For initial page load fetch top-level module nodes first then lazy-load edges. Note tech-arch OQ-TA-08: the code map UX spec was deferred to the plan phase — this task depends on the UX spec being available. Progressive loading per FR-RE-15: show ingestion progress bar when currentRun exists in /api/v1/ingestion/status/{appId}.*

### TASK-119: Expose Graph Query Service endpoints through the API Gateway RBAC layer with tenantId header injection and rate limiting
*(originally GQ-014 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-160 |
| AC refs | GQ-AC012, GQ-AC015 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='api-gateway/src/__tests__/graph-routes' && curl -sf -H 'Authorization: Bearer $VALID_JWT' http://localhost:3000/api/v1/graph/freshness/$TEST_APP_ID | jq '.appId' && curl -o /dev/null -w '%{http_code}' -H 'Authorization: Bearer $CROSS_TENANT_JWT' http://localhost:3000/api/v1/graph/nodes/$TEST_NODE_ID`

**Done when:** API Gateway forwards X-Tenant-Id and X-Actor-Id headers to the Graph Query Service; a cross-tenant JWT on a node owned by another tenant returns HTTP 403 before the Graph Query Service is called; rate limit of 300 req/min per tenant returns HTTP 429 after the threshold

*Note: All five Graph Query Service paths registered in API Gateway route table. OPA privilege check: VerificationAgent and BuildAgent have read access; only OrchestratorAgent and authenticated human roles may call aac-diff. Rate limit: 300 req/min per tenant per tech-arch §7.1. Headers injected: X-Tenant-Id (from JWT tenantId claim), X-Actor-Id (from JWT sub claim), X-Request-Id (new UUID per request).*

### TASK-120: Add conflict inbox and traceability broken-link panel to web UI posture dashboard
*(originally IJ-012 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-141, TASK-039, TASK-092 |
| AC refs | IJ-AC006, IJ-AC010, IJ-AC011 |

**Verification:** `cd /Users/seanlew/keel && npx playwright test --grep 'conflict-inbox|traceability-posture' 2>&1 | tail -10 | grep -q 'passed'`

**Done when:** Web UI advisory posture dashboard renders a conflict inbox table (WorkItems with syncState = conflict, per-field diff, resolve button) and a traceability posture section (broken-link advisory items from GET /api/v1/posture/drift/:appId filtered to type traceability-broken-link); both sections visible to platform-admin and team-lead roles; a Playwright smoke test asserts both sections render with fixture data

### TASK-121: Add L2 concept list and certification state to Graph Query Service API and MCP server
*(originally L2-013 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-069, TASK-070 |
| AC refs | L2-AC009, L2-AC015 |

**Verification:** `npx jest --testPathPattern='packages/mcp-server/src/__tests__/keel-list-semantic-concepts.test.ts' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test passes: the MCP tool returns a list of SemanticConcept records for a fixture appId with citedCodeSpans populated; rejected concepts are excluded from the default response

*Note: Add a keel_list_semantic_concepts MCP tool to the MCP Server (tech-arch §7.5) exposing: query by appId + certificationState + blast_radius + conceptType; returns conceptId, name, statement, certificationState, confidence, evidenceItemCount, verificationStatus, citedCodeSpans (array of {filePath, startLine, endLine}). This enables the VS Code extension to surface L2 concepts inline and the Web UI to render them on the code map overlay. The tool must filter out rejected concepts from the default response (they are available via explicit filter). Add a matching REST endpoint GET /api/v1/l2/concepts/{conceptId} for single-concept deep-link from the Web UI. Per FR-RE-13: 'evidence and code spans are inline'.*

### TASK-122: Model Router dispatch endpoint: POST /router/dispatch with full pipeline integration
*(originally MR-011 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-049, TASK-059, TASK-071, TASK-072, TASK-073, TASK-074 |
| AC refs | MR-AC001, MR-AC003, MR-AC009, MR-AC015 |

**Verification:** `npm run test -- --testPathPattern='src/router/__tests__/dispatch.integration.test.ts' --verbose && curl -s -o /dev/null -w '%{http_code}' -X POST http://localhost:3000/router/dispatch -H 'Content-Type: application/json' -d '{"agentRole":"BuildAgent","promptPayload":{"messages":[]},"sessionId":"test","tenantId":"test"}' | grep -E '^(200|401|403|429)'`

**Done when:** Integration test confirms full pipeline executes in sequence; a valid authenticated request with non-tainted context produces a 200 with a ModelCall record in Postgres; an unauthenticated request returns 401; a taint-violation returns TAINT_VIOLATION error with CRITICAL audit event

*Note: Wire the full dispatch pipeline: (1) load AgentRole config; (2) assemble context via Priority Stack Loader; (3) aggregate taint; (4) OPA taint egress check; (5) budget gate; (6) version pin resolve; (7) dispatch via provider SDK (Anthropic SDK for Phase 1); (8) on error invoke circuit breaker and fallback; (9) write ModelCall record; (10) increment Session.totalTokensSpent; (11) post-dispatch injection sanitisation on response (strip known adversarial delimiter patterns). Request body: {agentRole, promptPayload, sessionId, tenantId}. Auth: Bearer JWT validated by API Gateway; tenantId extracted from JWT claims.*

### TASK-123: API Gateway RBAC middleware: AgentRole privilege check via OPA privilege policy
*(originally MR-012 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | HIGH |
| Depends | TASK-047 |
| AC refs | MR-AC013 |

**Verification:** `npm run test -- --testPathPattern='src/api-gateway/__tests__/rbac.middleware.test.ts' --verbose 2>&1 | grep -E 'VerificationAgent|forbidden|CRITICAL|privilege'`

**Done when:** Middleware test confirms: VerificationAgent attempting any write operation receives 403 and a CRITICAL audit event; BuildAgent write to its allowed scope succeeds; all-agents ContextLibrary write returns 403

*Note: Implement Express middleware in the API Gateway that: (1) extracts agentRole claim from validated JWT; (2) determines requested resource scope and operation from the route; (3) calls OPA sidecar POST /v1/data/keel/privilege/allow; (4) on DENY: write CRITICAL privilege violation audit event to Postgres and return 403 FORBIDDEN. Must run on every API route that mutates state. Capability object pattern: at agent instantiation time, the agent receives a typed capability object whose methods only expose permitted operations — it cannot call out-of-scope endpoints even if its JWT allows it.*

### TASK-124: Implement Prometheus /metrics endpoint per service with keel_* metric families
*(originally QI-011 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-150 |
| AC refs | QI-AC010 |

**Verification:** `curl -s http://localhost:3002/metrics | grep -E '^keel_ingestion_runs_total|^keel_graph_nodes_upserted_total|^keel_ingestion_duration_seconds'`

**Done when:** RE Ingestion Service exposes keel_ingestion_runs_total{status,tenantId,appId}, keel_ingestion_files_processed_total, keel_ingestion_duration_seconds (histogram); Graph Query Service exposes keel_graph_query_duration_seconds, keel_graph_nodes_upserted_total, keel_graph_edges_upserted_total; Context Service exposes keel_context_retrieval_duration_seconds, keel_context_truncation_total; Model Router exposes keel_router_dispatch_total{provider,model,fallback_used}, keel_router_budget_events_total{event_type}; all endpoints return valid Prometheus text format (curl exits 0, promtool check metrics exits 0)

*Note: Use prom-client npm package. Register metrics in a shared metrics registry factory in packages/shared-types. Metrics are exposed on a separate port (default 9090) not behind auth to allow Prometheus scraping without JWT.*

### TASK-125: Add zod input validation middleware to all external service endpoints
*(originally QI-024 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-050 |
| AC refs | QI-AC003 |

**Verification:** `curl -s -X POST http://localhost:3000/api/v1/graph/search -H 'Content-Type: application/json' -d '{"query":"","appId":"not-a-uuid"}' | jq '.error.code' | grep VALIDATION_ERROR`

**Done when:** Every external-facing endpoint in api-gateway, context-service, graph-query-service, re-ingestion-service, and mcp-server has a zod schema for request body and query params; invalid requests return HTTP 400 with {error:{code:'VALIDATION_ERROR', message, requestId, tenantId}}; Jest tests cover at least 3 invalid input cases per endpoint; zod version is pinned in shared-types to avoid drift

*Note: Validation middleware is a shared Express middleware in packages/shared-types/middleware. helmet.js added to all Express apps for security headers (X-Content-Type-Options, HSTS, etc.). CORS allow-list configured from ALLOWED_ORIGINS env var.*

### TASK-126: Implement repo enrolment API endpoint (POST /api/v1/ingestion/enrol)
*(originally RG-013 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-108, TASK-109 |
| AC refs | RG-AC011 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/delivery/enrol-handler' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest integration test passes: POST /api/v1/ingestion/enrol returns 201 with appId and webhookEndpoint; Application node exists in Neo4j; TenantOnboardingStatus.step3_repoEnrollment = 'in-progress'; webhook secret is NOT in the response body or Neo4j; an IngestionEvent is queued

*Note: Implement EnrolmentService and POST /api/v1/ingestion/enrol route. Steps: (1) validate request body (tenantId, repoUrl, defaultBranch, languages, webhookSecret); (2) create Application entity in Neo4j with languageTiers populated from the languages field; (3) store webhookSecret in AWS Secrets Manager, record only the ARN; (4) register GitHub webhook on the repo via GitHub App API (POST /repos/{owner}/{repo}/hooks); (5) advance TenantOnboardingStatus.step3_repoEnrollment to 'in-progress', increment enrolledRepoCount; (6) queue initial cold-start IngestionEvent; (7) return {appId, webhookEndpoint, status: 'enrolled', estimatedInitialIngestDurationMinutes}. Required role: platform-admin. File: src/re-ingestion/delivery/enrol-handler.ts.*

### TASK-127: Portfolio dashboard API: aggregate lifecycle, DORA, and cost-per-feature metrics endpoint
*(originally TA-016 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-085, TASK-020 |
| AC refs | TA-AC014 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/delivery/dashboard/__tests__/portfolio-api' --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Test seeds MetricSamples for 20 apps and 10 metrics; API response includes all apps; p95 response time under 500ms; team-lead role returns 403; data freshness field present in response

*Note: FR-MEAS-03. GET /api/v1/dashboard/portfolio?tenantId=&period=30d. Aggregates MetricSample records for all configured metric categories. Returns per-app, per-team breakdown. Requires platform-admin, architecture-lead, or product-owner role. Data freshness: last MetricSample timestamp surfaced in response. Response must complete under 500ms for up to 50 apps and 10 metrics each.*

### TASK-128: Implement extension activate/deactivate lifecycle, MCP client connection, and status bar item
*(originally VS-007 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-113 |
| AC refs | VS-AC001, VS-AC002, VS-AC008, VS-AC016 |

**Verification:** `cd extensions/keel-vscode && npm test -- --testPathPattern=lifecycle && echo 'lifecycle tests pass'`

**Done when:** Unit tests cover: (a) missing config shows warning, (b) successful connect sets statusBar text to include 'Connected', (c) disconnect triggers retry loop, (d) deactivate disposes subscriptions

*Note: activate() reads keelMcpUrl and keelApiToken from workspace config. If either is unset, show warning notification with 'Configure Settings' button and set statusBar to 'Keel: Not Configured'. Otherwise initiate MCP connection (stdio transport for local; HTTP+SSE for remote). Status bar cycles: Connecting → Connected | Disconnected. deactivate() disposes all disposables. Implement exponential backoff reconnect (1s/2s/4s/8s/60s cap) on disconnect. Use @modelcontextprotocol/sdk client.*

### TASK-129: Implement inline drift advisory (onDidSaveTextDocument → DiagnosticCollection)
*(originally VS-008 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-128 |
| AC refs | VS-AC003, VS-AC004, VS-AC016 |

**Verification:** `cd extensions/keel-vscode && npm test -- --testPathPattern=drift && echo 'drift tests pass'`

**Done when:** Unit tests verify: (a) save triggers debounced call, (b) drift items produce Warning diagnostics with source 'Keel', (c) no drift items clears the collection, (d) disconnected state clears diagnostics without error, (e) save is never blocked

*Note: Subscribe to onDidSaveTextDocument. Filter to files within the configured appId's enrolled paths (.ts, .js, .py only). Debounce with driftDebounceMs. Call MCP graph_aac_diff tool. Map each driftItem to a vscode.Diagnostic(Warning, 'Keel: {driftType} — {description}', range line 0). Set source to 'Keel'. Register a code action that opens the browser to the code map URL with affectedNodeId query param. Clear diagnostics when Keel is disconnected. Never block the save event.*

### TASK-130: Implement anti-duplication warning (onDidChangeTextDocument → Information diagnostic)
*(originally VS-009 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-128 |
| AC refs | VS-AC005 |

**Verification:** `cd extensions/keel-vscode && npm test -- --testPathPattern=antidup && echo 'anti-dup tests pass'`

**Done when:** Tests verify: (a) new function name triggers debounced graph_search, (b) high-score result produces Information diagnostic, (c) low-score / empty result produces no diagnostic, (d) debounce prevents call on every keystroke

*Note: Subscribe to onDidChangeTextDocument. Debounce with antiDupDebounceMs. Parse the active document for new function/class declarations using a simple regex heuristic (not full Tree-sitter — extension is read-only client). Extract the name and call graph_search MCP tool with the name as query. If any result has score >= 0.80, render an Information diagnostic at the declaration line: 'Keel: Similar utility exists — {qualifiedName} at {filePath}'. Use a separate DiagnosticCollection from drift to avoid interference.*

### TASK-131: Implement keel.whatCallsThis, keel.findExistingUtil, and keel.viewOnCodeMap commands
*(originally VS-010 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-128 |
| AC refs | VS-AC006, VS-AC007, VS-AC008 |

**Verification:** `cd extensions/keel-vscode && npm test -- --testPathPattern=commands && echo 'command tests pass'`

**Done when:** Unit tests for each command pass: Quick Pick populated from mock MCP response, file opening triggered on selection, browser open triggered for viewOnCodeMap, 'Symbol not found in Keel graph' shown when graph returns empty

*Note: whatCallsThis: resolve symbol at cursor position via VS Code executeDocumentSymbolProvider, extract qualifiedName, call graph_callgraph (direction:incoming, maxDepth:5), show Quick Pick with '{callerQualifiedName} — {filePath}:{startLine}', open file on selection. findExistingUtil: show InputBox for query text, call graph_search, show Quick Pick of results, open file on selection. viewOnCodeMap: resolve symbol nodeId via graph_search with qualifiedName, open browser to {keelDashboardUrl}/code-map?nodeId={nodeId}. Register as editor/context menu items where applicable.*

### TASK-132: Scaffold Next.js 14 App Router project with TypeScript strict and Tailwind CSS
*(originally WD-001 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | LOW |
| Depends | none |
| AC refs | WD-AC002, WD-AC018 |

**Verification:** `cd services/web-ui && npm run build 2>&1 | tail -5 && npx tsc --noEmit 2>&1 | grep -c error || echo 'typecheck clean'`

**Done when:** Running `npm run build` from the web-ui package root exits 0 with zero TypeScript errors (tsc --noEmit), the App Router directory structure exists at app/, and Tailwind CSS processes at least one utility class without error

*Note: Use `create-next-app` with --typescript --tailwind --app flags. Pin Next.js to 14.x. Enable strict: true, noUncheckedIndexedAccess: true, exactOptionalPropertyTypes: true in tsconfig.json. Package manager: npm.*

### TASK-133: Implement OIDC authentication middleware with httpOnly JWT cookie and auto-refresh
*(originally WD-002 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-132, TASK-012 |
| AC refs | WD-AC002, WD-AC017 |

**Verification:** `cd services/web-ui && npx jest --testPathPattern='auth' --coverage 2>&1 | grep -E '(PASS|FAIL|Tests:)'`

**Done when:** Visiting any non-public route without a valid cookie redirects to the OIDC login URL; a valid cookie allows access; a cookie within 60 seconds of expiry is silently refreshed; all three behaviours pass Jest integration tests

*Note: Implement as Next.js middleware.ts. Store access token and refresh token in separate httpOnly, Secure, SameSite=Strict cookies. Use the jose library for JWT verification. Dev environment uses Keycloak OIDC stub per tech-arch §8.3. Cross-reference TA domain for IdP federation spec.*

### TASK-134: Build dashboard home page with enrolled repos list, freshness badges, and DORA strip
*(originally WD-005 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-090, TASK-147 |
| AC refs | WD-AC001, WD-AC009, WD-AC016, WD-AC020 |

**Verification:** `cd services/web-ui && npx jest --testPathPattern='dashboard/home' 2>&1 | grep -E '(PASS|FAIL)' && curl -sf http://localhost:3000/dashboard -H 'Cookie: keel_token=TEST_JWT' | grep -q 'freshness'`

**Done when:** The /dashboard route renders a repo card for each enrolled Application with lastIngestedAt, graphStalenessFlag badge (green/red), active drift count, and posture label; a DORA strip renders lead_time, deploy_frequency, change_failure_rate, and MTTR from MetricSample data or '--' placeholders; a CVE posture placeholder card is visible with 'Available in Phase 2' text

*Note: Data fetched server-side in the page Server Component: GET /api/v1/graph/freshness/{appId} per repo, GET /api/v1/posture/drift/{appId} for posture summary, MetricSample query for DORA. Suspend each card independently so one slow API does not block the whole page (use React Suspense with per-card skeleton fallbacks).*

### TASK-135: Build node inspection panel with evidence display and IDE deep-link
*(originally WD-007 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-118 |
| AC refs | WD-AC005, WD-AC006 |

**Verification:** `cd services/web-ui && npx jest --testPathPattern='inspection-panel' 2>&1 | grep -E '(PASS|FAIL)'`

**Done when:** Clicking an L1 node opens the panel with all fields from the GET /api/v1/graph/nodes/{nodeId} response; clicking an L2 node shows conceptType, statement, certificationState, confidence, and evidence items each with an evidenceType label and a citation link; a 'Open in IDE' button constructs a vscode://file/... URI from filePath+startLine and is rendered as an anchor tag

### TASK-136: Implement L2 certification panel with Confirm/Reject/Edit actions and optimistic UI
*(originally WD-008 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-135 |
| AC refs | WD-AC007 |

**Verification:** `cd services/web-ui && npx jest --testPathPattern='certification-panel' --coverage 2>&1 | grep -E '(PASS|FAIL|Coverage)'`

**Done when:** Confirm sets certificationState to certified optimistically; Reject sets it to rejected; Edit opens an editable statement field that submits a PATCH; if the API call fails within 5 seconds, the UI rolls back to the previous certificationState and shows an error toast; all three actions are tested with mocked API success and failure responses

*Note: Only users with Staff Engineer or Architecture Lead role (derived from JWT claims) see the Confirm/Reject/Edit buttons. Use React useOptimistic for the optimistic state update. PATCH endpoint is to the Graph Query Service via API Gateway — confirm the exact endpoint path with the L2-Thin-Slice domain team.*

### TASK-137: Implement advisory posture dashboard page with drift list, bypass ledger, and secret scan cards
*(originally WD-010 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-090, TASK-147 |
| AC refs | WD-AC008, WD-AC009, WD-AC015 |

**Verification:** `cd services/web-ui && npx jest --testPathPattern='posture-dashboard' 2>&1 | grep -E '(PASS|FAIL)'`

**Done when:** The /apps/[appId]/posture route renders: (1) a drift items table with driftType, severity badge, description, affectedElementId, and escalationState columns; (2) a bypass ledger summary card with BypassEvent counts grouped by riskLevel; (3) a secret scan status card with lastSecretScanStatus and lastSecretScanAt; (4) graph staleness badge; all columns are sortable client-side

*Note: Data sources: GET /api/v1/posture/drift/{appId}, GET /api/v1/posture/security/{appId}, GET /api/v1/graph/freshness/{appId}, and a bypass ledger endpoint (confirm with Tenant-Auth-Ops domain). Severity colours: critical=red-600, high=orange-500, medium=yellow-500, low=grey-400 using Tailwind classes.*

### TASK-138: Build context library browser with scope grouping, conflict highlights, and entry creation form
*(originally WD-011 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-090, TASK-147 |
| AC refs | WD-AC010, WD-AC011 |

**Verification:** `cd services/web-ui && npx jest --testPathPattern='context-library' --coverage 2>&1 | grep -E '(PASS|FAIL|Coverage)'`

**Done when:** The /context route renders entries grouped by scope (enterprise first, then application); each entry card shows title, state badge, certifiedBy, certifiedAt; conflicted entries have a yellow warning banner with conflicting entry IDs; the Create Entry form validates body length client-side and shows a terse warning when body exceeds 500 tokens before submitting; successful creation adds the entry to the list without a full page reload

*Note: API calls: GET /api/v1/context/conflicts for conflicts, POST /api/v1/context/entries for creation, GET /api/v1/context/entries for listing. Only users with Product Owner or Platform Admin role see the Create Entry button. Token count estimate: use a client-side token counter (gpt-tokenizer npm package, which implements cl100k_base) to provide the 500-token warning per FR-CTX-04.*

### TASK-139: Implement tenant onboarding wizard with 5-step progress and repo enrollment step
*(originally WD-012 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-090, TASK-147 |
| AC refs | WD-AC012, WD-AC013 |

**Verification:** `cd services/web-ui && npx jest --testPathPattern='onboarding-wizard' 2>&1 | grep -E '(PASS|FAIL)'`

**Done when:** The /onboarding route renders a five-step wizard; current step and completion state are read from TenantOnboardingStatus (via a new GET /api/v1/onboarding/status endpoint); the Next button is disabled when a step's completion gate is unmet; step 3 renders a repo URL input that calls POST /api/v1/ingestion/enrol on submit and displays the returned webhookEndpoint; wizard completion shows a success screen

*Note: Steps map to FR-MT-06: (1) Identity & Access, (2) Data Plane Provisioning, (3) Repository Enrollment, (4) Standards & Context Seeding, (5) Pilot Onboarding. Gate logic: step N is complete when TenantOnboardingStatus.step{N}_ field equals 'complete'. Only Platform Admin role can access this route — enforce in middleware.*

### TASK-140: Implement global error boundary, loading skeletons, and empty-state components
*(originally WD-014 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-134, TASK-118, TASK-137, TASK-138 |
| AC refs | WD-AC019 |

**Verification:** `cd services/web-ui && npx jest --testPathPattern='error|skeleton|empty' 2>&1 | grep -E '(PASS|FAIL)' && npx playwright test tests/error-states.spec.ts 2>&1 | tail -5`

**Done when:** Every data-fetching page has a Suspense boundary with a skeleton loader; every API error produces an error.tsx boundary rendering a human-readable message and Retry button; empty states (no repos enrolled, no drift items, no context entries) each render a distinct empty-state illustration and descriptive copy; zero unhandled promise rejections in Playwright e2e runs

*Note: Use Next.js 14 error.tsx and loading.tsx conventions per App Router. Each route segment gets its own error.tsx so one failing API does not blank the entire page.*

### TASK-141: Expose sync and conflict HTTP endpoints in Jira Connector service
*(originally IJ-008 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-067 |
| AC refs | IJ-AC006, IJ-AC009 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/jira-connector/jira-connector.routes.test' --no-coverage 2>&1 | tail -5 | grep -q 'PASS'`

**Done when:** Express router exposes POST /jira/sync/:tenantId (internal only, requires platform-admin JWT claim) and GET /jira/conflicts/:tenantId; supertest integration tests assert 401 without auth and correct JSON response shape with auth

### TASK-142: Implement /health endpoint (liveness + readiness) in each service
*(originally QI-009 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-101 |
| AC refs | QI-AC007 |

**Verification:** `for port in 3000 3001 3002 3003 3004 3005 3006 3007 3008; do curl -s http://localhost:$port/health | jq '.status' | grep ok; done`

**Done when:** All 9 services return HTTP 200 with JSON body {status:'ok', liveness:true, readiness:true, service:<name>, version:<git-sha>} from GET /health; readiness probe returns readiness:false when a required dependency (Neo4j or Postgres) is unreachable; Jest tests verify both states

*Note: Readiness checks: api-gateway pings Postgres; re-ingestion pings Neo4j; context-service pings pgvector; model-router pings OPA sidecar. Liveness always returns true if the process is alive. Version is injected as BUILD_SHA env var at Docker build time.*

### TASK-143: Implement ingestion status and graph freshness read APIs
*(originally RG-014 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-095 |
| AC refs | RG-AC009, RG-AC010 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/(re-ingestion|graph-query)/delivery/(status|freshness)-handler' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest tests pass: GET /api/v1/ingestion/status returns percentComplete correctly during an in-progress run; GET /api/v1/graph/freshness returns graphStalenessFlag=true for a stale app and false for a fresh one; 401 returned when JWT is missing

*Note: Implement two Express routes: (1) GET /api/v1/ingestion/status/{appId} — reads IngestRun records from Postgres, returns currentRun and lastCompletedRun with percentComplete, filesProcessed, totalFiles, estimatedCompletionAt; (2) GET /api/v1/graph/freshness/{appId} — reads Application.lastIngestedSha, lastIngestedAt, graphStalenessFlag from Postgres; also fetches headSha from GitHub API to compute staleDurationMinutes. Auth: Bearer JWT, tenant scoped. Files: src/re-ingestion/delivery/status-handler.ts, src/graph-query/delivery/freshness-handler.ts.*

### TASK-144: Implement language tier badge and coverage-gap advisory
*(originally RG-015 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-078, TASK-126 |
| AC refs | RG-AC013 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/application/coverage-gap' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest test passes: a repo with 8 .ts files and 2 .rb files produces coverageGapPercent=20 and unsupportedFileCount=2 in IngestRun; GET /api/v1/posture/drift/{appId} returns a driftItem with driftType='coverage-gap'

*Note: In the Diff Computation Engine, after filtering Tier-1 files, collect unsupported-language files (Tier 3/4 based on file extension mapping). Store as a coverage_gap_report JSONB on the IngestRun record: {unsupportedFiles: [{filePath, language, tier}], unsupportedFileCount, totalFileCount, coverageGapPercent}. Expose via GET /api/v1/posture/drift/{appId} as a driftItem with driftType: 'coverage-gap' if coverageGapPercent > 0. Also expose language tier per CodeNode on graph API responses (languageTier field already in CodeNode schema). File: src/re-ingestion/application/coverage-gap.ts.*

### TASK-145: Implement keel.grillMe placeholder panel (Phase 2 stub)
*(originally VS-011 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-113 |
| AC refs | VS-AC009 |

**Verification:** `cd extensions/keel-vscode && npm test -- --testPathPattern=grillme && echo 'grill-me stub test pass'`

**Done when:** Test verifies webview panel HTML contains the Phase 2 message and the docsUrl link; command is registered and callable without error

*Note: Register keel.grillMe command. On invoke, create a vscode.WebviewPanel with HTML content: heading 'Grill-Me', paragraph 'Grill-Me engine is available in Phase 2.', and an anchor tag linking to the docsUrl setting. No MCP calls. No external HTTP requests. Panel is retained (retainContextWhenHidden: false).*

### TASK-146: Package .vsix and add download endpoint to web dashboard
*(originally VS-012 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-128, TASK-129, TASK-130, TASK-131, TASK-145 |
| AC refs | VS-AC015 |

**Verification:** `gh workflow run vsce-package.yml && gh run list --workflow=vsce-package.yml --limit=1 | grep completed && aws s3 ls s3://keel-artifacts/vsix/ | grep keel-vscode`

**Done when:** CI produces a .vsix artifact in S3 and the API Gateway download endpoint returns a valid pre-signed URL that allows download of the file

*Note: Add a GitHub Actions job (vsce-package.yml) that runs on push to main: runs npm run compile, then npx vsce package --no-dependencies, uploads the resulting .vsix as a GitHub Actions artifact and to the S3 keel-artifacts bucket under vsix/keel-vscode-{version}.vsix. Add a GET /api/v1/downloads/vscode-extension endpoint to the API Gateway that returns a pre-signed S3 URL valid for 1 hour. Web dashboard Downloads page links to this endpoint.*

### TASK-147: Implement shared layout with navigation shell, tenant header, and notification badge
*(originally WD-004 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-133 |
| AC refs | WD-AC018 |

**Verification:** `cd services/web-ui && npx jest --testPathPattern='layout' 2>&1 | grep -E '(PASS|FAIL)' && npx axe-core --exit services/web-ui/tests/layout.axe.json 2>&1 | tail -3`

**Done when:** All authenticated pages render inside the shared layout with a left sidebar (links to: Home, Code Map, Advisory Posture, Context Library, Onboarding), a tenant name in the header drawn from the JWT claims, and a notification badge count; axe-core reports zero critical violations on the layout shell

*Note: Navigation items map to routes: /dashboard, /apps/[appId]/map, /apps/[appId]/posture, /context, /onboarding. Notification badge count reads from GET /api/v1/notifications (or Notification Postgres table via a Route Handler). Keep the layout a React Server Component for SSR performance.*

### TASK-148: Build semantic search widget integrated into code map page
*(originally WD-009 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-118 |
| AC refs | WD-AC014 |

**Verification:** `cd services/web-ui && npx playwright test tests/semantic-search.spec.ts --reporter=list 2>&1 | tail -5`

**Done when:** Typing a query and pressing Enter dispatches POST /api/v1/graph/search; results appear in a result list within 2 seconds (measured in Playwright e2e test against a staging environment with a seeded graph); clicking a result selects and centres the node on the force graph; empty results show a 'No matches found' message

### TASK-149: Add FeatureCostEstimate placeholder page and CVE posture placeholder card
*(originally WD-013 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `delivery` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-147 |
| AC refs | WD-AC020 |

**Verification:** `cd services/web-ui && npx jest --testPathPattern='placeholder' --coverage 2>&1 | grep -E '(PASS|FAIL)'`

**Done when:** The /apps/[appId]/cost route renders a card with the exact text 'Feature Cost Estimation — Available in Phase 2' and no API calls to non-existent endpoints; the dashboard home renders a CVE posture card stub with the same pattern; both are tested with a snapshot test

### TASK-150: Instrument all services with OpenTelemetry (pino structured logging + OTel spans)
*(originally QI-010 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `crosscutting` |
| Effort | L |
| Risk | MEDIUM |
| Depends | TASK-101, TASK-006 |
| AC refs | QI-AC006, QI-AC016 |

**Verification:** `docker-compose up -d && curl -s http://localhost:3000/api/v1/graph/search -d '{"query":"test","appId":"00000000-0000-0000-0000-000000000001","topK":1}' && docker logs keel-api-gateway 2>&1 | jq 'select(.traceId != null)' | head -3`

**Done when:** Every HTTP request to any service produces at minimum 1 pino log line with JSON fields {traceId, spanId, tenantId, service, level, message, durationMs}; OTel SDK is initialised before any other code in each service; Neo4j query spans and LSP adapter call spans appear as child spans of the HTTP request span in local OTLP output

*Note: Use @opentelemetry/sdk-node with auto-instrumentation for Express, plus manual spans for Neo4j queries (wrap neo4j-driver Session.run) and LSP adapter calls. pino configured with @opentelemetry/pino-transport to inject traceId/spanId automatically. tenantId added to OTel resource attributes per request via context propagation.*

### TASK-151: OPA Rego policies: privilege validation rules, blocking-list enforcement policy bundle
*(originally TA-017 · Tenant-Auth-Ops)*

| Field | Value |
|---|---|
| Layer | `crosscutting` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-054 |
| AC refs | TA-AC002, TA-AC015 |

**Verification:** `cd /Users/seanlew/keel && opa test src/policies/ -v 2>&1 | grep -E 'PASS|FAIL|pass|fail'`

**Done when:** opa test reports 100% pass on all Rego test files; opa check reports no syntax errors; platform-admin allow case, team-lead deny case, and revoked-role deny case all assert correctly

*Note: FR-GOV-01, FR-GOV-08. Rego package keel.privilege. Rules: allow_route (role ∈ required_roles for the route), deny_if_revoked (revokedAt non-null), blocking_list_check (hardcoded-secret detector, cross-tenant-taint check from tech-arch §6.2). Bundle stored in S3 keel-opa-bundles. OPA sidecar loaded at ECS task startup. opa lint + opa check in CI (tech-arch §8.5). Tests use OPA's built-in test framework (rego test files).*

### TASK-152: Accessibility audit and remediation pass for all Phase 1 pages
*(originally WD-015 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `crosscutting` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-134, TASK-118, TASK-137, TASK-138, TASK-139 |
| AC refs | WD-AC018 |

**Verification:** `cd services/web-ui && npx playwright test tests/accessibility.spec.ts --reporter=list 2>&1 | grep -E '(violations|PASS|FAIL)'`

**Done when:** axe-core automated scan via Playwright reports zero critical or serious WCAG 2.1 AA violations on all six page routes (/dashboard, /apps/[appId]/map, /apps/[appId]/posture, /context, /onboarding, /apps/[appId]/cost); all interactive elements have visible focus rings; force graph has a keyboard-navigable node list as an accessible alternative to the canvas

*Note: Use @axe-core/playwright for automated checks. Document any intentional axe rule suppressions with a comment citing the justification. The force graph canvas is inherently inaccessible — provide an accessible data table as an alternative view (toggle between graph and table view).*

### TASK-153: Add OTel instrumentation spans to all Graph Query Service endpoints with tenantId, appId, and queryDurationMs attributes
*(originally GQ-012 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `crosscutting` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-034, TASK-035, TASK-036, TASK-022, TASK-057 |
| AC refs | GQ-AC010 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='graph-query-service/src/__tests__/telemetry' && curl -sf http://localhost:3004/api/v1/graph/nodes/$TEST_NODE_ID && curl -sf http://localhost:4318/v1/traces | jq '.resourceSpans[0].scopeSpans[0].spans[0].attributes'`

**Done when:** OTel collector (local) receives a span for each Graph Query Service endpoint call containing tenantId, appId, endpoint, and durationMs attributes; error spans include error.type attribute

*Note: Uses @opentelemetry/sdk-node. Span names: keel.graph.node-lookup, keel.graph.semantic-search, keel.graph.callgraph, keel.graph.aac-diff, keel.graph.freshness. Traces forwarded to OTel collector on port 4318 in local dev; to ECS OTel sidecar in staging/prod.*

### TASK-154: Add OTel instrumentation and jira_sync_runs Postgres audit table
*(originally IJ-013 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `crosscutting` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-067, TASK-092 |
| AC refs | IJ-AC009, IJ-AC007 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/jira-connector/sync-audit.test' --no-coverage 2>&1 | tail -5 | grep -q 'PASS'`

**Done when:** Every sync run writes one row to jira_sync_runs Postgres table (runId, tenantId, triggeredAt, itemsProcessed, itemsSynced, itemsConflicted, itemsErrored, durationMs); OTel spans emitted for sync start/end with tenant and item counts as attributes; a Jest test asserts the audit row is written with correct counts for a mock run containing 2 synced and 1 conflicted item

### TASK-155: Configure ESLint, Prettier, TypeScript strict mode across all workspaces
*(originally QI-004 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `crosscutting` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-101 |
| AC refs | QI-AC001 |

**Verification:** `npx eslint . --max-warnings 0 && npx tsc --build --noEmit && echo ok`

**Done when:** eslint . --max-warnings 0 exits 0 for all workspace packages and services; tsconfig.json has strict:true, noImplicitAny:true, noUncheckedIndexedAccess:true; prettier --check . exits 0

*Note: Shared eslint config at root (eslint.config.mjs) extended by each workspace. Prettier config at root. TypeScript path aliases configured in root tsconfig.json for clean @keel/* imports.*

### TASK-156: Install and configure husky pre-commit hooks (commitlint, eslint, gitleaks, prettier)
*(originally QI-005 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `crosscutting` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-155 |
| AC refs | QI-AC008 |

**Verification:** `cd /tmp && git clone <repo> keel-hook-test && cd keel-hook-test && git commit --allow-empty -m 'bad message' 2>&1 | grep -i 'commitlint'`

**Done when:** git commit with a non-Conventional-Commits message is rejected by commitlint; git commit with a staged file containing the pattern 'AKIA' (AWS key prefix) is rejected by gitleaks; git commit with an eslint violation in a staged .ts file is rejected; .husky/ directory contains pre-commit and commit-msg hooks

*Note: husky v9+ with lint-staged for staged-file-only linting (avoids full repo lint on every commit). commitlint uses @commitlint/config-conventional. gitleaks installed via npm postinstall script or pre-committed binary.*

### TASK-157: Add gitleaks secrets scan and npm audit to CI pipeline
*(originally QI-021 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `crosscutting` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-102 |
| AC refs | QI-AC002 |

**Verification:** `gh workflow run ci.yml --ref main && gh run view --log 2>&1 | grep -E 'gitleaks|npm audit'`

**Done when:** ci.yml includes a secrets-scan job that runs gitleaks detect --source . --config .gitleaks.toml and exits non-zero on any finding; ci.yml sca job runs npm audit --audit-level=high for all workspace packages and exits non-zero if any high or critical CVE is found; both jobs are required status checks in the branch protection rule

*Note: .gitleaks.toml allowlists test fixture files and known false positives. npm audit uses --workspaces flag to check all packages. Python safety check (safety check -r requirements.txt) runs if any Python files are changed.*

### TASK-158: Add OTel instrumentation to the RE Ingestion Service
*(originally RG-017 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `crosscutting` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-079, TASK-095 |
| AC refs | RG-AC012 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/crosscutting/telemetry' --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** Jest unit test confirms spans are emitted with correct attributes for a mock ingestion run; a local docker-compose run against the OTel collector shows the keel.re.ingestion.run span in the collector output

*Note: Add OpenTelemetry tracing spans to: (1) each ingestion pipeline phase (diff computation, LSP analysis, Tree-sitter parsing, normalisation, graph delta write, ingest run record); (2) webhook handler (span for HMAC validation, queue emit); (3) polling scheduler (span per enrolled app). Span attributes: appId, tenantId, triggeredBy, filesProcessed, nodesUpserted, durationMs. Use @opentelemetry/sdk-node. Configure exporter to OTel Collector endpoint (env var OTEL_EXPORTER_OTLP_ENDPOINT). File: src/re-ingestion/crosscutting/telemetry.ts.*

### TASK-159: Add OTel instrumentation for page render times and API call latencies
*(originally WD-016 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `crosscutting` |
| Effort | S |
| Risk | LOW |
| Depends | TASK-134, TASK-118 |
| AC refs | — |

**Verification:** `cd services/web-ui && curl -sf http://staging.keel.io/dashboard -H 'Cookie: keel_token=$STAGING_JWT' && sleep 3 && curl -sf http://otel-collector:4318/api/v1/traces | jq '.resourceSpans | length'`

**Done when:** Next.js OTel SDK is configured; traces are emitted for each page Server Component render and each API client call with span attributes: tenantId, route, apiEndpoint, statusCode, durationMs; OTel Collector receives at least one trace when hitting the /dashboard route in a staging environment smoke test

*Note: Use @vercel/otel or @opentelemetry/sdk-node with the Next.js instrumentation.ts entry point. Follow tech-arch §8.3: staging sends to OTel Collector → Dynatrace. No PII in span attributes — use tenantId (UUID), not user email.*

### TASK-160: Write integration test suite for Graph Query Service covering all five endpoints against a seeded local Neo4j + pgvector dataset
*(originally GQ-013 · Graph Query Service & Architecture-as-Code Drift)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | L |
| Risk | MEDIUM |
| Depends | TASK-034, TASK-035, TASK-036, TASK-022, TASK-057, TASK-066 |
| AC refs | GQ-AC001, GQ-AC002, GQ-AC003, GQ-AC004, GQ-AC005, GQ-AC006, GQ-AC007, GQ-AC008, GQ-AC009, GQ-AC013, GQ-AC014, GQ-AC015 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='graph-query-service/src/__tests__/integration' --runInBand --forceExit 2>&1 | tail -5`

**Done when:** All integration tests pass (exit code 0); test suite covers: node lookup (hit + miss + cross-tenant), semantic search (ranking, filters, retiredAt exclusion), call-graph BFS (depth cap, cycle, incoming+outgoing), AaC diff (violation detected, no AaC=clean, transitional not flagged as target violation), freshness (stale + fresh), anti-duplication (match + no-match); coverage >= 80% on service layer

*Note: Test data seeded from a fixture loader that creates: 2 tenants (isolation test), 1 app per tenant, 20 CodeNodes with CALLS/DEPENDS_ON edges, 1 cycle, 1 AaC target YAML, 1 AaC violation in L1. Fixtures use docker-compose local Neo4j + Postgres. Tests use supertest against the running Express app.*

### TASK-161: Write Jest integration test suite for the full RE pipeline end-to-end
*(originally RG-016 · RE-Graph-L1 — Reverse-Engineering Deterministic Gr)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | L |
| Risk | MEDIUM |
| Depends | TASK-126, TASK-143, TASK-144 |
| AC refs | RG-AC001, RG-AC005, RG-AC008, RG-AC009, RG-AC012, RG-AC013, RG-AC015, RG-AC017, RG-AC018 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='src/re-ingestion/test/integration/pipeline' --runInBand --verbose 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** All 8 integration test cases pass against the local docker-compose stack with zero test failures; test run completes in under 5 minutes

*Note: Create a full integration test suite using a fixture repository (the Keel codebase itself or a dedicated test fixture). Tests must cover: (1) cold-start ingest produces queryable CodeNodes before 100% completion; (2) incremental re-ingest on a second commit only re-processes changed files; (3) MERGE idempotency — same symbol ingested twice produces one node; (4) deleted file soft-deletes nodes and edges; (5) webhook HMAC rejection; (6) secret scrub redacts a planted secret; (7) coverage-gap advisory for unsupported language files; (8) GraphStale flag set after staleness threshold. Use docker-compose local stack (Neo4j + Postgres). File: src/re-ingestion/test/integration/pipeline.test.ts.*

### TASK-162: Write integration and end-to-end test suite for all dashboard pages
*(originally WD-017 · Web-Dashboard)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | L |
| Risk | MEDIUM |
| Depends | TASK-134, TASK-118, TASK-135, TASK-136, TASK-148, TASK-137, TASK-138, TASK-139, TASK-149, TASK-152 |
| AC refs | WD-AC001, WD-AC002, WD-AC003, WD-AC004, WD-AC005, WD-AC006, WD-AC007, WD-AC008, WD-AC009, WD-AC010, WD-AC011, WD-AC012, WD-AC013, WD-AC014, WD-AC015, WD-AC016, WD-AC017, WD-AC018, WD-AC019, WD-AC020 |

**Verification:** `cd services/web-ui && npx jest --coverage --passWithNoTests 2>&1 | grep 'All files' && npx playwright test --reporter=list 2>&1 | grep -E '(passed|failed)'`

**Done when:** Jest unit/integration coverage is ≥ 80% for all non-graph-renderer modules; Playwright e2e suite covers: authenticated load of all 6 routes, unauthenticated redirect, optimistic L2 certification confirm + rollback, semantic search result selection, onboarding wizard step 3 repo enrol, and the context library 500-token warning; all tests pass in CI (npx jest and npx playwright test exit 0)

*Note: Playwright tests run against the full docker-compose local stack (Next.js + API Gateway stub + Keycloak). Use MSW (Mock Service Worker) for Jest API mocking. The force graph renderer component is excluded from coverage because it is a third-party canvas library — mark with /* istanbul ignore next */ on the wrapper.*

### TASK-163: Write integration test suite: Context Service end-to-end happy and failure paths
*(originally CL-019 · Context-Library)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-062, TASK-091, TASK-064, TASK-099 |
| AC refs | CL-AC001, CL-AC002, CL-AC003, CL-AC004, CL-AC005, CL-AC006, CL-AC007, CL-AC008, CL-AC009, CL-AC010, CL-AC011, CL-AC012, CL-AC013, CL-AC014, CL-AC015, CL-AC016, CL-AC017, CL-AC018 |

**Verification:** `cd /Users/seanlew/keel && npx jest --testPathPattern='context-service' --coverage --coverageThreshold='{"global":{"lines":80}}' 2>&1 | tail -5`

**Done when:** All context-service Jest tests pass with coverage >= 80% lines; zero FAIL lines; coverage report shows context-service/ covered at threshold.

*Note: Jest integration tests using a local Docker stack (docker-compose with Neo4j single node + Postgres + pgvector). Test scenarios: (1) full lifecycle: create -> injection scan clean -> review -> certify -> retrieve returns certified entry -> retire -> retrieve returns empty; (2) terse-policy warning path; (3) quarantine path: inject adversarial body -> confirm quarantine-pending -> human clear -> re-embed -> retrieve returns entry; (4) conflict detection: two certified contradicting entries -> both flagged -> conflict resolution retires one; (5) agent JWT write attempt -> 403; (6) stale-flag job: past reviewSlaDate -> state=stale; (7) embedding governance: stale-model vector downweighted. Target: 100% pass against all AC-refs in this domain.*

### TASK-164: End-to-end integration test: sync, conflict, resolve, traceability query
*(originally IJ-014 · Integrations-Jira — Jira Integration, Traceability)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-067, TASK-068, TASK-115, TASK-039, TASK-092, TASK-154 |
| AC refs | IJ-AC001, IJ-AC005, IJ-AC008, IJ-AC009, IJ-AC010, IJ-AC014 |

**Verification:** `cd /Users/seanlew/keel && docker compose up -d neo4j postgres && npx jest --testPathPattern='src/jira-connector/e2e.integration.test' --no-coverage --runInBand 2>&1 | tail -10 | grep -q 'PASS'`

**Done when:** A Jest integration test suite against docker-compose (local Neo4j and Postgres) exercises: (1) POST /jira/sync creates WorkItems and MIRRORS edges; (2) a simulated conflict sets syncState=conflict; (3) POST resolve clears the conflict and writes to both sides; (4) the traceability checker flags a missing WorkItem link as advisory; (5) the audit table contains one row per sync run; all assertions pass

*Note: Use a local Express stub as a test-doubles Jira server to avoid real Jira dependency in CI. docker-compose local environment per tech-arch section 8.3 environment matrix.*

### TASK-165: Write end-to-end integration test for full L2 pipeline on Keel codebase
*(originally L2-014 · Reverse-Engineering — Thin L2 Semantic Overlay)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-070, TASK-121 |
| AC refs | L2-AC001, L2-AC003, L2-AC013, L2-AC014 |

**Verification:** `npx jest --testPathPattern='packages/re-ingestion/src/__tests__/l2-e2e-keel-codebase.test.ts' --testTimeout=120000 --no-coverage 2>&1 | grep -E 'PASS|FAIL'`

**Done when:** E2E test suite passes without any namespace violation assertions failing and l2ConceptsCreated > 0 for the test ingestion run

*Note: Exercise the complete pipeline against the Keel codebase itself (dogfood, per PRD Q2 resolution). Use the test fixtures under packages/re-ingestion/fixtures/keel-sample/ (a snapshot of 50 representative files). Assertions: at least one EvidenceItem per evidence type is created; at least one SemanticConcept with certificationState=corroborated exists; the L1/L2 namespace invariant holds (no node has both an L1_ and L2_ label); no ConflictEvent with resolutionState=open exists for concepts whose cited CodeNodes exist in the L1 graph with matching structure. Also verify the Ingest Run Recorder l2ConceptsCreated field is > 0.*

### TASK-166: OPA bundle CI pipeline and smoke tests for known-allow and known-deny cases
*(originally MR-017 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-046, TASK-047, TASK-048 |
| AC refs | MR-AC012, MR-AC018 |

**Verification:** `cd opa && opa fmt --diff policies/ && opa check policies/ && opa test policies/ --coverage | tail -5`

**Done when:** CI stage passes on every PR; opa fmt reports no diffs; opa check reports no errors; opa test reports 0 failures and > 90% rule coverage; staging smoke test confirms at least 3 known-allow and 3 known-deny cases in each policy namespace

*Note: Add opa-lint CI stage to .github/workflows/ci.yml: opa fmt --diff (fail on format diff) + opa check on all .rego files + opa test with coverage. Add a deploy-staging smoke test for OPA: POST known-allow input to /v1/data/keel/taint/allow → assert allow=true; POST known cross-tenant input → assert allow=false with denial_reason=cross_tenant_context_violation; POST known privilege violation → assert privilege/allow=false. Smoke test runs as part of deploy-staging.yml after ECS task replacement. Known inputs and expected outputs stored as JSON fixtures in opa/test-fixtures/.*

### TASK-167: Model Router end-to-end integration test suite
*(originally MR-018 · Model-Router-Governance)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-122, TASK-123, TASK-093, TASK-094, TASK-076, TASK-166 |
| AC refs | MR-AC001, MR-AC003, MR-AC007, MR-AC008, MR-AC010, MR-AC013, MR-AC015 |

**Verification:** `npm run test:integration -- --testPathPattern='src/router/__tests__/e2e.integration.test.ts' --verbose 2>&1 | grep -E 'PASS|FAIL' | grep -v FAIL`

**Done when:** All 7 integration test cases pass; no FAIL lines in output; test suite completes in under 3 minutes in CI

*Note: Write an integration test suite that spins up docker-compose (API Gateway + Model Router + OPA sidecar + Postgres + Neo4j) and exercises the full dispatch pipeline. Test cases must cover: (1) successful dispatch → ModelCall written, Provenance created, Session.totalTokensSpent incremented; (2) cross-tenant context → TaintViolationError + CRITICAL audit event + no ModelCall dispatch; (3) budget exhausted → BudgetExceeded + no dispatch; (4) primary provider timeout → fallback to secondary + ModelCall.fallbackUsed=true; (5) all providers down → DegradedResponse + fallbackReason=all-providers-unavailable; (6) VerificationAgent write attempt → 403 + CRITICAL audit event; (7) bypass event recorded before bypassed action. Use Wiremock/nock to simulate provider responses.*

### TASK-168: Add OWASP ZAP baseline scan to deploy-staging.yml
*(originally QI-022 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-103, TASK-098 |
| AC refs | QI-AC012 |

**Verification:** `docker run --rm zaproxy/zap-stable zap-baseline.py -t https://staging.keel.io -l WARN -r zap-report.html; echo exit=$?`

**Done when:** deploy-staging.yml includes a zap-scan job after the smoke-test stage; ZAP runs zap-baseline.py against the staging ALB endpoint; the job fails if any FAIL-level alert is found; WARN-level alerts are logged to CI output as an artifact but do not block deployment; a .zap/rules.tsv file suppresses known false positives (e.g. X-Frame-Options on API endpoints)

### TASK-169: Add Redocly OpenAPI lint to CI and generate OpenAPI spec from code
*(originally QI-023 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-102 |
| AC refs | QI-AC011 |

**Verification:** `npx @redocly/cli lint openapi/keel-api.yaml --format=checkstyle 2>&1 | grep -c 'error' | grep '^0$'`

**Done when:** openapi/keel-api.yaml exists covering all Phase 1 endpoints from tech-arch §7 (graph search, node lookup, callgraph, aac-diff, freshness, context retrieve, context conflicts, ingestion enrol, ingestion trigger, ingestion status, posture drift, posture security); npx @redocly/cli lint exits 0; ci.yml openapi-lint job runs redocly lint and blocks merge on errors; each Express route has a JSDoc @openapi annotation that ts-to-openapi or tsoa reads to auto-generate spec stubs

*Note: Use tsoa or @asteasolutions/zod-to-openapi to generate spec stubs from existing Zod request schemas. Manual curation fills in descriptions and examples. Redocly config (.redocly.yaml) enables all linting rules except those conflicting with internal API style.*

### TASK-170: Write k6 performance test baseline script for RE ingestion pipeline
*(originally QI-026 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-103, TASK-098 |
| AC refs | QI-AC015 |

**Verification:** `k6 run tests/performance/ingestion-baseline.js --env BASE_URL=https://staging.keel.io 2>&1 | grep -E 'http_req_duration|checks'`

**Done when:** tests/performance/ingestion-baseline.js runs 100 concurrent virtual users each sending a GitHub push webhook event to POST /git/webhook; k6 exits 0; output shows ≥95% of requests complete within 2s; p99 latency is logged as a baseline metric to CI artifact; the test explicitly does NOT enforce SLO pass/fail (baseline only — full SLO is FUTURE-WORK S1 per PRD §14)

*Note: k6 script uses the GitHub push webhook payload schema from tech-arch §3.1. HMAC signature is generated by the test script using the test webhook secret. Results exported as k6 JSON summary for trend tracking. Test runs against staging only (never production).*

### TASK-171: Write integration test suite covering CI smoke tests (health, ingest, search, context, OPA)
*(originally QI-028 · Testing, Observability, Infrastructure & DevOps)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | M |
| Risk | LOW |
| Depends | TASK-142, TASK-009, TASK-010, TASK-116 |
| AC refs | QI-AC015, QI-AC007 |

**Verification:** `npm run test:integration --workspace=packages/smoke-tests 2>&1 | tail -10`

**Done when:** packages/smoke-tests Jest test suite passes against the local docker-compose stack covering: all 9 /health endpoints return 200; POST /api/v1/ingestion/enrol succeeds and returns an appId; POST /git/webhook with a valid HMAC-signed payload queues an ingestion event; POST /api/v1/graph/search returns ≥0 results; POST /api/v1/context/retrieve returns ≥0 results; OPA taint allow decision returns {allow:true} for a valid same-tenant request; OPA taint deny decision returns {allow:false} for a cross-tenant request

### TASK-172: MCP Server and extension integration tests against staging stack
*(originally VS-013 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | M |
| Risk | MEDIUM |
| Depends | TASK-088, TASK-089, TASK-117, TASK-128, TASK-129, TASK-130, TASK-131 |
| AC refs | VS-AC011, VS-AC012, VS-AC013, VS-AC017 |

**Verification:** `KEEL_STAGING_URL=$STAGING_URL KEEL_STAGING_TOKEN=$STAGING_TOKEN npm test --prefix services/mcp-server -- --testPathPattern=integration --forceExit`

**Done when:** All 5 integration test cases pass against the staging stack; test run exits 0

*Note: Jest integration test suite (services/mcp-server/test/integration/) that spins up the MCP server against the staging API Gateway URL. Tests: (1) graph_search returns results for a known symbol in the Keel codebase graph, (2) graph_callgraph returns callers for a known function nodeId, (3) graph_aac_diff returns posture field, (4) context_retrieve with certifiedOnly returns only certified entries, (5) unauthenticated call returns UNAUTHORIZED. Requires KEEL_STAGING_URL and KEEL_STAGING_TOKEN env vars set in CI.*

### TASK-173: Extension E2E smoke test with @vscode/test-electron
*(originally VS-014 · VSCode-MCP)*

| Field | Value |
|---|---|
| Layer | `test` |
| Effort | M |
| Risk | HIGH |
| Depends | TASK-128, TASK-129, TASK-130, TASK-131, TASK-146 |
| AC refs | VS-AC001, VS-AC003, VS-AC007, VS-AC009 |

**Verification:** `cd extensions/keel-vscode && npm run test:e2e 2>&1 | tail -5 | grep -E '(passing|0 failing)'`

**Done when:** All E2E test scenarios pass in CI; no test leaves the status bar in an error state

*Note: Use @vscode/test-electron to run E2E tests in a headless VS Code instance. Tests: (1) extension activates and status bar item is visible, (2) saving a fixture TypeScript file triggers a drift diagnostic within 3s (mock MCP server responds with one driftItem), (3) keel.findExistingUtil command opens a Quick Pick within 2s, (4) keel.grillMe opens a webview panel. Mock MCP server must run as a local HTTP server during tests. Run in CI on ubuntu-latest.*
