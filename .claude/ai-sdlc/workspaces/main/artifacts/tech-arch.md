# Keel — Technical Architecture
**Version:** 1.0.0
**Date:** 2026-06-21
**Phase:** design (tech-arch)
**Status:** Draft — ready for plan phase input
**Inputs:** AI-PDLC-Platform-PRD.md v0.3, data-model.md v1.0.0, prd-gap-analysis.md (35 findings), state.json resolved decisions

---

## Change History

| Version | Date | Author | Summary |
|---|---|---|---|
| 1.0.0 | 2026-06-21 | SDLC Solution Architect Agent | Initial tech-arch — all 10 DM-OQ items resolved, 5 ADR stubs produced |

---

## Phase Tags

Throughout this document, `[Phase 1]` means the item is in scope for the MVP. `[Phase 2]` means it is explicitly deferred. Items with no tag apply to both.

---

## 1. C4 Level 1 — System Context Diagram

```
  External Actors                   KEEL PLATFORM                        External Systems
  ================                  ==============================        ================

  [Product Owner]  -------->  +--------------------------------------------+  <---->  [GitHub / GitLab]
  [Tech Lead]      -------->  |                                            |           (webhooks, read access,
  [Architect]      -------->  |              K E E L                       |            PR creation)
  [Engineer]       -------->  |                                            |
  [QA Architect]   -------->  |  Knowledge & Context Fabric                |  <---->  [Jira]
  [Security Eng]   -------->  |  Intent Plane (Phase 2)                    |           (bi-directional work-item
  [Eng Leadership] -------->  |  Control Plane                             |            sync)  [Phase 1]
  [Platform Owner] -------->  |  Execution Plane (CLI via MCP)  [Phase 1]  |
                              |                                            |  <---->  [AI Model Providers]
                              |  Read-only Web UI  [Phase 1]               |           (Anthropic, OpenAI,
                              |                                            |            self-hosted via API)
  [CLI / IDE]      -------->  |  MCP Server (local harness gateway)        |           [Phase 1: single primary]
  (engineer's                 |  [Phase 1]                                 |
   local machine)             +--------------------------------------------+  <---->  [SSO / OIDC Provider]
                                         ^                                            (enterprise IdP,
                                         |                                             SCIM provisioning)
                                         v
                                  [OTel Collector]  ------>  [Dynatrace]
                                  (self-hosted,               (APM, traces,
                                   platform telemetry)         distributed
                                                               tracing)
```

**Actors and their primary interaction:**

| Actor | Interaction |
|---|---|
| Product Owner / Founder-in-residence | Web UI (Phase 2: ideation studio); Phase 1: advisory posture dashboard |
| Tech Lead / Architect | Web UI (code map, AaC posture, semantic search); MCP via CLI harness |
| Engineer | CLI harness (MCP queries to Keel graph/context); Web UI read-only |
| QA Architect | Web UI (coverage posture, test coverage map) |
| Security Engineer | Web UI (CVE posture, advisory dashboard) |
| Eng Leadership | Web UI (portfolio dashboards, governance posture) |
| Platform / Governance Owner | Admin UI (tenant config, policy management, RBAC) |

---

## 2. C4 Level 2 — Container Diagram [Phase 1]

```
+----------------------------------------------------------------------------------------------------------------------------------+
|  KEEL PLATFORM  (AWS VPC — private/public subnets)                                                                               |
|                                                                                                                                  |
|  PUBLIC SUBNET                                                                                                                   |
|  +--------------------+    +-------------------+                                                                                 |
|  |  ALB / WAF         |    |  MCP Server        |  [Phase 1]                                                                    |
|  |  (AWS ALB + WAF)   |    |  Node.js / TS      |  Knowledge & Context Fabric                                                   |
|  |  TLS termination   |    |  Exposes MCP tools |  Exposes graph query, context,                                                |
|  |  rate limiting     |    |  to local CLI      |  and semantic search to local                                                 |
|  +---+----------------+    +---+----------------+  ai-sdlc harness via stdio/HTTP                                                |
|      |                         |                                                                                                  |
|  PRIVATE SUBNET                |                                                                                                  |
|  +---v--------------------+    |   +---------------------+   +-------------------------+                                         |
|  |  API Gateway           |    |   |  Web UI [Phase 1]   |   |  RE Ingestion Service   |  [Phase 1]                             |
|  |  (Node.js / Express)   +------->|  Next.js (SSR)      |   |  Node.js / TypeScript   |  Knowledge & Context Fabric            |
|  |  Control Plane         |    |   |  Read-only: code    |   |  Webhook receiver,      |                                        |
|  |  Auth (OIDC JWT),      |    |   |  map, semantic      |   |  LSP adapter, Tree-     |                                        |
|  |  RBAC, rate limit,     |    |   |  search, advisory   |   |  sitter parser,         |                                        |
|  |  audit logging         |    |   |  posture dashboard  |   |  normaliser, graph      |                                        |
|  +---+--------------------+    |   +---+-----------------+   |  delta writer           |                                        |
|      |                         |       |                      +---+---------------------+                                        |
|      |                         |       |                          |                                                               |
|  +---v-----------------------+ |   +---v-----------------+   +---v---------------------+   +--------------------------------+   |
|  |  Graph Query Service      | |   |  Context Service    |   |  Git Integration        |   |  Jira Connector  [Phase 1]     |   |
|  |  [Phase 1]                | |   |  [Phase 1]          |   |  Layer  [Phase 1]       |   |  Node.js / TS                  |   |
|  |  Node.js / TypeScript     | |   |  Node.js / TypeScript   |  Node.js / TS           |   |  Control Plane                 |   |
|  |  Knowledge & Context Fabric   |  Context Library &  |   |  GitHub webhook         |   |  Bi-directional Jira sync      |   |
|  |  Cypher queries, semantic  |   |  pgvector retrieval |   |  receiver, polling      |   |  WorkItem mirroring,           |   |
|  |  search, call-graph        |   |  Context assembly   |   |  scheduler, diff        |   |  SyncPolicy enforcement        |   |
|  |  traversal, AaC diff       |   |  priority stack,    |   |  computation            |   +----+---------------------------+   |
|  +---+-----------------------+ |   |  taint evaluation   |   +---+---------------------+        |                               |
|      |                         |   +---+-----------------+       |                               |                               |
|      |   +---------------------+       |                         |    +-------------------------+ |                               |
|      |   |  Model Router       |  [Phase 1]                      |    |  Policy Engine (OPA)    | |                               |
|      |   |  [Phase 1]          |       |                         |    |  [Phase 1]              | |                               |
|      |   |  Node.js / TypeScript    |  |                         |    |  Control Plane          | |                               |
|      |   |  Control Plane      |       |                         |    |  OPA server (sidecar)   | |                               |
|      |   |  Context assembly,  |       |                         |    |  Rego taint check,      | |                               |
|      |   |  taint egress check,|       |                         |    |  privilege validation,  | |                               |
|      |   |  budget enforcement,|       |                         |    |  policy-as-code gates   | |                               |
|      |   |  fallback, dispatch |       |                         |    +-----+-------------------+ |                               |
|      |   +---------+----------+        |                         |          |                      |                               |
|      |             |                   |                         |          |                      |                               |
|  DATA TIER         |                   |                         |          |                      |                               |
|  +---v-------------v---+   +-----------v---------+   +----------v----------+                      |                               |
|  |  Neo4j Cluster      |   |  RDS Postgres        |   |  S3 Artifact Store  |                     |                               |
|  |  [Phase 1]          |   |  [Phase 1]           |   |  [Phase 1]          |                     |                               |
|  |  Neo4j 5.x          |   |  Postgres 15 +       |   |  AWS S3             |                     |                               |
|  |  One DB per tenant  |   |  pgvector extension  |   |  Git artifact cache,|                     |                               |
|  |  Knowledge & Context|   |  Knowledge Fabric    |   |  ingestion staging, |                     |                               |
|  |  Fabric             |   |  (context vectors)   |   |  OCI container      |                     |                               |
|  |  Code graph, intent |   |  + Operational DB    |   |  images for test    |                     |                               |
|  |  hierarchy, AaC,    |   |  (sessions, model    |   |  execution          |                     |                               |
|  |  L1 CodeNodes,      |   |  calls, audit,       |   +---------------------+                     |                               |
|  |  context metadata   |   |  bypass events)      |                                               |                               |
|  +---------------------+   +---------------------+                                                |                               |
|                                                                                                    |                               |
|  +--------------------------------------------------------------------------------------------+    |                               |
|  |  OTel Collector (self-hosted)  — platform telemetry, traces, metrics  [Phase 1]           |----+                               |
|  +--------------------------------------------------------------------------------------------+                                    |
|                                                                                                                                  |
+----------------------------------------------------------------------------------------------------------------------------------+

External: GitHub, Jira (Phase 1), AI Model Providers, SSO/OIDC IdP, Dynatrace
```

**Container summary:**

| Container | Plane | Technology | Primary Responsibility |
|---|---|---|---|
| ALB / WAF | Infra | AWS ALB + WAF | TLS termination, WAF rules, rate limiting, routing |
| API Gateway | Control | Node.js + Express + TypeScript | Auth (OIDC JWT validation), RBAC, audit logging, request routing to downstream services |
| Web UI | Knowledge Fabric / UX | Next.js 14 (SSR) + TypeScript | Read-only: code map, semantic search, advisory posture dashboard |
| MCP Server | Knowledge Fabric | Node.js + TypeScript | Exposes Keel graph/context queries as MCP tools to the local ai-sdlc CLI harness |
| RE Ingestion Service | Knowledge Fabric | Node.js + TypeScript | Webhook receiver, file diff, LSP adapter, Tree-sitter parsing, graph delta writer |
| Graph Query Service | Knowledge Fabric | Node.js + TypeScript | Cypher queries, semantic search (pgvector), call-graph traversal, AaC diff |
| Context Service | Knowledge Fabric | Node.js + TypeScript | Context retrieval, priority-stack assembly, taint evaluation, vector search |
| Model Router | Control | Node.js + TypeScript | Context assembly, OPA taint egress check, budget enforcement, model dispatch, fallback |
| Policy Engine (OPA) | Control | OPA + Rego (sidecar) | Taint policy, privilege validation, standards enforcement |
| Git Integration Layer | Knowledge Fabric | Node.js + TypeScript | GitHub webhook receiver, polling scheduler, SHA diff, file fetch |
| Jira Connector | Control | Node.js + TypeScript | Bi-directional Jira sync, SyncPolicy enforcement, conflict detection |
| Neo4j Cluster | Knowledge Fabric | Neo4j 5.x (multi-database) | Code knowledge graph, intent hierarchy, AaC, context metadata |
| RDS Postgres + pgvector | Knowledge Fabric / Control | Postgres 15 + pgvector | Context vectors, operational records (sessions, model calls, audit, bypass events) |
| S3 Artifact Store | Infra | AWS S3 | Git artifact cache, ingestion staging, OCI images |
| OTel Collector | Observability | OTel (self-hosted) | Platform telemetry collection, forwarding to Dynatrace |

---

## 3. C4 Level 3 — Component Breakdown

### 3.1 RE Ingestion Service [Phase 1]

The RE Ingestion Service is the moat's engine — converting a git push event into a deterministic Neo4j knowledge graph.

```
  RE INGESTION SERVICE
  +------------------------------------------------------------------+
  |                                                                  |
  |  +--------------------+    +---------------------------+         |
  |  |  Webhook Receiver  |    |  Polling Scheduler        |         |
  |  |  (Express HTTP)    |    |  (node-cron, 6h default)  |         |
  |  |  Receives GitHub   |    |  Polls enrolled repos for |         |
  |  |  push events,      |    |  SHA drift vs last-       |         |
  |  |  validates HMAC    |    |  ingested SHA per FR-RE-18|         |
  |  +----+---------------+    +-----------+---------------+         |
  |       |                                |                         |
  |       +------------+------------------+                          |
  |                    v                                             |
  |  +-------------------------------+                               |
  |  |  Ingestion Event Queue        |                               |
  |  |  (in-process queue; SQS       |                               |
  |  |  for Phase 2 scale-out)       |                               |
  |  |  Event: {appId, branch,       |                               |
  |  |   headSha, triggeredBy}       |                               |
  |  +------+------------------------+                               |
  |         |                                                        |
  |         v                                                        |
  |  +-------------------------------+                               |
  |  |  Diff Computation Engine      |                               |
  |  |  Fetches changed files from   |                               |
  |  |  GitHub API (commits between  |                               |
  |  |  lastIngestedSha and headSha) |                               |
  |  |  Produces: changedFilePaths[] |                               |
  |  |  deletedFilePaths[]           |                               |
  |  +------+------------------------+                               |
  |         |                                                        |
  |         v                                                        |
  |  +-------------------------------+   +-----------------------+   |
  |  |  LSP Adapter                  |   |  Tree-sitter Parser   |   |
  |  |  Manages LSP server lifecycle |   |  Runs in parallel     |   |
  |  |  per language                 |   |  with LSP analysis    |   |
  |  |  Phase 1: typescript-language-|   |  Produces fine-       |   |
  |  |  server, pyright              |   |  grained AST detail:  |   |
  |  |  Issues LSP requests per file |   |  decorators, type     |   |
  |  |  Normalises LSP responses to  |   |  annotations, barrel  |   |
  |  |  CodeNode candidate structs   |   |  file detection,      |   |
  |  +------+------------------------+   |  complexity calc      |   |
  |         |                            +-----------+-----------+   |
  |         |                                        |               |
  |         +-------------+---------------------------+              |
  |                       v                                          |
  |  +------------------------------------+                          |
  |  |  Normaliser                        |                          |
  |  |  Merges LSP + Tree-sitter output   |                          |
  |  |  per file into canonical CodeNode  |                          |
  |  |  structs                           |                          |
  |  |  Validates: no raw LSP JSON stored,|                          |
  |  |  lspSymbolKind = normalised enum,  |                          |
  |  |  treeSitterType = raw string       |                          |
  |  |  Language-specific field population|                          |
  |  +------+-----------------------------+                          |
  |         |                                                        |
  |         v                                                        |
  |  +------------------------------------+                          |
  |  |  Graph Delta Writer                |                          |
  |  |  Computes node/edge delta vs       |                          |
  |  |  existing Neo4j L1 graph           |                          |
  |  |  MERGE on nodeId (stable UUID)     |                          |
  |  |  Deleted files: soft-delete nodes  |                          |
  |  |  New/changed: upsert CodeNodes     |                          |
  |  |  Recompute CodeEdge relationships  |                          |
  |  |  Updates Application.lastIngested* |                          |
  |  |  Emits staleness events for L2     |                          |
  |  |  hypotheses whose EvidenceEdges    |                          |
  |  |  reference changed CodeNodes       |                          |
  |  +------+-----------------------------+                          |
  |         |                                                        |
  |         v                                                        |
  |  +------------------------------------+                          |
  |  |  Ingest Run Recorder               |                          |
  |  |  Writes ingestRunId to all nodes   |                          |
  |  |  written in this pass              |                          |
  |  |  Updates Application.lastIngested  |                          |
  |  |  Sha + lastIngestedAt              |                          |
  |  |  Emits OTel span (phase timings,   |                          |
  |  |  node counts, error counts)        |                          |
  |  +------------------------------------+                          |
  |                                                                  |
  |  Cross-cutting: Error Handling & Retry                           |
  |  - LSP server crash: restart and retry affected files (max 3x)   |
  |  - Tree-sitter parse error: log advisory, skip file, continue   |
  |  - Neo4j write failure: transactional rollback, requeue event    |
  |  - Partial ingestion: graph is still queryable for already-      |
  |    written nodes (progressive availability per FR-RE-15)         |
  +------------------------------------------------------------------+
        |                          |
        v                          v
  [Neo4j Cluster]          [RDS Postgres]
  (CodeNode, CodeEdge      (ingestRunId audit,
   L1 graph writes)         Application metadata)
```

### 3.2 Model Router [Phase 1]

The Model Router is the single egress point where context meets a model — the platform's most security-critical component.

```
  MODEL ROUTER
  +------------------------------------------------------------------+
  |                                                                  |
  |  CONTEXT ASSEMBLY PIPELINE                                       |
  |  +----------------------------------------------------------+    |
  |  |  1. Priority Stack Loader                                |    |
  |  |     Reads AgentRole.contextPriorityStack for the         |    |
  |  |     calling agent role (from Postgres)                   |    |
  |  |     Default build-agent stack (highest→lowest):          |    |
  |  |     - system prompt                                      |    |
  |  |     - AaC constraints                                    |    |
  |  |     - certified ContextEntries (pgvector retrieval)      |    |
  |  |     - RE graph results (Graph Query Service call)        |    |
  |  |     - standards registry entries                         |    |
  |  |     - uncertified ContextEntries                         |    |
  |  |                                                          |    |
  |  |  2. Taint Aggregator                                     |    |
  |  |     For each context object retrieved, reads its taint   |    |
  |  |     {tenant, scope, classification, residency}           |    |
  |  |     Computes aggregate prompt taint: most restrictive    |    |
  |  |     value on each dimension across all inputs            |    |
  |  |     (monotonic propagation per FR-MOD-05)                |    |
  |  |                                                          |    |
  |  |  3. Truncation Engine                                    |    |
  |  |     Measures assembled context token count               |    |
  |  |     If > 75% of model context window:                    |    |
  |  |       Drop from bottom of priority stack                 |    |
  |  |       Log ContextTruncated event (Postgres)              |    |
  |  |       Record tiersIncluded, tiersTruncated in            |    |
  |  |       ModelCall.contextAssembly JSONB                    |    |
  |  +----------------------------------------------------------+    |
  |                                                                  |
  |  POLICY ENFORCEMENT POINT (OPA call)                            |
  |  +----------------------------------------------------------+    |
  |  |  Egress Taint Check (synchronous OPA/Rego evaluation)    |    |
  |  |  Input: {aggregateTaint, targetProvider, targetModel,    |    |
  |  |          tenantId, agentRole}                            |    |
  |  |  Rego rule: cross_tenant_check (see §6 for detail)       |    |
  |  |  ALLOW: same-tenant context, approved provider           |    |
  |  |  DENY: cross-tenant taint, residency mismatch,           |    |
  |  |        out-of-boundary model for classification level    |    |
  |  |  On DENY: log critical audit event, raise exception,     |    |
  |  |           no model call dispatched                       |    |
  |  +----------------------------------------------------------+    |
  |                                                                  |
  |  BUDGET ENFORCEMENT                                              |
  |  +----------------------------------------------------------+    |
  |  |  Pre-dispatch budget check (Postgres Session read)        |    |
  |  |  - If Session.budgetState = exhausted: raise             |    |
  |  |    BudgetExceeded, no dispatch                           |    |
  |  |  - If totalTokensSpent > 95% of budgetCap:              |    |
  |  |    Set budgetState = paused, emit BudgetEvent            |    |
  |  |    Surface to human, await approval before dispatch      |    |
  |  |  - If totalTokensSpent > 80% of budgetCap:              |    |
  |  |    Set budgetState = warned, emit BudgetEvent            |    |
  |  |    Dispatch proceeds (warn only)                         |    |
  |  +----------------------------------------------------------+    |
  |                                                                  |
  |  MODEL DISPATCH                                                  |
  |  +----------------------------------------------------------+    |
  |  |  Version Pin Resolver                                    |    |
  |  |    Reads AgentRole.pinnedModelVersion                    |    |
  |  |    Validates pinned version still active with provider   |    |
  |  |    If provider has updated: trigger regression suite     |    |
  |  |    (async; hold dispatch or use previous pin until       |    |
  |  |    suite completes and tenant confirms)                  |    |
  |  |                                                          |    |
  |  |  Provider Dispatch (via provider SDK)                    |    |
  |  |    Sends assembled, taint-checked, truncated prompt      |    |
  |  |    Records ModelCall in Postgres (pre-dispatch)          |    |
  |  |    On success: update ModelCall with token counts,       |    |
  |  |    latency, cost; increment Session.totalTokensSpent     |    |
  |  |                                                          |    |
  |  |  Fallback Handler                                        |    |
  |  |    On provider error / timeout (AgentRole.fallback-      |    |
  |  |    Hierarchy):                                           |    |
  |  |    1. Primary: configured model                          |    |
  |  |    2. Secondary: mid-tier fallback model                 |    |
  |  |    3. Tertiary: deterministic-only mode                  |    |
  |  |       (graph-diff, link-existence, static checklist)     |    |
  |  |    Circuit breaker: after 3 consecutive failures,        |    |
  |  |    open circuit for 60s before retry                     |    |
  |  |    Log ModelFallbackEvent (Postgres) on any degradation  |    |
  |  |    Surface on tenant dashboard                           |    |
  |  +----------------------------------------------------------+    |
  |                                                                  |
  |  Post-dispatch injection sanitisation:                           |
  |  Strip known adversarial prompt-injection patterns from          |
  |  model response before returning to calling agent               |
  +------------------------------------------------------------------+
        |                          |
        v                          v
  [OPA sidecar]            [RDS Postgres]
  (taint policy            (ModelCall, Session,
   evaluation)              BudgetEvent writes)
```

---

## 4. Service Decomposition

### 4.1 API Gateway [Phase 1]

**Plane:** Control  
**Technology:** Node.js 20 LTS + Express + TypeScript, hosted on ECS Fargate  
**Primary Responsibility:** Single entry point for all external traffic. Validates OIDC JWT tokens (SSO), enforces RBAC per AgentRole privilege matrix, rate limits per tenant, logs every request to the operational audit trail, and routes to downstream services.

**APIs Exposed:**
- All downstream service APIs are proxied through this gateway
- Adds `X-Tenant-Id` and `X-Actor-Id` headers to downstream calls after auth validation
- Rate limit: 1000 req/min per tenant (configurable)

**Dependencies:**
- SSO/OIDC provider (JWT validation via JWKS endpoint)
- OPA Policy Engine (privilege check per route)
- RDS Postgres (audit log writes, session validation)

**Scaling:** ECS Fargate, horizontal auto-scaling on CPU > 70%. Stateless — no session affinity required.

**Phase 1 / Phase 2 boundary:** Phase 1 serves all API traffic. Phase 2 adds WebSocket support for real-time code map updates.

---

### 4.2 Web UI [Phase 1]

**Plane:** Knowledge Fabric / UX  
**Technology:** Next.js 14 (App Router, SSR) + TypeScript + Tailwind CSS, hosted on ECS Fargate  
**Primary Responsibility:** Read-only web interface. Phase 1 surfaces: interactive code map (file/module treemap), semantic search over L1 graph, advisory posture dashboard (drift posture, graph freshness, CVE posture), GraphStale alerts.

**APIs Exposed:** None (BFF pattern deferred to Phase 2 — the UI calls the API Gateway directly)

**Dependencies:**
- API Gateway (all data fetched via REST)

**Scaling:** ECS Fargate. Read-only UI; stateless. Phase 2 adds real-time WebSocket updates for code map certification events.

**Phase 1 / Phase 2 boundary:** Phase 1 is strictly read-only. Phase 2 adds write actions (context entry management, AaC authoring), ideation studio, and real-time collaborative presence.

---

### 4.3 RE Ingestion Service [Phase 1]

**Plane:** Knowledge Fabric  
**Technology:** Node.js 20 LTS + TypeScript, ECS Fargate tasks (worker pool)  
**Primary Responsibility:** Full L1 RE pipeline: webhook reception → diff computation → LSP analysis → Tree-sitter parsing → normalisation → Neo4j graph delta write. See Section 5 for detailed pipeline architecture.

**APIs Exposed:**
- `POST /ingestion/webhook/github` — GitHub push event receiver (HMAC validated)
- `POST /ingestion/enrol` — Enrol a new repo (API Gateway only, not public)
- `GET /ingestion/status/{appId}` — Current ingestion run status and progress

**Dependencies:**
- GitHub API (file fetch for diff computation)
- LSP servers (`typescript-language-server`, `pyright`) — spawned as child processes
- Neo4j (L1 graph writes)
- RDS Postgres (ingestRun audit, Application metadata)
- OTel Collector (ingestion telemetry)

**Scaling:** Fargate task pool. Cold-start ingestion parallelises across files (worker pool sized by CPU). Phase 2 adds SQS for ingestion event buffering at higher repo volume.

**Phase 1 / Phase 2 boundary:** Phase 1 = L1 only (TypeScript + Python, Tier 1 languages). Phase 2 adds L2 semantic overlay pipeline, additional language tiers, SQS-backed event queue for scale.

---

### 4.4 Graph Query Service [Phase 1]

**Plane:** Knowledge Fabric  
**Technology:** Node.js 20 LTS + TypeScript, ECS Fargate  
**Primary Responsibility:** All read-path queries over the Neo4j knowledge graph. Semantic search (pgvector cosine similarity over CodeNode embeddings), node lookup by qualifiedName or nodeId, call-graph traversal, AaC graph-diff (deterministic drift check).

**APIs Exposed:**
- `GET /graph/nodes/{nodeId}` — Single node lookup with edges
- `POST /graph/search` — Semantic search: `{query, appId, topK, filters}`
- `POST /graph/callgraph` — Call-graph traversal from a root node
- `GET /graph/aac-diff/{appId}` — Compute drift between L1 graph and AaC target state
- `GET /graph/freshness/{appId}` — Graph staleness status per repo

**Dependencies:**
- Neo4j Cluster (Cypher queries, per-tenant database selection)
- RDS Postgres + pgvector (semantic search embeddings)

**Scaling:** ECS Fargate, stateless. Read-heavy. Phase 2 adds Neo4j read replicas for scale-out.

**Phase 1 / Phase 2 boundary:** Phase 1 covers L1 graph only. Phase 2 adds L2 hypothesis queries, certification state filtering, blast-radius scoring queries.

---

### 4.5 Context Service [Phase 1]

**Plane:** Knowledge Fabric  
**Technology:** Node.js 20 LTS + TypeScript, ECS Fargate  
**Primary Responsibility:** Retrieves certified context entries from the four-tier context library (Phase 1: enterprise + application tiers). Performs pgvector semantic search, applies scope filters, evaluates taint metadata, assembles context per the calling agent role's priority stack.

**APIs Exposed:**
- `POST /context/retrieve` — Retrieve context: `{query, scopeRefId, tier, agentRole, topK}`
- `POST /context/entries` — Create/update context entry (human-authenticated writes only)
- `GET /context/entries/{entryId}` — Single entry lookup
- `GET /context/conflicts` — List unresolved ContextConflict items for a tenant

**Dependencies:**
- RDS Postgres + pgvector (vector search, ContextEntry metadata)
- Neo4j (scope resolution: Tenant → Application → Project → Team hierarchy)
- OPA Policy Engine (taint validation on retrieval)

**Scaling:** ECS Fargate, stateless. Phase 2 adds full four-tier support (project + team scopes).

**Phase 1 / Phase 2 boundary:** Phase 1 = enterprise + application tiers, certified entries only for agent retrieval. Phase 2 = full four tiers, draft/reviewed entries surfaced for human curation.

---

### 4.6 Model Router [Phase 1]

**Plane:** Control  
**Technology:** Node.js 20 LTS + TypeScript, ECS Fargate  
**Primary Responsibility:** Single-egress model dispatch: context assembly, taint egress check (OPA), budget enforcement, version pinning, provider dispatch, fallback hierarchy. See Section 6 for detailed architecture.

**APIs Exposed:**
- `POST /router/dispatch` — Dispatch a model call: `{agentRole, promptPayload, sessionId, tenantId}`

**Dependencies:**
- OPA Policy Engine (taint egress check — synchronous call)
- RDS Postgres (AgentRole config, Session budget read/write, ModelCall write, BudgetEvent write)
- Context Service (context retrieval)
- Graph Query Service (RE graph retrieval for context assembly)
- AI Model Providers (external — Anthropic, OpenAI, self-hosted)

**Scaling:** ECS Fargate, stateless. Phase 2 adds response caching per-tenant (no cross-tenant cache sharing).

**Phase 1 / Phase 2 boundary:** Phase 1 = single primary model, circuit-breaker fallback to deterministic-only. Phase 2 = full multi-model routing with quality/cost optimisation lever, BYO model endpoints.

---

### 4.7 Policy Engine (OPA) [Phase 1]

**Plane:** Control  
**Technology:** OPA (Open Policy Agent) + Rego, deployed as a sidecar container on each ECS task that requires policy evaluation  
**Primary Responsibility:** Stateless policy evaluation. Phase 1 Rego policies: taint egress check (cross-tenant data leak prevention), AgentRole privilege validation, standards compliance checks.

**APIs Exposed (local sidecar only, not public):**
- `POST /v1/data/keel/taint/allow` — Taint egress decision
- `POST /v1/data/keel/privilege/allow` — Privilege validation decision
- `POST /v1/data/keel/standards/violations` — Standards compliance check result

**Dependencies:** None (stateless evaluator; policy bundles loaded from S3 at startup)

**Scaling:** Sidecar per Fargate task (no separate scaling concern). Policies are loaded from S3 at container startup; bundle updates trigger task replacement.

**Phase 1 / Phase 2 boundary:** Phase 1 = taint + privilege policies. Phase 2 adds full policy-as-code standard checks, trust-tier friction calibration policies.

---

### 4.8 Git Integration Layer [Phase 1]

**Plane:** Knowledge Fabric  
**Technology:** Node.js 20 LTS + TypeScript, ECS Fargate  
**Primary Responsibility:** GitHub webhook reception (HMAC validation), polling scheduler (6h default per FR-RE-18), SHA diff computation, file content fetch from GitHub API. Outputs ingestion events to the RE Ingestion Service.

**APIs Exposed:**
- `POST /git/webhook` — GitHub push webhook receiver (public endpoint, HMAC-validated)
- `GET /git/repos/{appId}/status` — Last ingested SHA vs head SHA

**Dependencies:**
- GitHub API (OAuth app or GitHub App; file content, commit log)
- RE Ingestion Service (emit ingestion events)
- RDS Postgres (Application.lastIngestedSha reads, writes)

**Scaling:** ECS Fargate, stateless. Phase 2 adds GitLab connector.

---

### 4.9 Jira Connector [Phase 1]

**Plane:** Control  
**Technology:** Node.js 20 LTS + TypeScript, ECS Fargate  
**Primary Responsibility:** Bi-directional Jira synchronisation. Polls Jira for changed issues (Jira REST API v3), applies SyncPolicy field ownership rules, detects conflicts per FR-INT-05, updates WorkItem records in Neo4j.

**APIs Exposed (internal only):**
- `POST /jira/sync/{tenantId}` — Trigger sync run (called by scheduler)
- `GET /jira/conflicts/{tenantId}` — List open sync conflicts

**Dependencies:**
- Jira REST API v3 (external)
- Neo4j (WorkItem read/write)
- RDS Postgres (SyncPolicy read)

**Scaling:** ECS Fargate, stateless. Sync runs on configurable schedule (default: every 5 minutes per-tenant). Phase 2 adds ADO and Linear connectors via the `TicketConnector` interface.

---

### 4.10 MCP Server [Phase 1]

**Plane:** Knowledge Fabric  
**Technology:** Node.js 20 LTS + TypeScript, ECS Fargate (or local process for dev)  
**Primary Responsibility:** Exposes Keel graph and context capabilities as MCP tools to the local ai-sdlc CLI harness. Runs behind the API Gateway (auth enforced). See Section 7 for MCP tool definitions.

**APIs Exposed:** MCP protocol (stdio or HTTP+SSE transport)  
**Dependencies:** API Gateway (all downstream calls proxied), Graph Query Service, Context Service

---

## 5. RE Pipeline Architecture (Detailed) [Phase 1]

### 5.1 Full Data Flow

```
  GitHub push event
        |
        v
  [Git Integration Layer]
  Receives POST /git/webhook
  Validates GitHub HMAC signature (X-Hub-Signature-256)
  Extracts: {repoUrl, headSha, pusher, commits[]}
  Resolves: Application record by repoUrl
  Produces: IngestionEvent {appId, tenantId, headSha, lastIngestedSha, triggeredBy: "webhook"}
        |
        | Also: Polling Scheduler (secondary trigger per FR-RE-18)
        | Every 6h: for each enrolled Application, compare
        |   GitHub API GET /repos/{owner}/{repo}/commits/{branch}[0].sha
        |   vs Application.lastIngestedSha
        | If different: produce IngestionEvent {triggeredBy: "poll"}
        |
        v
  [Ingestion Event Queue]
  In-process queue (Phase 1); SQS (Phase 2)
  Deduplication: if same {appId, headSha} already queued, drop duplicate
  Events are processed by a worker pool (configurable concurrency, default 4)
        |
        v
  [Diff Computation Engine]
  GitHub API: GET /repos/{owner}/{repo}/compare/{lastIngestedSha}...{headSha}
  Produces: changedFiles[] (status: added|modified|removed, filename)
  Filters: only Tier 1 language files (.ts, .js, .py)
  Deleted files: {status: removed, filename}
  Changed/added files: {status: added|modified, filename}
        |
        |
        +---------------------------+
        v                           v
  [LSP Adapter]               [Tree-sitter Parser]
  (runs concurrently            Spawns Tree-sitter
   with Tree-sitter)            WASM parser per language
                                Runs against file content
  LSP Server Lifecycle:         (fetched from GitHub API)
  - typescript-language-server  Produces AST nodes per file:
    spawned as a child process  - function_definition
    per tenant/session          - class_declaration
    (reused across files in     - import_statement
    same ingestion run)         - decorator_list (Python)
  - pyright spawned similarly   - type_annotation
  - workspace/initialize on     Extracts:
    startup (with tsconfig.json - signatures
    or pyrightconfig.json if    - decorators
    present in repo root)       - isAsync (Python)
                                - isBarrelFile (TS index.ts)
  LSP requests issued per file: - moduleSystem (ESM/CJS)
  1. textDocument/documentSymbol - complexity (cyclomatic)
     -> all symbols in file
  2. For each symbol:
     textDocument/references
     -> reference list
  3. textDocument/definition
     -> definition location
  4. callHierarchy/incomingCalls
     -> callers of this symbol
  5. callHierarchy/outgoingCalls
     -> callees of this symbol

  LSP response normalisation:
  - SymbolKind integer -> lspSymbolKind enum
  - URI -> filePath (repo-relative)
  - ranges -> startLine, endLine (1-based)
  - qualifiedName: constructed as
    {pythonPackage}::{className}.{methodName} (Python)
    {moduleBarrel}/{className}.{methodName} (TypeScript)
        |                           |
        +---------------------------+
        v
  [Normaliser]
  Merges LSP + Tree-sitter output per symbol:
  - Canonical CodeNode struct (no raw LSP JSON retained)
  - Language-specific field population:
    TypeScript: isAmbient, moduleSystem, isBarrelFile, reExports
    Python: decorators, isAsync, moduleFile, pythonPackage
  - Validation:
    - lspSymbolKind must be enum value (not raw integer)
    - treeSitterType retains raw string (for auditability)
    - signature normalised (standardised whitespace, no defaults)
  - Generates nodeId: deterministic UUID-v5 from
    (appId + qualifiedName) so the same symbol gets the
    same nodeId across ingestion runs (stable identity)
        |
        v
  [Graph Delta Writer]
  Per-tenant Neo4j database selected at connection time
  For each normalised CodeNode:
    MERGE (:L1_CodeNode {nodeId: $nodeId})
    ON CREATE SET all fields
    ON MATCH SET updatable fields (signature, complexity,
                 startLine, endLine, lastIngested, ingestRunId)
    -- never overwrites nodeId, tenantId, appId
  For each CodeEdge (CALLS, DEPENDS_ON, etc.):
    MERGE relationship by (fromNodeId, toNodeId, edgeType)
    ON MATCH SET lastVerifiedAt, ingestRunId
  For deleted files:
    MATCH (:L1_CodeNode {appId, filePath})
    SET deletedAt = now() (soft delete)
    -- edges involving deleted nodes also soft-deleted
  Staleness propagation:
    After each delta write, run Cypher to find L2 SemanticConcepts
    whose GROUNDED_BY EvidenceEdges reference changed CodeNodes:
    SET concept.certificationState = 'stale-pending-reverification'
        |
        v
  [Ingest Run Recorder]
  UPDATE Application SET lastIngestedSha, lastIngestedAt, graphStalenessFlag=false
  INSERT IngestRun record (Postgres): {runId, appId, triggeredBy, headSha,
    filesProcessed, nodesUpserted, edgesUpserted, durationMs, status}
  Emit OTel span: {appId, triggeredBy, filesProcessed, durationMs}
```

### 5.2 LSP Adapter Interface

The LSP Adapter is the boundary between raw LSP protocol and the platform's normalised CodeNode model.

```typescript
interface LSPAdapterConfig {
  language: 'typescript' | 'python';
  serverCommand: string;          // e.g. 'typescript-language-server --stdio'
  workspaceRoot: string;          // repo root on local filesystem (temp clone)
  initOptions: Record<string, unknown>; // passed to workspace/initialize
}

interface LSPAdapter {
  // Lifecycle
  initialize(config: LSPAdapterConfig): Promise<void>;
  shutdown(): Promise<void>;

  // Per-file analysis — called by Diff Computation Engine
  analyseFile(filePath: string): Promise<LSPFileAnalysis>;
}

interface LSPFileAnalysis {
  filePath: string;               // repo-relative
  symbols: LSPSymbol[];
  diagnostics: LSPDiagnostic[];   // stored for advisory, not blocking
}

interface LSPSymbol {
  name: string;
  kind: LSPSymbolKind;            // normalised enum, not integer
  range: { startLine: number; endLine: number }; // 1-based
  qualifiedName: string;          // constructed by adapter
  signature: string | null;
  docComment: string | null;
  isExported: boolean;
  isPublic: boolean;
  references: SymbolReference[];  // from textDocument/references
  incomingCalls: CallRef[];       // from callHierarchy/incomingCalls
  outgoingCalls: CallRef[];       // from callHierarchy/outgoingCalls
  // TypeScript-specific (null for Python)
  isAmbient?: boolean;
  moduleSystem?: 'esm' | 'cjs' | 'umd';
  isBarrelFile?: boolean;
  reExports?: string[];
  // Python-specific (null for TypeScript)
  decorators?: string[];
  isAsync?: boolean;
  moduleFile?: boolean;
  pythonPackage?: string;
}

// Normalised LSP SymbolKind (LSP spec integer → enum)
type LSPSymbolKind =
  | 'file' | 'module' | 'namespace' | 'class' | 'method'
  | 'function' | 'variable' | 'property' | 'enum'
  | 'interface' | 'typeAlias' | 'constant';
```

**LSP requests issued per file (in order):**

1. `textDocument/documentSymbol` — all symbols in file; establishes symbol tree
2. `textDocument/references` — for each symbol, all reference locations
3. `textDocument/definition` — for each reference, resolve definition location
4. `callHierarchy/incomingCalls` — callers of each function/method
5. `callHierarchy/outgoingCalls` — callees of each function/method

**Error handling:** If the LSP server returns an error for a specific file (e.g. parse error, missing tsconfig), the file is skipped with an advisory diagnostic logged. The LSP server is NOT restarted per-file error — only on a crash (null response or process exit). On crash: restart and retry the affected file batch (max 3 retries, exponential backoff 1s / 2s / 4s). After 3 failures, the file is skipped and marked `languageTier: error` in the graph for advisory surfacing.

### 5.3 Dual-Trigger Freshness (FR-RE-18)

```
Primary trigger:  GitHub push webhook -> immediate ingestion event
Secondary trigger: Polling Scheduler (cron, default every 6h)
  For each enrolled Application:
    latestSha = GitHub API GET /repos/{}/commits/{defaultBranch}
    if latestSha != Application.lastIngestedSha:
      emit IngestionEvent {triggeredBy: "poll"}

Staleness detection:
  After each scheduler run, for any Application where:
    now() - lastIngestedAt > 1 working day:
      Set Application.graphStalenessFlag = true
      Emit GraphStale advisory (surfaced on tenant dashboard)

Working day computation: staleness clock pauses outside 09:00–18:00
  local business hours (configurable per tenant timezone).
```

### 5.4 Retry and Partial-Failure Behaviour

| Failure scenario | Behaviour |
|---|---|
| Webhook delivery fails | Polling scheduler catches the drift within 6h; no data loss |
| LSP server crash mid-file | Restart and retry affected file batch (max 3x); others processed normally |
| Tree-sitter parse error on one file | Log advisory, skip file, continue with remaining files; file marked with parse error in graph |
| Neo4j write transaction fails | Full transaction rollback for that file batch; file batch requeued (max 2 retries) |
| GitHub API rate limit | Exponential backoff; ingestion event remains queued; alert if > 30min delay |
| Entire ingestion service down | Polling scheduler catches next SHA drift; events requeued on restart |
| Partial ingestion run | Graph is progressive — already-written nodes are queryable; progress tracked via ingestRunId |

---

## 6. Model Router Architecture (Detailed) [Phase 1]

### 6.1 Context Assembly Pipeline

Context assembly follows the deterministic priority stack defined per AgentRole (stored as `AgentRole.contextPriorityStack` in Postgres). Assembly is performed in strict priority order; lower-priority tiers are dropped before higher-priority tiers when truncation is needed.

**Build Agent example stack (highest priority first):**

```
[1] system-prompt          -- AgentRole.promptTemplateId body (from Git via PromptTemplate)
[2] aac-constraints        -- Certified AaC YAML for appId (from Neo4j ArchitectureState)
[3] certified-context      -- pgvector cosine search over ContextEntry (retiredAt IS NULL,
                              state = 'certified', scopeRefId = appId/tenantId)
[4] re-graph-results       -- Graph Query Service semantic search results (L1 CodeNodes,
                              edges relevant to current task)
[5] standards              -- Certified Standard entries relevant to current task
[6] uncertified-context    -- pgvector search over ContextEntry (state IN ('draft','reviewed'))
```

**Token budget allocation:**
- Total context window reserved for prompt: 75% of model's context window
- Output buffer: 25% reserved for model response
- If assembled context exceeds 75%: drop from bottom of stack upward, logging each drop

**Truncation event:**
```
INSERT INTO context_truncated_events (callId, tiersDropped, tokensBeforeTruncation, tokensAfterTruncation, createdAt)
```
Also recorded in `ModelCall.contextAssembly` JSONB.

### 6.2 Taint Enforcement (OPA Rego)

The taint egress check is a synchronous OPA call made before every model dispatch. It is a blocking control per FR-GOV-04.

**Rego policy structure (`keel/taint/taint_policy.rego`):**

```rego
package keel.taint

import future.keywords.if
import future.keywords.in

# Main allow rule — all sub-rules must pass
default allow := false

allow if {
  not cross_tenant_violation
  not residency_violation
  not classification_violation
  not out_of_boundary_model
}

# Cross-tenant check: no context object from a different tenant
# may be included in a prompt dispatched for tenantId
cross_tenant_violation if {
  some ctx in input.assembledContext
  ctx.taint.tenant != input.tenantId
}

# Residency check: if any context is tagged residency = "on-prem",
# the target model must not be an external provider
residency_violation if {
  some ctx in input.assembledContext
  ctx.taint.residency == "on-prem"
  input.targetProvider != "self-hosted"
}

# Classification check: CONFIDENTIAL or above content must not
# go to a model provider not approved for that classification
classification_violation if {
  some ctx in input.assembledContext
  ctx.taint.classification in {"CONFIDENTIAL", "RESTRICTED"}
  not input.targetProvider in data.keel.approved_providers_for_classification[ctx.taint.classification]
}

# Out-of-boundary model: the target model must be in the
# approved model list for this tenant
out_of_boundary_model if {
  not input.targetModel in data.keel.tenants[input.tenantId].approvedModels
}

# Audit: emit a denial reason for logging
denial_reason := reason if {
  cross_tenant_violation
  reason := "cross_tenant_context_violation"
} else := reason if {
  residency_violation
  reason := "residency_constraint_violation"
} else := reason if {
  classification_violation
  reason := "classification_level_violation"
} else := reason if {
  out_of_boundary_model
  reason := "unapproved_model_for_tenant"
}
```

**On DENY:**
1. Log `BypassEvent`-equivalent CRITICAL audit event to Postgres (not a bypass — a denied attempt)
2. Raise `TaintViolationError` exception with `denialReason`
3. No model call is dispatched
4. Return error to calling agent
5. Surface on tenant governance dashboard as a CRITICAL security event

**Declassification path (DM-OQ-03 resolution):**
When a governance actor explicitly declassifies a context object, a `DeclassificationEvent` is written to Postgres (see DM-OQ-05 resolution in Section 9). The taint on the context object is updated in Neo4j. The OPA policy re-evaluates with the updated taint on the next dispatch.

### 6.3 Budget Enforcement

Budget enforcement is implemented as a pre-dispatch gate in the Model Router. It reads and writes the `Session` record in Postgres.

```
Pre-dispatch sequence:
  1. READ Session WHERE sessionId = input.sessionId FOR UPDATE (row lock)
  2. Compute percentUsed = totalTokensSpent / budgetCap * 100
  3. Switch on budgetState + percentUsed:
     - percentUsed >= 100 OR budgetState = 'exhausted':
         SET budgetState = 'exhausted'
         INSERT BudgetEvent {eventType: 'budget-exhausted-100'}
         RAISE BudgetExceeded (no dispatch)
     - percentUsed >= 95 AND budgetState != 'paused':
         SET budgetState = 'paused'
         INSERT BudgetEvent {eventType: 'budget-paused-95'}
         RETURN PauseRequired (dispatch blocked; await human approval)
     - percentUsed >= 80 AND budgetState = 'active':
         SET budgetState = 'warned'
         INSERT BudgetEvent {eventType: 'budget-warning-80'}
         CONTINUE (dispatch proceeds with warning)
     - else: CONTINUE
  4. If CONTINUE: dispatch model call
  5. Post-dispatch: UPDATE Session SET totalTokensSpent += (inputTokens + outputTokens)
```

**Session-level vs tenant-level caps:**
- Session cap: configured at session creation (default from tenant config)
- Tenant monthly cap: checked via a separate `TenantBudget` aggregate (Postgres) — Phase 2 full implementation; Phase 1 = advisory alert only when tenant monthly spend > 80% of configured monthly cap.

### 6.4 Fallback Hierarchy (FR-MOD-10)

The fallback hierarchy is stored per AgentRole as `AgentRole.fallbackHierarchy` (JSONB). The Model Router reads this at dispatch time.

**Circuit breaker pattern:**
- A per-provider circuit breaker tracks failure counts in memory (in-process, per Fargate task)
- 3 consecutive failures within 60s: circuit OPENS (no more calls to that provider for 60s)
- After 60s: circuit HALF-OPENS (allow 1 probe call)
- If probe succeeds: circuit CLOSES (return to normal)
- If probe fails: circuit re-OPENS for another 60s

**Fallback selection:**
```
AgentRole.fallbackHierarchy example for REIngestionAgent:
[
  {priority: 1, provider: "anthropic", model: "claude-sonnet-4-6", degradationMode: null},
  {priority: 2, provider: "openai", model: "gpt-4o-mini", degradationMode: null},
  {priority: 3, provider: "deterministic", model: null, degradationMode: "graph-diff-only"}
]

Dispatch logic:
  For each provider in fallbackHierarchy (ordered by priority):
    if circuit_breaker[provider] == OPEN: skip
    try: dispatch to provider
    on success: return response
    on failure: increment circuit_breaker[provider].failureCount
                continue to next priority
  If all providers exhausted: activate degradationMode of lowest priority
  Log ModelFallbackEvent in Postgres for each fallback step taken
```

**Deterministic-only degradation mode:**
When `degradationMode: "graph-diff-only"` activates, the model router returns a structured signal to the calling agent instructing it to fall back to deterministic checks (graph-diff against AaC, link-existence checks) and surface an advisory that "semantic review was skipped due to model unavailability." This is logged and surfaced on the tenant dashboard.

### 6.5 Model Version Pinning (FR-MOD-07)

`pinnedModelVersion` is stored per AgentRole in Postgres. The resolver:

1. Reads `AgentRole.pinnedModelVersion` (e.g. `claude-sonnet-4-6@20250620`)
2. On first dispatch to a provider after platform startup: calls provider API to verify pinned version is active
3. If provider reports the pinned version is no longer available: trigger async regression suite
   - Regression suite = a fixed golden-prompt bank (stored in S3) run against the new model version
   - Suite results logged; tenant notified via platform UI
   - Dispatch uses the previous pinned version if still available during the regression window
   - Tenant must explicitly confirm version upgrade (platform UI action) before the new version activates
4. `ModelCall.pinnedModelVersion` records the resolved version at call time (immutable)
5. Rollback: available for 30 days post-upgrade by updating `AgentRole.pinnedModelVersion` to the prior value

---

## 7. API Contracts (Key Interfaces) [Phase 1]

### 7.1 Graph Query API

**Base path:** `/api/v1/graph`  
**Auth:** Bearer JWT (OIDC); tenant isolated by JWT claims  
**Rate limit:** 300 req/min per tenant

---

**Semantic Search**

`POST /api/v1/graph/search` [Phase 1]

Request:
```json
{
  "query": "string (natural language or symbol name)",
  "appId": "uuid",
  "topK": 10,
  "filters": {
    "language": ["typescript", "python"],
    "lspSymbolKind": ["function", "class"],
    "languageTier": [1, 2]
  }
}
```

Response:
```json
{
  "results": [
    {
      "nodeId": "uuid",
      "name": "string",
      "qualifiedName": "string",
      "filePath": "string",
      "startLine": 42,
      "lspSymbolKind": "function",
      "language": "typescript",
      "score": 0.92,
      "docComment": "string | null"
    }
  ],
  "totalResults": 10,
  "queryDurationMs": 45
}
```

---

**Node Lookup**

`GET /api/v1/graph/nodes/{nodeId}` [Phase 1]

Response:
```json
{
  "node": {
    "nodeId": "uuid",
    "name": "string",
    "qualifiedName": "string",
    "filePath": "string",
    "startLine": 1,
    "endLine": 50,
    "lspSymbolKind": "class",
    "treeSitterType": "class_declaration",
    "language": "typescript",
    "signature": "string | null",
    "docComment": "string | null",
    "isExported": true,
    "complexity": 12,
    "lastIngested": "ISO 8601",
    "tsFields": { "isBarrelFile": false, "moduleSystem": "esm" }
  },
  "edges": {
    "calls": [{"nodeId": "uuid", "qualifiedName": "string"}],
    "calledBy": [{"nodeId": "uuid", "qualifiedName": "string"}],
    "dependsOn": [{"nodeId": "uuid", "qualifiedName": "string"}],
    "dependedOnBy": [{"nodeId": "uuid", "qualifiedName": "string"}]
  }
}
```

---

**Call-Graph Traversal**

`POST /api/v1/graph/callgraph` [Phase 1]

Request:
```json
{
  "rootNodeId": "uuid",
  "direction": "outgoing | incoming | both",
  "maxDepth": 5,
  "appId": "uuid"
}
```

Response:
```json
{
  "nodes": [{"nodeId": "uuid", "qualifiedName": "string", "depth": 1}],
  "edges": [{"from": "uuid", "to": "uuid", "type": "CALLS"}],
  "truncatedAtDepth": null
}
```

---

**AaC Drift Check**

`GET /api/v1/graph/aac-diff/{appId}` [Phase 1]

Response:
```json
{
  "appId": "uuid",
  "driftItems": [
    {
      "driftType": "unexpected-dependency | missing-element | pattern-violation",
      "severity": "advisory",
      "description": "string",
      "affectedNodeId": "uuid | null",
      "affectedElementId": "uuid | null",
      "detectedAt": "ISO 8601"
    }
  ],
  "posture": "clean | advisory | escalated",
  "lastCheckedAt": "ISO 8601"
}
```

---

**Graph Freshness**

`GET /api/v1/graph/freshness/{appId}` [Phase 1]

Response:
```json
{
  "appId": "uuid",
  "lastIngestedSha": "string",
  "lastIngestedAt": "ISO 8601",
  "headSha": "string",
  "graphStalenessFlag": false,
  "staleDurationMinutes": 0
}
```

---

### 7.2 Context Library API

**Base path:** `/api/v1/context`  
**Auth:** Bearer JWT (OIDC)  
**Rate limit:** 200 req/min per tenant

---

**Retrieve Context for Agent Role**

`POST /api/v1/context/retrieve` [Phase 1]

Request:
```json
{
  "query": "string (task description for semantic retrieval)",
  "scopeRefId": "uuid (Application.appId or Tenant.tenantId)",
  "tier": "enterprise | application",
  "agentRole": "BuildAgent | VerificationAgent | REIngestionAgent",
  "topK": 5,
  "certifiedOnly": true
}
```

Response:
```json
{
  "entries": [
    {
      "entryId": "uuid",
      "title": "string",
      "body": "string",
      "contentType": "rule | pattern | standard-ref | architecture-constraint | convention | example",
      "scope": "enterprise | application",
      "state": "certified",
      "certifiedAt": "ISO 8601",
      "score": 0.88,
      "taint": {"tenant": "uuid", "scope": "application", "classification": "INTERNAL", "residency": "cloud"},
      "conflictedWith": []
    }
  ],
  "truncationApplied": false,
  "assemblyNotes": []
}
```

---

**List Conflicts**

`GET /api/v1/context/conflicts` [Phase 1]

Response:
```json
{
  "conflicts": [
    {
      "entryId": "uuid",
      "conflictedWithEntryId": "uuid",
      "scope": "enterprise",
      "detectedAt": "ISO 8601",
      "resolutionState": "open"
    }
  ]
}
```

---

### 7.3 Ingestion API

**Base path:** `/api/v1/ingestion`  
**Auth:** Bearer JWT (OIDC); platform-owner role required for enrol/trigger  
**Rate limit:** 50 req/min per tenant

---

**Enrol a Repository**

`POST /api/v1/ingestion/enrol` [Phase 1]

Request:
```json
{
  "tenantId": "uuid",
  "repoUrl": "https://github.com/org/repo",
  "defaultBranch": "main",
  "languages": ["typescript", "python"],
  "webhookSecret": "string (will be stored in Secrets Manager)"
}
```

Response:
```json
{
  "appId": "uuid",
  "webhookEndpoint": "https://api.keel.io/git/webhook",
  "status": "enrolled",
  "estimatedInitialIngestDurationMinutes": 15
}
```

---

**Trigger Re-ingest**

`POST /api/v1/ingestion/trigger/{appId}` [Phase 1]

Request: `{}` (no body; uses current head SHA)

Response:
```json
{
  "ingestRunId": "uuid",
  "status": "queued",
  "queuedAt": "ISO 8601"
}
```

---

**Get Ingestion Status**

`GET /api/v1/ingestion/status/{appId}` [Phase 1]

Response:
```json
{
  "appId": "uuid",
  "currentRun": {
    "ingestRunId": "uuid",
    "status": "running | completed | failed",
    "filesProcessed": 142,
    "totalFiles": 380,
    "percentComplete": 37,
    "startedAt": "ISO 8601",
    "estimatedCompletionAt": "ISO 8601 | null"
  },
  "lastCompletedRun": {
    "ingestRunId": "uuid",
    "status": "completed",
    "headSha": "string",
    "completedAt": "ISO 8601",
    "nodesUpserted": 2841,
    "edgesUpserted": 8203
  }
}
```

---

### 7.4 Advisory Posture API

**Base path:** `/api/v1/posture`  
**Auth:** Bearer JWT (OIDC)  
**Rate limit:** 100 req/min per tenant

---

**Get Drift Posture for Branch/Component**

`GET /api/v1/posture/drift/{appId}` [Phase 1]

Query params: `?branch=main&elementId=uuid (optional)`

Response:
```json
{
  "appId": "uuid",
  "branch": "main",
  "posture": "clean | advisory | escalated",
  "driftItems": [
    {
      "driftItemId": "uuid",
      "driftType": "string",
      "severity": "critical | high | medium | low",
      "description": "string",
      "affectedElementId": "uuid | null",
      "affectedNodeId": "uuid | null",
      "openedAt": "ISO 8601",
      "escalationState": "open | notified-owner | notified-lead | escalated-governance"
    }
  ],
  "graphFreshness": {
    "lastIngestedAt": "ISO 8601",
    "graphStalenessFlag": false
  }
}
```

---

**Get Security Posture**

`GET /api/v1/posture/security/{appId}` [Phase 1]

Response:
```json
{
  "appId": "uuid",
  "openVulnerabilities": {
    "critical": 0,
    "high": 2,
    "medium": 5,
    "low": 12
  },
  "breachingSla": [
    {
      "vulnId": "uuid",
      "cveId": "CVE-2025-12345",
      "severity": "high",
      "remediationSlaDate": "ISO 8601",
      "daysOverdue": 3
    }
  ]
}
```

---

### 7.5 MCP Server Interface [Phase 1]

The MCP Server exposes Keel's capabilities as MCP tools to the local `ai-sdlc` CLI harness. The harness calls these tools instead of directly reading files or asking the model to guess.

**Transport:** HTTP + SSE (for Fargate deployment) or stdio (for local development)

**Tool definitions:**

---

**`keel_search_codebase`** [Phase 1]

Description: Semantically search the enrolled codebase knowledge graph. Returns matching code symbols with their file locations. Use this before writing any code to avoid reinventing existing utilities.

Input schema:
```json
{
  "query": {"type": "string", "description": "What you are looking for (natural language or symbol name)"},
  "appId": {"type": "string", "description": "Application UUID"},
  "topK": {"type": "integer", "default": 10},
  "symbolKind": {"type": "array", "items": {"type": "string"}, "description": "Filter by symbol kind: function, class, interface, etc."}
}
```

Output: Array of matching CodeNodes with file paths, line numbers, and relevance scores.

---

**`keel_get_callgraph`** [Phase 1]

Description: Get the call graph for a specific function or class. Returns all callers and callees up to the specified depth. Use this to understand impact before modifying a function.

Input schema:
```json
{
  "nodeId": {"type": "string", "description": "CodeNode UUID"},
  "direction": {"type": "string", "enum": ["incoming", "outgoing", "both"]},
  "maxDepth": {"type": "integer", "default": 3, "maximum": 10}
}
```

Output: Call graph as nodes and edges with depth annotations.

---

**`keel_get_context`** [Phase 1]

Description: Retrieve certified architectural context, standards, and patterns relevant to the current task. Always call this before generating architecture decisions or selecting libraries.

Input schema:
```json
{
  "query": {"type": "string", "description": "Current task or decision"},
  "appId": {"type": "string"},
  "agentRole": {"type": "string"},
  "topK": {"type": "integer", "default": 5}
}
```

Output: Array of certified ContextEntry objects with their taint metadata and conflict flags.

---

**`keel_check_aac_drift`** [Phase 1]

Description: Check whether a proposed change would create drift from the Architecture-as-Code target state. Run this before proposing any architectural change.

Input schema:
```json
{
  "appId": {"type": "string"},
  "proposedChangeSummary": {"type": "string", "description": "Brief description of the proposed change"}
}
```

Output: Drift posture with advisory items.

---

**`keel_get_advisory_posture`** [Phase 1]

Description: Get the current advisory posture for an application — drift items, security posture, graph freshness.

Input schema:
```json
{
  "appId": {"type": "string"}
}
```

Output: Full advisory posture summary.

---

**`keel_find_node_by_symbol`** [Phase 1]

Description: Look up a specific symbol by its qualified name. Use this to check if a function or class already exists before implementing it.

Input schema:
```json
{
  "qualifiedName": {"type": "string", "description": "Fully-qualified symbol name"},
  "appId": {"type": "string"}
}
```

Output: CodeNode if found, null if not found.

---

**Error shapes (all APIs):**

```json
{
  "error": {
    "code": "NOT_FOUND | UNAUTHORIZED | FORBIDDEN | VALIDATION_ERROR | TAINT_VIOLATION | BUDGET_EXCEEDED | RATE_LIMITED | INTERNAL",
    "message": "string",
    "requestId": "uuid",
    "tenantId": "uuid"
  }
}
```

---

## 8. Deployment Architecture (Phase 1)

### 8.1 AWS Infrastructure

```
AWS Account: keel-prod (single account, Phase 1)

VPC: 10.0.0.0/16
+------------------------------------------------------------+
|  PUBLIC SUBNETS (10.0.1.0/24, 10.0.2.0/24 — 2 AZs)       |
|  - ALB (Application Load Balancer)                        |
|  - WAF (AWS WAF v2 — OWASP rules + custom rate rules)     |
|  - NAT Gateway (for private subnet egress)                |
+------------------------------------------------------------+
|  PRIVATE SUBNETS (10.0.10.0/24, 10.0.11.0/24 — 2 AZs)    |
|  ECS Fargate Services:                                    |
|  - keel-api-gateway        (2–8 tasks, CPU auto-scale)    |
|  - keel-web-ui             (2–4 tasks)                    |
|  - keel-re-ingestion       (2–16 tasks, CPU auto-scale)   |
|  - keel-graph-query        (2–8 tasks)                    |
|  - keel-context-service    (2–4 tasks)                    |
|  - keel-model-router       (2–8 tasks)                    |
|  - keel-git-integration    (2–4 tasks)                    |
|  - keel-jira-connector     (1–4 tasks)                    |
|  - keel-mcp-server         (2–4 tasks)                    |
|                                                           |
|  Data Tier (private subnet):                              |
|  - Neo4j EC2 cluster (3 nodes: 1 primary, 2 read)        |
|    r6i.2xlarge per node (8 vCPU, 64GB RAM)               |
|    EBS gp3 volumes, encrypted                             |
|  - RDS Postgres 15 (Multi-AZ, db.r6g.xlarge)             |
|    pgvector extension enabled                             |
|                                                           |
|  Support:                                                 |
|  - OPA sidecar: runs as a container within each ECS       |
|    task that requires policy evaluation (not a separate   |
|    service — avoids network hop for synchronous checks)   |
|  - OTel Collector: ECS Fargate service, forwards to       |
|    Dynatrace OTLP endpoint                                |
|  - S3 Buckets (private, no public access):                |
|    keel-artifacts (Git artifact cache, OCI images)        |
|    keel-opa-bundles (OPA policy bundles)                  |
|    keel-logs (ALB access logs, VPC flow logs)             |
+------------------------------------------------------------+

External access:
- ALB DNS → Route 53 → keel.io (TLS cert via ACM)
- ALB → WAF → API Gateway (private subnet)
- MCP Server: accessible via ALB on /mcp path (engineer auth required)
```

**Why Neo4j on EC2, not managed:**
Neo4j's managed cloud offering (AuraDB) does not support multi-database per cluster with per-database encryption keys at the granularity required for tenant isolation. EC2 with EBS encryption per volume + Neo4j Enterprise multi-database gives us structural tenant isolation with per-tenant backup/restore. Phase 2 evaluates migration to AuraDB Enterprise once multi-database key isolation matures.

### 8.2 Terraform Module Structure

```
terraform/
  modules/
    networking/          -- VPC, subnets, NAT GW, route tables, security groups
    alb/                 -- ALB, WAF rules, ACM cert, Route 53 records
    ecs-cluster/         -- ECS cluster, task definition templates, IAM roles
    fargate-service/     -- Reusable module: Fargate service + auto-scaling policy
    neo4j/               -- EC2 instances, EBS volumes, security groups, backup policy
    rds-postgres/        -- RDS instance, Multi-AZ, pgvector extension, parameter group
    s3/                  -- S3 buckets (artifacts, OPA bundles, logs)
    secrets/             -- AWS Secrets Manager secrets (refs only; values set manually or via CI)
    otel/                -- OTel Collector Fargate service, Dynatrace endpoint config
    iam/                 -- IAM roles and policies for ECS tasks, RDS, Neo4j, S3
  environments/
    local/               -- docker-compose + local Neo4j + local Postgres (dev only)
    staging/             -- Single-AZ, smaller instances, shared between engineers
    production/          -- Multi-AZ, production sizing, auto-scaling
  main.tf                -- Root: calls modules with environment-specific vars
  variables.tf
  outputs.tf
```

### 8.3 Environment Matrix

| Dimension | Local Dev | Staging | Production |
|---|---|---|---|
| Infra | docker-compose | AWS (single-AZ, reduced sizing) | AWS (multi-AZ, production sizing) |
| Neo4j | Single node, Docker | EC2 single node | EC2 3-node cluster (1 primary, 2 read) |
| Postgres | Docker | RDS db.t3.medium | RDS db.r6g.xlarge Multi-AZ |
| OPA | Local process | Sidecar on ECS tasks | Sidecar on ECS tasks |
| Auth | Dev OIDC stub (Keycloak) | Tenant's staging IdP | Tenant's production IdP |
| Secrets | .env file (gitignored) | AWS Secrets Manager | AWS Secrets Manager |
| OTel | Local stdout | OTel Collector → Dynatrace staging | OTel Collector → Dynatrace prod |
| CI/CD | Local only | Auto-deploy on merge to `staging` branch | Manual promote from staging |

### 8.4 Secrets Management

All secrets are stored in AWS Secrets Manager. No secret appears in:
- Terraform state (only Secrets Manager ARN references)
- ECS task definitions (only ARN references; ECS injects at runtime)
- Git (`.env` files are gitignored globally)
- Application code (no hardcoded values)
- Logs (secrets are masked in OTel and CloudWatch)

**Secrets inventory:**

| Secret Name | Content | Consumer |
|---|---|---|
| `keel/neo4j/admin-credentials` | Neo4j admin username + password | Neo4j bootstrap only |
| `keel/postgres/app-credentials` | Postgres app username + password | All Fargate services |
| `keel/github/app-private-key` | GitHub App private key for repo access | Git Integration Layer |
| `keel/github/webhook-secret` | HMAC secret for webhook validation | Git Integration Layer |
| `keel/anthropic/api-key` | Anthropic API key | Model Router |
| `keel/jira/api-token` | Jira API token | Jira Connector |
| `keel/oidc/client-secret` | OIDC client secret for SSO federation | API Gateway |
| `keel/dynatrace/api-token` | Dynatrace ingest token | OTel Collector |

**Rotation:** API keys rotate every 90 days via Secrets Manager rotation Lambda. DB credentials rotate every 30 days. Rotation triggers ECS task replacement (new tasks pick up new secrets at startup).

### 8.5 CI/CD Pipeline

**GitHub Actions workflows:**

```
.github/workflows/
  ci.yml          -- Runs on every PR and push to main
  deploy-staging.yml   -- Runs on merge to main
  deploy-prod.yml      -- Runs on manual trigger (promote from staging)
```

**`ci.yml` stages (runs in parallel where possible):**

```
1. lint         -- ESLint + tsc --noEmit (TypeScript typecheck)
2. test:unit    -- Jest unit tests (coverage threshold: 80%)
3. test:integration -- Integration tests against local Docker stack
4. build        -- Docker image builds per service (multi-stage, distroless base)
5. sast         -- Semgrep SAST scan on all service code
6. sca          -- npm audit + safety (Python) for dependency CVEs
7. opa-lint     -- opa fmt + opa check on all Rego policies
8. tf-validate  -- terraform validate on all modules
```

All stages must pass for a PR to be mergeable.

**`deploy-staging.yml` stages (sequential):**

```
1. build-push   -- Build and push Docker images to ECR (tagged with commit SHA)
2. tf-plan      -- terraform plan for staging environment
3. tf-apply     -- terraform apply (auto-approved in staging)
4. deploy-ecs   -- Update ECS task definitions to new image tags
5. smoke-test   -- Run smoke test suite against staging
    - Health check all services (/health)
    - Ingest test repo (keel itself, last 5 commits)
    - Semantic search sanity check
    - Context retrieval sanity check
    - OPA policy smoke test (known allow + known deny)
```

**`deploy-prod.yml` stages (sequential, manual trigger):**

```
1. verify-staging   -- Assert staging smoke tests passed in last 2h
2. tf-plan-prod     -- terraform plan for production (human reviews output)
3. approval-gate    -- GitHub Environment protection rule (named approvers)
4. tf-apply-prod    -- terraform apply for production
5. deploy-ecs-prod  -- Blue/green ECS deployment (CodeDeploy integration)
6. smoke-prod       -- Same smoke suite against production
7. notify           -- Slack notification to #platform-deploys
```

---

## 9. Resolving the 10 Data-Model Deferred Items

### DM-OQ-01: Test Entity Full Schema

**Decision:** The `Test (TC)` entity is defined as a Neo4j aggregate with the following schema. Two sub-types exist: `TestCase` (the specification) and `TestRun` (an execution record in Postgres).

**TestCase schema (Neo4j, label: `TestCase`):**

| Field | Type | Meaning |
|---|---|---|
| `tcId` | UUID | Stable identifier |
| `tenantId` | UUID | Owner tenant |
| `appId` | UUID | Target application |
| `tcCode` | VARCHAR(32) | Human-facing ID: `TC-[A-Z0-9-]+` |
| `type` | ENUM | `unit \| integration \| contract \| api \| e2e \| performance \| security \| characterisation` |
| `title` | VARCHAR(512) | Test title |
| `description` | TEXT | What this test verifies |
| `gherkinScenario` | TEXT | Given/When/Then if applicable (BDD) |
| `filePath` | VARCHAR(2048) | Repo-relative path to test file |
| `status` | ENUM | `draft \| certified \| deprecated` |
| `certificationState` | ENUM | For characterisation tests only: mirrors `SemanticConcept.certificationState`; null for others |
| `coveredArtifacts` | UUID[] | IDs of Requirements, NFRs, or Endpoints this test covers |
| `verificationConceptRef` | UUID | FK → SemanticConcept.conceptId (for characterisation tests only) |
| `createdAt` | TIMESTAMP WITH TZ | — |

**TestRun schema (Postgres):**

| Field | Type | Meaning |
|---|---|---|
| `runId` | UUID | Stable identifier |
| `tenantId` | UUID | Owner tenant |
| `tcId` | UUID | FK → TestCase.tcId |
| `triggeredBy` | ENUM | `ci \| manual \| back-translation` |
| `outcome` | ENUM | `passed \| failed \| timed-out \| error` |
| `durationMs` | INTEGER | Execution duration |
| `outputSummary` | TEXT | Pass/fail details |
| `ranAt` | TIMESTAMP WITH TZ | — |

**Relationships:**
- `TestCase COVERS Requirement` (N:N, Neo4j)
- `TestCase COVERS NFR` (N:N, Neo4j)
- `TestCase VERIFIES SemanticConcept` (1:1, Neo4j — for characterisation tests only)

**Schema additions required:** None beyond the above.

**API changes:** Graph Query API adds `GET /api/v1/graph/tests/{appId}` to list tests covering a requirement or semantic concept.

---

### DM-OQ-02: Persona Entity Schema

**Decision:** `Persona` is a Neo4j entity representing a digital-twin or reviewer agent configuration. Phase 1 note: Persona is defined in the schema but only surfaced in Phase 2 (ideation studio). The entity is created now to anchor traceability.

**Persona schema (Neo4j):**

| Field | Type | Meaning |
|---|---|---|
| `personaId` | UUID | Stable identifier |
| `tenantId` | UUID | Owner tenant |
| `name` | VARCHAR(128) | Display name (e.g. "Skeptical Investor") |
| `type` | ENUM | `founder \| investor \| customer \| domain-expert \| economist \| reviewer \| challenger` |
| `configBody` | JSONB | Persona system prompt and behavioural parameters |
| `scope` | ENUM | `platform \| tenant \| project` — who can use this persona |
| `certifiedBy` | VARCHAR(255) | Named certifier (required for scope=platform or tenant) |
| `certifiedAt` | TIMESTAMP WITH TZ | Certification timestamp |
| `status` | ENUM | `draft \| certified \| deprecated` |
| `createdAt` | TIMESTAMP WITH TZ | — |

**Persona governance:** Platform-scope personas (e.g. standard "Skeptical Investor") are certified by the platform team and version-controlled in Git. Tenant-scope personas require a named tenant certifier. Project-scope personas can be created by any team member but are not shared beyond the project.

**Schema additions required:** None beyond the above. `Persona` is linked to `GrillSession` via a `USES_PERSONA` Neo4j edge (N:N — a session may use multiple personas).

---

### DM-OQ-03: Taint Propagation Implementation

**Decision:** Taint is enforced at two layers: (1) OPA Rego policy at the Model Router egress (blocking, per FR-MOD-05), and (2) a taint-propagation middleware in the Context Service and Ingestion pipeline (computes aggregate taint at assembly time). Not one or the other — both.

**Why both layers:**
- The ingestion middleware computes and stores `taint` on each `ContextEntry` at write time (not at query time). This means taint is materialized on the entity, not computed on the fly during retrieval — making it fast and auditable.
- The OPA egress check is the enforcement point. It re-validates the aggregate taint of the assembled prompt immediately before dispatch. This is the trust boundary — even if taint was incorrectly set during ingestion (a bug), the egress check provides a second line of defence.

**Propagation rule (implemented in Context Service):**
```
For any derived artifact (summary, embedding chunk, retrieved context):
  aggregateTaint = {
    tenant: source.taint.tenant,              // always single tenant
    scope: min_scope(source taints),          // most restrictive wins
    classification: max_classification(source taints),  // most restrictive wins
    residency: max_restrictive_residency(source taints) // on-prem > cloud
  }
```

**Declassification:** Only a user with the `GovernanceOwner` role may declassify. Declassification writes a `DeclassificationEvent` to Postgres and updates the `taint` field on the entity in Neo4j. The OPA policy re-evaluates the updated taint on the next dispatch.

**Schema additions required:** `DeclassificationEvent` (see DM-OQ-05).

---

### DM-OQ-04: pgvector Dimensionality and Embedding Model Selection

**Decision:** Phase 1 uses `text-embedding-3-small` (OpenAI) with 1536 dimensions. The `VECTOR(1536)` dimensionality in the data model is confirmed correct.

**Rationale for `text-embedding-3-small`:**
- 1536-dimensional vectors: strong retrieval quality, established model, well-understood behaviour
- Supported by pgvector's `ivfflat` and `hnsw` index types
- Cost-effective for Phase 1 pilot volume (Keel codebase grows incrementally from zero)
- Vendor: OpenAI — already a dependency via Model Router; no new vendor relationship

**Alternatives considered:**
- `text-embedding-ada-002`: older model, same dimensionality, superseded by `text-embedding-3-small`; rejected (inferior quality)
- `cohere-embed-v3`: excellent quality but adds a third provider relationship for Phase 1; rejected (additional complexity)
- Self-hosted (`all-MiniLM-L6-v2`): 384 dimensions, lower quality for code retrieval; rejected (quality sacrifice not worth the operational complexity)

**Governance (per FR-ING-03a):**
- `Tenant.embeddingModelVersion` is pinned to `text-embedding-3-small` at tenant creation
- Re-embedding requires explicit governance approval + cost-estimate gate (estimated re-embedding cost shown to governance owner before upgrade executes)
- Vectors from a superseded model version are tagged `stale-embedding` in `context_entry_vectors.retiredAt` and excluded from retrieval
- `hnsw` index used (better query performance than `ivfflat` for this scale)

**pgvector index (Postgres DDL):**
```sql
CREATE INDEX ON context_entry_vectors USING hnsw (vector vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);
-- Partial index to exclude retired vectors:
CREATE INDEX ON context_entry_vectors USING hnsw (vector vector_cosine_ops)
  WHERE retired_at IS NULL;
```

**Schema confirmation:** `context_entry_vectors.vector VECTOR(1536)` — locked.

---

### DM-OQ-05: DeclassificationEvent Schema

**Decision:** `DeclassificationEvent` is a Postgres entity (append-only audit log, not a graph traversal target).

**Schema (Postgres):**

| Field | Type | Meaning |
|---|---|---|
| `eventId` | UUID | Stable identifier; immutable |
| `tenantId` | UUID | Owner tenant |
| `actorId` | VARCHAR(255) | User identity; must have GovernanceOwner role |
| `artifactType` | VARCHAR(128) | Entity type being declassified (e.g. `ContextEntry`) |
| `artifactId` | UUID | ID of the artifact being declassified |
| `sourceTaint` | JSONB | `{tenant, scope, classification, residency}` before declassification |
| `targetTaint` | JSONB | `{tenant, scope, classification, residency}` after declassification |
| `justification` | TEXT | Required non-empty; stated reason |
| `approvedBy` | VARCHAR(255) | Second approver (required for RESTRICTED → lower); may equal actorId for INTERNAL → lower |
| `createdAt` | TIMESTAMP WITH TZ | Immutable event timestamp |

**Invariants:**
- `targetTaint.classification` must be less restrictive than `sourceTaint.classification` (declassification only; re-classification to higher is not a `DeclassificationEvent`)
- `actorId` must hold `GovernanceOwner` role at call time (validated by API Gateway RBAC)
- The `DeclassificationEvent` is written to Postgres before the taint field on the entity is updated in Neo4j (event-first ordering; Neo4j write can retry if it fails)

---

### DM-OQ-06: ModelFallbackEvent Schema

**Decision:** No separate `ModelFallbackEvent` entity. The `ModelCall` record already captures `fallbackUsed: boolean` and `fallbackReason: text`. Dashboard queries over `ModelCall WHERE fallbackUsed = true` are sufficient for Phase 1 surfacing.

**Rationale:** A separate event entity would duplicate fields already on `ModelCall`. The OTel telemetry for fallback events (emitted by the Model Router on each fallback step) provides the time-series view for dashboards. A dedicated entity adds storage and query complexity without solving a problem that queries over `ModelCall` do not already address.

**Dashboard query:**
```sql
SELECT provider, model, fallbackReason, COUNT(*) as occurrences, AVG(latencyMs)
FROM model_calls
WHERE tenant_id = $tenantId
  AND fallback_used = true
  AND created_at > now() - interval '24 hours'
GROUP BY provider, model, fallbackReason
ORDER BY occurrences DESC;
```

**Phase 2 note:** If operational dashboards reveal the need for richer fallback event semantics (e.g. tracking the full degradation chain across multiple fallback steps), a dedicated `ModelFallbackEvent` entity can be added without a breaking change.

---

### DM-OQ-07: ContextConflict Surfacing Entity

**Decision:** No separate `ContextConflict` entity. The `ContextEntry.conflictedWith: UUID[]` array captures which entries conflict. A Postgres materialized view over Neo4j-exported conflict data surfaces conflicts for the dashboard.

**Rationale:** The conflict state is fully captured by the `conflictedWith` field on each `ContextEntry`. Adding a separate entity for the conflict event creates two sources of truth. The notification mechanism (surfacing to the context library owner) is implemented as:
1. When the Context Service detects a new conflict (same-tier certified entries with contradicting bodies detected at write time via semantic similarity check), it:
   - Updates both `ContextEntry.conflictedWith` arrays in Neo4j
   - Emits an OTel event `keel.context.conflict.detected`
   - Inserts a notification record in a `Notification` Postgres table (owner, type, message, createdAt)
2. The Web UI polls `GET /api/v1/context/conflicts` which queries Neo4j for `ContextEntry WHERE conflictedWith IS NOT EMPTY`

**`Notification` Postgres table (new, minimal):**

| Field | Type | Meaning |
|---|---|---|
| `notificationId` | UUID | Stable identifier |
| `tenantId` | UUID | Owner tenant |
| `recipientId` | VARCHAR(255) | User identity of the notification recipient |
| `type` | ENUM | `context-conflict \| graph-stale \| budget-warning \| bypass-escalation \| model-fallback` |
| `payload` | JSONB | Notification-type-specific data |
| `readAt` | TIMESTAMP WITH TZ | Null = unread |
| `createdAt` | TIMESTAMP WITH TZ | — |

---

### DM-OQ-08: Archive and Data-Retention Policy

**Decision:** The following retention policy is locked for Phase 1. It must be reviewed by the platform governance forum before Phase 2 (when regulated/financial-services tenants are onboarded).

| Entity | Retention | Policy |
|---|---|---|
| `Session` | 90 days active; 2 years archive | Sessions older than 90 days moved to `session_archive` table (same schema, separate partition); purged at 2 years |
| `ModelCall` | 2 years | Financial audit trail; never purged in Phase 1 |
| `BypassEvent` | 7 years | Regulatory compliance; append-only, never purged |
| `DeclassificationEvent` | 7 years | As above |
| `MetricSample` | 90 days hot; 2 years cold (S3 Glacier) | Time-series data; hot in Postgres, cold exported to S3 |
| `ContextEntry` (retired) | `retiredAt` preserved; embedding vector retained for 2 years | Audit trail for context history |
| `SemanticConcept` (rejected) | Retained indefinitely | Part of the RE audit trail |
| `BudgetEvent` | 2 years | Cost audit |
| `Notification` | 30 days | Ephemeral; purged on read + 30 days |
| L1 CodeNodes (deleted files) | Soft-deleted (deletedAt set), retained 1 year | Traceability for deleted code |

**Implementation:** A daily Postgres maintenance job (ECS scheduled task) executes retention TTL policies. Neo4j archival is per-tenant database backup (weekly full, daily incremental to S3). No in-place deletion from Neo4j in Phase 1 beyond soft-delete.

---

### DM-OQ-09: AaC Impact Analysis Graph Query Design

**Decision:** The AaC impact analysis query is implemented as a multi-hop Cypher query executed by the Graph Query Service. The query is bounded (max 5 hops) and runs asynchronously on AaC target state change events.

**Query pattern (Cypher):**
```cypher
// Given: a changed ArchitectureElement (elementId)
// Find: all in-flight branches/projects affected

MATCH (ae:ArchitectureElement {elementId: $elementId})
  <-[:DERIVED_FROM]-(adr:ADR)
  <-[:JUSTIFIED_BY]-(req:Requirement)
  <-[:IMPLEMENTS]-(feature:Feature)
  <-[:HAS]-(product:Product)
  <-[:DEFINES]-(intent:ProductIntent)
OPTIONAL MATCH (req)<-[:MIRRORS]-(wi:WorkItem)
OPTIONAL MATCH (req)<-[:VERIFIED_BY]-(test:TestCase)
RETURN
  ae.elementId AS changedElement,
  ae.name AS elementName,
  collect(DISTINCT req.reqCode) AS affectedReqCodes,
  collect(DISTINCT wi.externalId) AS affectedWorkItems,
  collect(DISTINCT feature.featureId) AS affectedFeatures
LIMIT 500
```

**Performance notes:**
- The query runs on the per-tenant Neo4j database (no cross-tenant data)
- Bounded by `LIMIT 500` to prevent runaway traversals on large graphs
- An index on `ArchitectureElement.elementId` ensures the anchor lookup is O(1)
- If the result set is large (> 100 affected items), the impact analysis is paginated and surfaced progressively in the UI
- Phase 2 adds caching of impact analysis results (invalidated on next AaC change)

**Trigger mechanism:**
- Architect commits updated AaC YAML to Git → GitHub webhook → AaC Change Event
- AaC Change Event consumed by Graph Query Service
- Impact analysis query runs asynchronously (no blocking of the AaC write)
- Results stored in a `AaCImpactAnalysis` Postgres table (tenantId, elementId, affectedItems JSONB, computedAt)
- Affected teams notified via `Notification` table (type: `aac-drift-propagation`)

---

### DM-OQ-10: GrillSession Convergence Condition Implementation

**Decision:** Convergence is defined operationally as: all active agent personas have proposed a substantive answer AND the cosine similarity between the aggregate proposal vectors of consecutive rounds is >= 0.95 (i.e., proposals have converged to similarity > 0.95) for two consecutive rounds.

**Implementation:**

The GrillSession orchestrator (running inside the Model Router / Orchestrator Agent) maintains a per-session convergence state:

```typescript
interface DebateRound {
  roundNumber: number;
  personaProposals: Array<{
    personaId: string;
    proposalText: string;
    proposalVector: number[];  // 1536-dim embedding of the proposal text
  }>;
  aggregateVector: number[];   // mean of persona proposal vectors
}

interface ConvergenceState {
  rounds: DebateRound[];
  converged: boolean;
  convergenceRound: number | null;
}

function checkConvergence(state: ConvergenceState, threshold = 0.95): boolean {
  if (state.rounds.length < 2) return false;
  const lastTwo = state.rounds.slice(-2);
  // All personas must have proposed in both rounds
  if (!allPersonasProposed(lastTwo)) return false;
  // Cosine similarity between aggregate vectors of the last two rounds
  const similarity = cosineSimilarity(
    lastTwo[0].aggregateVector,
    lastTwo[1].aggregateVector
  );
  return similarity >= threshold;
}
```

**Non-convergence path (cap reached):**
- `GrillSession.status` is set to `completed`
- `GrillSession.convergenceReached` = false
- `GrillSession.unresolvedFlags` is populated with the last round's divergent questions
- A human decision is required (surfaced in UI as "Debate reached turn cap without consensus — these questions need your decision")
- The truncated transcript is retained in the GrillTurn graph (never discarded)

**Configuration:** `GrillSession.maxTurns` (default 20, configurable per tenant and per `subjectType`). The convergence threshold (default 0.95) is a tenant-configurable value stored in `TenantConfig` (Postgres).

**Embedding used:** The same `text-embedding-3-small` model used for context retrieval (confirmed in DM-OQ-04). Proposal embeddings are generated by the Model Router's context assembly pipeline and stored transiently per session (not persisted to the vector store).

---

## 10. ADR Stubs

### ADR-TA-001: Technology Selection for RE Pipeline (LSP + Tree-sitter vs Alternatives)

*Date: 2026-06-21 | Status: Accepted*

**Context:**  
The RE engine requires deterministic, multi-language code analysis to build a knowledge graph of functions, classes, call hierarchies, and type relationships. Three approaches were considered: (a) build a custom parser per language; (b) use a third-party code intelligence service (e.g. Sourcegraph's code intelligence platform); (c) wrap existing, battle-tested LSP servers (TypeScript Language Server, pyright) behind a thin adapter, with Tree-sitter running in parallel for AST detail.

**Decision:**  
Wrap existing LSP servers behind a thin language-agnostic adapter. Tree-sitter provides fine-grained AST detail (decorators, type annotations, complexity) that LSP does not expose. The two tools run in parallel per file; the Normaliser merges their output into canonical CodeNode structs. Phase 1 servers: `typescript-language-server` and `pyright`.

**Rationale:**  
LSP servers for TypeScript and Python are among the most battle-tested pieces of software in the industry — maintained by Microsoft and Meta respectively, with millions of users. Building a custom parser would require years to reach equivalent accuracy. A third-party service (Sourcegraph) would introduce a vendor dependency, external data transfer (violating the tenant boundary principle), and cost that scales with codebase size. The adapter approach gives us the accuracy of production-grade LSP servers with a thin integration surface we control. Tree-sitter adds AST detail that LSP omits (it operates at the symbol level, not the syntax level). The combination covers all CodeNode fields required by the data model.

**Alternatives Considered:**  
- Custom parser per language: rejected — prohibitive build cost, lower accuracy than LSP
- Sourcegraph code intelligence API: rejected — external data transfer violates tenant boundary; vendor lock-in
- Language Server Protocol only (no Tree-sitter): rejected — LSP does not expose decorators, barrel file detection, cyclomatic complexity

**Consequences:**  
Positive: Production-grade accuracy from day 1; no parser maintenance burden; Phase 2 language expansion is adding a new LSP server to the adapter, not building a new parser.  
Negative: LSP servers are long-lived processes that must be lifecycle-managed (startup, crash recovery, per-tenant isolation). The adapter introduces a process management concern. LSP servers have high memory usage for large TypeScript projects (typescript-language-server can use 2–4GB for large codebases); Fargate task sizing must account for this.

---

### ADR-TA-002: OPA at Router Egress vs. Middleware Taint Enforcement

*Date: 2026-06-21 | Status: Accepted*

**Context:**  
FR-MOD-05 requires that no cross-tenant or out-of-boundary content reaches a model provider. Two enforcement approaches were proposed: (a) OPA/Rego policy called synchronously at Model Router egress before each dispatch; (b) middleware layer in the Context Service that validates taint at retrieval time and refuses to assemble cross-tenant context into the prompt.

**Decision:**  
Both layers. The Context Service middleware computes and materialises aggregate taint at context assembly time; OPA at the router egress is the final enforcement gate immediately before dispatch. Neither layer alone is sufficient.

**Rationale:**  
The Context Service middleware prevents cross-tenant context from being assembled into the prompt payload in the first place — fail early, fail loud. However, the router is the single egress point where the assembled prompt is fully visible as a unit; only the router can evaluate the aggregate taint across all context pieces together. If the middleware has a bug, the router's OPA check is the last line of defence. Defence in depth for a blocking security control (FR-GOV-04) requires both layers. OPA as a sidecar avoids network latency (local process call, not an HTTP hop to a remote service). Rego policies are version-controlled in Git alongside application code — testable, auditable, and reviewable.

**Alternatives Considered:**  
- OPA only (no middleware): rejected — allows cross-tenant context to be assembled and only caught at the last moment; no fail-early protection; complex OPA rule must understand the full context assembly structure
- Middleware only (no OPA): rejected — middleware is application code; a programming error bypasses the check; no declarative, independently auditable policy gate

**Consequences:**  
Positive: Defence in depth for the most critical security control; OPA policies are independently testable; taint computation is materialised (fast at egress check time).  
Negative: Two enforcement points mean two places to maintain taint logic. Must ensure they stay consistent. Mitigation: the OPA Rego policy is the authoritative definition; the middleware implements the same rules derived from the Rego policy.

---

### ADR-TA-003: ECS Fargate vs. Kubernetes for Phase 1

*Date: 2026-06-21 | Status: Accepted*

**Context:**  
The platform requires an orchestrated container runtime for 9 distinct Fargate services in Phase 1. The two primary options are Amazon ECS with Fargate (fully managed, AWS-native) and Kubernetes (EKS or self-managed).

**Decision:**  
ECS Fargate for Phase 1.

**Rationale:**  
Phase 1 is a single-tenant (Keel dogfoods itself) beachhead MVP. The operational overhead of running and maintaining a Kubernetes control plane is not justified for this stage. ECS Fargate eliminates node management entirely — no EC2 fleet to patch, no cluster upgrades, no pod scheduling complexity. Terraform support for ECS is mature. The service count (9) is well within ECS's operational comfort zone without the need for Kubernetes's advanced scheduling (affinity, taints, custom controllers). Cost: Fargate compute is slightly more expensive per vCPU-hour than equivalent EC2 in Kubernetes, but the operational cost saving at Phase 1 scale far outweighs this. The Terraform module structure is designed so that migrating to EKS in Phase 2 (when multi-tenant scale demands it) requires updating the `ecs-cluster` and `fargate-service` modules only — the service application code is unaffected.

**Alternatives Considered:**  
- EKS (managed Kubernetes): rejected for Phase 1 — operational complexity not justified at MVP scale; control plane cost; team familiarity with ECS is sufficient
- Self-managed Kubernetes on EC2: rejected — maximum operational burden, minimum managed service benefit

**Consequences:**  
Positive: Zero node management; fast time to production; Terraform ecosystem well-supported; auto-scaling built in.  
Negative: Less flexibility than Kubernetes (no custom scheduling, no CRDs, no service mesh); migrating to EKS in Phase 2 requires rewriting Terraform modules for compute. Not a concern for Phase 1.

---

### ADR-TA-004: pgvector Embedding Model Selection

*Date: 2026-06-21 | Status: Accepted*

**Context:**  
The platform requires a vector embedding model for semantic search over context entries and CodeNode chunks. The model must be pinned per tenant (FR-ING-03a); re-embedding is a governed event. Phase 1 pilot is the Keel codebase itself (TypeScript + Python).

**Decision:**  
`text-embedding-3-small` (OpenAI), 1536 dimensions, `hnsw` index in pgvector.

**Rationale:**  
`text-embedding-3-small` is OpenAI's current-generation small embedding model with strong retrieval quality for code and prose. It produces 1536-dimensional vectors, matching the `VECTOR(1536)` type already specified in the data model. OpenAI is already a dependency via the Model Router (for fallback model support), so this introduces no new vendor relationship. The `hnsw` pgvector index provides better approximate nearest-neighbour query performance than `ivfflat` at the pilot data volumes, without requiring the pre-training step that `ivfflat` demands. At Phase 1 pilot scale (Keel codebase growing incrementally from zero), embedding costs are trivial.

**Alternatives Considered:**  
- `text-embedding-ada-002`: rejected — superseded by `text-embedding-3-small`; lower retrieval quality
- Cohere `embed-v3`: rejected — adds a new vendor relationship at MVP; excellent quality but not worth the complexity
- Self-hosted `all-MiniLM-L6-v2` (384 dimensions): rejected — lower retrieval quality for code; 384 dimensions limits future ANN index options; operational burden of self-hosting

**Consequences:**  
Positive: No new vendor; well-understood model; established pgvector compatibility; re-embedding governance is clear (pinned version, governed upgrade).  
Negative: External API dependency for embedding generation (ingestion is blocked if OpenAI embedding endpoint is unavailable). Mitigation: embedding calls are retried with exponential backoff; in the event of prolonged unavailability, ingest runs complete without embeddings and are flagged for re-embedding when the service recovers (CodeNodes are still written to Neo4j — only the pgvector entries are missing).

---

### ADR-TA-005: MCP as the CLI-to-Platform Interface

*Date: 2026-06-21 | Status: Accepted*

**Context:**  
The Phase 1 Execution Plane is the existing `ai-sdlc` CLI harness running locally on the engineer's machine. The harness needs to query the Keel platform (RE graph, context library, advisory posture) to ground its agent actions in deterministic facts rather than model guesswork. Two integration patterns were considered: (a) a REST API that the CLI harness calls directly via HTTP; (b) an MCP (Model Context Protocol) server that exposes Keel's capabilities as MCP tools, which the harness's underlying Claude agent can invoke natively.

**Decision:**  
MCP server as the CLI-to-platform interface. The MCP Server is deployed as a Fargate service (also runnable locally for development), exposed behind the API Gateway.

**Rationale:**  
The `ai-sdlc` harness is built on Claude Code, which natively supports MCP tool calls. Exposing Keel as MCP tools means the harness agent can call `keel_search_codebase`, `keel_get_callgraph`, etc. as first-class tool invocations — exactly how Claude Code is designed to consume capabilities. The alternative (a bespoke REST API the CLI wraps) requires the harness to manage HTTP client code, handle errors, and manually inject responses into the agent's context. MCP handles all of this natively. The MCP protocol is an open standard (Anthropic, 2024) with growing adoption; building to it now avoids a proprietary integration. MCP tools are self-describing (schema + description), making them discoverable by the agent without additional documentation.

**Alternatives Considered:**  
- REST API only (no MCP): rejected — requires custom CLI-side HTTP client + response formatting; loses native agent tool-call integration; more glue code with no architectural benefit
- gRPC: rejected — higher complexity than MCP for this use case; no native Claude Code support; would require a gRPC client in the harness

**Consequences:**  
Positive: Native integration with Claude Code's tool-use capability; MCP tools are self-describing and discoverable; standard protocol with growing ecosystem support; the MCP server can also serve other IDE integrations (VS Code extension, JetBrains plugin) in Phase 2.  
Negative: MCP is a relatively new protocol (2024); the ecosystem is still maturing; if Anthropic significantly changes the MCP spec, the server implementation requires updating. Mitigation: the MCP server is a thin adapter over the Graph Query Service and Context Service REST APIs — the business logic is in those services, not in the MCP layer; an MCP spec change requires updating the adapter only.

---

## 11. Security Architecture

### 11.1 Threat Model Summary (Top 5 Threats)

**Threat 1: Prompt Injection via Ingested Documents**  
*Attack:* A malicious document submitted for ingestion (PDF, DOCX, etc.) contains adversarial instructions designed to hijack agent behaviour when retrieved as context.  
*Mitigation:*  
- FR-ING-07: Pattern-based detection + LLM-judge (isolated context, no tool access) at ingestion time
- Quarantine workflow: flagged content goes to human review before embedding
- Router egress sanitisation: injection-pattern delimiter escaping on retrieved context before it enters any agent prompt
- Monitoring: OTel event `keel.ingestion.injection_detected` alerts on-call

**Threat 2: Cross-Tenant Data Leak via Model Router**  
*Attack:* A bug in context assembly accidentally includes a context object from Tenant A in a prompt dispatched for Tenant B.  
*Mitigation:*  
- Structural isolation: separate Neo4j database per tenant; context retrieval queries are scoped to tenant database at connection time
- Monotonic taint propagation: every context object carries `{tenant, scope, classification, residency}`
- OPA taint egress check: blocking gate at router before every dispatch; cross-tenant context = immediate deny + CRITICAL audit event
- No shared embeddings/indexes/caches (FR-MOD-06): pgvector queries are filtered by `tenantId` AND the connection pool is tenant-aware
- Audit: every taint violation attempt logged with full context to Postgres

**Threat 3: Supply Chain Attack via Auto-Remediation PRs**  
*Attack:* A crafted CVE description prompt-injects a backdoored fix into the CVE fix generator; the backdoored fix is merged to production.  
*Mitigation:*  
- FR-SEC-04: All auto-generated fix PRs pass SAST (Semgrep) and SCA (same CVE feed) before being raised
- Human review is mandatory before merge — auto-merge is a blocking control (FR-GOV-04)
- Fix generator runs in an isolated context with no tool access to production systems
- If the fix introduces a new vulnerability: `RemediationRejected` event; new fix strategy attempted with failure as additional context
- Provenance: every generated fix carries a `modelCallRef` for audit

**Threat 4: Agent Privilege Escalation**  
*Attack:* An agent (e.g. VerificationAgent) attempts to write to the graph or dispatch a model call beyond its privilege scope — either via a bug or a crafted prompt that convinces the agent it has broader permissions.  
*Mitigation:*  
- FR-GOV-08: Every agent is instantiated with a capability object that physically cannot issue out-of-scope API calls (structural, not policy-only)
- API Gateway RBAC: every request validated against AgentRole.allowedWriteScopes before execution
- OPA privilege check: secondary enforcement at the API layer
- Privilege violation = CRITICAL audit event + alert
- VerificationAgent has zero write access anywhere (structurally enforced)

**Threat 5: Token Budget Exhaustion (Runaway Agent Loop)**  
*Attack:* A misconfigured or looping agent consumes unbounded tokens, causing cost blowout or denial-of-service for legitimate users.  
*Mitigation:*  
- FR-MOD-08: Hard token budget per session (warn at 80%, pause at 95%, kill at 100%)
- FR-GRILL-06: Configurable max-turn cap on adversarial/party-mode debates; unresolved-at-cap → human decision
- Circuit breaker in Model Router: 3 consecutive failures → 60s open circuit
- Session-level kill: `budgetState = exhausted` prevents any further dispatch
- Tenant monthly budget cap: advisory alert at 80% in Phase 1, hard enforcement in Phase 2
- OTel alert: `keel.budget.exhausted` triggers immediate notification

### 11.2 Network Security

| Layer | What is exposed | What is private |
|---|---|---|
| Internet | ALB HTTPS (443); WAF-fronted | Everything else |
| Public subnets | ALB, NAT Gateway | — |
| Private subnets | All ECS Fargate services, Neo4j, RDS Postgres, OTel Collector | — |
| WAF rules | OWASP Core Rule Set v3.3; rate limit rules (1000 req/min per IP); SQL injection rules; XSS rules | — |
| TLS | TLS 1.3 only; ACM certificate on ALB; TLS on all internal service-to-service calls (mTLS Phase 2) | — |
| VPC Flow Logs | All VPC traffic logged to S3 (keel-logs bucket) | — |
| Security Groups | Principle of least privilege: each ECS service SG allows inbound only from ALB SG or calling service SG | — |
| Neo4j | Inbound only from Graph Query Service SG and RE Ingestion Service SG; no internet access | — |
| RDS Postgres | Inbound only from ECS task SGs; no internet access | — |

### 11.3 Secret Handling

- No secrets in application code (enforced by Semgrep SAST rule: detect hardcoded credentials)
- No secrets in Terraform state — only Secrets Manager ARN references
- No secrets in Git — `.env` files globally gitignored; secret scanning (GitHub Advanced Security) enabled on the Keel repo
- All secrets referenced as environment variables injected by ECS at task startup from Secrets Manager ARNs
- Secrets in logs: masked by OTel transformation rule before forwarding to Dynatrace
- Application code accesses secrets only via environment variables (`process.env.ANTHROPIC_API_KEY`) — never via SDK calls to Secrets Manager at runtime (the ECS task role injects them at startup)

### 11.4 Audit Log Flow

Every `BypassEvent`, `ModelCall`, privilege violation, and taint violation reaches the operational Postgres database via the following path:

```
Event occurs in service (e.g. Model Router detects taint violation)
        |
        v
Service writes event record directly to RDS Postgres (synchronous write)
        |
        v
Service emits OTel span with event metadata (asynchronous, best-effort)
        |
        +---------> OTel Collector (Fargate) ------> Dynatrace (APM + alert)
        |
        v
RDS Postgres (append-only audit tables: bypass_events, model_calls,
  declassification_events, budget_events, notification)

Audit query surface:
  - Web UI: Governance posture dashboard (queries Postgres via API Gateway)
  - Compliance export: scheduled ECS task exports audit tables to S3 in
    JSON-Lines format for examiner review (FR-MT-04)
```

**Audit guarantees:**
- `BypassEvent` and `DeclassificationEvent` are written before the action they record is permitted to proceed (write-first ordering)
- Postgres is the authoritative audit store; OTel is supplementary
- Audit tables have no DELETE privilege granted to any application role (append-only)
- Monthly audit export to S3 Glacier for 7-year retention

---

## 12. Open Questions / Deferred to Plan Phase

The following items were identified during tech-arch but cannot be fully resolved here. They are handed off to the plan phase.

| # | Item | Why Deferred | Recommended Plan-Phase Action |
|---|---|---|---|
| OQ-TA-01 | LSP server memory sizing for large TypeScript codebases | `typescript-language-server` can use 2–4GB RAM on large codebases; Fargate task memory ceiling (30GB) may constrain parallelism on very large repos | Benchmark LSP memory usage against the Keel codebase as it grows; determine Fargate task definition memory per language |
| OQ-TA-02 | Neo4j Enterprise licence and multi-database limits | Neo4j Enterprise's per-tenant database model requires an Enterprise licence; the number of databases per cluster has practical limits (tested up to ~1000 in our research) | Confirm licence model, per-cluster database limit, and the scale-out strategy (multiple clusters) before Phase 1 production onboarding |
| OQ-TA-03 | OIDC provider integration specifics | The SSO/OIDC integration requires tenant-specific IdP configuration (issuer URLs, group-to-role mapping); the mapping from enterprise directory groups to Keel AgentRoles is tenant-specific | Plan phase must produce a per-tenant OIDC configuration runbook; the `Tenant.oidcConfig` schema must be designed |
| OQ-TA-04 | pgvector `hnsw` index rebuild strategy on large tables | As the `context_entry_vectors` table grows, the `hnsw` index needs periodic rebuilding for optimal recall; this is an offline operation that blocks reads | Plan phase must design the index rebuild schedule and the read-fallback during rebuild (linear scan with `ivfflat` temporarily) |
| OQ-TA-05 | GitHub App vs OAuth App for repo access | The Git Integration Layer needs to authenticate to GitHub to read file content and register webhooks. GitHub App (preferred for enterprise: fine-grained permissions, no user account dependency) vs OAuth App (simpler setup) | Plan phase must select and implement one approach; GitHub App is recommended but requires per-org installation approval |
| OQ-TA-06 | MCP server authentication model for local CLI | The MCP server requires the engineer's CLI to authenticate (OAuth device flow? API key? JWT derived from SSO?) | Plan phase must design the CLI authentication flow (recommendation: short-lived JWT derived from SSO via device flow; API key as fallback for CI/CD) |
| OQ-TA-07 | Blocking-list governance ownership | FR-GOV-04 defines the blocking list but who governs changes to it — ARB, security team, or platform governance forum? | Platform governance forum (established in Phase 2); in Phase 1, the platform owner role approves blocking-list changes |
| OQ-TA-08 | Code map UX specification | The G-UX-01 gap analysis item identified that the interactive code map needs a full UX spec before implementation. This was not completed before tech-arch. | Plan phase must commission the code map UX spec (hierarchical treemap + force-directed drill-down + L2 heatmap overlay) before the Web UI build task is planned |
| OQ-TA-09 | Characterisation test execution environment provisioning | FR-RE-16 specifies ephemeral OCI containers for back-translation test execution. Phase 1 defers L2 entirely, but the container image pull, secrets injection, and network isolation design for test execution needs to be ready for Phase 2 sprint 1 | Plan phase should include a Phase 2 readiness spike for the OCI test execution environment design |
| OQ-TA-10 | Tenant monthly budget cap enforcement architecture | DM-OQ-03 resolved session-level caps. Tenant monthly caps are advisory-only in Phase 1. The schema for a `TenantBudget` aggregate (Postgres) and the enforcement mechanism need to be designed | Plan phase includes the `TenantBudget` entity design and the enforcement integration with the Model Router |

---

*End of Keel Technical Architecture v1.0.0.*  
*Next phase: plan — this document and data-model.md are the primary inputs.*  
*All FR-/NFR- IDs in this document are traceable to AI-PDLC-Platform-PRD.md v0.3.*  
*All DM-OQ-01 through DM-OQ-10 items are resolved — no TBDs remain.*
