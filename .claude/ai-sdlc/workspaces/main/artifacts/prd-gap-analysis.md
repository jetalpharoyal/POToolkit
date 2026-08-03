# Keel PRD — Expert Gap Analysis
**Date:** 2026-06-21
**Reviewer:** AI Engineer (Claude Sonnet 4.6)
**Source:** AI-PDLC-Platform-PRD.md v0.1
**Status:** Draft — pending PRD update

Severity key: 🔴 CRITICAL · 🟠 HIGH · 🟡 MEDIUM

---

## Summary counts

| Severity | Count |
|---|---|
| 🔴 CRITICAL | 10 |
| 🟠 HIGH | 15 |
| 🟡 MEDIUM | 3 |
| Contradictions | 3 |
| Data-model blockers | 4 |
| **Total findings** | **35** |

---

## 1. AI/ML System Design

### G-AI-01 🔴 Embedding strategy unspecified
**FR:** FR-ING-03, §7.3
**Gap:** "Chunk, embed, and index" is stated but no embedding model, dimensionality, chunking strategy (fixed-size vs semantic vs recursive), chunk overlap, or re-embedding migration plan is defined. Swapping embedding models on a large enrolled codebase is a multi-day re-processing job with no current plan.
**Questions to close:**
- What embedding model family (OpenAI Ada, Cohere, self-hosted)?
- Fixed chunking or semantic chunking?
- What triggers a full re-embed vs incremental update when the model is changed?

**Recommendation:** Add FR-ING-03a specifying embedding model governance: pinned model version per tenant, re-embedding triggered only on explicit version upgrade, cost estimate gate before upgrade executes. Define chunking strategy (recommend recursive semantic chunking for code, fixed 512-token with 10% overlap for prose) and a staleness flag on vectors derived from a superseded model version.

---

### G-AI-02 🔴 Model version pinning absent
**FR:** FR-MOD-01–04
**Gap:** The multi-model router selects models per task but providers silently update their models. A frontier model update can change agent behaviour, break prompt templates, or regress verification quality with no visible signal. No FR covers model version locking, regression detection on provider-side model changes, or rollback.
**Questions to close:**
- Are model versions pinned per tenant/environment?
- Who detects and responds to provider-side model changes?

**Recommendation:** Add FR-MOD-07: model router must pin resolved model versions in `ModelCall` records; any provider-side model change triggers an automated regression suite (a subset of the test fabric run against a golden prompt/expected-output bank); tenant is notified before the new version is activated. Add `pinnedModelVersion` field to router config per agent-role.

---

### G-AI-03 🔴 Token budget is logging-only
**FR:** FR-MOD-04
**Gap:** Token cost is logged per action but there is no hard cap, per-tenant/session spending limit, circuit-breaker when a limit is approached, or runaway-agent kill-switch. A misconfigured agent loop could consume thousands of dollars before anyone notices.
**Questions to close:**
- What are the hard per-session and per-tenant-per-day token caps?
- What is the behaviour when a cap is approached (warn at 80%, kill at 100%, or queue)?

**Recommendation:** Add FR-MOD-08: hard token budget per session and per tenant/month, configurable by governance. Router enforces budget: warn at 80%, pause and surface for human approval at 95%, hard-kill at 100% with a logged `BudgetExceeded` event. Add `budget` field to `Session` entity in §16 ontology.

---

### G-AI-04 🟠 Convergence in bounded debate has no operational definition
**FR:** FR-GRILL-06, FR-VER-02
**Gap:** FR-GRILL-06 says multi-agent debate runs "to convergence OR configurable max turns" but "convergence" has no operational definition — unanimous agent agreement? Majority vote? A confidence delta below threshold? Without a measurable definition, convergence never fires and every session runs to the cap.
**Questions to close:**
- Define convergence as a measurable condition.

**Recommendation:** Define convergence as: all active agent personas have proposed an answer AND the semantic similarity (cosine distance) between consecutive round proposals is below a configurable threshold (default: 0.05) for two consecutive rounds. If convergence is not reached within the turn cap, emit a `DebateUnresolved` event with the divergence summary and route to human decision.

---

### G-AI-05 🟠 Context window overflow has no handling policy
**FR:** FR-MOD-01, NFR-07
**Gap:** Multiple agents assemble context from the RE graph, context library, AaC, and standards registry. No FR addresses what happens when assembled context exceeds the model's context window — truncation strategy, summarisation, priority ordering, or hard failure.
**Questions to close:**
- Define context assembly priority order and truncation policy per agent role.

**Recommendation:** Add FR-MOD-09: define a deterministic context assembly priority stack per agent role (e.g., for a build agent: system prompt > AaC constraints > certified context entries > RE graph results > standards > uncertified context). If assembled context exceeds `(context_window × 0.75)` reserved for output, truncate from the bottom of the stack with a logged `ContextTruncated` event. Never silently truncate without a record.

---

### G-AI-06 🟠 `ModelCall`/`PromptTemplate` missing from §16 ontology
**FR:** FR-TRC-02
**Gap:** FR-TRC-02 requires every AI-generated artifact to record model, prompt, and context provenance, but the §16 ontology has no `ModelCall`, `PromptTemplate`, or `Session` entity. The provenance chain breaks at the first AI call.
**Questions to close:** N/A — this is a concrete missing entity, not an open question.

**Recommendation:** Add to §16 ontology: `Session` (sessionId, tenant, startedAt, userId, budgetCap, totalTokensSpent), `ModelCall` (callId, sessionId, agentRole, model, promptTemplateRef, contextSourceIds[], inputTokens, outputTokens, latencyMs, timestamp), `PromptTemplate` (templateId, agentRole, version, certifiedAt, certifiedBy). Every AI-generated artifact carries a `modelCallRef` pointing to the `ModelCall` that produced it.

---

## 2. Reverse-Engineering Engine

### G-RE-01 🔴 No language support matrix
**FR:** FR-RE-01
**Gap:** Tree-sitter nominally supports 100+ languages but coverage quality varies enormously (Go and Python are excellent; COBOL, PL/SQL, RPG are absent or broken). Enterprise legacy estates are frequently polyglot with exactly the hard languages. No minimum viable language set for Phase 1, no degradation policy, and no "this language produces L1-only, no L2" fallback exist.
**Questions to close:**
- What languages are in-scope for Phase 1 MVP?
- What is the degraded-mode behaviour for unsupported languages?

**Recommendation:** Add FR-RE-14: publish a language support matrix with four tiers — Tier 1 (full L1+L2, Tree-sitter + LSP, GA): TypeScript, JavaScript, Python, Java, Go, C#; Tier 2 (L1 only, Tree-sitter, Beta): Ruby, Rust, Kotlin, Swift; Tier 3 (partial L1, community parser, Experimental): PHP, Scala, C/C++; Tier 4 (unsupported, ingestion skipped with advisory notice). Phase 1 commits to Tier 1 only. Tier is surfaced on the code map per file.

---

### G-RE-02 🔴 Cold-start performance for large repos unspecified
**FR:** FR-RE-05
**Gap:** FR-RE-05 describes incremental updates per merge/commit but says nothing about the initial full parse. A 10M LOC monorepo could take 8–72 hours to initially ingest. No FR addresses parallelisation strategy, cold-start SLA, progress reporting, or partial-graph delivery (delivering value on already-parsed portions while the rest builds).
**Questions to close:**
- What is the acceptable cold-start SLA for a 1M LOC repo? A 10M LOC repo?
- What does the user experience look like while ingestion is running?

**Recommendation:** Add FR-RE-15: cold-start ingestion runs as a parallelised background job (worker pool sized to available CPU/IO, configurable); partial graph is made available for query as soon as each module/package boundary is complete (progressive availability); a progress indicator is exposed in the web UI (files parsed / total, estimated completion); the cold-start SLA target is <4 hours for 1M LOC on a standard 4-core worker at p90.

---

### G-RE-03 🟠 Back-translation test execution environment unspecified
**FR:** FR-RE-09
**Gap:** Characterisation tests generated from inferred rules must run against the actual codebase. Most enterprise repos require Docker, databases, third-party service mocks, and secrets to run. No FR specifies the sandboxed execution environment, secrets injection model, timeout policy, or fallback when tests cannot run.
**Questions to close:**
- What is the sandboxed runner model for characterisation test execution?
- What happens when the test environment cannot be provisioned?

**Recommendation:** Add FR-RE-16: the back-translation gate runs characterisation tests in an ephemeral OCI container (user-supplied or golden-path scaffolding blueprint). Secrets are injected via the platform's secrets vault using a read-only lease. Tests have a configurable timeout (default 5 minutes). If the environment cannot be provisioned, the hypothesis is marked `inferred-unverified` (not rejected, not corroborated) and surfaced for human review with the reason. Auto-verification is an enrichment, not a prerequisite.

---

### G-RE-04 🟠 Semantic overlay invalidation on code change undefined
**FR:** FR-RE-10
**Gap:** When code is refactored and a Layer-2 hypothesis's supporting code nodes change, the hypothesis may become stale or invalid. No FR addresses how the overlay detects that its evidence base has changed, how stale hypotheses are flagged, or whether previously certified hypotheses are re-verified after the code they explain is modified.
**Questions to close:**
- What triggers hypothesis re-verification — any change to a linked CodeNode, or only structural changes?

**Recommendation:** Add FR-RE-17: on each incremental graph update, compute the diff of changed CodeNodes; any L2 hypothesis whose EvidenceEdge references a changed node transitions from its current state to `stale-pending-reverification`. Certified hypotheses revert to `corroborated-stale` (not back to `inferred`) to preserve the certification signal while flagging the need for re-check. Re-verification is queued automatically; the certification UI surfaces stale items in a dedicated lane.

---

### G-RE-05 🟠 L1/L2 conflict resolution undefined
**FR:** FR-RE-01, FR-RE-10
**Gap:** If a Layer-1 structural fact (function X is never called per the static call graph) contradicts a Layer-2 semantic hypothesis (test suite invokes X via runtime reflection), no FR specifies which layer wins, how the conflict is surfaced, or how it's resolved.
**Questions to close:** N/A — this is a design decision.

**Recommendation:** L1 is always authoritative as fact. L2 conflicts with L1 are surfaced as a `ConflictEvent` on the hypothesis with a severity rating (high if L2 asserts something L1 structurally disproves; medium if L1 and L2 are merely in tension). The hypothesis is kept but its confidence is capped at `inferred-low-confidence` until a human resolves it. Add `ConflictEvent` as a typed edge variant in the EvidenceEdge model.

---

### G-RE-06 🟡 Dynamic invariant detection requires accessible traces
**FR:** FR-RE-08
**Gap:** Daikon-style dynamic invariant detection assumes accessible production traces (Dynatrace) or runnable test suites. No fallback exists for repos without observability tooling or without runnable tests — likely the majority of cold-start scenarios.
**Questions to close:** N/A — make it optional enrichment.

**Recommendation:** Reframe FR-RE-08: dynamic invariant detection is an optional L2 enrichment, not a required RE step. It activates only when either (a) a runnable test suite is confirmed or (b) an OTel/Dynatrace integration is configured. Absence is surfaced as a coverage gap advisory (`DynamicInvariantUnavailable`), not a failure.

---

## 3. Data Architecture

### G-DA-01 🔴 Tenant isolation mechanism at DB layer unspecified
**FR:** §16, FR-MT-02
**Gap:** FR-MT-02 requires hard tenant isolation but doesn't define the mechanism — separate Neo4j databases per tenant (expensive, operationally complex), row-level security with `tenant_id` properties (weaker, query-performance implications), or separate deployment instances. Each has fundamentally different cost, operational, and security profiles. This decision shapes the entire graph schema and deployment architecture.
**Questions to close (BLOCKER for data-model phase):**
- Separate Neo4j instance per tenant, or single instance with `tenant_id` property-based isolation?

**Recommendation:** Separate Neo4j database per tenant within a shared cluster (Neo4j 5.x multi-database). Rationale: provides cryptographic isolation without the cost of a full cluster per tenant; supports per-tenant backup/restore; allows schema evolution per tenant. Shared cluster is operated by the control plane; the data-plane deployment installs one cluster per customer VPC, not one per tenant. Add `tenantId` as a mandatory first-class field on every node type in the §16 ontology, but enforce isolation via database selection at connection time, not via query-time filter — so the isolation is structural, not policy-enforced.

---

### G-DA-02 🔴 §16 ontology missing operational entities
**FR:** §16, FR-TRC-01/02, FR-MOD-04, FR-GOV-05
**Gap:** The following entities are required by existing FRs but absent from §16: `Session`, `WorkflowRun`, `ModelCall`, `PromptTemplate`, `AgentRole`, `EvidenceType` (enum), `ConflictEvent`, `BudgetEvent`, `BypassEvent`. Without these, AI provenance (FR-TRC-02), cost attribution (FR-MOD-04), and the override ledger (FR-GOV-05) have no data model.
**Questions to close:** N/A — concrete additions required.

**Recommendation:** Add the following to §16 (full schema in data-model phase artifact):
- `Session` — sessionId, tenantId, userId, startedAt, endedAt, totalTokens, budgetCap
- `WorkflowRun` — runId, sessionId, phaseId, status, startedAt, completedAt
- `ModelCall` — callId, runId, agentRole, model, pinnedVersion, inputTokens, outputTokens, latencyMs
- `PromptTemplate` — templateId, agentRole, version, certifiedAt, body
- `AgentRole` — roleId, name, allowedReadScopes[], allowedWriteScopes[], maxTokensPerCall
- `EvidenceType` (enum) — testAssertion | gitCommit | predicate | schemaConstraint | errorString | dynamicInvariant | traceTransaction
- `BypassEvent` — bypassId, controlId, actorId, justification, expiresAt, riskLevel

---

### G-DA-03 🟠 Vector store versioning on context updates undefined
**FR:** FR-CTX-03
**Gap:** FR-CTX-03 says changes to certified context entries create a new version. No FR specifies what happens to old embeddings — tombstoned, deleted, or retained for historical retrieval. Retrieval must be version-aware; an agent must not retrieve a retired version.
**Questions to close:**
- Is historical vector retrieval ever needed, or is only the current certified version live?

**Recommendation:** Add FR-CTX-07: only the current certified version of a context entry is live for retrieval; superseded versions are soft-deleted (tombstoned with `retiredAt` timestamp, embedding remains in storage for audit, excluded from retrieval via a mandatory `retiredAt IS NULL` filter at query time). Version transitions are atomic: new version's embedding is written and confirmed before the old version is tombstoned. Add `vectorId`, `embeddingModelVersion`, `retiredAt` to `ContextEntry` in §16.

---

### G-DA-04 🟠 Relationship cardinality missing from §16
**FR:** §16
**Gap:** The ontology lists entities and relationships but no cardinality. Can a `CodeNode` belong to multiple `Application`s (shared libraries)? Is `Tenant→Application` 1:N or N:N? Can a `Requirement` trace to multiple `ProductIntent`s? These determine graph traversal correctness and data integrity constraints.
**Questions to close:** Design decision — resolve in data-model phase.

**Recommendation:** Add cardinality notation to every relationship in §16 during the data-model phase. Proposed initial values: `Tenant` 1→N `Application`; `Application` 1→N `Project`; `CodeNode` N→N `Application` (shared libraries are valid); `Requirement` N→1 `ProductIntent` (a REQ traces to exactly one intent; a ProductIntent may have many REQs); `Test` N→N `Requirement`. Full cardinality table to be output as a data-model phase artifact.

---

### G-DA-05 🟠 AaC element ID stability across renames unspecified
**FR:** FR-AAC-01, §16
**Gap:** When an AaC component is renamed or restructured, its downstream traces (REQ→ADR→AaC element→code) break silently. No FR specifies how AaC element IDs are made stable across renames or how the current/transitional/target state timeline is modelled as a graph structure.
**Questions to close:**
- UUID-based stable IDs, or semantic keys (human-readable but rename-unsafe)?

**Recommendation:** AaC elements use UUIDs as stable internal IDs with a human-readable `slug` that can change. Rename operations update the slug, not the UUID; downstream traces are never broken by a rename. The transitional state timeline is modelled as a directed graph of `ArchitectureState` nodes (state ∈ {current, transitional-N, target}) with `PRECEDES` edges; each `ArchitectureElement` has a `stateRef` pointing to the `ArchitectureState` it belongs to, allowing an element to appear in multiple states at different positions on the timeline.

---

## 4. Security & Trust

### G-SEC-01 🔴 Taint propagation rules undefined
**FR:** FR-MOD-05
**Gap:** FR-MOD-05 defines the taint schema `{tenant, scope, classification, residency}` but not the propagation rules. How is taint assigned at ingestion? Do derived artifacts (summaries, embeddings) inherit the taint of their source? Can taint be declassified, and by whom? Without propagation rules, a prompt assembled from derived content can bypass the context firewall.
**Questions to close:**
- Monotonic taint (highest classification always wins) or capability-based declassification?

**Recommendation:** Monotonic taint propagation: a derived artifact inherits the union of all source taints — the most restrictive `scope`, `classification`, and `residency` of any input. Taint can only be declassified by a named, role-gated governance action (logged as a `DeclassificationEvent`) and never automatically. Add `taint` as a mandatory field on `ContextEntry`, `SemanticConcept`, `ModelCall` output, and any artifact derived by the ingestion pipeline. The router's OPA policy evaluates the assembled prompt's aggregate taint before dispatch.

---

### G-SEC-02 🔴 Prompt injection via ingested documents — no threat model
**FR:** FR-ING-01–04
**Gap:** The platform ingests PDFs, PPTs, DOCX, and images from potentially untrusted sources. A malicious document containing adversarial instructions is parsed, embedded, and retrieved into agent prompts with no detection or sanitisation layer.
**Questions to close:**
- Is ingestion limited to internal/trusted sources, or can external documents be submitted?

**Recommendation:** Add FR-ING-07: all ingested content is passed through a prompt-injection detection layer before embedding (pattern-based detection for known jailbreak structures, plus an LLM-judge step for novel patterns; the judge runs in an isolated context with no tool access). Content flagged as potentially adversarial is quarantined, human-reviewed before embedding, and tagged `quarantine-pending` in the ontology. Additionally, retrieved context is sanitised at router egress before insertion into any agent prompt (escape injection-pattern delimiters). Add `injectionScanStatus` field to `ContextEntry`.

---

### G-SEC-03 🔴 Auto-remediation supply chain risk unaddressed
**FR:** FR-SEC-02
**Gap:** Auto-generated CVE fix PRs have no SAST/SCA gate on the generated fix code itself. A crafted CVE description could prompt-inject a backdoored fix into the fix generator. If the fix involves a dependency update, the new dependency version isn't itself scanned.
**Questions to close:**
- Is human review of auto-generated fix PRs mandatory before merge, or only recommended?

**Recommendation:** Human review of CVE fix PRs is mandatory (blocking gate per FR-GOV-04 — auto-merge is never permitted for security remediations). Additionally add FR-SEC-04: before a CVE fix PR is raised, the generated code must pass SAST (semgrep or equivalent) and the generated dependency manifest must pass SCA (same CVE feed that triggered the fix, plus any newly introduced transitive dependencies). All scan results are attached as PR comments. A fix that introduces a new vulnerability is rejected automatically with a `RemediationRejected` event; a new fix strategy is attempted with the failure as additional context.

---

### G-SEC-04 🟠 Agent privilege model not enforced by spec
**FR:** NFR-07
**Gap:** NFR-07 states "read-only verification/RE agents have no write access" but there is no FR defining the complete privilege matrix — what each agent role can read/write/execute, enforcement mechanism (filesystem ACLs, API-level RBAC), or audit trail.
**Questions to close:**
- Is privilege enforced at the API layer, at the filesystem layer, or both?

**Recommendation:** Add FR-GOV-08: define a complete `AgentRole` privilege matrix (read scopes, write scopes, execute permissions). Enforcement is at the API layer (every graph/context/standards write operation validates the calling agent's role before execution) plus a runtime assertion at agent instantiation (agent context is constructed with a capability object that physically cannot issue out-of-scope calls). Privilege violations are a `CRITICAL` audit event. The complete matrix is a data-model phase output and is version-controlled in Git.

---

## 5. Operational Gaps

### G-OPS-01 🔴 Tenant onboarding has no operational spec
**FR:** §14 Phase 1, FR-MT-01
**Gap:** Phase 1 requires deploying the data plane "inside the tenant boundary (VPC/on-prem)" but there is no spec for how that deployment happens — IaC templates, supported cloud providers, minimum infrastructure requirements, estimated deployment time, secrets bootstrapping, SSO federation setup, or first-ingest kickoff. This is significant hidden scope in Phase 1.
**Questions to close:**
- Which cloud providers are supported at Phase 1 (AWS only, or AWS + Azure)?
- Is on-prem supported in Phase 1 or deferred?

**Recommendation:** Add FR-MT-05: tenant onboarding is delivered as a Terraform module (AWS target for Phase 1; Azure in Phase 2; on-prem deferred to Phase 3). The module provisions: VPC with private subnets, Neo4j cluster (single-node dev / 3-node HA prod), pgvector RDS instance, ECS/Fargate workers for ingestion, secrets manager entries, SSO OIDC federation config, and a CI webhook endpoint. A `keel-onboard` CLI command executes the module and validates connectivity end-to-end. Estimated onboarding time: <2 hours for a standard AWS deployment.

---

### G-OPS-02 🟠 Model provider failover is a placeholder
**FR:** NFR-10
**Gap:** NFR-10 says "fall back (e.g. inline verification) rather than fail the pipeline" but doesn't define what to fall back to, whether work is queued or degraded, or the recovery behaviour when the provider comes back.
**Questions to close:**
- Per-role fallback hierarchy: primary → secondary → deterministic-only?

**Recommendation:** Add FR-MOD-10: define a fallback hierarchy per agent role. Example: Grill-me primary = claude-opus → secondary = claude-sonnet → tertiary = degrade to static checklist + human prompt. Verification primary = claude-sonnet → secondary = claude-haiku → tertiary = deterministic checks only (graph-diff, link-existence) with advisory flag that semantic review was skipped. Any degradation is a `ModelFallbackEvent` surfaced on the tenant dashboard.

---

### G-OPS-03 🟠 RE graph freshness assumes reliable webhook delivery
**FR:** FR-RE-05, NFR-05
**Gap:** NFR-05 requires <1 working day freshness (p90) but the mechanism assumes CI webhook delivery. If the webhook fails, is delayed, or the enrolled repo URL changes, the platform has no way to know the graph is stale.
**Questions to close:** N/A — add a polling fallback.

**Recommendation:** Add FR-RE-18: implement a dual-trigger freshness mechanism — primary: CI/GitHub webhook push event; secondary: scheduled polling job (configurable interval, default 6h) that compares the latest commit SHA on each enrolled branch against the last-ingested SHA. If they differ, trigger incremental ingestion. Staleness exceeding 1 working day is surfaced as a `GraphStale` advisory on the tenant dashboard with the affected repos listed.

---

## 6. Product / UX Gaps

### G-UX-01 🔴 Interactive code map has no UX spec
**FR:** FR-RE-13
**Gap:** The interactive code map is the primary human-certification surface for the RE engine — arguably the most novel UX in the platform — and it has no wireframe, interaction model, or component spec. Open questions: how are millions of graph nodes clustered and navigated? How is "high blast radius × low confidence" surfaced visually? What does the confirm/reject/edit action look like in real time? This influences the graph query API and real-time update architecture and must be specced before tech-arch.
**Questions to close:**
- Force-directed graph layout, treemap, or hierarchical module view as default?
- Does certification update the graph in real time or batch?

**Recommendation:** Commission a UX spec before the tech-arch phase covering: (1) default view: hierarchical module treemap with force-directed drill-down into functions; (2) L2 overlay: hypothesis confidence rendered as a heatmap overlay (red = low confidence, green = certified); (3) inspection panel: clicking a node opens an inspection panel showing L1 facts, L2 hypotheses, evidence items, and confirm/reject/edit actions inline; (4) certification is real-time (optimistic UI update, async graph write); (5) IDE deep-link triggers via `vscode://` or `jetbrains://` URI scheme with file path resolved from the graph node's `filePath` property.

---

### G-UX-02 🟠 Grill-me engine has no turn-by-turn protocol
**FR:** FR-GRILL-01–05
**Gap:** The behavioural contract is defined but the interaction data structure is not — is a session a linear list of QA pairs or a decision tree? How are follow-up branches represented? What is the data format of a logged escape decision (FR-GRILL-02)? How does the engine know what it already covered to avoid re-asking on resume?
**Questions to close:** N/A — design decision for data-model phase.

**Recommendation:** Model the grill session as a directed graph: `GrillSession` → N `GrillTurn` nodes; each turn has `{questionId, question, recommendation, answer, answeredAt, followUpOf: turnId | null, resolution: null | escaped | answered}`. An escape is a `GrillTurn` with `resolution: escaped` and a mandatory `Decision` artifact linked as `{decisionText, rationale, ownerId, timestamp}`. Resume works by reading the session graph and finding all turns without a `resolution` — those are re-presented in blast-radius order.

---

### G-UX-03 🟠 IDE deep-link protocol unspecified
**FR:** FR-RE-13
**Gap:** FR-RE-13 promises one-click deep-links into the engineer's IDE. This requires URI scheme handlers for at least two IDEs, file path resolution from graph node to local filesystem path, and a fallback when the IDE is not installed or the local path differs from the graph path.
**Questions to close:**
- Which IDEs are in scope for Phase 1?

**Recommendation:** Phase 1 supports VS Code (`vscode://file/{path}:{line}`) and JetBrains IDEs (`idea://open?file={path}&line={line}`). File path resolution: graph nodes store paths relative to repo root; the web UI prepends the user's configured local repo root (stored in user preferences) to construct the absolute path. Fallback: if no IDE is configured, the code span is displayed inline in the web UI with a syntax-highlighted excerpt and a GitHub permalink as the secondary action.

---

## 7. Missing / Under-specified FRs

### G-FR-01 🟠 ProductIntent governance has no FR
**FR:** FR-PD-05, §18 Q11
**Gap:** ProductIntent is the highest-stakes artifact in the platform — every REQ/BR traces to it — but there is no FR for who can create/certify/modify it, the approval workflow, what happens to in-flight REQs when it is updated, or how changes are versioned.
**Questions to close (BLOCKER for data-model phase):**
- Is ProductIntent a set of structured typed fields or a short certified narrative?
- Who has authority to modify a certified ProductIntent?

**Recommendation:** Add FR-PD-06: `ProductIntent` is a versioned, structured artifact with fields `{moat, wedge, whyNow, targetSegment, strategicEdge: string[]}`. Creation and first certification require sign-off from the Product Owner persona. Modification creates a new version (immutable-by-version per FR-CTX-03 precedent). On modification, an impact analysis runs: all REQs tracing to the previous version are flagged with a `ProductIntentDriftAdvisory` requiring re-confirmation that they still serve the updated intent. The bridge grill (FR-PD-05) is re-triggered at the boundary for any REQs affected. Only the Product Owner role (configurable per tenant) can approve a ProductIntent change.

---

### G-FR-02 🟠 Jira/ADO/Linear conflict resolution protocol missing
**FR:** FR-INT-04
**Gap:** FR-INT-04 says "conflicts surface for resolution rather than silent overwrite" but doesn't define: what constitutes a conflict, who resolves it, or what the resolution UX looks like. Without this, sync collisions default to whichever system wrote last — data loss in both directions.
**Questions to close (BLOCKER for data-model phase):**
- Which system wins on conflict — Keel, the ticket tool, or always human?

**Recommendation:** Add FR-INT-05: conflict is defined as the same field updated in both systems within the sync window (default: last-write timestamp within 5 minutes of each other). Resolution policy is configurable per tenant per field: `keel-wins` (for fields Keel owns, e.g., REQ-ID, trace links), `ticket-wins` (for fields the ticket tool owns, e.g., assignee, sprint), or `human-required` (for disputed title/description edits). Unresolved human-required conflicts are surfaced in a dedicated conflict inbox in the Keel UI, blocking the next sync for the affected items only. Add `syncConflict` state to `WorkItem` entity.

---

### G-FR-03 🟡 Same-tier certified context conflict resolution undefined
**FR:** FR-CTX-01, FR-CTX-05
**Gap:** FR-CTX-05 says "certified context outranks uncertified" and FR-ING-05 says surface conflicts for human curation — but what if two certified Enterprise-tier entries directly contradict each other?
**Questions to close:** N/A — add a rule.

**Recommendation:** Add FR-CTX-08: two certified entries at the same tier that contradict each other are surfaced as a `ContextConflict` event to the context library owner. Until resolved, both entries are served with a `conflicted` flag and agents are instructed to request human clarification rather than silently pick one. Recency does not auto-resolve conflicts — only an explicit human resolution action does. Add `conflictedWith: entryId[]` field to `ContextEntry`.

---

## 8. Internal Contradictions

### C-01 🟠 "Unit tests non-negotiable" vs advisory-by-default
**Affected:** Principle 1 vs FR-EXE-02
**Contradiction:** Principle 1 states unit tests after development are "non-negotiable." FR-EXE-02 says these controls are "advisory-tracked by default and escalate (FR-GOV-06); they sit on the blocking list only for defined high-risk surfaces." The FR-GOV-04 blocking list does not explicitly include "missing unit tests."
**Resolution:** Add "missing unit tests on new public-facing functions" to the FR-GOV-04 blocking list explicitly. This makes Principle 1 true by spec, not just by aspiration, and removes the contradiction.

---

### C-02 🟠 "Zero broken trace links" OKR vs advisory-only traceability
**Affected:** O1 KR1 vs FR-TRC-03, FR-GOV-04
**Contradiction:** OKR O1 KR1 requires "≥90% of delivered features trace end-to-end with zero broken links." FR-TRC-03 says traceability gaps are "advisory defects" that escalate but don't block. FR-GOV-04's blocking list doesn't include traceability violations. The platform can measure this KR but cannot enforce it.
**Resolution:** Either (a) add "broken trace link on a feature marked for release" to the blocking list in FR-GOV-04, or (b) restate O1 KR1 to "≥90% of delivered features trace end-to-end" without the "zero broken links" absolute — measured at deploy, not enforced as a gate. Option (a) is recommended to give the KR teeth.

---

### C-03 🟡 Non-blocking hypotheses for humans vs agent consumption
**Affected:** FR-RE-13 vs FR-EXE-04
**Contradiction:** FR-RE-13 guarantees uncertified hypotheses are non-blocking for humans. FR-EXE-04 has agents check the RE graph on every action. A low-confidence hypothesis can be non-blocking for a human yet still influence agent code generation downstream — defeating the non-blocking intent.
**Resolution:** Add FR-EXE-04a: when agents query the RE graph, the response must tag each L2 hypothesis with its `certification-state`. Agent system prompts must include an instruction: "treat `inferred-low-confidence` hypotheses as background signal only — do not make decisions or generate code that depends on an uncertified hypothesis without surfacing it as an assumption for human review." This extends the non-blocking guarantee from the human gate to the agent consumption layer.

---

## 9. Data-Model Phase Blockers (from §18)

These open questions from §18 must be resolved **before** `/sdlc:data-model` can produce a sound output. All other §18 open questions are non-blockers for this phase.

| # | Open question | Why it blocks data-model | Recommended resolution |
|---|---|---|---|
| Q2 | MVP target app | CodeNode schema and language tier depend on the first enrolled repo's language, size, and architecture | Pick one internal repo as the Phase 1 pilot before data-model phase begins |
| Q4 | Build vs reuse for RE engine | Custom LSP client vs wrapped LSP server vs third-party graph service changes the CodeNode schema and update pipeline topology | Recommend: wrap existing LSP servers (typescript-language-server, pyright, gopls) behind a thin adapter; don't build from scratch |
| Q8 | First connector and sync semantics | `WorkItem ↔ MIRRORS ↔ Requirement` relationship schema depends on whether Keel owns the canonical work-item ID | Recommend: Jira first; Keel mirrors the Jira issue key as `externalId` on WorkItem; Keel's REQ-IDs are primary; Keel-wins on REQ fields, Jira-wins on sprint/assignee |
| Q11 | ProductIntent: structured fields vs narrative | Node schema, traceability query design, and bridge grill protocol all depend on this | Recommend: structured fields (see G-FR-01 recommendation above) |

---

## 10. Phase 1 MVP Scope Risk

### G-MVP-01 🔴 L2 overlay should not be in Phase 1
**Current scope:** Phase 1 includes both L1 (deterministic graph) and L2 (evidential semantic overlay).
**Risk:** L2 adds ~60% of the RE engine's complexity. It requires the testing fabric (back-translation, FR-RE-09), dynamic invariant detection (FR-RE-08), the certification UX (FR-RE-13), and the two-layer graph architecture. None of these are needed to prove the Phase 1 thesis.
**Recommendation:** Move L2 entirely to Phase 2. Phase 1 ships L1 only: deterministic code graph (AST/LSP/Tree-sitter → Neo4j) + semantic search over facts + advisory drift posture against a hand-authored AaC stub. This proves "ground truth over guesswork" — the core moat — without the L2 complexity.

### G-MVP-02 🔴 Split-plane topology from day 1 is a deployment commitment before there's a product
**Current scope:** Phase 1 deploys the data plane inside the tenant boundary as the default topology.
**Risk:** Full VPC/on-prem data-plane deployment per tenant is a sales engineering and deployment problem, not a Phase 1 technical proof. It adds significant infrastructure scope before there's a product to protect.
**Recommendation:** Phase 1 uses single-tenant logical isolation (all data in a shared cluster, separated by `tenantId` at query time, encrypted at rest per tenant key). Migrate to the full split-plane topology in Phase 2 for regulated/financial-services tenants. Document this as a known Phase 1 limitation with a clear upgrade path.

### G-MVP-03 🔴 "Wrap ai-sdlc as capability library" hides significant scope
**Current scope:** Phase 1 wraps the existing ai-sdlc CLI harness as a multi-tenant capability library with a web shell.
**Risk:** The existing ai-sdlc is a CLI harness running markdown workflows via Claude Code. Exposing it as a multi-tenant web platform requires session management, an execution environment, an API surface, and auth — none of which is specified. This is a large engineering effort behind a single bullet point.
**Recommendation:** For Phase 1, the Execution Plane is CLI-only (ai-sdlc as-is, operating in the engineer's local environment against the RE graph and context library via MCP). The web UI in Phase 1 is read-only: code map, search, advisory posture dashboard. Wrapping the harness as a web-hosted multi-tenant execution environment moves to Phase 2.

**Lean Phase 1 that proves the moat:**
> L1 RE graph (AST/LSP/Tree-sitter → Neo4j) on one real enrolled app + semantic search over the graph + advisory drift posture against a hand-authored AaC stub + a read-only web UI showing the code map and search. Existing ai-sdlc CLI operates locally, querying the RE graph and context library via MCP. No L2, no split-plane, no hosted execution environment.

---

## Recommendations summary

| ID | Recommendation | Priority | Affects phase |
|---|---|---|---|
| G-AI-01 | Add FR-ING-03a: embedding model governance, chunking strategy spec | HIGH | data-model, tech-arch |
| G-AI-02 | Add FR-MOD-07: model version pinning + regression detection | HIGH | tech-arch |
| G-AI-03 | Add FR-MOD-08: hard token budget caps + kill-switch | CRITICAL | tech-arch |
| G-AI-04 | Define convergence as measurable condition for FR-GRILL-06 | HIGH | tech-arch |
| G-AI-05 | Add FR-MOD-09: context assembly priority stack + truncation policy | HIGH | tech-arch |
| G-AI-06 | Add Session/ModelCall/PromptTemplate to §16 ontology | CRITICAL | data-model |
| G-RE-01 | Add FR-RE-14: language support matrix with four tiers | CRITICAL | tech-arch, Phase 1 |
| G-RE-02 | Add FR-RE-15: cold-start ingestion SLA + partial availability | CRITICAL | tech-arch |
| G-RE-03 | Add FR-RE-16: characterisation test execution environment spec | HIGH | tech-arch |
| G-RE-04 | Add FR-RE-17: hypothesis lifecycle on code change | HIGH | data-model, tech-arch |
| G-RE-05 | L1 always authoritative; define ConflictEvent in EvidenceEdge | HIGH | data-model |
| G-RE-06 | Reframe FR-RE-08 as optional enrichment, not required step | MEDIUM | PRD §7.2 |
| G-DA-01 | Decide: separate Neo4j DB per tenant in shared cluster | CRITICAL BLOCKER | data-model |
| G-DA-02 | Add operational entities to §16 | CRITICAL | data-model |
| G-DA-03 | Add FR-CTX-07: vector versioning + tombstoning policy | HIGH | data-model |
| G-DA-04 | Add cardinality to all §16 relationships | HIGH | data-model |
| G-DA-05 | UUID stable IDs for AaC elements + transitional state graph | HIGH | data-model |
| G-SEC-01 | Define monotonic taint propagation rules for FR-MOD-05 | CRITICAL | tech-arch |
| G-SEC-02 | Add FR-ING-07: prompt injection detection + quarantine at ingestion | CRITICAL | tech-arch |
| G-SEC-03 | Add FR-SEC-04: SAST/SCA on auto-generated fix PRs; mandate human review | CRITICAL | tech-arch |
| G-SEC-04 | Add FR-GOV-08: agent privilege matrix | HIGH | tech-arch |
| G-OPS-01 | Add FR-MT-05: tenant onboarding Terraform module spec | CRITICAL | tech-arch, Phase 1 |
| G-OPS-02 | Add FR-MOD-10: model provider fallback hierarchy | HIGH | tech-arch |
| G-OPS-03 | Add FR-RE-18: dual-trigger freshness (webhook + polling fallback) | HIGH | tech-arch |
| G-UX-01 | Commission code map UX spec before tech-arch | CRITICAL | tech-arch |
| G-UX-02 | Define GrillSession data structure for data-model phase | HIGH | data-model |
| G-UX-03 | Define IDE deep-link protocol (VS Code + JetBrains, Phase 1) | HIGH | tech-arch |
| G-FR-01 | Add FR-PD-06: ProductIntent governance | HIGH BLOCKER | data-model |
| G-FR-02 | Add FR-INT-05: sync conflict resolution protocol | HIGH BLOCKER | data-model |
| G-FR-03 | Add FR-CTX-08: same-tier certified conflict resolution rule | MEDIUM | PRD §7.3 |
| C-01 | Add "missing unit tests" to FR-GOV-04 blocking list | HIGH | PRD §9.1 |
| C-02 | Add "broken trace link at release" to FR-GOV-04 blocking list | HIGH | PRD §9.4 |
| C-03 | Add FR-EXE-04a: agent consumption rule for inferred-low-confidence | MEDIUM | PRD §10.1 |
| G-MVP-01 | Move L2 RE overlay to Phase 2; Phase 1 = L1 only | CRITICAL | PRD §14 |
| G-MVP-02 | Phase 1 uses logical isolation, not split-plane; split-plane → Phase 2 | CRITICAL | PRD §14 |
| G-MVP-03 | Execution Plane stays CLI in Phase 1; hosted web execution → Phase 2 | CRITICAL | PRD §14 |

---

*Gap analysis complete. Next action: review and approve recommendations, then update AI-PDLC-Platform-PRD.md.*
