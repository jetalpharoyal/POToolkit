# Crucible — Product Requirements Document

**The Intent-Formation Layer for Agentic Software Delivery**

**Author:** Sean Lew, Founder  
**Version:** 0.6  
**Date:** July 2026  
**Status:** Active — Phase 1 build · v0.6 adds Teams/Modules, System Behaviors (L3), Change Packages, and PM command-centre dashboard  
**Companion documents:** [journeys.md](./journeys.md) · [../INDEX.md](../INDEX.md)  
**Confidential — Company Proprietary**

> Crucible is Phase 1 of the Keel platform. It ships as a standalone commercial product and does not require the Keel Knowledge Fabric or Execution Plane to deliver value. See [../INDEX.md](../INDEX.md) for how the two layers fit together.

---

## 1. Executive Summary

As AI agents commoditise code generation, the economic value of software delivery migrates upstream to the quality of intent: requirements, acceptance criteria, journey definitions, data understanding, and business-process fidelity. In human-led delivery, engineers absorb weak specifications through conversation, judgment, and rework. Agentic delivery removes that shock absorber — agents execute the spec they are given, faithfully and at speed, so specification defects become the dominant defect class and their cost is multiplied by agent throughput.

Yet the skill profile required to write great specifications is a top-decile combination that no enterprise possesses at scale. Every company adopting agentic delivery hits the same wall: their coding capacity is now effectively infinite, and their specification capacity is unchanged.

Crucible is a guided, adversarial specification platform that raises the effective capability of every PO and BA to the standard of the best. It walks users through structured, step-by-step elicitation; challenges assumptions the way a top-tier strategy consulting team would; grounds every exchange in the customer's own enterprise context; and emits a machine-consumable specification artifact that any downstream agentic pipeline can execute against with high first-pass success.

**The one-line thesis:** Design is gold, code is commodity. Crucible industrialises great design thinking so that spec quality is no longer a function of individual talent.

**Why now:**
- Agentic coding tools have crossed the enterprise adoption threshold; the specification bottleneck is being felt simultaneously across the market
- Spec-driven development is emerging as a recognised category, but current entrants are developer-centric and treat elicitation as a form to fill, not a discipline to practise
- Model capability now supports sustained, calibrated adversarial dialogue and reliable grounding over ingested enterprise context

---

## 2. Market and Problem

### 2.1 The problem

Enterprises adopting agentic delivery discover that specification quality, not coding capacity, is now the binding constraint. The traditional remedies — hiring top product talent, training programmes, coaching — do not scale to hundreds of squads on any useful timeline.

### 2.2 Failure modes the product must design against

| Failure mode | Design response |
|---|---|
| **Confident wrong assumptions.** A tool that only asks questions produces well-structured specs built on answers the user does not actually know. | Grounded assist: answer from ingested context, or log an assumption with owner and expiry. Never silently guess. |
| **SME and PO fatigue.** Relentless challenge without visible payoff gets abandoned within weeks. | No hard cap on challenges — depth is governed by spec complexity and Foundation Input gaps, not a counter. Every challenge is deferred (with owner and date) rather than blocked. Decisions accumulate visibly in the emerging spec panel as the session progresses, so the author always sees the payoff materialising in real time. The week-3 trough is named, predicted, and countered in advance. |
| **Vision that exists only in decks and heads.** "Align to strategy" presumes a queryable, hierarchical strategy layer — which almost no enterprise has. | A five-level hierarchy of strategy objects (Enterprise → Portfolio → Product → Domain → Spec) authored in-product, each with OKRs and cascade contribution weights. Specs link to domain-level objects. The levels above give every author the business context for why their domain objective exists. |
| **Writing coach, not delivery accelerant.** If the output is merely a better-written document, downstream agents gain nothing. | Output contract is machine-verifiable and agent-consumable: the five-layer spec, AC linting, MCP server. |
| **Crutch versus teacher ambiguity.** | Managed stance: Crucible is allowed to do the heavy thinking. Uplift is a designed secondary effect via adaptive scaffolding and visible reasoning. |
| **Regulatory complexity swamps spec quality.** A tool calibrated for SaaS product development fires generic product challenges at regulated banking specs. POs produce specs that pass the tool's own quality gates and fail compliance review — a worse outcome than no tool, because it creates documented false assurance. | Domain-specific regulatory playbooks for every regulated domain (payments, mortgage, fraud/AML, KYC/identity, savings/investment, customer operations). A regulatory obligation dimension in Foundation Input. Non-deferrable challenge tracks for mandated requirements. Regulatory conformance gate in the red-team review. |
| **NFRs are invisible to agentic pipelines.** Without measurable NFR predicates in L5, agents build functionally correct systems that fail regulatory performance obligations. Many banking NFRs are legal commitments, not quality preferences — missing them is not a quality gap, it is a compliance failure. | Dedicated NFR elicitation phase with per-domain templates. Four NFR categories: aspirational quality attributes, engineering SLOs, counterparty SLAs, and regulatory obligations. Regulatory obligation NFRs are non-deferrable and generate verifiable L5 ACs with numeric predicates and regulatory citations. |

### 2.3 Market

**Beachhead:** Regulated financial services (insurance, banking, wealth) — specification fidelity carries regulatory and financial consequence, willingness to pay for governance is proven, and founder domain depth provides credibility and playbook quality competitors cannot fake.

**Expansion:** Healthcare, telco, public sector — any domain where process, regulation, and data complexity dominate.

**Primary market:** Mid-to-large enterprises with 50+ product squads actively adopting agentic delivery.

---

## 3. Product Vision and Positioning

### 3.1 Vision

Every product owner and analyst operates with the effective capability of a top-decile product thinker, supported by an always-available expert panel that knows their business, their systems, their data, and their strategy — and is not afraid to disagree with them.

### 3.2 Positioning

Crucible is the intent-formation layer of the agentic delivery stack: upstream of, and deliberately agnostic to, every coding agent and delivery platform.

| Layer | Role |
|---|---|
| **Strategy layer** | Customer's portfolio objectives captured as a five-level hierarchy of strategy objects (Enterprise → Portfolio → Product → Domain → Spec) — each level authored in Crucible, each with OKRs and upward contribution weights. Specs link to domain-level objects; the levels above provide the cascade context for why each domain objective exists. |
| **Crucible** | Guided adversarial elicitation, challenge, validation, and spec synthesis |
| **Context layer** | Crucible's ingestion pipeline: wikis, tickets, data catalogs, API specs, prior requirements — indexed with provenance |
| **Delivery layer** | Customer's choice: Claude Code, Cursor, Copilot Workspace, Devin — all consume the same open spec artifact via MCP |

### 3.3 Portfolio hierarchy model

Crucible manages context at five levels. Every spec exists within this hierarchy; the author always knows where they are, and the challenge engine validates alignment upward through every level.

| Level | What it is | OKR relationship |
|---|---|---|
| **Enterprise Portfolio** | The organisation — e.g., Zurich Insurance UK | Top-level objectives; all lower OKRs cascade to these |
| **Product Portfolio** | A business division — e.g., Claims Division | Division-level OKRs; contributes to enterprise with a defined weight |
| **Product** | A product or platform — e.g., Claims Platform | Product OKRs; contributes to division OKRs with a defined weight |
| **Domain** | A sub-product or capability area — e.g., FNOL Automation | Domain OKRs; contributes to product OKRs with a defined weight |
| **Spec** | A single feature specification | Leaf node; directly advances one or more domain KRs |

**OKR cascade:** Each level's Key Results contribute upward with an explicit weight (e.g., "FNOL Automation KR1 contributes 30% of Claims Platform KR1"). The health of any node is a weighted average of its children's health. An author always sees the full chain from their spec up to the enterprise objective.

**"You Are Here" principle:** Every Crucible surface shows the author their exact position in the hierarchy — from the portfolio map, to the session sidebar, to the Foundation Input screen. There is never ambiguity about what a spec is contributing to, or where it sits relative to the rest of the portfolio.

**Coverage gap detection:** Domains with no active spec are explicitly flagged in the portfolio map. The portfolio leader can see at a glance which areas of the portfolio have no spec in flight — and whether that represents a deliberate decision or a gap.

### 3.4 The moat (threefold)

1. **Context ingestion and grounding quality** — the engineering of turning a customer's messy corpus into reliable, cited, fresh answers during elicitation
2. **Domain playbook depth** in regulated industries, compounding with every customer engagement
3. **The outcome dataset** — which challenge patterns, applied to which spec areas, measurably improve downstream delivery, learned across the customer base in privacy-preserving form

### 3.5 Relationship to the Keel Platform

When the Keel Knowledge Fabric is available (Phase 2), Crucible gains:
- RE graph-backed grounded assists (corpus queries answered from the deterministic code graph, not just uploaded documents)
- Live freshness guarantees on context (graph updated on every commit)
- Full four-tier governed context library (Enterprise/Application/Project/Team scoping)

Crucible works without these — in thin-context mode, playbooks and industry knowledge carry the session. The Knowledge Fabric turns thin-context into deep-context; it does not make Crucible possible.

---

## 4. ICP, Buyer, and Users

### 4.1 Ideal customer profile

- Enterprise with 50–500 product squads; agentic coding tools already deployed or in active rollout
- Regulated or process-heavy domain; existing pain quantified as rework, delivery misses, or agent output that is "working but wrong"
- Executive sponsor (CTO, CIO, VP Engineering/Product) accountable for AI transformation ROI

### 4.2 Buyer / user split

| Role | Motivation |
|---|---|
| **Economic buyer:** CTO / CIO / VP Eng | Owns agentic transformation ROI; buys the closing of the spec bottleneck and portfolio-level alignment visibility |
| **Portfolio Leader (CPO / Head of Portfolio)** | Manages the portfolio hierarchy; sets top-level OKRs; monitors cascade health; identifies coverage gaps | "I need to see where every product and domain sits, what's on track, and where we have no spec coverage against an OKR." |
| **Champion:** Head of Product / Product Ops | Owns PO/BA capability; buys consistency and uplift without a multi-year hiring programme |
| **Daily user:** PO / BA | Must experience Crucible as the fastest path to their existing obligations — adoption dies if it feels like surveillance or homework |
| **Contributor:** SME, architect | Targeted, batched, low-effort contribution with visible attribution |
| **Non-human consumer:** agent pipelines | Deterministic, layered, verifiable spec artifacts via open formats and MCP |

**Trust rule (non-negotiable):** Crucible telemetry is never sold or surfaced as individual PO/BA performance scoring. This is a contractual commitment, because adoption dies without it.

For full journey detail by role, see [journeys.md](./journeys.md).

---

## 5. Design Principles

### 5.1 Challenge and answer

Crucible operates in two directions: it interrogates (why this outcome, who is the customer, what breaks in this edge case), and it answers from ingested customer context (here is your current data model, here is how the existing journey works, here is what your last three specs assumed). A question the user cannot answer triggers a grounded assist, an SME routing, or an explicit logged assumption — never a silent guess.

### 5.2 Calibrated adversarialism

Challenge intensity scales with stakes. High-impact, high-irreversibility spec areas (money movement, regulatory posture, customer-facing journey changes, data contracts) get deep, persistent interrogation; low-stakes areas get accepted and moved past. The tool does not capitulate under pushback without merit.

### 5.3 Every session pays for itself

Each session emits artifacts the user needed anyway: journey maps, epics and stories with acceptance criteria, assumption logs, open-question registers. Crucible must be the fastest path to the user's existing obligations, not additional homework.

### 5.4 Machine-verifiable output or it did not happen

The definition of done is a spec artifact conforming to the five-layer value-spec model with machine-verifiable acceptance criteria. Narrative quality is necessary but not sufficient.

### 5.5 Open by architecture

The spec artifact is an open, documented format served over MCP and native integrations. Customers own their specs and their context; lock-in comes from being better, not from data captivity.

### 5.6 Objective before interrogation

Crucible shows the author what it already knows before asking them for anything. The author describes their idea in plain language; Crucible surfaces relevant corpus facts, names what it does not know, and identifies the open questions this idea raises — all before any structured input or challenge fires. The "oh it knows our stuff" trust moment is front-loaded to idea entry, not buried mid-session.

### 5.7 Interconnected by design

Every spec is embedded in context that extends beyond the spec itself: the portfolio hierarchy above it (what objective this spec serves), the domain journey around it (which steps are covered by this spec vs adjacent specs, and where gaps exist), and the spec graph beside it (which prior spec decisions this spec depends on, and what downstream specs will rely on its outputs). The author navigates this full picture without leaving the authoring session.

### 5.8 Visible progress — the spec takes shape in real time

As the author responds to challenges, confirmed decisions appear immediately in the emerging spec panel — L1 building out, the "Decided" list growing, open items reducing. Past challenges collapse into summary lines so the conversation space stays focused on what's current. The author never has to wonder what has been established; they can see it accumulating on screen.

### 5.9 Regulated-domain aware

Crucible must distinguish regulatory obligations from product choices. A regulatory mandate cannot be challenged the same way a desirability assumption is challenged. Challenge intensity, deferral permissions, and red-team gates are configured per-domain playbook: some challenges are exploratory (deferrable with owner and date), others are mandatory (cannot proceed to publish without resolution and a named compliance officer as owner). The UX treatment of mandatory and exploratory challenges must be visually distinct.

### 5.10 Non-false-coverage guarantee

Crucible must never show a spec step, NFR, or regulatory requirement as "covered" when coverage is incomplete, contradicted by another spec, or unverified. A step covered by a draft spec shows as "in progress" (amber). Two specs with contradictory coverage claims for the same step show a "partial conflict" indicator — a distinct state requiring active resolution, not a variant of covered. Journey coverage maps that produce false confidence are more dangerous than no map.

### 5.11 NFR predicates are first-class spec outputs

Any NFR with a measurable threshold — latency, availability, throughput, data retention period, calculation tolerance, settlement window — must generate a verifiable L5 AC in Given/When/Then format with numeric predicates and explicit test conditions. NFRs that reference regulatory obligations carry the regulatory citation as a mandatory metadata field. The MCP server exposes NFR ACs as a distinct queryable layer from functional ACs.

---

## 6. Context Ingestion and Grounding

### 6.1 Ingestion sources (progressive)

| Tier | Sources | Phase |
|---|---|---|
| **MD proxy corpus** | Human-authored structured Markdown files: enterprise context (strategy, tech landscape, data governance), application context (system overview, business rules, data model, prior specs). Managed via the Context Library screen. | Phase 1 (now) |
| **Document upload** | Uploaded PDFs, DOCX, Confluence exports, API specs (OpenAPI), data-catalog exports | Phase 1 |
| **Day-1 connectors** | Confluence/Notion/SharePoint wikis, Jira/Linear/ADO tickets and prior requirements | Phase 1 |
| **Repository comprehension** | Source-code repositories (read-only); database schemas | Phase 1 (Should) |
| **RE graph (L1 + L2)** | Keel Knowledge Fabric: deterministic code graph (AST/LSP/Tree-sitter) + evidential semantic overlay (test-derived, git-derived, schema-derived business rules). Commit-fresh. | Phase 2 |

**MD proxy corpus (Phase 1 interim model):** Until the Keel Knowledge Fabric is available, Crucible's corpus is a set of curated Markdown files maintained by the Platform Lead in `context/`. These files are structured by tier (Enterprise / Application / Project / Team), carry explicit freshness dates, confidence levels, and named owners, and are cited as sources in grounded assists. When the RE graph is live in Phase 2, it supersedes and enriches the MD files with deterministic, commit-fresh facts. See `context/README.md` for the full structure.

**As-is baseline:** A versioned, per-domain snapshot of current state assembled from the corpus: journey steps, active business rules, data entities, and current metric values. Every item carries a stable ID, owner, source, freshness date, and confidence level. The as-is baseline is what the "Current State" quadrant of the context strip renders, what delta types (NEW / MODIFIED / RETIRED / UNCHANGED) are expressed against, and what the idea-time impact map is assembled from. In Phase 1 the baseline is assembled from the MD proxy corpus; in Phase 2 the Keel RE graph becomes its source — a source swap, not a model change.

### 6.2 Context Library management

The Context Library is a first-class Crucible surface — not a background configuration item. The Platform Lead views and manages corpus entries through the Context Library screen, which shows:
- All entries by tier with freshness status, confidence level, and coverage gaps
- Which topics Crucible can answer from corpus vs will fall back to thin-context
- Disputed entries flagged for review (raised when a grounded assist is disputed by an author)
- Missing entries that would improve grounded assist quality (surfaced from challenge sessions)

### 6.3 RE Scope management

The RE Scope screen shows the planned reverse-engineering enrollment — which repositories will be indexed at Phase 2, their language/tier, enrollment prerequisites checklist, and the current gap between what Crucible can answer from MD corpus vs what will be answerable from the RE graph. This surface is visible now so the Platform Lead can plan enrollment and complete prerequisites before Phase 2 is built.

### 6.4 Grounding contract

- **Provenance on every assist:** File name, tier, freshness date, and confidence displayed inline (e.g., `📄 business-rules.md · Application tier · Claims Platform · Medium confidence · 2026-07-10`). The user can dispute context, which raises a correction ticket against the source file.
- **Entitlement respect:** Ingestion honours source-system permissions; a user never sees context they couldn't see in the source
- **Graceful degradation:** With thin context, Crucible is explicit about what it does not know and leans on structured elicitation and industry playbooks — never hallucinating specifics. The explicit fallback message names the gap and offers to add it to the corpus.
- **Tenant isolation:** Customer context never crosses tenants; cross-customer learning is limited to de-identified challenge-efficacy patterns, contractually defined

---

## 7. Output Contract: The Spec Artifact

The five-layer value-spec model. Each layer is independently versioned, attributable, and machine-readable (structured schema plus rendered narrative). The schema is published and open.

| Layer | Content and verification |
|---|---|
| **L1 — Strategic intent** | Business outcome, linked strategy object, success metrics with baselines and targets, non-goals. Every success-metric target must cite a measured, dated current-state baseline from the as-is baseline with source and confidence; an unsourced baseline blocks publish until evidenced or logged as a tracked assumption. Verified by traceable link and metric well-formedness. |
| **L2 — Customer & journey** | Personas, current/future journey maps, moments that matter, experience acceptance criteria. Future-state stages pair 1:1 with current-state stages; each future stage carries a delta type (NEW / MODIFIED / RETIRED / UNCHANGED) and a "was:" citation of the current-state stage it replaces. Verified against ingested current-state context. |
| **L3 — Business process & rules** | Process maps, decision rules, system behaviors, policy/regulatory constraints, exception handling. Every business rule carries a delta type against the as-is baseline: MODIFIED/NEW rules cite the "Today:" current behaviour; UNCHANGED rules note they are carried over and verified (inherited constraints restated for traceability). Each layer renders summary delta counts ("Delta vs current state: N modified · N new · N unchanged"). Verified for completeness against domain playbook checklists. System behaviors are explicit `{ id: SB-XXX-NNN, trigger, action, errorBehavior }` objects capturing feature-level system interactions — API calls made, state transitions, side-effects, and failure modes — as machine-readable structured data, not prose. |
| **L4 — Data & domain model** | Entities, contracts, sources of truth, quality constraints, lineage expectations. Verified against ingested schemas; deltas explicit and expressed against the as-is baseline (Phase 2: the deployed model in the RE graph). |
| **L5 — Executable specification** | Epics/stories, machine-verifiable acceptance criteria (given/when/then with testable predicates), NFR budgets, integration contracts. Verified by AC linting and consumer schema validation. |

**Companion registers:** Assumption log (owner, confidence, expiry), open-question register, SME contribution ledger, challenge history, strategy-alignment attestation.

**Anti-dual-maintenance rule:** The structured artifact is the single source of truth; all rendered outputs (documents, Jira/Linear items, agent context files) are generated views, never independently edited.

**Consumption surfaces:** MCP server (agents query the spec live), native Jira/Linear/ADO sync, CLAUDE.md/agent-context file export, DOCX/Confluence rendering, versioned REST API.

---

## 8. Functional Requirements

*MoSCoW prioritisation. FR IDs are stable references.*

### 8.1 Guided elicitation engine

#### Elicitation flow (objective-centric)

```
Login → Dashboard (objective + domain context + what Crucible knows today)
      → Describe idea (plain language)
      → Context surfacing (Crucible shows what it already knows + open questions)
      → Foundation Input (organise thinking across 8 dimensions)
      → Gap analysis → Targeted challenges
      → Journey → Process → Data → Edge Cases → NFRs
      → Red-Team → Synthesis → Publish
```

**The mental model this flow serves:** The PO does not come to Crucible to fill in forms. They come with an objective they are working toward, an idea about how to close a gap, and questions they need help thinking through. Crucible's job is to show them what it already knows before asking them for anything — and then help them think, not interrogate them.

**Why the sequence matters:**

1. **Objective first, always.** The dashboard is the entry point. Before opening a new spec, the PO sees their domain objective, the current state Crucible knows about their domain (from the context library), their work in progress, and what needs their attention. They are never dropped into a blank form.

2. **Idea before structure.** The PO describes their idea in plain language — no playbook selection, no dimension cards, no form. Crucible uses domain context and prior specs to surface what it already knows that's relevant, and identifies what open questions this idea raises. The PO sees the current state picture before they have provided any structured input.

3. **Context before interrogation.** The "oh — it actually knows our stuff" trust moment happens at idea entry, not mid-elicitation. The PO sees corpus-backed facts (business rules, system constraints, prior decisions) surfaced proactively before any challenge fires.

4. **Foundation Input as thinking organiser, not gatekeeper.** After seeing what's already known and what's open, the Foundation Input phase (8 dimensions) helps the author organise their own thinking — not as a structured form the tool requires, but as a canvas for capturing what they know before challenges sharpen the gaps.

5. **Persistent context during all session work.** A collapsible context strip is pinned at the top of every active session: Objective / Current State / Decided So Far / Still Open. The author never loses sight of what they are working toward. Challenges are framed as "to close the gap toward your objective" — not as phase milestones.

6. **Challenges close gaps, not phases.** Challenges fire only on dimensions where the Foundation Input reveals insufficient thinking, or where Crucible's corpus reveals a contradiction. Every challenge is explicitly connected to the objective it is protecting.

#### The 8 Foundation Dimensions

Adapted from the 4-pillar framework (Desirability / Viability / Feasibility / Strategic Fit) for enterprise feature-spec authoring:

| # | Pillar | Dimension | Prompt |
|---|---|---|---|
| 1 | Desirability | Outcome / Purpose | What result are you trying to achieve, for whom? |
| 2 | Desirability | Friction / Problem | What is breaking or missing today? How painful is it? |
| 3 | Desirability | Why Now | What triggered this? Why this sprint and not next quarter? |
| 4 | Desirability | Alternatives | What else was considered, and why not those? |
| 5 | Viability | Business Case | What is the ROI or business driver? Who is asking for this? |
| 6 | Viability | Rollout Scope | Who gets this first? What is the phased approach? |
| 7 | Feasibility | Solution Scope | What are we building? What are the explicit non-goals? |
| 8 | Strategic Fit | Alignment | Which strategy object does this serve? How does it advance it? |

For new-product sessions (full venture mode), the complete 14-dimension framework applies. For feature-spec sessions (the primary Crucible use case), these 8 dimensions are sufficient.

#### Objective-centric UX requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-OC-01 | Objective-first dashboard: on login, the author sees their domain objective with KR progress, what Crucible already knows about their domain today (context library highlights), their active specs showing the original idea + what's been decided + what's open, and an actionable attention inbox (waiting challenges, SME responses, expiring assumptions, portfolio gaps). No task list; no phase table. | Must |
| FR-OC-02 | Idea-first entry: starting a new spec begins with a plain-language description of the idea — no playbook selection, no structured form. The author describes what they want to do the way they would explain it to a colleague. | Must |
| FR-OC-03 | Proactive context surfacing: immediately after the author describes their idea, Crucible surfaces what it already knows that is relevant — corpus-backed facts (business rules, system constraints, prior decisions), thin-context gaps explicitly named, and the open questions this idea raises. This happens before any elicitation begins. | Must |
| FR-OC-03a | Idea-time impact map: from the plain-language idea description, Crucible assembles an impact map from the as-is baseline — journey steps affected, live business rules in scope, prior decisions, data entities touched. Every row is delta-typed: NEW / MODIFIED / RETIRED / UNCHANGED for baseline items the idea changes, CONSTRAINS for an existing rule or prior decision that bounds the design, OPEN where the mapping is uncertain. OPEN rows feed the challenge list and block publish if unresolved. | Must |
| FR-OC-04 | Persistent context strip: a collapsible panel pinned at the top of every active spec session showing four quadrants: Objective (what the spec is contributing to + KR cascade weight), Current State (a per-spec relevance slice of the as-is baseline — affected journey steps, in-scope business rules, prior decisions, current metric values — each item with source, freshness, and confidence), Decided So Far (locked decisions from this session), Still Open (assumptions, SME questions, unresolved items). Always visible; collapses on demand to reclaim space. | Must |
| FR-OC-05 | Objective-anchored challenge framing: every challenge is explicitly connected to the objective it protects ("to close the gap toward your objective — here is what needs to be decided"). Challenge language never references internal phase names from the author's perspective. | Must |

#### Journey coverage and spec dependencies

| ID | Requirement | Priority |
|---|---|---|
| FR-JM-01 | Journey Coverage Map: a visual end-to-end domain journey showing all steps in sequence, coloured spec coverage bands overlaid on each step, explicit gap flags for steps with no spec, and the current spec's scope highlighted. Accessible from the active session's Journey Phase screen. | Must |
| FR-JM-02 | Step detail panel: clicking any journey step shows which specs cover it, the key decisions made in those specs, and any coverage gaps. Links to the relevant published or active spec. | Must |
| FR-JM-03 | Spec Dependencies panel: within the active session's emerging spec panel, shows (a) "Depends on" — prior specs whose decisions this spec relies on, with specific decisions cited, and (b) "Will be depended on by" — downstream specs that will need this spec's outputs. | Must |
| FR-JM-04 | Cross-spec decision linking: when a grounded assist cites a prior spec decision (e.g., "DEC-001 from FNOL Triage v2"), that citation links directly to the relevant section of the published spec. | Should |
| FR-JM-05 | Journey gap detection: domains where the journey coverage map shows steps with no spec coverage and an off-track OKR are flagged as coverage gaps and surfaced to the portfolio leader. | Should |

#### Foundation Input requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-00 | Foundation Input phase: 8-dimension structured capture before any challenges fire. Author provides current thinking; Crucible analyses completeness and confidence per dimension before generating any challenges. | Must |
| FR-00a | Per-dimension completeness scoring: word count + confidence slider (0–100%) → dimension health = (completeness × confidence) / 100. Displayed per dimension with a progress bar. | Must |
| FR-00b | Gap analysis after Foundation Input: Crucible classifies each dimension as Strong (health ≥70%), Needs depth (30–69%), or Missing (<30%). Challenges are generated only for Needs depth and Missing dimensions. Strong dimensions are accepted without challenge (and this is visible to the author). | Must |
| FR-00c | Foundation Input completable in under 10 minutes for a returning author in their domain. Auto-save every 30 seconds. Resume shows prior input pre-populated. | Must |
| FR-01 | Structured multi-phase flow (foundation input → framing → journey → process → data → edge cases → NFRs → review → synthesis) with explicit phase-completion criteria | Must |
| FR-02 | Full conversational back-and-forth within every phase; the system engages with user pushback on merits rather than capitulating | Must |
| FR-03 | Domain playbooks (insurance, banking, generic SaaS at launch) tuning question banks, checklists, and challenge patterns; versioned content, extensible per customer | Must |
| FR-04 | Adaptive scaffolding: guidance depth adjusts to demonstrated user capability and spec maturity | Should |
| FR-05 | Session persistence and resumability across days and devices, including mid-phase | Must |
| FR-06 | Thin-context mode: with minimal ingestion, structured elicitation plus industry playbooks carry the session, with explicit unknowns | Must |

### 8.2 Adversarial challenge engine

| ID | Requirement | Priority |
|---|---|---|
| FR-10 | Stakes-calibrated challenge intensity driven by a configurable risk taxonomy (financial, regulatory, customer-facing, data-contract) | Must |
| FR-11 | Consulting-grade question repertoire: hypothesis-driven decomposition, MECE coverage, so-what chains, pre-mortems, inversion, second-order effects — applied selectively | Must |
| FR-12 | Constructive framing contract: every challenge states why it matters to the objective and offers a resolution path (answer, assist, SME route, logged assumption) | Must |
| FR-13 | Structured red-team review pass over the complete draft before synthesis: consistency, alignment, feasibility, unchallenged-assumption sweep | Must |
| FR-13a | Current-State Conflict as a sixth check in the red-team review pass (see also FR-NEW-002 for the fifth). Proposed rules and ACs are checked against the as-is baseline for contradictions — e.g. ACs that assume automation for claim types a carried-over (UNCHANGED) rule forces into manual review, or deltas to live rules shipping on unresolved OPEN impact-map rows. Findings are fix/defer like other red-team findings. | Must |
| FR-14 | Challenge deferral: any challenge the author cannot resolve in-session can be deferred with a named owner and date. Deferred items block publish, not progress. The author can continue the session; deferred items are surfaced at the start of the next session. No hard cap on challenges per session — depth is determined by the complexity of the spec and the gaps in the author's thinking, not by an arbitrary limit. | Must |
| FR-15 | Challenge ledger: what was challenged, the response, what changed — auditable, and the substrate of the outcome dataset | Must |

### 8.3 Context grounding

| ID | Requirement | Priority |
|---|---|---|
| FR-20 | Ingestion connectors per §6.1 with provenance, freshness, and entitlement enforcement | Must |
| FR-21 | Grounded assist: answer from context with confidence and citation, or explicitly decline and route — never silently guess | Must |
| FR-22 | Repository comprehension (read-only) for brownfield system-behaviour grounding | Should |
| FR-23 | Assumption logging: any unresolved gap becomes a first-class assumption object with owner, confidence, expiry | Must |
| FR-24 | SME question packs: batched, deduplicated, effort-estimated question sets routed via email/Slack/Teams; asynchronous answers merged with attribution | Must |

### 8.4 Context Library and RE Scope management

| ID | Requirement | Priority |
|---|---|---|
| FR-60 | Context Library screen: browse all corpus entries by tier (Enterprise / Application / Project / Team); show freshness status, confidence level, owner, file reference; filter by tier | Must |
| FR-61 | Coverage gap display: Crucible surfaces which question types will fall back to thin-context, and which MD file additions would close each gap. Disputed grounded assists create a correction task linked to the source entry. | Must |
| FR-62 | RE Scope screen: display planned repository enrollment (repo name, language, priority tier, enrollment status, prerequisites checklist). Not interactive in Phase 1 — read-only scope documentation that becomes actionable at Phase 2. | Must |
| FR-63 | Freshness enforcement: corpus entries older than 60 days are automatically flagged as stale. Stale entries are down-weighted in grounded assists and shown with a freshness warning. Champion receives a weekly staleness digest. | Should |
| FR-64 | MD corpus structure: the `context/` directory follows the defined 4-tier structure (enterprise / application / project / team). Crucible reads these files as its corpus and surfaces them in the Context Library screen. | Must |

### 8.4a Portfolio hierarchy and OKR cascade

| ID | Requirement | Priority |
|---|---|---|
| FR-70 | Portfolio hierarchy: five-level structure (Enterprise Portfolio → Product Portfolio → Product → Domain → Spec) with each level owning independent OKRs that cascade upward to the parent level with configurable contribution weights | Must |
| FR-71 | Portfolio Map screen: expandable/collapsible tree view showing all five levels with OKR health colour-coding (green ≥70%, amber 30–69%, red <30%, grey = no OKR set). Domains with no active spec explicitly flagged. | Must |
| FR-72 | OKR cascade calculation: each node's health is the weighted average of its children's contribution-weighted health scores. Parent KR progress is the sum of (child KR progress × contribution weight). | Must |
| FR-73 | "You Are Here" context: every authoring surface (session sidebar, Foundation Input header, portfolio map) shows the author's current position in the full hierarchy chain. | Must |
| FR-74 | Contribution weight display: each domain node shows its contribution weight to the parent product's KRs. Toggle-able in the portfolio map view. | Should |
| FR-75 | Coverage gap alerts: domains with no active spec and OKR health <50% are flagged in the portfolio map and surfaced to the portfolio leader as a coverage gap requiring a new spec. | Should |

### 8.5 Strategy alignment

| ID | Requirement | Priority |
|---|---|---|
| FR-30 | Five-level strategy object hierarchy (Enterprise → Portfolio → Product → Domain → Spec). Each level has: objective, 2–3 key results with targets, guardrails, owner, validity window, and contribution weights to the parent level. Every spec links to a domain-level object; the levels above are navigable context, not spec attachment points. Authored in-product in minutes per node. | Must |
| FR-30a | Level navigator: strategy objects screen shows all levels with filter tabs (All / Enterprise / Portfolio / Product / Domain ★). Each card displays its level badge, the parent it contributes to with % weight, and drill-up/drill-down links. The domain level is the default view and marked ★ (specs link here). | Must |
| FR-30b | Cascade contribution: each strategy object card shows "Contributes to: [parent object · KR name · weight%]" so the author always understands why their domain objective exists and how it rolls up to the business. | Must |
| FR-31 | Continuous alignment validation during elicitation: challenges validate spec alignment to the linked domain strategy object and flag drift in-session. | Must |
| FR-32 | Strategy-change re-validation: when a domain strategy object's KRs change, all in-flight specs linked to it receive targeted re-elicitation of affected sections. | Should |
| FR-33 | Portfolio alignment dashboard: coverage by level (how many domains have active specs), cascade health (OKR progress rolled up by level), drift and assumption debt across squads. Aggregate only — no per-author data. | Should |

### 8.5 Collaboration

| ID | Requirement | Priority |
|---|---|---|
| FR-40 | Single source of truth with section-level concurrency control; no silent overwrite | Must |
| FR-41 | Role-scoped contribution with full attribution (owner, SME, architect) | Must |
| FR-42 | Conflict surfacing: incompatible contributions detected and resolved before publish | Must |
| FR-43 | Review and sign-off workflow with named approvers per layer | Should |

### 8.5a Initiative planning and decomposition

Large initiatives must not be forced into a single spec. An Initiative is a planning container above specs: a large PRD goes in, a decomposition agent proposes epics along value seams, the PO edits the breakdown, and each epic becomes a seeded spec that runs the standard elicitation pipeline. Epics are specs — no parallel artifact hierarchy is introduced.

| ID | Requirement | Priority |
|---|---|---|
| FR-IN-01 | Initiative object: container for a large PRD. Fields: raw PRD text, domain OKR link (same domain-level strategy object specs link to), epic list, coverage matrix, status (planning / in_progress / complete). Owned by an author; collaborators follow the spec-collaborator model. | Must |
| FR-IN-02 | Planner agent decomposition: given the PRD, domain OKRs and the as-is baseline, the agent proposes epics along value seams (actor / journey stage / rule cluster / channel). Each epic MUST independently satisfy the scope-breadth signals (impact-map breadth ≤ broad) — the agent keeps slicing until each epic is right-sized. | Must |
| FR-IN-03 | Coverage matrix: every requirement identified in the PRD maps to exactly one epic. The matrix is explicit and reviewable; "create specs" is blocked while any requirement is uncovered or double-covered. This is the non-false-coverage guarantee (§5.10) applied to decomposition. | Must |
| FR-IN-04 | PO-editable breakdown: merge, split, rename, re-scope and re-order epics before any spec is created. The agent proposes; the PO disposes. Edits revalidate the coverage matrix in real time. | Must |
| FR-IN-05 | Epic → seeded spec: creating a spec from an epic seeds it with the epic's scope as the idea description, draft foundation dimensions distilled from the parent PRD, and the parent impact map filtered to the epic's slice. Seeds are drafts — the epic spec owns its truth from creation; the parent PRD remains context, never a synced master. | Must |
| FR-IN-06 | Dependency DAG: dependsOn relationships between epics, recorded as inter-spec dependencies (FR-NEW-008) on creation. The DAG sequences both elicitation and delivery; cycles are rejected at edit time. | Must |
| FR-IN-07 | Initiative roadmap: epic cards with dependency edges and live phase status per spec, progress rolled up to the parent OKR. | Should |
| FR-IN-08 | Entry points: (a) explicit "this is a big initiative" path at new-spec time; (b) a too_big scope-assessment verdict on a single spec offers conversion of the spec's scope into an initiative. | Should |

### 8.6 Synthesis and ecosystem integration

| ID | Requirement | Priority |
|---|---|---|
| FR-50 | Five-layer spec artifact generation conforming to the open published schema; AC linting for machine-verifiability | Must |
| FR-51 | Generated views only: Jira/Linear/ADO items, documents, agent-context files — regenerated from the artifact, never forked | Must |
| FR-52 | MCP server exposing the spec of record to any agent; versioned REST API | Must |
| FR-52a | Handoff payload parity: MCP responses and the markdown export carry a decisions log (resolved challenges with rationale), a risk register (deferred/accepted/wont_fix findings with rationale), the scope assessment and the impact map alongside the five layers. The MCP server signals deferred high/critical risks via `X-Crucible-Deferred-Risks` and `X-Crucible-Agent-Caution` headers; the expired-assumption HALT instruction keeps precedence. | Must |
| FR-53 | Optional delivery-telemetry ingestion (OTel-compatible) linking spec versions to downstream outcomes where customers opt in | Should |

---

## 8.9 Banking and enterprise readiness (from expert panel — v0.5)

*Added following expert panel review by 8 senior PO/BA practitioners across a 50-squad UK digital bank. These requirements address the three adoption-blocking gaps identified by the panel: regulatory elicitation, NFR elicitation, and cross-squad dependency management.*

### 8.9.1 Regulatory obligation elicitation

| ID | Requirement | Priority |
|---|---|---|
| FR-NEW-001 | Regulatory Obligations as a mandatory ninth Foundation Input dimension for all regulated-domain playbooks (payments, mortgage, fraud/AML, KYC/identity, savings/investment, customer operations). Required fields: applicable jurisdiction(s), specific regulatory instruments with citation, enforcement deadline, penalty for non-compliance, required sign-off roles, applicable Consumer Duty outcome areas. This dimension is non-deferrable for regulated playbooks — cannot be dismissed without a named compliance officer as owner. Health scoring must not allow a regulated spec to show as Strong if this dimension is empty. See also design principle §5.9 (Regulated-domain aware). | Must (for regulated playbooks) |
| FR-NEW-002 | Regulatory conformance gate as a fifth check in the red-team review pass. This gate verifies: (a) every mandatory requirement in FR-NEW-001 has been resolved or is owned with a date; (b) each L3 business rule corresponding to a regulatory obligation carries a regulatory citation; (c) each L5 AC derived from a regulatory requirement traces to its regulatory basis. A regulated-tenant spec cannot publish with a red-team fail on this dimension. | Must (for regulated playbooks) |
| FR-NEW-003a | Domain-specific banking regulatory playbooks as a Phase 1 MUST before any banking pilot. Minimum viable set: UK retail banking (PSD2/SCA, Consumer Duty four outcome areas, GDPR basics, WCAG 2.1 AA), payments (FCA PSR, SEPA/SWIFT, OFAC/FinCEN, sanctions screening elicitation block), fraud/AML (FCA SYSC 6.3, MLR 2017, SAR filing, FinCEN), KYC/identity (JMLSG, GDPR retention conflict detection), mortgage origination (MCOB, FCA PRIN), savings/investment (FCA COBS, ISA Regulations, MiFID II), customer operations (FCA DISP, Consumer Duty). | Must (before banking pilot) |
| FR-NEW-003b | Authoritative regulatory source corpus tier in the Context Library. Read-only tier for ingested regulatory documents. Uses effective-date-driven staleness rules (not time-since-upload). Supports normative/informative distinction for standards documents (MUST/SHOULD/MAY queries as distinct levels). Version-aware staleness: stale when a newer published version exists, not on a 60-day clock. Distinct from company-authored business rules. | Should |
| FR-NEW-003c | AC-level regulatory citation tracking. Each AC in L3 and L5 may carry a regulatory_citation metadata field: { regime, document_reference, clause, effective_date, enforcement_consequence }. The published spec artifact includes this metadata; the MCP server exposes it as a queryable field. | Should |

### 8.9.2 NFR elicitation

| ID | Requirement | Priority |
|---|---|---|
| FR-NEW-004 | Dedicated NFR elicitation phase, activated between the edge-cases phase and the red-team review. Per-domain NFR templates with four NFR categories: (1) aspirational quality attributes — engineering makes reasonable choices, advisory challenge; (2) engineering SLOs — monitored in production, breach triggers incident, standard challenge; (3) counterparty SLAs — contractual with named external parties, strong challenge with owner and date required; (4) regulatory obligations — legal commitments with specific citations, non-deferrable, mandatory L5 AC generation. | Must |
| FR-NEW-005 | Measurable numeric predicates required for any NFR classified as SLO, counterparty SLA, or regulatory obligation. Each such NFR generates a verifiable L5 AC in Given/When/Then format with numeric threshold and explicit test condition. NFR ACs that reference regulatory obligations carry the regulatory citation as mandatory metadata. The MCP server exposes NFR ACs as a distinct queryable layer. See also design principle §5.11 (NFR predicates are first-class spec outputs). | Must |
| FR-NEW-006 | Time-window constraint objects as structured data for any settlement window, cutoff time, or processing window NFR: { corridor, cutoff_time, timezone, settlement_rail, regulator_if_applicable }. Stored as machine-verifiable predicates in L5, not prose notes in L3. | Should |
| FR-NEW-007 | Consumer Duty outcomes module — mandatory section for all retail financial product specs (UK only). Four outcome areas: products and services, price and value, consumer understanding, consumer support. Each area has dedicated elicitation questions and required L3 rule entries. Non-deferrable for UK retail playbooks. | Must (UK retail playbooks) |

### 8.9.3 Cross-squad dependency management

| ID | Requirement | Priority |
|---|---|---|
| FR-NEW-008 | Formal inter-spec dependency object type declarable within any spec. Required fields: linked_spec_id, linked_decision_reference, dependency_type (informational | blocking), confirmed_status (confirmed | unconfirmed | broken), notification_subscription. When an upstream spec's linked decision changes on republish, all registered downstream specs receive a targeted re-elicitation notification — extending FR-32 logic to peer-spec technical contract changes, not only strategy object changes. | Must |
| FR-NEW-009 | Blocking dependency variant: prevents downstream L4 publish until the dependency has a confirmed interface contract or an explicit documented deferral with named owner and date. A published spec that has a blocking dependency in unconfirmed status must show a warning on the published spec view and in the MCP response headers. See also design principle §5.10 (Non-false-coverage guarantee). | Must |
| FR-NEW-010 | Portfolio Map extension showing lateral spec-to-spec dependencies at the same domain level, not only OKR hierarchy. Conflicted dependencies (incompatible decisions across two specs) shown as a red dependency line requiring active resolution. | Should |

### 8.9.4 Sign-off workflow (promoted from COULD)

| ID | Requirement | Priority |
|---|---|---|
| FR-NEW-011 | Sign-off workflow is MUST for any tenant whose domain configuration includes a regulated playbook. Supports: role-differentiated review layers (different spec layers routed to different approver roles with configurable SLA per role), sequential and parallel routing configurations, SLA tracking with escalation on breach, and generation of an immutable approval certificate embedded in the published spec artifact and preserved in the audit log. A regulated-tenant spec cannot reach Published state without this certificate. | Must (for regulated tenants) |

### 8.9.5 Structural gaps for specific domain types

| ID | Requirement | Priority |
|---|---|---|
| FR-NEW-012 | Non-customer-facing spec mode activated by playbook configuration. For fraud/AML, infrastructure, data engineering, and API platform playbooks. In this mode: L2 replaces "Customer and Journey" with "Operational Pipeline" (system actors, trigger events, processing stages, data flows, outcome states). Foundation Input replaces the four Desirability dimensions with four Operational Obligation dimensions (regulatory driver, operational constraint, throughput target, failure consequence). The Journey Coverage Map is replaced by a Pipeline Stage Coverage Map. | Must (for non-customer-facing playbooks) |
| FR-NEW-013 | State machine elicitation phase activated by playbook configuration. Required for: KYC/identity, fraud case management, loan origination decisioning, complaint routing, and any domain with more than 10 distinct business object states. Elicits: state inventory (challenge engine must challenge if inventory appears exemplary rather than exhaustive), entry conditions, exit triggers, timeout events with configured durations and resulting transitions, failure paths, and re-entry conditions. Red-team review includes a state machine completeness check when this phase was used. | Must (for state-machine-heavy playbooks) |
| FR-NEW-014 | Journey Coverage Map extensibility: configurable step count (minimum 30, no hard ceiling); phase grouping with collapsible headers and sub-step granularity; branching paths with named branch conditions displayed as forks; parallel swim lanes per customer segment or counterparty actor; partial conflict state (distinct from covered or partial, requires active resolution); lifecycle event model for long-lived stateful relationships; external counterparty steps in a distinct colour indicating interface obligation rather than implementation ownership. | Must |
| FR-NEW-015 | ML model specification template activated by default for fraud/AML and financial crime playbooks. Required fields: feature definitions with exact field names and data types, training data vintage and refresh cadence, false positive rate target with calibration rationale, false negative rate target, population scope, protected characteristics monitored for bias, bias monitoring methodology and breach threshold, model card output format, threshold change approval requirements, hot-deploy approach and rollback trigger conditions. | Should (for ML-heavy playbooks) |
| FR-NEW-016 | Context Library sensitivity classification: INTERNAL (default, current behaviour), CONFIDENTIAL (visible only to roles with explicit entitlement), RESTRICTED (pointer-only — grounded assists surface the reference and owner contact, not the content). RESTRICTED entries satisfy the challenge engine's "context available" signal without exposing content to the session. Configurable per tenant. Required before any fraud/AML or identity squad can safely load grounding content. | Must (before fraud/AML pilot) |
| FR-NEW-017 | Multi-author concurrency — section-level ownership and locking. Each spec section has a designated author. Two authors cannot concurrently edit the same section (lock is enforced, not advisory). A pending-merge state resolves conflicts when a lock is released, showing a structured diff. Full real-time collaborative editing is a Phase 2 target. | Must (Phase 1: section locking) |

---

## 8.10 Teams & Modules — Organisational Ownership Layer

Specs in an enterprise context are never owned by individuals. They are owned by teams, scoped to capability areas (modules), and subject to module-level accountability. The Teams & Modules layer provides this organisational structure without requiring a separate HR system — it is authored directly in Crucible and governs dashboard scoping, spec visibility, and change package responsibility.

### Model

**Team** — a named group of contributors (POs, BAs, architects). A team has a `lead` (at most one) and any number of `members`. Teams are tenant-scoped.

**Module** — a named capability area within a domain, owned by exactly one team. Modules carry a `domainNodeId` linking them to the OKR hierarchy (a domain portfolio node). Status: `active` | `archived`. A module is the stable unit — specs and change packages come and go, but modules are long-lived and map to organisational accountability.

**Spec–Module Assignment** — the junction between a spec and a module. Role: `owner` (primary accountability) | `contributor` (participating but not accountable). A spec may have multiple module assignments; the `owner` assignment takes precedence for dashboard scoping, coverage attribution, and change package routing.

### Ownership chain

```
Team → Modules → SpecModuleAssignments → Specs → ChangePackages
```

All dashboard data (spec list, change pipeline, KR health, decision inbox) is scoped through this chain — never by `authorId` alone. A PM sees exactly the specs and change packages that their team's modules own or contribute to.

### Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-TM-01 | Team CRUD with member management (add/remove with role). Creator auto-added as lead. Unique membership enforced per team. | Must |
| FR-TM-02 | Module CRUD scoped to a team and a domain node. Archived modules do not appear in active filtering or spec creation. | Must |
| FR-TM-03 | Spec–Module Assignment: a spec can be assigned to one or more modules with an owner/contributor role. An owner assignment is required before a spec can advance to sign-off. | Must |
| FR-TM-04 | Dashboard scoped to team context: all panels (decision inbox, change pipeline, OKR health, spec list) resolve through the teamMembers → modules → specModuleAssignments chain. A PM with no team membership sees an empty dashboard with a prompt to join or create a team. | Must |
| FR-TM-05 | Specs list shows the owning team and module as a badge on each row. | Should |

---

## 8.11 Change Packages — Spec Evolution Model

### The core design decision

The Official Spec is the production source of truth. It represents the deployed behaviour of the system as specified, agreed, and signed off. It is **never edited directly**.

When new requirements emerge — a new feature, a tech debt remediation, a hygiene fix — they are captured as a **Change Package** against the Official Spec. The Change Package goes through its own lifecycle, carries delta layer content (the L1–L5 changes it proposes), and merges back into the Official Spec as a new `spec_version` only after sign-off and delivery. The dev codebase and the Official Spec must always reflect the same reality; the Change Package is how that alignment is maintained as the product evolves. The as-is baseline (§6.1) is the mechanism that makes this assumption verifiable — it is the external, versioned record of current state that spec deltas are checked against, rather than trusting the Official Spec alone.

This model solves the most common failure mode of spec-driven development: the spec drifts from the codebase because it is easier to edit the codebase than update the spec. By making the merge event explicit, auditable, and admin-gated, Crucible enforces the discipline that keeps spec and code aligned.

### Change Package types

| Type | Purpose | OKR gate |
|---|---|---|
| `feature` | New user-visible capability | Must link to a Key Result before leaving `analysis` |
| `tech_debt` | Internal improvement with no user-visible behaviour change | None |
| `hygiene` | Copy, labelling, minor UX, trivial cleanup | None |

The OKR alignment gate for `feature` packages enforces the product principle that no new feature work enters design or delivery without a clear line to an OKR. Tech debt and hygiene packages are exempt — they serve delivery quality, not product strategy.

### Lifecycle

```
analysis → design → sign_off → in_keel → building → merged
```

| State | Who moves it | Gate |
|---|---|---|
| `analysis` → `design` | Author | Feature packages: `linkedKrId` must be set |
| `design` → `sign_off` | Author | None beyond validation |
| `sign_off` → `in_keel` | Admin only | Formal approval; generates an approval event |
| `in_keel` → `building` | Admin only | Confirms work has started in the delivery system |
| `building` → `merged` | Admin | Merge action: creates new `spec_version` |

### Merge mechanics

When a Change Package is merged:
1. A new `spec_version` is created (version number + 1, status `published`).
2. The current spec's layer content is read from the latest published `spec_version`.
3. Delta layers from the Change Package override the corresponding current layers.
4. The merged layer set is inserted as the new `spec_version`'s `specLayers`.
5. The Change Package status is set to `merged` with a `mergedAt` timestamp.

The result is a full audit trail: every `spec_version` is immutable, and the delta that produced it is traceable to the Change Package that drove it.

### Delta layer editing

A Change Package's delta layers (L1–L5 content) can only be edited while the package is in `analysis` or `design`. Once the package reaches `sign_off`, the content is locked. This prevents scope creep after approval and ensures the admin who advances `sign_off → in_keel` is reviewing the actual content that was agreed.

### Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-CP-01 | Change Package CRUD on any spec. Create requires: type, title (3–200 chars), optional rationale, optional `linkedKrId`, optional `qualityDimension` (for tech_debt/hygiene). | Must |
| FR-CP-02 | OKR alignment gate: `feature` packages cannot advance from `analysis` without a `linkedKrId`. Returns 422 `GATE_FAILED` with a human-readable message explaining the requirement. | Must |
| FR-CP-03 | Admin-only gate: advancing from `sign_off` or `in_keel` requires the `admin` role. Non-admins receive 403 `FORBIDDEN`. | Must |
| FR-CP-04 | Delta layer editing via `PUT /api/changes/[id]/layers`. Layer must be a valid L1–L5 value. Content locked once status leaves `design`. | Must |
| FR-CP-05 | Merge action creates a new immutable `spec_version` with merged layer content. The change package is marked `merged` with `mergedAt`. The Official Spec's published version advances. | Must |
| FR-CP-06 | Change Package list on the spec view, split into active and merged. Each card shows type badge, status badge, linked KR name (if any), and advance/merge controls appropriate to the PM's role. | Must |
| FR-CP-07 | Dashboard change pipeline: count of change packages per status (Analysis/Design/Sign-off/In Keel/Building), scoped to the PM's team's specs. | Must |

---

## 8.12 PM Command-Centre Dashboard

The dashboard is the entry point for every PM session. It answers two questions: "What needs my decision right now?" and "Are we on track toward our objectives?" It is team-scoped throughout — all data resolves through the teamMembers → modules → specModuleAssignments chain.

### OKR objectives banner

The top of the dashboard shows the domain objective the team is building towards — the qualitative goal statement from the OKR map — with KR progress bars beneath it. If a PM spans multiple objectives, the banner adapts: one full card for a single objective, a two-column grid for two, and a compact strip for three or more (each row: domain name, 1-line objective text, averaged health, mini KR bars). The objective is always visible before any other panel — the PM is never dropped into a task list without knowing what they are working toward.

### Decision inbox

PM-actionable items only. The inbox does not show "things happening in the system" — it shows items where the next required action is the PM's:

| Item type | Priority | Condition |
|---|---|---|
| `sign_off_waiting` | Critical | Change package awaiting sign-off approval |
| `feature_no_kr` | High | Feature change package in analysis with no KR linked |
| `assumption_expiring` | High | Assumption expiring within 7 days |
| `challenge_waiting` | Medium | Unanswered challenge in any spec |
| `sme_pack_pending` | Medium | SME pack sent with no response |

Sorted critical → high → medium. Empty inbox shows a green ✓ — the PM has no blocking decisions.

### Stat tiles

Four tiles showing actionable signals (not vanity metrics):

| Tile | Definition |
|---|---|
| In build | Change packages in `in_keel` + `building` |
| In design | Change packages in `analysis` + `design` |
| KRs lagging | Team's linked KRs below 50% of target |
| Coverage gaps | Domain nodes with off-track OKRs and no active team spec |

KRs lagging and Coverage gaps show in red when > 0.

### Specs by module

The spec list is grouped under module section headers (`◈ Module Name · role · N specs`) rather than shown as a flat list. This makes the team → module → spec hierarchy legible — a PM can see load distribution across modules at a glance. Within each module: published specs first (with active change count), then WIP specs (with phase progress bar).

### KR health panel

Named per-KR progress bars sorted worst-first, scoped to KRs linked via `linkedKrId` on the team's change packages. Falls back to all tenant KRs if no packages have linked KRs yet. Showing worst-first is deliberate: the PM should see what is most at risk, not an averaged summary that hides problems.

---

## 9. Security and Trust (Launch Requirements)

Customer specification content is their crown-jewel IP. Trust is a launch requirement, not a roadmap item.

- **Compliance:** SOC 2 Type II programme initiated pre-GA (Type I at GA)
- **Data residency:** Region-pinned storage and inference (US, EU at minimum) — a deal-breaker in regulated financial services
- **Model posture:** Zero data retention agreements with model providers; no training on customer content; customer-selectable model options
- **Tenant isolation:** Hard isolation of context indexes and artifacts; cross-tenant learning restricted to de-identified challenge-efficacy patterns under explicit contract terms
- **Access and audit:** SSO/SAML, SCIM, role-based access mirroring source entitlements, full audit trail of every assist and challenge
- **Individual-performance prohibition:** Contractual commitment that platform telemetry is not exposed as individual PO/BA scoring

---

## 10. Success Metrics

### 10.1 Near-term (no telemetry required)

| Metric | Definition / target |
|---|---|
| Time to publishable spec | Median elapsed intent → published artifact; must beat the customer's current process during pilot |
| Spec completeness score | Playbook checklist coverage, AC verifiability rate, assumption debt at publish |
| Rework proxy | Post-publish artifact edits per story during delivery (visible via Jira/Linear sync) |
| Challenge efficacy | % of challenges producing material spec change |
| Adoption and retention | Weekly active authors; session abandonment rate; % of squad specs authored in Crucible; NRR |
| SME load | Questions per spec and per SME per month; batching effectiveness; fatigue survey |

### 10.2 With opted-in telemetry

First-pass success rate, spec-attributed defect escape, and cycle time — the dataset that compounds into the long-term moat and the headline case studies.

---

## 11. Competitive Landscape

| Category | Examples | Crucible's difference |
|---|---|---|
| Spec-driven dev tooling | Kiro, GitHub Spec Kit | Business-side elicitation discipline; adversarial dialogue; enterprise grounding |
| Coding agents' built-in planning | Plan modes in Claude Code, Cursor, Devin | Upstream of and feeding all of them; owns the durable spec of record |
| PM/requirements suites | Jira/Confluence AI, Productboard, Aha! | Actively challenges and fills what the user does not know |
| Consulting substitution | Strategy firms embedding for discovery phases | Always-on, per-spec, 100x cheaper; consulting becomes a partner channel |
| Internal builds | Enterprises prompting their own elicitation bots | Grounding pipeline, playbook depth, and outcome dataset are hard to replicate |

**Honest risk:** Foundation-model vendors or coding-agent platforms could move upstream into elicitation. Defence: neutrality (customers will not want their spec of record owned by one delivery vendor), domain depth, and speed to the outcome dataset.

---

## 12. Pricing and Go-to-Market

### 12.1 Packaging

| Tier | Shape |
|---|---|
| **Team** | Per-author seat, self-serve-assisted; generic + one industry playbook; standard connectors |
| **Enterprise** | Platform fee + seats; full connector set, SSO/SCIM, residency options, portfolio dashboard, custom playbooks, sign-off workflow |
| **Value add-ons** | Telemetry loop (FR-53), playbook authoring toolkit, consulting-partner enablement |

Pricing anchors to consulting substitution and rework avoidance — "a fraction of one discovery engagement, on every spec, forever."

### 12.2 GTM sequence

- **Phase A — Design partners:** 3–5 in insurance/banking; deeply instrumented pilots; case studies as the primary asset
- **Phase B — Founder-led enterprise sales:** Top-down motion to CTO/VP Eng sponsors; consulting and SI firms as channel partners
- **Phase C — Category leadership:** Publish the open spec schema and annual "State of Specification Quality" benchmark

---

## 13. Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Cold-start grounding quality below usefulness bar | Thin-context mode (FR-06) carries early sessions; grounding quality is the primary engineering KPI |
| Abandonment through fatigue | No hard challenge cap — depth governed by Foundation Input gap analysis, not a counter. Decisions accumulate visibly so payoff registers before fatigue peaks. Challenge deferral (owner + date) means authors can park hard questions and keep moving. Session resumability, every-session-pays-for-itself artifacts; abandonment rate a first-class metric. |
| Platform vendors move upstream | Neutrality positioning, open schema, regulated-domain depth, speed to outcome dataset |
| Sycophancy under pushback | Adversarial behaviour evaluated in offline harnesses; capitulation-without-merit is a release-blocking regression |
| Enterprise sales cycle outlasts runway | Design-partner revenue early; Team tier for land-and-expand; fundraise sized to 18-month enterprise motion |
| Security/compliance gates block deals | SOC 2 programme from day one; residency architecture in initial design |
| Founder IP challenge | Employment-agreement legal review before incorporation; clean-room development; documented provenance of all playbook content |
| Dual maintenance re-emerges via exports | Generated-views-only policy; exports watermarked with artifact version; re-import unsupported by design |

---

## 14. Roadmap

### Phase 0 — Foundation (Months 0–3)

- Legal clean-slate: employment-agreement review, incorporation, IP hygiene protocol documented
- Spec artifact schema v1 published; elicitation + challenge engine prototype; day-1 ingestion connectors
- Two playbooks: insurance (claims/underwriting) and generic SaaS baseline
- 3–5 design partners signed with pilot success criteria

### Phase 1 — Design-partner pilots (Months 3–9)

- Full loop live: elicitation, challenge, grounding, synthesis, Jira/Linear sync, MCP server
- Weekly playbook and repertoire tuning; abandonment and time-to-spec metrics from day one
- SOC 2 Type I; first paid conversions; two referenceable case studies

### Phase 2 — GA and enterprise motion (Months 9–18)

- Multi-author concurrency, sign-off workflow, portfolio dashboard, residency options
- Banking playbook; consulting-partner channel; Team tier launch
- Keel Knowledge Fabric integration (RE-backed grounded assists)

### Phase 3 — Category leadership (18+ months)

- Open schema ecosystem, telemetry-backed outcome benchmark, additional regulated verticals
- Full Keel platform integration (Execution Plane closes the spec→delivery→measurement loop)

---

## 15. Week 1 Build Focus

*Next 7 days only. Everything outside this list is deferred.*

The build target is the **U1 Steps 1–3 critical path** — the sequence that determines whether a first-time author hits the "oh, it actually knows our stuff" trust moment within their first session. This is the make-or-break interaction.

### What to build

**0. Foundation Input phase (FR-00, FR-00a, FR-00b, FR-00c)**

The entry point before any challenges fire. Replaces cold-start interrogation with structured context capture.

- 8 dimension cards (2 per pillar row): Outcome/Purpose, Friction/Problem, Why Now, Alternatives, Business Case, Rollout Scope, Solution Scope, Alignment
- Each card: textarea + word-count indicator + confidence slider (0–100%) → live dimension health score
- Overall completeness bar across all 8 dimensions (updated as author types)
- "Analyse Foundation" button: reveals gap analysis — which dimensions are Strong (≥70%), Needs Depth (30–69%), Missing (<30%)
- Gap analysis clearly shows: "Crucible will generate challenges for X dimensions · Y dimensions accepted as-is"
- "Begin Targeted Challenges" button transitions to framing phase with the gap analysis as context

**1. Framing phase (FR-01 partial, FR-02, FR-12)**

- Elicit outcome hypothesis: customer segment, problem statement, measurable result, non-goals
- Surface the first challenges — specifically "your outcome and your strategy object don't reconcile"
- Every challenge follows the constructive framing contract: state why it matters, offer a resolution path
- Early challenges calibrated gentle; author can push back and the system responds on the merits

**2. Strategy objects — domain level (FR-30)**

- Week 1 scope: domain-level strategy objects only (the level specs link to)
- Creation: objective (1–2 sentences), 2–3 key results with targets, 1–3 guardrails, owner, validity window, contribution weight to the parent product-level object
- Fits on a single screen; no long forms; completable in under 3 minutes
- Spec links to at least one domain-level object; if none exists, the first framing challenge creates one
- The levels above (Product, Portfolio, Enterprise) are visible in the hierarchy but not required in Week 1 — a domain object can reference its parent by name without the parent being formally entered yet

**3. Thin-context grounded assist (FR-06, FR-21 partial)**

- When corpus is minimal or absent, Crucible is explicit: "I don't have your current-state journey indexed; here is how I'd approach this from industry patterns — is this close?"
- If any day-1 ingestion sources are available, show a cited response with source and freshness date
- Provenance visible: source name, when indexed, confidence level
- A "dispute this" action must exist (logs the dispute; correction-ticket routing comes later)

**4. Session persistence (FR-05 basic)**

- Save state on every phase transition and every challenge response
- Resume restores exact point: which phase, which challenge, what the author had already answered
- Mid-phase resume works — not just phase-boundary resume
- No data loss on browser close or idle timeout (24-hour session window minimum)

### Not in scope this week

SME question packs, red-team review pass, Jira/Linear sync, MCP server, portfolio dashboard, full five-layer synthesis, adaptive scaffolding, ingestion connectors beyond file upload.

### Definition of done

A product manager at a design-partner company can:
1. Open Crucible with a real (not synthetic) feature idea
2. Create or link a strategy object in under 3 minutes
3. Complete the framing phase — receiving at least 2 calibrated challenges with resolution paths
4. Get one grounded assist response (or an honest thin-context fallback) when asking about their current-state system
5. Close the browser, reopen, and resume exactly where they left off

---

## 16. Out of Scope (v1)

- Code generation, delivery orchestration, or pipeline execution — Crucible feeds these, never competes with them
- Replacing Jira/Linear/Confluence as delivery systems of record
- Automated SME answer generation for regulated determinations — humans remain accountable; Crucible routes and merges
- Individual performance scoring from platform telemetry — contractually prohibited

---

## 17. Open Decisions

| # | Decision | By when |
|---|---|---|
| OD-1 | Company and product naming (Crucible is a working name; trademark search required) | Incorporation |
| OD-2 | Single-model vs multi-model challenge panel; model-provider commercial terms and ZDR agreements | Phase 0 |
| OD-3 | Open-source posture of the spec schema and MCP server | Phase 1 entry |
| OD-4 | Funding path: bootstrap via design-partner revenue vs pre-seed raise | Phase 0 |
| OD-5 | Whether repository comprehension (FR-22) is built or partnered (code-intelligence vendors as ingestion sources) | Phase 1 |
| OD-J1 | SME voice note support | Phase 1 design-partner feedback |
| OD-J2 | Practice spec vs real spec for first-time authors | Design-partner pilots |
| OD-J3 | Executive dashboard as board-level artifact | Phase 2 |
