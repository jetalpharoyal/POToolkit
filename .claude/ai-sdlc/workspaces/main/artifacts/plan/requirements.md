# Keel Phase 1 — Master Requirements
*Generated: 2026-06-25 | Source: 10-domain parallel PRD decomposition*
*113 user stories · 170 acceptance criteria · 10 feature domains*

---

## How to read this document

Each domain section contains:
- **Summary** — what the domain delivers in Phase 1
- **User Stories** — persona-level value statements
- **Acceptance Criteria** — Gherkin-format test conditions (Given/When/Then)

Acceptance criteria are the Definition of Done for each story.
Tasks that implement these requirements are in `tasks.md`.

---

## RE-Graph-L1 — Reverse-Engineering Deterministic Graph

**Phase 1 delivers the L1 deterministic code knowledge graph: GitHub webhook and polling ingest raw push events, a file-diff engine narrows the working set to changed Tier-1 files (.ts/.js/.py), LSP adapters (typescript-language-server, pyright) and Tree-sitter parsers run in parallel to extract structural facts, the Normaliser merges both into canonical CodeNode structs, and the Graph Delta Writer upserts nodes and edges into a per-tenant Neo4j database using MERGE on stable nodeId. The domain also covers repo enrolment (Application entity creation + TenantOnboardingStatus step 3), continuous freshness via dual-trigger (webhook + 6h poll) with graphStalenessFlag advisory after 1 working day, secret scrubbing at ingestion (FR-ING-08), and language tier surfacing with coverage-gap advisories for unsupported languages. The thin L2 slice (tests-as-specs + back-translation) is deliberately excluded from this domain and assigned to L2-Thin-Slice.**

### User Stories

#### RG-S001 — Platform / Architecture Lead
> As a Platform / Architecture Lead, I want every push to an enrolled repo to automatically trigger incremental re-ingestion of changed files into the code knowledge graph so that the graph stays fresh without any manual intervention.
*Value: Graph freshness is the core value proposition; zero-ops freshness removes adoption friction.*

#### RG-S002 — Platform / Architecture Lead
> As a Platform / Architecture Lead, I want a 6-hour polling fallback that catches any pushes missed by webhook failures so that graph freshness is guaranteed even when webhook delivery is unreliable.
*Value: Eliminates silent staleness caused by transient GitHub webhook delivery failures.*

#### RG-S003 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want TypeScript and Python codebases fully parsed using typescript-language-server and pyright so that symbol definitions, call hierarchies, and dependency edges are extracted with zero hallucination risk.
*Value: Deterministic structural facts replace model guesswork, enabling trustworthy code intelligence queries.*

#### RG-S004 — Engineer
> As an Engineer, I want Tree-sitter to extract fine-grained AST detail (decorators, barrel file detection, cyclomatic complexity) that LSP does not expose so that the graph captures the full syntactic surface of the code.
*Value: Decorator and barrel-file awareness is essential for Python framework route discovery and TypeScript module boundary analysis.*

#### RG-S005 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want the L1 graph to cover all six CodeEdge relationship types (CALLS, DEPENDS_ON, IMPLEMENTS, EXPOSES, READS, WRITES) between CodeNodes so that I can answer call-chain and dependency questions with a single graph traversal.
*Value: Rich relationship coverage supports impact analysis, duplicate-detection, and AaC drift checking without additional tooling.*

#### RG-S006 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want the partial graph to be queryable immediately as files finish parsing during a cold-start ingestion, with a visible progress indicator, so that I get value from the graph before the entire repository is processed.
*Value: Progressive availability prevents the all-or-nothing wait that kills adoption for large repos.*

#### RG-S007 — Platform / Architecture Lead
> As a Platform / Architecture Lead, I want a GraphStale advisory surfaced on the dashboard when any enrolled repo's graph freshness exceeds 1 working day so that I can proactively identify and resolve ingestion failures.
*Value: Observable staleness posture keeps the platform trustworthy; silent drift destroys confidence in the graph.*

#### RG-S008 — Platform Admin
> As a Platform Admin, I want to enrol a GitHub repository through a governed 5-field API call that creates the Application entity, registers a HMAC-validated webhook, and advances TenantOnboardingStatus to step 3, so that repo onboarding is a repeatable, auditable operation.
*Value: Governed enrolment prevents ad-hoc repository connections and ties ingestion into the platform's audit trail.*

#### RG-S009 — Platform Admin
> As a Platform Admin, I want all ingested file content to pass a secret-scrub pass (gitleaks-style regex + entropy) before any symbol is embedded, with redaction recorded in an IngestionSecretScanEvent, so that historical secrets in legacy codebases are never stored in the graph or vector index.
*Value: Prevents accidental secret exfiltration when code intelligence queries retrieve context containing credentials.*

#### RG-S010 — Platform / Architecture Lead
> As a Platform / Architecture Lead, I want each file in the code map to display its language tier badge, and any repo containing unsupported languages to surface a coverage-gap advisory showing which files and what percentage of the codebase are unanalysed, so that I have an accurate picture of graph coverage.
*Value: Coverage transparency prevents architects from trusting the graph for languages it cannot parse, avoiding false confidence.*

#### RG-S011 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want the LSP adapter to automatically restart and retry affected files up to 3 times on a crash, with exponential backoff, so that transient LSP server failures do not permanently exclude files from the graph.
*Value: Crash recovery ensures graph completeness without requiring human intervention on individual file failures.*

#### RG-S012 — Compliance Officer
> As a Compliance Officer, I want every ingestion run to produce an immutable IngestRun audit record (files processed, nodes upserted, edges upserted, duration, trigger) stored in Postgres so that I can demonstrate graph lineage and ingestion history during an audit.
*Value: Immutable ingestion audit trail satisfies SOC 2 evidence requirements for data-processing completeness.*

### Acceptance Criteria

#### RG-AC001 (→ RG-S001)
- **Given** a GitHub push event arrives at POST /git/webhook with a valid X-Hub-Signature-256 HMAC header for an enrolled Application
- **When** the Git Integration Layer processes the event
- **Then** an IngestionEvent {appId, tenantId, headSha, lastIngestedSha, triggeredBy: 'webhook'} is placed on the ingestion queue within 2 seconds and an IngestRun record with status 'running' is written to Postgres

#### RG-AC002 (→ RG-S001)
- **Given** a GitHub push event arrives with an invalid or missing HMAC signature
- **When** the Git Integration Layer validates the signature
- **Then** the request is rejected with HTTP 401, no IngestionEvent is emitted, and a WARN-level audit log entry is written recording the rejected attempt and source IP

#### RG-AC003 (→ RG-S002)
- **Given** the polling scheduler runs its 6-hour cycle for an enrolled Application
- **When** the GitHub API latest commit SHA differs from Application.lastIngestedSha
- **Then** an IngestionEvent {triggeredBy: 'poll'} is emitted for that Application and deduplicated against any already-queued event for the same {appId, headSha} pair

#### RG-AC004 (→ RG-S002)
- **Given** an Application's lastIngestedAt is more than 1 working day ago after a polling cycle completes
- **When** the staleness check runs
- **Then** Application.graphStalenessFlag is set to true, a Notification of type 'graph-stale' is inserted into the Notifications table, and the staleness is surfaced on the advisory posture API GET /api/v1/graph/freshness/{appId}

#### RG-AC005 (→ RG-S003)
- **Given** a changed TypeScript file is processed by the LSP adapter using typescript-language-server
- **When** the five LSP requests complete (documentSymbol, references, definition, incomingCalls, outgoingCalls)
- **Then** every top-level and nested symbol in the file appears as an L1_CodeNode in Neo4j with lspSymbolKind set to the normalised enum value (never the raw integer), qualifiedName following the {moduleBarrel}/{className}.{methodName} pattern, and startLine/endLine set to 1-based values matching the source file

#### RG-AC006 (→ RG-S004)
- **Given** a Python file containing decorated functions (e.g. @app.route, @login_required) is processed
- **When** Tree-sitter parsing completes and the Normaliser merges output
- **Then** each decorated function's CodeNode has decorators populated as a non-empty TEXT[] array containing the decorator names, isAsync set correctly for async def functions, and moduleFile set to true when the file is __init__.py

#### RG-AC007 (→ RG-S005)
- **Given** the Graph Delta Writer processes a normalised ingestion batch containing function A that calls function B
- **When** the Neo4j MERGE operations complete
- **Then** a CALLS relationship exists between the CodeNode for A and the CodeNode for B with confidence = 1.0, ingestRunId matching the current run, and lastVerifiedAt within 5 seconds of the write

#### RG-AC008 (→ RG-S005)
- **Given** a file is deleted from the repository and the deletion is detected in the diff computation
- **When** the Graph Delta Writer processes the deleted file
- **Then** all L1_CodeNode records for that file have deletedAt set to the current timestamp (soft delete), all CodeEdge relationships involving those nodes have deletedAt set, and no hard deletion occurs in Neo4j

#### RG-AC009 (→ RG-S006)
- **Given** a cold-start ingestion begins on a large repository (more than 100 files)
- **When** the first 20% of files complete parsing and are written to Neo4j
- **Then** GET /api/v1/ingestion/status/{appId} returns percentComplete >= 20 and the completed CodeNodes are queryable via GET /api/v1/graph/nodes/{nodeId} without waiting for the full ingestion to finish

#### RG-AC010 (→ RG-S007)
- **Given** a polling scheduler run completes for an Application whose lastIngestedAt is more than 8 business hours ago
- **When** the staleness threshold check executes
- **Then** Application.graphStalenessFlag = true is persisted in Postgres and GET /api/v1/graph/freshness/{appId} returns graphStalenessFlag: true with staleDurationMinutes correctly reflecting the elapsed time since lastIngestedAt

#### RG-AC011 (→ RG-S008)
- **Given** a Platform Admin calls POST /api/v1/ingestion/enrol with valid tenantId, repoUrl, defaultBranch, languages, and webhookSecret
- **When** the enrolment workflow completes
- **Then** an Application entity is created in Neo4j with the provided fields, TenantOnboardingStatus.step3_repoEnrollment transitions from 'pending' to 'in-progress', webhookEndpoint is returned in the response, and the webhookSecret is stored in AWS Secrets Manager (not in Neo4j or Postgres) with only its ARN recorded

#### RG-AC012 (→ RG-S009)
- **Given** an ingested Python file contains a string matching a high-entropy secret pattern (e.g. AWS access key format)
- **When** the secret-scrub pass runs before the file content is embedded
- **Then** the secret value is redacted from the content before any embedding call, an IngestionSecretScanEvent is written to Postgres with secretsDetected >= 1 and secretsRedacted >= 1, and Application.lastSecretScanStatus is updated to 'redacted'

#### RG-AC013 (→ RG-S010)
- **Given** an enrolled repository contains TypeScript files (Tier 1) and Ruby files (Tier 3/4)
- **When** the ingestion diff computation runs
- **Then** Ruby files are excluded from LSP and Tree-sitter processing, each TypeScript CodeNode has languageTier = 1, GET /api/v1/posture/drift/{appId} includes a coverage-gap advisory entry listing the Ruby files and their percentage of the total file count

#### RG-AC014 (→ RG-S011)
- **Given** the typescript-language-server process crashes (returns null response or exits unexpectedly) while processing a batch of files
- **When** the LSP adapter detects the crash
- **Then** the server is restarted, the affected file batch is retried with exponential backoff (1s, 2s, 4s), and after 3 failed retries the affected files are marked with languageTier as 'error' in Neo4j and processing continues for the remaining files without stopping the entire ingestion run

#### RG-AC015 (→ RG-S012)
- **Given** an ingestion run completes (success or partial failure)
- **When** the Ingest Run Recorder step finalises
- **Then** an IngestRun record exists in Postgres with fields: runId, appId, triggeredBy, headSha, filesProcessed, nodesUpserted, edgesUpserted, durationMs, status; Application.lastIngestedSha and lastIngestedAt are updated to reflect the completed run; and Application.graphStalenessFlag is set to false

#### RG-AC016 (→ RG-S003)
- **Given** the Normaliser processes merged LSP and Tree-sitter output for any symbol
- **When** a CodeNode is written to Neo4j
- **Then** the node contains no raw LSP JSON, no raw Tree-sitter AST JSON, and no raw LSP diagnostic output — only the normalised canonical fields defined in the CodeNode schema; lspSymbolKind is the enum string not an integer; treeSitterType retains the raw string exactly as returned by Tree-sitter

#### RG-AC017 (→ RG-S005)
- **Given** the same symbol (same appId + qualifiedName) is re-ingested in a subsequent commit
- **When** the Graph Delta Writer runs MERGE on nodeId
- **Then** no duplicate CodeNode is created; updatable fields (signature, complexity, startLine, endLine, lastIngested, ingestRunId) are updated on the existing node; immutable fields (nodeId, tenantId, appId) are never overwritten

#### RG-AC018 (→ RG-S009)
- **Given** a Neo4j write transaction fails mid-batch during a Graph Delta Writer operation
- **When** the transaction error is caught
- **Then** the transaction is fully rolled back (no partial writes), the affected file batch is requeued for retry (up to 2 retries), the rest of the ingestion run continues processing other file batches, and the partial ingestion state is queryable via GET /api/v1/ingestion/status/{appId} showing the failed batch in the progress data

#### RG-AC019 (→ RG-S001)
- **Given** the same {appId, headSha} combination arrives on the ingestion event queue twice (e.g. from both a webhook and a concurrent poll)
- **When** the deduplication logic runs
- **Then** only one IngestionEvent is processed; the duplicate is silently dropped; no duplicate IngestRun records are created

#### RG-AC020 (→ RG-S008)
- **Given** the diff computation engine calls the GitHub API for file content and receives a 429 rate-limit response
- **When** the rate limit is detected
- **Then** the ingestion event remains queued with exponential backoff, an OTel span is emitted with the rate-limit delay duration, and an alert is raised if the delay exceeds 30 minutes

---

## Reverse-Engineering — Thin L2 Semantic Overlay

**Phase 1 delivers a thin but complete L2 semantic overlay pipeline: multi-signal intent harvesting from tests, git history, schema predicates, and error strings; evidence-grounded SemanticConcept candidate generation with ontology-bounded classification; corroboration-count confidence scoring with abstention on weak single signals; back-translation verification via isolated container execution for high-confidence hypotheses; deterministic ConflictEvent emission when L2 asserts what L1 structurally disproves; staleness propagation on every L1 graph update; and an organic, asynchronous certification UX surfaced on the interactive code map. The invariant that L1_ and L2_ label namespaces are never co-mingled is enforced at the schema and ingestion layer.**

### User Stories

#### L2-S001 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want the platform to harvest intent signals from test names, git commit messages, schema constraints, and error strings so that candidate business rules are grounded in multiple corroborating sources rather than structural inference alone.
*Value: Replaces stochastic model guessing with dense, evidence-backed hypotheses; increases signal-to-noise ratio of inferred rules before any human certification is required.*

#### L2-S002 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want every inferred SemanticConcept to carry a corroboration-count confidence score and an ontology-bounded conceptType so that I can instantly distinguish high-confidence facts from low-confidence hunches without reading prose descriptions.
*Value: Prevents low-confidence guesses from contaminating decision-making; controlled vocabulary (conceptType ENUM) eliminates free-text hallucination.*

#### L2-S003 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want high-confidence SemanticConcepts to be automatically verified by generating a characterisation test and executing it in an isolated container so that every rule the platform surfaces has empirical proof of correctness.
*Value: Closes the 'trust the model' gap: corroborated rules become falsifiable claims that either pass or are rejected before reaching any engineer.*

#### L2-S004 — Engineer
> As an Engineer browsing the code map, I want to confirm, reject, or edit a SemanticConcept hypothesis inline with a single click — seeing the supporting evidence and a direct deep-link into the exact code span — so that certification happens organically as I navigate the codebase.
*Value: Eliminates the upfront certification wall; accuracy compounds with use rather than requiring a dedicated review sprint.*

#### L2-S005 — Staff Engineer / Tech Lead
> As a Tech Lead, I want the platform to emit a ConflictEvent whenever a SemanticConcept asserts something that an L1 structural fact disproves so that I am notified of discovered contradictions rather than having them silently passed through.
*Value: Makes discovered bugs and mismatches visible as first-class advisories; L1 structural truth always wins when it conflicts with inferred intent.*

#### L2-S006 — Staff Engineer / Tech Lead
> As a Tech Lead, I want certified and corroborated SemanticConcepts to be automatically marked stale-pending-reverification whenever their grounding CodeNodes change in the L1 graph so that no certified rule silently drifts out of sync with the live codebase.
*Value: Keeps the L2 overlay fresh without manual intervention; engineers see exactly which code changes triggered staleness.*

#### L2-S007 — Platform / Architecture Lead
> As a Platform Lead, I want the L1 and L2 Neo4j label namespaces to be structurally separated (L1_ prefix vs L2_ prefix) and enforced at the graph writer level so that deterministic facts and evidential hypotheses can never be co-mingled in any query or report.
*Value: Upholds the foundational data integrity invariant of the platform; protects the moat claim that facts and hypotheses are always distinguishable.*

#### L2-S008 — Compliance Officer
> As a Compliance Officer, I want a full audit trail of every SemanticConcept's lifecycle — from evidence harvesting through confidence scoring, back-translation, and certification — so that I can trace exactly how and when any certified rule was established.
*Value: Provides examiner-ready provenance for every certified business rule; supports SOC 2 and ISO 27001 control evidence.*

#### L2-S009 — Engineer
> As an Engineer, I want the platform to abstain from asserting any SemanticConcept when only a single weak evidence signal exists, instead tagging it inferred-low-confidence and keeping it advisory, so that I am never misled by a single-source guess.
*Value: Prevents low-confidence hallucinations from hardening into trusted facts; engineers see exactly how many corroborating sources back each hypothesis.*

#### L2-S010 — Staff Engineer / Tech Lead
> As a Tech Lead, I want characterisation test execution to mark a hypothesis inferred-unverified (not rejected) when the container environment cannot be provisioned so that transient environment failures do not destroy valid hypotheses that can be retried later.
*Value: Distinguishes between 'we verified this is wrong' (rejected) and 'we could not run the test' (unverified), preventing false negatives from environment problems.*

### Acceptance Criteria

#### L2-AC001 (→ L2-S001)
- **Given** a TypeScript or Python file containing test functions, schema constraint annotations, named constants, and user-facing error strings is ingested
- **When** the L2 harvesting pipeline runs on that file
- **Then** EvidenceItem records are created for each harvested signal with the correct evidenceType ENUM value (testAssertion, gitCommit, predicate, schemaConstraint, or errorString) and a non-null sourceRef pointing to file:line or commit SHA

#### L2-AC002 (→ L2-S001)
- **Given** a git commit message references a Jira ticket key or contains keywords indicating a regulatory or business rationale
- **When** the git history harvesting step processes the commit
- **Then** an EvidenceItem of evidenceType=gitCommit is created with content containing the commit SHA and message, and sourceRef containing the commit SHA

#### L2-AC003 (→ L2-S002)
- **Given** evidence items have been harvested and clustered for a candidate concept
- **When** the confidence scorer evaluates the cluster
- **Then** a SemanticConcept node is created with confidence = 0.0-1.0 computed from corroboration count, conceptType set to one of the ENUM values (BusinessRule, Requirement, Process, Capability, DataInvariant, ApiContract) and never free text, and certificationState = inferred-low-confidence when corroboration count < 2 or weight-sum < threshold

#### L2-AC004 (→ L2-S002)
- **Given** a SemanticConcept has exactly one weak evidence signal and corroboration count = 1
- **When** the confidence scorer evaluates it
- **Then** the SemanticConcept is set to certificationState=inferred-low-confidence and is NOT promoted to back-translation queue, meaning no characterisation test is generated for it

#### L2-AC005 (→ L2-S003)
- **Given** a SemanticConcept has confidence >= 0.7 (high-confidence threshold) and certificationState=corroborated
- **When** the back-translation dispatcher processes it
- **Then** a characterisation TestCase record is created with type=characterisation and verificationConceptRef pointing to the SemanticConcept, and the SemanticConcept.verificationStatus transitions to running

#### L2-AC006 (→ L2-S003)
- **Given** a characterisation test is executed in an isolated OCI container and the test passes
- **When** the test runner reports the outcome
- **Then** the SemanticConcept.verificationStatus is set to passed, certificationState remains corroborated, and a TestRun record is created with triggeredBy=back-translation and outcome=passed

#### L2-AC007 (→ L2-S003)
- **Given** a characterisation test is executed and the test fails
- **When** the test runner reports the outcome
- **Then** the SemanticConcept.certificationState transitions to rejected, verificationStatus=failed, and the SemanticConcept is surfaced as a rejected hypothesis (not silently dropped)

#### L2-AC008 (→ L2-S010)
- **Given** the OCI container environment for back-translation cannot be provisioned within 5 minutes
- **When** the container provision timeout fires
- **Then** the SemanticConcept.certificationState transitions to inferred-unverified (not rejected) and verificationStatus=environment-unavailable, preserving the hypothesis for retry

#### L2-AC009 (→ L2-S004)
- **Given** an engineer is viewing a SemanticConcept on the code map and clicks confirm
- **When** the certification action is submitted via the API
- **Then** the SemanticConcept.certificationState transitions to certified, the certifyingUserId and certifiedAt are recorded, and the change is persisted atomically in Neo4j

#### L2-AC010 (→ L2-S004)
- **Given** an engineer is viewing a SemanticConcept and clicks reject
- **When** the rejection action is submitted
- **Then** the SemanticConcept.certificationState transitions to rejected and the SemanticConcept is no longer surfaced in the high-confidence certification queue (though it is retained for audit)

#### L2-AC011 (→ L2-S005)
- **Given** a SemanticConcept asserts a business rule that is structurally disproved by an L1 CodeNode (e.g. the concept claims function X calls function Y but the L1 CALLS edge does not exist)
- **When** the conflict detector runs during SemanticConcept creation or L1 graph update
- **Then** a ConflictEvent is created with severity=high, linking the SemanticConcept conceptId and the conflicting CodeNode nodeId, resolutionState=open

#### L2-AC012 (→ L2-S006)
- **Given** a L1 CodeNode that is cited by an EvidenceEdge of a certified or corroborated SemanticConcept is updated during a new ingestion run
- **When** the Graph Delta Writer completes its write for that CodeNode
- **Then** the SemanticConcept.certificationState transitions to stale-pending-reverification (if it was certified) or corroborated-stale (if it was corroborated), and SemanticConcept.staledAt is set to the current timestamp

#### L2-AC013 (→ L2-S007)
- **Given** the REIngestionAgent attempts to write a node with both an L1_ and L2_ Neo4j label simultaneously
- **When** the graph writer validation runs
- **Then** the write is rejected with a validation error and the violation is logged as a CRITICAL audit event — no co-mingled node is persisted

#### L2-AC014 (→ L2-S008)
- **Given** a SemanticConcept has been certified by an engineer
- **When** the provenance ledger is queried for that conceptId
- **Then** a Provenance record exists linking the conceptId to the ingestRunId that harvested it, the EvidenceItem IDs that ground it, and the certifyingUserId and certifiedAt timestamp

#### L2-AC015 (→ L2-S009)
- **Given** a candidate SemanticConcept has only one EvidenceItem and that item has evidenceType=gitCommit with no corroborating testAssertion, predicate, schemaConstraint, or errorString
- **When** the concept is surfaced on the code map
- **Then** it is rendered with certificationState=inferred-low-confidence, is not included in the back-translation queue, and carries a UI label indicating its single-source status

#### L2-AC016 (→ L2-S006)
- **Given** a SemanticConcept is in certificationState=stale-pending-reverification
- **When** re-verification is triggered and the characterisation test passes
- **Then** the certificationState transitions back to corroborated (not certified — re-certification requires explicit human action), verificationStatus=passed, and staledAt is cleared

---

## Context-Library

**The Context Library & Standards Registry domain delivers the governed, four-tier knowledge substrate that every agent and engineer surfaces context from. Phase 1 ships the enterprise + application tiers: full ContextEntry CRUD with immutable-by-version semantics, a draft→reviewed→certified→stale→retired curation lifecycle, terse-by-policy enforcement, prompt-injection scanning and quarantine, taint metadata propagation, pgvector semantic search with hnsw indexing, atomic vector versioning and tombstoning, same-tier certified conflict detection, a curated Standards registry with OPA rule references, and the ApprovedLibrary catalog used for anti-duplication enforcement. The retrieval path enforces certified-outranks-uncertified priority and retiredAt-exclusion at query time; all writes are human-gated (no agent write access).**

### User Stories

#### CL-S001 — Platform/Architecture Lead
> As a Platform/Architecture Lead, I want to create enterprise-tier context entries that describe org-wide golden patterns and platform constraints so that every agent and engineer draws from the same authoritative, certified knowledge base.
*Value: Eliminates per-project duplication of org-wide standards; every agent decision is grounded in the same certified truth.*

#### CL-S002 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want to move a context entry through the draft → reviewed → certified lifecycle and have it be immutable-by-version thereafter so that I can rely on certified entries never changing silently under my code decisions.
*Value: Certified entries become trustworthy facts; agents and engineers can rely on them without checking for silent edits.*

#### CL-S003 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want to retire a stale context entry as a tombstone (retiredAt timestamp) rather than delete it so that the embedding stays in storage for audit but is permanently excluded from agent retrieval.
*Value: Historical audit trail is preserved while agents are never poisoned by outdated context.*

#### CL-S004 — Engineer
> As an Engineer, I want the system to warn me before I submit a context entry whose body exceeds 500 tokens so that I am nudged to write terse, focused entries that agents can consume efficiently.
*Value: Prevents verbose, duplicative context from diluting agent retrieval quality.*

#### CL-S005 — Platform Admin
> As a Platform Admin, I want every context entry to be scanned for prompt-injection patterns at ingestion time so that adversarial documents cannot hijack agent behaviour when retrieved as context.
*Value: Protects the platform's trust boundary from supply-chain prompt-injection attacks.*

#### CL-S006 — Platform Admin
> As a Platform Admin, I want quarantined context entries to require explicit human review and clearance before they can be embedded or served to agents so that no adversarial content silently reaches any model prompt.
*Value: Closes the quarantine loop and ensures no stealthy promotion of flagged content.*

#### CL-S007 — Platform Admin
> As a Platform Admin, I want embedding model upgrades to require a governance-approved cost-estimate gate before any re-embedding executes, and for vectors from superseded model versions to be tagged stale-embedding and down-weighted in retrieval, so that embedding model changes are deliberate and never silent.
*Value: Prevents surprise cost spikes and retrieval quality regressions from silent provider model updates.*

#### CL-S008 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want the context library to detect when two certified entries at the same tier directly contradict each other and surface a ContextConflict so that neither entry is silently preferred and human resolution is required before agents are given an authoritative answer.
*Value: Prevents agents from picking one of two contradictory certified sources without transparency, eliminating hidden policy confusion.*

#### CL-S009 — Platform/Architecture Lead
> As a Platform/Architecture Lead, I want to publish certified architecture standards with an optional OPA/Rego rule reference so that standards are machine-enforceable and checked deterministically rather than through stochastic LLM judgment.
*Value: Turns prose standards into auditable, non-gameable policy checks; advisory by default, blocking only on the blocking list.*

#### CL-S010 — Product Owner
> As a Product Owner, I want an approved-library catalog where each entry has an ecosystem, an approved version range, and an approval state so that engineers and agents never introduce a redundant or prohibited dependency.
*Value: Prevents library sprawl, duplicate tooling, and use of deprecated or prohibited packages.*

#### CL-S011 — Engineer
> As an Engineer, I want context retrieval to return only non-retired, certified-first entries ranked by semantic similarity so that the most authoritative and relevant context appears at the top of every agent context window.
*Value: Every agent decision is grounded in the highest-quality, most relevant certified knowledge available.*

#### CL-S012 — Compliance Officer
> As a Compliance Officer, I want every context entry to carry a taint field recording its tenant, scope, classification, and residency so that the Model Router can enforce information-flow controls at egress and I can audit the data lineage of any agent-generated artifact.
*Value: Satisfies data-residency and classification requirements; makes every AI inference auditable.*

### Acceptance Criteria

#### CL-AC001 (→ CL-S001)
- **Given** a user with Architecture Lead or Platform Admin role
- **When** they submit a POST /api/v1/context/entries with scope=enterprise, a non-empty title, body under 500 tokens, and valid taint JSONB
- **Then** a ContextEntry is created in Neo4j with state=draft, injectionScanStatus=quarantine-pending, and the response returns HTTP 201 with the entryId

#### CL-AC002 (→ CL-S002)
- **Given** a ContextEntry in state=reviewed
- **When** an authorised certifier submits a certify action with their identity
- **Then** the system creates a new version record (version+1) with state=certified, certifiedBy, and certifiedAt set; the prior version record remains immutable; version swap is atomic (new embedding confirmed in context_entry_vectors before old is tombstoned)

#### CL-AC003 (→ CL-S003)
- **Given** a certified ContextEntry
- **When** an authorised user triggers a retire action
- **Then** retiredAt is set on the ContextEntry node in Neo4j; the corresponding context_entry_vectors row has its retiredAt set; a subsequent POST /api/v1/context/retrieve query returns zero results for that entryId; the embedding row is NOT deleted from the table

#### CL-AC004 (→ CL-S004)
- **Given** a user submitting a new context entry
- **When** the body field contains more than 500 tokens (measured by the tokeniser pinned to the embedding model version)
- **Then** the API returns HTTP 200 with a non-blocking warning payload {code: 'TERSE_POLICY_WARN', tokenCount: N, threshold: 500} and the entry is still created in draft state (not rejected)

#### CL-AC005 (→ CL-S005)
- **Given** a context entry body is submitted for ingestion
- **When** the injection-scan pipeline runs (pattern-based detection + LLM-judge in isolated context)
- **Then** if a match is found, injectionScanStatus is set to quarantine-pending; the entry body is NOT embedded; a Notification record of type context-conflict is written for the tenant's Platform Admin; if no match is found, injectionScanStatus is set to clean and embedding proceeds

#### CL-AC006 (→ CL-S006)
- **Given** a ContextEntry with injectionScanStatus=quarantine-pending
- **When** an authorised reviewer marks it as cleared
- **Then** injectionScanStatus transitions to cleared, embedding is triggered, and the entry moves to its next lifecycle state; a subsequent retrieve query CAN return the entry once embedding is confirmed; entries with injectionScanStatus IN (quarantine-pending, quarantined) are NEVER returned by retrieve

#### CL-AC007 (→ CL-S007)
- **Given** a tenant's embeddingModelVersion is about to be upgraded
- **When** the upgrade is requested
- **Then** the system computes a projected re-embedding cost and surfaces it to a governance approver; only after explicit approval does re-embedding begin; vectors generated by the old model version have retiredAt set and are excluded from retrieval queries; new vectors are inserted with the new embeddingModelVersion; no silent upgrade occurs

#### CL-AC008 (→ CL-S008)
- **Given** two certified ContextEntries at the same scope tier exist
- **When** semantic similarity between their bodies meets the contradiction threshold (cosine distance below the configured conflict threshold) OR an explicit conflict signal is detected at write time
- **Then** both entries have their conflictedWith arrays updated to include the other's entryId; a Notification of type context-conflict is written to the tenant context library owner; both entries are returned by retrieve with a conflicted=true flag; agents receiving conflicted entries are instructed via the assemblyNotes field to request human clarification rather than choosing one silently

#### CL-AC009 (→ CL-S009)
- **Given** a Standard entity is created with isMachineEnforceable=true
- **When** the standard is certified and opaRuleRef is set to a valid Git path
- **Then** the OPA sidecar can load and evaluate the referenced Rego file; a GET /api/v1/context/standards/{standardId} returns the standard with isMachineEnforceable=true and opaRuleRef populated; duplicate standards with overlapping scope and body are flagged at write time with an anti-duplication advisory

#### CL-AC010 (→ CL-S010)
- **Given** an ApprovedLibrary entry exists with status=approved and an approvedVersionRange
- **When** a build agent or engineer queries the standards registry for the package name
- **Then** the API returns the ApprovedLibrary record with ecosystem, approvedVersionRange, purpose, and status; a library with status=prohibited returns a PROHIBITED advisory in the response; the anti-duplication check at ingestion compares proposed new dependencies against this catalog

#### CL-AC011 (→ CL-S011)
- **Given** an agent calls POST /api/v1/context/retrieve with certifiedOnly=true
- **When** the query executes
- **Then** zero entries with state IN (draft, reviewed, stale, retired) are returned; zero entries with retiredAt IS NOT NULL are returned; results are ordered by semantic similarity score descending; certified entries always rank above uncertified entries when certifiedOnly=false; the response includes truncationApplied and assemblyNotes fields

#### CL-AC012 (→ CL-S012)
- **Given** a ContextEntry is created
- **When** it is written to Neo4j
- **Then** the taint field is present and contains all four keys: tenant (UUID), scope (enum), classification (one of INTERNAL/CONFIDENTIAL/RESTRICTED), and residency (cloud or on-prem); a ContextEntry with no taint field is rejected at write time with HTTP 422; the OPA egress check in the Model Router reads this taint field at dispatch time and denies cross-tenant or residency-violating prompts

#### CL-AC013 (→ CL-S001)
- **Given** any agent role (OrchestratorAgent, BuildAgent, VerificationAgent, etc.)
- **When** it attempts to call POST /api/v1/context/entries directly
- **Then** the API Gateway returns HTTP 403 FORBIDDEN; the audit log records a privilege violation; only human-authenticated requests (JWT with a human user identity and appropriate role) may write context entries

#### CL-AC014 (→ CL-S007)
- **Given** the context_entry_vectors table has a partial hnsw index on (vector vector_cosine_ops) WHERE retired_at IS NULL
- **When** a retrieve query executes with certifiedOnly=true
- **Then** the query plan uses the partial index (verified via EXPLAIN); zero rows with retired_at IS NOT NULL appear in results; query latency for top-5 retrieval is under 100ms at pilot scale (Keel codebase)

#### CL-AC015 (→ CL-S009)
- **Given** a Standards entry is submitted with a code that already exists in the same scope tier
- **When** the system processes the submission
- **Then** an anti-duplication advisory is returned with HTTP 200 listing the conflicting standardId, the overlapping scope, and a similarity score; the new Standard is still created in draft state but the advisory is surfaced to the submitter and logged in the Notification table

#### CL-AC016 (→ CL-S002)
- **Given** a certified ContextEntry at state=certified
- **When** its reviewSlaDate passes without a new certification action
- **Then** a scheduled job sets the entry state to stale; a Notification of type context-conflict is written to the entry owner; the entry continues to be returned in retrieve results but with state=stale visible in the response; certified entries outrank stale entries in retrieval scoring

#### CL-AC017 (→ CL-S003)
- **Given** the atomic version swap protocol for ContextEntry versioning
- **When** a new version is certified
- **Then** the new version's embedding is written and confirmed in context_entry_vectors before the old version's retiredAt is set; if the new embedding write fails, the old version remains active (no tombstone is written); the operation is idempotent on retry

#### CL-AC018 (→ CL-S008)
- **Given** a ContextConflict exists between two certified entries
- **When** a human resolver explicitly marks one entry as the canonical resolution via the conflict-resolution API
- **Then** the losing entry's conflictedWith array is cleared and its state transitions to retired (with retiredAt set); the winning entry's conflictedWith array is cleared and it returns to normal retrieval without the conflicted flag; recency alone does NOT auto-resolve the conflict before this action

---

## Graph Query Service & Architecture-as-Code Drift

**The Graph Query Service is the read-path engine for the entire Keel knowledge graph: it exposes deterministic node lookup, BFS call-graph traversal, pgvector semantic search, and a graph-diff AaC drift engine to the rest of the platform and to the MCP/VS Code surfaces. Phase 1 covers the full Graph Query Service API (FR-AAC-01..05, FR-EXE-04, FR-VER-05), deterministic advisory drift detection against hand-authored AaC stubs, anti-duplication cross-check (FR-RE-06, FR-STD-03), graph freshness tracking, and a Phase-1-advisory-only AaC impact analysis stub for in-flight branch notification (FR-COL-02). All drift findings are advisory and tracked; none are blocking in Phase 1.**

### User Stories

#### GQ-S001 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want to look up any code symbol by its nodeId, qualifiedName, or filePath and see all its incoming and outgoing edges so that I understand impact before modifying a shared utility.
*Value: Eliminates blind modifications to shared code by providing an instant, deterministic picture of callers, callees, and module dependencies from the L1 graph.*

#### GQ-S002 — Engineer
> As an Engineer, I want to run a natural-language semantic search over the enrolled codebase and receive ranked CodeNode results with file locations so that I can discover existing utilities before writing new code.
*Value: Prevents reinvention of existing capability — a direct counter to the 'hallucinated/duplicate work' failure mode — by grounding discovery in vector similarity over the deterministic L1 graph embeddings.*

#### GQ-S003 — Staff Engineer / Tech Lead
> As a Tech Lead, I want to traverse the call graph from any root function with a configurable max-depth (default 5) in any direction, with cycles handled safely, so that I can understand blast radius before refactoring.
*Value: Provides a bounded, cycle-safe BFS view of call hierarchies directly from the L1 graph, replacing ad-hoc grep and enabling precise impact analysis for refactoring decisions.*

#### GQ-S004 — Platform/Architecture Lead
> As an Architecture Lead, I want a deterministic graph-diff between the live L1 CodeNode graph and the hand-authored AaC target-state ArchitectureElements so that I have an honest, prompt-unbypassable drift posture for the enrolled application.
*Value: Closes the gap between stated architecture and actual code structure using a deterministic check — not an LLM judgment — so drift findings cannot be argued away and are always recorded (FR-AAC-05).*

#### GQ-S005 — Platform/Architecture Lead
> As an Architecture Lead, I want every drift finding to be returned as a typed DriftItem with severity, elementId, nodeId, and description so that I can triage and escalate findings through the advisory governance ladder.
*Value: Structures advisory findings into trackable, escalatable items that feed the FR-GOV-06 escalation ladder, turning architecture posture from a snapshot report into a continuously-tracked governance signal.*

#### GQ-S006 — Engineer
> As an Engineer, I want to query graph freshness for any enrolled application and receive isStale, staleSince, and graphStalenessFlag fields so that I know whether the code intelligence I am relying on reflects recent commits.
*Value: Prevents decisions grounded in stale graph data by surfacing the freshness posture inline, fulfilling the FR-RE-05 and FR-RE-18 freshness SLO contract.*

#### GQ-S007 — Engineer
> As an Engineer, I want the Graph Query Service to cross-check a proposed symbol or library name against the RE graph and standards registry so that I am warned when a utility already exists before I implement it.
*Value: Directly prevents the 'duplicate work / reinvented utility' failure mode (FR-RE-06, FR-STD-03) by making anti-duplication a graph query, not a model guess.*

#### GQ-S008 — Platform/Architecture Lead
> As an Architecture Lead, I want the AaC source of truth to support versioned ArchitectureState entities (current / transitional / target) committed as YAML to Git, with ordinal ordering, so that the transitional modernisation path is machine-queryable.
*Value: Enables the three-state modernisation model (FR-AAC-04) and makes it graph-queryable, so downstream drift checks and impact analysis can reason about in-transit components.*

#### GQ-S009 — Platform/Architecture Lead
> As an Architecture Lead, I want an advisory AaC impact analysis that identifies which in-flight requirements, work items, and features are affected when the AaC target state changes, so that teams receive drift notifications before they merge conflicting work.
*Value: Fulfils FR-COL-02 in Phase 1 as an advisory-only stub — prevents silent mid-branch architectural invalidation without blocking any team's progress.*

#### GQ-S010 — Compliance Officer
> As a Compliance Officer, I want every drift item, graph query, and impact analysis result to carry a tenantId, requestId, and timestamp so that the full audit trail is queryable and exportable for compliance review.
*Value: Ensures the Graph Query Service is audit-ready by construction, satisfying FR-MT-04 auto-generated evidence requirements without any additional instrumentation.*

### Acceptance Criteria

#### GQ-AC001 (→ GQ-S001)
- **Given** a valid JWT with appId scope and an existing CodeNode nodeId in the L1 graph
- **When** GET /api/v1/graph/nodes/{nodeId} is called
- **Then** the response contains the full CodeNode with all core fields, language-specific fields, and edge arrays (calls, calledBy, dependsOn, dependedOnBy) with HTTP 200; a request for an unknown nodeId returns HTTP 404 with a structured error containing requestId and tenantId

#### GQ-AC002 (→ GQ-S001)
- **Given** a CodeNode whose qualifiedName is known but nodeId is not
- **When** POST /api/v1/graph/search is called with the qualifiedName as the query and lspSymbolKind filter
- **Then** the matching CodeNode appears in results with score >= 0.85 and correct filePath, startLine, and lspSymbolKind

#### GQ-AC003 (→ GQ-S002)
- **Given** a natural-language query 'authentication middleware' and a tenant with an enrolled TypeScript codebase
- **When** POST /api/v1/graph/search is called with topK=10
- **Then** results are returned within 500ms (p99), ranked by cosine similarity descending, filtered by retiredAt IS NULL, all belonging to the correct tenantId and appId; no results from any other tenant appear

#### GQ-AC004 (→ GQ-S003)
- **Given** a root CodeNode with nodeId and direction=outgoing and maxDepth=5
- **When** POST /api/v1/graph/callgraph is called
- **Then** the response contains all reachable outgoing CALLS edges up to depth 5, cycle detection prevents infinite traversal (each nodeId appears at most once in the result set), and truncatedAtDepth is null if all paths are within depth

#### GQ-AC005 (→ GQ-S003)
- **Given** a call graph with a cycle (A calls B, B calls A)
- **When** POST /api/v1/graph/callgraph is called with direction=both and maxDepth=10
- **Then** the response returns both nodes and the cycle edge without infinite traversal, and the response is returned within 2000ms

#### GQ-AC006 (→ GQ-S004)
- **Given** an application with a committed AaC target-state YAML containing ArchitectureElements and an L1 CodeNode graph that includes a CALLS edge violating an AaC boundary
- **When** GET /api/v1/graph/aac-diff/{appId} is called
- **Then** the response contains at least one DriftItem with driftType='unexpected-dependency', severity='advisory', affectedNodeId matching the violating node, and posture='advisory'; no drift item has severity='blocking'

#### GQ-AC007 (→ GQ-S005)
- **Given** a DriftItem returned by the AaC diff endpoint
- **When** the DriftItem is inspected
- **Then** it contains driftType (one of: unexpected-dependency | missing-element | pattern-violation), severity='advisory', description as a non-empty human-readable string, affectedNodeId or affectedElementId (at least one non-null), and detectedAt as a valid ISO 8601 timestamp

#### GQ-AC008 (→ GQ-S006)
- **Given** an application whose lastIngestedAt is more than 1 working day in the past
- **When** GET /api/v1/graph/freshness/{appId} is called
- **Then** the response contains graphStalenessFlag=true, a non-null staleDurationMinutes greater than 480, and lastIngestedAt as a valid ISO 8601 timestamp; an application ingested within the last hour returns graphStalenessFlag=false

#### GQ-AC009 (→ GQ-S007)
- **Given** a proposed symbol name that matches an existing CodeNode qualifiedName in the L1 graph
- **When** POST /api/v1/graph/search is called with the symbol name as query
- **Then** the existing CodeNode is returned in results with its filePath and startLine, enabling the calling agent or engineer to identify the duplicate before implementing it

#### GQ-AC010 (→ GQ-S008)
- **Given** an AaC YAML committed to Git with stateType=target and stateType=transitional entries for an appId
- **When** GET /api/v1/graph/aac-diff/{appId} is called
- **Then** the diff is computed against the target-state ArchitectureElements only; transitional elements with in-transition stability are not treated as target violations; the response references the correct gitPath of the target-state YAML

#### GQ-AC011 (→ GQ-S009)
- **Given** an architect updates the AaC target-state YAML and the change is committed to Git
- **When** the AaC impact analysis runs asynchronously
- **Then** a list of affectedReqCodes, affectedWorkItems, and affectedFeatures is computed via the bounded Cypher query (max 500 results), stored as an AaCImpactAnalysis record in Postgres, and a Notification record of type 'aac-drift-propagation' is inserted for each affected team; no team's active work is blocked

#### GQ-AC012 (→ GQ-S010)
- **Given** any Graph Query Service API call is made
- **When** the response is inspected
- **Then** every error response contains requestId (UUID) and tenantId; every successful response is scoped to the requesting tenant's Neo4j database; no data from any other tenant appears in the response body

#### GQ-AC013 (→ GQ-S004)
- **Given** an application with no committed AaC YAML (cold-start state)
- **When** GET /api/v1/graph/aac-diff/{appId} is called
- **Then** the response returns posture='clean', driftItems=[], and a human-readable advisory message indicating that no AaC target state is defined yet; the request does not error

#### GQ-AC014 (→ GQ-S002)
- **Given** the semantic search request includes a filter for language=['typescript'] and lspSymbolKind=['function']
- **When** POST /api/v1/graph/search is called
- **Then** all returned results have language='typescript' and lspSymbolKind='function'; results with other language or symbol kind values are excluded

#### GQ-AC015 (→ GQ-S010)
- **Given** a Graph Query Service API call is made with a JWT for tenant A
- **When** the Cypher query executes
- **Then** the Neo4j connection selects tenant A's database by name; a tenantId mismatch between the JWT claim and the requested appId returns HTTP 403 with error code FORBIDDEN before any query executes

---

## Model-Router-Governance

**Phase 1 delivers a single-egress Model Router as the platform's most security-critical component: it assembles context per per-role priority stacks, enforces monotonic taint propagation and OPA/Rego egress checks (blocking control per FR-GOV-04), gates all dispatches against hard token budget caps, pins model versions with circuit-breaker fallback to deterministic-only mode, and writes immutable ModelCall and BudgetEvent audit records. Alongside the router, the domain delivers the full OPA policy bundle (taint, privilege, anti-pattern policies), the AgentRole privilege matrix with structural enforcement, the BypassEvent append-only ledger with escalation ladder, the HumanRoleAssignment RBAC table, and end-to-end Provenance linking every AI-generated artifact to its producing ModelCall, context sources, and reviewer.**

### User Stories

#### MR-S001 — Platform Admin
> As a Platform Admin, I want every model dispatch to pass a synchronous OPA taint egress check that denies cross-tenant or out-of-boundary context so that a bug in context assembly can never leak one tenant's proprietary code or context to another tenant's prompt.
*Value: Structural prevention of the highest-risk data-leakage vector; unbypassable by application code bug because OPA is an independent enforcement point.*

#### MR-S002 — Platform Admin
> As a Platform Admin, I want hard token budget caps enforced by the Model Router — warn at 80%, pause at 95% for human approval, hard-kill at 100% — so that runaway agent loops cannot cause unbounded cost blowout or deny service to other users.
*Value: Cost governance and DoS protection with a configurable per-session and per-tenant budget ceiling.*

#### MR-S003 — Platform/Architecture Lead
> As an Architecture Lead, I want the Model Router to pin the resolved model version in every ModelCall record and trigger an automated regression suite before activating a provider-side model update so that I can confirm behaviour equivalence before any model version change affects production agents.
*Value: Eliminates silent model drift; tenants must explicitly confirm upgrades after passing a golden-prompt regression suite.*

#### MR-S004 — Platform/Architecture Lead
> As an Architecture Lead, I want the Model Router to follow a deterministic fallback hierarchy (primary model → secondary model → deterministic-only mode) with a circuit breaker so that model provider outages degrade gracefully and never silently block engineering workflows.
*Value: Platform availability guarantee: engineering work continues even during full model provider outages, with advisory surfacing of semantic review skipped.*

#### MR-S005 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want the Model Router to assemble context using a deterministic per-agent-role priority stack and log every truncation event so that I can audit exactly which context tiers reached the model and which were dropped when the context window was tight.
*Value: Reproducible, auditable prompt construction; eliminates guesswork about what the model saw.*

#### MR-S006 — Platform Admin
> As a Platform Admin, I want every control bypass — break-glass overrides, advisory-ignored-past-SLA — to be recorded as a BypassEvent in an append-only Postgres ledger with actor, justification, risk level, and expiry so that bypass is data, not defeat, and repeated bypass of a control surfaces as a pattern for governance.
*Value: Bypass ledger turns overrides into a measured signal; repeated bypasses drive either control tuning or team accountability.*

#### MR-S007 — Compliance Officer
> As a Compliance Officer, I want unaddressed critical and high advisory findings to escalate automatically on a clock — notify owner → notify lead → escalate to governance — so that advisory controls have teeth without becoming hard blocks.
*Value: Social visibility and accountability replace the hard block; advisories cannot be silently ignored past SLA.*

#### MR-S008 — Platform Admin
> As a Platform Admin, I want an OPA/Rego policy bundle with three policy namespaces — taint egress, agent privilege, and anti-pattern detection — loaded from S3 at container startup so that all deterministic enforcement rules are version-controlled in Git, independently auditable, and testable without deploying application code.
*Value: Policy-as-code: governance rules are reviewable artefacts, not application logic; updates require only a bundle push, not a service deploy.*

#### MR-S009 — Platform Admin
> As a Platform Admin, I want the AgentRole entity to define allowedReadScopes, allowedWriteScopes, and allowedExecuteScopes, enforced at the API layer via a capability object that physically cannot issue out-of-scope calls, so that a crafted prompt cannot convince an agent it has broader permissions than its structural capability set permits.
*Value: Structural privilege enforcement: privilege violation is impossible by construction, not merely policy-flagged.*

#### MR-S010 — Compliance Officer
> As a Compliance Officer, I want the HumanRoleAssignment table to record all five capability-based roles with grantedBy audit and revokedAt, federated from the enterprise IdP via SCIM, so that every gated action in Keel is traceable to a named, authorised human with a time-bounded grant.
*Value: Zero Keel-local identity management; RBAC audit trail is examiner-ready with no additional tooling.*

#### MR-S011 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want every AI-generated artifact to carry a Provenance record linking it to the ModelCall, the assembled context sources, the RE graph queries used, and any human reviewer so that I can trace any artifact back to the exact inputs the model saw.
*Value: End-to-end traceability per FR-TRC-01..03; broken provenance links surface as advisory defects before release.*

#### MR-S012 — Product Owner
> As a Product Owner, I want anti-pattern detections (VIBE_CODING, NO_PROVENANCE, AGENT_AS_ENGINEER, DIRECT_MODEL_COUPLING, STALE_ECL, UNGOVERNED_AI_TOOL) surfaced as advisory findings on the governance dashboard, escalated on SLA if unaddressed, so that the engineering organisation has continuous visibility into AI governance posture without blocking delivery.
*Value: Advisory governance posture with SLA-backed escalation; teams cannot ignore findings forever but are not stopped mid-sprint.*

### Acceptance Criteria

#### MR-AC001 (→ MR-S001)
- **Given** The Model Router has assembled a prompt payload for tenantId A that includes a ContextEntry whose taint.tenant field is tenantId B
- **When** The router calls POST /v1/data/keel/taint/allow on the OPA sidecar before dispatch
- **Then** OPA returns allow=false with denial_reason=cross_tenant_context_violation, no model call is dispatched, a CRITICAL audit event is written to Postgres, and the API returns TAINT_VIOLATION error to the calling agent

#### MR-AC002 (→ MR-S001)
- **Given** A ContextEntry has taint.residency=on-prem and the target provider is an external cloud provider
- **When** The OPA taint egress check runs
- **Then** OPA returns allow=false with denial_reason=residency_constraint_violation and the dispatch is blocked with a logged audit event

#### MR-AC003 (→ MR-S002)
- **Given** A session has totalTokensSpent at 82% of budgetCap and budgetState=active
- **When** The Model Router processes a new dispatch request
- **Then** budgetState is set to warned, a BudgetEvent with eventType=budget-warning-80 is written to Postgres, the dispatch proceeds, and a warning is returned in the response

#### MR-AC004 (→ MR-S002)
- **Given** A session has totalTokensSpent at 96% of budgetCap and budgetState=warned
- **When** The Model Router processes a new dispatch request
- **Then** budgetState is set to paused, a BudgetEvent with eventType=budget-paused-95 is written, no model call is dispatched, and the router returns a PauseRequired response requiring human approval before the next dispatch

#### MR-AC005 (→ MR-S002)
- **Given** A session has budgetState=exhausted
- **When** Any dispatch request is made for that session
- **Then** The router raises BudgetExceeded immediately with no model call dispatched and no OPA check performed

#### MR-AC006 (→ MR-S003)
- **Given** The provider API reports that a pinned model version (e.g. claude-sonnet-4-6@20250620) is no longer available
- **When** The Version Pin Resolver checks the provider on startup or first dispatch after a provider update
- **Then** An async regression suite is triggered against the golden-prompt bank in S3, dispatch uses the previous pin until the suite completes and the tenant explicitly confirms the upgrade, and ModelCall.pinnedModelVersion records the resolved version at call time

#### MR-AC007 (→ MR-S004)
- **Given** The primary model provider circuit breaker has opened after 3 consecutive failures within 60 seconds
- **When** A dispatch request is processed
- **Then** The router skips the primary provider, attempts the secondary model from AgentRole.fallbackHierarchy, logs a ModelFallbackEvent entry via fallbackUsed=true on ModelCall, and surfaces the degradation on the tenant dashboard

#### MR-AC008 (→ MR-S004)
- **Given** All model providers in the fallback hierarchy are unavailable
- **When** A dispatch request is processed
- **Then** The router activates degradationMode=graph-diff-only, returns a structured deterministic-only signal to the calling agent, and logs the event with fallbackReason='all-providers-unavailable'

#### MR-AC009 (→ MR-S005)
- **Given** The assembled context for a BuildAgent call exceeds 75% of the model's context window token limit
- **When** The Truncation Engine runs during context assembly
- **Then** Lowest-priority tiers are dropped first (uncertified context before standards before RE graph results), a ContextTruncated event is logged to Postgres, and ModelCall.contextAssembly JSONB records tiersIncluded and tiersTruncated

#### MR-AC010 (→ MR-S006)
- **Given** An authorised Team Lead invokes a break-glass override of a blocking control
- **When** The bypass is recorded
- **Then** A BypassEvent is written to Postgres before the action proceeds with actorId, controlId, justification (non-empty), riskLevel, and expiresAt populated; the event is surfaced on the governance dashboard; the audit table has no DELETE privilege granted to any application role

#### MR-AC011 (→ MR-S007)
- **Given** A critical advisory finding has been open for longer than the tenant-configured escalation SLA without being addressed
- **When** The escalation scheduler runs
- **Then** A Notification record is inserted for the component owner; if still unaddressed after the second interval, a Notification is inserted for the team lead; if still unaddressed, a Notification is inserted for the platform governance role

#### MR-AC012 (→ MR-S008)
- **Given** The OPA sidecar container starts
- **When** It loads policy bundles from the keel-opa-bundles S3 bucket
- **Then** Three policy namespaces are available: POST /v1/data/keel/taint/allow, POST /v1/data/keel/privilege/allow, POST /v1/data/keel/standards/violations; opa fmt and opa check pass on all Rego files in the bundle

#### MR-AC013 (→ MR-S009)
- **Given** A VerificationAgent attempts to call a write endpoint on the Graph Query Service
- **When** The API Gateway evaluates the request against AgentRole.allowedWriteScopes
- **Then** The request is rejected with FORBIDDEN, a CRITICAL privilege violation audit event is written to Postgres, and no graph mutation occurs

#### MR-AC014 (→ MR-S010)
- **Given** A Platform Admin grants the architecture-lead role to a user via the SCIM-federated provisioning flow
- **When** The HumanRoleAssignment record is created
- **Then** The record contains userId, role=architecture-lead, scopeType, scopeRefId, grantedBy (the admin's identity), grantedAt, and revokedAt=null; the grant is surfaced in the tenant RBAC audit export

#### MR-AC015 (→ MR-S011)
- **Given** The Model Router successfully dispatches a call and receives a response
- **When** The ModelCall record is written to Postgres
- **Then** A Provenance record is created linking the produced artifact's artifactId to the callId, contextSourceIds (IDs of ContextEntry records assembled), reGraphQueryIds, and reviewedBy=null until a human reviews; the Provenance record is immutable after creation

#### MR-AC016 (→ MR-S012)
- **Given** An agent call results in a context assembly that includes a ContextEntry with no injectionScanStatus of clean (e.g. the entry was never scanned)
- **When** The anti-pattern detection OPA policy evaluates standards/violations
- **Then** An UNGOVERNED_AI_TOOL advisory finding is recorded, surfaced on the governance dashboard, and the finding is tracked with a severity and escalation state

#### MR-AC017 (→ MR-S001)
- **Given** A ContextEntry has taint.classification=CONFIDENTIAL and the target model provider is not in the approved_providers_for_classification list for CONFIDENTIAL content
- **When** The OPA taint egress check runs
- **Then** OPA returns allow=false with denial_reason=classification_level_violation and the dispatch is blocked with a logged CRITICAL audit event

#### MR-AC018 (→ MR-S008)
- **Given** A new anti-pattern Rego rule is committed to Git and pushed as an updated OPA bundle to S3
- **When** The OPA sidecar's ECS task is replaced (triggered by bundle update)
- **Then** The new policy is active within one task replacement cycle, opa check passes on CI before the bundle is pushed, and no existing allowed operations are incorrectly denied by the new rule (verified by known-allow smoke tests)

---

## Tenant-Auth-Ops

**Phase 1 delivers a fully operational multi-tenant platform foundation: OIDC-federated API Gateway with per-request RBAC and audit logging, structural Neo4j per-tenant isolation, a five-step governed onboarding workflow, dual-authorised offboarding with a DataDeletionCertificate, five capability-based human roles persisted as HumanRoleAssignment, trust-tier friction calibration, session and model-call budget enforcement, and a Postgres time-series measurement plane surfacing lifecycle and DORA metrics on a portfolio dashboard. This domain makes every other Phase 1 domain possible — nothing can run without tenant identity, isolation, and the governing audit trail.**

### User Stories

#### TA-S001 — Platform Admin
> As a Platform Admin, I want to walk through a governed five-step onboarding workflow so that the tenant's data plane, identity federation, repository enrollment, context seeding, and pilot team are all verified complete before any production use begins.
*Value: Eliminates ad-hoc tenant setup errors; every gate is recorded so auditors can see the tenant was fully provisioned before first use.*

#### TA-S002 — Platform Admin
> As a Platform Admin, I want every inbound request validated against the OIDC JWKS endpoint and the caller's tenantId extracted from JWT claims so that only authenticated users from the correct tenant can access platform resources.
*Value: Structural authentication boundary — no request reaches a downstream service without a verified tenant identity.*

#### TA-S003 — Platform Admin
> As a Platform Admin, I want RBAC enforced per HumanRoleAssignment on every API route so that platform-admin, architecture-lead, product-owner, team-lead, and compliance-officer roles each have precisely the permissions the approval matrix defines.
*Value: Least-privilege enforcement; prevents role creep and accidental access to gated actions.*

#### TA-S004 — Platform Admin
> As a Platform Admin, I want every API request logged as an immutable audit record (actor, tenant, action, outcome, timestamp) so that the full access history is available for SOC 2 / ISO 27001 examiner review.
*Value: Compliance evidence is produced continuously; no separate audit project is needed before an examination.*

#### TA-S005 — Platform Admin
> As a Platform Admin, I want tenant data routed to a dedicated per-tenant Neo4j database at connection time so that no query-time tenantId filter is ever the sole isolation mechanism and cross-tenant data leaks are structurally impossible.
*Value: Structural isolation matching ADR-DM-001; trust is not conditional on every query being correct.*

#### TA-S006 — Platform Admin
> As a Platform Admin, I want a governed dual-authorised offboarding workflow that produces a signed DataDeletionCertificate so that departing tenants receive verifiable evidence of complete data destruction suitable for GDPR right-to-erasure and SOC 2 audits.
*Value: Table-stakes for regulated buyers; without this, no enterprise procurement can complete.*

#### TA-S007 — Platform Admin
> As a Platform Admin, I want rate limiting enforced at 100 req/min per tenant by default (configurable) so that a misbehaving or runaway agent in one tenant cannot degrade service for other tenants.
*Value: Fairness and availability for all tenants; protects SLA without requiring application-level throttling in every service.*

#### TA-S008 — Architecture Lead
> As an Architecture Lead, I want team trust tiers (new / established / trusted) derived from measured bypass rate, change-failure rate, and drift incidents so that scrutiny is automatically calibrated to each team's track record without manual configuration.
*Value: High-performing teams experience minimal friction; new or risky teams get proportionally more scrutiny — earned autonomy in practice.*

#### TA-S009 — Platform Admin
> As a Platform Admin, I want the platform to serve deterministic blocking controls (secrets regex, link-existence checks) from cached last-known-good state when Neo4j or the router are unavailable so that no Keel outage can halt a production hotfix or sprint delivery.
*Value: FR-AVAIL-01 guarantee: advisory functions suspend visibly but engineers are never blocked from committing or deploying.*

#### TA-S010 — Compliance Officer
> As a Compliance Officer, I want pre-built SOC 2 / ISO 27001 control mappings and an examiner-ready audit log export so that compliance assessments consume platform-produced evidence rather than requiring bespoke manual work.
*Value: Turns compliance from a periodic project into a review of artifacts the platform already produces continuously.*

#### TA-S011 — Engineer
> As an Engineer, I want my session's token budget enforced with a warning at 80%, a pause-for-approval at 95%, and a hard kill at 100% so that I never receive a surprise cost overrun and the platform never runs unbound model calls on my behalf.
*Value: Cost predictability and safety; aligns to FR-MOD-08 budget enforcement integrated with the operational measurement plane.*

#### TA-S012 — Eng Leadership
> As Eng Leadership, I want a portfolio dashboard showing lifecycle metrics (cycle time, gate pass rates, drift incidents), DORA metrics, and per-tenant cost-per-feature so that I can see velocity, quality, and alignment posture across the whole estate in one view.
*Value: Closes the measurement loop for O2 and O4 OKRs; replaces anecdotal reporting with a continuously updated evidence base.*

### Acceptance Criteria

#### TA-AC001 (→ TA-S002)
- **Given** a request arrives at the API Gateway with a Bearer JWT signed by the tenant's OIDC provider
- **When** the gateway validates the signature against the JWKS endpoint and extracts tenantId, userId, and roles from claims
- **Then** the request is forwarded with X-Tenant-Id and X-Actor-Id headers; a request missing a valid JWT receives 401 within 200ms

#### TA-AC002 (→ TA-S003)
- **Given** a user with the team-lead role attempts a POST to /api/v1/ingestion/enrol (platform-admin only action)
- **When** the API Gateway checks the HumanRoleAssignment for the caller against the route's required role
- **Then** the request is rejected with HTTP 403 and the attempt is written as an audit log record; the platform-admin can perform the same action successfully

#### TA-AC003 (→ TA-S004)
- **Given** any authenticated request reaches the API Gateway
- **When** the request completes (success or error)
- **Then** an immutable audit record is written to Postgres containing actorId, tenantId, httpMethod, path, statusCode, latencyMs, and createdAt within 500ms of request completion

#### TA-AC004 (→ TA-S005)
- **Given** two tenants A and B exist in the same Neo4j cluster
- **When** a Graph Query Service request for tenant A's data is executed
- **Then** the connection pool selects tenant A's database at connection time; no Cypher query for tenant A can return nodes from tenant B's database even if tenantId filtering is removed from the query

#### TA-AC005 (→ TA-S001)
- **Given** a new tenant begins onboarding
- **When** the Platform Admin completes each of the five steps (identity, data-plane, repo-enrollment, standards-seeding, pilot)
- **Then** the TenantOnboardingStatus record advances step by step; Tenant.offboardingStatus remains 'active'; the dashboard shows 100% complete only after all five steps pass their completion gates

#### TA-AC006 (→ TA-S001)
- **Given** step 2 (data plane provisioning) of onboarding is triggered
- **When** the provisioning completes
- **Then** a dedicated Neo4j database is created for the tenant, a pgvector partition is allocated, the Tenant record shows isolationModel='logical', and step2_dataPlane transitions to 'complete'

#### TA-AC007 (→ TA-S006)
- **Given** a tenant offboarding is initiated by a Platform Admin
- **When** a second authoriser (Compliance Officer or second Platform Admin) approves and data destruction completes
- **Then** a DataDeletionCertificate is written with authorisedBy_primary, authorisedBy_secondary, executedAt, destroyedEntities JSONB, and a SHA-256 certificateHash; the tenant's Neo4j database and vector partitions are deleted; all API keys are invalidated

#### TA-AC008 (→ TA-S007)
- **Given** a tenant's requests exceed 100 req/min (default rate limit) at the API Gateway
- **When** the 101st request arrives within the same minute window
- **Then** the gateway returns HTTP 429 with a Retry-After header; the event is logged with tenantId and the rate-limit window; requests below the threshold continue unaffected

#### TA-AC009 (→ TA-S008)
- **Given** a team's bypass rate, change-failure rate, and drift incident count are computed from the last 30 days of MetricSample records
- **When** the trust-tier derivation job runs
- **Then** the Team.trustTier field is updated to 'new', 'established', or 'trusted' based on the configured thresholds; the change is auditable via the updatedAt timestamp; no manual override is possible without an explicit governance action

#### TA-AC010 (→ TA-S011)
- **Given** a session's totalTokensSpent reaches 80% of budgetCap
- **When** the Model Router pre-dispatch budget check runs
- **Then** budgetState transitions to 'warned', a BudgetEvent of type 'budget-warning-80' is written, dispatch proceeds, and the UI surfaces the warning to the session owner

#### TA-AC011 (→ TA-S011)
- **Given** a session's totalTokensSpent reaches 95% of budgetCap
- **When** the Model Router pre-dispatch budget check runs
- **Then** budgetState transitions to 'paused', a BudgetEvent of type 'budget-paused-95' is written, dispatch is blocked, and the session owner receives a pause notification requiring explicit approval before the next dispatch

#### TA-AC012 (→ TA-S009)
- **Given** the Neo4j cluster and Model Router are both unavailable
- **When** an engineer attempts a commit or deploy via the platform
- **Then** cached deterministic blocking controls (secrets regex, link-existence) remain operative; advisory functions surface a visible 'Keel advisory unavailable' notice; the engineer is never blocked from saving, committing, or deploying; a dashboard event records the degradation

#### TA-AC013 (→ TA-S010)
- **Given** a Compliance Officer requests an audit log export
- **When** the export job runs
- **Then** BypassEvent, ModelCall, DeclassificationEvent, BudgetEvent, and request audit records for the tenant are exported to S3 in JSON-Lines format with no gaps in the audit sequence; the export completes within 30 minutes for up to 2 years of records

#### TA-AC014 (→ TA-S012)
- **Given** MetricSample records exist for a tenant's lifecycle metrics (cycle time, gate pass rates) and DORA metrics
- **When** a leadership user loads the portfolio dashboard
- **Then** the dashboard renders per-tenant, per-app aggregations for all configured metric categories with data freshness no older than 24 hours; cost-per-feature is visible alongside velocity and alignment posture

#### TA-AC015 (→ TA-S003)
- **Given** a Platform Admin grants a user the compliance-officer role at tenant scope
- **When** the HumanRoleAssignment record is created with grantedBy and grantedAt populated
- **Then** the user can perform compliance-officer-gated actions (audit export, offboarding co-sign, context declassification); revoking the role (setting revokedAt) immediately removes those permissions on the next request

#### TA-AC016 (→ TA-S005)
- **Given** the tenant→database routing table maps tenantId to a Neo4j database name
- **When** a new tenant database is provisioned during onboarding step 2
- **Then** the routing table entry is created atomically with the database; any request for an unmapped tenantId returns an error and no connection to another tenant's database is attempted

---

## Web-Dashboard

**The Web Dashboard delivers the Phase 1 read-only browser surface for Keel, implemented as a Next.js 14 App Router application with TypeScript strict mode and Tailwind CSS. It exposes code intelligence and governance posture to Platform/Architecture Leads, Staff Engineers, Product Owners, and Platform Admins through five primary views: a home dashboard, an interactive code map, an advisory posture dashboard, a context library browser, and a five-step tenant onboarding wizard. All data is fetched read-only through the API Gateway using OIDC-derived JWTs; the only permitted write operations are context entry management, L2 hypothesis certification, and tenant onboarding progression steps.**

### User Stories

#### WD-S001 — Platform/Architecture Lead
> As a Platform/Architecture Lead, I want to log in via SSO and land on a dashboard home that shows all enrolled repos with their freshness badges, active drift count, and advisory posture summary so that I can assess the governance health of my estate at a glance.
*Value: Immediate visibility into estate health without navigating multiple screens; satisfies the wedge value proposition of governed code intelligence.*

#### WD-S002 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want to navigate an interactive code map that renders L1 nodes in blue and (Phase 1 thin-slice) L2 nodes in amber with confidence badges, and filter by L1-only, L1+L2, confidence tier, or certification state so that I can quickly understand the structure and inferred semantics of an enrolled codebase.
*Value: Replaces grep-driven exploration with a deterministic, queryable visual map grounded in AST/LSP facts.*

#### WD-S003 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want to click a node on the code map to open an inspection panel showing the node's fields, evidence items, certification state, and an IDE deep-link to the exact file:line so that I can validate or reject an L2 hypothesis without leaving the browser.
*Value: Makes certification organic and non-blocking; each confirmation compounds graph accuracy.*

#### WD-S004 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want to confirm, reject, or edit an L2 SemanticConcept from the certification panel with an optimistic UI update so that the workflow feels instant and I am not blocked waiting for a server round-trip.
*Value: Low-friction certification drives faster hardening of the L2 overlay without disrupting engineering flow.*

#### WD-S005 — Platform/Architecture Lead
> As a Platform/Architecture Lead, I want to view the advisory posture dashboard listing all active drift items with severity, affected component, and recommended fix so that I can monitor architecture alignment across enrolled apps and prioritise remediation.
*Value: Deterministic graph-diff drift detection turned into actionable posture; satisfies FR-AAC-05 advisory model.*

#### WD-S006 — Platform/Architecture Lead
> As a Platform/Architecture Lead, I want graph staleness badges on every enrolled repo that turn red when the L1 graph is older than one working day so that I know when RE freshness has degraded and can investigate the webhook or polling issue.
*Value: Enforces the FR-RE-18 GraphStale advisory surface without requiring CLI access.*

#### WD-S007 — Product Owner
> As a Product Owner, I want to browse the context library by scope tier (enterprise/application), see certification state and owner for each entry, and create new context entries with a terse-by-policy warning so that I can maintain a governed, up-to-date knowledge base for AI agents.
*Value: Surfaces the four-tier governed context library (Phase 1: enterprise + application tiers) in a reviewable UI; satisfies FR-CTX-01 through FR-CTX-04.*

#### WD-S008 — Product Owner
> As a Product Owner, I want to see unresolved same-tier context conflicts highlighted in the context library browser with a resolution CTA so that I can resolve them explicitly rather than letting agents receive contradictory guidance.
*Value: Enforces FR-CTX-08 — conflicts are surfaced to the owner and must be human-resolved before the conflicted flag is cleared.*

#### WD-S009 — Platform Admin
> As a Platform Admin, I want to walk through the five-step tenant onboarding wizard with per-step completion gates and a progress indicator, and trigger repo enrollment (calling POST /ingestion/enrol) in step 3 so that tenant provisioning is a governed, auditable process rather than a manual multi-system exercise.
*Value: Implements FR-MT-06 five-step lifecycle with explicit completion gates; ensures no shortcuts to production use.*

#### WD-S010 — Engineer
> As an Engineer, I want to run a semantic search over the L1 code graph from the code map page and see results with file paths, line numbers, and symbol kinds so that I can answer 'does this utility already exist?' without grepping the codebase.
*Value: Surfaces FR-RE-04 queryable code graph facts directly in the browser; reduces duplicate code.*

#### WD-S011 — Platform/Architecture Lead
> As a Platform/Architecture Lead, I want the advisory posture dashboard to display a bypass ledger summary and secret scan status per enrolled app so that I have a consolidated governance posture view covering drift, secrets, and override history.
*Value: Brings together FR-GOV-05 bypass ledger and FR-ING-08 secret-scrub posture in one screen.*

#### WD-S012 — Platform/Architecture Lead
> As a Platform/Architecture Lead, I want to see a DORA metrics strip (lead time, deployment frequency, change failure rate, MTTR) on the dashboard home so that I can track delivery velocity alongside governance posture from a single screen.
*Value: Satisfies FR-MEAS-01 lifecycle metrics surface and supports the O2 velocity-with-discipline OKR.*

#### WD-S013 — Compliance Officer
> As a Compliance Officer, I want all dashboard pages to require OIDC authentication, serve a JWT stored in an httpOnly cookie with auto-refresh, and show an accessible, keyboard-navigable interface that meets WCAG 2.1 AA so that the platform passes our enterprise security and accessibility review.
*Value: Satisfies FR-MT-03 federated identity and FR-TST-06 accessibility requirements for UI-surface features.*

### Acceptance Criteria

#### WD-AC001 (→ WD-S001)
- **Given** an authenticated user with a valid OIDC JWT lands on the dashboard home
- **When** the page finishes loading
- **Then** each enrolled repo is shown with its name, lastIngestedAt timestamp, a freshness badge (green when graphStalenessFlag=false, red when true), active drift item count, and overall advisory posture label (clean/advisory/escalated)

#### WD-AC002 (→ WD-S001)
- **Given** an unauthenticated user visits any dashboard route
- **When** the Next.js middleware evaluates the request
- **Then** the user is redirected to the OIDC login endpoint; no dashboard content is rendered and no API calls are made without a valid httpOnly JWT cookie

#### WD-AC003 (→ WD-S002)
- **Given** an authenticated user navigates to the code map page for an enrolled app
- **When** the graph renders
- **Then** L1 CodeNodes appear in blue, Phase-1 L2 SemanticConcept nodes appear in amber with a confidence badge showing the confidence value, and at least 3 filter controls are rendered: L1-only toggle, L1+L2 toggle, and confidence-tier selector

#### WD-AC004 (→ WD-S002)
- **Given** an enrolled app whose ingestion run is still in progress
- **When** the user views the code map
- **Then** a progress bar or indicator is shown with percentComplete from GET /api/v1/ingestion/status/{appId} and the partial graph is already rendered and explorable

#### WD-AC005 (→ WD-S003)
- **Given** a user clicks an L1 CodeNode on the code map
- **When** the inspection panel opens
- **Then** the panel displays: name, qualifiedName, filePath, startLine, endLine, lspSymbolKind, language, signature (if present), docComment (if present), and all CALLS/calledBy/dependsOn/dependedOnBy edges with clickable node links

#### WD-AC006 (→ WD-S003)
- **Given** a user clicks an L2 SemanticConcept node on the code map
- **When** the inspection panel opens
- **Then** the panel displays: conceptType, name, statement, certificationState, confidence, evidence items (each with evidenceType and a file:line or commit link), and verificationStatus; a deep-link CTA opens the file at the cited line in the user's default IDE deep-link scheme (vscode://file/...)

#### WD-AC007 (→ WD-S004)
- **Given** a user with Staff Engineer role views an L2 SemanticConcept with certificationState = corroborated in the inspection panel
- **When** the user clicks Confirm
- **Then** the UI optimistically updates the node's certification badge to certified, a PATCH request is dispatched to the API Gateway, and if the request fails the UI rolls back to the previous state with an error toast

#### WD-AC008 (→ WD-S005)
- **Given** an authenticated user navigates to the advisory posture dashboard for an app
- **When** the page loads
- **Then** drift items are listed with driftType, severity (colour-coded: critical=red, high=orange, medium=yellow, low=grey), description, affected component name, and escalationState; the overall posture label matches the value from GET /api/v1/posture/drift/{appId}

#### WD-AC009 (→ WD-S006)
- **Given** an enrolled repo has graphStalenessFlag=true
- **When** its card appears on the dashboard home or advisory posture page
- **Then** a visually distinct red badge labelled 'Graph Stale' is shown alongside staleDurationMinutes; the freshness data comes from GET /api/v1/graph/freshness/{appId}

#### WD-AC010 (→ WD-S007)
- **Given** an authenticated user with Product Owner role navigates to the context library browser
- **When** the list renders
- **Then** entries are grouped by scope (enterprise then application), each entry shows title, state badge, certifiedBy, certifiedAt (or 'Uncertified'), and a Create Entry button is visible; the Create Entry form rejects submissions whose body exceeds 500 tokens with an inline warning matching FR-CTX-04

#### WD-AC011 (→ WD-S008)
- **Given** one or more ContextEntry records have conflictedWith[] non-empty
- **When** the context library browser renders
- **Then** conflicted entries are highlighted with a warning banner citing the conflicting entry IDs, a 'Resolve Conflict' CTA is visible, and the conflicted state is sourced from GET /api/v1/context/conflicts

#### WD-AC012 (→ WD-S009)
- **Given** a Platform Admin user opens the tenant onboarding wizard
- **When** the wizard renders
- **Then** a five-step progress indicator is shown (Identity & Access, Data Plane, Repo Enrollment, Standards Seeding, Pilot Onboarding) with each step's status from TenantOnboardingStatus; step 3 includes a repo URL form that calls POST /api/v1/ingestion/enrol on submission and displays the returned webhookEndpoint and estimatedInitialIngestDurationMinutes

#### WD-AC013 (→ WD-S009)
- **Given** a user attempts to advance to step N+1 of the onboarding wizard
- **When** step N's completion gate has not been met
- **Then** the Next button is disabled and a tooltip explains which gate is incomplete; no API call to advance the step is made

#### WD-AC014 (→ WD-S010)
- **Given** a user types a query into the semantic search box on the code map page
- **When** the user submits the search
- **Then** results from POST /api/v1/graph/search are displayed within 2 seconds (p90 target), each result shows name, qualifiedName, filePath, startLine, lspSymbolKind, language, and relevance score; clicking a result selects and centres that node on the graph

#### WD-AC015 (→ WD-S011)
- **Given** an authenticated Platform/Architecture Lead views the advisory posture dashboard
- **When** the page loads
- **Then** a bypass ledger summary card shows the count of active BypassEvent records grouped by riskLevel, and a secret scan status card shows lastSecretScanStatus and lastSecretScanAt from the Application entity; both cards display 'No data yet' gracefully when no records exist

#### WD-AC016 (→ WD-S012)
- **Given** an authenticated user views the dashboard home
- **When** MetricSample data is available for DORA-category metrics
- **Then** a DORA strip shows lead time for change, deployment frequency, change failure rate, and MTTR as the most recent sample values; when no MetricSample data exists, each cell shows a '--' placeholder and a 'No data' tooltip

#### WD-AC017 (→ WD-S013)
- **Given** an OIDC JWT stored in the httpOnly cookie is within 60 seconds of expiry
- **When** the Next.js middleware processes a request
- **Then** a silent token refresh is attempted via the refresh token; if successful, the new JWT replaces the old cookie without user interruption; if refresh fails, the user is redirected to the OIDC login endpoint

#### WD-AC018 (→ WD-S013)
- **Given** any page or interactive element in the dashboard
- **When** a keyboard-only user navigates using Tab and Enter
- **Then** all interactive elements are reachable in a logical order, all action buttons have visible focus rings, and axe-core automated scan reports zero critical or serious WCAG 2.1 AA violations on every page

#### WD-AC019 (→ WD-S002)
- **Given** an API Gateway call returns a 4xx or 5xx error for any code map data fetch
- **When** the error occurs
- **Then** the affected section renders an error state with a human-readable message and a Retry button; the rest of the page continues to render with available data; no unhandled JavaScript exceptions propagate to the user

#### WD-AC020 (→ WD-S009)
- **Given** the Phase 2 FeatureCostEstimate page is navigated to
- **When** the page renders
- **Then** a clearly labelled placeholder card is shown with the text 'Feature Cost Estimation — Available in Phase 2' and no API calls are made to non-existent Phase 2 endpoints

---

## VSCode-MCP

**The VS Code Extension & MCP Server domain is the primary engineer-facing surface for Phase 1. It surfaces Keel's deterministic code intelligence directly inside the IDE via inline drift advisories, code-map quick-query commands, anti-duplication warnings, and a grill-me placeholder panel — eliminating context-switching to a browser for core coding workflows (FR-IDE-PLUGIN-01). An MCP Server (services/mcp-server) exposes graph_search, graph_callgraph, graph_aac_diff, graph_freshness, and context_retrieve tools to both the VS Code extension and the local ai-sdlc CLI harness, authenticated via API Gateway service tokens and compliant with the context firewall and taint propagation controls.**

### User Stories

#### VS-S001 — Engineer
> As an Engineer, I want to install the Keel VS Code extension and configure it with my KEEL_MCP_URL and KEEL_API_TOKEN so that I can see Keel's connection status in the status bar without leaving my IDE.
*Value: First-run activation with visible health state — confirms the engineer is connected before they rely on Keel advisories.*

#### VS-S002 — Engineer
> As an Engineer, I want inline drift advisories to appear automatically on file save so that I know immediately when my changes diverge from the Architecture-as-Code target without running any command.
*Value: Zero-friction alignment posture — drift is surfaced at the moment of change, not at PR review.*

#### VS-S003 — Engineer
> As an Engineer, I want an anti-duplication warning when I write a new function or class that matches an existing utility in the RE graph so that I do not reinvent capabilities the organisation already has.
*Value: Eliminates duplicate work and wasted engineering time; directly addresses the 'hallucinated/duplicate work' failure mode from PRD §2.*

#### VS-S004 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want to right-click any symbol and invoke keel.whatCallsThis to see the call graph in a Quick Pick panel so that I can understand blast radius before refactoring.
*Value: Deterministic blast-radius analysis at the point of decision — no guessing, no grepping.*

#### VS-S005 — Engineer
> As an Engineer, I want to use keel.findExistingUtil from the command palette to search the RE graph with free text and see matching CodeNodes in a Quick Pick so that I find existing utilities before writing new ones.
*Value: Reduces duplicate code creation by making the RE graph queryable in under 5 seconds from the keyboard.*

#### VS-S006 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want keel.viewOnCodeMap to open the browser code map at the selected symbol's node so that I can move from a code location to the visual architecture map in one click.
*Value: Bridges the IDE and web dashboard surfaces without manual navigation.*

#### VS-S007 — Engineer
> As an Engineer, I want the grill-me shortcut panel to show 'Grill-Me available in Phase 2' with a link to docs so that I understand the roadmap and am not confused by a missing button.
*Value: Sets expectations correctly; prevents support tickets; preserves the Phase 2 upgrade path.*

#### VS-S008 — Engineer
> As an Engineer, I want the extension to reconnect automatically when the MCP server becomes unavailable so that transient outages do not require me to reload my window.
*Value: Resilience — a flaky connection does not interrupt coding workflow.*

#### VS-S009 — Platform Admin
> As a Platform Admin, I want the MCP Server to authenticate all tool calls via the API Gateway service token so that only authorised tenants can query the graph and context APIs.
*Value: Enforces tenant isolation and RBAC at the MCP layer — no unauthenticated graph access from local tooling.*

#### VS-S010 — Staff Engineer / Tech Lead
> As a Staff Engineer using the ai-sdlc CLI harness, I want the MCP Server to expose graph_search, graph_callgraph, graph_aac_diff, graph_freshness, and context_retrieve tools so that my local Claude Code agent can ground its decisions in deterministic facts instead of guessing.
*Value: The MCP Server is the bridge that turns the ai-sdlc harness from a standalone CLI into a Keel-grounded agent.*

#### VS-S011 — Engineer
> As an Engineer, I want to configure the Keel extension settings (MCP URL, API token, debounce intervals) through the standard VS Code preferences UI so that I do not have to edit JSON files manually.
*Value: Reduces time-to-first-use and configuration errors for new team members.*

#### VS-S012 — Platform Admin
> As a Platform Admin, I want to download the packaged .vsix from the web dashboard so that I can distribute the extension to engineers without requiring Marketplace access.
*Value: Internal distribution path avoids Marketplace review delays and keeps Phase 1 within the tenant boundary.*

### Acceptance Criteria

#### VS-AC001 (→ VS-S001)
- **Given** The engineer installs the .vsix and opens VS Code
- **When** The extension activates (onStartupFinished)
- **Then** A status bar item appears showing 'Keel: Connecting…' then 'Keel: Connected' when the MCP server responds to a health ping within 5 seconds, or 'Keel: Disconnected' if unreachable

#### VS-AC002 (→ VS-S001)
- **Given** KEEL_MCP_URL or KEEL_API_TOKEN is not set in extension settings
- **When** The extension activates
- **Then** A VS Code warning notification is shown with a 'Configure Settings' button; status bar shows 'Keel: Not Configured'; no MCP connection is attempted

#### VS-AC003 (→ VS-S002)
- **Given** The engineer saves a TypeScript or Python file in an enrolled application
- **When** The onDidSaveTextDocument handler fires and the debounce interval (default 1500ms) elapses
- **Then** The extension queries the Graph Query Service for drift items affecting the saved file and renders matching items as VS Code Diagnostics with severity Warning, source 'Keel', and a message beginning with the driftType; no diagnostic is shown if the file has no drift items

#### VS-AC004 (→ VS-S002)
- **Given** An inline drift advisory diagnostic is displayed
- **When** The engineer clicks the diagnostic
- **Then** The default browser opens to the Keel web dashboard code map URL with the affectedNodeId pre-selected as a query parameter

#### VS-AC005 (→ VS-S003)
- **Given** The engineer is writing a new function or class in a TypeScript or Python file in an enrolled application
- **When** The debounced onDidChangeTextDocument handler fires after the engineer pauses typing for the configured interval (default 2000ms)
- **Then** If the RE graph returns one or more semantically similar CodeNodes with score >= 0.80, the extension renders an Information diagnostic on the function/class declaration line with source 'Keel' and a message listing the existing utility's qualifiedName and filePath

#### VS-AC006 (→ VS-S004)
- **Given** The engineer right-clicks a symbol in a TypeScript or Python file
- **When** They select 'Keel: What Calls This?' from the context menu
- **Then** A VS Code Quick Pick shows the call graph of callers (incoming direction, maxDepth 5) with each entry formatted as '{callerQualifiedName} — {filePath}:{startLine}'; selecting an entry opens the file at that line

#### VS-AC007 (→ VS-S005)
- **Given** The engineer opens the command palette and types 'Keel: Find Existing Utility'
- **When** They enter a search query and confirm
- **Then** A Quick Pick populates with up to 10 matching CodeNodes from the RE graph, each showing '{name} ({lspSymbolKind}) — {filePath}'; selecting an entry opens the file at startLine

#### VS-AC008 (→ VS-S006)
- **Given** The engineer has a symbol selected in the editor
- **When** They invoke 'Keel: View on Code Map' from the command palette or right-click menu
- **Then** The default browser opens to the Keel web dashboard code map URL with the resolved nodeId as a query parameter; if no nodeId can be resolved for the selection, a VS Code information message states 'Symbol not found in Keel graph'

#### VS-AC009 (→ VS-S007)
- **Given** The engineer invokes 'Keel: Grill Me' from the command palette
- **When** The command executes
- **Then** A VS Code webview panel opens showing the message 'Grill-Me is available in Phase 2' and a clickable link to the Keel docs URL configured in extension settings

#### VS-AC010 (→ VS-S008)
- **Given** The MCP server connection drops (e.g. network blip or server restart)
- **When** The extension detects the disconnection via a failed health check
- **Then** The status bar updates to 'Keel: Disconnected'; the extension retries the connection with exponential backoff (1s, 2s, 4s, 8s, max 60s); on successful reconnect the status bar returns to 'Keel: Connected' without requiring a VS Code reload

#### VS-AC011 (→ VS-S009)
- **Given** A tool call arrives at the MCP Server without a valid Bearer JWT in the Authorization header
- **When** The MCP Server processes the request
- **Then** The server returns an MCP error response with code UNAUTHORIZED; no graph query or context retrieval is executed; the event is logged to the audit trail

#### VS-AC012 (→ VS-S010)
- **Given** The ai-sdlc CLI harness is configured with the MCP server URL and a valid service token
- **When** The agent invokes the graph_search MCP tool with a query and appId
- **Then** The MCP Server proxies the call to the Graph Query Service POST /api/v1/graph/search and returns the CodeNode results in the MCP tool response format within 3 seconds p95

#### VS-AC013 (→ VS-S010)
- **Given** The ai-sdlc CLI harness invokes the graph_aac_diff MCP tool for an enrolled application
- **When** The MCP Server processes the call
- **Then** The MCP Server returns the drift posture (posture field: clean | advisory | escalated) and up to 20 driftItems from the Graph Query Service GET /api/v1/graph/aac-diff/{appId}

#### VS-AC014 (→ VS-S011)
- **Given** The engineer opens VS Code Preferences > Extensions > Keel
- **When** The settings page renders
- **Then** Fields for keelMcpUrl (string), keelApiToken (password/secret), driftDebounceMs (integer, default 1500), antiDupDebounceMs (integer, default 2000), docsUrl (string), and appId (string) are all visible and editable

#### VS-AC015 (→ VS-S012)
- **Given** A Platform Admin navigates to the Keel web dashboard Downloads section
- **When** They click 'Download VS Code Extension'
- **Then** A .vsix file named keel-<version>.vsix is downloaded; the file is installable via 'Install from VSIX' in VS Code and activates correctly

#### VS-AC016 (→ VS-S002)
- **Given** Keel services are unavailable (MCP server unreachable)
- **When** The engineer saves a file
- **Then** No error notification is shown to the engineer; existing drift diagnostics are cleared; the status bar shows 'Keel: Disconnected'; the file save is never blocked

#### VS-AC017 (→ VS-S010)
- **Given** The ai-sdlc CLI harness invokes the context_retrieve MCP tool
- **When** The MCP Server processes the call
- **Then** The MCP Server proxies to the Context Service POST /api/v1/context/retrieve with certifiedOnly: true and returns the ContextEntry results; no uncertified entries are returned in the default response

---

## Integrations-Jira — Jira Integration, Traceability & WorkItem Sync

**Phase 1 delivers a bi-directional Jira connector that keeps Keel's requirement graph and Jira tickets in sync without a parallel backlog tax. The connector enforces a per-tenant SyncPolicy (keel-wins on REQ-IDs and trace links, ticket-wins on assignee/sprint/priority, human-required on title/description), detects field-level conflicts within a 5-minute window, and surfaces unresolved conflicts in a dedicated web-UI inbox. End-to-end provenance is anchored through WorkItem MIRRORS Requirement edges in Neo4j, and a deterministic broken-link advisor surfaces traceability gaps as advisory drift items on the posture dashboard.**

### User Stories

#### IJ-S001 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want Jira issues to automatically appear as WorkItems in Keel so that I never have to maintain a parallel backlog and my team stays in Jira as the single work system of record.
*Value: Eliminates the administrative tax of dual-maintenance and ensures engineers stay in their existing tool while Keel gains traceability without friction.*

#### IJ-S002 — Platform Admin
> As a Platform Admin, I want to configure a SyncPolicy per tenant that declares field-ownership rules (keel-wins, ticket-wins, human-required) so that sync behaviour is explicit, auditable, and tunable per field without code changes.
*Value: Gives operations teams governance over data ownership at the field level and prevents silent overwrites of authoritative Keel-owned fields.*

#### IJ-S003 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want Keel to write REQ-IDs, trace links, and acceptance criteria back to Jira issues so that our Jira tickets become a live view of formal requirements without any manual copy-paste.
*Value: Makes Jira the single pane for work and requirements together, removing the need to cross-reference two tools.*

#### IJ-S004 — Platform Admin
> As a Platform Admin, I want sync conflicts (same field edited in both systems within 5 minutes) to be detected automatically and queued in a conflict inbox so that no field is silently overwritten when both sides have valid changes.
*Value: Prevents data loss from race conditions and gives the right human the final say on disputed fields.*

#### IJ-S005 — Engineer
> As an Engineer, I want to see and resolve sync conflicts for my work items in the Keel web UI with a field-level diff so that I can make an informed choice without hunting through Jira history.
*Value: Reduces the time to resolve conflicts and removes ambiguity about which version of a field to keep.*

#### IJ-S006 — Platform / Architecture Lead
> As an Architecture Lead, I want WorkItems linked to Requirements in the Neo4j traceability graph so that I can query the full path from a Jira epic through REQ-IDs, ADRs, and code nodes in one graph traversal.
*Value: Closes the traceability chain from business intent (Jira epic) to code, making alignment audits deterministic rather than manual.*

#### IJ-S007 — Compliance Officer
> As a Compliance Officer, I want every sync run, conflict detection, and field resolution to be recorded in the audit ledger so that I can demonstrate data-flow traceability across both Jira and Keel to an external examiner.
*Value: Provides an immutable, examiner-ready record that satisfies SOC 2 traceability controls without a bespoke compliance project.*

#### IJ-S008 — Platform / Architecture Lead
> As an Architecture Lead, I want the platform to detect broken traceability links (WorkItems with no mirrored Requirement, or Requirements with no passing test) and surface them as advisory flags on the posture dashboard so that I can track and escalate gaps before a release gate blocks us.
*Value: Converts traceability integrity from a release-time surprise into a continuous, escalation-aware posture signal.*

### Acceptance Criteria

#### IJ-AC001 (→ IJ-S001)
- **Given** a tenant has Jira credentials configured and at least one Jira project enrolled
- **When** the scheduler triggers POST /jira/sync/:tenantId
- **Then** all Jira issues changed since the last sync timestamp are fetched via listChangedSince and upserted as WorkItem records in Neo4j with connectorType = jira, externalId = Jira issue key, and syncState = synced or conflict

#### IJ-AC002 (→ IJ-S001)
- **Given** a WorkItem is created in Neo4j by the sync and a matching reqCode exists in the Jira custom field
- **When** the WorkItem MIRRORS edge is computed
- **Then** WorkItem.externalId stores the Jira issue key, WorkItem.connectorType = jira, and a MIRRORS edge exists from WorkItem to the matched Requirement node in Neo4j

#### IJ-AC003 (→ IJ-S002)
- **Given** a tenant has a SyncPolicy with connectorType = jira and fieldPolicies defining owner per field
- **When** the sync run processes an incoming Jira change for a field owned by keel-wins
- **Then** the Jira value does NOT overwrite the Keel value; the field retains its Keel-side value; the policy applied is recorded in the sync run audit log

#### IJ-AC004 (→ IJ-S002)
- **Given** no explicit SyncPolicy is assigned to a WorkItem
- **When** the connector processes that item
- **Then** the default Jira SyncPolicy for that tenant (isDefault = true) is applied with the Phase 1 field map: reqCode and traceLinks and acceptanceCriteria as keel-wins; assignee and sprint and priority as ticket-wins; title and description as human-required

#### IJ-AC005 (→ IJ-S004)
- **Given** the same human-required field (title or description) is updated in both Jira and in Keel within syncWindowMinutes (default 5) of each other by last-write timestamp
- **When** the sync run processes that item
- **Then** WorkItem.syncState transitions to conflict, WorkItem.syncConflictFields is populated with {field, keelValue, ticketValue, conflictDetectedAt}, the next sync for that item is blocked, and other items in the same run sync normally

#### IJ-AC006 (→ IJ-S005)
- **Given** one or more WorkItems have syncState = conflict for a tenant
- **When** a user with team-lead or platform-admin role calls GET /jira/conflicts/:tenantId
- **Then** the response lists all unresolved conflicts with field-level diff (keelValue vs ticketValue), the timestamp of the conflict, and the workItemId needed to post a resolution

#### IJ-AC007 (→ IJ-S003)
- **Given** a Requirement in Neo4j has a non-null reqCode and is linked to a WorkItem via MIRRORS edge
- **When** the sync run pushes keel-wins fields to Jira
- **Then** the Jira issue is updated with the REQ-ID in the configured custom field, trace links in issuelinks, and the formatted AC Gherkin text in the AC section of the description; the Jira API call result is logged in the sync audit record

#### IJ-AC008 (→ IJ-S006)
- **Given** a WorkItem and a Requirement both exist in Neo4j for the same tenant and are linked
- **When** a Cypher query traverses MIRRORS edges from WorkItem
- **Then** the path WorkItem -[MIRRORS]-> Requirement is returned and the Graph Query Service exposes this traversal via the standard callgraph or node lookup API

#### IJ-AC009 (→ IJ-S007)
- **Given** any sync run executes (success, partial success, or conflict)
- **When** the run completes
- **Then** a sync run record is written to Postgres with fields: runId, tenantId, triggeredAt, itemsProcessed, itemsSynced, itemsConflicted, itemsErrored, and durationMs

#### IJ-AC010 (→ IJ-S008)
- **Given** the traceability broken-link checker executes for a tenant
- **When** a Requirement has no MIRRORS WorkItem edge and is not marked excluded
- **Then** an advisory drift item of type traceability-broken-link is created with severity advisory, linked to the reqId, and surfaced on the posture dashboard via GET /api/v1/posture/drift/:appId

#### IJ-AC011 (→ IJ-S008)
- **Given** a broken traceability link advisory exists for a Requirement whose parent Feature.status = released
- **When** the release gate check runs for that application
- **Then** the ReleaseChecklist gate traceability-links shows status = blocked and the specific reqCode is listed in the blocking reason (blocking control per FR-GOV-04 and FR-TRC-03)

#### IJ-AC012 (→ IJ-S001)
- **Given** the Jira REST API returns a 429 rate-limit response during a sync run
- **When** the connector encounters the rate limit
- **Then** the connector backs off with exponential backoff (initial 1s, max 60s, max 5 retries), logs a warning OTel event, and resumes; if all retries exhaust the run is marked partial and failed items are retried on the next scheduled run

#### IJ-AC013 (→ IJ-S002)
- **Given** a Platform Admin creates or updates a SyncPolicy via the API
- **When** the policy is saved
- **Then** the policy is immediately active for the next sync run, any prior default policy for the same connectorType is superseded, and the change is recorded in the audit log with actorId and timestamp

#### IJ-AC014 (→ IJ-S007)
- **Given** a conflict is resolved by a human via the conflict resolution endpoint
- **When** the resolution is submitted with a chosen owner (keel or jira)
- **Then** the chosen value is written to the losing side (Keel Neo4j or Jira via WritebackService), WorkItem.syncState returns to synced, syncConflictFields is cleared for the resolved field, and a resolution audit record is appended to Postgres with actorId, field, chosenOwner, and resolvedAt

---

## Testing, Observability, Infrastructure & DevOps

**This domain builds the engineering backbone Keel runs on: a monorepo with shared packages and strict workspace boundaries, a GitHub Actions CI/CD pipeline with lint/typecheck/test/coverage gates (≥80%) plus SAST, secrets scanning, Docker multi-stage builds, and ECS Fargate deployments. It also delivers OpenTelemetry-instrumented structured logging, per-service metrics (keel_ingestion_*, keel_graph_*, keel_context_*, keel_router_*), health endpoints, Terraform modules for all Phase 1 infrastructure (9 ECS Fargate services, RDS Postgres+pgvector, Neo4j EC2 cluster, ECR, ALB, IAM, Secrets Manager), database migrations with smoke-tested up/down cycles, and the ground-zero GroundZeroChecklistStatus record for Keel's own repositories (FR-SCAF-01..05). A k6 baseline performance test and a Redocly-validated OpenAPI spec cap the domain.**

### User Stories

#### QI-S001 — Platform Admin
> As a Platform Admin, I want every code change to pass lint, typecheck, test, and coverage gates in CI before merging so that the Keel codebase never regresses below the 80% coverage floor required for production readiness.
*Value: Prevents technical debt accumulation and gives the team confidence that any merged commit is deployable.*

#### QI-S002 — Platform Admin
> As a Platform Admin, I want secrets scanning (gitleaks) and npm/Python dependency auditing to run on every PR so that no credential or known-CVE dependency can ever enter the main branch.
*Value: Enforces the NFR-07 security posture and satisfies the global rule prohibiting hardcoded secrets.*

#### QI-S003 — Staff Engineer / Tech Lead
> As a Staff Engineer, I want a monorepo with npm workspaces and shared packages (shared-types, neo4j-client, pg-client) so that all eight services share a single canonical type definition and storage-client implementation without copy-paste drift.
*Value: Eliminates cross-service schema divergence, the leading cause of integration bugs in multi-service TypeScript projects.*

#### QI-S004 — Platform Admin
> As a Platform Admin, I want Terraform modules to provision the full Phase 1 AWS environment (ECS Fargate cluster with 9 services, RDS Postgres 15 + pgvector, Neo4j EC2 cluster, ECR repos, ALB, IAM roles, Secrets Manager) from a single apply command so that staging and production environments are reproducibly identical.
*Value: Eliminates environment drift and makes disaster recovery a known, tested procedure.*

#### QI-S005 — Platform Admin
> As a Platform Admin, I want database migrations to have both forward and rollback scripts, and for CI to run an up→down→up smoke test on every schema change, so that a bad migration can always be reversed without data loss.
*Value: Reduces production incident risk from schema changes to near zero and satisfies the global rule against dropping tables without confirmation.*

#### QI-S006 — Platform Admin
> As a Platform Admin, I want every Fargate service to emit structured JSON logs (pino) with traceId, spanId, tenantId, and service fields, plus OTel spans for all HTTP handlers, Neo4j queries, and LSP calls, forwarded to Dynatrace via a self-hosted OTel Collector, so that distributed traces are available for every cross-service request.
*Value: Satisfies NFR-09 (platform observes itself) and enables root-cause analysis of multi-service failures without guesswork.*

#### QI-S007 — Platform Admin
> As a Platform Admin, I want each service to expose a /health endpoint (liveness + readiness probes) integrated with ECS health checks so that unhealthy tasks are automatically replaced without manual intervention.
*Value: Achieves the 99.5% advisory-fabric and 99.9% deterministic-controls availability targets from NFR-10 and FR-AVAIL-01.*

#### QI-S008 — Engineer
> As an Engineer, I want pre-commit hooks (husky + commitlint + eslint + gitleaks + prettier) to run locally before every commit so that CI failures from trivial lint or secrets mistakes are caught on my machine rather than in the pipeline.
*Value: Speeds up the feedback loop and reduces wasted CI minutes on preventable failures.*

#### QI-S009 — Platform Admin
> As a Platform Admin, I want Docker multi-stage Dockerfiles for each service using non-root users and pinned base images, with .dockerignore files, so that images are minimal, unprivileged, and reproducible.
*Value: Reduces attack surface and image size, and ensures production images are bit-for-bit reproducible from any build agent.*

#### QI-S010 — Platform Admin
> As a Platform Admin, I want a Prometheus-compatible /metrics endpoint per service exposing keel_ingestion_*, keel_graph_*, keel_context_*, and keel_router_* metrics so that operational dashboards and alerting rules can be defined without code changes.
*Value: Enables proactive capacity planning and SLO alerting for all Phase 1 service categories (NFR-09).*

#### QI-S011 — Platform Admin
> As a Platform Admin, I want an OWASP ZAP baseline scan and a Redocly-validated OpenAPI spec included in the CI pipeline so that security regressions and API contract violations are caught before staging deployment.
*Value: Satisfies the OWASP scanning requirement from the tech-arch security architecture and ensures the public API contract is machine-verifiable.*

#### QI-S012 — Platform Admin
> As a Platform Admin, I want Keel's own repositories to receive a GroundZeroChecklistStatus record (FR-SCAF-01..05) with all five items verified so that the platform dogfoods its own ground-zero governance before enrolling any external tenant.
*Value: Validates the FR-SCAF workflow end-to-end on the safest possible target (Keel itself) and creates a reference example for tenant onboarding.*

### Acceptance Criteria

#### QI-AC001 (→ QI-S001)
- **Given** a developer opens a pull request against main with any TypeScript or Python file change
- **When** the ci.yml GitHub Actions workflow runs
- **Then** ESLint, tsc --noEmit, Jest unit tests with ≥80% line coverage, and pytest (Python services) all pass; the PR is blocked from merging if any gate fails

#### QI-AC002 (→ QI-S002)
- **Given** a pull request contains a new npm dependency or any file change
- **When** the ci.yml workflow runs the sca and secrets-scan stages
- **Then** npm audit exits 0 (no high/critical CVEs) and gitleaks exits 0 (no secrets detected); the PR is blocked if either fails

#### QI-AC003 (→ QI-S003)
- **Given** the monorepo is bootstrapped with npm workspaces
- **When** a developer runs npm install from the repo root
- **Then** packages/shared-types, packages/neo4j-client, and packages/pg-client are installed as workspace packages; every service package.json lists shared-types as a workspace dependency; tsc --build compiles the full project dependency graph without error

#### QI-AC004 (→ QI-S004)
- **Given** Terraform modules are applied against the staging environment with valid AWS credentials
- **When** terraform apply completes
- **Then** all 9 ECS Fargate services are running (keel-api-gateway, keel-web-ui, keel-re-ingestion, keel-graph-query, keel-context-service, keel-model-router, keel-git-integration, keel-jira-connector, keel-mcp-server), RDS Postgres 15 with pgvector extension is reachable, Neo4j EC2 cluster is reachable, and all ECR repositories exist

#### QI-AC005 (→ QI-S005)
- **Given** a new Postgres or Neo4j schema migration is added
- **When** the migration CI job runs
- **Then** the migration applies (up), rolls back cleanly (down), and re-applies (up) without error against a fresh Docker database instance; the job fails and blocks merge if any step errors

#### QI-AC006 (→ QI-S006)
- **Given** a service handles an HTTP request that triggers a Neo4j query and an LSP call
- **When** the request completes
- **Then** the OTel Collector receives a distributed trace with parent/child spans covering the HTTP handler, the Neo4j query, and the LSP call; each log line emitted is valid JSON containing traceId, spanId, tenantId, service, level, and message fields

#### QI-AC007 (→ QI-S007)
- **Given** an ECS Fargate task for any service is running
- **When** a GET /health request is made
- **Then** the endpoint returns HTTP 200 with a JSON body containing {status: 'ok', liveness: true, readiness: true, service: '<service-name>', version: '<git-sha>'}; ECS target group health check is configured to use this path and port

#### QI-AC008 (→ QI-S008)
- **Given** a developer runs git commit with a message that violates Conventional Commits format
- **When** the commitlint husky hook runs
- **Then** the commit is rejected with a clear error message; separately, if gitleaks detects a secret pattern in the staged files, the commit is also rejected

#### QI-AC009 (→ QI-S009)
- **Given** a Docker image is built for any service using its Dockerfile
- **When** the image is run with docker run --user check
- **Then** the container process runs as a non-root user (uid > 0); the base image tag is pinned to a specific digest or version (not 'latest'); the built image size is under 300 MB

#### QI-AC010 (→ QI-S010)
- **Given** the RE Ingestion Service completes an ingestion run
- **When** GET /metrics is called on the service
- **Then** the response contains Prometheus-format counters for keel_ingestion_runs_total, keel_ingestion_files_processed_total, keel_ingestion_duration_seconds, keel_graph_nodes_upserted_total, and keel_graph_edges_upserted_total with appropriate labels (tenantId, appId, status)

#### QI-AC011 (→ QI-S011)
- **Given** a PR modifying any public API endpoint is raised
- **When** the ci.yml openapi-lint stage runs redocly lint against the OpenAPI spec
- **Then** redocly lint exits 0 (no errors); if a new endpoint is added without a corresponding OpenAPI entry, redocly lint exits non-zero and blocks merge

#### QI-AC012 (→ QI-S011)
- **Given** the staging environment is deployed
- **When** OWASP ZAP baseline scan runs against the ALB endpoint
- **Then** ZAP exits with 0 FAIL-level alerts; WARN-level alerts are logged to the CI output but do not block the pipeline

#### QI-AC013 (→ QI-S012)
- **Given** the Keel platform's own GitHub repositories are enrolled as a tenant application
- **When** the ground-zero validation step runs (FR-SCAF-01)
- **Then** a GroundZeroChecklistStatus record exists in Postgres for the Keel appId with all five items (repo, cicd, environments, iam, observability) in status=complete and overallStatus=complete

#### QI-AC014 (→ QI-S004)
- **Given** all secrets referenced by ECS task definitions exist in AWS Secrets Manager
- **When** an ECS task starts
- **Then** no environment variable injected into the container contains a secret value literally (all are resolved from Secrets Manager ARN references); terraform plan shows no secret values in state output

#### QI-AC015 (→ QI-S001)
- **Given** a PR is merged to main
- **When** the deploy-staging.yml workflow completes
- **Then** Docker images for all changed services are pushed to ECR tagged with the commit SHA; ECS task definitions are updated; all nine /health endpoints return 200 within 5 minutes of deployment; smoke tests (ingest test repo, semantic search, context retrieval, OPA allow+deny) pass

#### QI-AC016 (→ QI-S006)
- **Given** the Model Router denies a taint-violation request
- **When** the denial event is processed
- **Then** an OTel span is emitted with attribute keel.taint.violation=true and tenantId; a Postgres audit record is written synchronously before the denial response is returned; the span appears in the Dynatrace trace view within 60 seconds

---
