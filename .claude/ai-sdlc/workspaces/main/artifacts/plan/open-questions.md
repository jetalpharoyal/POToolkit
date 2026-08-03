# Keel Phase 1 — Open Questions
*Decisions needed before build starts*

---

## OQ-001 [RE-Graph-L1]
**Question:** What is the Fargate task memory ceiling for the typescript-language-server LSP process? Tech-arch OQ-TA-01 defers this to the plan phase with a note that the server can use 2-4GB on large codebases. The Keel dogfood codebase starts small, but if the memory ceiling is not established before RG-004 is built, the task definition will be under-sized and fail in CI.
**Impact:** If under-sized, LSP adapter crashes will be misattributed to code bugs rather than OOM kills, leading to wasted debugging time and incorrect crash-recovery configuration.
**Recommendation:** Benchmark typescript-language-server memory usage against the Keel codebase at 200 files, 500 files, and 1000 files before implementing RG-004. Set Fargate task memory to observed peak + 40% headroom. Record the benchmark result as an ADR comment on ADR-TA-001.

## OQ-002 [RE-Graph-L1]
**Question:** Should the RE Ingestion Service use a GitHub App (fine-grained permissions, org-level install) or an OAuth App for repository access and webhook registration? Tech-arch OQ-TA-05 recommends GitHub App but notes it requires per-org installation approval, which could block the dogfood pilot.
**Impact:** GitHub App is the correct long-term choice but requires an admin to install the App in the Keel GitHub org before the enrolment API (RG-013) can register webhooks. OAuth App can be used immediately but creates a user-account dependency that does not scale.
**Recommendation:** Use GitHub App for Phase 1. Install the App in the Keel org as part of the platform bootstrap. Document the per-org installation requirement in the tenant onboarding runbook (TenantOnboardingStatus step 3 prerequisites). Block RG-013 on this decision being finalised.

## OQ-003 [RE-Graph-L1]
**Question:** What is the per-batch transaction scope for Graph Delta Writer Neo4j writes (RG-006)? The task notes 50 files per transaction as a default, but this has not been validated against Neo4j performance characteristics. Too large a batch and a single failure rolls back too much; too small and write throughput degrades.
**Impact:** Wrong batch sizing causes either excessive rollback scope on failure or unacceptably slow ingestion throughput. Both undermine the freshness SLA (NFR-05: <1 working day p90).
**Recommendation:** Implement batch size as a configurable constant (default 50 files, env var RE_GRAPH_WRITE_BATCH_SIZE). Benchmark with the Keel codebase at batch sizes 10, 25, 50, 100 during the RG-016 integration test run. Lock the default at the value that meets throughput targets before Phase 1 production onboarding.

## OQ-004 [RE-Graph-L1]
**Question:** How should the working-day timezone for GraphStale staleness detection be configured? Tech-arch §5.3 specifies '09:00-18:00 local business hours (configurable per tenant timezone)' but the Application entity in data-model.md does not include a timezone field. Without it, all staleness computations default to UTC.
**Impact:** A tenant in UTC+9 (Tokyo) whose engineers commit only during business hours will appear stale by UTC calculation during their non-business hours, producing false GraphStale advisories that erode trust in the dashboard.
**Recommendation:** Add a timezone field (VARCHAR(64), IANA tz format, default 'UTC') to the Application entity in Neo4j and expose it in the enrolment API. The staleness computation in the polling scheduler uses this field. This requires a small data-model amendment before RG-001 is finalised.

## OQ-005 [Reverse-Engineering]
**Question:** What is the concrete confidence threshold that separates 'high-confidence → auto-trigger back-translation' from 'medium-confidence → human-triggered back-translation only'? The PRD uses the phrase 'high-confidence only' for Phase 1 back-translation but does not define the numerical boundary.
**Impact:** Determines how many concepts enter the back-translation queue. Too low a threshold floods the OCI container executor; too high a threshold means the Phase 1 L2 overlay has very sparse verification coverage. The L2-006 task uses 0.7 as a provisional value.
**Recommendation:** Set the threshold at 0.7 (confidence) AND corroboration count ≥ 2 distinct evidence categories for Phase 1. Capture this as a tenant-configurable constant (Postgres TenantConfig) so it can be tuned without code deployment. Resolve before L2-006 is implemented.

## OQ-006 [Reverse-Engineering]
**Question:** Which OCI container image(s) will be used for back-translation test execution, who owns them, and where are they stored? The PRD (FR-RE-16) specifies 'isolated containers with secrets injected safely' but tech-arch OQ-TA-09 explicitly defers the container execution environment design to a Phase 2 readiness spike.
**Impact:** L2-008 (back-translation executor) cannot be implemented until the base container images (Node.js 20 + Jest, Python 3.11 + pytest) are built, stored in ECR, and have an ECS RunTask IAM role with least-privilege access. Blocking dependency for the entire back-translation path.
**Recommendation:** Commission the OCI image build and ECR push as a Phase 1 infrastructure spike (1-2 days, low complexity). The images are minimal — no app code, just the test runner. Do not wait for the full Phase 2 spike described in OQ-TA-09; that spike covers network isolation design, not the image build.

## OQ-007 [Reverse-Engineering]
**Question:** What clustering strategy should group EvidenceItems into SemanticConcept candidates? Options include: (a) same function scope; (b) same file within N lines of each other; (c) same git commit touching same lines; (d) model-driven clustering. The current task description (L2-005) uses proximity + co-location as the primary signal but this has not been formally decided.
**Impact:** Overly broad clustering creates SemanticConcepts that conflate unrelated rules; overly narrow clustering creates a large volume of thin single-evidence concepts. Determines both precision and the volume of L2 output for human review.
**Recommendation:** Use a two-pass strategy: first cluster by co-location within the same function or class scope (structural proximity); then merge clusters if they are grounded by the same git commit and the file lines overlap within 20 lines. This avoids file-level clustering (too broad) while keeping the implementation deterministic and LSP-free. Validate against a sample of the Keel codebase before L2-005 is finalised.

## OQ-008 [Reverse-Engineering]
**Question:** Should ConflictEvent detection run at SemanticConcept creation time, at L1 graph update time, or both? The current design (L2-009) runs it at SemanticConcept creation, and L2-010 handles staleness when L1 changes. Running at both points creates duplicate ConflictEvents for the same conflict — the deduplication strategy has not been defined.
**Impact:** Without deduplication, the same L1/L2 conflict will generate multiple open ConflictEvents across ingestion runs, flooding the advisory dashboard. Conversely, running detection only at creation time means a subsequent L1 graph change that introduces a conflict goes undetected until the next SemanticConcept update.
**Recommendation:** Run conflict detection at both creation and L1 update time, but deduplicate on (conceptId, conflictingNodeId) — if a ConflictEvent with this pair and resolutionState=open already exists, do not create a duplicate. Add a unique composite index on (conceptId, conflictingNodeId, resolutionState) in Neo4j. Resolve before L2-009 is implemented.

## OQ-009 [Reverse-Engineering]
**Question:** How should the L2 pipeline handle TypeScript and Python-specific evidence signals differently? For example, Python decorators (e.g. @app.route, @login_required) are high-quality evidence for ApiContract and Process concepts but have no TypeScript equivalent at the same AST level. The current task descriptions treat both languages uniformly.
**Impact:** Treating Python decorators the same as JSDoc annotations in TypeScript will under-harvest a rich, high-reliability evidence source in Python codebases. Conversely, TypeScript barrel file re-exports are a strong evidence signal for module boundary ApiContract concepts that Python lacks.
**Recommendation:** Add language-specific extraction rules to L2-002 and L2-004: Python decorator harvester produces evidenceType=predicate evidence items from @login_required, @app.route, @property; TypeScript barrel file (isBarrelFile=true CodeNode) produces evidenceType=predicate for EXPOSES relationships. This requires a language dispatch table in the harvester, which should be designed before L2-002 is finalised.

## OQ-010 [Context-Library]
**Question:** What cosine-distance threshold should trigger a same-tier certified conflict detection (FR-CTX-08)? The data model specifies a contradiction check but does not define the threshold value, and no OA-TA item resolves it.
**Impact:** Too low a threshold produces false-positive conflicts on entries that are merely related, not contradictory; too high misses genuine contradictions. This threshold governs when the conflictedWith array is populated and when agents receive the human-clarification instruction.
**Recommendation:** Default to cosine distance < 0.15 (i.e., similarity > 0.85) as a starting point combined with a lightweight semantic negation signal filter; make the threshold tenant-configurable in TenantConfig. Measure false-positive rate on the Keel dogfood context library during Phase 1 pilot and tune before Phase 1 GA.

## OQ-011 [Context-Library]
**Question:** Who is the authorised certifier for enterprise-tier ContextEntry records — any Architecture Lead, or only the Architecture Lead designated as the context library owner during tenant onboarding Step 4 (FR-MT-06)?
**Impact:** Determines the RBAC check on the certify endpoint. If any Architecture Lead can certify enterprise-tier entries, the governance surface is wide; if only the designated owner, a single point of failure exists.
**Recommendation:** Allow any Architecture Lead role holder to certify enterprise-tier entries but require a named certifiedBy field. Log all certifications in the provenance ledger. This balances governance with operational flexibility.

## OQ-012 [Context-Library]
**Question:** What is the reviewSlaDate computation rule for newly certified ContextEntries? The data model defines the field as 'computed from certifiedAt + configurable SLA' but the default SLA duration is not specified anywhere in the PRD or tech-arch.
**Impact:** Determines how quickly entries auto-flag as stale. Too short an SLA creates curation burden; too long means stale entries persist in agent context for longer than acceptable.
**Recommendation:** Default to 90 days from certifiedAt; make it configurable per tenant per scope tier (enterprise may warrant longer SLA than team). Store in TenantConfig JSONB as {reviewSlaDays: {enterprise: 90, application: 60, project: 30, team: 30}}.

## OQ-013 [Context-Library]
**Question:** For the injection-scan LLM-judge step (FR-ING-07), which model and which AgentRole should run the judge? The tech-arch notes 'isolated context with no tool access' but does not assign an AgentRole or model tier to this function.
**Impact:** If the judge uses a frontier model, cost per ingestion event is significant at scale. If it uses a cheaper model, detection accuracy may be lower. The AgentRole determines what the judge can access structurally.
**Recommendation:** Use a mid-tier model (e.g. claude-haiku or gpt-4o-mini) for the judge — sufficient for classification tasks. Define a new InjectionJudgeAgent AgentRole with read scope: {input body only} and no tool access. This is the cheapest model that can reliably distinguish adversarial instructions from legitimate context text.

## OQ-014 [Context-Library]
**Question:** Should the anti-duplication check for Standards (FR-STD-03) use the same pgvector index as ContextEntry retrieval, or should Standards have their own embedding table? The data model shows Standard as a Neo4j node with no companion pgvector table.
**Impact:** Without embeddings, the anti-duplication check for Standards must use a keyword/text-similarity approach rather than semantic similarity. For Phase 1 pilot volumes (small number of standards seeded from references/) this may be acceptable. At scale it will miss semantic duplicates that differ in wording.
**Recommendation:** For Phase 1: implement keyword-based duplicate detection using title and body tokenisation (fast, no additional embedding cost, sufficient for a curated set of ~50 standards). Design the Standard schema with an optional vectorId field so semantic duplicate detection can be added in Phase 2 without a schema migration.

## OQ-015 [Graph Query Service & Architecture-as-Co]
**Question:** What is the exact AaC YAML schema contract for ArchitectureElement allowedDependencies? Specifically: are boundaries defined by elementType (e.g. 'service A may CALLS service B'), by c4Level (container-to-container only), or by explicit named allowedDependencies[] arrays on each element? The diff algorithm in GQ-008 branches materially on this choice.
**Impact:** If allowedDependencies is not defined in the AaC YAML schema before GQ-007 is built, the diff engine (GQ-008) cannot determine what constitutes a violation. A wrong choice here produces false positives that undermine trust in the drift posture.
**Recommendation:** Define the AaC YAML schema in a companion aac-schema.yaml committed to Git before GQ-007 begins. Recommend: each ArchitectureElement carries an explicit allowedDependencies: [elementId] array. Elements with no array entry default to no cross-boundary CALLS allowed. This is deterministic and auditable.

## OQ-016 [Graph Query Service & Architecture-as-Co]
**Question:** The semantic search endpoint (GQ-005) requires generating an embedding for the query string at query time using text-embedding-3-small. Should this embedding call go through the Model Router (for taint enforcement and budget tracking) or directly to the OpenAI API from the Graph Query Service? The graph search is a read-only, non-generative operation.
**Impact:** Routing through the Model Router adds latency (~50ms OPA round-trip) and token budget overhead for what is effectively a retrieval operation. Bypassing the router breaks the single-egress policy (FR-MOD-05). A wrong call here either adds unnecessary friction to every code search or opens a gap in the context firewall.
**Recommendation:** Route query-time embeddings through a dedicated lightweight EmbeddingAgent role in the Model Router with a low maxTokensPerCall cap and no context assembly (just the raw query string). This preserves the single-egress invariant while keeping the OPA taint check trivially passing for non-sensitive query strings.

## OQ-017 [Graph Query Service & Architecture-as-Co]
**Question:** The AaC impact analysis (GQ-010) inserts Notification records for each affected team. What is the notification delivery mechanism in Phase 1 — polling via the dashboard API, email, Jira comment, or Slack webhook? The Notification table schema exists but delivery is unspecified.
**Impact:** If there is no delivery mechanism, the impact analysis runs but teams never see the advisory. The AaC drift notification is the primary value of FR-COL-02 in Phase 1. An undelivered notification is equivalent to no notification.
**Recommendation:** Phase 1: deliver via the Web UI dashboard poll (GET /api/v1/notifications — the Notification table already exists in the data model). Slack webhook and Jira comment delivery are Phase 2. Ensure the Web UI dashboard domain implements a notification badge before GQ-010 is considered done.

## OQ-018 [Graph Query Service & Architecture-as-Co]
**Question:** The AaC YAML is committed to Git by architects. What triggers the Graph Query Service to reload AaC from Git — a GitHub webhook on the aac/** file path, a manual re-trigger endpoint, or a periodic poll? The RE Ingestion Service already has webhook infrastructure but the Graph Query Service does not.
**Impact:** Without a trigger, AaC changes in Git are never reflected in the drift check. The drift posture becomes stale immediately after the first architect commit. This undermines the core value proposition of FR-AAC-05.
**Recommendation:** Reuse the existing Git Integration Layer webhook infrastructure. Register an additional webhook filter for paths matching aac/**. The Git Integration Layer emits an AaCChangeEvent consumed by the Graph Query Service to trigger AaC reload and impact analysis. No separate polling needed.

## OQ-019 [Model-Router-Governance]
**Question:** Who owns the blocking-list governance process in Phase 1? FR-GOV-04 defines the blocking list as a short, explicitly governed set, but tech-arch OQ-TA-07 deferred this to Phase 1. The blocking list must be editable only by Platform Admin with Architecture Lead as required reviewer per FR-MT-05, but the governance forum that approves list changes is not yet established.
**Impact:** Without a clear owner, the blocking list cannot be safely changed in Phase 1. Incorrect inclusions frustrate teams; incorrect exclusions reduce safety guarantees. The BypassEvent ledger and escalation ladder depend on the list being stable and trusted.
**Recommendation:** In Phase 1, Platform Admin is the sole approver for blocking-list changes with Architecture Lead as required reviewer (matches FR-MT-05 approval matrix). Store the list as a versioned JSON config in Git, reviewed via PR. Establish the platform governance forum by Phase 2 GA before allowing tenants to customise their blocking list.

## OQ-020 [Model-Router-Governance]
**Question:** What is the concrete schema for the DeclassificationEvent dual-approval flow? tech-arch DM-OQ-05 specifies that RESTRICTED → lower requires a second approver, but the mechanism for a second approver to submit their confirmation (an API call? a signed approval token? a separate Postgres row?) is not specified.
**Impact:** Without a concrete two-party approval schema, the DeclassificationEvent cannot be implemented with the audit guarantees required for compliance. The approvedBy field is defined but the workflow to populate it is not.
**Recommendation:** Implement as a two-step API flow: POST /governance/declassify/request creates a pending DeclassificationRequest record; POST /governance/declassify/approve/{requestId} by a second actor (Compliance Officer or Platform Admin) writes the DeclassificationEvent with both actor identities. Add DeclassificationRequest as a Postgres table (pending/approved/rejected) before implementing MR-001.

## OQ-021 [Model-Router-Governance]
**Question:** What classification levels and residency values are defined for the taint system? The OPA Rego policy references data.keel.approved_providers_for_classification[ctx.taint.classification] but no canonical list of classification levels (PUBLIC, INTERNAL, CONFIDENTIAL, RESTRICTED) and their approved providers has been defined in the data model or policy bundle.
**Impact:** The OPA taint policy cannot be implemented without the canonical classification taxonomy and the approved-provider-per-classification mapping. An incomplete taxonomy allows context to be incorrectly classified as INTERNAL when it should be CONFIDENTIAL.
**Recommendation:** Define the canonical classification taxonomy (PUBLIC < INTERNAL < CONFIDENTIAL < RESTRICTED) and the approved-providers-for-classification mapping (e.g. CONFIDENTIAL: [self-hosted, anthropic-PrivacyGuard]; PUBLIC: [anthropic, openai]) in a data bundle JSON file at opa/data/keel/config.json. This file is version-controlled in Git and loaded as OPA data at startup. Resolve before MR-002 starts.

## OQ-022 [Model-Router-Governance]
**Question:** How should the per-agent-role contextPriorityStack be initially seeded for all 7 agent roles? The data model defines contextPriorityStack as a JSONB field on AgentRole, and tech-arch §6.1 provides the BuildAgent example, but the stacks for OrchestratorAgent, GrillAgent, VerificationAgent, REIngestionAgent, SecurityAgent, and ModelRouter are not specified.
**Impact:** Without defined stacks for all agent roles, the context assembly pipeline (MR-005) cannot be implemented for any agent except BuildAgent. Incorrect stacks could cause security-relevant context to be assembled out of priority order or truncated incorrectly.
**Recommendation:** Define the contextPriorityStack for all 7 agent roles as a platform-owned configuration file in Git (opa/data/keel/agent_roles.json) before MR-005 starts. VerificationAgent stack should place AaC and standards first, uncertified context last. REIngestionAgent stack includes only system-prompt and RE-specific context. Security-sensitive agent stacks should have the OPA-relevant classifications noted.

## OQ-023 [Model-Router-Governance]
**Question:** What is the escalation SLA configuration for each advisory severity tier? FR-GOV-06 defines the escalation ladder (notify owner → notify lead → escalate governance) but does not specify the time intervals between escalation steps per severity level (critical vs. high vs. medium).
**Impact:** The escalation scheduler (MR-016) cannot be implemented without concrete SLA values. Without them, critical findings may sit at notified-owner state for an arbitrary period before escalating to governance.
**Recommendation:** Define default SLA intervals in TenantConfig: critical findings: tier-1 SLA = 24h (owner), tier-2 SLA = 48h (lead), tier-3 SLA = 72h (governance); high findings: 72h, 7d, 14d; medium findings: 7d, 14d, 30d. Expose these as configurable per-tenant values. Resolve before MR-016 starts.

## OQ-024 [Tenant-Auth-Ops]
**Question:** What are the specific threshold values for trust-tier derivation (bypass rate %, CFR %, drift incident count) that separate new/established/trusted?
**Impact:** Without agreed thresholds, TA-012 cannot be implemented or tested meaningfully. The thresholds also determine how much friction teams actually experience, which affects adoption.
**Recommendation:** Platform governance forum (or Platform Admin as Phase 1 proxy) defines three threshold bands before TA-012 implementation begins. Store as a configurable TenantConfig JSONB entry so they can be tuned without a code change.

## OQ-025 [Tenant-Auth-Ops]
**Question:** Which OIDC provider integration is the Phase 1 pilot target — a specific enterprise IdP (Okta, Azure AD, Ping) or Keycloak as the only tested integration?
**Impact:** The JWKS endpoint URL format, group-claim naming, and SCIM event shape differ significantly between providers. TA-004 and TA-018 need to know whether to build a single-provider implementation or an abstraction layer.
**Recommendation:** Keycloak as the Phase 1 tested integration (already confirmed in tech-arch §8.3); abstract behind an OidcProvider interface so Okta and Azure AD are Phase 1.1 additions without core changes.

## OQ-026 [Tenant-Auth-Ops]
**Question:** What is the correct default rate limit per tenant — 100 req/min (PRD §9.5 scope description) or 1000 req/min (tech-arch §4.1)?
**Impact:** A 10x discrepancy between the two source documents. If the wrong value is implemented, either VS Code extension users are throttled during normal use (100 is too low for IDE queries) or the gateway provides weaker protection (1000 may be too high).
**Recommendation:** Resolve to 1000 req/min default per tech-arch §4.1 (which is the engineering specification); expose as a per-tenant configurable so customers can tighten it. Document the resolution as a PRD clarification.

## OQ-027 [Tenant-Auth-Ops]
**Question:** Does the Compliance Officer role exist at tenant creation time, or is it optional and can be added later?
**Impact:** FR-MT-07 offboarding requires dual authorisation: Platform Admin + Compliance Officer OR Platform Admin alone if no Compliance Officer is configured. If Compliance Officer is optional, the offboarding workflow needs a branch, and the data export gate needs a fallback path.
**Recommendation:** Make Compliance Officer optional at creation; if no active HumanRoleAssignment with role=compliance-officer exists for the tenant, offboarding requires two distinct Platform Admins as dual authorisers. Validate this rule in TA-009 before the workflow proceeds.

## OQ-028 [Tenant-Auth-Ops]
**Question:** What is the Phase 1 data residency strategy for the tenant→database routing table and TenantOnboardingStatus records — same AWS region as the tenant's Neo4j database, or centralised in a single control-plane region?
**Impact:** If a tenant's data must be in a specific AWS region for compliance (even in Phase 1 logical isolation), the routing table and Postgres operational records must be colocated or replicated. Misalignment here blocks regulated-adjacent buyers even before Phase 2.
**Recommendation:** Phase 1: single AWS region (us-east-1 default per tech-arch §8.1). Document explicitly in marketing materials that Phase 1 is single-region logical isolation; regulated-tenant data residency gates on Phase 2 split-plane topology (PRD §9.5).

## OQ-029 [Web-Dashboard]
**Question:** The code map UX spec (tech-arch OQ-TA-08) was explicitly deferred to the plan phase. WD-006 (interactive code map) is the highest-effort, highest-risk task and cannot be fully scoped without this spec. What are the agreed interaction patterns for: (a) initial graph layout algorithm and camera controls, (b) maximum node count before switching to a hierarchical treemap, and (c) the L2 heatmap overlay colour ramp for confidence tiers?
**Impact:** WD-006 blocked or severely undersized without the UX spec. The force graph renderer choice (react-force-graph vs. a treemap library vs. Cytoscape.js) depends on the answer to (b).
**Recommendation:** Commission the code map UX spec as the first plan-phase output before any Web Dashboard implementation begins. Assign it to a UX designer working with the Architecture Lead persona. Target: one sprint before WD-006 starts.

## OQ-030 [Web-Dashboard]
**Question:** The bypass ledger summary card in WD-010 (advisory posture dashboard) needs to query BypassEvent records. There is currently no API endpoint defined for this in tech-arch §7. Should this be a new GET /api/v1/posture/bypass/{appId} endpoint (owned by the Graph-Query-AaC domain) or should the Web UI call a direct Postgres query via a Route Handler?
**Impact:** If no endpoint is defined before WD-010 implementation, the bypass ledger card will have to be stubbed, degrading the advisory posture dashboard's value for the Platform/Architecture Lead persona.
**Recommendation:** Add GET /api/v1/posture/bypass/{tenantId} to the API Gateway surface in the Tenant-Auth-Ops domain spec, returning BypassEvent counts grouped by riskLevel and controlTier. Web Dashboard consumes it as a read-only call. Decide before WD-010 starts.

## OQ-031 [Web-Dashboard]
**Question:** The onboarding wizard (WD-012) reads TenantOnboardingStatus from a GET /api/v1/onboarding/status endpoint, but this endpoint is not defined in tech-arch §7. Which service owns this endpoint — the API Gateway, or a dedicated tenant management service — and what is its response schema?
**Impact:** WD-012 cannot be implemented without the endpoint schema. If the endpoint does not exist, the wizard will render in a permanently loading state.
**Recommendation:** Assign GET /api/v1/onboarding/status/{tenantId} to the Tenant-Auth-Ops domain. The response should mirror the TenantOnboardingStatus Postgres entity fields. Define and document before WD-012 starts.

## OQ-032 [Web-Dashboard]
**Question:** The L2 certification actions (Confirm/Reject/Edit in WD-008) need a PATCH endpoint to update SemanticConcept.certificationState. The Graph Query Service API in tech-arch §7.1 only defines read-path endpoints. Should certification write actions go through the Graph Query Service (adding PATCH /api/v1/graph/concepts/{conceptId}) or through a new L2 certification service endpoint?
**Impact:** WD-008 is blocked without a write endpoint. If the endpoint is not defined, certification buttons will be visible but non-functional, breaking AC-WD007.
**Recommendation:** Add PATCH /api/v1/graph/concepts/{conceptId}/certify to the Graph Query Service API. The request body should carry { certificationState, certifiedBy, statement? }. Coordinate with the L2-Thin-Slice domain team to ensure the endpoint is implemented before WD-008 begins.

## OQ-033 [Web-Dashboard]
**Question:** The DORA metrics strip on the dashboard home (WD-005) reads MetricSample records. However, no ingestion pipeline for DORA metrics (lead time for change, deployment frequency, etc.) is defined in Phase 1 scope. Will DORA MetricSamples be populated by Phase 1 infrastructure, or will the strip always show '--' placeholders in Phase 1?
**Impact:** If DORA data will never be available in Phase 1, the strip's empty-state design should be the primary experience rather than a fallback, affecting copywriting and visual hierarchy decisions.
**Recommendation:** Clarify in the Phase 1 scope whether GitHub Actions integration for DORA metric collection is in-scope. If not, document DORA strip as a Phase 2 placeholder in the PRD and implement WD-005 with the placeholder as the primary UI state.

## OQ-034 [VSCode-MCP]
**Question:** MCP Server authentication model for the VS Code extension: should the extension use the engineer's SSO-derived JWT (short-lived, device-flow) or a long-lived API key stored in VS Code SecretStorage? Tech-arch §12 item OQ-TA-06 defers this decision to the plan phase.
**Impact:** Affects VS-007 (lifecycle implementation) and VS-002 (MCP Server auth middleware). OAuth device flow requires a browser redirect and token refresh logic; API key is simpler but has longer exposure window.
**Recommendation:** Use VS Code SecretStorage for the API token in Phase 1 (engineer sets KEEL_API_TOKEN once; it is stored securely). Validate this token against the API Gateway. Phase 2 upgrades to short-lived JWT via OIDC device flow. This keeps Phase 1 implementation simple while not hardcoding credentials.

## OQ-035 [VSCode-MCP]
**Question:** Symbol resolution for keel.whatCallsThis and keel.viewOnCodeMap: the extension must map the cursor position to a CodeNode nodeId in the RE graph. VS Code's executeDocumentSymbolProvider can give a qualifiedName, but the exact format must match the nodeId generation in the RE Ingestion Service (deterministic UUID-v5 from appId + qualifiedName). Is there a guaranteed format contract between the LSP Adapter's qualifiedName construction and what VS Code symbols expose?
**Impact:** If qualifiedName formats diverge, lookups will return zero results and core commands will silently fail. Engineers will lose trust in the extension quickly.
**Recommendation:** Add a GET /api/v1/graph/nodes/by-symbol endpoint to the Graph Query Service that accepts filePath + startLine (from VS Code's document symbol range) as an alternative lookup key — this is more reliable than qualifiedName matching and does not depend on format parity. Implement VS-010 against this endpoint, not qualifiedName.

## OQ-036 [VSCode-MCP]
**Question:** The MCP Server uses stdio transport for local development but HTTP+SSE transport for Fargate deployment. The VS Code extension must connect over HTTP+SSE. When running locally against a docker-compose stack, which transport does the extension use? Should the extension auto-detect based on the URL scheme?
**Impact:** Incorrect transport selection means the extension cannot connect in local dev mode. Developer experience and onboarding velocity are affected.
**Recommendation:** Extension always uses HTTP+SSE transport regardless of environment (stdio is only for the ai-sdlc CLI harness running as a local process). Document this clearly in the README. The keelMcpUrl setting points to the HTTP base URL in all cases.

## OQ-037 [VSCode-MCP]
**Question:** The appId setting in the extension identifies which enrolled application's graph to query. In a monorepo or multi-repo workspace, an engineer may work across multiple applications simultaneously. The current design has a single appId setting — does this cover Phase 1 requirements or does the extension need to infer appId from the active file's path?
**Impact:** A single appId setting breaks for engineers working on multi-application monorepos. Drift advisories and anti-duplication warnings would query the wrong graph.
**Recommendation:** For Phase 1, a single appId setting is acceptable — the pilot app is the Keel codebase itself (single application). Document this limitation and design the workspace configuration schema (keelApps: [{appId, rootPath}]) so Phase 2 can add multi-app support by mapping file paths to appIds without changing the extension's command API.

## OQ-038 [Integrations-Jira]
**Question:** How is the Jira REQ-ID custom field identified per tenant? Jira custom fields have numeric IDs (e.g. customfield_10042) that differ per Jira site and must be configured. Where is this mapping stored: in the SyncPolicy JSONB, in a separate tenant config column, or in a dedicated JiraConnectorConfig entity?
**Impact:** Blocks IJ-007 (write-back implementation). Without the field ID the connector cannot push reqCode back to Jira. If hardcoded it breaks multi-tenant correctness.
**Recommendation:** Store as a per-tenant JSONB config (jiraConnectorConfig) on the Tenant or Application entity, populated during FR-MT-06 onboarding step 1. Validate the field ID by issuing a test Jira API call before enabling write-back for that tenant.

## OQ-039 [Integrations-Jira]
**Question:** Does the Jira connector use a Jira Cloud OAuth 2.0 app, a Jira API token (Basic Auth), or a Jira Service Account? The auth model affects multi-tenant rate-limit scoping (one shared token vs per-tenant tokens).
**Impact:** Affects IJ-003 and secrets management. A shared API token for all tenants means all share one Jira account's rate limit and permission scope, violating tenant isolation semantics.
**Recommendation:** Per-tenant Jira API token stored as keel/jira/{tenantId}/api-token in AWS Secrets Manager, configured during onboarding step 1.

## OQ-040 [Integrations-Jira]
**Question:** Should listChangedSince use a safety margin on the watermark timestamp to handle Jira server-side clock skew vs Keel lastSyncedAt? Without a margin, items updated in the skew window may be silently missed.
**Impact:** Missed items cause stale WorkItems that diverge from Jira without triggering a conflict, defeating the no-dual-backlog goal.
**Recommendation:** Apply a 60-second safety margin: JQL timestamp = lastSyncedAt minus 60 seconds. Store the computed watermark per tenant in Postgres. The SyncPolicyEngine handles already-synced items idempotently without re-conflicting.

## OQ-041 [Integrations-Jira]
**Question:** The conflict detection window compares timestamps from both sides. Should it compare Keel's WorkItem.lastSyncedAt, Jira's issue.updated, or a per-field lastModifiedAt on the WorkItem? If a Keel field was changed 10 minutes ago and Jira changed 3 minutes ago, is that a conflict?
**Impact:** Incorrect timestamp semantics cause false positives (spurious conflicts) or false negatives (silent overwrites). Must be resolved before IJ-004 can be implemented correctly.
**Recommendation:** Define conflict as: both-side lastModifiedAt values within syncWindowMinutes of each other. Add a lastModifiedAt JSONB map (field name to timestamp) to WorkItem to track per-field Keel-side modification times.

## OQ-042 [Integrations-Jira]
**Question:** The TicketConnector interface methods are named in the PRD (createWorkItem, updateWorkItem, getWorkItem, listChangedSince, mapToWorkItem) but return types and error contracts are not formally specified. Should a shared TypeScript TicketConnector interface package be defined before IJ-003 starts, given that Phase 2 adds ADO and Linear connectors that must implement the same interface?
**Impact:** Without a typed interface, Phase 2 connectors will diverge from the Jira connector in incompatible ways, requiring rework when the interface is formalised.
**Recommendation:** Define the TypeScript TicketConnector interface (full return types and error union types) in a shared src/connector-contracts package before IJ-003 starts. This is a one-sprint prerequisite.

## OQ-043 [Testing, Observability, Infrastructure &]
**Question:** Should the Neo4j migration scripts run against the per-tenant database or only against the shared system/default database? The current design applies constraints and indexes per-tenant database at tenant provisioning time, but the migration tooling needs to know the connection topology before the first tenant exists.
**Impact:** If migrations only apply to the system database, per-tenant schema drift is possible. If migrations apply to all tenant databases, the migration runner needs the full tenant roster at apply time, complicating staging teardown and CI.
**Recommendation:** Apply constraints and indexes to a Neo4j template database that is cloned when a new tenant is provisioned. The migration runner applies to the template; tenant provisioning clones it. This is a standard Neo4j Enterprise pattern.

## OQ-044 [Testing, Observability, Infrastructure &]
**Question:** Which GitHub App vs OAuth App model should be used for GitHub repo access (OQ-TA-05 from tech-arch)? This decision gates QI-007 (deploy-staging) and QI-028 (integration tests), as webhook registration requires a GitHub API credential.
**Impact:** GitHub App requires per-org installation approval (enterprise security review) but provides fine-grained permissions and no user-account dependency. OAuth App is simpler but scoped to a user account that must not leave the organisation.
**Recommendation:** GitHub App for production (per tech-arch OQ-TA-05 recommendation); OAuth App as a fast-path for local development and CI integration tests. Decision needed before QI-007 begins.

## OQ-045 [Testing, Observability, Infrastructure &]
**Question:** The OTel Collector must forward telemetry to Dynatrace, but the Dynatrace API token (keel/dynatrace/api-token) must be provisioned manually before the first deployment. Is there a Dynatrace environment already available, or does one need to be provisioned as a prerequisite?
**Impact:** If no Dynatrace environment exists, QI-012 (OTel Collector) cannot be completed end-to-end and QI-AC006 cannot be verified. A CloudWatch fallback for Phase 1 is a viable alternative.
**Recommendation:** Confirm Dynatrace availability before starting QI-012. If unavailable within 2 weeks, implement CloudWatch Logs Insights as the Phase 1 observability backend and defer Dynatrace to Phase 2. Update tech-arch §8 accordingly.

## OQ-046 [Testing, Observability, Infrastructure &]
**Question:** The OWASP ZAP baseline scan (QI-022) requires the staging ALB to be publicly reachable or for ZAP to run inside the VPC. Which network topology is feasible for the CI/CD pipeline?
**Impact:** Running ZAP from GitHub Actions requires the ALB to be internet-facing (already the design per tech-arch §8.1). However, the ZAP runner needs a valid OIDC token to test authenticated endpoints, which requires a test user credential in the staging OIDC provider.
**Recommendation:** Use the dev Keycloak OIDC stub (from docker-compose) mirrored in staging. Create a dedicated keel-zap-test service account in the staging Keycloak realm. Document this in the deployment runbook.

## OQ-047 [Testing, Observability, Infrastructure &]
**Question:** The k6 baseline script (QI-026) sends 100 concurrent webhook events. Should these target the staging environment only, or should there be a dedicated load-test environment to avoid polluting staging Neo4j with synthetic data?
**Impact:** Staging Neo4j contamination with synthetic CodeNodes would corrupt the semantic search results used for smoke tests and manual verification. A separate load-test environment adds cost and Terraform complexity.
**Recommendation:** Run the k6 baseline against staging using a dedicated load-test tenant ID that is purged after each k6 run. The tenant teardown is a single Neo4j DROP DATABASE command and Postgres DELETE WHERE tenant_id = <load-test-id>. No separate environment needed.
