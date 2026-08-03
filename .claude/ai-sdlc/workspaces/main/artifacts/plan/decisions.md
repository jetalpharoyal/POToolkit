# Keel Phase 1 — Decisions
*47 open questions answered · Ready to build*

Each decision is: **DECIDED** (no further action) or **ACTION REQUIRED** (someone must do X before task Y can start).

---

## RE Graph L1

### OQ-001 — LSP Fargate memory ceiling
**Decision:** Set typescript-language-server task memory to **4GB** for Phase 1. This covers repos up to ~1,000 files based on known LSP memory profiles. Run the formal benchmark (200/500/1000 files) during TASK-009 implementation and adjust if needed. Record the result in ADR-TA-001.

**Action:** Implement the Fargate task definition in Terraform with `memory: 4096`. Benchmark during TASK-009.

---

### OQ-002 — GitHub App vs OAuth App
**Decision:** **GitHub App** for production. Install the Keel GitHub App in the org before TASK-017 (repo enrolment) is built. Use a personal OAuth token for local dev and CI only.

**Action:** Create and install the GitHub App before sprint 2. Document installation as a prerequisite in the tenant onboarding runbook (step 3).

---

### OQ-003 — Neo4j write batch size
**Decision:** Default batch size = **50 files** per transaction, controlled by `RE_GRAPH_WRITE_BATCH_SIZE` env var. Benchmark during TASK-041 (RE pipeline integration test) and lock the default before Phase 1 production onboarding.

**Action:** Implement as an env var default in TASK-013. Benchmark in TASK-041.

---

### OQ-004 — Timezone for GraphStale staleness detection
**Decision:** Add `timezone VARCHAR(64) DEFAULT 'UTC'` (IANA format) to the `Application` entity in Neo4j. Expose it in the enrolment API (`POST /ingestion/enrol` request body). Staleness computation in the polling scheduler uses this field.

**Action:** Add the field to the Application entity schema before TASK-006 migrations are finalised. Update the enrolment API in TASK-017.

---

## L2 Thin Slice

### OQ-005 — Back-translation confidence threshold
**Decision:** **0.7 confidence AND ≥2 distinct evidence categories** for Phase 1 back-translation. Store as a tenant-configurable constant in a `TenantConfig` Postgres table (JSONB). Default: `{l2_back_translation_min_confidence: 0.7, l2_back_translation_min_evidence_categories: 2}`.

**Action:** Create `TenantConfig` table in TASK-006 migrations. Reference it in TASK-016 (back-translation executor).

---

### OQ-006 — OCI container images for back-translation
**Decision:** Commission as a Phase 1 infrastructure spike before TASK-016 starts. Two images in ECR: `keel/test-runner-node:20` (Node.js 20 + Jest) and `keel/test-runner-python:3.11` (Python 3.11 + pytest). Minimal — no app code. ECS RunTask IAM role with least-privilege. This is **not** deferred to Phase 2.

**Action:** Create the Dockerfiles and ECR push pipeline as a prerequisite task before TASK-016. Add to TASK-001 (CI pipeline) as a step.

---

### OQ-007 — Evidence clustering strategy for SemanticConcept candidates
**Decision:** **Two-pass strategy:** (1) cluster by co-location within the same function or class scope; (2) merge clusters if grounded by the same git commit AND file lines overlap within 20 lines. Deterministic, LSP-free.

**Action:** Implement this exact strategy in TASK-015. No further decision needed.

---

### OQ-008 — ConflictEvent deduplication
**Decision:** Run conflict detection at **both** creation and L1 update time. Deduplicate on `(conceptId, conflictingNodeId)` with a unique composite index — if a ConflictEvent with that pair and `resolutionState=open` already exists, skip. Add the unique index to the Neo4j schema.

**Action:** Add the unique index in TASK-006 migrations. Implement deduplication in TASK-015.

---

### OQ-009 — Language-specific evidence extraction
**Decision:** Add a language dispatch table in the harvester: Python decorators (`@app.route`, `@login_required`, `@property`) → `evidenceType=predicate`; TypeScript barrel file re-exports (`isBarrelFile=true`) → `evidenceType=predicate` for EXPOSES relationships.

**Action:** Implement the dispatch table in TASK-015. Document the language-specific rules in code comments.

---

## Context Library

### OQ-010 — Conflict detection cosine-distance threshold
**Decision:** Default threshold = **cosine distance < 0.15** (similarity > 0.85) combined with a semantic negation signal filter. Store as `TenantConfig.context_conflict_threshold` (default: 0.15). Measure false-positive rate during the Phase 1 pilot and tune before GA.

**Action:** Implement in TASK-020. Add to TenantConfig schema in TASK-006.

---

### OQ-011 — Enterprise-tier ContextEntry certifier
**Decision:** **Any Architecture Lead** can certify enterprise-tier entries. `certifiedBy` is required. All certifications logged in the provenance ledger. No single designated owner — avoids single point of failure.

**Action:** RBAC check in TASK-019 certify endpoint: `role = architecture-lead` is sufficient. No further decision.

---

### OQ-012 — reviewSlaDate default
**Decision:** Default SLA from `certifiedAt`: enterprise = **90 days**, application = **60 days**, project = **30 days**, team = **30 days**. Configurable per tenant via `TenantConfig.reviewSlaDays`.

**Action:** Add to TenantConfig schema in TASK-006. Use in TASK-019 ContextEntry creation.

---

### OQ-013 — Injection-scan LLM judge model + AgentRole
**Decision:** Use a **mid-tier model** (claude-haiku or equivalent). Define a new `InjectionJudgeAgent` AgentRole with `allowedReadScopes: [input-body-only]`, no tool access. Cheapest model that reliably classifies adversarial instructions.

**Action:** Add `InjectionJudgeAgent` to the AgentRole seed data in TASK-006. Reference in TASK-019 (injection scan step).

---

### OQ-014 — Standards anti-duplication: keyword vs semantic
**Decision:** **Keyword-based duplicate detection** for Phase 1 (title + body tokenisation). Add an optional `vectorId` field to the Standard schema so semantic duplicate detection can be added in Phase 2 without a migration.

**Action:** Implement keyword check in TASK-022. Add `vectorId` field (nullable) to Standard entity in TASK-006.

---

## Graph Query & AaC

### OQ-015 — AaC YAML schema for allowedDependencies
**Decision:** Each `ArchitectureElement` carries an explicit `allowedDependencies: [elementId]` array in the AaC YAML. Elements with no array entry default to **no cross-boundary CALLS allowed**. Schema committed to Git as `aac/schema.yaml` before GQ tasks start.

**Action:** Write and commit `aac/schema.yaml` before TASK implementing AaC diff. This is a 1-day task.

---

### OQ-016 — Query-time embedding routing (Model Router vs direct)
**Decision:** Route through a dedicated **`EmbeddingAgent`** role in the Model Router with `maxTokensPerCall: 512` and no context assembly (raw query string only). Preserves single-egress invariant. OPA taint check trivially passes for non-sensitive query strings.

**Action:** Add `EmbeddingAgent` to AgentRole seed data in TASK-006. Implement in the graph semantic search task.

---

### OQ-017 — AaC impact analysis notification delivery
**Decision:** **Phase 1: web dashboard poll only.** `GET /api/v1/notifications` endpoint on the API Gateway returns pending notifications from the Notification table. Web UI dashboard polls on page load and shows a badge. Slack and Jira comment delivery are Phase 2.

**Action:** Add `Notification` table to TASK-006 migrations. Implement the API endpoint in the Tenant-Auth-Ops domain. Web dashboard badge in WD tasks.

---

### OQ-018 — AaC reload trigger
**Decision:** **Reuse Git Integration Layer webhook infrastructure.** Register an additional webhook filter for paths matching `aac/**`. Git Integration Layer emits an `AaCChangeEvent` consumed by the Graph Query Service to reload AaC and trigger impact analysis. No separate polling.

**Action:** Add the `aac/**` path filter to the webhook registration in TASK-007. Graph Query Service consumes `AaCChangeEvent` in the relevant task.

---

## Model Router & Governance

### OQ-019 — Blocking list governance ownership
**Decision:** Phase 1 — **Platform Admin is sole approver** for blocking-list changes; Architecture Lead is required reviewer. List stored as a versioned JSON config file in Git at `governance/blocking-list.json`, reviewed via PR. Platform governance forum established before Phase 2 GA.

**Action:** Create `governance/blocking-list.json` with initial entries before build starts. Document the PR review process in the contributing guide.

---

### OQ-020 — DeclassificationEvent two-party approval schema
**Decision:** Two-step API flow: (1) `POST /governance/declassify/request` creates a pending `DeclassificationRequest` record; (2) `POST /governance/declassify/approve/{requestId}` by a second actor writes the `DeclassificationEvent` with both actor identities. Add `DeclassificationRequest` as a Postgres table (`status: pending/approved/rejected`).

**Action:** Add `DeclassificationRequest` table to TASK-006 migrations. Implement the two endpoints in the governance API tasks.

---

### OQ-021 — Taint classification taxonomy
**Decision:** Canonical taxonomy: `PUBLIC < INTERNAL < CONFIDENTIAL < RESTRICTED`. Approved providers per classification stored in `opa/data/keel/config.json` versioned in Git. Example: `CONFIDENTIAL: [self-hosted]`, `INTERNAL: [anthropic, openai, self-hosted]`, `PUBLIC: [anthropic, openai, self-hosted]`.

**Action:** Create and commit `opa/data/keel/config.json` before OPA tasks start. This is a 2-hour task.

---

### OQ-022 — Agent role contextPriorityStack definitions
**Decision:** Define all 7 stacks in `opa/data/keel/agent_roles.json` committed to Git. Summary:
- `OrchestratorAgent` — system-prompt → AaC → certified-context → RE-graph → standards → uncertified
- `GrillAgent` — system-prompt → intent-plane → certified-context → uncertified
- `VerificationAgent` — system-prompt → AaC → standards → certified-context (read-only, no uncertified)
- `REIngestionAgent` — system-prompt → RE-specific config only
- `BuildAgent` — system-prompt → AaC → certified-context → RE-graph → standards → uncertified (per tech-arch §6.1)
- `SecurityAgent` — system-prompt → security-standards → CVE-context → AaC
- `ModelRouter` — no context assembly (it IS the router)

**Action:** Create and commit `opa/data/keel/agent_roles.json` before MR tasks start.

---

### OQ-023 — Escalation SLA intervals
**Decision:** Default intervals in `TenantConfig.escalationSlaDays`:
- Critical: tier-1 (owner) = **1 day**, tier-2 (lead) = **2 days**, tier-3 (governance) = **3 days**
- High: **3 days**, **7 days**, **14 days**
- Medium: **7 days**, **14 days**, **30 days**

Tenant-configurable. Implement escalation scheduler against these defaults.

**Action:** Add to TenantConfig schema in TASK-006. Implement in the escalation scheduler task.

---

## Tenant, Auth & Ops

### OQ-024 — Trust-tier threshold values
**Decision:** Starting defaults (tunable via TenantConfig):
- `new` → `established`: bypass rate < 5% AND CFR < 20% sustained over 30 days
- `established` → `trusted`: bypass rate < 2% AND CFR < 10% AND drift incidents < 3/month sustained over 60 days

Teams start at `new`. Thresholds stored in `TenantConfig.trustTierThresholds` JSONB.

**Action:** Add to TenantConfig schema in TASK-006. Implement tier derivation in the trust-tier task.

---

### OQ-025 — OIDC provider integration
**Decision:** **Keycloak** as Phase 1 tested integration (confirmed in tech-arch §8.3). Abstract behind an `OidcProvider` interface so Okta and Azure AD are Phase 1.1 additions without core changes. Interface defined in `packages/shared-types`.

**Action:** Add `OidcProvider` interface to TASK-003 (shared-types). Implement Keycloak adapter in the auth tasks.

---

### OQ-026 — Default rate limit
**Decision:** **1,000 req/min per tenant** (tech-arch §4.1 wins over the PRD's 100 req/min mention, which was an error). Tenant-configurable. Document the clarification in the PRD as a correction note.

**Action:** Implement 1,000 req/min in the API Gateway rate-limiter task. Update PRD §9.5 note to reflect the correction.

---

### OQ-027 — Compliance Officer optional
**Decision:** Compliance Officer is **optional** at tenant creation. If no active `HumanRoleAssignment` with `role=compliance-officer` exists, offboarding requires **two distinct Platform Admins** as dual authorisers. Validate this rule in the offboarding workflow.

**Action:** Implement the conditional dual-auth check in the tenant offboarding task.

---

### OQ-028 — Phase 1 data residency
**Decision:** **Single AWS region (us-east-1)**, logical isolation only. All marketing materials must state "Phase 1 is single-region logical isolation; regulated-tenant data residency requires Phase 2 split-plane topology." Document this constraint clearly in the tenant onboarding wizard.

**Action:** No code change. Add the disclaimer text to the onboarding wizard UI (WD-012) and to all external-facing documentation.

---

## Web Dashboard

### OQ-029 — Code map UX spec
**Decision:** Commission the code map UX spec as the **first deliverable before WD-006 starts**. Agreed interaction patterns:
- Layout algorithm: **force-directed** (react-force-graph-2d) for graphs < 500 nodes; switch to **hierarchical treemap** (D3 treemap) at > 500 nodes. Threshold configurable.
- Camera controls: scroll to zoom, drag to pan, click to select, double-click to expand neighbours.
- L2 confidence heatmap: low = `amber-300`, medium = `amber-500`, high = `amber-700`. L1 nodes always `blue-600`.

**Action:** Write the UX spec as a `docs/ux/code-map-spec.md` file before WD-006 is scheduled. Assign to whoever is leading the web domain.

---

### OQ-030 — Bypass ledger API endpoint
**Decision:** Add `GET /api/v1/posture/bypass/{tenantId}` to the API Gateway, returning BypassEvent counts grouped by `riskLevel` and `controlTier`. Owned by the Tenant-Auth-Ops domain.

**Action:** Add this endpoint to the Tenant-Auth-Ops task list. Coordinate with Web Dashboard domain before WD-010 starts.

---

### OQ-031 — Onboarding status API endpoint
**Decision:** Add `GET /api/v1/onboarding/status/{tenantId}` owned by Tenant-Auth-Ops, returning the full `TenantOnboardingStatus` record fields.

**Action:** Add to Tenant-Auth-Ops task list. Define schema in shared-types before WD-012 starts.

---

### OQ-032 — L2 certification write endpoint
**Decision:** Add `PATCH /api/v1/graph/concepts/{conceptId}/certify` to the Graph Query Service. Request body: `{certificationState, certifiedBy, statement?}`. Coordinate with L2-Thin-Slice domain.

**Action:** Add to Graph Query Service task list. Implement before WD-008 starts.

---

### OQ-033 — DORA metrics in Phase 1
**Decision:** **DORA strip is a placeholder in Phase 1.** No GitHub Actions integration for DORA metric collection in Phase 1 scope. The strip renders with `—` placeholders and a "Coming in Phase 2" label. This is the primary UI state, not a fallback.

**Action:** Design WD-005 with the placeholder as the intended Phase 1 experience. No DORA pipeline work in Phase 1.

---

## VS Code Extension & MCP

### OQ-034 — Extension auth model
**Decision:** **VS Code SecretStorage** with a long-lived API token (`KEEL_API_TOKEN`). Engineer sets it once in VS Code settings; it persists securely. Phase 2 upgrades to OIDC device flow with short-lived JWTs.

**Action:** Implement SecretStorage in VS-007. API Gateway validates the token against `HumanRoleAssignment` records in TASK-027.

---

### OQ-035 — Symbol resolution for keel.whatCallsThis
**Decision:** Use `GET /api/v1/graph/nodes/by-symbol?filePath=X&startLine=Y` as the lookup key — **more reliable than qualifiedName matching**. Add this endpoint to the Graph Query Service before VS-010 is implemented.

**Action:** Add `GET /api/v1/graph/nodes/by-symbol` to the Graph Query Service task list. Implement before VS-010.

---

### OQ-036 — MCP transport (stdio vs HTTP+SSE)
**Decision:** Extension **always uses HTTP+SSE** regardless of environment. stdio is only for the ai-sdlc CLI harness. `keelMcpUrl` points to the HTTP base URL in all cases. Document clearly in the extension README.

**Action:** Implement HTTP+SSE transport only in VS-008 (MCP Server). Document the distinction in the README.

---

### OQ-037 — Single vs multi-app workspace
**Decision:** **Single appId setting** for Phase 1 — the pilot is Keel itself (one application). Design the workspace configuration schema as `keelApps: [{appId, rootPath}]` in the extension's schema so Phase 2 can add multi-app support without changing the command API. The Phase 1 UI shows a single app selector.

**Action:** Implement single appId in VS-007. Define `keelApps` schema as a comment/TODO for Phase 2.

---

## Jira Integration

### OQ-038 — Jira REQ-ID custom field identification
**Decision:** Store as `jiraConnectorConfig` JSONB on the `Application` entity in Neo4j. Populated during FR-MT-06 onboarding step 1 (Jira field ID configured by tenant admin). Validate the field ID via a test Jira API call before enabling write-back.

**Action:** Add `jiraConnectorConfig JSONB` to Application entity schema in TASK-006. Add validation step to onboarding wizard (WD-012).

---

### OQ-039 — Jira connector auth model
**Decision:** **Per-tenant Jira API token** stored at `keel/jira/{tenantId}/api-token` in AWS Secrets Manager. Configured during onboarding step 1. Never a shared token across tenants.

**Action:** Add Secrets Manager path convention to the Terraform IAM role in TASK-046. Document in the onboarding wizard.

---

### OQ-040 — Jira sync watermark safety margin
**Decision:** Apply a **60-second safety margin**: JQL timestamp = `lastSyncedAt - 60 seconds`. Store computed watermark per tenant in Postgres. SyncPolicyEngine handles already-synced items idempotently.

**Action:** Implement in the Jira sync task. Already captured in task notes.

---

### OQ-041 — Conflict detection timestamp semantics
**Decision:** Conflict = both-side `lastModifiedAt` values within `syncWindowMinutes` of each other. Add a `lastModifiedAt JSONB` map (field name → timestamp) to WorkItem to track per-field Keel-side modification times.

**Action:** Add `lastModifiedAt JSONB` to WorkItem in TASK-006 migrations. Implement in conflict detection task.

---

### OQ-042 — TicketConnector TypeScript interface
**Decision:** Define the full TypeScript `TicketConnector` interface (return types + error union types) in `packages/shared-types` **before** any connector task starts. Phase 2 ADO and Linear connectors implement the same interface.

**Action:** Add `TicketConnector` interface to TASK-003 (shared-types). This is a prerequisite for all Jira connector tasks.

---

## Quality & Infrastructure

### OQ-043 — Neo4j migration topology (template database)
**Decision:** Apply constraints and indexes to a **Neo4j template database** that is cloned when a new tenant is provisioned. The migration runner applies to the template; tenant provisioning clones it. Standard Neo4j Enterprise pattern. Add to Terraform and provisioning scripts.

**Action:** Add template database setup to TASK-006 (migrations) and tenant provisioning task.

---

### OQ-044 — GitHub App vs OAuth App for CI
**Decision:** **GitHub App** for production (same as OQ-002). **OAuth App (personal token)** as fast-path for local development and CI integration tests only. Use `GITHUB_TEST_TOKEN` env var in CI.

**Action:** Document the two-credential setup in the contributing guide. Implement in TASK-007.

---

### OQ-045 — Observability backend (Dynatrace vs CloudWatch)
**Decision:** If Dynatrace is not available within 2 weeks of build start, **use CloudWatch Logs Insights** as the Phase 1 backend. Do not block the build waiting for Dynatrace. Phase 2 adds Dynatrace. OTel Collector configured for CloudWatch now; Dynatrace exporter added when available.

**Action:** Check Dynatrace availability immediately. If unavailable, configure CloudWatch in TASK-038 and update tech-arch §8 to reflect Phase 1 uses CloudWatch.

---

### OQ-046 — OWASP ZAP CI topology
**Decision:** ZAP runs from GitHub Actions against the staging ALB (internet-facing). Create a dedicated `keel-zap-test` service account in the staging Keycloak realm. Keycloak dev stub is mirrored in staging. Document in the deployment runbook.

**Action:** Create the ZAP service account in Keycloak during staging setup (TASK-046). Add to the security hardening task (TASK-044 equivalent).

---

### OQ-047 — k6 load test environment
**Decision:** Run k6 against **staging** using a dedicated load-test tenant ID that is purged after each run (`DROP DATABASE` in Neo4j + `DELETE WHERE tenant_id = load-test` in Postgres). No separate environment needed.

**Action:** Add tenant-teardown script to the k6 test suite. Implement in the performance testing task.

---

## Summary

| Status | Count |
|---|---|
| **DECIDED — no further action needed** | 28 |
| **ACTION REQUIRED before specific task** | 19 |

### Actions to complete before sprint 1 (before TASK-001 starts)

These must be done now — they block the first tasks:

1. Create and install GitHub App in the Keel org *(OQ-002)*
2. Create `governance/blocking-list.json` with initial entries *(OQ-019)*
3. Create `opa/data/keel/config.json` (taint classification taxonomy) *(OQ-021)*
4. Create `opa/data/keel/agent_roles.json` (all 7 agent contextPriorityStacks) *(OQ-022)*
5. Create `aac/schema.yaml` (AaC YAML element schema) *(OQ-015)*
6. Add `TicketConnector` interface to the TASK-003 shared-types scope *(OQ-042)*
7. Confirm Dynatrace availability; if not available → configure CloudWatch *(OQ-045)*
8. Commission OCI test-runner images (Node.js + pytest) in ECR *(OQ-006)*

### Actions to complete before specific domain tasks

| Before task | Action |
|---|---|
| TASK-006 (migrations) | Add `timezone`, `jiraConnectorConfig` to Application; `TenantConfig` table; `DeclassificationRequest` table; `lastModifiedAt JSONB` on WorkItem; `vectorId` on Standard; `InjectionJudgeAgent`, `EmbeddingAgent` roles seeded |
| First L2 task | OCI test-runner images in ECR *(OQ-006)* |
| Graph Query AaC diff task | Write `aac/schema.yaml` *(OQ-015)* |
| Graph Query semantic search task | Add `EmbeddingAgent` to AgentRole seed *(OQ-016)* |
| WD-006 (code map) | Write `docs/ux/code-map-spec.md` *(OQ-029)* |
| WD-008 (L2 certification UI) | Add `PATCH /graph/concepts/:id/certify` endpoint *(OQ-032)* |
| WD-010 (advisory posture) | Add `GET /posture/bypass/:tenantId` endpoint *(OQ-030)* |
| WD-012 (onboarding wizard) | Add `GET /onboarding/status/:tenantId` endpoint *(OQ-031)* |
| VS-010 (symbol resolution) | Add `GET /graph/nodes/by-symbol` endpoint *(OQ-035)* |
