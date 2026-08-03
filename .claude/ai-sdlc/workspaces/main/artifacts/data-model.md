# Keel — Canonical Data Model
**Version:** 1.1.0
**Date:** 2026-06-25
**Phase:** data-model
**Status:** Active — updated for PRD v0.4+ changes
**Inputs:** AI-PDLC-Platform-PRD.md v0.4+, prd-gap-analysis.md, tech-arch.md DM-OQ resolutions, C-suite adversarial review findings

---

## Change History

| Version | Date | Author | Summary |
|---|---|---|---|
| 1.0.0 | 2026-06-21 | SDLC Data Architect Agent | Initial canonical model — all blocker decisions resolved |
| 1.1.0 | 2026-06-25 | SDLC Data Architect Agent | PRD v0.4+ sync: 9 new entities (DTAssumptionsFile, ModernisationClaim, HumanRoleAssignment, TenantOnboardingStatus, DataDeletionCertificate, FeatureCostEstimate, IngestionSecretScanEvent, Release+ReleaseChecklist, GroundZeroChecklistStatus); 7 field additions to existing entities; backport TestCase+TestRun+Persona from tech-arch DM-OQ resolutions |

---

## DDD Aggregate Notation

Throughout this document, entities marked **[AGGREGATE ROOT]** are the consistency boundary entry points. Entities marked **[ENTITY]** have identity over time. Entities marked **[VALUE OBJECT]** are immutable and defined solely by their values. Entities marked **[DOMAIN EVENT]** are facts that have occurred.

---

## Storage Key

| Label | Technology | Purpose |
|---|---|---|
| **Neo4j** | Neo4j 5.x multi-database (one DB per tenant) | Graph entities: code knowledge, semantic concepts, traceability, architecture, intent hierarchy |
| **Postgres** | Operational RDS Postgres | Sessions, model calls, prompt templates, agent roles, sync policies, audit logs, bypass events |
| **pgvector** | RDS Postgres + pgvector extension | Vector embeddings for ContextEntry chunks, CodeNode chunks, and any ingestible artifact |
| **Git** | GitHub repository | Artifact storage: PRDs, ADRs, AaC YAML, ProductIntent, PromptTemplates, test case specs |

**Isolation enforcement:** Tenant isolation is structural — the Neo4j connection string selects the correct per-tenant database at connection time. No query-time `tenantId` filter is relied upon as the sole isolation mechanism. `tenantId` is still present on every entity as a defensive secondary filter and for cross-context audit queries run by the control plane.

---

## 1. Entity Catalogue

### 1.1 Domain: Platform / Tenant

---

#### `Tenant` [AGGREGATE ROOT] — Neo4j

Platform-global entity. Represents one enterprise customer. No `tenantId` field needed — the Tenant node is the root of its own Neo4j database; its identity is the database name.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `tenantId` | UUID | NOT NULL | UNIQUE | Immutable, generated at creation | Stable internal ID; never exposed as the DB name but stored for cross-plane reference | RFC 4122 |
| `slug` | VARCHAR(64) | NOT NULL | UNIQUE | Pattern: `[a-z0-9-]+`; mutable (rename does not change UUID) | Human-readable identifier used in URLs and CLI | — |
| `displayName` | VARCHAR(255) | NOT NULL | NO | — | Full organisation name | — |
| `tier` | ENUM | NOT NULL | NO | Values: `trial`, `standard`, `enterprise` | Determines feature access and isolation model | — |
| `isolationModel` | ENUM | NOT NULL | NO | Values: `logical` (Phase 1), `split-plane` (Phase 2+) | Documents which isolation topology is in effect | — |
| `offboardingStatus` | ENUM | NOT NULL | NO | Values: `active`, `offboarding-in-progress`, `data-exported`, `deleted`; Default: `active`; updated by FR-MT-07 offboarding workflow | Tracks tenant lifecycle through offboarding (FR-MT-07) | — |
| `embeddingModelVersion` | VARCHAR(128) | NOT NULL | NO | Pinned; changes require governance approval | Controls which embedding model is used for this tenant's vectors | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | Onboarding timestamp | ISO 8601 |
| `updatedAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601; updated on any field change | Last modification | ISO 8601 |

---

#### `Application` [AGGREGATE ROOT] — Neo4j

An enrolled codebase or application group. One Tenant owns one or more Applications.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `appId` | UUID | NOT NULL | UNIQUE | Immutable | Stable application identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `name` | VARCHAR(255) | NOT NULL | NO | Unique within tenant | Human-readable name | — |
| `slug` | VARCHAR(64) | NOT NULL | NO | Pattern: `[a-z0-9-]+`; unique within tenant | URL-safe short identifier | — |
| `repoUrl` | VARCHAR(1024) | NULL | NO | Git remote URL; NULL for app groups | Primary enrolled repository | — |
| `defaultBranch` | VARCHAR(255) | NOT NULL | NO | Default: `main` | Branch tracked for RE graph freshness | — |
| `lastIngestedSha` | VARCHAR(40) | NULL | NO | Git SHA-1 or SHA-256 | Last commit that was fully ingested into L1 graph | — |
| `lastIngestedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | When the last ingestion completed | ISO 8601 |
| `graphStalenessFlag` | BOOLEAN | NOT NULL | NO | Default: false; set true when staleness > 1 working day | Surfaced on tenant dashboard | — |
| `languageTiers` | JSONB | NOT NULL | NO | Array of `{language, tier}` detected in repo | Surfaced on code map per file | — |
| `lastSecretScanStatus` | ENUM | NOT NULL | NO | Values: `never`, `clean`, `redacted`, `failed`; Default: `never`; updated by FR-ING-08 secret-scrub pass | Secret-scrub posture surfaced on tenant dashboard | — |
| `lastSecretScanAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601; null until first scan completes | When the most recent secret-scrub pass completed | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `Project` [AGGREGATE ROOT] — Neo4j

A delivery initiative within an Application. Multiple Projects can exist per Application.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `projectId` | UUID | NOT NULL | UNIQUE | Immutable | Stable project identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `appId` | UUID | NOT NULL | NO | FK → Application.appId | Parent application | — |
| `name` | VARCHAR(255) | NOT NULL | NO | Unique within application | Project display name | — |
| `status` | ENUM | NOT NULL | NO | Values: `active`, `paused`, `completed`, `archived` | Lifecycle state | — |
| `gitBranch` | VARCHAR(255) | NULL | NO | Branch this project's workspace is scoped to | Branch-scoped isolation per FR-COL-01 | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `Team` — Neo4j

A squad or team operating within a Project.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `teamId` | UUID | NOT NULL | UNIQUE | Immutable | Stable team identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `name` | VARCHAR(255) | NOT NULL | NO | Unique within tenant | Team display name | — |
| `trustTier` | ENUM | NOT NULL | NO | Values: `new`, `established`, `trusted`; derived from measured history (bypass rate, CFR, drift incidents) per FR-GOV-07 | Governs friction calibration | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

### 1.2 Domain: Intent Plane

---

#### `Idea` [AGGREGATE ROOT] — Neo4j

The raw originating concept entering the ideation studio. Platform-scoped to a Project.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `ideaId` | UUID | NOT NULL | UNIQUE | Immutable | Stable idea identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `projectId` | UUID | NOT NULL | NO | FK → Project.projectId | Parent project | — |
| `title` | VARCHAR(512) | NOT NULL | NO | — | One-line idea statement | — |
| `description` | TEXT | NULL | NO | — | Extended narrative | — |
| `status` | ENUM | NOT NULL | NO | Values: `draft`, `in-review`, `validated`, `rejected`, `promoted` | Lifecycle state through the ideation studio | — |
| `createdBy` | VARCHAR(255) | NOT NULL | NO | User identity (federated, from SSO) | Author | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `BusinessCase` [AGGREGATE ROOT] — Neo4j

AI-generated, adversarially-reviewed output of the ideation studio. Produced from an Idea and stored in Git as a versioned artifact; the Neo4j node carries metadata and references the Git path.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `caseId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `ideaId` | UUID | NOT NULL | NO | FK → Idea.ideaId | Source idea | — |
| `version` | INTEGER | NOT NULL | NO | Monotonically increasing; new version on each substantive change | Immutable-by-version | — |
| `gitPath` | VARCHAR(1024) | NOT NULL | NO | Repo-relative path to the business-case artifact in Git | Git is SoR for the artifact content | — |
| `status` | ENUM | NOT NULL | NO | Values: `draft`, `reviewed`, `certified`, `superseded` | Certification lifecycle | — |
| `certifiedBy` | VARCHAR(255) | NULL | NO | User identity; required when status = certified | Named reviewer | — |
| `certifiedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | Certification timestamp | ISO 8601 |
| `modelCallRef` | UUID | NULL | NO | FK → ModelCall.callId | Provenance: which AI generation produced this | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `ProductIntent` [AGGREGATE ROOT] — Neo4j + Git

The strategic edge — the load-bearing claims the product must preserve to win. Structured artifact (FR-PD-06). Versioned in Git; Neo4j node carries structured fields for query and traceability.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `intentId` | UUID | NOT NULL | UNIQUE | Immutable across versions | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `projectId` | UUID | NOT NULL | NO | FK → Project.projectId | Parent project | — |
| `version` | INTEGER | NOT NULL | NO | Monotonically increasing; modifications create a new version record, never mutate this field on an existing record | Immutable-by-version | — |
| `moat` | TEXT | NOT NULL | NO | Required non-empty | Durable competitive advantage | — |
| `wedge` | TEXT | NOT NULL | NO | Required non-empty | Entry point / initial beachhead | — |
| `whyNow` | TEXT | NOT NULL | NO | Required non-empty | Timing thesis — why this is the moment | — |
| `targetSegment` | TEXT | NOT NULL | NO | Required non-empty | Precise customer segment | — |
| `strategicEdge` | TEXT[] | NOT NULL | NO | Array; minimum 1 element | The few load-bearing claims every REQ must serve | — |
| `status` | ENUM | NOT NULL | NO | Values: `draft`, `certified`, `superseded` | Certification lifecycle | — |
| `certifiedBy` | VARCHAR(255) | NULL | NO | Must be a user with Product Owner role | Required for certification | — |
| `certifiedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |
| `gitPath` | VARCHAR(1024) | NOT NULL | NO | Repo-relative path to ProductIntent YAML in Git | Git is SoR | — |
| `dtAssumptionsFileId` | UUID | NULL | NO | FK → DTAssumptionsFile.dtFileId; populated when the DT ensemble's assumptions file is created for this intent (FR-IDE-02a) | Links intent to persistent DT assumptions artifact | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

**Invariant:** Only the Product Owner role (configurable per tenant) may create or certify a ProductIntent. Modification always creates a new version — the existing record becomes `status: superseded`. On modification, all downstream REQs referencing the previous version are flagged with a `ProductIntentDriftAdvisory`.

---

#### `Product` [ENTITY] — Neo4j

The software product being built. Sits below ProductIntent in the intent hierarchy.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `productId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `intentId` | UUID | NOT NULL | NO | FK → ProductIntent.intentId (current certified version) | Parent intent | — |
| `name` | VARCHAR(255) | NOT NULL | NO | — | Product name | — |
| `status` | ENUM | NOT NULL | NO | Values: `ideation`, `spec`, `build`, `released`, `sunset` | Lifecycle state | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `Feature` [ENTITY] — Neo4j

A deliverable capability of the Product.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `featureId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `productId` | UUID | NOT NULL | NO | FK → Product.productId | Parent product | — |
| `title` | VARCHAR(512) | NOT NULL | NO | — | Feature title | — |
| `status` | ENUM | NOT NULL | NO | Values: `proposed`, `spec`, `build`, `released`, `deprecated` | Lifecycle state | — |
| `intentId` | UUID | NOT NULL | NO | FK → ProductIntent.intentId | Which ProductIntent this feature serves | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `Requirement` (REQ) [ENTITY] — Neo4j

A functional requirement with a stable REQ-ID. Every REQ must trace up to exactly one ProductIntent version.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `reqId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `featureId` | UUID | NOT NULL | NO | FK → Feature.featureId | Parent feature | — |
| `intentId` | UUID | NOT NULL | NO | FK → ProductIntent.intentId (specific version) | ProductIntent this REQ serves — must be populated; absence is an advisory flag | — |
| `reqCode` | VARCHAR(32) | NOT NULL | UNIQUE | Pattern: `REQ-[A-Z0-9-]+`; stable, human-readable | Human-facing identifier used in traceability chain | — |
| `title` | VARCHAR(512) | NOT NULL | NO | — | Short requirement statement | — |
| `description` | TEXT | NULL | NO | — | Full requirement narrative | — |
| `priority` | ENUM | NOT NULL | NO | Values: `must-have`, `should-have`, `could-have`, `wont-have` (MoSCoW) | Prioritisation | — |
| `status` | ENUM | NOT NULL | NO | Values: `draft`, `reviewed`, `certified`, `deprecated` | Lifecycle | — |
| `productIntentDriftAdvisory` | BOOLEAN | NOT NULL | NO | Default: false; set true when parent ProductIntent is updated | Signals this REQ needs re-confirmation | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `BusinessRule` (BR) [ENTITY] — Neo4j

A non-negotiable constraint or policy governing system behaviour. Distinct from a Requirement (what the system does) — a BR constrains how.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `brId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `reqId` | UUID | NULL | NO | FK → Requirement.reqId; NULL if BR is global to feature | Parent requirement (if scoped) | — |
| `featureId` | UUID | NOT NULL | NO | FK → Feature.featureId | Parent feature | — |
| `intentId` | UUID | NOT NULL | NO | FK → ProductIntent.intentId | ProductIntent this BR serves | — |
| `brCode` | VARCHAR(32) | NOT NULL | UNIQUE | Pattern: `BR-[A-Z0-9-]+` | Human-facing identifier | — |
| `statement` | TEXT | NOT NULL | NO | Terse, machine-readable where possible | The rule itself | — |
| `enforcementMechanism` | ENUM | NOT NULL | NO | Values: `policy-as-code`, `database-constraint`, `api-validation`, `advisory` | How the rule is enforced | — |
| `status` | ENUM | NOT NULL | NO | Values: `draft`, `certified`, `deprecated` | Lifecycle | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `AcceptanceCriterion` [VALUE OBJECT] — Neo4j

An acceptance criterion for a Requirement or Feature. Immutable once certified; changes create a new record.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `acId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `reqId` | UUID | NOT NULL | NO | FK → Requirement.reqId | Parent requirement | — |
| `acCode` | VARCHAR(32) | NOT NULL | UNIQUE | Pattern: `AC-[A-Z0-9-]+` | Human-facing identifier | — |
| `given` | TEXT | NOT NULL | NO | — | Precondition (BDD Gherkin) | — |
| `when` | TEXT | NOT NULL | NO | — | Action (BDD Gherkin) | — |
| `then` | TEXT | NOT NULL | NO | — | Expected outcome (BDD Gherkin) | — |
| `status` | ENUM | NOT NULL | NO | Values: `draft`, `certified` | Lifecycle | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `NFR` [ENTITY] — Neo4j

A non-functional requirement with a numeric threshold. No vague "fast" — all NFRs must have a measurable target.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `nfrId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `productId` | UUID | NOT NULL | NO | FK → Product.productId | Scoped product | — |
| `nfrCode` | VARCHAR(32) | NOT NULL | UNIQUE | Pattern: `NFR-[A-Z0-9-]+` | Human-facing identifier | — |
| `category` | ENUM | NOT NULL | NO | Values: `performance`, `scalability`, `availability`, `security`, `compliance`, `cost`, `maintainability` | NFR category | ISO 25010 |
| `statement` | TEXT | NOT NULL | NO | — | Full NFR statement | — |
| `targetMetric` | VARCHAR(255) | NOT NULL | NO | Must be numeric and measurable, e.g. `p99 latency < 200ms` | Measurable threshold | — |
| `status` | ENUM | NOT NULL | NO | Values: `draft`, `certified`, `deprecated` | Lifecycle | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

### 1.3 Domain: Knowledge Fabric — L1 (Deterministic Facts)

**Namespace constraint:** All L1 entities use Neo4j label prefix `L1_`. No L1 entity may share a label or be co-mingled with L2 entities. Label examples: `:L1_CodeNode`, `:L1_File`.

---

#### `CodeNode` [AGGREGATE ROOT] — Neo4j (L1 namespace)

A single code symbol in the deterministic knowledge graph. Stores the normalised view — NOT raw LSP or Tree-sitter output. Language-specific fields are additive (TypeScript fields ignored for Python nodes and vice versa).

See Section 3 for the complete detailed schema.

---

#### `CodeEdge` [VALUE OBJECT] — Neo4j (L1 namespace)

A directed relationship between two CodeNodes. Not an entity with its own ID — modelled as a Neo4j relationship with properties.

**Relationship types** (each maps to a distinct Neo4j relationship label):

| Relationship Label | Meaning | Example |
|---|---|---|
| `CALLS` | Function/method A calls function/method B | `checkout()` CALLS `calculateTax()` |
| `DEPENDS_ON` | Module/file A imports from module/file B | `payment.ts` DEPENDS_ON `stripe.ts` |
| `IMPLEMENTS` | Class A implements interface B | `JiraConnector` IMPLEMENTS `TicketConnector` |
| `EXPOSES` | Module A exposes symbol B as part of its public surface | `api/index.ts` EXPOSES `createOrder` |
| `READS` | Function A reads from data entity B | `getOrder()` READS `orders` table/schema |
| `WRITES` | Function A writes to data entity B | `createOrder()` WRITES `orders` table/schema |

**Properties on every CodeEdge relationship:**

| field_name | TYPE | NULL? | Constraints | Meaning |
|---|---|---|---|---|
| `edgeId` | UUID | NOT NULL | Immutable; unique per relationship instance | Stable ID for provenance referencing |
| `tenantId` | UUID | NOT NULL | FK → Tenant.tenantId | Owner tenant |
| `appId` | UUID | NOT NULL | FK → Application.appId | Source application |
| `ingestRunId` | UUID | NOT NULL | FK → ingest run | Which ingestion pass created this edge |
| `confidence` | FLOAT | NOT NULL | Range: 0.0–1.0; always 1.0 for L1 (deterministic) | L1 edges are facts, not estimates |
| `lastVerifiedAt` | TIMESTAMP WITH TZ | NOT NULL | ISO 8601; updated on each re-ingestion pass | Freshness tracking |

---

### 1.4 Domain: Knowledge Fabric — L2 (Hypotheses)

**Namespace constraint:** All L2 entities use Neo4j label prefix `L2_`. No L2 entity may share a label or be co-mingled with L1 entities. Label examples: `:L2_SemanticConcept`, `:L2_EvidenceItem`.

**Critical invariant:** A hypothesis is never co-mingled with a fact. L2 nodes hold inferred, evidential claims. L1 nodes hold deterministic structural truth. The two layers connect via typed `EvidenceEdge` relationships — the edge itself carries the provenance — not by merging node types.

---

#### `SemanticConcept` [AGGREGATE ROOT] — Neo4j (L2 namespace)

An inferred business concept, rule, process, or capability extracted from the codebase via multi-signal harvesting. Ontology-classified. Never asserted as truth — always carries certification state.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `conceptId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `appId` | UUID | NOT NULL | NO | FK → Application.appId | Source application | — |
| `conceptType` | ENUM | NOT NULL | NO | Values: `BusinessRule`, `Requirement`, `Process`, `Capability`, `DataInvariant`, `ApiContract`; ontology-bounded, not free text | Controlled-vocabulary classification per FR-RE-12 | — |
| `name` | VARCHAR(512) | NOT NULL | NO | — | Descriptive name for the inferred concept | — |
| `statement` | TEXT | NOT NULL | NO | — | The inferred rule/behaviour as a concise statement | — |
| `certificationState` | ENUM | NOT NULL | NO | Values: `inferred-low-confidence`, `inferred-unverified`, `corroborated`, `corroborated-stale`, `certified`, `stale-pending-reverification`, `rejected` | Full lifecycle per FR-RE-13 and FR-RE-17 | — |
| `confidence` | FLOAT | NOT NULL | NO | Range: 0.0–1.0; computed from corroboration count per FR-RE-11 | Evidence strength | — |
| `verificationTestRef` | VARCHAR(1024) | NULL | NO | Path to the characterisation test generated for back-translation (FR-RE-09) | Back-translation gate reference | — |
| `verificationStatus` | ENUM | NOT NULL | NO | Values: `not-run`, `running`, `passed`, `failed`, `timed-out`, `environment-unavailable` | Execution state of the back-translation test | — |
| `ontologyDomain` | VARCHAR(255) | NULL | NO | Domain label from the curated ontology (e.g. `Policy`, `Claim`, `Payment`) | Ontology-bounded classification | — |
| `blast_radius` | ENUM | NOT NULL | NO | Values: `critical`, `high`, `medium`, `low`; used for review prioritisation (high blast radius × low confidence → reviewed first) | Surfacing priority | — |
| `createdByIngestRunId` | UUID | NOT NULL | NO | Which RE ingest run produced this hypothesis | Provenance | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |
| `staledAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601; set when certificationState transitions to `stale-pending-reverification` | Staleness tracking per FR-RE-17 | ISO 8601 |

---

#### `EvidenceEdge` [VALUE OBJECT] — Neo4j (L2 namespace)

A typed relationship from a SemanticConcept to the L1 CodeNode(s) or artifact(s) that ground it. The edge is the provenance chain.

**Neo4j relationship label:** `GROUNDED_BY`

Properties:

| field_name | TYPE | NULL? | Constraints | Meaning |
|---|---|---|---|---|
| `edgeId` | UUID | NOT NULL | Immutable | Stable ID |
| `tenantId` | UUID | NOT NULL | FK → Tenant.tenantId | Owner tenant |
| `evidenceType` | ENUM | NOT NULL | Values: `testAssertion`, `gitCommit`, `predicate`, `schemaConstraint`, `errorString`, `dynamicInvariant`, `traceTransaction` | Category of evidence per FR-RE-07 |
| `evidenceItemId` | UUID | NOT NULL | FK → EvidenceItem.itemId | The specific evidence item |
| `weight` | FLOAT | NOT NULL | Range: 0.0–1.0; different evidence types carry different weights | Contribution to overall confidence |
| `citedSpan` | JSONB | NULL | `{filePath, startLine, endLine}` or `{commitSha}` or `{testName}` | Exact reference to the cited evidence |

---

#### `EvidenceItem` [ENTITY] — Neo4j (L2 namespace)

A concrete piece of evidence that grounds a SemanticConcept. Sourced from tests, git history, predicates, schema constraints, error strings, dynamic invariants, or trace transactions.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `itemId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `appId` | UUID | NOT NULL | NO | FK → Application.appId | Source application | — |
| `evidenceType` | ENUM | NOT NULL | NO | Values: `testAssertion`, `gitCommit`, `predicate`, `schemaConstraint`, `errorString`, `dynamicInvariant`, `traceTransaction` | Category per FR-RE-07 | — |
| `content` | TEXT | NOT NULL | NO | The evidence itself: test name + assertion, commit SHA + message, predicate text, constraint DDL, error string, invariant expression, or trace name | Raw evidence | — |
| `sourceRef` | VARCHAR(1024) | NOT NULL | NO | Pointer to source: file path + line, commit SHA, test file, or trace ID | Citation reference | — |
| `extractedAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | When this evidence was harvested | ISO 8601 |

---

#### `ConflictEvent` [DOMAIN EVENT] — Neo4j (L2 namespace)

Emitted when an L2 hypothesis contradicts or is in tension with an L1 structural fact. L1 is always authoritative.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `conflictId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `conceptId` | UUID | NOT NULL | NO | FK → SemanticConcept.conceptId | The hypothesis in conflict | — |
| `conflictingNodeId` | UUID | NOT NULL | NO | FK → CodeNode.nodeId | The L1 fact that conflicts | — |
| `severity` | ENUM | NOT NULL | NO | Values: `high` (L2 asserts what L1 structurally disproves), `medium` (L1 and L2 are in tension) | Impact classification | — |
| `description` | TEXT | NOT NULL | NO | — | Human-readable description of the conflict | — |
| `resolutionState` | ENUM | NOT NULL | NO | Values: `open`, `human-resolved` | Resolution status | — |
| `resolvedBy` | VARCHAR(255) | NULL | NO | User identity; required when resolutionState = human-resolved | Named resolver | — |
| `resolvedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

### 1.5 Domain: Context Library

---

#### `ContextEntry` [AGGREGATE ROOT] — Neo4j + pgvector

A single governed context entry in the four-tier library. The Neo4j node carries all metadata and lifecycle state; the pgvector table holds the embedding vector(s) for retrieval.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `entryId` | UUID | NOT NULL | UNIQUE | Immutable across versions | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `version` | INTEGER | NOT NULL | NO | Monotonically increasing; changes create new record | Immutable-by-version | — |
| `scope` | ENUM | NOT NULL | NO | Values: `enterprise`, `application`, `project`, `team` | Four-tier classification per FR-CTX-01 | — |
| `scopeRefId` | UUID | NOT NULL | NO | Points to Tenant, Application, Project, or Team.id depending on scope | The entity this entry is scoped to | — |
| `title` | VARCHAR(512) | NOT NULL | NO | — | Short title for browsing | — |
| `body` | TEXT | NOT NULL | NO | Enforces terse-by-policy: system warns on submission if > 500 tokens | The context content | — |
| `contentType` | ENUM | NOT NULL | NO | Values: `rule`, `pattern`, `standard-ref`, `architecture-constraint`, `convention`, `example` | Machine-parseable classification | — |
| `state` | ENUM | NOT NULL | NO | Values: `draft`, `reviewed`, `certified`, `stale`, `retired` | Curation lifecycle per FR-CTX-02 | — |
| `ownerId` | VARCHAR(255) | NOT NULL | NO | User identity | Accountable owner | — |
| `certifiedBy` | VARCHAR(255) | NULL | NO | User identity; required when state = certified | Named reviewer | — |
| `certifiedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |
| `retiredAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601; set on retirement per FR-CTX-07; embedding excluded from retrieval when non-null | Tombstone timestamp | ISO 8601 |
| `reviewSlaDate` | DATE | NOT NULL | NO | Computed from certifiedAt + configurable SLA; auto-stale-flag trigger | Review deadline | ISO 8601 |
| `vectorId` | UUID | NULL | NO | FK → pgvector embeddings table | Reference to the live embedding | — |
| `embeddingModelVersion` | VARCHAR(128) | NOT NULL | NO | Pinned version used to generate this embedding | Embedding provenance | — |
| `injectionScanStatus` | ENUM | NOT NULL | NO | Values: `clean`, `quarantine-pending`, `quarantined`, `cleared` | Prompt injection scan result per FR-ING-07 | — |
| `conflictedWith` | UUID[] | NOT NULL | NO | Default: empty array; populated when a `ContextConflict` is raised per FR-CTX-08 | IDs of conflicting certified entries at same tier | — |
| `taint` | JSONB | NOT NULL | NO | `{tenant, scope, classification, residency}` per FR-MOD-05; monotonically propagated | Information-flow control label | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

**pgvector companion table** (`context_entry_vectors`):

| field_name | TYPE | Meaning |
|---|---|---|
| `vectorId` | UUID PK | Stable ID |
| `tenantId` | UUID NOT NULL | Owner tenant (partition key) |
| `entryId` | UUID NOT NULL | FK → ContextEntry.entryId |
| `entryVersion` | INTEGER NOT NULL | Version this vector was generated from |
| `embeddingModelVersion` | VARCHAR(128) NOT NULL | Model used |
| `vector` | VECTOR(1536) | Embedding (dimensionality pinned per embedding model) |
| `retiredAt` | TIMESTAMP WITH TZ | Null = live; non-null = excluded from retrieval |
| `createdAt` | TIMESTAMP WITH TZ | — |

---

#### `Standard` [AGGREGATE ROOT] — Neo4j

A curated architecture standard, design pattern, or policy entry. Seeded from `references/` and ARCH-STD-001. Terse, machine-enforceable where possible.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `standardId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId; platform-global standards have a synthetic `GLOBAL` tenantId | Owner tenant or global | — |
| `code` | VARCHAR(64) | NOT NULL | UNIQUE | Pattern: `STD-[A-Z0-9-]+` or `ARCH-STD-[0-9]+` | Human-facing identifier | — |
| `title` | VARCHAR(255) | NOT NULL | NO | — | Standard title | — |
| `body` | TEXT | NOT NULL | NO | — | Terse standard body | — |
| `scope` | ENUM | NOT NULL | NO | Values: `enterprise`, `application`, `project`, `team` | Four-tier scope | — |
| `isMachineEnforceable` | BOOLEAN | NOT NULL | NO | Whether a deterministic OPA/Rego rule enforces this | Machine-enforceability flag | — |
| `opaRuleRef` | VARCHAR(1024) | NULL | NO | Git path to the OPA rule; required when isMachineEnforceable = true | Policy-as-code reference | — |
| `version` | INTEGER | NOT NULL | NO | Monotonically increasing | Immutable-by-version | — |
| `status` | ENUM | NOT NULL | NO | Values: `draft`, `certified`, `deprecated` | Lifecycle | — |
| `certifiedBy` | VARCHAR(255) | NULL | NO | User identity | Named reviewer | — |
| `certifiedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `ApprovedLibrary` [ENTITY] — Neo4j

An approved third-party library or tooling entry in the standards registry. Used for anti-duplication enforcement.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `libraryId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `packageName` | VARCHAR(255) | NOT NULL | NO | e.g. `express`, `pytest` | Package registry name | — |
| `ecosystem` | ENUM | NOT NULL | NO | Values: `npm`, `pypi`, `maven`, `nuget`, `go-modules`, `cargo` | Package ecosystem | — |
| `approvedVersionRange` | VARCHAR(128) | NOT NULL | NO | Semver range, e.g. `^4.18.0` | Approved version bounds | SemVer 2.0 |
| `purpose` | TEXT | NOT NULL | NO | — | What this library is approved for | — |
| `status` | ENUM | NOT NULL | NO | Values: `approved`, `deprecated`, `prohibited` | Approval state | — |
| `certifiedBy` | VARCHAR(255) | NULL | NO | User identity | Named approver | — |
| `certifiedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

### 1.6 Domain: Architecture

---

#### `ArchitectureState` [AGGREGATE ROOT] — Neo4j + Git

A snapshot of the architecture at a point in the current→target transition. The AaC artifact content lives in Git; this Neo4j node carries the state metadata and connects to ArchitectureElements.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `stateId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `appId` | UUID | NOT NULL | NO | FK → Application.appId | Target application | — |
| `stateType` | ENUM | NOT NULL | NO | Values: `current`, `transitional`, `target` | Position on the modernisation path | — |
| `ordinal` | INTEGER | NOT NULL | NO | For transitional states: order in sequence; 0 for current, MAX_INT for target | Transition ordering | — |
| `gitPath` | VARCHAR(1024) | NOT NULL | NO | Repo-relative path to the AaC YAML in Git | Git is SoR | — |
| `version` | INTEGER | NOT NULL | NO | Monotonically increasing; AaC target state changes are versioned events (FR-COL-02) | Version tracking | — |
| `certifiedBy` | VARCHAR(255) | NULL | NO | Architect role required for target state changes | Named reviewer | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `ArchitectureElement` [ENTITY] — Neo4j

An individual component, service, or layer within an ArchitectureState. Uses UUID for stable identity — rename updates the `name` field, not the UUID, so downstream traces are never broken.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `elementId` | UUID | NOT NULL | UNIQUE | Immutable; rename-safe | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `stateId` | UUID | NOT NULL | NO | FK → ArchitectureState.stateId | The state this element belongs to | — |
| `name` | VARCHAR(255) | NOT NULL | NO | Mutable on rename; UUID is stable | Display name | — |
| `slug` | VARCHAR(128) | NOT NULL | NO | URL-safe; updated on rename | URL-safe identifier | — |
| `elementType` | ENUM | NOT NULL | NO | Values: `service`, `module`, `database`, `queue`, `gateway`, `external`, `library`, `layer` | Component classification (C4-aligned) | C4 Model |
| `c4Level` | ENUM | NOT NULL | NO | Values: `context`, `container`, `component`, `code` | C4 diagram level | C4 Model |
| `description` | TEXT | NULL | NO | — | Purpose of this element | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `ADR` [AGGREGATE ROOT] — Neo4j + Git

An Architecture Decision Record. Immutable by version; superseded ADRs are retained for audit. Content in Git; Neo4j node carries metadata and traceability.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `adrId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `adrCode` | VARCHAR(32) | NOT NULL | UNIQUE | Pattern: `ADR-[0-9]{4}` | Human-facing identifier | MADR |
| `title` | VARCHAR(512) | NOT NULL | NO | — | Decision title | — |
| `status` | ENUM | NOT NULL | NO | Values: `proposed`, `accepted`, `superseded`, `deprecated` | ADR lifecycle per MADR convention | MADR |
| `decisionTier` | ENUM | NOT NULL | NO | Values: `tier-1` (ARB), `tier-2` (architect), `tier-3` (team); determines approval authority per FR-GOV-03 | Authority routing | — |
| `gitPath` | VARCHAR(1024) | NOT NULL | NO | Repo-relative path to ADR Markdown file in Git | Git is SoR | — |
| `version` | INTEGER | NOT NULL | NO | Monotonically increasing | Immutable-by-version | — |
| `approvedBy` | VARCHAR(255) | NULL | NO | User identity; required for accepted status | Named approver | — |
| `approvedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |
| `supersededById` | UUID | NULL | NO | FK → ADR.adrId | If superseded, points to the replacement | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

### 1.7 Domain: Work & Traceability

---

#### `WorkItem` [AGGREGATE ROOT] — Neo4j

A mirror of an external ticket (Jira issue, ADO work item, Linear issue). Keel is not the source of truth for work scheduling — the ticket tool is. This node is the traceability bridge.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `workItemId` | UUID | NOT NULL | UNIQUE | Immutable (Keel's internal ID) | Stable internal identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `externalId` | VARCHAR(255) | NOT NULL | NO | Jira issue key (e.g. `KEEL-123`), ADO ID, or Linear ID; unique within tenant+connectorType | External system identifier; mirrors the ticket tool's SoR key | — |
| `connectorType` | ENUM | NOT NULL | NO | Values: `jira`, `ado`, `linear` | Which ticket system this mirrors | — |
| `syncPolicyId` | UUID | NOT NULL | NO | FK → SyncPolicy.policyId | Controls conflict resolution behaviour | — |
| `title` | VARCHAR(1024) | NOT NULL | NO | Synced from the ticket tool | Work item title | — |
| `status` | VARCHAR(64) | NOT NULL | NO | Synced from the ticket tool; free-text to accommodate varied status models | Work item status | — |
| `syncState` | ENUM | NOT NULL | NO | Values: `synced`, `pending`, `conflict`, `error` | Current sync state; `conflict` when FR-INT-05 conflict detected | — |
| `syncConflictFields` | JSONB | NULL | NO | Array of `{field, keelValue, ticketValue, conflictDetectedAt}`; populated when syncState = conflict | Conflict detail per FR-INT-05 | — |
| `lastSyncedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | Last successful sync timestamp | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `SyncPolicy` [AGGREGATE ROOT] — Postgres

Per-tenant, per-connector configuration governing conflict resolution for bi-directional sync. Lives in Postgres (operational config entity, not a graph node).

See Section 5 for the full schema.

---

#### `Provenance` [VALUE OBJECT] — Neo4j

An immutable provenance record linking any AI-generated artifact to its producing ModelCall, context sources, and reviewer. Created once; never mutated.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `provenanceId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `artifactType` | VARCHAR(128) | NOT NULL | NO | Type of the artifact produced (e.g. `BusinessCase`, `SemanticConcept`, `ADR`) | What was generated | — |
| `artifactId` | UUID | NOT NULL | NO | ID of the produced artifact | Which artifact | — |
| `modelCallRef` | UUID | NOT NULL | NO | FK → ModelCall.callId (in Postgres) | Which AI call produced this | — |
| `contextSourceIds` | UUID[] | NOT NULL | NO | IDs of ContextEntry records assembled for this generation | Context used | — |
| `reGraphQueryIds` | UUID[] | NOT NULL | NO | IDs of RE graph query results used | Graph evidence used | — |
| `reviewedBy` | VARCHAR(255) | NULL | NO | User identity; populated when a human reviewed the output | Human review record | — |
| `reviewedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

### 1.8 Domain: Control Plane — Governance

---

#### `BypassEvent` [DOMAIN EVENT] — Postgres

An immutable record of every override or control bypass, per FR-GOV-05. Postgres because this is an append-only operational audit log, not a graph traversal target.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `bypassId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `controlId` | VARCHAR(128) | NOT NULL | NO | Identifier of the control bypassed (e.g. `FR-GOV-04:missing-unit-test`) | Which control was overridden | — |
| `controlTier` | ENUM | NOT NULL | NO | Values: `blocking`, `advisory` | Whether a blocking or advisory control was bypassed | — |
| `actorId` | VARCHAR(255) | NOT NULL | NO | User identity (federated) | Who performed the bypass | — |
| `justification` | TEXT | NOT NULL | NO | Required non-empty | Stated reason | — |
| `riskLevel` | ENUM | NOT NULL | NO | Values: `critical`, `high`, `medium`, `low` | Risk classification of this bypass | — |
| `expiresAt` | TIMESTAMP WITH TZ | NOT NULL | NO | Time-boxed expiry; blocking controls require shorter expiry | Override expiry | ISO 8601 |
| `artifactRef` | VARCHAR(1024) | NULL | NO | Optional reference to the artifact or PR that triggered this bypass | Context | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | Immutable; event occurred at this time | ISO 8601 |

---

#### `Decision` [ENTITY] — Neo4j

An explicit, logged decision — from a grill escape, an ADR, or a governance override. The traceability anchor for choices made under uncertainty.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `decisionId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `projectId` | UUID | NOT NULL | NO | FK → Project.projectId | Project context | — |
| `decisionType` | ENUM | NOT NULL | NO | Values: `grill-escape`, `adr`, `governance-override`, `product-owner-approval` | Source of the decision | — |
| `decisionText` | TEXT | NOT NULL | NO | — | The decision as stated | — |
| `rationale` | TEXT | NOT NULL | NO | — | Why this decision was made | — |
| `ownerId` | VARCHAR(255) | NOT NULL | NO | User identity of the accountable decision-maker | Ownership | — |
| `sourceRef` | UUID | NULL | NO | FK to GrillTurn.turnId or ADR.adrId or BypassEvent.bypassId depending on decisionType | Provenance | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `GrillSession` [AGGREGATE ROOT] — Neo4j

A first-class adversarial questioning session (FR-GRILL-01). Contains an ordered graph of GrillTurns. Sessions are scoped to a project artifact (idea, spec, or architecture).

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `sessionId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `projectId` | UUID | NOT NULL | NO | FK → Project.projectId | Project context | — |
| `subjectType` | ENUM | NOT NULL | NO | Values: `idea`, `business-case`, `product-intent`, `spec`, `architecture`, `plan` | What is being grilled | — |
| `subjectId` | UUID | NOT NULL | NO | ID of the subject entity | Which specific artifact | — |
| `status` | ENUM | NOT NULL | NO | Values: `active`, `completed`, `abandoned` | Session state | — |
| `maxTurns` | INTEGER | NOT NULL | NO | Configurable per FR-GRILL-06; default from tenant config | Turn cap | — |
| `turnCount` | INTEGER | NOT NULL | NO | Current turn count | Progress tracking | — |
| `convergenceReached` | BOOLEAN | NOT NULL | NO | Default: false; set true when convergence condition fires | Convergence flag | — |
| `unresolvedFlags` | TEXT[] | NOT NULL | NO | Default: empty; populated when maxTurns reached without consensus | Unresolved issues for human decision | — |
| `panelPreset` | ENUM | NOT NULL | NO | Values: `lean-2-3`, `full-12-plus`, `trust-tiered`; Default: `lean-2-3`; records which DT panel depth was invoked per FR-IDE-02 lean-by-default | Panel depth audit trail | — |
| `studioCaseType` | ENUM | NOT NULL | NO | Values: `lightweight-alignment`, `greenfield-internal`, `full-four-pillar`; which ideation track was used per §8.1 | Ideation track audit trail | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |
| `completedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `GrillTurn` [ENTITY] — Neo4j

A single question-answer exchange within a GrillSession. Models the session as a directed tree (each turn may have a parent turn for follow-up branching).

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `turnId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `grillSessionId` | UUID | NOT NULL | NO | FK → GrillSession.sessionId | Parent session | — |
| `turnNumber` | INTEGER | NOT NULL | NO | Sequential within session | Order | — |
| `questionId` | UUID | NOT NULL | NO | Stable ID for the question (allows de-dup on resume) | Deduplication key | RFC 4122 |
| `question` | TEXT | NOT NULL | NO | — | The question asked | — |
| `recommendation` | TEXT | NOT NULL | NO | Agent's suggested answer with rationale per FR-GRILL-03 | Self-answer first pattern | — |
| `answer` | TEXT | NULL | NO | Null until the human responds | Human response | — |
| `answeredAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |
| `followUpOf` | UUID | NULL | NO | FK → GrillTurn.turnId; null for root questions | Parent turn for branching depth | — |
| `resolution` | ENUM | NULL | NO | Values: `null` (unanswered), `answered`, `escaped`; `escaped` requires a linked Decision | Turn resolution state | — |
| `decisionRef` | UUID | NULL | NO | FK → Decision.decisionId; required when resolution = escaped | Logged escape decision | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

### 1.9 Domain: Control Plane — Operational

---

#### `Session` [AGGREGATE ROOT] — Postgres

A user interaction session with the platform. Budget tracking at session level per FR-MOD-08.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `sessionId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `userId` | VARCHAR(255) | NOT NULL | NO | User identity (federated via SSO/SCIM per FR-MT-03) | Authenticated user | — |
| `projectId` | UUID | NULL | NO | FK → Project.projectId; null for tenant-level sessions | Project context | — |
| `startedAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | Session start | ISO 8601 |
| `endedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | Session end; null for active sessions | ISO 8601 |
| `budgetCap` | INTEGER | NOT NULL | NO | Maximum tokens allowed for this session; 0 = no cap | Per-session token budget per FR-MOD-08 | — |
| `totalTokensSpent` | INTEGER | NOT NULL | NO | Default: 0; incremented on each ModelCall completion | Cumulative token usage | — |
| `budgetState` | ENUM | NOT NULL | NO | Values: `active`, `warned` (>80%), `paused` (>95%, awaiting approval), `exhausted` (100%), `closed` | Budget enforcement state per FR-MOD-08 | — |

---

#### `WorkflowRun` [ENTITY] — Postgres

A single execution of a lifecycle phase or workflow step within a Session.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `runId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `sessionId` | UUID | NOT NULL | NO | FK → Session.sessionId | Parent session | — |
| `phaseId` | VARCHAR(128) | NOT NULL | NO | Phase identifier (e.g. `data-model`, `build`, `verify`) | Which lifecycle phase ran | — |
| `status` | ENUM | NOT NULL | NO | Values: `queued`, `running`, `completed`, `failed`, `cancelled` | Execution state | — |
| `startedAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |
| `completedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |
| `agentRole` | VARCHAR(128) | NOT NULL | NO | The AgentRole that executed this run | Agent attribution | — |

---

#### `ModelCall` [ENTITY] — Postgres

A single LLM inference call. Every AI-generated artifact carries a `modelCallRef` pointing here. Immutable — never modified after creation.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `callId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `runId` | UUID | NOT NULL | NO | FK → WorkflowRun.runId | Parent workflow run | — |
| `agentRole` | VARCHAR(128) | NOT NULL | NO | The AgentRole that issued this call | Agent attribution for cost chargeback | — |
| `provider` | VARCHAR(64) | NOT NULL | NO | e.g. `anthropic`, `openai`, `self-hosted` | Model provider | — |
| `model` | VARCHAR(128) | NOT NULL | NO | e.g. `claude-sonnet-4-6` | Model identifier | — |
| `pinnedModelVersion` | VARCHAR(255) | NOT NULL | NO | Resolved pinned version at call time per FR-MOD-07 | Version pinning for regression detection | — |
| `promptTemplateId` | UUID | NULL | NO | FK → PromptTemplate.templateId | Which template was used | — |
| `contextAssembly` | JSONB | NOT NULL | NO | `{tiersIncluded, tiersTruncated, totalContextTokens, truncationEvents[]}` | Context assembly record per FR-MOD-09 | — |
| `inputTokens` | INTEGER | NOT NULL | NO | — | Input token count | — |
| `outputTokens` | INTEGER | NOT NULL | NO | — | Output token count | — |
| `costUsd` | NUMERIC(12,6) | NOT NULL | NO | Computed from provider pricing | Cost attribution | — |
| `latencyMs` | INTEGER | NOT NULL | NO | End-to-end latency | Performance telemetry | — |
| `fallbackUsed` | BOOLEAN | NOT NULL | NO | Default: false | Whether fallback hierarchy was triggered per FR-MOD-10 | — |
| `fallbackReason` | TEXT | NULL | NO | Populated when fallbackUsed = true | Degradation reason | — |
| `panelPersonaIds` | UUID[] | NOT NULL | NO | Default: empty array; IDs of Persona records that participated in this call (multi-persona grill sessions only; single-agent calls leave this empty) | Persona participation audit for cost attribution and trust calibration | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601; immutable event timestamp | — | ISO 8601 |

---

#### `PromptTemplate` [AGGREGATE ROOT] — Postgres + Git

A versioned, certified prompt template. Body stored in Git; Postgres node carries metadata, version, and certification state.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `templateId` | UUID | NOT NULL | UNIQUE | Immutable across versions | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId; platform-global templates have a synthetic `GLOBAL` tenantId | Owner | — |
| `agentRole` | VARCHAR(128) | NOT NULL | NO | The agent role this template is for | Scoping | — |
| `version` | INTEGER | NOT NULL | NO | Monotonically increasing | Versioning | — |
| `gitPath` | VARCHAR(1024) | NOT NULL | NO | Repo-relative path to the template file in Git | Git is SoR for content | — |
| `status` | ENUM | NOT NULL | NO | Values: `draft`, `certified`, `deprecated` | Lifecycle | — |
| `certifiedBy` | VARCHAR(255) | NULL | NO | User identity | Named certifier | — |
| `certifiedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `AgentRole` [AGGREGATE ROOT] — Postgres

Defines the privilege scope and operational constraints for each agent type. Enforcement is at the API layer per FR-GOV-08. See Section 4 for the complete privilege matrix.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `roleId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId; platform-global roles have `GLOBAL` tenantId | Owner | — |
| `name` | VARCHAR(128) | NOT NULL | NO | Values: `OrchestratorAgent`, `GrillAgent`, `VerificationAgent`, `REIngestionAgent`, `BuildAgent`, `SecurityAgent`, `ModelRouter` | Role name | — |
| `allowedReadScopes` | TEXT[] | NOT NULL | NO | Enumerated read permissions; enforced by capability object at instantiation | Read privilege set | — |
| `allowedWriteScopes` | TEXT[] | NOT NULL | NO | Enumerated write permissions | Write privilege set | — |
| `allowedExecuteScopes` | TEXT[] | NOT NULL | NO | Enumerated execute permissions | Execute privilege set | — |
| `maxTokensPerCall` | INTEGER | NOT NULL | NO | Hard cap per single ModelCall | Cost guardrail | — |
| `contextPriorityStack` | JSONB | NOT NULL | NO | Ordered list per FR-MOD-09: `[{tier, source}]` | Context assembly order for truncation | — |
| `fallbackHierarchy` | JSONB | NOT NULL | NO | Per FR-MOD-10: `[{priority, provider, model, degradationMode}]` | Failover configuration | — |
| `pinnedModelVersion` | VARCHAR(255) | NULL | NO | Per FR-MOD-07; null = use provider default (not recommended) | Model version pinning | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `BudgetEvent` [DOMAIN EVENT] — Postgres

An immutable event recording budget threshold crossings or exhaustion per FR-MOD-08.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `eventId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `sessionId` | UUID | NOT NULL | NO | FK → Session.sessionId | Session context | — |
| `eventType` | ENUM | NOT NULL | NO | Values: `budget-warning-80`, `budget-paused-95`, `budget-exhausted-100` | Threshold event type per FR-MOD-08 | — |
| `tokensAtEvent` | INTEGER | NOT NULL | NO | Token count when event fired | Evidence | — |
| `approvedBy` | VARCHAR(255) | NULL | NO | User identity; required when eventType = budget-paused-95 and human approved continuation | Approval record | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

### 1.10 Domain: Security

---

#### `Vulnerability` (CVE) [AGGREGATE ROOT] — Neo4j

A security vulnerability affecting a CodeNode or dependency. Connected to the RE graph so the platform can locate impact precisely.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `vulnId` | UUID | NOT NULL | UNIQUE | Immutable | Stable internal identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `cveId` | VARCHAR(32) | NOT NULL | NO | Pattern: `CVE-YYYY-NNNNN` | CVE identifier | CVE/NVD |
| `severity` | ENUM | NOT NULL | NO | Values: `critical`, `high`, `medium`, `low`; mapped from CVSS v3 base score | Severity classification | CVSS 3.1 |
| `cvssScore` | NUMERIC(4,1) | NULL | NO | Range: 0.0–10.0 | CVSS base score | CVSS 3.1 |
| `affectedPackage` | VARCHAR(255) | NOT NULL | NO | Package name | Affected library | — |
| `affectedVersionRange` | VARCHAR(128) | NOT NULL | NO | Semver range | Vulnerable versions | SemVer 2.0 |
| `fixedInVersion` | VARCHAR(64) | NULL | NO | First non-vulnerable version | Remediation target | SemVer 2.0 |
| `status` | ENUM | NOT NULL | NO | Values: `open`, `remediation-in-progress`, `remediated`, `accepted-risk`, `false-positive` | Remediation state | — |
| `remediationSlaDate` | DATE | NOT NULL | NO | Computed from severity × SLA config (e.g. Critical < 72h) | SLA deadline | ISO 8601 |
| `discoveredAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | When the platform detected this | ISO 8601 |

---

#### `RemediationEvent` [DOMAIN EVENT] — Neo4j

Records a remediation attempt for a Vulnerability — generated fix, PR raised, SAST/SCA result, and outcome.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `remediationId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `vulnId` | UUID | NOT NULL | NO | FK → Vulnerability.vulnId | Which vulnerability is being remediated | — |
| `attemptNumber` | INTEGER | NOT NULL | NO | Monotonically increasing per vulnerability | Retry tracking | — |
| `strategy` | TEXT | NOT NULL | NO | Description of the fix strategy used | What was attempted | — |
| `prUrl` | VARCHAR(1024) | NULL | NO | GitHub PR URL; null if PR creation failed | The raised PR | — |
| `sastPassed` | BOOLEAN | NULL | NO | Null until SAST run completes | SAST gate result per FR-SEC-04 | — |
| `scaPassed` | BOOLEAN | NULL | NO | Null until SCA run completes | SCA gate result per FR-SEC-04 | — |
| `outcome` | ENUM | NOT NULL | NO | Values: `pending`, `pr-raised`, `merged`, `rejected`, `abandoned`; `rejected` when a new vuln is introduced per FR-SEC-04 | Final outcome | — |
| `modelCallRef` | UUID | NOT NULL | NO | FK → ModelCall.callId | AI generation provenance | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

### 1.11 Domain: Measurement

---

#### `Metric` [AGGREGATE ROOT] — Neo4j

A defined metric tracked by the platform — lifecycle, DORA, or business KPI.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `metricId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `name` | VARCHAR(255) | NOT NULL | NO | — | Metric name | — |
| `category` | ENUM | NOT NULL | NO | Values: `dora`, `lifecycle`, `alignment`, `security`, `cost`, `business-kpi` | Classification | — |
| `unit` | VARCHAR(64) | NOT NULL | NO | e.g. `ms`, `percent`, `count`, `usd` | Measurement unit | — |
| `description` | TEXT | NOT NULL | NO | — | What this metric measures | — |
| `tracesTo` | UUID[] | NOT NULL | NO | IDs of Requirements, Features, or ProductIntents this metric is intended to measure | Outcome linkage | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `MetricSample` [DOMAIN EVENT] — Postgres

A single time-series data point for a Metric. Postgres for efficient time-series querying; never modified after creation.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `sampleId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `metricId` | UUID | NOT NULL | NO | FK → Metric.metricId | Which metric | — |
| `value` | NUMERIC(20,6) | NOT NULL | NO | — | Measured value | — |
| `sampledAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | When this value was observed | ISO 8601 |
| `source` | VARCHAR(255) | NOT NULL | NO | e.g. `github-actions`, `datadog`, `keel-internal` | Origin of the measurement | — |

---

## 2. Relationship & Cardinality Table

The following table covers every significant relationship, including all PRD §16 relationships and relationships introduced by new entities.

| Entity A | Relationship | Entity B | Cardinality | Storage | Constraint Notes |
|---|---|---|---|---|---|
| Tenant | OWNS | Application | 1:N | Neo4j edge | An Application belongs to exactly one Tenant |
| Tenant | OWNS | Team | 1:N | Neo4j edge | A Team belongs to exactly one Tenant |
| Application | CONTAINS | Project | 1:N | Neo4j edge | A Project belongs to exactly one Application |
| Project | RUN_BY | Team | N:N | Neo4j edge | A Team may run multiple Projects; a Project may have multiple Teams |
| Idea | BELONGS_TO | Project | N:1 | Neo4j edge | An Idea belongs to exactly one Project |
| Idea | PRODUCED | BusinessCase | 1:1 | Neo4j edge | One Idea produces one current BusinessCase (multiple versions are retained) |
| BusinessCase | INFORMS | ProductIntent | N:1 | Neo4j edge | A BusinessCase informs the first version of a ProductIntent |
| ProductIntent | DEFINES | Product | 1:1 | Neo4j edge | One ProductIntent defines one Product (a Product may have multiple intent versions over time) |
| Product | HAS | Feature | 1:N | Neo4j edge | A Product has many Features; a Feature belongs to one Product |
| Feature | IMPLEMENTS | Requirement | 1:N | Neo4j edge | A Feature has many Requirements; a Requirement belongs to one Feature |
| Feature | GOVERNS | BusinessRule | 1:N | Neo4j edge | A Feature may have many Business Rules |
| Requirement | TRACES_UP_TO | ProductIntent | N:1 | Neo4j edge | A REQ traces to exactly one ProductIntent version; absence is an advisory flag; a ProductIntent may have many REQs |
| BusinessRule | TRACES_UP_TO | ProductIntent | N:1 | Neo4j edge | A BR traces to exactly one ProductIntent version |
| Requirement | HAS | AcceptanceCriterion | 1:N | Neo4j edge | A Requirement has many ACs; an AC belongs to one Requirement |
| Product | HAS | NFR | 1:N | Neo4j edge | A Product scopes many NFRs |
| WorkItem | MIRRORS | Requirement | N:N | Neo4j edge | A WorkItem may mirror multiple Requirements (e.g. a Jira epic covers multiple REQs); a Requirement may have one mirror WorkItem |
| WorkItem | MIRRORS | Feature | N:N | Neo4j edge | As above for Features |
| WorkItem | HAS | SyncPolicy | N:1 | Postgres FK | WorkItem.syncPolicyId → SyncPolicy.policyId |
| Requirement | COVERED_BY | AcceptanceCriterion | 1:N | Neo4j edge | — |
| Requirement | VERIFIED_BY | Test (TC) | N:N | Neo4j edge | Many tests may cover a Requirement; a Test may cover multiple Requirements |
| NFR | VERIFIED_BY | Test (TC) | N:N | Neo4j edge | — |
| ArchitectureState | PRECEDES | ArchitectureState | N:N | Neo4j edge | Directed: current → transitional-1 → … → target; multiple transitional states possible |
| ArchitectureState | CONTAINS | ArchitectureElement | 1:N | Neo4j edge | An element may appear in multiple states (it transitions through the path) |
| ArchitectureElement | DERIVED_FROM | ADR | N:N | Neo4j edge | An element may be derived from multiple ADRs; an ADR may justify multiple elements |
| ADR | SUPERSEDES | ADR | 1:N | Neo4j edge | An ADR may supersede one previous ADR; ADR.supersededById FK |
| Requirement | JUSTIFIED_BY | ADR | N:N | Neo4j edge | — |
| L1_CodeNode | CALLS | L1_CodeNode | N:N | Neo4j relationship (L1 namespace) | Directed; one CodeNode may call many others |
| L1_CodeNode | DEPENDS_ON | L1_CodeNode | N:N | Neo4j relationship (L1 namespace) | Directed module/file-level dependency |
| L1_CodeNode | IMPLEMENTS | L1_CodeNode | N:N | Neo4j relationship (L1 namespace) | e.g. class → interface |
| L1_CodeNode | EXPOSES | L1_CodeNode | N:N | Neo4j relationship (L1 namespace) | Module exposes symbol |
| L1_CodeNode | READS | L1_CodeNode | N:N | Neo4j relationship (L1 namespace) | Data access reads |
| L1_CodeNode | WRITES | L1_CodeNode | N:N | Neo4j relationship (L1 namespace) | Data access writes |
| L1_CodeNode | BELONGS_TO | Application | N:1 | Neo4j edge | A CodeNode belongs to exactly one Application; shared libraries are a separate Application node |
| L2_SemanticConcept | EXPLAINS | L1_CodeNode | N:N | Neo4j edge (cross-layer, typed) | A SemanticConcept may explain many CodeNodes; via EvidenceEdge |
| L2_SemanticConcept | CONTRADICTS | Requirement | N:N | Neo4j edge | Discovered conflict between inferred rule and certified requirement |
| L2_SemanticConcept | GROUNDED_BY | L2_EvidenceItem | N:N | Neo4j relationship (EvidenceEdge) | A concept is grounded by multiple evidence items |
| L2_EvidenceItem | CITES | L1_CodeNode | N:N | Neo4j edge | Evidence items cite specific code nodes |
| L2_ConflictEvent | LINKS | L2_SemanticConcept | N:1 | Neo4j edge | A conflict event is linked to one concept |
| L2_ConflictEvent | CONFLICTS_WITH | L1_CodeNode | N:1 | Neo4j edge | A conflict event identifies the L1 fact causing the conflict |
| ContextEntry | SCOPED_TO | Application | N:N | Neo4j edge | Application-scope context entries; enforced by scopeRefId |
| ContextEntry | SCOPED_TO | Project | N:N | Neo4j edge | Project-scope context entries |
| ContextEntry | SCOPED_TO | Team | N:N | Neo4j edge | Team-scope context entries |
| ContextEntry | CONFLICTS_WITH | ContextEntry | N:N | Neo4j edge | Same-tier certified conflict per FR-CTX-08; conflictedWith[] array |
| Standard | APPLIES_TO | Application | N:N | Neo4j edge | Standards scoped below Enterprise apply to specific Applications |
| ApprovedLibrary | REGISTERED_IN | Standard | N:1 | Neo4j edge | An ApprovedLibrary may reference a governing Standard |
| Vulnerability | AFFECTS | L1_CodeNode | N:N | Neo4j edge | A CVE may affect multiple CodeNodes via their dependencies |
| RemediationEvent | REMEDIATES | Vulnerability | N:1 | Neo4j edge | Multiple remediation attempts per vulnerability; N:1 |
| Provenance | PRODUCED_BY | ModelCall | N:1 | Postgres FK (cross-store ref) | A Provenance record references the ModelCall that produced the artifact |
| Session | CONTAINS | WorkflowRun | 1:N | Postgres FK | A Session has many WorkflowRuns |
| WorkflowRun | CONTAINS | ModelCall | 1:N | Postgres FK | A WorkflowRun has many ModelCalls |
| GrillSession | CONTAINS | GrillTurn | 1:N | Neo4j edge | A session has many turns |
| GrillTurn | FOLLOW_UP_OF | GrillTurn | N:1 | Neo4j edge | A follow-up turn references a parent turn; null for root questions |
| GrillTurn | PRODUCED | Decision | 1:1 | Neo4j edge | An escaped turn produces exactly one Decision |
| GrillSession | INTERROGATES | Idea | N:1 | Neo4j edge | Optional depending on subjectType |
| GrillSession | INTERROGATES | ProductIntent | N:1 | Neo4j edge | Optional depending on subjectType |
| Metric | MEASURES | Feature | N:N | Neo4j edge | A metric may measure multiple features; feedback loop |
| Metric | MEASURES | Requirement | N:N | Neo4j edge | A metric may measure specific requirements |
| MetricSample | SAMPLES | Metric | N:1 | Postgres FK | Many samples per metric |
| BypassEvent | OVERRIDES | Decision | N:N | Postgres (no FK — cross-store) | Reference by ID; bypass events may reference governance decisions |
| Team | OWNS | ContextEntry | 1:N | Neo4j edge | For team-scoped context |
| ProductIntent | PREVIOUS_VERSION | ProductIntent | 1:1 | Neo4j edge | Immutable-by-version chain |

---

## 3. CodeNode Schema (Detailed)

`CodeNode` is the fundamental unit of the Layer-1 deterministic knowledge graph. It stores the **normalised** representation of a code symbol — not raw LSP or Tree-sitter output. The graph writer service (in the `git-webhook → LSP → Tree-sitter → delta → Neo4j` pipeline) is responsible for normalisation before any write.

Neo4j label: `:L1_CodeNode`

### 3.1 Core Fields (All Languages)

| field_name | TYPE | NULL? | UNIQUE? | Indexed? | Constraints | Business Meaning |
|---|---|---|---|---|---|---|
| `nodeId` | UUID | NOT NULL | UNIQUE | YES | Immutable; generated at first ingestion | Stable node identifier; survives renames within the same file |
| `tenantId` | UUID | NOT NULL | NO | YES | FK → Tenant.tenantId | Owner tenant |
| `appId` | UUID | NOT NULL | NO | YES | FK → Application.appId | Source application |
| `filePath` | VARCHAR(2048) | NOT NULL | NO | YES | Repo-relative path, e.g. `src/api/orders.ts` | Path relative to repo root; used for IDE deep-links and freshness tracking |
| `language` | ENUM | NOT NULL | NO | YES | Values: `typescript`, `javascript`, `python`, `java`, `go`, `csharp`, `ruby`, `rust`, `kotlin`, `swift`, `php`, `scala`, `c`, `cpp` | Language of this node |
| `languageTier` | INTEGER | NOT NULL | NO | YES | Values: 1, 2, 3, 4 per FR-RE-14; surfaced on code map per file | Support tier for degradation surfacing |
| `lspSymbolKind` | ENUM | NOT NULL | NO | NO | Values: `file`, `module`, `namespace`, `class`, `method`, `function`, `variable`, `property`, `enum`, `interface`, `typeAlias`, `constant` | Normalised from LSP SymbolKind; not the raw integer |
| `treeSitterType` | VARCHAR(128) | NOT NULL | NO | NO | Raw Tree-sitter node type, e.g. `function_definition`, `class_declaration` | Fine-grained AST type; stored for auditability of the normalisation |
| `name` | VARCHAR(512) | NOT NULL | NO | YES | Simple name: `calculateTax` | Short identifier |
| `qualifiedName` | VARCHAR(2048) | NOT NULL | NO | YES | Fully-qualified: `com.example.billing.TaxService.calculateTax` or `src/billing/tax.py::TaxService.calculate_tax` | Global unique name within the application |
| `startLine` | INTEGER | NOT NULL | NO | NO | 1-based | Start line within the file |
| `endLine` | INTEGER | NOT NULL | NO | NO | 1-based; >= startLine | End line within the file |
| `signature` | TEXT | NULL | NO | NO | Normalised function/method signature excluding body; null for file/module nodes | Public surface of the symbol |
| `docComment` | TEXT | NULL | NO | NO | Extracted doc comment (JSDoc, docstring, etc.) stripped of formatting markup | Documentation as structured text |
| `isExported` | BOOLEAN | NOT NULL | NO | NO | Default: false | Whether the symbol is exported from its module |
| `isPublic` | BOOLEAN | NOT NULL | NO | NO | Default: false | Whether the symbol has public visibility (class members etc.) |
| `complexity` | INTEGER | NULL | NO | NO | Cyclomatic complexity; null for file/module/interface nodes | Code quality signal |
| `lastIngested` | TIMESTAMP WITH TZ | NOT NULL | NO | NO | ISO 8601; updated on each re-parse | Freshness tracking |
| `ingestRunId` | UUID | NOT NULL | NO | NO | Identifies which ingestion run last wrote this node | Batch provenance |

### 3.2 TypeScript-Specific Fields

Present on TypeScript and JavaScript CodeNodes. All NULL for other languages.

| field_name | TYPE | NULL? | Constraints | Business Meaning |
|---|---|---|---|---|
| `isAmbient` | BOOLEAN | NULL | NULL for non-TS/JS nodes | Whether this is an ambient declaration (`.d.ts` or `declare` keyword); important for barrel files and re-exports |
| `moduleSystem` | ENUM | NULL | Values: `esm`, `cjs`, `umd`; NULL for non-module nodes (e.g. a function within a file) | ES module vs CommonJS vs UMD; inferred from `import`/`require` usage and `package.json` `type` field |
| `isBarrelFile` | BOOLEAN | NULL | NULL for non-file nodes; true when the file's primary purpose is re-exporting | Identifies index/barrel files that aggregate exports |
| `reExports` | TEXT[] | NULL | Array of exported symbol names from re-export statements | Tracks re-export chains for dependency analysis |

### 3.3 Python-Specific Fields

Present on Python CodeNodes. All NULL for other languages.

| field_name | TYPE | NULL? | Constraints | Business Meaning |
|---|---|---|---|---|
| `decorators` | TEXT[] | NULL | Array of decorator names, e.g. `["@app.route", "@login_required"]` | Decorators change runtime behaviour; critical for FastAPI/Flask route discovery |
| `isAsync` | BOOLEAN | NULL | NULL for non-function nodes | Whether this is an async function or method |
| `moduleFile` | BOOLEAN | NULL | NULL for non-file nodes; true when the file is `__init__.py` | `__init__.py` files define package boundaries and public APIs |
| `pythonPackage` | VARCHAR(512) | NULL | Dot-separated package path, e.g. `keel.api.routes` | Package namespace for qualified name construction |

### 3.4 Index Strategy

| Index Name | Fields | Type | Rationale |
|---|---|---|---|
| `idx_codenode_tenant_app` | `(tenantId, appId)` | Composite | Primary partition for all graph queries |
| `idx_codenode_filepath` | `(appId, filePath)` | Composite | Incremental ingestion: find all nodes in a changed file |
| `idx_codenode_qualified` | `(appId, qualifiedName)` | Unique composite | Symbol lookup by fully-qualified name |
| `idx_codenode_language_tier` | `(appId, language, languageTier)` | Composite | Code map tier surfacing |
| `idx_codenode_ingest_run` | `ingestRunId` | Single | Batch cleanup and rollback |

### 3.5 Normalisation Invariants

1. `treeSitterType` stores the raw Tree-sitter node type string exactly as returned by the parser — this is the only field that retains the raw tool output, and it exists solely for auditability of the normalisation mapping.
2. `lspSymbolKind` is always the normalised enum value, never the raw LSP integer.
3. `signature` is normalised: parameter names are retained but default values, comments, and whitespace are standardised. The signature is suitable for semantic comparison across versions.
4. No raw LSP response JSON, no raw Tree-sitter AST JSON, and no raw LSP diagnostic output is stored on this node or any associated node.

---

## 4. AgentRole Privilege Matrix

Defines the complete privilege set per agent role per resource scope. Enforcement is at the API layer: every write operation validates the calling agent's role before execution. Agents are instantiated with a capability object that structurally cannot issue out-of-scope calls. A privilege violation is a `CRITICAL` audit event. This matrix is version-controlled in Git and reviewed on any change by the platform governance forum.

Permission symbols: **A** = Allowed | **D** = Denied | **S** = Scoped (scope described in parentheses)

| Resource Scope | OrchestratorAgent | GrillAgent | VerificationAgent | REIngestionAgent | BuildAgent | SecurityAgent | ModelRouter |
|---|---|---|---|---|---|---|---|
| **Neo4j graph — read** | **A** | **S** (intent plane + session graph only) | **S** (read-only across all L1/L2/intent/arch; no operational entities) | **S** (L1 CodeNode and CodeEdge only) | **S** (L1 read + certified ContextEntry + AaC read; no L2 write) | **S** (L1 CodeNode, Vulnerability, RemediationEvent) | **D** |
| **Neo4j graph — write** | **S** (provenance edges, WorkflowRun status edges, advisory drift nodes only; no entity creation) | **S** (GrillSession, GrillTurn, Decision write within own session) | **D** (verification agent has no write access — enforced structurally) | **S** (L1_CodeNode, CodeEdge create/update; L2_SemanticConcept create; EvidenceEdge, EvidenceItem create; ConflictEvent create — no certified ContextEntry write, no intent plane write) | **S** (no graph writes; code artifacts go to Git only) | **S** (Vulnerability create/update; RemediationEvent create — no intent plane, no CodeNode modification) | **D** |
| **ContextLibrary — read** | **A** | **S** (certified entries only; scoped to project) | **A** | **S** (read certified entries for grounding only) | **A** | **S** (approved library entries and security-relevant standards only) | **A** |
| **ContextLibrary — write** | **D** | **D** | **D** | **D** | **D** | **D** | **D** (all context writes require a human-authenticated action; no agent may write to the context library directly) |
| **StandardsRegistry — read** | **A** | **A** | **A** | **S** (read language-tier standards and anti-duplication registry) | **A** | **A** | **A** |
| **StandardsRegistry — write** | **D** | **D** | **D** | **D** | **D** | **D** | **D** (standard certification requires human action) |
| **AaC — read** | **A** | **S** (read current and target state for context) | **A** | **D** | **A** | **S** (read current-state component list for impact scoping) | **D** |
| **AaC — write** | **D** | **D** | **D** | **D** | **D** | **D** | **D** (AaC writes are human-gated; architects commit AaC YAML to Git) |
| **Session — create** | **A** | **D** | **D** | **D** | **D** | **D** | **A** (the router creates/validates session context on each call) |
| **ModelCall — dispatch** | **A** | **A** | **A** | **S** (only for L2 LLM synthesis calls during ingestion; not for code generation) | **A** | **A** | **A** (the router is the sole dispatch mechanism; other agents request via the router) |
| **PRCreate** | **S** (orchestrator may trigger a PR creation workflow, but the actual PR is created by SecurityAgent or BuildAgent on its behalf) | **D** | **D** | **D** | **A** (raises PRs for generated code; SAST/SCA must pass first) | **A** (raises CVE fix PRs; SAST/SCA must pass; human review mandatory before merge per FR-SEC-04) | **D** |
| **FileSystemRead** | **S** (may read project config files and Git metadata; no source code direct read — all code access via RE graph) | **D** | **D** | **A** (reads source files for parsing; this is the RE engine's primary function) | **A** (reads source files to produce code changes) | **A** (reads source files for SAST scanning) | **D** |
| **FileSystemWrite** | **D** | **D** | **D** | **D** | **S** (writes only to Git-tracked files via a staging area; never direct filesystem mutation outside a Git worktree; changes are proposed, not committed) | **S** (writes only generated fix code to a temporary worktree; never commits directly; raises PR) | **D** |

**Additional privilege notes:**
- `VerificationAgent` has no write access anywhere — this is the structural independence guarantee (FR-VER-01). It reads broadly to verify but cannot influence the artifacts it is reviewing.
- `ContextLibrary — write` is denied to all agents. Context entries are created and certified by humans via the platform UI. Agents retrieve context but never write it.
- `AaC — write` is denied to all agents. The AaC is a human-governed artifact committed to Git by architects.
- `StandardsRegistry — write` is denied to all agents. Standards require human certification.
- `ModelRouter` does not read the Neo4j graph — it operates on the assembled prompt context passed to it by the calling agent's context assembly step.

---

## 5. SyncPolicy Entity Design

### 5.1 SyncPolicy Schema — Postgres

`SyncPolicy` is an operational configuration entity. It lives in Postgres (not Neo4j) because it governs the sync behaviour of the integration layer, not a domain concept in the knowledge graph.

`SyncPolicy` is an **[AGGREGATE ROOT]**.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning |
|---|---|---|---|---|---|
| `policyId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant |
| `connectorType` | ENUM | NOT NULL | NO | Values: `jira`, `ado`, `linear`; Phase 1 = `jira` only | Which ticket system this policy governs |
| `name` | VARCHAR(255) | NOT NULL | NO | Human-readable name | Descriptive policy name |
| `isDefault` | BOOLEAN | NOT NULL | NO | Default: false; one policy per tenant+connectorType may be marked default | Applied to WorkItems without explicit policy assignment |
| `syncWindowMinutes` | INTEGER | NOT NULL | NO | Default: 5; defines the conflict detection window per FR-INT-05 | How close two timestamps must be to constitute a conflict |
| `fieldPolicies` | JSONB | NOT NULL | NO | Array of FieldPolicy objects (schema below) | Per-field ownership rules |
| `conflictInboxEnabled` | BOOLEAN | NOT NULL | NO | Default: true | Whether unresolved conflicts surface in the UI conflict inbox |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — |
| `updatedAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | Last modification |

### 5.2 FieldPolicy Structure (JSONB element within `fieldPolicies`)

Each element in the `fieldPolicies` array:

```
{
  "field": string,           // The field name, e.g. "reqId", "title", "assignee"
  "keelFieldPath": string,   // Dot-path in Keel's data model, e.g. "Requirement.reqCode"
  "externalFieldPath": string, // Field name in the external system, e.g. "key" (Jira)
  "owner": "keel-wins" | "ticket-wins" | "human-required",
  "keel-wins rationale": string | null,  // Why Keel owns this field
  "syncDirection": "keel-to-ticket" | "ticket-to-keel" | "bidirectional"
}
```

### 5.3 Default Jira SyncPolicy (Phase 1)

Per resolved decision Q8: Jira first; Keel-wins on REQ fields.

```json
{
  "connectorType": "jira",
  "name": "Default Jira Policy",
  "syncWindowMinutes": 5,
  "fieldPolicies": [
    {
      "field": "reqCode",
      "keelFieldPath": "Requirement.reqCode",
      "externalFieldPath": "key",
      "owner": "keel-wins",
      "keel-wins rationale": "REQ-IDs are Keel's primary identifiers; Jira key is mirrored as externalId",
      "syncDirection": "keel-to-ticket"
    },
    {
      "field": "traceLinks",
      "keelFieldPath": "Provenance.artifactId",
      "externalFieldPath": "issuelinks",
      "owner": "keel-wins",
      "keel-wins rationale": "Traceability is Keel's core capability",
      "syncDirection": "keel-to-ticket"
    },
    {
      "field": "acceptanceCriteria",
      "keelFieldPath": "AcceptanceCriterion.given/when/then",
      "externalFieldPath": "description (AC section)",
      "owner": "keel-wins",
      "keel-wins rationale": "ACs are formal certified artifacts in Keel",
      "syncDirection": "keel-to-ticket"
    },
    {
      "field": "assignee",
      "keelFieldPath": null,
      "externalFieldPath": "assignee",
      "owner": "ticket-wins",
      "keel-wins rationale": null,
      "syncDirection": "ticket-to-keel"
    },
    {
      "field": "sprint",
      "keelFieldPath": null,
      "externalFieldPath": "sprint",
      "owner": "ticket-wins",
      "keel-wins rationale": null,
      "syncDirection": "ticket-to-keel"
    },
    {
      "field": "priority",
      "keelFieldPath": null,
      "externalFieldPath": "priority",
      "owner": "ticket-wins",
      "keel-wins rationale": null,
      "syncDirection": "ticket-to-keel"
    },
    {
      "field": "title",
      "keelFieldPath": "Requirement.title",
      "externalFieldPath": "summary",
      "owner": "human-required",
      "keel-wins rationale": null,
      "syncDirection": "bidirectional"
    },
    {
      "field": "description",
      "keelFieldPath": "Requirement.description",
      "externalFieldPath": "description",
      "owner": "human-required",
      "keel-wins rationale": null,
      "syncDirection": "bidirectional"
    }
  ]
}
```

### 5.4 WorkItem ↔ Jira Mapping

The `externalId` field on `WorkItem` stores the Jira issue key (e.g. `KEEL-123`). This is the external system's SoR identifier for work. Keel's `reqCode` (e.g. `REQ-PAYMENT-001`) is the internal SoR identifier for the requirement artifact. The two are linked via the `WorkItem MIRRORS Requirement` relationship in Neo4j.

Conflict detection: when a sync run detects that the same field has been updated in both Jira and Keel within `syncWindowMinutes` of each other (by last-write timestamp), the `WorkItem.syncState` transitions to `conflict` and `syncConflictFields` is populated. The next sync for that work item is blocked until resolved. Other work items sync normally.

The `TicketConnector` interface is a service-layer abstraction — not a Neo4j node. Phase 1 implements `JiraTicketConnector`; Phase 2 adds `ADOTicketConnector` and `LinearTicketConnector`. The interface abstracts: `createWorkItem`, `updateWorkItem`, `getWorkItem`, `listChangedSince(timestamp)`, `mapToWorkItem(externalPayload)`.

---

## 6. Key Design Decisions & ADR Stubs

### ADR-DM-001: Separate Neo4j Database per Tenant

**Decision:** Use one Neo4j database per tenant within a shared Neo4j 5.x cluster (multi-database feature). Tenant isolation is enforced at connection time by selecting the correct database, not at query time by filtering on `tenantId`.

**Context:** FR-MT-02 requires hard tenant isolation. Options were: (a) separate Neo4j cluster per tenant — maximum isolation, operationally expensive; (b) single Neo4j database with `tenantId` property-based row-level security — cheapest, weakest isolation, query-time vulnerability; (c) separate database per tenant in a shared cluster — structural isolation without per-cluster cost. The gap analysis (G-DA-01) flagged this as a blocker.

**Rationale:** Option (c) provides cryptographic isolation (separate database keys at rest), supports per-tenant backup/restore, allows per-tenant schema evolution, and is operationally manageable via Neo4j's multi-database administration API. `tenantId` is still present on every node as a defensive secondary index but is not the primary isolation mechanism. Phase 1 uses this model. Phase 2 upgrades regulated tenants to a split-plane VPC topology.

**Consequences:** Control plane must maintain a tenant→database routing table. Connection pooling must be tenant-aware. Schema migrations must be applied across all tenant databases. Backup tooling must support per-database restore.

---

### ADR-DM-002: Postgres for Operational Entities vs. Neo4j for Everything

**Decision:** Session, WorkflowRun, ModelCall, PromptTemplate, AgentRole, SyncPolicy, BudgetEvent, MetricSample, and BypassEvent live in Postgres. All domain graph entities live in Neo4j.

**Context:** Neo4j is optimised for graph traversal and relationship queries. Operational entities (sessions, model calls, audit logs, time-series metrics) are accessed with tabular, indexed queries — range scans by timestamp, aggregations by tenant, point lookups by ID. Using Neo4j for these would require Cypher for workloads that relational SQL handles more efficiently and cheaply.

**Rationale:** Keep each storage technology to what it does best: Neo4j for the knowledge graph (where relationships are first-class), Postgres for operational and audit tables (where indexing, aggregation, and time-series queries dominate). Cross-store references are by UUID — no FK constraint enforcement across stores; eventual consistency is acceptable for provenance references. No entity appears in both stores.

**Consequences:** The platform needs connection management for two storage technologies. Cross-store joins must be done in application code (not at the DB layer). Provenance queries that span both stores require a service-layer join. This is acceptable because the platform already uses multiple storage technologies (Neo4j + Postgres + pgvector + Git).

---

### ADR-DM-003: Two-Layer Graph Separation for L1 and L2

**Decision:** Deterministic syntactic facts (Layer 1) and evidential semantic hypotheses (Layer 2) are stored in strictly separated Neo4j label namespaces (`L1_*` and `L2_*`). No entity shares a label with an entity from the other layer. The layers connect only via typed `EvidenceEdge` relationships that carry provenance metadata.

**Context:** The PRD's foundational premise (§7.2): "the semantic gap is real and not fully closable." Conflating facts with hypotheses would allow confident-looking claims to be made about inferred behaviour that is not structurally proven. The gap analysis (G-RE-05) identified the need for a `ConflictEvent` when L1 and L2 disagree.

**Rationale:** Structural separation makes it impossible for an agent or query to accidentally treat a hypothesis as a fact — the label namespace forces the distinction at the schema level. L1 is always authoritative when it contradicts L2. L2 hypotheses carry explicit `certificationState` values that agents must respect (FR-EXE-04a). The `ConflictEvent` entity explicitly models the case where L2 asserts something L1 structurally disproves.

**Consequences:** Graph traversal queries that span L1 and L2 must cross the layer boundary explicitly via `EvidenceEdge`. Reporting and visualisation must render L1 and L2 nodes distinctly. Re-ingestion of L1 data must trigger staleness recalculation of dependent L2 hypotheses (FR-RE-17).

---

### ADR-DM-004: UUID Stable IDs for All Entities

**Decision:** Every entity uses a UUID (RFC 4122) as its primary stable identifier. Human-readable identifiers (`slug`, `reqCode`, `adrCode`) are separate mutable fields. Renames update the human-readable field only.

**Context:** Traceability chains (idea → REQ → ADR → code → test → metric) must survive renames of components, requirements, and architectural elements. The gap analysis (G-DA-05) flagged that semantic keys break silently on rename. The AaC in particular is prone to component renames during architecture evolution.

**Rationale:** UUIDs are immutable, globally unique, and require no coordination to generate. Human-readable codes (REQ-ID, BR-ID, ADR-NNNN) are generated once and also treated as immutable — they are never recycled. The UUID is the machine-facing identifier in all APIs and relationship edges; the human-readable code is the display identifier in UIs and Git artifacts.

**Consequences:** All API responses and graph relationships use UUIDs. Applications that display human-readable identifiers must join to the entity to get the current slug. Logging and debugging require a UUID-to-name lookup. This is the standard pattern for any system requiring rename safety.

---

### ADR-DM-005: Git as Artifact Source of Record vs. Database

**Decision:** Substantive artifact content (PRDs, ADRs, ProductIntent YAML, AaC YAML, PromptTemplates, BusinessCase documents, test case specs) is stored in Git. Database nodes (Neo4j or Postgres) carry metadata, lifecycle state, and relationships — not the full artifact body.

**Context:** NFR-12 and PRD Principle 9: "Git is the system of record." Git provides versioning, immutability (via commit history), code-review workflows (PRs), cryptographic provenance (commit signing), and auditability — properties that databases approximate with significant additional engineering. Artifacts that live only in the database have no audit trail visible to engineers and cannot be reviewed via PR.

**Rationale:** Storing artifact content in Git means every change is a commit — reviewable, diffable, reversible, and signed. The database node carries the `gitPath` (repo-relative path) and version metadata so agents can retrieve the content without hard-coding file paths. Certification and lifecycle state live in the database because they require querying and filtering — Git is not a query engine.

**Consequences:** Artifact retrieval requires a Git read operation (via the platform's Git service layer) in addition to a database metadata query. Concurrent edits to the same artifact file require Git conflict resolution. The platform must manage Git access tokens and repo authentication as a dependency. Artifact content cannot be full-text searched via SQL — semantic search uses the pgvector index populated at ingestion time.

---

## 7. Open Questions / Deferred Decisions

The following cannot be fully resolved in the data-model phase and must be carried forward to the tech-arch phase or later.

### DM-OQ-01 — Test entity schema (deferred to tech-arch)

The `Test (TC)` entity is referenced throughout the data model (covering Requirements, NFRs, endpoints, ADRs; verifying SemanticConcepts via back-translation). Its full schema — TestCase aggregate, TestRun, TestResult, coverage linkage to TC-IDs — is complex enough to require its own entity design session. Placeholder: `Test` is a Neo4j entity with `tcId: UUID`, `tenantId`, `type` (unit | integration | contract | e2e | performance | security | characterisation), and `coveredArtifacts: UUID[]`. Full schema deferred to tech-arch.

### DM-OQ-02 — Persona entity schema (deferred to tech-arch)

`Persona` (digital-twin/reviewer agents in the ideation studio) appears in PRD §8.1 and §8.2 but has no schema in §16. The data model does not attempt to fully define the Persona entity because its schema depends on the agent orchestration model being designed in tech-arch. Placeholder: `Persona` is a Neo4j entity with `personaId`, `tenantId`, `name`, `type` (founder | investor | customer | domain-expert | economist), `configBody: JSONB`, `certifiedBy`, `status`.

### DM-OQ-03 — Taint propagation implementation (deferred to tech-arch)

The `taint` field on `ContextEntry` (and the monotonic propagation rule per FR-MOD-05) defines the data structure. The enforcement mechanism — how the OPA/Rego policy evaluates aggregate taint across a prompt assembly, how the `DeclassificationEvent` is stored and audited — requires the policy-as-code design to be fully resolved in tech-arch. The data-model defines what taint carries; tech-arch defines how it is enforced at the router egress.

### DM-OQ-04 — pgvector dimensionality and embedding model selection (deferred to tech-arch)

The `vector` field in `context_entry_vectors` is typed as `VECTOR(1536)` based on common embedding model output sizes. The actual dimensionality depends on the embedding model selected for Phase 1 (unresolved per PRD §18 open question about model selection). Tech-arch must pin the embedding model, confirm dimensionality, and define the migration path if the model is changed (per FR-ING-03a: re-embedding requires explicit governance approval and cost-estimate gate).

### DM-OQ-05 — DeclassificationEvent schema (deferred to tech-arch)

FR-MOD-05 requires a `DeclassificationEvent` to log any taint declassification action. This is a governance audit event requiring a named actor, a justification, the source artifact's taint, the target classification, and an approver. Its storage (Postgres as an audit event) is decided; its full schema is deferred to tech-arch alongside the taint enforcement design.

### DM-OQ-06 — ModelFallbackEvent schema (deferred to tech-arch)

FR-MOD-10 requires a `ModelFallbackEvent` when the router falls back in the provider hierarchy. The `ModelCall.fallbackUsed` and `ModelCall.fallbackReason` fields capture this inline on the ModelCall record for Phase 1. Whether a separate `ModelFallbackEvent` entity is needed for dashboard surfacing, or whether dashboard queries over `ModelCall` are sufficient, is deferred to tech-arch.

### DM-OQ-07 — ContextConflict surfacing entity (deferred to tech-arch)

FR-CTX-08 requires a `ContextConflict` event to be surfaced to the context library owner. The `ContextEntry.conflictedWith[]` array captures which entries conflict. Whether the conflict notification is a separate `ContextConflict` domain event entity (Postgres) or is driven by a query over the `conflictedWith` field is a tech-arch decision. The data is present; the surfacing mechanism is deferred.

### DM-OQ-08 — Archive and data-retention policy (deferred to governance)

The data model defines `retiredAt` for soft-deletion but does not define a hard-deletion or archival policy for: retired ContextEntries, completed Sessions, superseded ProductIntents, old MetricSamples. Data retention is subject to tenant contract, regulatory regime (SOC 2, ISO 27001 commitments), and storage cost. The retention policy must be defined by the platform governance forum before the first production deployment.

### DM-OQ-09 — AaC impact analysis graph query design (deferred to tech-arch)

FR-COL-02 requires that when an architect changes the AaC target state, the platform computes which in-flight branches and teams are affected. The data is available (ArchitectureElement relationships to Requirements, CodeNodes, and WorkItems), but the Cypher query design for this impact analysis — especially its performance at scale — is a tech-arch concern.

### DM-OQ-10 — GrillSession convergence condition implementation (deferred to tech-arch)

The gap analysis (G-AI-04) defines convergence as: all active personas have proposed an answer AND cosine similarity between consecutive round proposals is below a configurable threshold for two consecutive rounds. The `GrillSession.convergenceReached` field captures the outcome. The cosine-similarity computation and the turn-proposal data structure that enables it require tech-arch design of the debate orchestration protocol.

---

---

## 8. Entities Backported from Tech-Arch DM-OQ Resolutions

These entities were resolved in `tech-arch.md` (DM-OQ-01/02) and are now canonical here.

---

### 8.1 Domain: Testing Fabric

#### `TestCase` [AGGREGATE ROOT] — Neo4j

A test case specification. The requirement-covering, TC-ID-keyed unit of the master test registry (FR-TST-02). Two sub-types are modelled: `TestCase` (the specification, in Neo4j) and `TestRun` (an execution record, in Postgres).

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `tcId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `appId` | UUID | NOT NULL | NO | FK → Application.appId | Target application | — |
| `tcCode` | VARCHAR(32) | NOT NULL | UNIQUE | Pattern: `TC-[A-Z0-9-]+`; immutable once set | Human-facing identifier used in coverage gate (FR-TST-10) | — |
| `type` | ENUM | NOT NULL | NO | Values: `unit`, `integration`, `contract`, `api`, `e2e`, `ui`, `performance`, `scalability`, `resilience`, `observability`, `security`, `accessibility`, `characterisation` | Test type per FR-TST-01 11-layer pyramid | — |
| `title` | VARCHAR(512) | NOT NULL | NO | — | Test title | — |
| `description` | TEXT | NULL | NO | — | What this test verifies | — |
| `gherkinScenario` | TEXT | NULL | NO | Given/When/Then; required for `e2e` and `acceptance` types | BDD scenario if applicable | — |
| `filePath` | VARCHAR(2048) | NULL | NO | Repo-relative path to test file in Git; null until test is generated | Location of the test implementation | — |
| `status` | ENUM | NOT NULL | NO | Values: `draft`, `certified`, `deprecated`, `flaky`; `flaky` set when pass rate < 99% per FR-TST-09 | Test lifecycle state | — |
| `certificationState` | ENUM | NULL | NO | Values: mirror of `SemanticConcept.certificationState`; only populated for `characterisation` tests linked to a SemanticConcept | Back-translation gate state per FR-RE-09 | — |
| `coveredArtifacts` | UUID[] | NOT NULL | NO | IDs of Requirements, NFRs, or API endpoints this test covers; minimum 1 entry | Coverage linkage — checked by coverage gate FR-TST-10 | — |
| `verificationConceptRef` | UUID | NULL | NO | FK → SemanticConcept.conceptId; only for `characterisation` tests | Links back-translation test to its hypothesis | — |
| `autoGenerated` | BOOLEAN | NOT NULL | NO | Default: false; true when Keel generated this test via FR-TST-01 | Tracks auto-generation for acceptance rate metrics (FR-TST-09) | — |
| `passRate30d` | NUMERIC(5,2) | NULL | NO | Rolling 30-day pass rate percentage; updated by FR-TST-09 tracking; null until sufficient runs exist | Flakiness tracking | — |
| `lastRunAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | Freshness tracking per FR-TST-07 | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

**Relationships:**
- `TestCase COVERS Requirement` (N:N, Neo4j edge — coverage gate checks this)
- `TestCase COVERS NFR` (N:N, Neo4j edge)
- `TestCase VERIFIES SemanticConcept` (1:1, Neo4j edge — characterisation tests only)
- `WorkItem MIRRORS TestCase` (N:N, Neo4j edge — optional, for test management integration)

---

#### `TestRun` [DOMAIN EVENT] — Postgres

A single execution of a TestCase. Immutable after creation. Postgres for efficient time-range queries and aggregation.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `runId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `tcId` | UUID | NOT NULL | NO | FK → TestCase.tcId | Which test was run | — |
| `triggeredBy` | ENUM | NOT NULL | NO | Values: `ci`, `manual`, `back-translation`, `flakiness-rerun` | What triggered this run | — |
| `outcome` | ENUM | NOT NULL | NO | Values: `passed`, `failed`, `timed-out`, `error`, `skipped` | Test result | — |
| `durationMs` | INTEGER | NOT NULL | NO | — | Execution time | — |
| `outputSummary` | TEXT | NULL | NO | — | Abbreviated pass/fail detail; full output in CI artifact storage | — |
| `ciRunRef` | VARCHAR(1024) | NULL | NO | Link to the CI pipeline run that produced this result | Traceability to CI | — |
| `ranAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601; immutable event timestamp | — | ISO 8601 |

---

### 8.2 Domain: Digital-Twin Personas

#### `Persona` [AGGREGATE ROOT] — Neo4j

A digital-twin or reviewer agent configuration. Phase 1: entity is defined and anchored in the schema; surfaced in Phase 2 (ideation studio). Linked to GrillSession via `USES_PERSONA` edge.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `personaId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId; platform-scope personas use synthetic `GLOBAL` tenantId | Owner | — |
| `name` | VARCHAR(128) | NOT NULL | NO | — | Display name (e.g. "Skeptical Investor") | — |
| `type` | ENUM | NOT NULL | NO | Values: `founder`, `investor`, `customer`, `domain-expert`, `economist`, `reviewer`, `challenger` | Persona category per FR-IDE-02 ensemble composition | — |
| `configBody` | JSONB | NOT NULL | NO | Persona system prompt and behavioural parameters; content stored here in Phase 1; may migrate to Git in Phase 2 | Behavioural specification | — |
| `scope` | ENUM | NOT NULL | NO | Values: `platform`, `tenant`, `project`; determines who can use this persona | Visibility scope | — |
| `defaultPanelTier` | ENUM | NOT NULL | NO | Values: `lean`, `full`; whether this persona is included in the lean-2-3 default panel or only in the full frontier panel per FR-IDE-02 | Panel assignment | — |
| `modelTierRequired` | ENUM | NOT NULL | NO | Values: `mid-tier`, `frontier`; the minimum model tier this persona requires to function effectively | Cost classification | — |
| `certifiedBy` | VARCHAR(255) | NULL | NO | Required for `scope = platform` or `scope = tenant`; project-scope personas may be uncertified | Named certifier | — |
| `certifiedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |
| `status` | ENUM | NOT NULL | NO | Values: `draft`, `certified`, `deprecated` | Lifecycle | — |
| `version` | INTEGER | NOT NULL | NO | Monotonically increasing; prompt changes create a new version | Immutable-by-version for audit | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

**Persona governance:** Platform-scope personas are certified by the platform team and version-controlled in Git. Tenant-scope personas require a named tenant certifier (Architecture Lead or PO per FR-MT-05). Project-scope personas can be created by any team member but are not shared outside the project.

**Relationship:** `GrillSession USES_PERSONA Persona` (N:N, Neo4j edge — a session may use multiple personas; recorded for audit via `ModelCall.panelPersonaIds`)

---

## 9. New Entities — PRD v0.4+ Additions

---

### 9.1 Domain: Intent Plane — DT Learning

#### `DTAssumptionsFile` [AGGREGATE ROOT] — Neo4j + Git

The digital-twin ensemble's persistent memory across iterations (FR-IDE-02a). A versioned YAML file per product/app, committed to Git, with metadata in Neo4j for querying and traceability.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `dtFileId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `productId` | UUID | NOT NULL | NO | FK → Product.productId | The product this assumptions file tracks | — |
| `version` | INTEGER | NOT NULL | NO | Monotonically increasing; updated after each Measure step | Immutable-by-version | — |
| `gitPath` | VARCHAR(1024) | NOT NULL | NO | Repo-relative path to `dt-assumptions.yaml` in Git | Git is SoR for assumption content | — |
| `status` | ENUM | NOT NULL | NO | Values: `draft`, `certified`, `superseded`; new version always starts `draft`; prior version becomes `superseded` on certification | Certification lifecycle | — |
| `certifiedBy` | VARCHAR(255) | NULL | NO | PO + relevant domain lead; both must sign off | Dual-certification per FR-IDE-02a | — |
| `certifiedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |
| `iterationRef` | VARCHAR(255) | NULL | NO | Human-readable iteration label (e.g. "Q2-2026 Sprint 3") | Iteration attribution | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

**Relationship:** `ProductIntent USES DTAssumptionsFile` (1:N, Neo4j — a ProductIntent version may reference the current assumptions file; `ProductIntent.dtAssumptionsFileId` is the FK)

---

### 9.2 Domain: Architecture — Modernisation Coordination

#### `ModernisationClaim` [ENTITY] — Neo4j

Tracks which team has claimed which architecture element for which modernisation phase (FR-COL-05 soft-claim model). Enables concurrent modernisation visibility and exclusive-lock enforcement.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `claimId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `appId` | UUID | NOT NULL | NO | FK → Application.appId | Target application | — |
| `elementId` | UUID | NOT NULL | NO | FK → ArchitectureElement.elementId | The component being claimed | — |
| `teamId` | UUID | NOT NULL | NO | FK → Team.teamId | Team holding the claim | — |
| `phaseRef` | VARCHAR(64) | NOT NULL | NO | Human-readable phase label (e.g. `Phase-1`, `Phase-2`) matching AaC transitional state | Which modernisation phase this claim covers | — |
| `claimType` | ENUM | NOT NULL | NO | Values: `soft-claim`, `exclusive-lock`; exclusive-lock requires Architecture Lead role per FR-MT-05 | Claim strength | — |
| `status` | ENUM | NOT NULL | NO | Values: `active`, `complete`, `abandoned`, `superseded`; a new claim on the same element supersedes the old if the prior team abandons | Lifecycle state | — |
| `prRef` | VARCHAR(1024) | NULL | NO | GitHub PR URL of the modernisation-path feature or refactoring PR | Concrete work reference | — |
| `lockedBy` | VARCHAR(255) | NULL | NO | User identity; required when claimType = exclusive-lock; must have Architecture Lead role | Who set the lock | — |
| `lockExpiresAt` | TIMESTAMP WITH TZ | NULL | NO | Required when claimType = exclusive-lock; exclusive locks are always time-boxed | Lock expiry | ISO 8601 |
| `startedAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | When the claim was placed | ISO 8601 |
| `completedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601; null until status = complete | Completion timestamp | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

**Relationships:**
- `ArchitectureElement HAS_CLAIM ModernisationClaim` (1:N, Neo4j)
- `Team HOLDS ModernisationClaim` (1:N, Neo4j)

**Invariant:** Only one `active` claim with `claimType = exclusive-lock` may exist per `(elementId, phaseRef)` at any time. Multiple `soft-claim` records are allowed per element; a second soft-claim triggers the FR-COL-05 advisory notification.

---

### 9.3 Domain: Platform / Tenant — Human RBAC

#### `HumanRoleAssignment` [ENTITY] — Postgres

Assigns a platform role to a human user within a tenant scope (FR-MT-05). Roles are federated from the enterprise IdP (FR-MT-03) via SSO/SCIM group mappings; this entity records the resolved assignment.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `assignmentId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Tenant scope | — |
| `userId` | VARCHAR(255) | NOT NULL | NO | Federated identity from SSO/SCIM | The human user | — |
| `role` | ENUM | NOT NULL | NO | Values: `platform-admin`, `architecture-lead`, `product-owner`, `team-lead`, `compliance-officer` | Five capability-based roles per FR-MT-05 | — |
| `scopeType` | ENUM | NOT NULL | NO | Values: `tenant`, `team`, `project`; determines granularity of the assignment | Assignment scope | — |
| `scopeRefId` | UUID | NOT NULL | NO | FK to Tenant.tenantId, Team.teamId, or Project.projectId depending on scopeType | The specific entity this role applies to | — |
| `grantedBy` | VARCHAR(255) | NOT NULL | NO | User identity of the granter; must themselves hold `platform-admin` or higher scope | Role grant auditor | — |
| `grantedAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |
| `revokedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601; null = active | Revocation timestamp; role is inactive when non-null | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

**Invariant:** A user may hold multiple roles at different scopes. `platform-admin` is always tenant-scoped. `compliance-officer` is tenant-scoped. `team-lead` may be team-scoped or project-scoped.

---

### 9.4 Domain: Platform / Tenant — Lifecycle

#### `TenantOnboardingStatus` [AGGREGATE ROOT] — Postgres

Tracks the five-step onboarding workflow (FR-MT-06) with per-step completion gates. One record per tenant; created at the start of onboarding.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `onboardingId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | UNIQUE | FK → Tenant.tenantId; one record per tenant | Owner tenant | — |
| `step1_identity` | ENUM | NOT NULL | NO | Values: `pending`, `complete`; Default: `pending` | Identity & access setup (IdP federation, RBAC, MFA) | — |
| `step2_dataPlane` | ENUM | NOT NULL | NO | Values: `pending`, `in-progress`, `complete`; Default: `pending` | Data plane provisioning (Neo4j, pgvector, provenance ledger) | — |
| `step3_repoEnrollment` | ENUM | NOT NULL | NO | Values: `pending`, `in-progress`, `complete`; Default: `pending` | Repository enrollment and initial RE graph ingestion | — |
| `step4_standardsSeeding` | ENUM | NOT NULL | NO | Values: `pending`, `complete`; Default: `pending` | Enterprise context library and AaC initialization | — |
| `step5_pilotOnboarding` | ENUM | NOT NULL | NO | Values: `pending`, `complete`; Default: `pending` | First team onboarded, DT ensemble configured, cost baseline set | — |
| `currentStep` | ENUM | NOT NULL | NO | Values: `step-1`, `step-2`, `step-3`, `step-4`, `step-5`, `complete` | Active onboarding step; surfaced on dashboard | — |
| `enrolledRepoCount` | INTEGER | NOT NULL | NO | Default: 0; incremented as repos are enrolled in step 3 | Progress indicator | — |
| `completedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601; null until all five steps complete | Onboarding completion timestamp | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |
| `updatedAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | Last step update | ISO 8601 |

---

#### `DataDeletionCertificate` [DOMAIN EVENT] — Postgres (append-only)

Compliance artifact for tenant offboarding — issued once full data destruction is verified (FR-MT-07). Append-only; never modified after creation. Tamper-evidence via content hash (full hash-chaining deferred to FUTURE-WORK.md S8).

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `certId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | VARCHAR(255) | NOT NULL | NO | Stored as VARCHAR, not FK — the tenant entity may be deleted by the time the certificate is issued | Identifies the former tenant | — |
| `tenantSlug` | VARCHAR(64) | NOT NULL | NO | Stored for human-readable audit; not a FK | Former tenant's slug | — |
| `requestedBy` | VARCHAR(255) | NOT NULL | NO | Platform Admin user identity | Who initiated offboarding | — |
| `authorisedBy_primary` | VARCHAR(255) | NOT NULL | NO | Platform Admin — dual-authorisation first party | First authoriser | — |
| `authorisedBy_secondary` | VARCHAR(255) | NOT NULL | NO | Compliance Officer (or Platform Admin if no Compliance Officer is configured) | Second authoriser — two-person rule | — |
| `executedAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601; when destruction was completed | Destruction timestamp | ISO 8601 |
| `destroyedEntities` | JSONB | NOT NULL | NO | `{neo4jGraphDeleted: bool, vectorsPurged: bool, provenanceLedgerArchived: bool, modelCachesDestroyed: bool, backupPurgeScheduledAt: ISO8601}` | Itemised destruction record | — |
| `dataExportPath` | VARCHAR(1024) | NOT NULL | NO | Storage location where the tenant's data export was delivered before destruction | Export delivery record | — |
| `certificateHash` | VARCHAR(64) | NOT NULL | NO | SHA-256 of `{tenantId + requestedBy + executedAt + destroyedEntities}` serialised; for tamper-evidence; external anchoring deferred to FUTURE-WORK S8 | Content integrity | — |
| `externalAnchorRef` | VARCHAR(1024) | NULL | NO | External timestamp/notarisation service reference; null until FUTURE-WORK S8 is implemented | Tamper-evident anchoring | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601; immutable event timestamp | — | ISO 8601 |

---

### 9.5 Domain: Cost & Measurement

#### `FeatureCostEstimate` [AGGREGATE ROOT] — Neo4j

Per-feature build-cost estimate generated at Strategy→Spec step (FR-COST-01). Compared against actuals at Measure step to improve future estimates.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `estimateId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `featureId` | UUID | NOT NULL | UNIQUE | FK → Feature.featureId; one estimate per feature per version | Parent feature | — |
| `estimatedEngineeringDays` | NUMERIC(6,1) | NOT NULL | NO | Safe-path estimate | Engineering effort estimate — safe path | — |
| `estimatedEngineeringDaysMod` | NUMERIC(6,1) | NULL | NO | Modernisation-path estimate; null if modernisation path not applicable | Engineering effort estimate — modernisation path | — |
| `estimatedPlatformCostUsd` | NUMERIC(10,2) | NOT NULL | NO | Keel inference + CI costs for this feature | Platform cost to build using Keel | — |
| `estimatedBusinessValueUsd` | NUMERIC(12,2) | NULL | NO | Annualised value from business case / KPI target | Business value input for ROI | — |
| `estimatedRoiMultiple` | NUMERIC(8,2) | NULL | NO | `estimatedBusinessValueUsd / (estimatedEngineeringDays × daily-rate + estimatedPlatformCostUsd)`; null if insufficient data | First-year ROI estimate surfaced to PO | — |
| `estimationBasis` | JSONB | NOT NULL | NO | `{similarFeaturesUsed: UUID[], componentComplexity, modOverhead, confidenceLevel}` | How the estimate was computed | — |
| `actualEngineeringDays` | NUMERIC(6,1) | NULL | NO | Populated at Measure step | Actual engineering effort — for estimate accuracy improvement | — |
| `actualPlatformCostUsd` | NUMERIC(10,2) | NULL | NO | Populated at Measure step from FR-COST-02 dashboard data | Actual Keel platform cost | — |
| `estimatedAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | When the estimate was generated | ISO 8601 |
| `actualizedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601; null until Measure step | When actuals were recorded | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

**Relationship:** `Feature HAS FeatureCostEstimate` (1:1, Neo4j)

---

### 9.6 Domain: Knowledge Fabric — Ingestion Security

#### `IngestionSecretScanEvent` [DOMAIN EVENT] — Postgres (append-only)

Records the result of the FR-ING-08 secret-scrub and PII-minimisation pass run at ingestion time. One record per ingestion run per application.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `scanEventId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `appId` | UUID | NOT NULL | NO | FK → Application.appId | Application that was scanned | — |
| `ingestRunId` | UUID | NOT NULL | NO | Which ingestion run triggered this scan | Ingestion batch reference | — |
| `secretsDetected` | INTEGER | NOT NULL | NO | Default: 0; count of credential/token patterns detected | Volume of raw secret findings | — |
| `secretsRedacted` | INTEGER | NOT NULL | NO | Default: 0; count of redactions applied | How many were sanitised before embedding | — |
| `piiItemsDetected` | INTEGER | NOT NULL | NO | Default: 0; count of PII patterns detected (regulated tenants only; 0 for non-regulated) | PII finding count | — |
| `piiItemsRedacted` | INTEGER | NOT NULL | NO | Default: 0 | PII redactions applied | — |
| `status` | ENUM | NOT NULL | NO | Values: `pending`, `running`, `clean`, `redacted`, `failed` | Scan lifecycle state | — |
| `scanToolVersion` | VARCHAR(128) | NOT NULL | NO | e.g. `truffleHog/3.x.x` | Tool version for reproducibility | — |
| `failureReason` | TEXT | NULL | NO | Populated when status = failed | Failure detail | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601; immutable event timestamp | — | ISO 8601 |

---

### 9.7 Domain: Execution — Release Management

#### `Release` [AGGREGATE ROOT] — Neo4j

A versioned software release. Tracks semver version, git tag, deployment strategy, and lifecycle state (FR-REL-01..07).

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `releaseId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `appId` | UUID | NOT NULL | NO | FK → Application.appId | Target application | — |
| `version` | VARCHAR(32) | NOT NULL | NO | Semver: `v{major}.{minor}.{patch}`; unique within app | Release version | SemVer 2.0 |
| `gitTag` | VARCHAR(128) | NOT NULL | NO | Exact git tag value; must match `version` | Immutable git reference | — |
| `gitSha` | VARCHAR(40) | NOT NULL | NO | Commit SHA the tag points to; immutable | Artifact build provenance | — |
| `changelogGitPath` | VARCHAR(1024) | NOT NULL | NO | Repo-relative path to changelog entry for this version in Git | Release notes location | — |
| `strategy` | ENUM | NOT NULL | NO | Values: `canary`, `progressive`, `big-bang`; chosen and validated in FR-REL-04 checklist | Deployment strategy | — |
| `status` | ENUM | NOT NULL | NO | Values: `draft`, `staging-passed`, `canary-active`, `canary-passed`, `progressive-active`, `released`, `rolled-back` | Release lifecycle | — |
| `releasedBy` | VARCHAR(255) | NULL | NO | User identity; populated when status = released | Release authoriser | — |
| `releasedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | Production release timestamp | ISO 8601 |
| `rollbackToReleaseId` | UUID | NULL | NO | FK → Release.releaseId; points to the version this would roll back to | Rollback target | — |
| `rtoTargetMinutes` | INTEGER | NOT NULL | NO | Default: 15; RTO target for this release's rollback per FR-REL-05 | Rollback SLA | — |
| `rollbackTestedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601; null until rollback test is confirmed in staging (FR-REL-05) | Rollback validation evidence | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |

---

#### `ReleaseChecklist` [AGGREGATE ROOT] — Postgres

The 7-gate release readiness checklist (FR-REL-01). One record per release; blocking — release cannot proceed until all gates pass.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `checklistId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `releaseId` | UUID | NOT NULL | UNIQUE | FK → Release.releaseId; one checklist per release | Parent release | — |
| `gates` | JSONB | NOT NULL | NO | Array of `{gateId, name, status: pending\|passed\|blocked, passedAt, passedBy, evidence}`. Gate IDs: `tests-passed`, `coverage-gate`, `security-scan`, `changelog-reviewed`, `rollback-plan-documented`, `rollback-tested`, `strategy-configured` | All 7 release gates per FR-REL-01 | — |
| `overallStatus` | ENUM | NOT NULL | NO | Values: `pending`, `approved`, `blocked`; computed from gates — all must pass for `approved` | Aggregate gate status | — |
| `signoffBy` | VARCHAR(255) | NULL | NO | Product Owner identity (FR-MT-05); required for `approved` status | Go/no-go authorisation | — |
| `signoffAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | — | ISO 8601 |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |
| `updatedAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | Last gate update | ISO 8601 |

---

### 9.8 Domain: Execution — Ground-Zero Validation

#### `GroundZeroChecklistStatus` [AGGREGATE ROOT] — Postgres

Tracks the ground-zero provisioning checklist for new repos and services (FR-SCAF-01..05). One record per enrolled application; skipped for brownfield existing apps.

| field_name | TYPE | NULL? | UNIQUE? | Constraints | Business Meaning | Standard |
|---|---|---|---|---|---|---|
| `checklistId` | UUID | NOT NULL | UNIQUE | Immutable | Stable identifier | RFC 4122 |
| `tenantId` | UUID | NOT NULL | NO | FK → Tenant.tenantId | Owner tenant | — |
| `appId` | UUID | NOT NULL | UNIQUE | FK → Application.appId; one checklist per app | Target application | — |
| `applicableTrack` | ENUM | NOT NULL | NO | Values: `greenfield-new`, `brownfield-new-service`; `brownfield-existing` apps skip this checklist | Which track triggered this checklist | — |
| `items` | JSONB | NOT NULL | NO | Array of `{item: repo\|cicd\|environments\|iam\|observability, status: pending\|complete\|blocked, completedAt, evidence, blocker: advisory\|blocking}` | Five ground-zero items per FR-SCAF-01 | — |
| `overallStatus` | ENUM | NOT NULL | NO | Values: `pending`, `complete`, `partial-blocking`, `partial-advisory` | Aggregate status | — |
| `scaffoldingPath` | ENUM | NOT NULL | NO | Values: `bring-your-own`, `keel-starter-template`; per FR-SCAF-02 | Which scaffolding approach was used | — |
| `provisioningApprovedBy` | VARCHAR(255) | NULL | NO | Human who approved real resource creation per FR-SCAF-03 | Approval record | — |
| `provisioningApprovedAt` | TIMESTAMP WITH TZ | NULL | NO | ISO 8601 | Approval timestamp | ISO 8601 |
| `rollbackPlanGitPath` | VARCHAR(1024) | NULL | NO | Repo-relative path to documented rollback plan per FR-SCAF-03 | Rollback plan evidence | — |
| `createdAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | — | ISO 8601 |
| `updatedAt` | TIMESTAMP WITH TZ | NOT NULL | NO | ISO 8601 | Last item update | ISO 8601 |

---

## 10. Relationship Additions — v1.1.0

New relationships added in this version to supplement §2:

| Entity A | Relationship | Entity B | Cardinality | Storage | Constraint Notes |
|---|---|---|---|---|---|
| ProductIntent | USES | DTAssumptionsFile | 1:N | Neo4j edge | A ProductIntent version references the current certified assumptions file |
| DTAssumptionsFile | BELONGS_TO | Product | N:1 | Neo4j edge | Each assumptions file is scoped to one product |
| ArchitectureElement | HAS_CLAIM | ModernisationClaim | 1:N | Neo4j edge | An element may have multiple claims over time; only one exclusive-lock active at once |
| Team | HOLDS | ModernisationClaim | 1:N | Neo4j edge | A team holds the claim |
| Feature | HAS | FeatureCostEstimate | 1:1 | Neo4j edge | One estimate per feature |
| Application | HAS | GroundZeroChecklistStatus | 1:1 | Postgres FK | One checklist per application |
| Release | HAS | ReleaseChecklist | 1:1 | Postgres FK | One checklist per release |
| GrillSession | USES_PERSONA | Persona | N:N | Neo4j edge | A session uses multiple personas; `ModelCall.panelPersonaIds` records which |
| TestCase | COVERS | Requirement | N:N | Neo4j edge | Coverage gate (FR-TST-10) checks this |
| TestCase | COVERS | NFR | N:N | Neo4j edge | — |
| TestCase | VERIFIES | SemanticConcept | 1:1 | Neo4j edge | Characterisation tests only |

---

*End of Keel Canonical Data Model v1.1.0.*
*PRD traceability: AI-PDLC-Platform-PRD.md v0.4+*
*Tech-arch DM-OQ resolutions (DM-OQ-01..10) backported from tech-arch.md v1.0.0.*
