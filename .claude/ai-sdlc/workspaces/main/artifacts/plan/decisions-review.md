# Keel Phase 1 — Decisions Review
*Answer each question. Your responses will be locked into decisions.md.*

---

## RE Graph L1

**OQ-001 — LSP Fargate memory ceiling**
typescript-language-server can use 2-4GB on large codebases.
> What Fargate memory should we allocate for the LSP task? (e.g. 2GB / 4GB / 8GB / benchmark first)

**OQ-002 — GitHub App vs OAuth App**
GitHub App = fine-grained permissions, org-level install (requires admin approval). OAuth App = simpler, tied to a user account.
> Which for Phase 1? (GitHub App / OAuth App / both — App for prod, OAuth for dev)

**OQ-003 — Neo4j write batch size**
Too large = big rollbacks on failure. Too small = slow throughput.
> Default batch size? (e.g. 25 / 50 / 100 / configurable default)

**OQ-004 — Timezone for staleness detection**
Without a tenant timezone field, all GraphStale checks default to UTC — false advisories for non-UTC tenants.
> Add timezone to Application entity? (yes / no / defer to Phase 2)

---

## L2 Thin Slice

**OQ-005 — Back-translation confidence threshold**
Determines how many hypotheses trigger the automated test-runner. Too low = flood the queue. Too high = sparse L2 coverage.
> Minimum confidence + evidence categories to trigger back-translation? (e.g. 0.7 + 2 categories / 0.8 + 1 category / custom)

**OQ-006 — OCI container images for back-translation**
Tech-arch deferred the container execution environment to Phase 2. But without it, the L2 thin slice (our Phase 1 moat differentiator) cannot run verification.
> Build test-runner OCI images in Phase 1 or defer to Phase 2? (Phase 1 / Phase 2)

**OQ-007 — Evidence clustering strategy**
How do we group EvidenceItems into SemanticConcept candidates?
> Preferred clustering approach? (a) same function/class scope (b) same git commit + line proximity (c) both in two passes (d) other)

**OQ-008 — ConflictEvent deduplication**
If L1 and L2 conflict, should we detect at SemanticConcept creation, at L1 graph update, or both (with dedup)?
> (creation only / L1 update only / both with dedup on conceptId+nodeId)

**OQ-009 — Language-specific evidence extraction**
Python decorators (@app.route) and TypeScript barrel files are rich evidence sources that need language-specific rules.
> Add language dispatch table in the harvester? (yes / no / defer)

---

## Context Library

**OQ-010 — Conflict detection similarity threshold**
Below what cosine distance do we flag two certified entries as conflicting?
> Threshold? (e.g. 0.10 / 0.15 / 0.20 / tenant-configurable default)

**OQ-011 — Enterprise-tier ContextEntry certifier**
Who can certify enterprise-tier context entries?
> (any Architecture Lead / designated owner only / Architecture Lead + PO both required)

**OQ-012 — Review SLA for certified entries**
After how long should a certified context entry auto-flag as stale?
> Default SLA from certifiedAt? (e.g. 90d enterprise / 60d app / 30d project+team — or different values)

**OQ-013 — Injection scan LLM judge**
Which model tier for the injection-scan judge that runs on every ingested document?
> (mid-tier model e.g. haiku / frontier model / pattern-only, no LLM judge)

**OQ-014 — Standards anti-duplication: keyword vs semantic**
Phase 1 standards set is small (~50). Keyword-based is fast and cheap. Semantic requires pgvector for Standards.
> (keyword-based Phase 1 / semantic search from day 1 / skip anti-duplication for now)

---

## Graph Query & AaC

**OQ-015 — AaC YAML allowedDependencies schema**
How do we define permitted dependencies between architecture elements in the AaC YAML?
> (explicit allowedDependencies[] per element / elementType-level rules / both)

**OQ-016 — Query-time embedding routing**
When the graph search needs to embed a query string, should it route through the Model Router (taint enforcement, budget tracking) or call the embedding API directly?
> (through Model Router via dedicated EmbeddingAgent role / direct API call)

**OQ-017 — AaC impact notification delivery in Phase 1**
When an architect changes the AaC target, how do affected teams find out?
> (web dashboard poll only / email / Jira comment / Slack webhook / multiple)

**OQ-018 — AaC reload trigger**
When an architect commits to aac/** in Git, how does the Graph Query Service know to reload?
> (reuse Git Integration webhook with aac/** filter / dedicated polling / manual API call)

---

## Model Router & Governance

**OQ-019 — Blocking list governance**
Who can add/remove items from the blocking list, and where is it stored?
> Owner? (Platform Admin only / Platform Admin + Arch Lead review / governance forum)
> Storage? (Git JSON file / Postgres / both)

**OQ-020 — DeclassificationEvent two-party approval**
How does the second approver confirm a taint declassification?
> (two-step API: request + approve endpoint / signed approval token / same endpoint with two actor fields)

**OQ-021 — Taint classification taxonomy**
What are the classification levels and which AI providers are approved at each level?
> Levels? (e.g. PUBLIC / INTERNAL / CONFIDENTIAL / RESTRICTED — or different)
> Provider restrictions? (e.g. CONFIDENTIAL = self-hosted only)

**OQ-022 — Agent contextPriorityStack definitions**
Which context tiers does each agent role get, and in what order?
> Define now before build / leave to tech lead during implementation / use a single default stack for all agents?

**OQ-023 — Escalation SLA intervals**
How long before an unaddressed advisory escalates to the next tier?
> Critical: (e.g. 24h → lead, 48h → governance)
> High: (e.g. 3d → lead, 7d → governance)
> Medium: (e.g. 7d → lead, 30d → governance)

---

## Tenant, Auth & Ops

**OQ-024 — Trust tier thresholds**
What bypass rate, change failure rate, and drift incident count moves a team between trust tiers (new → established → trusted)?
> Define now / leave to Platform Admin post-launch / use simpler single metric

**OQ-025 — OIDC provider for Phase 1**
Which identity provider do we test against in Phase 1?
> (Keycloak / Auth0 / Okta / Azure AD / generic OIDC stub)

**OQ-026 — Default API rate limit**
PRD says 100 req/min, tech-arch says 1,000 req/min. VS Code extension needs frequent requests.
> Which value? (100 / 500 / 1000 / configurable with which default?)

**OQ-027 — Compliance Officer optional**
If no Compliance Officer is assigned, who authorises tenant offboarding?
> (two distinct Platform Admins / Platform Admin alone / block until Compliance Officer assigned)

**OQ-028 — Phase 1 data residency**
Where does Phase 1 infrastructure live?
> AWS region? (us-east-1 / eu-west-1 / other)
> Single region or multi-region from day 1?

---

## Web Dashboard

**OQ-029 — Code map interaction patterns**
Three UX decisions for the interactive code map:
> a) Layout algorithm? (force-directed / hierarchical treemap / switchover at N nodes)
> b) Max node count before switching layout? (500 / 1000 / no switch)
> c) L2 confidence colour ramp? (amber shades / red/amber/green / other)

**OQ-030 — Bypass ledger API endpoint**
The advisory posture dashboard needs bypass ledger data. Currently no API endpoint exists for this.
> Add GET /posture/bypass/{tenantId} to Tenant-Auth-Ops domain? (yes / no / stub for Phase 1)

**OQ-031 — Onboarding status API endpoint**
The onboarding wizard needs to read TenantOnboardingStatus. Currently no endpoint defined.
> Add GET /onboarding/status/{tenantId}? (yes / no / query it directly from the Postgres record)

**OQ-032 — L2 certification write endpoint**
The code map's Confirm/Reject/Edit buttons need a write endpoint. Graph Query Service currently read-only.
> Add PATCH /graph/concepts/{conceptId}/certify to Graph Query Service? (yes / no / separate endpoint)

**OQ-033 — DORA metrics in Phase 1**
No DORA ingestion pipeline exists in Phase 1.
> DORA strip on dashboard: (placeholder with "Phase 2" label / omit entirely / build GitHub Actions integration now)

---

## VS Code Extension & MCP

**OQ-034 — Extension authentication**
How does the VS Code extension authenticate with the API?
> (VS Code SecretStorage + long-lived API token / OIDC device flow + short-lived JWT / both with Phase 1 = token)

**OQ-035 — Symbol resolution method**
How does the extension resolve cursor position → CodeNode in the graph?
> (filePath + startLine lookup endpoint / qualifiedName matching / both with fallback)

**OQ-036 — MCP transport**
Which transport does the VS Code extension use to connect to the MCP Server?
> (HTTP+SSE always / stdio when local / auto-detect based on URL scheme)

**OQ-037 — Single vs multi-app workspace**
In a monorepo, an engineer may work across multiple Keel applications.
> Phase 1: (single appId setting / auto-detect from file path / multi-app config `keelApps[]`)

---

## Jira Integration

**OQ-038 — Jira REQ-ID custom field storage**
Where is the Jira custom field ID (e.g. customfield_10042) stored per tenant?
> (jiraConnectorConfig JSONB on Application entity / separate JiraConnectorConfig entity / TenantConfig)

**OQ-039 — Jira connector auth**
How does the Jira connector authenticate per tenant?
> (per-tenant API token in Secrets Manager / OAuth 2.0 app / service account / shared token)

**OQ-040 — Sync watermark safety margin**
To handle clock skew between Jira and Keel, should we subtract a safety margin from the sync watermark?
> (60s margin / 30s margin / no margin / configurable)

**OQ-041 — Conflict timestamp semantics**
What timestamps do we compare to detect a sync conflict?
> (per-field lastModifiedAt on WorkItem / WorkItem.lastSyncedAt vs Jira issue.updated / other)

**OQ-042 — TicketConnector TypeScript interface**
Should a shared TicketConnector interface be defined before the Jira connector is built so ADO/Linear implement the same contract?
> (yes, define in shared-types first / no, extract interface after Jira is built)

---

## Quality & Infrastructure

**OQ-043 — Neo4j migration topology**
How do migrations apply across per-tenant databases?
> (template database cloned at tenant provisioning / run migrations against each tenant DB / manual per tenant)

**OQ-044 — GitHub credential model for CI**
> Production: GitHub App or OAuth?
> CI/local dev: separate credential or same?

**OQ-045 — Observability backend**
> Dynatrace available? (yes / no / unknown — check first)
> If not: (CloudWatch / Grafana Cloud / Datadog / self-hosted)

**OQ-046 — OWASP ZAP network access**
ZAP needs to reach the staging ALB and authenticate via OIDC.
> ZAP runs from: (GitHub Actions against internet-facing ALB / inside VPC via self-hosted runner / skip ZAP Phase 1)
> Auth: (dedicated test service account in staging Keycloak / shared test credentials / no auth testing)

**OQ-047 — k6 load test environment**
Should k6 run against staging or a dedicated load-test environment?
> (staging with dedicated load-test tenant, purged after / separate environment / skip load test Phase 1)
