# Keel — Phase 1 Implementation Plan
*Created: 2026-06-25 | Status: Active*

---

## Goal

Build the Phase 1 brownfield Fabric: a deterministic L1 code graph (Tree-sitter + LSP → Neo4j) with a thin L2 slice (tests-as-specs + high-confidence back-translation), a 2-tier context library, advisory drift posture, read-only web dashboard, and VS Code extension. Zero write access to customer code. One enrolled repo proves the moat.

---

## Prerequisites

- [x] data-model.md v1.1.0 approved
- [x] tech-arch.md v1.0.0 reviewed (all 10 DM-OQs resolved)
- [x] AI-PDLC-Platform-PRD.md v0.4+ complete (§14 Phase 1 scope locked)
- [ ] Design partner repo identified and access granted
- [ ] Tech stack decisions confirmed (see §Decisions below)
- [ ] AWS account + Neo4j Aura + RDS provisioned (or localstack for dev)

---

## Tech Stack

| Concern | Choice | Reason |
|---|---|---|
| Platform services | Node.js 20 LTS + TypeScript + Express | All 8 Phase 1 services; per tech-arch |
| Web UI | Next.js 14 (App Router) + TypeScript + Tailwind CSS | Per tech-arch §4.2 |
| VS Code extension | TypeScript + VS Code Extension API + MCP client | Per FR-IDE-PLUGIN-01 |
| RE pipeline | Node.js + TypeScript; LSP via child_process; Tree-sitter via node-tree-sitter | Per tech-arch §4.3 |
| Test (TS) | Jest + Supertest | Per tech-arch |
| Database | Neo4j 5.x Aura (managed, per-tenant DB) + RDS Postgres 15 + pgvector | Per ADR-DM-001/002 |
| Package manager | npm (all services) | Single PM rule |
| IaC | Terraform (AWS ECS Fargate + RDS + ECR) | Per tech-arch |
| CI/CD | GitHub Actions | Standard for GitHub-native repo |
| Observability | OpenTelemetry (OTLP) → AWS CloudWatch / Grafana | Per NFR-09 |

**Branching strategy:** GitHub Flow — feature branches off `main`, PRs required, `main` always deployable, releases tagged from `main`.
**Commit standard:** Conventional Commits (`feat:`, `fix:`, `chore:`, `test:`, `docs:`, `refactor:`, `perf:`, `ci:`).

---

## Monorepo Structure

```
keel/
├── services/
│   ├── api-gateway/          # TASK-007..012
│   ├── git-integration/      # TASK-013..018
│   ├── re-ingestion/         # TASK-019..031
│   ├── graph-query/          # TASK-032..038
│   ├── context-service/      # TASK-039..045
│   ├── model-router/         # TASK-046..051
│   ├── jira-connector/       # TASK-052..056
│   └── mcp-server/           # TASK-057..060
├── apps/
│   ├── web/                  # TASK-061..068 (Next.js dashboard)
│   └── vscode-extension/     # TASK-069..075
├── packages/
│   ├── shared-types/         # TASK-003
│   ├── neo4j-client/         # TASK-004
│   └── pg-client/            # TASK-005
├── infra/
│   └── terraform/            # TASK-076..079
└── .github/
    └── workflows/            # TASK-001..002
```

---

## Phase 1 — Foundation & Project Setup

> Goal: monorepo scaffolded, CI green, databases provisioned, shared packages built.

### TASK-001: Configure CI pipeline (GitHub Actions)

- **Layer:** crosscutting
- **Dependencies:** none
- **Verification:** `gh workflow run ci.yml && gh run watch` — pipeline completes green on first run
- **Done when:** `.github/workflows/ci.yml` runs lint + typecheck + test for every service on PR; `main` branch protection rule requires CI green before merge
- **Effort:** M
- **Risk:** LOW

---

### TASK-002: Configure pre-commit hooks, secrets scan, commit lint

- **Layer:** crosscutting
- **Dependencies:** TASK-001
- **Verification:** `echo "secret: ghp_abc123" > /tmp/test.env && git add /tmp/test.env && git commit -m "test"` — commit is rejected by gitleaks hook; `git commit -m "bad message"` rejected by commitlint
- **Done when:** husky + commitlint + gitleaks + eslint pre-commit all fire on `git commit`; CI also runs gitleaks as a job step
- **Effort:** M
- **Risk:** LOW

---

### TASK-003: Create `packages/shared-types` — canonical TypeScript types

- **Layer:** domain
- **Dependencies:** none
- **Verification:** `cd packages/shared-types && npm run build && npm run test` — 0 errors, 0 type errors
- **Done when:** Exports TypeScript interfaces for all 30+ data model entities (Tenant, Application, CodeNode, SemanticConcept, ContextEntry, ProductIntent, etc.); all field names and enums match data-model.md v1.1.0 exactly; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** LOW

---

### TASK-004: Create `packages/neo4j-client` — tenant-aware Neo4j connection factory

- **Layer:** infrastructure
- **Dependencies:** TASK-003
- **Verification:** `cd packages/neo4j-client && npm run test` — integration test connects to a local Neo4j instance, creates a test DB, writes a node, reads it back, deletes the DB
- **Done when:** Factory accepts `tenantId` → resolves to the correct per-tenant Neo4j database name; connection pool per tenant; never shares a connection across tenants; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** MEDIUM (structural isolation guarantee — must be verified by integration test)

---

### TASK-005: Create `packages/pg-client` — Postgres + pgvector connection factory

- **Layer:** infrastructure
- **Dependencies:** TASK-003
- **Verification:** `cd packages/pg-client && npm run test` — integration test connects to local Postgres, creates the `context_entry_vectors` table with `VECTOR(1536)` column, inserts a row, runs a cosine similarity query, verifies result
- **Done when:** Pool exported; pgvector extension enabled and `VECTOR(1536)` column type usable; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** LOW

---

### TASK-006: Write and run all database migrations (Postgres + Neo4j schema)

- **Layer:** data
- **Dependencies:** TASK-004, TASK-005
- **Verification:** `npm run migrate:up` — all migrations apply with exit 0; `npm run migrate:down` — all migrations roll back cleanly; `npm run migrate:up` again — idempotent
- **Done when:** Postgres migrations create all tables from data-model.md §1.9 (Session, WorkflowRun, ModelCall, PromptTemplate, AgentRole, BudgetEvent, BypassEvent, SyncPolicy, MetricSample, HumanRoleAssignment, TenantOnboardingStatus, DataDeletionCertificate, TestRun, IngestionSecretScanEvent, ReleaseChecklist, GroundZeroChecklistStatus, FeatureCostEstimate); pgvector `context_entry_vectors` table created; Neo4j constraints and indexes created per data-model.md §3.4; rollback migration tested in isolation
- **Effort:** L
- **Risk:** MEDIUM (schema must match data-model exactly; rollback must be tested)

---

## Phase 2 — RE Ingestion Pipeline

> Goal: push a commit to a TypeScript or Python repo → L1 code graph appears in Neo4j within 1 working day.

### TASK-007: Implement `services/git-integration` — webhook receiver

- **Layer:** infrastructure
- **Dependencies:** TASK-001, TASK-003
- **Verification:** `cd services/git-integration && npm test -- --testPathPattern=webhook` — test sends a mock GitHub push event with valid HMAC signature; handler validates signature, parses payload, emits an `IngestionEvent`; test with invalid HMAC returns 401
- **Done when:** `POST /git/webhook` accepts GitHub push events (HMAC-SHA256 validated per `X-Hub-Signature-256` header); invalid signatures return 401; valid events emit an `IngestionEvent` with `{appId, commitSha, changedFiles, repo}`; `GET /git/repos/:appId/status` returns `{lastIngestedSha, headSha, isStale}`; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** LOW

---

### TASK-008: Implement `services/git-integration` — polling scheduler

- **Layer:** infrastructure
- **Dependencies:** TASK-007
- **Verification:** `cd services/git-integration && npm test -- --testPathPattern=polling` — unit test mocks GitHub API, verifies scheduler fires at 6h interval, compares SHAs, emits `IngestionEvent` on mismatch, skips on match
- **Done when:** node-cron job runs every 6h (configurable via `POLL_INTERVAL_HOURS` env var); compares `lastIngestedSha` from Postgres against GitHub API head SHA per enrolled repo; emits `IngestionEvent` when different; logs `GraphStale` advisory when staleness exceeds 1 working day; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** LOW

---

### TASK-009: Implement LSP adapter — TypeScript language server

- **Layer:** infrastructure
- **Dependencies:** TASK-003
- **Verification:** `cd services/re-ingestion && npm test -- --testPathPattern=lsp-typescript` — test spawns `typescript-language-server`, sends a `textDocument/documentSymbol` request for a real `.ts` file, receives symbols, normalises to `CodeNode[]`; `npm run typecheck` exits 0
- **Done when:** `LSPAdapter` class spawns `typescript-language-server --stdio` as a child process; implements `getSymbols(filePath)` → `NormalisedSymbol[]`; implements `getCallHierarchy(nodeId)` → `CallEdge[]`; handles LSP server crash (restart + retry 3x); normalises raw LSP responses — no raw LSP JSON stored; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** HIGH (LSP server lifecycle management is complex; crashes must not stall the pipeline)

---

### TASK-010: Implement LSP adapter — Python language server (pyright)

- **Layer:** infrastructure
- **Dependencies:** TASK-009
- **Verification:** `cd services/re-ingestion && npm test -- --testPathPattern=lsp-python` — same as TASK-009 but for `pyright --lsp` and a real `.py` file; symbols normalised to same `NormalisedSymbol[]` shape
- **Done when:** `LSPAdapter` supports `language: 'python'` → spawns `pyright --lsp`; same interface as TASK-009; decorator extraction working (`@app.route`, `@login_required`); `moduleFile` flag set correctly for `__init__.py`; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** MEDIUM (pyright LSP mode is less documented than typescript-language-server)

---

### TASK-011: Implement Tree-sitter parser

- **Layer:** infrastructure
- **Dependencies:** TASK-003
- **Verification:** `cd services/re-ingestion && npm test -- --testPathPattern=treesitter` — test parses a `.ts` file and a `.py` file; for each, verifies `treeSitterType` field is the raw node type string (not normalised); verifies no type is mapped away (raw storage invariant per data-model §3.5)
- **Done when:** `TreeSitterParser` uses `node-tree-sitter` with `tree-sitter-typescript` and `tree-sitter-python` grammars; extracts `{treeSitterType, startLine, endLine, name}` per node; raw type stored as-is (normalisation mapping happens in the merger step); `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** LOW

---

### TASK-012: Implement LSP + Tree-sitter merger and CodeNode normaliser

- **Layer:** domain
- **Dependencies:** TASK-009, TASK-010, TASK-011
- **Verification:** `cd services/re-ingestion && npm test -- --testPathPattern=normaliser` — test feeds mock LSP + Tree-sitter output for the same file; output is a valid `CodeNode[]` where: `treeSitterType` = raw Tree-sitter string, `lspSymbolKind` = normalised enum, no raw LSP JSON present; all language-specific fields null for wrong language
- **Done when:** `CodeNodeNormaliser.merge(lspResult, treeSitterResult)` → `CodeNode[]`; normalisation invariants from data-model §3.5 all pass (raw TS type stored, LSP symbol kind normalised, signature normalised); TypeScript-specific fields populated for TS files, null for Python; Python-specific fields populated for Python files, null for TypeScript; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** MEDIUM (LSP and Tree-sitter may disagree on boundaries — merger must handle gracefully)

---

### TASK-013: Implement Neo4j graph delta writer (L1)

- **Layer:** infrastructure
- **Dependencies:** TASK-004, TASK-012
- **Verification:** `cd services/re-ingestion && npm test -- --testPathPattern=graph-writer` — integration test writes 10 CodeNodes for a fake app, reads them back via Cypher, asserts all fields match; updates 3 of them, verifies updated fields and unchanged fields correct; deletes 2 (file removed), verifies they are gone
- **Done when:** `GraphDeltaWriter.upsert(nodes: CodeNode[], appId, ingestRunId)` writes to the correct per-tenant Neo4j database via `neo4j-client`; uses `MERGE` on `nodeId` (never duplicates); updates `lastIngested` and `ingestRunId` on each write; writes `CodeEdge` relationships atomically with nodes; nodes removed from changed files are deleted (not orphaned); all writes within a single transaction per batch; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** HIGH (transactional correctness is critical — rollback on failure must be tested)

---

### TASK-014: Implement the full RE ingestion pipeline orchestrator

- **Layer:** application
- **Dependencies:** TASK-007, TASK-012, TASK-013
- **Verification:** `cd services/re-ingestion && npm test -- --testPathPattern=pipeline.integration` — end-to-end test: mock GitHub push event → pipeline runs → CodeNodes appear in Neo4j → `Application.lastIngestedSha` updated in Postgres → `POST /ingestion/status/:appId` returns `{status: 'complete', nodeCount: N}`
- **Done when:** `POST /ingestion/webhook/github` triggers: fetch changed files from GitHub API → diff against `lastIngestedSha` → LSP analyse each changed file → Tree-sitter parse in parallel → merge → delta write to Neo4j → update `lastIngestedSha` in Postgres; `GET /ingestion/status/:appId` returns progress (files parsed / total, status, last SHA); cold-start full-repo ingestion supports partial availability (module-by-module); `npm run typecheck` exits 0
- **Effort:** XL → split: **14a** (orchestrator skeleton + file fetch), **14b** (parallel LSP+TS dispatch), **14c** (status tracking + partial availability)
- **Risk:** HIGH

---

### TASK-014a: Ingestion pipeline — orchestrator skeleton and file fetch

- **Layer:** application
- **Dependencies:** TASK-007
- **Verification:** `npm test -- --testPathPattern=pipeline.orchestrator` — unit test: mock push event enqueues file fetch jobs; mock GitHub API returns 5 changed files; pipeline emits `FileFetchComplete` events for each
- **Done when:** `IngestionOrchestrator` receives `IngestionEvent`, fetches changed file content from GitHub API (authenticated), emits per-file events for the LSP/TS dispatch step; error on any file fetch is logged and skipped (not pipeline-blocking)
- **Effort:** M
- **Risk:** MEDIUM

---

### TASK-014b: Ingestion pipeline — parallel LSP + Tree-sitter dispatch

- **Layer:** application
- **Dependencies:** TASK-014a, TASK-012, TASK-013
- **Verification:** `npm test -- --testPathPattern=pipeline.dispatch` — unit test: 5 files dispatched concurrently; LSP adapter called once per file per language; merger called once per file; graph writer receives batched CodeNodes; concurrency limit of 5 enforced
- **Done when:** Files dispatched to LSP + Tree-sitter in parallel (concurrency limit configurable, default 5); merger runs per file; CodeNodes batched and sent to graph writer every 50 nodes or on completion; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** MEDIUM

---

### TASK-014c: Ingestion pipeline — status tracking and partial availability

- **Layer:** application
- **Dependencies:** TASK-014b, TASK-006
- **Verification:** `npm test -- --testPathPattern=pipeline.status` — unit test: partial ingestion run (3 of 5 modules complete) → `GET /ingestion/status/:appId` returns `{status: 'in-progress', filesComplete: 3, filesTotal: 5, estimatedCompletionMs: N}`; after full run → `{status: 'complete', lastIngestedSha: '...', nodeCount: N}`
- **Done when:** `Application.lastIngestedAt` and `lastIngestedSha` updated in Postgres after each module completes (not just at end); `graphStalenessFlag` set true when staleness > 1 working day; progress endpoint usable from web UI; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** LOW

---

### TASK-015: Implement thin L2 slice — tests-as-specs signal harvesting

- **Layer:** application
- **Dependencies:** TASK-013
- **Verification:** `cd services/re-ingestion && npm test -- --testPathPattern=l2.tests-as-specs` — test ingests a TypeScript test file with 5 named assertions; output is 5 `EvidenceItem` records (type: `testAssertion`) with `content` = test name + assertion text and `sourceRef` = file:line; and 3 `SemanticConcept` candidates with `certificationState: inferred-low-confidence`
- **Done when:** After L1 graph write, scanner reads all `.test.ts`, `.spec.ts`, `.test.py`, `_test.py` files; extracts test names + assertions as `EvidenceItem` records; groups corroborating evidence into `SemanticConcept` candidates; candidates written to Neo4j L2 namespace (`L2_SemanticConcept`, `L2_EvidenceItem`); confidence set to `0.3` (single signal = low); `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** MEDIUM

---

### TASK-016: Implement thin L2 slice — back-translation verification

- **Layer:** application
- **Dependencies:** TASK-015
- **Verification:** `cd services/re-ingestion && npm test -- --testPathPattern=l2.back-translation` — test: a `SemanticConcept` with `confidence >= 0.7` triggers test generation; mock test runner returns `passed`; `certificationState` transitions to `corroborated`; mock test runner returns `failed`; state transitions to `rejected`; environment unavailable → state becomes `inferred-unverified`
- **Done when:** For `SemanticConcept` candidates with `confidence >= 0.7` (high-confidence only — thin slice): generate a characterisation test assertion; spawn an isolated test runner (docker or subprocess with 5-min timeout); on pass → `certificationState = corroborated`; on fail → `rejected` + logged; on env unavailable → `inferred-unverified`; `verificationTestRef` set on the concept; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** HIGH (test runner isolation is complex; must not run against production code)

---

### TASK-017: Implement repo enrolment flow

- **Layer:** application
- **Dependencies:** TASK-014a, TASK-006
- **Verification:** `cd services/re-ingestion && npm test -- --testPathPattern=enrolment` — test: `POST /ingestion/enrol` with `{repoUrl, appId, defaultBranch}` → creates `Application` record in Neo4j → creates `TenantOnboardingStatus` record (step 3 set to `in-progress`) → triggers cold-start ingestion job → returns `{appId, status: 'ingestion-started'}`
- **Done when:** `POST /ingestion/enrol` validates repo URL, creates `Application` entity in Neo4j (per data-model §1.1), triggers cold-start full-repo ingestion, registers GitHub webhook via GitHub API (with HMAC secret), updates `TenantOnboardingStatus.step3_repoEnrollment` to `in-progress`; duplicate enrolment returns 409; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** LOW

---

### TASK-018: Implement `IngestionSecretScanEvent` — secret scrub at ingestion (FR-ING-08)

- **Layer:** application
- **Dependencies:** TASK-014b, TASK-006
- **Verification:** `cd services/re-ingestion && npm test -- --testPathPattern=secret-scan` — test: file containing `ghp_abc123def456` passes through scanner; scanner redacts before embedding; `IngestionSecretScanEvent` created with `secretsDetected: 1, secretsRedacted: 1, status: redacted`; file with no secrets → `status: clean`
- **Done when:** All ingested content passes gitleaks-style secret detection (regex + entropy) before embedding or L1 graph storage; secrets are redacted (value → `[REDACTED:type]`); `IngestionSecretScanEvent` written to Postgres per ingestion run; `Application.lastSecretScanStatus` updated; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** MEDIUM

---

## Phase 3 — Context Library & Graph Query

> Goal: context entries retrievable via semantic search with taint enforcement; graph queryable; advisory drift detectable.

### TASK-019: Implement `services/context-service` — ContextEntry CRUD

- **Layer:** application
- **Dependencies:** TASK-004, TASK-005, TASK-006
- **Verification:** `cd services/context-service && npm test -- --testPathPattern=context.crud` — test: create entry → `POST /context/entries` returns 201 with `entryId`; retrieve → `GET /context/entries/:id` returns full entry; update creates new version (old = `superseded`); old version excluded from retrieval
- **Done when:** `POST /context/entries` creates `ContextEntry` (Neo4j) + embedding (pgvector); enforces terse-by-policy (warns if body > 500 tokens); `state: draft` on create; certification requires named `certifiedBy`; version increment on update; `retiredAt` tombstones exclude from retrieval; `injectionScanStatus` checked before embedding; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** MEDIUM

---

### TASK-020: Implement context retrieval with taint enforcement

- **Layer:** application
- **Dependencies:** TASK-019
- **Verification:** `cd services/context-service && npm test -- --testPathPattern=context.retrieval` — test: retrieve context for `agentRole: BuildAgent` with taint `{tenant: 'acme', classification: 'confidential'}`; OPA sidecar mock returns `allow: false`; request rejected with 403; taint `{classification: 'internal'}` → `allow: true` → entries returned ordered by priority stack
- **Done when:** `POST /context/retrieve` assembles context per agent role's priority stack (FR-MOD-09); calls OPA sidecar `POST /v1/data/keel/taint/allow` before returning; returns 403 if OPA denies; certified entries outrank uncertified; retired entries never returned (`retiredAt IS NULL` filter); `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** HIGH (taint enforcement is a security control — false negatives = data leak)

---

### TASK-021: Implement pgvector semantic search

- **Layer:** infrastructure
- **Dependencies:** TASK-020
- **Verification:** `cd services/context-service && npm test -- --testPathPattern=context.semantic-search` — integration test: insert 5 context entries with known embeddings; query with a semantically similar string; top result is the most similar entry (cosine similarity); `retiredAt IS NOT NULL` entries excluded from results
- **Done when:** `POST /context/retrieve` with `{query: string}` embeds the query (text-embedding-3-small, 1536d per DM-OQ-04); runs `<=>` cosine similarity search in pgvector; filters by `tenantId`, `retiredAt IS NULL`, `state = certified`; returns top-K results with similarity score; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** LOW

---

### TASK-022: Implement `services/graph-query` — node lookup and call-graph traversal

- **Layer:** application
- **Dependencies:** TASK-004, TASK-013
- **Verification:** `cd services/graph-query && npm test -- --testPathPattern=graph.query` — integration test: write 10 CodeNodes + 5 CALLS edges to test Neo4j DB; `GET /graph/nodes/:nodeId` returns node + all edges; `POST /graph/callgraph` returns reachable nodes from root up to depth 5; `POST /graph/search` with `{query: 'calculateTax'}` returns the matching node
- **Done when:** `GET /graph/nodes/:nodeId` returns `CodeNode` + all outbound/inbound edges; `POST /graph/callgraph` BFS traversal with configurable max depth (default 5); `POST /graph/search` keyword + semantic search (falls back to keyword if no pgvector match); all queries scoped to `tenantId` + `appId`; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** LOW

---

### TASK-023: Implement AaC drift detection (deterministic graph-diff)

- **Layer:** application
- **Dependencies:** TASK-022, TASK-006
- **Verification:** `cd services/graph-query && npm test -- --testPathPattern=graph.aac-diff` — test: write `ArchitectureState` (target) with 3 expected elements; write L1 graph with 2 matching elements + 1 extra; `GET /graph/aac-diff/:appId` returns `{driftItems: [{elementId, type: 'missing-in-L1'}, {nodeId, type: 'undeclared-in-AaC'}]}`
- **Done when:** `GET /graph/aac-diff/:appId` compares L1 `CodeNode` graph against `ArchitectureState (target)` elements; outputs `DriftItem[]` — each item has `severity`, `elementId`/`nodeId`, `description`, `advisoryType: 'drift'`; drift is advisory (not blocking); result used by web UI posture dashboard; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** MEDIUM (graph-diff correctness is load-bearing for the advisory posture)

---

### TASK-024: Implement graph freshness tracking

- **Layer:** application
- **Dependencies:** TASK-023, TASK-006
- **Verification:** `cd services/graph-query && npm test -- --testPathPattern=graph.freshness` — test: set `lastIngestedAt` to 26 hours ago; `GET /graph/freshness/:appId` returns `{isStale: true, staleSince: '...', recommendation: 'trigger-re-ingestion'}`; set to 2 hours ago → `{isStale: false}`
- **Done when:** `GET /graph/freshness/:appId` returns staleness status; `Application.graphStalenessFlag` set true when diff > 1 working day; dashboard badge updated; `npm run typecheck` exits 0
- **Effort:** S
- **Risk:** LOW

---

### TASK-025: Implement OPA Policy Engine sidecar

- **Layer:** infrastructure
- **Dependencies:** none (standalone)
- **Verification:** `cd services/policy-engine && opa eval -d policies/ 'data.keel.taint.allow' --input test-input.json` — known taint combinations return expected allow/deny; `npm test` runs OPA unit tests for all policy files
- **Done when:** OPA bundle has policies for: `keel/taint/allow` (FR-MOD-05 taint egress), `keel/privilege/allow` (FR-GOV-08 agent privilege matrix), `keel/standards/violations` (standards compliance); all policies have unit tests; Docker image built and health-checked; `POST /v1/data/keel/taint/allow` responds in < 10ms p99
- **Effort:** L
- **Risk:** HIGH (taint policy correctness is a security control)

---

### TASK-026: Implement `services/model-router` — context assembly + OPA egress check

- **Layer:** application
- **Dependencies:** TASK-020, TASK-025
- **Verification:** `cd services/model-router && npm test -- --testPathPattern=router.dispatch` — test: `POST /router/dispatch` with valid `{agentRole, promptPayload, sessionId}`; router assembles context (mock Context Service), calls OPA (mock), dispatches to mock LLM, returns `{output, modelCallId, tokensUsed}`; OPA deny → 403; budget exhausted → 429
- **Done when:** `POST /router/dispatch` assembles context per priority stack (FR-MOD-09), evaluates taint via OPA, enforces token budget cap (FR-MOD-08 — warn at 80%, pause at 95%, hard-kill at 100%), dispatches to configured LLM provider, writes `ModelCall` record to Postgres, returns output; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** HIGH (budget enforcement must not be bypassable)

---

### TASK-027: Implement `services/api-gateway` — auth middleware and routing

- **Layer:** delivery
- **Dependencies:** TASK-003, TASK-025
- **Verification:** `cd services/api-gateway && npm test -- --testPathPattern=gateway.auth` — test: valid JWT from OIDC provider → request proxied with `tenantId` extracted from claims; expired JWT → 401; valid JWT but unauthorised role → 403; every request creates an audit log entry in Postgres
- **Done when:** OIDC JWT validation (JWKS endpoint); `tenantId` extracted from JWT claims and forwarded as `X-Tenant-Id` header; RBAC per `HumanRoleAssignment` (Postgres lookup); every request logged to Postgres (`WorkflowRun`-adjacent audit log); rate limiting per tenant (100 req/min default); routes all Phase 1 services; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** MEDIUM

---

### TASK-028: Implement `services/jira-connector` — WorkItem sync (Phase 1: Jira)

- **Layer:** infrastructure
- **Dependencies:** TASK-006, TASK-027
- **Verification:** `cd services/jira-connector && npm test -- --testPathPattern=jira.sync` — test: mock Jira API returns 3 issues; sync creates 3 `WorkItem` records in Neo4j; `Requirement MIRRORS WorkItem` edges created; change in Jira assignee field reflected in WorkItem; Keel-wins field (reqCode) not overwritten by Jira
- **Done when:** `POST /jira/sync/:tenantId` fetches changed Jira issues since last sync; creates/updates `WorkItem` in Neo4j; enforces `SyncPolicy` field ownership (Keel-wins, ticket-wins, human-required per default policy in data-model §5.3); sets `syncState: conflict` when both sides changed within `syncWindowMinutes`; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** MEDIUM (conflict detection logic is tricky)

---

## Phase 4 — Web Dashboard & VS Code Extension

> Goal: engineers can see the code map, inspect hypotheses, view advisory posture, and query the graph from their IDE.

### TASK-029: Implement `apps/web` — project scaffold (Next.js 14)

- **Layer:** delivery
- **Dependencies:** TASK-003, TASK-027
- **Verification:** `cd apps/web && npm run build` — exits 0 with no TypeScript errors; `npm run dev` starts server on port 3000; `curl localhost:3000/api/health` returns 200
- **Done when:** Next.js 14 App Router scaffold with Tailwind CSS; TypeScript strict mode; ESLint + Prettier configured; API client module (fetches from API Gateway with auth token); environment config for `API_GATEWAY_URL`; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** LOW

---

### TASK-030: Implement advisory posture dashboard page

- **Layer:** delivery
- **Dependencies:** TASK-029, TASK-023, TASK-024
- **Verification:** `cd apps/web && npm run test` — component tests render posture page with mock data; drift items render as amber advisories; stale graph renders warning badge; 0 TypeScript errors
- **Done when:** `/dashboard` page shows: enrolled repos (freshness badges), drift advisory count, secret scan status, tenant onboarding progress (FR-MT-06 steps); all data fetched from Graph Query Service via API Gateway; no write operations; responsive layout; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** LOW

---

### TASK-031: Implement code map page (L1 + L2 node graph)

- **Layer:** delivery
- **Dependencies:** TASK-029, TASK-022
- **Verification:** `cd apps/web && npm run test` — code map renders with mock graph data; L1 nodes are blue, L2 nodes are amber; clicking a node opens the inspection panel with correct fields; confidence badge shows `high`/`medium`/`low`
- **Done when:** `/apps/:appId/code-map` page renders an interactive node graph (D3 or react-force-graph); L1 `CodeNode` nodes in blue; L2 `SemanticConcept` nodes in amber with confidence badge; clicking a node shows: fields, evidence sources, certification state, IDE deep-link (file:line format); filter controls for L1-only / L1+L2 / by confidence tier; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** MEDIUM (graph rendering performance with 1000+ nodes)

---

### TASK-032: Implement L2 hypothesis certification UI

- **Layer:** delivery
- **Dependencies:** TASK-031, TASK-021
- **Verification:** `cd apps/web && npm run test` — test: certification panel renders for a `SemanticConcept`; clicking "Confirm" calls `PATCH /graph/concepts/:id` with `{certificationState: 'certified', certifiedBy}`; "Reject" calls with `{certificationState: 'rejected'}`; both update local state without page reload
- **Done when:** Hypothesis inspection panel has Confirm / Reject / Edit buttons (FR-RE-13); edit opens inline text field; evidence shown with file:line links; `certifiedBy` populated from authenticated user; optimistic UI update; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** LOW

---

### TASK-033: Implement tenant onboarding wizard (FR-MT-06)

- **Layer:** delivery
- **Dependencies:** TASK-029, TASK-017, TASK-006
- **Verification:** `cd apps/web && npm run test` — wizard renders 5 steps; completing step 1 (IdP config) calls `POST /tenants/:id/onboarding/step1`; step 3 (repo enrollment) calls `POST /ingestion/enrol`; each step shows completion status from `TenantOnboardingStatus`
- **Done when:** `/onboarding` wizard walks through all 5 FR-MT-06 steps; each step: shows instructions, action button, completion gate; cannot skip to step N+1 until step N complete; `TenantOnboardingStatus` record updates drive step status; `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** LOW

---

### TASK-034: Implement `apps/vscode-extension` — project scaffold

- **Layer:** delivery
- **Dependencies:** TASK-003
- **Verification:** `cd apps/vscode-extension && npm run compile` — exits 0; `vsce package` produces a `.vsix` file; `code --install-extension keel-*.vsix && code --list-extensions` shows `keel.keel-vscode`
- **Done when:** VS Code extension scaffolded (`vscode.ExtensionContext`, `activate`/`deactivate`); TypeScript strict; connects to local MCP server (configurable `KEEL_MCP_URL` in extension settings); `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** MEDIUM (VS Code extension API has sandboxing constraints for MCP access)

---

### TASK-035: Implement VS Code extension — inline drift advisory

- **Layer:** delivery
- **Dependencies:** TASK-034, TASK-023
- **Verification:** Open a TypeScript file in VS Code with the extension installed and Keel connected; function that drifts from AaC target shows amber squiggle with message "Drift advisory: this function diverges from AaC target — view details"; clicking shows drift detail in Problems panel
- **Done when:** Extension subscribes to `onDidSaveTextDocument`; queries Graph Query Service for drift items affecting the saved file; renders as VS Code `Diagnostic` (severity: Warning, source: 'Keel'); clicking diagnostic opens code map at the relevant node; does not fire on every keystroke (debounced, fires on save); `npm run typecheck` exits 0
- **Effort:** L
- **Risk:** MEDIUM

---

### TASK-036: Implement VS Code extension — code-map quick-query

- **Layer:** delivery
- **Dependencies:** TASK-034, TASK-022
- **Verification:** Right-click on a function name in a TypeScript file → "Keel: What calls this?" → Quick Pick shows callers from Graph Query Service; "Keel: Is there already a util for this?" → text input → Quick Pick shows matching CodeNodes
- **Done when:** Two commands registered: `keel.whatCallsThis` and `keel.findExistingUtil`; both call Graph Query Service via MCP; results shown in VS Code Quick Pick; selected result opens the file at the correct line via `vscode.workspace.openTextDocument`; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** LOW

---

### TASK-037: Implement MCP Server (`services/mcp-server`)

- **Layer:** delivery
- **Dependencies:** TASK-022, TASK-020
- **Verification:** `cd services/mcp-server && npm test` — MCP client connects via stdio; calls `graph_search` tool with `{query: 'calculateTax', appId}`; receives `CodeNode[]` response; calls `context_retrieve` tool; receives `ContextEntry[]`
- **Done when:** MCP server exposes tools: `graph_search`, `graph_callgraph`, `graph_freshness`, `context_retrieve`, `aac_drift`; all tools authenticate via API Gateway with a service token; usable by both VS Code extension and the local ai-sdlc CLI harness; `npm run typecheck` exits 0
- **Effort:** M
- **Risk:** LOW

---

## Phase 5 — Quality, Observability & Hardening

### TASK-038: Add structured logging and OpenTelemetry to all services

- **Layer:** crosscutting
- **Dependencies:** TASK-027 onwards (all services built)
- **Verification:** `docker compose up && curl -X POST localhost:3001/ingestion/enrol -d '...'` — structured JSON log lines appear with `traceId`, `spanId`, `tenantId`, `service`, `level`; OTel spans appear in Grafana/CloudWatch
- **Done when:** All 8 services emit structured JSON logs (pino) with `{traceId, spanId, tenantId, service, level, msg, durationMs}`; OTel spans for all HTTP handlers + Neo4j queries + LSP calls; no `console.log` in production code; sensitive fields (JWT, body content) never logged
- **Effort:** M
- **Risk:** LOW

---

### TASK-039: Add metrics instrumentation to RE Ingestion Service

- **Layer:** crosscutting
- **Dependencies:** TASK-038, TASK-014c
- **Verification:** `curl localhost:9090/metrics | grep keel_` — metrics present: `keel_ingestion_files_processed_total`, `keel_ingestion_duration_seconds`, `keel_graph_nodes_written_total`, `keel_lsp_calls_total`, `keel_lsp_errors_total`
- **Done when:** RE Ingestion Service emits: files processed count, ingestion duration histogram, graph node write count, LSP call count + error count, secret scan findings count; all metrics labelled with `{tenantId, language, status}`
- **Effort:** S
- **Risk:** LOW

---

### TASK-040: Write unit tests for all domain entities and use cases

- **Layer:** test
- **Dependencies:** All domain + application tasks complete
- **Verification:** `npm run test --workspaces -- --coverage` — coverage report shows ≥ 80% coverage across all services; no test suite has < 70% coverage
- **Done when:** Unit tests for: `CodeNodeNormaliser` (TASK-012), LSP adapters (TASK-009/010), graph delta writer (TASK-013), context retrieval + taint (TASK-020), AaC diff (TASK-023), model router budget enforcement (TASK-026); all tests pass; `npm run test` exits 0 in CI
- **Effort:** L
- **Risk:** LOW

---

### TASK-041: Write integration tests for RE pipeline end-to-end

- **Layer:** test
- **Dependencies:** TASK-014c, TASK-015, TASK-016
- **Verification:** `npm run test:integration -- --testPathPattern=re-pipeline` — test uses a real TypeScript fixture repo (small, checked in); pushes a mock webhook event; waits for pipeline to complete; asserts CodeNodes exist in test Neo4j; asserts L2 hypotheses generated; asserts secret scan clean
- **Done when:** Integration test suite covers the full L1 + thin L2 pipeline using real (not mocked) Tree-sitter, LSP adapter, and a local Neo4j test instance; test is deterministic (same input → same graph); test completes in < 60s
- **Effort:** L
- **Risk:** MEDIUM

---

### TASK-042: Write integration tests for context retrieval and taint

- **Layer:** test
- **Dependencies:** TASK-020, TASK-025
- **Verification:** `npm run test:integration -- --testPathPattern=context-taint` — test: insert context entry with taint `{classification: 'confidential'}`; attempt retrieval as `BuildAgent`; OPA policy denies; verify 403 returned; verify no content leaked in error response
- **Done when:** Integration tests cover all taint scenarios in the OPA policy; false-negative is a test failure (if a tainted entry leaks, test fails); tests run against real OPA instance (not mocked)
- **Effort:** M
- **Risk:** HIGH

---

### TASK-043: Write E2E test for the full enrolment → graph → dashboard flow

- **Layer:** test
- **Dependencies:** TASK-033, TASK-031
- **Verification:** `npm run test:e2e` — Playwright test: enrol a test repo via the onboarding wizard → wait for ingestion → navigate to code map → assert ≥ 1 CodeNode visible → click a node → assert inspection panel shows correct fields → check advisory posture dashboard shows freshness badge green
- **Done when:** Playwright E2E test covers the core user journey (enrolment → ingestion → code map → advisory dashboard); runs against a locally-deployed stack (`docker compose up`); completes in < 3 minutes
- **Effort:** L
- **Risk:** MEDIUM

---

### TASK-044: Security hardening pass

- **Layer:** crosscutting
- **Dependencies:** All delivery tasks complete
- **Verification:** `npm run audit` — 0 critical, 0 high vulnerabilities; `gitleaks detect --source .` — 0 findings; `npm run test:security` — OWASP ZAP baseline scan on API Gateway returns 0 high/critical alerts
- **Done when:** All dependencies scanned (npm audit clean); no secrets in repo (gitleaks clean); input validation on all external-facing endpoints (joi or zod); CORS configured (allow-list only); security headers set (helmet.js); rate limiting tested; HMAC webhook validation tested (TASK-007)
- **Effort:** M
- **Risk:** HIGH

---

### TASK-045: Write and validate all database rollback migrations

- **Layer:** data
- **Dependencies:** TASK-006
- **Verification:** `npm run migrate:up && npm run migrate:down && npm run migrate:up` — all three commands exit 0; final state matches original forward migration schema; no data loss on rollback (for seed data)
- **Done when:** Every forward migration has a corresponding tested rollback; rollback tested in isolation against a clean DB; CI runs `migrate:up → migrate:down → migrate:up` as a smoke test on every PR
- **Effort:** M
- **Risk:** MEDIUM

---

### TASK-046: Infrastructure as Code — Terraform modules for Phase 1

- **Layer:** crosscutting
- **Dependencies:** All services built
- **Verification:** `cd infra/terraform && terraform plan` — 0 errors, plan shows expected resources; `terraform apply` on a test AWS account → all services reachable via API Gateway; `terraform destroy` cleans up cleanly
- **Done when:** Terraform modules for: ECS Fargate cluster (all 8 services), RDS Postgres 15 + pgvector, ECR repositories, ALB + target groups, CloudWatch log groups, IAM roles (least-privilege per service), environment variables via SSM Parameter Store; no hardcoded secrets in Terraform; `terraform validate` exits 0
- **Effort:** L
- **Risk:** MEDIUM

---

### TASK-047: Write OpenAPI spec for all Phase 1 API endpoints

- **Layer:** crosscutting
- **Dependencies:** All delivery tasks
- **Verification:** `cd docs && npx @redocly/cli lint openapi.yaml` — 0 errors, 0 warnings; all endpoints documented with request/response schemas and example values
- **Done when:** `docs/openapi.yaml` covers all Phase 1 endpoints across all services; request/response schemas reference `shared-types`; examples match test fixtures; CI validates spec on every PR
- **Effort:** M
- **Risk:** LOW

---

## Dependency Graph

```mermaid
flowchart TD
    T001[TASK-001: CI pipeline] --> T002[TASK-002: Pre-commit hooks]
    T003[TASK-003: shared-types] --> T004[TASK-004: neo4j-client]
    T003 --> T005[TASK-005: pg-client]
    T004 & T005 --> T006[TASK-006: DB migrations]

    %% RE Pipeline
    T006 --> T007[TASK-007: Webhook receiver]
    T007 --> T008[TASK-008: Polling scheduler]
    T003 --> T009[TASK-009: LSP adapter TS]
    T009 --> T010[TASK-010: LSP adapter Python]
    T003 --> T011[TASK-011: Tree-sitter parser]
    T009 & T010 & T011 --> T012[TASK-012: Normaliser]
    T004 & T012 --> T013[TASK-013: Graph delta writer]
    T007 & T012 & T013 --> T014a[TASK-014a: Orchestrator skeleton]
    T014a --> T014b[TASK-014b: Parallel dispatch]
    T014b & T006 --> T014c[TASK-014c: Status tracking]
    T013 --> T015[TASK-015: L2 tests-as-specs]
    T015 --> T016[TASK-016: Back-translation]
    T014a & T006 --> T017[TASK-017: Repo enrolment]
    T014b --> T018[TASK-018: Secret scan]

    %% Context + Graph Query
    T004 & T005 & T006 --> T019[TASK-019: Context CRUD]
    T019 --> T020[TASK-020: Context retrieval + taint]
    T020 --> T021[TASK-021: Semantic search]
    T004 & T013 --> T022[TASK-022: Graph query]
    T022 --> T023[TASK-023: AaC drift]
    T023 & T006 --> T024[TASK-024: Freshness]
    T025[TASK-025: OPA] --> T020
    T020 & T025 --> T026[TASK-026: Model Router]
    T003 & T025 --> T027[TASK-027: API Gateway]

    %% Web + Extension
    T003 & T027 --> T029[TASK-029: Web scaffold]
    T029 & T023 & T024 --> T030[TASK-030: Posture dashboard]
    T029 & T022 --> T031[TASK-031: Code map]
    T031 & T021 --> T032[TASK-032: Certification UI]
    T029 & T017 & T006 --> T033[TASK-033: Onboarding wizard]
    T003 --> T034[TASK-034: VSCode scaffold]
    T034 & T023 --> T035[TASK-035: Drift advisory]
    T034 & T022 --> T036[TASK-036: Quick-query]
    T022 & T020 --> T037[TASK-037: MCP Server]

    %% Quality
    T038[TASK-038: Logging + OTel]
    T039[TASK-039: Metrics]
    T040[TASK-040: Unit tests]
    T041[TASK-041: RE integration tests]
    T042[TASK-042: Taint integration tests]
    T043[TASK-043: E2E test]
    T044[TASK-044: Security hardening]
    T045[TASK-045: Rollback migrations]
    T046[TASK-046: Terraform]
    T047[TASK-047: OpenAPI spec]

    T028[TASK-028: Jira connector]
    T006 & T027 --> T028
```

---

## Risk Register

| RISK | LIKELIHOOD | IMPACT | MITIGATION |
|---|---|---|---|
| LSP server crash stalls ingestion pipeline | HIGH | HIGH | Crash → restart (3x), then skip file + advisory; TASK-009 must test crash scenario |
| Neo4j write contention under high commit volume | MEDIUM | HIGH | Batch writes per 50 nodes; per-tenant DB connection pools; load-test before GA (FUTURE-WORK S1) |
| Tree-sitter + LSP disagree on symbol boundaries | MEDIUM | MEDIUM | Merger unit tests cover known disagreements; LSP takes precedence for type info |
| taint egress OPA false negative (data leak) | LOW | CRITICAL | Integration tests cover all taint scenarios; code review required for all OPA policy changes |
| pgvector dimensionality lock-in (1536d) | LOW | MEDIUM | Dimensionality pinned in `Tenant.embeddingModelVersion`; upgrade path requires governance approval (FR-ING-03a) |
| VS Code extension MCP sandboxing | MEDIUM | MEDIUM | Extension calls local MCP server (same machine); no cross-origin issues; test on Windows + Mac |
| Phase 1 isolation marketed as physical | LOW | HIGH | Marketing review gate: `logical isolation only` must appear in all customer-facing materials (see PRD §14) |
| pyright LSP mode instability | MEDIUM | MEDIUM | pyright LSP is production but less battle-tested than typescript-language-server; integration tests cover version pinning |
| GitHub webhook replay attacks | LOW | HIGH | HMAC-SHA256 validation required (TASK-007); timestamp check to reject replays > 5 minutes old |
| L2 back-translation test runner escaping isolation | LOW | CRITICAL | Test runner spawns in ephemeral container (Docker); no production secrets injected; 5-min timeout enforced |

---

## Definition of Done — Phase 1 Complete

All of the following must be true:
- [ ] All 47 tasks marked complete with green CI
- [ ] One real design-partner repo enrolled and L1 graph visible in web dashboard
- [ ] `npm run test --workspaces` exits 0 with ≥ 80% coverage across all services
- [ ] `npm run test:integration` exits 0 (RE pipeline, taint, Jira sync)
- [ ] `npm run test:e2e` exits 0 (enrolment → graph → dashboard Playwright flow)
- [ ] `terraform apply` succeeds on a clean AWS account
- [ ] OpenAPI spec validated (redocly lint exits 0)
- [ ] Security hardening complete (npm audit clean, gitleaks clean, ZAP baseline 0 high/critical)
- [ ] No regulatory-tenant language in any customer-facing material (logical isolation only)
- [ ] Advisory posture dashboard shows at least one enrolled repo with green freshness badge

---

## Parallelisable Task Sets

These groups have no dependencies on each other and can run concurrently:

| Group | Tasks | Can run in parallel with |
|---|---|---|
| A: Shared infra | TASK-001..006 | Must all complete before any service work |
| B: LSP adapters | TASK-009, TASK-010, TASK-011 | Can all run in parallel |
| C: Context + Graph Query + OPA | TASK-019..025 | Can run in parallel with RE pipeline (TASK-013..018) |
| D: Jira Connector | TASK-028 | Can run alongside web/extension work |
| E: Web + Extension | TASK-029..037 | Can run in parallel with quality tasks |
| F: Quality | TASK-038..047 | Blocked on services being built; F tasks can run in parallel with each other |
