# Keel Platform — Product Requirements Document

**Working codename:** *Keel* — the structural backbone of a vessel; everything aligns to it. Placeholder; rename freely.
**Document type:** PRD (product requirements) · **Status:** Draft v0.4 (2026-06-25)
**Owner:** Sean, Founder · **Audience:** Eng leadership, product, architecture, platform, security
**Scope note:** This PRD covers the **Keel Platform (Phase 2+)**. Phase 1 — Crucible (the Intent Formation Layer) — is documented at [docs/crucible/PRD.md](../docs/crucible/PRD.md). See [docs/INDEX.md](../docs/INDEX.md) for the full platform family context and phase map.

> **Platform family context:** Crucible (Phase 1) ships as a standalone guided adversarial specification product. It produces a five-layer spec artifact over MCP. The Keel Platform (this document) wraps and extends Crucible: the Knowledge Fabric deepens Crucible's grounding via a deterministic RE graph; the Execution Plane acts on Crucible's spec artifacts to close the spec→delivery→measurement loop; the Control Plane adds governance, model routing, and portfolio visibility. The two layers are lightly coupled — the only hard interface is the open spec artifact schema and the MCP server.

---

---

## 1. Executive summary

The market has produced a generation of agentic-SDLC harnesses — BMAD (V6, scale-adaptive, ~12–21 agents, "party mode", spec-driven), GitHub Spec Kit (spec-driven `/specify → /plan → /tasks`), GSD, and our own `ai-sdlc` (24 phases, dual independent quality agents, 11-layer testing, modernisation track). They are good at one thing: **disciplining the act of writing code**. They are weak or silent on everything that determines whether the code is the *right* code, aligned to a *governed* architecture, grounded in *trustworthy* context, and *measurably* tied to a business outcome.

The thesis of this PRD: a coding harness is necessary but not sufficient. An enterprise AI-PDLC platform must own the **full loop — idea → release → measurement → feedback** — and must sit on a **deterministic knowledge substrate** (reverse-engineered code truth + governed, certified context) rather than on the model's stochastic guesswork. The harness is one *plane* of four. The differentiated value is in the other three: a product-grade **Intent Plane**, a governed **Control Plane**, and the **Knowledge & Context Fabric** they both stand on.

*Keel* wraps our existing `ai-sdlc` engine (promoted to the Execution Plane) with: a multi-format ingestion fabric and ontology; a two-layer reverse-engineering engine (deterministic AST/LSP/Tree-sitter facts + an *evidential* semantic overlay that harvests intent from tests/git/schema, verifies every inferred rule by back-translation against real behaviour, and certifies with humans only at the margin — because the semantic gap cannot be closed, only made falsifiable); a four-tier governed context library; an architecture-as-code source of truth with current/transitional/future states; a product-building ideation studio with a robust, fair, deep grill-me; a continuous CVE/SCA remediation loop; a multi-model router (right model for the task, optimise for quality *or* cost, bring-your-own-models); multi-tenancy; a web front end; and a closed measurement→feedback loop. Everything is traceable, deterministically verified where possible, and stored in Git/GitHub as the system of record.

---

## 2. Problem statement

Enterprise AI-assisted development today fails in predictable ways, and each failure maps to a missing capability this platform supplies.

| Failure mode | Why it happens today | What's missing |
|---|---|---|
| Right code, wrong product | Harnesses start at "build me X"; no rigorous front-end of ideation, economics, and product strategy | product-grade Intent Plane |
| Architectural drift | Each feature is locally reasonable; no living, enforced target architecture | Architecture-as-code source of truth + alignment gates |
| Hallucinated/duplicate work | The model can't *see* the existing codebase deterministically; reinvents libraries, duplicates tooling | Deterministic reverse-engineering knowledge graph + search |
| Stale, untrusted context | Context is a flat `CLAUDE.md` or a dumped repo; no curation, certification, freshness, or scope | Four-tier governed context library |
| Verbose, generic standards | "Standards" pasted as prose; the model adds messy, duplicative, conflicting guidance | Curated, terse, machine-enforceable standards registry |
| Security debt | Vuln scanning is point-in-time, disconnected from remediation | Continuous CVE/SCA → auto-fix → test loop on the RE graph |
| Cost blowout / wrong model | Single model for everything; no cost/quality lever | Multi-model router with cost/quality optimisation |
| No traceability | Output can't be traced to requirement, decision, or test | Provenance ledger, every artifact ID-linked |
| Tactical not outcome-driven | Agents optimise the task in front of them, not the product outcome | Vision/spec/architecture alignment ("drift control") as an always-on posture |
| No closed loop | Lifecycle ends at deploy; no measurement feeding back to ideation | Measurement plane + feedback loop |
| CLI-only, single-user | Harnesses live in a terminal; no multi-tenant, governed, multi-team surface | Web platform + multi-tenancy + RBAC |

**Non-goal restated:** business-operations agents (focus area 2) are out of scope. We build *traditional software* — apps, web, APIs — with an agentic+deterministic harness.

---

## 3. Vision, goals, non-goals

### 3.1 Vision
A single platform that takes any team — on a greenfield idea or a 30-year-old legacy estate — from **idea to released, fully-documented, fully-tested, fully-traceable software**, where AI does the heavy lifting inside hard guardrails: grounded in deterministic code truth, aligned to a governed architecture, verified at every step, and measured against the business outcome it was created for.

### 3.2 Goals (OKR-shaped)

**O1 — Outcome fidelity: ship the *right* thing, provably aligned.**
- KR1: ≥90% of delivered features trace end-to-end (idea → REQ-ID → ADR → code → test → deploy → metric) with zero broken links.
- KR2: ≥95% of merged changes pass architecture-alignment gate against the AaC source of truth on first or second attempt.
- KR3: <5% of features flagged as "vision drift" at retro.

**O2 — Velocity with discipline.**
- KR1: Idea-to-first-validated-spec cycle time reduced ≥50% vs current baseline.
- KR2: ≥80% of unit/contract tests auto-generated and traceable to a TC-ID (unit tests are non-negotiable; gate-enforced).
- KR3: Lead-time-for-change (DORA) improved ≥30% on enrolled apps without change-failure-rate regression.

**O3 — Trustworthy ground truth.**
- KR1: Reverse-engineering graph freshness lag <1 working day for active repos (p90).
- KR2: ≥85% of context-library entries certified and within review SLA; staleness auto-flagged.
- KR3: Measurable reduction in "duplicate library / reinvented utility" findings to near-zero on enrolled apps.

**O4 — Security and cost as first-class.**
- KR1: Critical/High CVEs in enrolled apps auto-remediated-and-tested within target SLA (e.g. Critical <72h) at ≥X% auto-fix success.
- KR2: Cost-per-delivered-feature visible per tenant/app; ≥20% reduction via model routing vs single-model baseline at equal quality.

### 3.3 Launch wedge & sequencing

The platform spans four planes, each a significant engineering investment. To avoid building breadth-first and shipping nothing, the launch strategy is explicit. The platform ships in two commercial layers — see [../docs/INDEX.md](../docs/INDEX.md) for the full phase map.

**Phase 1 wedge — Crucible (Intent Formation Layer), sold as a standalone product to the Head of Product / PO team leads.** Crucible is the guided adversarial specification platform described in full at [docs/crucible/PRD.md](../docs/crucible/PRD.md). It ships without dependency on the Knowledge Fabric — thin-context mode and industry playbooks carry early sessions. The commercial narrative is: "spec quality is the binding constraint on your agentic delivery ROI — Crucible industrialises top-decile design thinking at scale."

**First buyer persona (Phase 1):** Head of Product / VP Product at a mid-to-large enterprise with 50–500 product squads actively adopting agentic coding tools, experiencing the "working but wrong" output problem.

**Phase 2 wedge — Keel Knowledge Fabric, sold to the Platform/Architecture organisation.** Once Crucible has established the spec-quality value narrative and generated design-partner case studies, the Knowledge Fabric (deterministic RE graph + governed context library + AaC alignment posture) deepens Crucible's grounding and adds the brownfield intelligence moat. Commercial narrative: "your Crucible specs are now grounded in your actual codebase, not just playbooks."

**Expansion sequence:**
1. **Crucible** (guided spec elicitation, open spec artifact, MCP server) — the Phase 1 wedge
2. **Knowledge Fabric** (L1 RE graph + thin L2 + governed context library + AaC) — deepens Crucible grounding; new Platform/Arch buyer
3. **Execution Plane** (SDLC harness consuming Crucible specs, testing, CVE loop, modernisation) — closes the spec→delivery loop
4. **Full Control Plane** (multi-model routing, regulated-tenant data plane, portfolio governance) — enterprise scale

**Explicitly deferred from Phase 1 narrative:**
- The full 14-dimension product studio (§8.1) is NOT the Phase 1 demo — Crucible's elicitation engine is; the studio is the platform's deeper ideation surface for Phase 2+ buyers
- The "30-year legacy estate" narrative requires Java/.NET language support — restricted to modern-stack (TS/JS/Python) until those languages are in Phase 2
- Regulated-tenant GTM (financial services, healthcare, government) for the Keel platform gates on the Phase-3 dedicated data-plane topology — Crucible's simpler security model (SOC 2 Type I, region-pinned) is sufficient for Phase 1

### 3.4 Non-goals
- Business-operations / customer-service agents (separate product).
- Replacing the IDE or being a general chat assistant — *Keel* orchestrates and governs; engineers still code in their tools, with the harness driving discipline.
- Being model-locked. No hard dependency on a single vendor.
- Full structured product studio as the primary launch capability — it is a specialist mode, not the default path (see §3.3).
- Low-code/no-code citizen development. The target is professional software engineering at enterprise scale.

---

## 4. Personas & jobs-to-be-done

| Persona | Primary JTBD | What they need from Keel |
|---|---|---|
| **Product Owner / -in-residence** | Take an idea to a validated, funded product spec | Ideation studio, grill-me, research, P&L/product strategy, customer insight |
| **Tech Lead** | Turn a spec into an aligned, buildable plan and ship it | Architecture-as-code, harness orchestration, verification, traceability |
| **Architect** | Hold the line on the target architecture across many teams | AaC source of truth, adversarial analysis, alignment gates, ADR governance |
| **Engineer** | Build features fast without breaking standards or duplicating work | RE graph + search, context library, deterministic+agentic harness, auto-tests |
| **QA / Test Architect** | Guarantee coverage across all test types, traceably | T-shaped verification, 11-layer auto-test generation, coverage gates |
| **Security Engineer** | Keep the estate clean against live CVEs | Continuous SCA/CVE → auto-fix → test loop |
| **Eng Leadership (CIO/CTO/Head of Eng)** | See velocity, quality, cost, alignment across the portfolio | Measurement plane, portfolio dashboards, governance posture |
| **Platform / Governance owner** | Run this safely, multi-tenant, with policy enforced | Multi-tenancy, RBAC, model governance, policy-as-code, audit |

---

## 5. Product principles (the spine)

These are non-negotiable design constraints. Every module is judged against them.

1. **Deterministic-first, agentic-where-it-earns-it.** Use deterministic flows and controls wherever logic is fixed (e.g. "after dev, write the unit test" — non-negotiable). Use agentic reasoning only where judgment genuinely adds value. Never use an agent where a parser, a rule, or a graph query is more reliable. Corollary: where a control *must* be enforced, prefer a deterministic check (graph-diff, link-existence) over an LLM judgment — engineers can prompt-talk their way out of a stochastic gate, not out of a graph query.
2. **Ground truth over guesswork.** Code understanding comes from AST/LSP/Tree-sitter and a knowledge graph, not from the model re-reading files and guessing. Context comes from a governed library, not a dumped repo.
3. **Outcome-anchored, never tactical — observe always, block rarely.** Every action is checked against vision, product spec, architecture, and standards, and the platform optimises the *product outcome*, not the task in front of the agent. But controls **run always, flag always, record always — block almost never.** Drift, most quality issues, and alignment gaps are *advisory*: annotated, tracked, escalated — not stop signs. Blocking is reserved for a short, deterministic, defensible safety list (§9.1, FR-GOV-04). High-performing teams route around friction; permanent advisory + total recording keeps the platform in their path instead of bypassed entirely.
4. **Verify everywhere, T-shaped.** Broad "party-mode" multi-agent review for breadth + specialist deep-dive for the specific task. Verification is independent (separate context, no write access, no incentive to pass its own work).
5. **Traceable by construction.** Every artifact has a stable ID and a provenance chain. Nothing reaches production undocumented or untraceable to a requirement.
6. **Curated, terse, enforceable.** Standards and context are short, certified, de-duplicated, and machine-checkable — not verbose prose the model can wander through.
7. **Right model for the task.** Multi-model by default; optimise for quality *or* cost per action; bring-your-own-models.
8. **Modular, but the product is the point.** Components are swappable; the orchestration always serves the end product and its measured outcome.
9. **Git is the system of record.** All artifacts — specs, ADRs, architecture-as-code, tests, docs — live in Git/GitHub, versioned and reviewable.
10. **Fair adversary.** Grill-me and challenger agents are robust and deep but *fair* — they argue to strengthen, not to obstruct, and the human can always escape with a logged decision.
11. **Data stays home; the control plane is shared.** Source code, business intent, and proprietary architecture never leave the tenant boundary by default. Only governed metadata and telemetry cross. Context is information-flow-controlled at the model-router egress; nothing — embeddings, indexes, caches — is shared across tenants.
12. **Earn autonomy.** Problem Definition is calibrated to risk × track record. A clean-record team on a low-risk service barely feels the platform; a new team touching payments gets more scrutiny. Trust is data-driven, not flat.

---

## 6. System architecture — four planes on one fabric

*Keel* reuses our established three-plane mental model (Intent / Control / Execution from ANET) and adds the substrate that makes them trustworthy.

```
┌──────────────────────────────────────────────────────────────────────┐
│  WEB EXPERIENCE LAYER  (multi-tenant UI: studios, dashboards, review) │
├──────────────────────────────────────────────────────────────────────┤
│  INTENT PLANE          │ CONTROL PLANE            │ EXECUTION PLANE    │
│  (what & why)          │ (guardrails)             │ (how)              │
│  • Ideation/product    │ • Governance & policy    │ • AI-SDLC harness  │
│    Studio (grill-me)   │   (policy-as-code)       │   (ai-sdlc, wrapped)│
│  • Product definition  │ • Verification fabric    │ • Testing fabric   │
│  • Requirements/specs  │   (T-shaped, party-mode) │ • Continuous       │
│  • Architecture design │ • Model router (multi-   │   security/CVE loop │
│    & adversarial       │   model, BYO, cost/qual) │ • Continuous        │
│    analysis            │ • Traceability/provenance│   modernisation     │
│                        │ • Multi-tenancy/RBAC     │   engine            │
│                        │ • Measurement & feedback │                    │
├──────────────────────────────────────────────────────────────────────┤
│  KNOWLEDGE & CONTEXT FABRIC  (the deterministic substrate)            │
│  • Ingestion pipeline (pdf/ppt/docx/img/code → ontology)             │
│  • Reverse-engineering: L1 deterministic graph (AST+LSP+Tree-sitter) │
│    + L2 evidential semantic overlay (harvest→verify→certify)        │
│  • Code knowledge graph (Neo4j) + vector store (pgvector/ECL)       │
│  • 4-tier governed context library (Enterprise/App/Project/Team)    │
│  • Standards & pattern registry  • Architecture-as-Code SoT          │
│  • Unified ontology + semantic search, MCP-exposed                  │
└──────────────────────────────────────────────────────────────────────┘
            ▲                                              │
            └───────────── feedback loop ──────────────────┘
```

The existing `ai-sdlc` repo maps to the **Execution Plane harness**. Its `references/` standards become inputs to the **Standards registry**; its `CLAUDE.md` context model is superseded by the **four-tier context library**; its inline codebase mapping is superseded by the **reverse-engineering engine**.

---

## 7. Knowledge & Context Fabric (the substrate) — functional requirements

This is the platform's foundation and its primary moat. Everything above it is only as good as this.

### 7.1 Ingestion pipeline

- **FR-ING-01** Ingest heterogeneous inputs per tenant/app: PDF, PPTX, DOCX, XLSX, images (diagrams, screenshots), Markdown, plain text, and full code repositories.
- **FR-ING-02** Normalise each input into the canonical ontology (§16): extract text, tables, diagram semantics (OCR + diagram parsing for architecture/flow images), and structure.
- **FR-ING-03** Chunk, embed, and index content into the vector store with full provenance (source file, page/slide, span, ingestion timestamp, tenant/app scope).
- **FR-ING-04** Classify and route ingested artifacts to the correct context tier and ontology entity type (e.g. a process diagram → Process entity; an architecture deck → Architecture candidate).
- **FR-ING-05** De-duplicate and reconcile conflicting inputs; surface conflicts for human curation rather than silently picking one.
- **FR-ING-06** Re-ingestion is incremental and idempotent; updated source material updates the graph/vector store without full re-processing.
- **FR-ING-03a Embedding model governance.** Pin the embedding model version per tenant in a versioned config entry. Re-embedding is triggered only on an explicit, governance-approved model upgrade — never silently on provider update. Before upgrade executes, a cost-estimate gate surfaces the projected re-embedding cost for human approval. Vectors derived from a superseded model version are tagged `stale-embedding` and down-weighted in retrieval until re-indexed. Chunking strategy: recursive semantic chunking for code (split on function/class boundaries first, then token-limit); fixed 512-token with 10% overlap for prose documents.
- **FR-ING-07 Prompt injection detection at ingestion.** All ingested content passes through a prompt-injection detection layer before embedding: pattern-based detection for known adversarial structures plus an LLM-judge step for novel patterns (the judge runs in an isolated context with no tool access). Content flagged as potentially adversarial is quarantined (`injectionScanStatus: quarantine-pending`), human-reviewed before embedding, and never silently passed through. Retrieved context is additionally sanitised at router egress before insertion into any agent prompt (injection-pattern delimiter escaping). Add `injectionScanStatus` to the `ContextEntry` ontology entity.

- **FR-ING-08 Secret scrub and PII minimisation at ingestion.** Before any ingested content (code files, documents, commit messages, test names, error strings) is embedded or stored in the graph: (1) run a secret-detection pass (regex + entropy analysis equivalent to truffleHog/gitleaks) and redact detected secrets before embedding — the redacted form records the secret type and location but never the value; (2) run a PII-minimisation pass for regulated tenants (name, email, national ID, financial account patterns) and apply configurable redact-or-tag policy. The FR-GOV-04 blocking list prevents NEW hardcoded secrets in generated code, but ingestion of legacy repos containing historical secrets is a separate risk — this FR addresses it. All redaction decisions are logged in the provenance ledger (what type was found, where, how handled) for audit.

### 7.2 Reverse-engineering engine — deterministic structure + inferred intent, verified

**Design philosophy:** The semantic gap is real — code syntax never fully captures business intent (that rule in the BA's head, the legacy code no one dares touch). Keel doesn't try to guess intent from structure alone. Instead: (1) **deterministically extract 100% of code structure** using industry-standard parsers (Tree-sitter, LSP), (2) **harvest intent signals densely** from tests, git history, schema, error messages, (3) **verify every inferred claim** by executing it against the code, and (4) **leave the irreducible gap visible** as a human task, never a confident hallucination. This two-layer model (facts + falsifiable hypotheses) prevents low-confidence guesses from contaminating high-confidence structure.

#### Layer 1 — Code structure (deterministic facts)
- **FR-RE-01 Accurate code understanding without hallucination.** Keel parses your codebase deterministically using industry-standard tools (Tree-sitter for syntax, LSP for symbols/types, AST analysis for structure) — **not AI guessing**. Result: perfect accuracy on code structure (files, classes, functions, dependencies, call flows) with zero hallucination risk.

- **FR-RE-02 Code knowledge graph (queryable facts).** Keel builds and maintains a code knowledge graph (Neo4j): every file, module, class, function, endpoint, data entity, with relationships (CALLS, DEPENDS_ON, IMPLEMENTS, EXPOSES, READS/WRITES). This is your code's "mind map" — a queryable source of truth.

- **FR-RE-03 Visual code maps (understand architecture at a glance).** From the graph, Keel generates: dependency maps (what depends on what), call hierarchies (who calls whom), bounded-context boundaries (domain separation), complexity hotspots (high-complexity functions), and data flows (where data moves). Engineers can navigate the map to understand the system visually.

- **FR-RE-04 Query your codebase (no guessing, no grepping).** Teams can query the graph directly: "Where is X defined?" "What calls Y?" "Is there already a utility for Z?" Results are factual, not guesses. Agents also query this graph for code-generation decisions, eliminating hallucinated APIs.
- **FR-RE-05 Live code graph (always fresh, never stale).** On every commit to enrolled repos, Keel incrementally updates the code graph in real-time. Teams see stale graph alerts if a repo falls out of sync (e.g., webhook fails). Freshness is tracked per repo and exposed on the dashboard.

- **FR-RE-06 Duplicate detection (prevent reinvention).** Keel scans your code graph to identify existing libraries, utilities, and patterns. When teams propose new code, Keel alerts: "You're about to write a utility for X, but utilities/ already has it." Feeds into the anti-duplication gate.

- **FR-RE-14 Language support (official, production-proven tools only).** Keel uses **only official language processors** (TypeScript-language-server by Microsoft, Pyright by Microsoft, Gopls by Go team) with proven 5+ year production track records. No experimental toolchains. **Phase 1:** TypeScript/JavaScript + Python. Tier 2 deferred (C#, Rust). Unsupported languages surface a coverage-gap advisory at ingest time so teams know what's analyzed and what's not.

- **FR-RE-15 Progressive graph availability (don't wait for full ingestion).** On first ingest, Keel parses your repo in the background (parallelized, sized to your CPU). The partial graph is queryable as soon as each module boundary finishes — teams see results immediately, not all-or-nothing. Progress bar in the UI shows completion status. Target: <4 hours for 1M lines of code.

- **FR-RE-18 Continuous freshness (webhook + polling).** Graph updates trigger on: (1) GitHub webhook (new commits), and (2) scheduled polling (default 6h) that checks for missed commits. If graph staleness exceeds 1 working day, a "GraphStale" advisory surfaces on your dashboard. Ensures freshness even if webhooks fail.
  - **Tier 1 (L1+L2, Official LSP + Tree-sitter, Production-Proven):**
    - **TypeScript/JavaScript:** `typescript-language-server` (official, by Microsoft/TypeScript team) + Tree-sitter (syntax)
    - **Python:** `pyright` (official, by Microsoft) or `pylance` (production, pylance team) + Tree-sitter
    - **Go:** `gopls` (official, by Go core team) + Tree-sitter
    - **Java:** `Eclipse JDT Language Server` (official, by Eclipse Foundation, 20+ years production) + Tree-sitter
  - **Tier 2 (Deferred to Phase 2+):** C#/.NET (Roslyn stable but .NET-only), Rust (rust-analyzer mature but younger partnerships), others require evaluation
  - **Tier 3/4 (Out of scope):** Ruby, PHP, Scala, C/C++, Kotlin, Swift — lack official LSP or lack production maturity. Ingestion skipped with coverage-gap advisory.
  - **Criteria for "Official + Production-Proven":** (1) Official language vendor or foundation backing; (2) Continuous maintenance (commits/releases in past 3 months); (3) 10+ years of production use or 5+ year stable track record in industry; (4) Large installed base (100K+ users minimum); (5) No known critical bugs unfixed >6 months; (6) Backward compatibility guarantees.
  - **Phase 1 commits to TypeScript/JavaScript + Python only.** Both have official LSPs (typescript-language-server, pyright) with proven 5+ year track records and massive production adoption. Verification: LSP versions pinned in config, regression tests run on every update (FR-MOD-07).
  - Language tier is surfaced on the code map per file. Repos containing unsupported languages (Tier 3/4) surface a coverage-gap advisory (which files, % of codebase) at ingest time.

#### Layer 2 — Inferred intent (hypotheses, always verified)
- **FR-RE-07 Intent harvesting from dense signals (evidence-first, not guessing).** Keel infers business rules not from code structure alone, but from dense signals already encoded:
  - **Tests as specs** — test names + assertions show *expected behaviour* with examples (more reliable than code, which can be accidental)
  - **Git history + tickets** — commits link to issues revealing the *why* (e.g., "regulatory hold for sanctioned entities")
  - **Schema + constraints** — database constraints (NOT NULL, UNIQUE, FOREIGN KEY), validation annotations, named constants (`GRACE_PERIOD_DAYS`) are invariants
  - **Error messages** — user-facing strings often state rules verbatim ("Policy cannot be renewed after 60-day lapse")
  
  **Result:** Keel synthesizes these dense signals into candidate rules, reducing hallucination risk. More evidence = higher confidence. No evidence = "inferred-low-confidence" (not asserted).

- **FR-RE-08 Runtime invariants (optional enrichment from live systems).** If you connect Keel to your test suite or observability stack (OTel/Dynatrace), Keel extracts runtime invariants: actual constraints that *always hold* (`reserve >= 0`, `total == fee * 1.05`). Maps code to named business transactions from traces (e.g., `claim.fnol.submit`). Optional enrichment for teams with runnable test suites or observability; not required.

- **FR-RE-09 Verification loop (prove hypotheses, not just assert them).** Every inferred rule is tested: Keel generates a test, runs it against your code, and checks if it holds. If the rule passes → marked "corroborated". If it fails → flagged as hallucination and rejected. **This is the key difference from other RE tools:** no "trust the model" — results are empirical.

- **FR-RE-10 Confidence tagging (separate facts from hunches).** Each inferred rule is tagged with confidence (`high / medium / low`), the evidence that supports it, and the verification test. Code structure (facts) is completely separate from hypotheses. A hypothesis never silently becomes a fact.

- **FR-RE-11 Smart confidence scoring (multiple signals = high confidence).** If a rule is supported by test + comment + schema + error message → high confidence. If one weak signal alone → low confidence. System **abstains on low-confidence hunches** rather than asserting them. Contradictions (rule conflicts with certified requirement) surface as "discovered bug/hallucination" — surfaced, not hidden.

- **FR-RE-12 Domain-specific language (reduce hallucination with controlled vocab).** Instead of generating free-text rules, Keel classifies inferred rules into your domain's ontology (Policy, Claim, Reserve, etc.). Controlled vocabulary = much less hallucination than open generation.

- **FR-RE-13 Organic, asynchronous certification (no upfront wall).** Keel generates candidate rules and surfaces them on an interactive code map. Teams browse organically (not a forced queue), click on hypotheses they see, and confirm/reject/edit with one click. Evidence and code spans are inline. **Nothing requires 100% upfront sign-off.** Low-confidence hypotheses remain advisory; they harden as engineers touch the code. Certified rules are locked (improving accuracy over time with use).

- **FR-RE-16 Verification by execution (proves claims work).** Hypothesis tests run in isolated containers with secrets injected safely, 5-minute timeout. If the environment can't be provisioned, the hypothesis is marked "unverified" (not rejected) for human review. Verification is automatic when possible, never a blocker.

- **FR-RE-17 Hypotheses stay fresh (mark stale on code changes).** When code changes, affected hypotheses are marked "stale-pending-reverification". Certified hypotheses revert to "corroborated-stale" (preserving the certification signal) with a flag to re-check. Re-verification is automatic; UI shows which code changes triggered staleness.

### 7.3 Four-tier governed context library

The single most important enhancement over flat `CLAUDE.md` context. Context is scoped, curated, certified, and reviewed.

- **FR-CTX-01** Four explicit scopes, each independently managed: **Enterprise** (org-wide truths, golden patterns, platform services), **Application / Application-group** (a system's own truths), **Project** (a delivery initiative), **Team** (squad conventions). Resolution is hierarchical with explicit precedence and conflict reporting.
- **FR-CTX-02** **Curation lifecycle:** every context entry has an owner, a state (`draft → reviewed → certified → stale → retired`), a certification date, and a review SLA. Stale entries are auto-flagged and down-weighted in retrieval.
- **FR-CTX-03** **Certification & review:** certified entries require a named reviewer and are immutable-by-version (changes create a new version, never silent edits). Audit trail retained.
- **FR-CTX-04** **Terse by policy:** context entries enforce length/clarity standards (short, to the point, no verbose padding). Verbose or duplicative entries are flagged at submission.
- **FR-CTX-05** **Retrieval governance:** agents retrieve only from in-scope, non-retired context; retrieval is logged for provenance; certified context outranks uncertified.
- **FR-CTX-06** Context is consumable by the harness as machine-readable rules where possible (not just prose), enabling deterministic enforcement.
- **FR-CTX-07 Vector versioning and tombstoning.** Only the current certified version of a context entry is live for retrieval. Superseded versions are soft-deleted (tombstoned with `retiredAt` timestamp; embedding remains in storage for audit but is excluded from retrieval via a mandatory `retiredAt IS NULL` filter at query time). Version transitions are atomic: the new version's embedding is written and confirmed before the old version is tombstoned. Add `vectorId`, `embeddingModelVersion`, and `retiredAt` to `ContextEntry`.
- **FR-CTX-08 Same-tier certified conflict resolution.** Two certified entries at the same scope tier that directly contradict each other are surfaced as a `ContextConflict` event to the context library owner. Until resolved, both entries are served with a `conflicted` flag and agents receiving them are instructed to request human clarification rather than silently choosing one. Recency does not auto-resolve conflicts — only an explicit human resolution action does. Add `conflictedWith: entryId[]` to `ContextEntry`.

### 7.4 Standards & pattern registry

- **FR-STD-01** Curated registry of architecture standards, design patterns, policies, and approved libraries/tooling — terse, de-duplicated, versioned, certified (seeded from the `ai-sdlc` `references/` set and ARCH-STD-001).
- **FR-STD-02** Machine-enforceable wherever possible (policy-as-code, §9.1) so standards are checked deterministically — advisory-and-tracked by default, blocking only on the defined blocking surfaces (FR-GOV-04), never a stochastic LLM judgment where a rule will do.
- **FR-STD-03** Anti-duplication enforcement: cross-checks proposed code/libraries against the standards registry and RE graph to prevent reinventing existing capability or adding redundant tooling.
- **FR-STD-04** Standards are scoped to the same four tiers as context (enterprise standards vs team conventions) with precedence.

### 7.5 Architecture-as-Code source of truth (AaC)

- **FR-AAC-01** Maintain architecture **as code** (versioned, in Git): current-state, future/target-state, and **transitional states** between them — the target state is the canonical source everything aligns to.
- **FR-AAC-02** Generate architecture from requirements + the dual RE graphs: (1) the **organizational RE graph** (reverse-engineered from all enrolled apps, exposing proven architectural decisions, existing microservices, platforms, reusable libraries) + (2) the **4-tier context library** (Enterprise/Application-tier context supplies approved patterns, reference architectures, architectural standards, and technology choices); allow the user to interrogate and refine it conversationally ("ask questions to refine"). This ensures new architectures inherit existing organizational patterns and integrate with live services rather than duplicating or diverging from them.
- **FR-AAC-03** Run **adversarial analysis** on the architecture against the requirements (attack surfaces, failure modes, scalability, cost, evolvability, exit cost) — the structured challenger pattern, deepened.
- **FR-AAC-04** **Transitional modelling:** for existing apps, maintain a **three-state architecture model** (current-state, transitional-phases, target-state) versioned in Git.
  - **Current State:** As-is architecture reverse-engineered from code; the baseline for safety and backward compatibility.
  - **Transitional States:** N explicit phases (Phase 1, 2, 3, etc.) from current to target, each with a design specifying which components are refactored vs. stable, and both feature-work and modernization-work guidance.
  - **Target State:** The desired future architecture; the canonical source everything aligns to.
  - Every architectural component (service, module, layer) carries metadata: `state ∈ {current, transitional-phase-1, transitional-phase-2, ..., target}` + `stability ∈ {stable, in-transition, unstable}`.
  - Platform exposes a **modernization dashboard**: percentage of components in each state, which transitional phases are blocked/in-progress/complete, velocity toward target.
  - Teams chip away at modernisation/refactoring while shipping features; the platform tracks where each component sits and suggests which features can advance the transition as a co-benefit.
- **FR-AAC-04a** **Feature-work guidance against transitional architecture:** when adding a feature to an existing app in Strategy→Spec, surface both implementation paths:
  - **Safe path:** add feature to a current-state component (low risk, familiar, no refactoring).
  - **Modernization path:** add feature to a transitional-phase component or refactor a component as part of this feature (co-benefits: advances the architecture toward target, but requires additional effort and coordination).
  - Platform suggests cost/benefit: "Implementing Feature X in ComponentY (target-state) instead of ComponentZ (current-state) costs +15% effort but permanently removes technical debt and advances Phase 2 of the modernization roadmap. You'd unblock 2 downstream features."
  - Feature teams can opt-in or defer; the choice is logged and visible to the architecture team.
- **FR-AAC-04b** **Refactoring phase execution:** each transitional phase is a **distinct, gated track** in the modernization engine (FR-MDN). Every phase has explicit acceptance criteria: affected components, migration strategy, golden tests for equivalence verification, and phase-level risk assessment. Refactoring PRs are tagged `[modernization-phase-N]`; feature PRs can optionally include refactoring: `[feature-X]+[modernization-phase-N]`. Platform tracks completion per phase and exposes blockers (e.g., "Phase 2 blocked on deprecation of ComponentX; Phase 3 ready to start").
- **FR-AAC-04c** **Risk-aware component stability:** components in-transition are flagged with `stability: in-transition`. Agents building features are warned: "ComponentX is in-transition (Phase 2 refactoring in progress); changes here may conflict with refactoring PR #234. Consider the safe-path feature instead, or coordinate with the modernization team." Multi-branch drift notifications (FR-COL-02) include which transitional phases affect which in-flight feature branches.
- **FR-AAC-05** **Strategic Fit posture (advisory, deterministic):** every design and code change is checked against the AaC target state via a **deterministic graph-diff** — so the check is unbypassable by prompt and the finding is honest. Deviation is surfaced as an **advisory drift item** (tracked, escalaling per FR-GOV-06, propagated to affected branches per FR-COL), **not a hard block** — except where it coincides with a defined blocking surface (FR-GOV-04). This is "observe always, block rarely" applied to architecture: the control engineers were most likely to game becomes a recorded posture they can't game and aren't stopped by.
- **FR-AAC-06** Architecture diagrams (C4 etc.) are generated from the AaC model, not hand-drawn, so they never drift from truth.

---

## 8. Intent Plane — functional requirements

The product-grade front end. This is where most competitors are thin and where the platform earns "right product, not just right code".

### 8.1 Ideation & product-building studio

**Three tracks, not one.** The studio presents three modes — the default is lightweight:

| Track | Who it's for | Duration | When to use |
|---|---|---|---|
| **Lightweight alignment** (default) | Any team adding a feature to an existing product | Hours–1 day | 90%+ of enterprise work — feature development against an existing strategy |
| **Greenfield-internal lightweight** | Teams building a new internal tool or platform | 1-3 days | New internal tools, platform services, developer tooling — known org context, no external market validation needed |
| **Full structured product studio** | Specialist mode for genuine new products | Weeks | New external products, new business lines, /product decisions — requires market research, financial modelling, full product strategy |

The full structured studio is NOT the default. Teams are routed to the appropriate track based on: is this a new external product? If yes → structured. Is this an internal tool or a feature on an existing product? → lightweight or greenfield-internal. Teams can always escalate to a deeper track if they discover unexpected strategic complexity.

**Overview:** The studio orchestrates an **ensemble of business personas + target customer personas** (1-3 agents representing actual target segments from the ProductIntent) to develop, research, and challenge the business idea. Business personas represent the organization's perspective; customer personas represent the target buyer/user perspective. Contradiction between the two is a core signal (signals where  assumptions diverge from customer reality). All personas conduct research, grill each other, and contribute to product strategy synthesis. Result: idea validated from business AND customer angles.

- **FR-IDE-01** **Four-pillar ideation framework** (Market → Economics → Delivery → Organization). The studio walks through each pillar as a living workflow, not a static template:
  - **Pillar 1 — Market (Does it matter?):** Product Vision (mission, ambition, strategic objectives) · Problem Definition (user pain points, unmet needs, latent desires) · Market Window (macro factors, regulatory changes, technology breakthroughs that enable this) · Competitive Position (competitive landscape, adjacent s, why this idea wins).
  - **Pillar 2 — Economics (Will it grow?):** Revenue Model (how we make money, revenue model, unit economics) · Market Size (addressable market size TAM/SAM/SOM, customer segments, barriers to entry, market trends) · Launch Plan (customer acquisition strategy, pricing, marketing plan, distribution channels) · Financial Model (3-5 year financial outlook, profitability path, capital requirements).
  - **Pillar 3 — Delivery (Will it work?):** Architecture (technical architecture, hardware/software/service interplay, core innovations) · Features (MVP features, feature roadmap, IP strategy, defensible features) · Partnerships (partners to build with, value-chain players, cooperation models) · Team Structure (org blueprint, team composition, gaps, governance, required expertise).
  - **Pillar 4 — Organization (Can we win?):** Strategic Fit (corporate assets to leverage, strategic fit with portfolio, synergies with existing business) · Value Creation (societal/stakeholder impact, ESG alignment, internal/external stakeholder value).
- **FR-IDE-02** **Digital-twin agent ensemble (persistent, end-to-end, lean-by-default).** A set of persona agents that develop the idea during ideation AND orchestrate verification/grill-me throughout delivery. Ensemble persists from Ideate → Measure and compounds learning across iterations. **Composition:**
  - **Business Strategy Layer** (4 personas):  (Market lead, product vision), Economist (Economics lead, unit economics),  (Organization lead, macro/competitive trends), Skeptic (challenges across all domains)
  - **Customer Perspective Layer** (1-3 personas): Target customer group agents representing actual target segments from ProductIntent (configured with segment knowledge: role, budget, pain points, current solutions, decision criteria)
  - **Domain Expert Layer** (7 super-expert personas, core to delivery): Infrastructure/Platform Expert (cloud, deployment, scaling, IaC, runbooks), Senior Build Engineer Expert (code design, patterns, maintainability, refactoring), QA/Test Expert (testing strategy, coverage, edge cases, flakiness), Security Expert (threat models, vulnerabilities, compliance, secrets), SRE/Ops Expert (observability, reliability, alerts, incident response), Data/Analytics Expert (metrics instrumentation, KPI tracking, business intelligence), Architecture Expert (system design, trade-offs, modularity, evolution)
  - **Challenger Layer** (1 persona): Skeptic/Critic that challenges research completeness, contradictions, and assumptions across all layers

  **Default panel — lean, not full.** By default, grill-me and verification at each milestone use a **2-3 persona subset routed to mid-tier models** (e.g., Architecture Expert + Skeptic for architecture milestones; Build Engineer + QA Expert for build milestones). The full 12+ persona frontier ensemble is **opt-in only for high-blast-radius decisions** (new ProductIntent creation, major AaC changes, cross-domain orchestration, regulated-industry compliance gates). This is not a compromise — the 2-3 panel is calibrated for the routine case; the full ensemble is calibrated for the rare decision where it earns its cost. Trust-tiering (FR-GOV-07) further adjusts panel depth: clean-record teams on low-risk surfaces see lighter panels; new teams or high-blast-radius surfaces see deeper panels. Panel depth is configurable per tenant/surface.

  **Cost model:** DT ensemble inference is the platform's largest per-feature cost driver. FR-COST-02 tracks it explicitly. Before any grill-me invocation, the session budget is checked (FR-MOD-08); if budget is near-exhausted, the persona panel degrades gracefully to the minimum viable panel (always ≥1 persona), never to zero. A budget near-exhaustion alert surfaces to the team lead, not a hard mid-sprint kill.

  **Persistence & Learning:** Ensemble is created at ideation and persists through delivery. Each iteration (feature cycle), learnings are fed back via a versioned assumptions file (`dt-assumptions.yaml`) in Git — see FR-IDE-02a. No hand-offs between phases; same experts guide ideation → architecture → build → test → deploy → measure.

- **FR-IDE-02a Digital-twin assumptions file (versioned, human-approved, Git-native).** Each product/app has a `dt-assumptions.yaml` file checked into its repository — the DT ensemble's persistent memory across iterations. Structure: per-persona assumptions with `{id, claim, evidence, confidence, status: validated|disproved|unvalidated, actual, updated}`. After every Measure step, the DT synthesises iteration learnings and proposes a diff to this file (new assumptions, status updates, revised estimates). A human (PO + relevant domain lead) reviews and approves the PR before merge — same workflow as any code change. At the start of each new feature cycle, the DT reads the current file; updated assumptions (e.g., "CAC disproved at $500, actual $750") automatically inform all grill-me questions and economics modelling. Every assumption change is auditable in Git history (who changed it, when, what iteration triggered it). This makes "the DT learns" concrete, auditable, and human-controlled — not a black-box model update.
  
  **Mandate:** Each persona interrogates the idea/implementation from their perspective (party-mode deep-dive per FR-GRILL-04) with explicit cross-layer challenge. Example:  says "TAM=$1B"; Economist says "WTP=$50/mo implies smaller TAM"; Target Customer says "we'd pay $200/mo if X was included"; Infrastructure Expert flags "scaling to 1M users requires rearchitecture, +6 months"—all surfaced for human decision.
- **FR-IDE-03** **Online research & synthesis (distributed, multi-perspective):** Research is conducted **by the full digital-twin agent ensemble + target customer group agents** to ensure business and customer viewpoints are balanced. Each agent leads research on their domain pillar:
  - ** persona:** Market opportunity research (customer pain severity, TAM/SAM/SOM sizing, market readiness, competitive alternatives, wedge validation via review sites, forums, Reddit, customer testimonials)
  - **Economist persona:** Business economics research (unit economics benchmarks from industry, pricing models in comparable products, CAC/LTV benchmarks, retention rates, willingness-to-pay studies)
  - **Domain expert persona:** Technology landscape research (competitive product features, technical delivery, emerging technology maturity, build-vs-buy trade-offs, technical debt in competing solutions)
  - ** persona:** Strategic & macro trends research (market timing/tailwinds, regulatory changes, macro economic factors, competitive funding/trajectory, threat of , adjacencies)
  - **Target customer group agents** (1-3 agent personas representing actual target user segments): Customer voice research (what solutions are customers using today, pain points experienced, willingness to pay, switching costs, feature priorities, customer reviews/ratings of existing solutions, support forums/communities, unmet needs)
  - **Skeptic/Critic persona:** Research comprehensiveness validation (what angles are we missing? what contradictions exist? what assumptions need verification?)
  
  **Research strategy per pillar:** Each agent follows an explicit search strategy (key questions to answer, search terms, required sources, contradiction-resolution triggers). Example for Market/Problem Definition:
  - Customer agents search: "frustrations with current solution X" (Reddit, support forums, review sites, job descriptions showing pain), "switching costs to alternative Y" (pricing, integration effort, retraining)
  -  agent cross-validates: Market size estimates from analyst reports, TAM derived from customer pain severity + willingness-to-pay
  - Contradiction: If  estimates TAM=$1B but customers report willingness-to-pay=$50/mo (implying smaller TAM), surfaced for clarification
  
  **Synthesis:** Agents synthesise findings per pillar into concise, decision-ready summaries with cited sources. Contradictions between business assumptions and customer voice are surfaced explicitly (e.g., "Economist predicts CAC=$500, but target customers report they'd need annual ROI >200% to switch, suggesting CAC must be <$333"). Research is organized per pillar with a "research completeness" score (% of key questions answered, % of contradictions resolved).
- **FR-IDE-04** **Customer insight & market pressure-test (integrated with FR-IDE-03 research):** Capture/ingest primary VoC (interviews with target users, surveys, support tickets, NPS/CSAT, churn notes, user forums) and secondary VoC (online research findings from FR-IDE-03 customer agents — customer reviews, Reddit discussions, support forum complaints, competitor reviews). Synthesise customer needs and pressure-test Pillar 1 (Market): (1) Is the problem real and severe? Do customers agree this is the top problem? (2) What's their current solution and pain with it? (3) Willingness to pay / switching costs? (4) What would make them abandon this solution? Pressure-test business assumptions:  estimated TAM=$1B — customer research shows willingness-to-pay=$X/month — does this reconcile? Grill-me: "Are we solving the right problem for the right people, or building what s think exists but customers don't care about?" Output: Customer needs synthesis + market verdict per target segment, with confidence level (high/medium/low) tied to sample size and source diversity (primary interviews > forum discussions > reviews). Contradictions between business assumptions and customer reality flagged for  review.
- **FR-IDE-05** **Business economics modelling:** Build financial models (P&L, unit economics, CAC/LTV, payback period, gross margin, 3-5 year outlook) anchored to Pillar 2 assumptions. Expose all assumptions; every assumption is challengeable and linked to evidence or flagged.
- **FR-IDE-06** **Business case output — structured structure:** A robust, validated **product strategy** organized by the four pillars. Each pillar section includes: key findings, supporting evidence/sources, assumptions (explicit and challengeable), and a **pillar-pass verdict** (ready / needs work / blocked). The product strategy is generated by AI, hardened by adversarial review from all persona agents, fact-checked, with every claim traceable to evidence or flagged as assumption. A Pillar is "ready" only when: (1) the human has reviewed and accepted it; (2) all high-confidence questions from the corresponding persona have been answered; (3) blocking assumptions have evidence or escalation path. No pillar gates the next (run in parallel), but all four must reach "ready" before specs lock (FR-PD-05).

#### Intent Studio Interactive IDE (14-dimension structured editor with comprehensive UX)

Intent Studio is a structured, multi-dimensional product development IDE based on the Product Foundation Framework with 14 key dimensions organized into 4 pillars. It is NOT a linear form — it's a real-time, interactive editor with clear onboarding, explicit health scoring, real contradiction detection, contextual grill-me challenges, and transparent state management.

**Core model:** 
- **Onboarding:** New users see a welcome screen explaining Intent Studio, the 4 pillars, and an example completed strategy
- **Navigation:** 4 pillar tabs (Market | Economics | Delivery | Organization) + summary view showing all 14 dimensions at a glance
- **Real-time interaction:** Users fill in content across 14 dimensions (can jump between any dimension, non-linear workflow)
- **Persistent state:** Auto-save every 10 seconds; session resumes for 24 hours; explicit save checkpoints with timestamps
- **Health scoring:** Per-dimension health = (Completeness × Confidence) / 100, displayed with formula tooltip and calibration guide
- **Real validation:** System detects high-severity contradictions (block pillar lock) and medium-severity issues (surface in grill-me)
- **Grill-me challenges:** Contextual, dimension-specific questions from digital-twin personas; users can answer, edit assumptions, or escape with logged rationale
- **Locking mechanism:** Lock dimensions at 80%+ health; lock pillars when all constituents locked; approve strategy when all 4 pillars at 100%
- **Progress visibility:** "X of 14 dimensions complete" counter + progress bar in sidebar; overall strategy health gauge

**The 14 Dimensions:**

| **Pillar** | **Dimensions** |
|---|---|
| **Market** (Does it matter?) | 1. Product Vision, 2. Problem Definition, 3. Market Window, 4. Competitive Position |
| **Economics** (Will it grow?) | 5. Revenue Model, 6. Market Size, 7. Launch Plan, 8. Financial Model |
| **Delivery** (Will it work?) | 9. Architecture, 10. Features, 11. Partnerships, 12. Team Structure |
| **Organization** (Can we win?) | 13. Strategic Fit, 14. Value Creation |

- **FR-IDE-06 Onboarding flow (new users only):**
  - **Welcome modal** explains:
    - What Intent Studio is: interactive editor for developing complete product strategy across 4 pillars
    - The 4 pillars: Market (Does it matter?) | Economics (Will it grow?) | Delivery (Will it work?) | Organization (Can we win?)
    - 14 dimensions total with visual layout showing each dimension under its pillar
    - Health scoring formula with example
    - Example completed strategy ("Smart Notifications Product") showing all 14 dimensions filled in
  - **Start Studio button** closes modal and shows main interface
  - Onboarding shown once per user/app; dismissible; can revisit via Help menu

- **FR-IDE-06a Health score transparency (formula, calibration, examples):**
  - **Formula:** Always visible in tooltip format: "Health = (Completeness × Confidence) / 100"
  - **Completeness:** Percentage of required fields filled for this dimension (auto-calculated, 0-100%)
  - **Confidence slider:** Your personal confidence in the accuracy of what you've written (0-100%)
  - **Worked example on first load:** "If you fill 80% of fields (80% completeness) and are 75% confident, health = 60%"
  - **Confidence calibration guide** (always visible below slider):
    - 100%: Certain, tested, proven with data
    - 75%: Confident, based on research + some testing
    - 50%: Moderate, some evidence but gaps remain
    - 25%: Low, mostly assumption, needs validation
    - 0%: No basis, pure guessing
  - **Overall strategy health:** Large gauge in sidebar showing average of all 14 dimension healths with applied bonuses/penalties

- **FR-IDE-07 Save confirmation & session persistence:**
  - **Auto-save** every 10 seconds (debounced); user sees "Saving..." indicator above "Save Checkpoint" button
  - **Green toast notification** on save: "Saved at 3:45 PM"
  - **Last edited timestamp** displayed on each dimension card: "Last edited 2 hours ago by you"
  - **Explicit "Save Checkpoint" button** creates a resumable milestone with timestamp; visible in session header
  - **Session resume message:** "Welcome back! Your progress from [date/time] is loaded." (Sessions persist up to 24 hours)
  - **Unsaved changes warning** if user tries to leave with unsaved edits: "You have unsaved changes. Save before leaving?"

- **FR-IDE-08 14-dimension editor interface (4 pillar tabs, summary view, sidebar UI):**
  - **Left sidebar (persistent):**
    - Progress counter: "X of 14 Complete" with visual progress bar (color: red <40%, amber 40-70%, green ≥70%)
    - Pillar health gauges: 4 mini gauges showing health % for each pillar (Market | Economics | Delivery | Organization)
    - Overall strategy health: Large gauge showing combined average health %
    - Conflicts & Dependencies panel: Lists detected contradictions with severity badge and short description; expandable
  - **Main content area:**
    - **Navigation:** Four tabs (Market | Economics | Delivery | Organization) + Summary tab
    - **Summary tab:** Shows all 14 dimensions at a glance in a grid with mini health gauges, preview text (100 chars), and dimension name
    - **Per-pillar tab view:** Shows 3-4 dimension cards in a grid. Each card includes:
      - Dimension name + icon
      - Health % gauge with color (red <40%, amber 40-70%, green ≥70%); formula tooltip on hover
      - Completeness bar: "X/Y fields filled"
      - Status badge: Not Started | In Progress | Ready | Locked
      - Preview text: First 100 chars of content
      - "Edit" button opening dimension editor modal
    - **Pillar header** (top of pillar tab): Shows pillar name, overall pillar health %, contradiction count, "Lock Pillar" button (enabled if all constituent dimensions ≥80% and no high-severity contradictions)

- **FR-IDE-09 Dimension editor modal (per-dimension interface):**
  - **Header section:**
    - Dimension name + pillar (e.g., "1. Product Vision — Market Pillar")
    - Help text explaining what this dimension is for and why it matters
    - Close button (X)
  - **Content area:**
    - Text inputs and textareas for dimension-specific fields (varies per dimension; see FR-IDE-09a for each)
    - Help text and examples (context-sensitive, shown below each field)
    - Real-time validation feedback: green ✓ for valid/complete fields, red ✗ for incomplete/invalid
  - **Confidence slider section:**
    - Slider from 0–100% with color gradient (red <50%, amber 50-90%, green ≥90%)
    - Numeric input field (alternative input method)
    - **Calibration guide** below slider with examples (same as FR-IDE-06a)
  - **Action buttons (bottom):**
    - "Save Changes" button (saves dimension, closes modal, updates health score)
    - "Get Challenge" button (launches Grill-Me for this dimension only)
    - "Edit Assumption" button (refine assumptions being tested in grill)
    - "Escape with Rationale" button (exit without grill; logged as explicit decision)
  - **Dependencies panel** (right side or expandable): Shows cross-dimension dependencies as list with descriptions; clicking highlights related dimensions in pillar view

- **FR-IDE-09a Real validation engine (5 high-severity contradiction rules):**
  - **Rule 1 — Market-Economics contradiction:** Large market (TAM ≥$100M) but no viable revenue model (LTV/CAC <2:1 or no revenue stream selected)
    - Severity: HIGH (blocks pillar lock); surfaces as red banner with description
  - **Rule 2 — Problem-Positioning mismatch:** Identified pain points have low severity (WTP <$X/month) but launch plan assumes premium pricing or high CAC
    - Severity: HIGH; surfaced in grill-me for Launch Plan review
  - **Rule 3 — Architecture-Team mismatch:** Complex technical architecture (multi-service, novel innovations) but small team (<5) with no specialized expertise listed
    - Severity: HIGH (blocks Delivery pillar); suggested: hire specialist or simplify architecture
  - **Rule 4 — Market Window conflict:** Market readiness or tech maturity <30%, yet launch plan assumes market launch in <6 months
    - Severity: MEDIUM (advisory in Dependencies panel); surfaces in grill-me
  - **Rule 5 — Strategic Fit misalignment:** Product vision or revenue model contradicts stated strategic fit with existing business (flagged for Organization pillar lock)
    - Severity: MEDIUM; requires explicit acknowledgment in grill-me to lock Organization

- **FR-IDE-10 Grill-me system (contextual, dimension-specific questions):**
  - **Persona-mapped grill questions:** Each of 14 dimensions has 3-5 grill questions mapped to specific digital-twin personas
    - Market dimensions: grilled by Product Lead + Skeptic personas
    - Economics dimensions: grilled by Economist + Skeptic personas
    - Delivery dimensions: grilled by Architecture Expert + Build Engineer Expert + Skeptic personas
    - Organization dimensions: grilled by CEO/Board persona + Skeptic persona
  - **Grill flow:** User clicks "Get Challenge" on dimension → modal shows persona card (name, role, avatar, thinking style) → persona asks opening question → user answers in textarea → persona responds with follow-up or confidence feedback → up to 3 exchanges per session
  - **Confidence mechanism:** User rates their confidence in answer via slider (0-100%, same calibration as dimension confidence)
  - **Persona feedback patterns:**
    - High confidence (≥80%) + substantive answer: persona acknowledges ("You've thought this through") → move to next question or finish
    - Low confidence (<50%): persona probes deeper ("What testing have you done?") → follow-up question
    - Evasive/incomplete answer: persona reframes ("Let's be concrete. What's the failure case?") → follow-up
  - **Session output:** Grill session closes with assumption tracker showing all key claims extracted from answers, ranked by confidence (high/medium/low/unaddressed)
  - **Bounded turns:** Max 5 exchanges per grill session (configurable); if not resolved, surfaces as "unresolved issue" for manual review

- **FR-IDE-11 Dimension locking & strategy approval:**
  - **Dimension lock:** Dimension auto-locks when health ≥80% (completeness ≥80% AND confidence ≥80%); user can manually unlock to edit; lock status displayed as "Locked" badge
  - **Pillar lock:** Pillar locks when all 4 constituent dimensions are locked AND no high-severity contradictions detected; requires explicit "Lock Pillar" button click
  - **Strategy approval:** Overall strategy locks when all 4 pillars are locked AND overall health ≥80%; "Approve Strategy" button becomes enabled; clicking generates PDF summary and transitions to "Ready for Execution" state
  - **Unlock mechanism:** User can unlock any dimension/pillar to make edits; editing breaks cascade (dimension unlock → pillar unlocks → strategy unlocks); health score recalculates
  - **Audit trail:** Every lock/unlock action logged with timestamp and user

- **FR-IDE-12a Detailed dimension specifications (14 dimensions with why it matters, what to include, validation rules, grill questions, common mistakes):**

  **Market Pillar — (Does it matter? Does the problem exist, is it severe, is the timing right?)**
  
  1. **Product Vision** — Define mission, ambition, strategic objectives
     - **Why it matters:** The product vision is your north star. Without a clear, differentiated mission, every decision becomes a compromise. This dimension ensures the team agrees on what problem you're *fundamentally* solving and why it matters in 5-10 years.
     - **What to include:**
       - Mission (1-2 sentences): What customer problem are you solving? Why is it important?
       - Ambition (5-10 year vision): What do you want to achieve in 5-10 years? How does this change the market/industry?
       - Strategic Objectives (≥1): What are the 2-3 key objectives you must achieve to win? (e.g., achieve 20% market share, become the category leader)
       - Differentiation claim: What makes this vision unique vs. competitors or incumbent solutions?
     - **Validation rules:** All three required; mission ≤500 chars; ambition articulated clearly; ≥1 strategic objective identified
     - **Grill questions:**
       - "How does this mission differentiate from competitors or incumbents? What would a competitor say is similar?"
       - "Why would this ambition matter in 5 years? What if the market changes?"
       - "Which corporate assets (team, technology, customer base, brand) uniquely position us to achieve this ambition?"
       - "If you achieved your ambition, what would change about the market?"
     - **Common mistakes:**
       - Too vague: "Build a great product that solves customer problems" (not specific enough)
       - No differentiation: "Build the same thing everyone else is building, but better"
       - Unrealistic ambition: "Dominate the global market in 18 months" (not credible)
       - No connection to corporate strategy: Vision contradicts or ignores existing business direction
     - **Cross-dimension dependencies:** ← Problem Definition (should motivate pain points), ← Market Window (should align with macro drivers), → Strategic Fit (should leverage corporate strategy)

  2. **Problem Definition** — Identify pain points, unmet needs, latent desires
     - **Why it matters:** Understanding the customer problem is the foundation of product strategy. If you misidentify the problem or overestimate severity, your entire strategy falls apart. This dimension forces you to articulate the problem clearly, quantify its severity, and ground it in evidence (primary customer research, not assumptions).
     - **What to include:**
       - Pain points (≥3): What are the top 3+ pains customers experience today? How severe is each? (1-10 scale)
       - Unmet needs (≥1): What needs do current solutions NOT address well?
       - Latent desires (≥1): What would customers love to do but can't with current solutions?
       - Evidence source: Primary (interviews/surveys), Secondary (analyst reports/reviews), or Inference (your hypothesis)
       - Quantification: What % of target customers experience this? What's the annual cost/impact of the problem?
       - Willingness to pay (WTP): How much would customers pay to solve this? ($/month or one-time cost)
     - **Validation rules:** All fields required; ≥3 distinct pain points with severity scores; evidence type specified for each; WTP provided or flagged as assumption; total % affected ≥50% of target segment
     - **Grill questions:**
       - "If we solved pain point #1 but not others, would customers switch from their current solution? How many would?"
       - "How did you validate that latent desire is real? What would you test?"
       - "What if this friction is 50% less severe than estimated? Does your business model still work?"
       - "Are you solving the #1 problem for your target customer, or just a nice-to-have?"
       - "What would happen if you over-indexed on one pain point and ignored the others?"
     - **Common mistakes:**
       - Conflating "pain point" with "feature idea": "Customers can't export data as CSV" (feature) vs. "Customers spend 2 hours/week manually porting data to Excel, causing errors and delays" (pain)
       - No quantification: "Customers want faster API responses" (unmeasured) vs. "API latency >500ms causes 30% of requests to timeout, costing $50K/yr in lost transactions"
       - Overestimating WTP: Assuming customers will pay $500/mo when research shows they'd pay $50/mo
       - No primary evidence: Guessing at pain points instead of interviewing 10+ target customers
       - Too broad: "SMBs struggle with accounting software" (entire category) vs. "Accounting teams at 10-50 person companies can't reconcile invoices with bank statements in real-time"
     - **Cross-dimension dependencies:** → Market Window (friction should be addressable now), → Launch Plan (GTM targets high-friction segments), → Architecture (MVP should address ≥80% of friction), → Revenue Model (WTP informs pricing)

  3. **Market Window** — Outline macro factors, regulatory/tech breakthroughs, timing rationale
     - **Why it matters:** Timing is everything. A great product at the wrong time is a failure. This dimension asks: Is the market ready NOW? Are the enabling technologies mature? Are regulatory/macro conditions favorable? What forces are creating urgency?
     - **What to include:**
       - Macro trends (≥2): What economic, industry, or societal trends make this opportunity possible NOW? (e.g., remote work adoption, AI maturity, enterprise spending in this category)
       - Regulatory/tech breakthroughs (≥1): What regulatory change or technology breakthrough enables this product? (e.g., GDPR created demand for privacy tools; transformer models enabled NLP)
       - Market readiness (0-100%): How ready is the market to adopt this? (e.g., are budgets allocated, are decision-makers aware of the need?)
       - Tech maturity (0-100%): How mature is the core technology? Is it proven or experimental?
       - Regulatory readiness (0-100%): What's the regulatory environment? Is it supportive, neutral, or hostile?
       - Urgency drivers: What would force customers to move NOW vs. later?
     - **Validation rules:** ≥2 macro trends articulated; ≥1 regulatory or tech breakthrough; readiness scores provided; average readiness ≥50% (not launching into an immature market); urgency driver identified
     - **Grill questions:**
       - "What's the biggest macro risk that could make this opportunity disappear? (e.g., budget freeze, competitor emerges, regulatory change)"
       - "If we delayed launch 12 months, would we miss the window entirely? Or would it still be available?"
       - "How confident are we about the regulatory timeline? What would cause regulatory to move slower/faster?"
       - "What would have to happen for market readiness to drop below 30%?"
       - "Are the underlying tech enablers truly mature, or are we betting on a tech breakthrough?"
     - **Common mistakes:**
       - "The market is ready whenever we launch" (no market window thinking; everything is always a market opportunity)
       - Overestimating urgency: "Enterprises are desperate for this" (no evidence) vs. "70% of target CIOs cited this as top-3 priority in Gartner survey"
       - Misunderstanding regulatory: Assuming compliance is solved when it's still evolving
       - False urgency: Creating artificial deadline ("We must launch Q2 or the window closes") without data
       - Ignoring macro headwinds: Launching into a recession, budget freeze, or industry contraction
     - **Cross-dimension dependencies:** ← Product Vision (should reinforce urgency), ← Problem Definition (should explain why friction is addressable now), → Competitive Position (inform competitive timing), → Launch Plan (timing assumption affects GTM)

  4. **Competitive Position** — Analyze landscape, identify threats, assess defensibility
     - **Why it matters:** Market attractiveness brings competitors. You need to know WHO your competitors are, what your defensible advantage is, and how long it lasts. This dimension separates products with staying power from me-too commodities.
     - **What to include:**
       - Direct competitors (≥2): Companies solving the same problem the same way. (e.g., for a project management tool: Asana, Monday.com, Jira)
       - Indirect competitors (≥1): Companies solving the same problem differently. (e.g., for task management: email, spreadsheets, Slack)
       - Adjacency threats (≥1): New entrants or adjacent companies that could easily move into this space. (e.g., Microsoft entering project management)
       - Your differentiation (per competitor): What specifically makes you better/different? (must be defensible, not just "better UX")
       - Defensibility score (0-100%): How defensible is your advantage? Can it be copied easily?
       - Moat strength (High/Medium/Low): What creates your moat? (network effects, switching costs, proprietary data, brand, patents, etc.)
       - Timeline to commoditization (years): How long until this is a commodity? (5 years or 50 years?)
     - **Validation rules:** ≥2 direct competitors named; ≥1 indirect competitor named; ≥1 adjacency threat identified; defensibility score ≥50% (else strategy is vulnerable); moat type articulated (not vague); commoditization timeline provided
     - **Grill questions:**
       - "What's ONE thing a competitor could do tomorrow that would completely undermine your advantage?"
       - "If we're right that this market is attractive, why hasn't [well-funded competitor] already built this?"
       - "How easily could a new entrant copy your differentiation? What stops them?"
       - "What would make your moat obsolete? (e.g., technology shift, regulatory change, market consolidation)"
       - "In a price war, can you survive? What's your unit economics if you cut price 30%?"
     - **Common mistakes:**
       - "There is no direct competition" (false; if market is attractive, someone is trying to solve it)
       - Vague differentiation: "Better UX" or "Easier to use" (subjective, easily copied) vs. "Proprietary algorithm that achieved 30% better accuracy than published benchmarks"
       - Ignoring indirect competitors: "Spreadsheets don't count" (they're the primary competitor for many B2B solutions)
       - Short moat: Building a feature-based advantage (easily copied) vs. a data/network/brand advantage (defensible)
       - Wrong time horizon: Planning for permanent advantage in a 5-year commoditizing market
     - **Cross-dimension dependencies:** ← Product Vision (should acknowledge differentiation), → Launch Plan (positioning emphasizes differentiation), → Architecture (architecture embodies moat), → Features (IP strategy protects moat)

  **Economics Pillar — (Will it grow? Can you build a business that scales?)**

  5. **Revenue Model** — Develop models, outline revenue and profitability
     - **Why it matters:** Ideas become businesses when money flows in. You need to articulate how you make money, prove the unit economics work, and ensure it scales. A beautiful product with broken unit economics is a failed business.
     - **What to include:**
       - Revenue model options (≥2): What are 2-3 ways you could monetize? (e.g., SaaS subscription, freemium, usage-based, professional services, licensing)
       - Selected model (1): Which model are you choosing and why?
       - Revenue streams: What are all the ways money comes in? (e.g., subscription + premium features + API access)
       - Pricing approach: Cost+? Value-based? Competitive? Skimming?
       - ARPU (Average Revenue Per User): How much do you make per customer per month/year?
       - CAC (Customer Acquisition Cost): How much does it cost to acquire a customer?
       - LTV (Lifetime Value): How much lifetime revenue does a customer generate? (formula: ARPU × months retained)
       - LTV/CAC ratio: Must be ≥3:1 for sustainable business
       - Payback period: How many months to recover CAC from customer revenue?
       - Gross margin: After COGS, what % remains? (target: ≥70% for SaaS)
     - **Validation rules:** ≥2 model options evaluated; selected model justified; ARPU/CAC/LTV calculated; LTV/CAC ≥3:1 or flagged as "high-risk"; gross margin ≥50% for sustainability
     - **Grill questions:**
       - "If we cut price 50%, does unit economics still work? What's the breaking point?"
       - "What's the minimum scale (users, ARR) for profitability? Is that achievable?"
       - "Are successful competitors running this exact model? What are their unit economics?"
       - "What if CAC is 2x higher than projected? Does the model still work?"
       - "How would you defend against price pressure from larger competitors?"
     - **Common mistakes:**
       - "We'll make money through ads" (high risk; ad market is commoditizing; requires massive scale)
       - Unrealistic ARPU: Pricing at $100/mo when market research shows customers would pay $10/mo
       - Ignoring CAC: Assuming acquisition will be free or cheap when customers are expensive to reach
       - LTV/CAC < 3:1: Unsustainable unit economics that require constantly raising prices or cutting CAC
       - No gross margin thought: Not considering COGS or unit cost scaling; "We'll figure it out later"
     - **Cross-dimension dependencies:** ← Problem Definition (pricing should align with WTP), ← Market Size (TAM must support unit economics at scale), → Launch Plan (must achieve CAC assumption), → Financial Model (unit economics inform burn timeline)

  6. **Market Size** — Size market, identify segments, assess barriers
     - **Why it matters:** A profitable business in a tiny market is still a niche. You need to understand your addressable market: how big is it, how fast is it growing, and which segments are most attractive. This informs capital requirements and growth expectations.
     - **What to include:**
       - TAM (Total Addressable Market): What's the annual revenue spent on this problem TODAY? ($ or # of addressable customers)
       - SAM (Serviceable Available Market): What % of TAM can you reasonably reach with your business model? (e.g., SaaS in US = SAM)
       - SOM (Serviceable Obtainable Market, 5-year): What % of SAM do you expect to capture in 5 years? (realistic: 5-15%)
       - Market growth rate: How fast is this market growing annually? (%) If declining, why?
       - Customer segments (names, sizes, pain intensity): Which segments make up the market? (e.g., Fortune 500 vs. SMB vs. startup) Who has the most severe pain?
       - Barriers to entry: What stops new entrants? (capital, switching costs, expertise, distribution, etc.) How defensible is the market?
       - Primary segment: Which segment are you targeting first? Why? (highest pain, easiest to reach, highest WTP?)
     - **Validation rules:** TAM ≥$100M (below this is niche, not venture-scale); segments total ≥75% of TAM; growth rate ≥0% (avoid declining markets); primary segment identified with clear reasoning; ≥2 barriers to entry identified
     - **Grill questions:**
       - "How certain are you about TAM? What would make it 10x smaller? (e.g., market shrinking, competitors owning it)"
       - "If top 3 competitors target this same segment, can you still achieve SOM?"
       - "What's the primary barrier protecting this market from commoditization?"
       - "Is your primary segment the highest pain or the easiest to reach? Should you reconsider?"
       - "What if market growth stalls? Is your business still viable?"
     - **Common mistakes:**
       - TAM overestimation: "Total software market is $X, we'll get Y%" (too broad; must be problem-specific)
       - Ignoring competition: Assuming you'll capture SOM without competition
       - Wrong segment: Targeting Fortune 500 (hard to reach, long sales cycle) when SMBs have same pain + easier sales
       - No growth rate analysis: Assuming market will grow forever; ignoring maturation/decline cycles
       - Forgetting existing competition: Market size already includes major existing players; your SOM is net of them
     - **Cross-dimension dependencies:** ← Problem Definition (size should correlate with pain magnitude), → Launch Plan (segment selection drives GTM), → Financial Model (market opportunity scales capital requirement), ← Competitive Position (size after competition)

  7. **Launch Plan** — Specify segments, pricing, marketing plan, CAC estimation
     - **Why it matters:** A great product unseen is worthless. Launch plan converts strategy into GTM execution. It answers: Which customer will we reach FIRST? How will we reach them? What will they pay? Can we afford the customer acquisition?
     - **What to include:**
       - Primary segment (from Market Size): Which of the identified segments are you targeting first? Why this one?
       - Positioning statement: One sentence summary of what you offer and why it matters to this segment (e.g., "The only real-time collaboration tool for remote engineering teams")
       - Price point: What will you charge? $/month or $/year or one-time?
       - Pricing strategy: Cost+ / Value-based / Competitive anchoring / Skimming / Penetration?
       - GTM motion (go-to-market): Direct sales? Self-serve? Channel (resellers/partners)? Or hybrid?
       - Marketing channels: How will you reach customers? (e.g., paid ads, content marketing, sales outreach, partnerships, events) What's the CAC per channel?
       - Blended CAC: What's your overall CAC across all channels?
       - Time to first customer: How long to acquire first paying customer? (weeks vs. months matters for burn rate)
     - **Validation rules:** Primary segment selected; positioning distinct from competitors; pricing aligns with Revenue Model ARPU (can't charge $100 if ARPU is $50); CAC ≤(ARPU × 12 / 3) for 3:1 LTV/CAC; ≥2 marketing channels identified with CAC estimates
     - **Grill questions:**
       - "If your primary segment won't adopt at your price, do you have plan B? (segment or price change?)"
       - "Given your marketing budget, can you actually achieve your blended CAC?"
       - "What's the competitive response when you enter this segment? How will they defend?"
       - "How long until first customer? What if it's 3x longer than estimated?"
       - "Which marketing channel gives the best unit economics? Can it scale?"
     - **Common mistakes:**
       - "Everyone is our customer" (no GTM; too broad; can't afford to acquire everyone)
       - Misaligned pricing: Saying ARPU=$100 but charging customers $50
       - Unrealistic CAC: Assuming brand-new company will achieve CAC comparable to incumbents
       - Wrong GTM motion: Picking self-serve for a complex enterprise sale (or vice versa)
       - No contingency: "We'll achieve CAC of $50 or the business fails" (brittle; need Plan B)
     - **Cross-dimension dependencies:** ← Market Size (segment selection), ← Revenue Model (pricing, CAC assumptions), ← Competitive Position (positioning vs. competitors), → Financial Model (marketing budget and CAC trajectory affects burn rate)

  8. **Financial Model** — Develop 5-year financials, capital requirements, profitability timeline
     - **Why it matters:** Revenue projection and unit economics are hypotheses. The financial model tests whether those hypotheses create a sustainable business: How much capital do you need? How long until profitability? What does the P&L look like year-by-year? This model is the proof point for investors and internal stakeholders.
     - **What to include:**
       - 5-year revenue projection (by year): Year 1-5 ARR projected (based on customer acquisition, ARPU, retention)
       - COGS scaling: How does cost of goods/services scale with revenue? (labor, infrastructure, licensing, etc.)
       - OpEx breakdown: What are your operating expenses by year? (R&D, Sales, Marketing, G&A, etc.)
       - Gross margin: (Revenue - COGS) / Revenue by year
       - Payback period: Months to recover customer CAC from subscription revenue (example: CAC $1000, ARPU $100/mo = 10 month payback)
       - Break-even timeline: When does cumulative cash flow turn positive? (months)
       - Cumulative capital requirement: Total cash needed to reach break-even or profitability target
       - 5-year EBITDA margin: Profitability by year 5 as % of revenue
       - Burn multiple: Cumulative investment / Year-5 revenue; lower is better (shows efficiency)
     - **Validation rules:** Revenue projections grounded in Launch Plan CAC/retention assumptions; COGS aligns to Revenue Model; OpEx reasonable for team size (can't have 5 engineers + $10M OpEx); break-even <5 years preferred (investors skeptical of longer timelines); burn multiple <3x (high burn rate is red flag)
     - **Grill questions:**
       - "What happens to payback if CAC is 50% higher? 100% higher? Is the business still viable?"
       - "How certain are your revenue projections? What would make them wrong by 50%?"
       - "What's the biggest OpEx driver? Can it scale? (e.g., sales team grows with headcount, but product scales with users)"
       - "Is capital requirement realistic? Have you built similar products before?"
       - "What's your path to 50% EBITDA margin by year 5? When do you expect profitability?"
     - **Common mistakes:**
       - Unrealistic growth: "We'll acquire 10K customers in year 1" without clear CAC + marketing budget
       - Ignoring COGS: "Software is high-margin, we don't need to model COGS" (ignores infrastructure, support, hosting costs)
       - Fixed OpEx thinking: Assuming flat team size as revenue grows 10x
       - No sensitivity analysis: Not testing what happens if assumptions are 50% wrong
       - Cherry-picking timeline: "We'll be profitable by year 3 by cutting spending" (doesn't align with growth assumptions)
     - **Cross-dimension dependencies:** ← Revenue Model (revenue assumes ARPU, CAC), ← Market Size (revenue assumes SOM), ← Launch Plan (assumes GTM CAC and acquisition pace), → Strategic Fit (capital efficiency and organizational structure)

  **Delivery Pillar — (Will it work? Can you technically build and operate this?)**

  9. **Architecture** — Define technical architecture, innovations, scalability
     - **Why it matters:** Great ideas become great products through good architecture. You need to articulate: How will you build this? What's the tech stack? What are your biggest technical risks? What innovations will you need? This dimension ensures you can actually deliver what you promised.
     - **What to include:**
       - Architecture description: Monolith? Services? Serverless? Hybrid? Why this choice? (trade-offs: simplicity vs. scalability)
       - Tech stack: Languages, frameworks, databases, platforms, infrastructure (cloud provider). Justify each choice.
       - Scalability plan: How will you scale to handle 10x load? 100x? What breaks at each scale point?
       - Top 3-5 technical risks: What could go wrong? (name, likelihood 0-100%, impact if it occurs, mitigation strategy)
       - Core innovations: What's novel about your approach? (algorithm, architecture pattern, integration method, etc.) Is it patentable? Build vs. buy vs. partner?
       - Technical debt acceptance: What are you knowingly NOT doing in MVP? (e.g., comprehensive monitoring, internationalization, mobile support)
     - **Validation rules:** Architecture documented and justified; ≥1 core technical risk identified with mitigation; ≥1 core innovation articulated with defensibility assessment; scalability plan covers 10x + 100x scenarios; tech stack choices justified (not "we'll use X because everyone else does")
     - **Grill questions:**
       - "What's the riskiest technical assumption in this design? How will you validate it? (Can you build a proof-of-concept?)"
       - "If your core innovation doesn't work, is there a fallback? Or is the entire business dependent on it?"
       - "Can you build this in the timeline implied by financials? What could cause delay?"
       - "At what scale does this architecture break? What's the re-architecture path?"
       - "Are there regulatory/compliance constraints on your tech choices? (data residency, encryption, audit logging)"
     - **Common mistakes:**
       - "We'll use the latest/hottest technology" (without understanding trade-offs; newer ≠ better)
       - Overengineering for scale: Planning for 100M users when projecting 10K users in year 1
       - Underestimating infrastructure complexity: "We'll just use the cloud" (ignoring deployment, monitoring, disaster recovery, cost)
       - Single points of failure: "Only engineer X knows how to deploy" or "Only one database, no redundancy"
       - "We'll pay technical debt later" (rarely happens; debt compounds; design decisions early matter)
     - **Cross-dimension dependencies:** ← Problem Definition (architecture should address all pain points), ← Product Vision (should embody mission), ← Competitive Position (architecture supports defensible moat), → Features (features must be technically feasible), → Team Structure (team expertise matches architecture complexity)

  10. **Features** — Define MVP, roadmap, IP strategy
      - **Why it matters:** What you build (and what you DON'T build) determines success. Features are the manifestation of your strategy. You need to define: What's the minimum set to prove the strategy? What's the roadmap to full vision? What IP are you creating?
      - **What to include:**
        - MVP features (list, prioritized Must-have/Nice/Future): What are the core features? Which are essential for launch? Which can wait? (typically 3-5 must-haves for MVP)
        - MVP rationale: Why these? Why not others? (grounded in pain point prioritization from Problem Definition)
        - Feature roadmap (12mo/24mo/5yr phases): What comes post-MVP? In what order?
        - IP opportunities: What's defensible? Patents (algorithms, novel approaches)? Trademarks (brand)? Trade secrets (data, processes)?
        - IP filing timeline: When do you file? (before launch? after validation? never?)
        - Non-MVP scope (explicitly called out): What are you knowingly NOT building initially? (e.g., mobile, integrations, reporting)
      - **Validation rules:** MVP is achievable in <6 months with team size; MVP addresses ≥80% of problem friction; ≥1 defensible IP identified; roadmap is grounded in prioritization (not "everything is must-have"); trade-offs are explicit
      - **Grill questions:**
        - "If you shipped 50% fewer MVP features, would customers still find value? What's the absolute minimum?"
        - "Which feature, if a competitor copied it, would tank your moat? Is that feature in MVP or roadmap?"
        - "If a competitor patents your core innovation first, what's Plan B? (Can you design around it?)"
        - "How does your feature roadmap serve your 5-year vision? (Or is it reactive/feature-driven?)"
        - "What are you knowingly deferring? Will that bite you later? (e.g., internationalization, mobile, compliance)"
      - **Common mistakes:**
        - "We'll build everything in MVP" (no; scope creep kills timelines and budgets)
        - Features solving problems that don't matter: "We have 10 features, but customers only use 2 because those solve their pain"
        - No IP strategy: Creating defensible IP but not protecting it (patent filing too late, no IP carve-outs)
        - IP strategy without technical defense: Filing patents on obvious ideas competitors easily invent around
        - Features that don't serve the moat: Building stuff that's nice-to-have but doesn't strengthen defensibility
      - **Cross-dimension dependencies:** ← Architecture (features must be technically feasible given stack choices), ← Problem Definition (features should address friction in priority order), ← Launch Plan (MVP features enable positioning story), → Team Structure (feature complexity determines team size/expertise)

  11. **Partnerships** — Identify partners, assess resilience, lock-in risks
      - **Why it matters:** Most products require partners: payment processors, infrastructure providers, distribution channels, integration partners. You need to understand: Who are they? How dependent are you? What if they disappear or compete with you?
      - **What to include:**
        - Critical partners (by type): Payment processors? Cloud infrastructure? Distribution? Data providers? Compliance partners? (list name, capability, criticality)
        - Essentiality assessment: Can the product work without this partner? (Essential vs. Nice-to-have)
        - Partnership model: Reseller? Revenue share? Technology integration? Joint GTM?
        - Commercial terms: Revenue share split? Lock-in duration? Renewal process? (e.g., "70/30 split, auto-renews annually, 90-day termination clause")
        - Partnership status: Locked in (contract signed)? In negotiation? Not approached?
        - Switching cost: How expensive would it be to replace this partner? (cost, timeline, customer impact)
        - Contingency plan: If critical partner disappears, what's the fallback? (alternative provider exists? can you build it?)
      - **Validation rules:** ≥1 critical partner identified; no single points of failure (if critical partner disappears, business survives); partnerships locked in pre-launch; switching costs quantified; contingency plans exist for essential partners
      - **Grill questions:**
        - "If your critical payment processor disappears tomorrow, can you still process transactions?"
        - "Are your partners incentivized to help you succeed, or treat you as low-priority? (Big companies often depriorize small customers)"
        - "Could a partner become a competitor? (e.g., AWS started as infra, now competes in every vertical)"
        - "What if partnership terms change? (price increase, feature deprecation, TOS change)?"
        - "How many partners can you sustain operationally? (Managing partnerships is work)"
      - **Common mistakes:**
        - "We depend entirely on Partner X; they're committed to us" (no; big partners pivot; get it in writing)
        - Ignoring partner incentives: Assuming partner benefits from your success (they may not; align incentives or expect underinvestment)
        - No contingency: "This is the only provider of this capability" (research alternatives before partnership)
        - Underestimating partnership overhead: "We'll just integrate and forget" (partnerships need ongoing management, escalation, growth planning)
        - "Our partner will help us scale" (no; partners help if you're strategic to them; if you're 0.1% of their revenue, don't expect white-glove support)
      - **Cross-dimension dependencies:** ← Architecture (partnerships provide capabilities, integrations, infrastructure), ← Market Size (distribution partners reach segments), ← Launch Plan (channel partners enable GTM), → Team Structure (partnership management requires people/process)

  12. **Team Structure** — Define team structure, expertise, hiring, governance
      - **Why it matters:** Ideas and strategies are executed by people. You need the right team with the right expertise in the right structure. Team shortages are the #1 reason products fail post-launch.
      - **What to include:**
        - Org blueprint: Core roles needed. (e.g., VP Product, Chief Architect, VP GTM, CFO-level Finance) Initial team size (MVP launch: typically 4-8)
        - Key expertise assessment: What expertise is on the team NOW? What's missing? (e.g., "We have strong engineers but no ML/AI specialist")
        - Expertise by function: Product (roadmap, requirements)? Engineering (architecture, execution)? GTM (positioning, sales, marketing)? Finance (modeling, investor relations)? Ops (hiring, culture, finance)?
        - Hiring plan: Year-by-year team additions. (e.g., Y1: add VP GTM + 2 engineers; Y2: add 5 engineers + finance person)
        - Governance model: Who decides what? (founder consensus? CEO veto? working groups?) How often do you sync? (weekly? weekly per function + monthly cross-functional?)
        - Performance metrics: How do you measure team health? (retention, OKRs, velocity, quality, customer satisfaction)
        - Leadership bench strength: If key person leaves, is there a successor? (key person risk is critical early)
      - **Validation rules:** Core functions represented (product, engineering, GTM, ops/finance); team size right-sized for MVP timeline and complexity; expertise gaps explicitly acknowledged and hiring plan addresses them; governance model is clear (avoid "we'll figure it out as we grow"); key person risks mitigated
      - **Grill questions:**
        - "If your lead engineer leaves, can the team survive? (Do others understand the architecture?)"
        - "What's your biggest expertise gap? How critical is it? When will you hire to fill it?"
        - "Is your governance structure appropriate for this complexity? (Early stage: maybe founder-decides is fine. Complex product: need more structure)"
        - "Can you retain your team? (What's your compensation plan? Career path? Equity vesting?)"
        - "Do you have the GTM expertise in-house, or are you dependent on a contractor/advisor?"
      - **Common mistakes:**
        - "We don't need finance/ops people yet" (yes, you do; poor financial planning/operations kill products post-launch)
        - All-engineer team: "We're all technical; we'll figure out GTM" (GTM is a specialized skill; most engineers aren't good marketers)
        - Unfilled critical role: "We need an architect but we'll hire one eventually" (risk; hire before launch)
        - No retention plan: "We'll figure out equity and compensation after Series A" (best people leave; retention matters now)
        - Org structure mismatch: "Everyone reports to the CEO" (works for 5 people; doesn't scale to 15+)
      - **Cross-dimension dependencies:** ← Architecture (expertise must match technical complexity; simple monolith = smaller team than services), ← Launch Plan (GTM expertise required; if complex GTM, hire specialist), ← Financial Model (team costs are typically 60%+ of OpEx; size must match burn rate)

  **Organization Pillar — (Can we win? Does this fit with who we are as an organization?)**

  13. **Strategic Fit** — Identify corporate assets, strategic fit, portfolio impact
      - **Why it matters:** A great product in the wrong company is a misfit. You need to understand: What assets does the company have that give you an unfair advantage? Does this product complement or cannibalize the existing business? Can the company culturally/strategically support this?
      - **What to include:**
        - Corporate assets to leverage: What does the company have that gives you advantage? (customer base, brand, distribution, data, IP, manufacturing, partnerships, talent, financial resources) Quantify the advantage. (e.g., "Existing 50K SMB customer base can be upsold at <$500 CAC vs. market CAC of $2K")
        - Strategic fit assessment: Strong/Medium/Weak/Misaligned. (Strong = company's strategic direction; Misaligned = contradicts portfolio strategy)
        - Portfolio implications: Does this complement existing business (strengthen together)? Compete (same segment, different approach)? Cannibalize (steal revenue from existing product)?
        - Asset leverage magnitude: If you don't leverage corporate assets, what's the competitive disadvantage?
        - Downside scenario: If this product fails, what's the impact on existing business? (brand risk? customer confusion? demoralization?)
      - **Validation rules:** ≥2 corporate assets identified and quantified; strategic fit ≥ Medium for approval (Weak/Misaligned needs executive exception); cannibalization risk acknowledged (if any); asset leverage is material (not token)
      - **Grill questions:**
        - "If this succeeds, does it strengthen the existing business or cannibalize it? What's the net?"
        - "Are there corporate assets you're NOT leveraging? Should you be?"
        - "What's the downside to the portfolio if this product fails? (stock impact, brand risk, customer confusion)"
        - "Is the company's culture/values aligned with this product? (e.g., privacy-focused company building surveillance product?)"
        - "If this competes with existing business, how do you manage that? (Separate P&L? Different GTM?)"
      - **Common mistakes:**
        - "We'll leverage the customer base later" (no; if not leveraged at launch, it rarely happens; path dependency)
        - Ignoring cannibalization: "We'll figure it out" (cannibalization kills IRR; model it explicitly)
        - Assuming company will adapt: "The company culture will change" (culture is sticky; misalignment is real risk)
        - Not leveraging unique assets: "We don't need the corporate brand" (if available, use it)
        - Strategic misalignment: Entering market that contradicts core strategy without executive buy-in
      - **Cross-dimension dependencies:** ← Product Vision (should align with corporate strategic direction), ← Competitive Position (corporate assets support defensible moat), ← Financial Model (asset leverage reduces capital requirement), ← Revenue Model (pricing and LTV informed by ability to leverage existing customer base)

  14. **Value Creation** — Assess societal/stakeholder impact, ESG, compliance
      - **Why it matters:** Beyond the business model, this product will impact employees, customers, society, and the environment. You need to articulate that impact explicitly and understand: Does it create value beyond profit? Are there compliance or regulatory risks?
      - **What to include:**
        - Social impact goals (≥1): Does this product create social value? (e.g., improve accessibility for disabled users, provide low-cost alternative to expensive solution, create jobs, empower underserved populations)
        - Environmental impact goals (≥1): Does this product have environmental impact? (positive: reduce carbon; negative: hardware, servers, supply chain) Quantify if possible.
        - Governance impact goals (≥1): Does this product improve governance? (data transparency, decision-making, accountability, compliance, security)
        - Stakeholder value prop: What value does this create for employees? Customers? Community? (beyond founder profit)
        - Compliance landscape: What regulations apply? (data privacy: GDPR, CCPA, PIPEDA; labor: wage laws, safety; industry-specific: healthcare, finance, energy)
        - Regulatory timeline: What regulations are coming that could affect you? (1yr, 3yr, 5yr horizon)
        - Worst-case social/environmental outcome: What could go wrong at scale? (e.g., algorithm bias, job displacement, environmental degradation)
      - **Validation rules:** ≥3 impact goals articulated (social, environmental, governance); at least one is primary (not just token); compliance landscape assessed; no unmitigated legal/regulatory blocker; worst-case scenario acknowledged and mitigated
      - **Grill questions:**
        - "If you had to choose between maximum profit and positive social impact, where do you land? (Is the product aligned with that?)"
        - "What's the worst-case social or environmental outcome at scale? How do you prevent it?"
        - "Are you prepared for future regulation? (e.g., data residency laws, AI regulation)"
        - "Does this product reflect company values? (authentic or marketing speak?)"
        - "Who benefits from this product? Who might be harmed? (Is there equity in the value creation?)"
      - **Common mistakes:**
        - "We'll worry about impact after profitability" (no; problems compound; build ethics in from day 1)
        - Ignoring regulatory risk: "Regulations will probably not apply" (assume they will; plan for them)
        - Vague impact: "We'll create social good" (with no specifics or measurement)
        - Overlooking second-order effects: "Our product is good, so impact is good" (consider supply chain, data use, customer impact)
        - No Plan B for regulation: "Regulation will never reach us" (prepare for regulatory change)
      - **Cross-dimension dependencies:** ← Product Vision (should reflect impact ambition), ← Launch Plan (target segment should benefit from positive impact), ← Team Structure (team composition should reflect diversity goals), ← Architecture (must support compliance/regulatory requirements)

- **FR-IDE-13 User workflow (Intent Studio → Grill-Me pipeline):**
  1. **Onboarding (first time only):** User sees welcome modal explaining Intent Studio, 4 pillars, 14 dimensions, health score formula, and example strategy
  2. **Start Studio:** User clicks "Start Studio" to dismiss onboarding and enter main interface
  3. **Main interface loads:** Summary view shows all 14 dimensions at a glance with mini health gauges, preview text, status badges
  4. **Navigate to pillar tab:** User clicks Market/Economics/Delivery/Organization tab to drill into 3-4 dimension cards per pillar
  5. **Edit dimension:** User clicks "Edit" button on dimension card → Dimension editor modal opens showing:
     - Dimension name, help text, and why it matters
     - Input fields for this dimension (varies per dimension)
     - Confidence slider with calibration guide
     - Green/red validation feedback (real-time)
  6. **Fill dimension:** User enters content, adjusts confidence slider (0-100%), sees health score update in real-time
  7. **Save dimension:** User clicks "Save Changes" → modal closes, dimension card updates with new health score, progress counter increments
  8. **Auto-save confirmation:** Green toast appears: "Saved at 3:45 PM"; last-edited timestamp updated on dimension card
  9. **Repeat for all dimensions:** User cycles through pillars, filling dimensions until pillar health ≥80%
  10. **Resolve contradictions:** System detects high-severity contradictions and displays red banner; user must resolve before pillar lock
  11. **Lock pillar:** When all constituent dimensions ≥80% and no high-severity contradictions, user clicks "Lock Pillar" → pillar becomes read-only
  12. **Repeat for all 4 pillars:** User locks Market, Economics, Delivery, Organization pillars
  13. **Approve strategy:** Once all 4 pillars locked and overall health ≥80%, "Approve Strategy" button becomes enabled
  14. **Optional: Grill weak dimensions:** At any point, user can click "Get Challenge" on a dimension → launches Grill-Me for that dimension
  15. **Grill-Me session:** User answers adversarial questions, rates confidence, sees persona feedback, optionally edits assumptions
  16. **Return from Grill-Me:** Dimension health re-scored based on confidence improvements; user can unlock and revise if desired
  17. **Final approval:** User clicks "Approve Strategy" → generates PDF summary, transitions to "Ready for Execution" state
  18. **Session resume:** If user leaves, session auto-saves every 10 seconds; can resume within 24 hours with "Welcome back!" message

### 8.2 Grill-me engine (robust, fair, deep)

- **FR-GRILL-01** A first-class adversarial questioning engine that interrogates ideas, specs, architecture, and plans **organized by the four pillars (Market / Economics / Delivery / Organization)**. Robust (covers the high-stakes ambiguities per pillar), fair (argues to strengthen, acknowledges good answers), deep (follows the decision tree — when an answer opens a branch, it pursues it).
- **FR-GRILL-01a Pillar-specific grill questions:** Each persona agent leads grill pass on their pillar with high-stakes questions:
  - **Market ( + Skeptic):** Is the pain point real and severe? Do customers agree this is their biggest problem? What could be simpler/more compelling? Why would this be easy to abandon?
  - **Economics (Economist + ):** At what scale does this business become profitable? What drives unit economics? How fast can we grow? What are the unit-economic failure modes?
  - **Delivery (Architect + Domain Expert):** What's the riskiest technology/dependency? What's the hardest part to build? What could break at scale? Do we have the right expertise?
  - **Organization (Board Member + CEO):** How does this strengthen our moat? What's the worst case if we don't do this? How does this defend against ? What if a competitor does this first?
- **FR-GRILL-02** **Keep-asking with escape:** continues until blocking unknowns per pillar are resolved, but the human can always **escape** with a decision that is **logged** as an explicit, owned choice (never silently dropped). Escaped issues are escalated by pillar severity.
- **FR-GRILL-03** **One question at a time, with a recommended answer** and rationale; self-answers what it can from context first (extends the `sdlc-clarifier` pattern with fairness and escape controls).
- **FR-GRILL-04** **T-shaped depth:** broad "party-mode" multi-persona grilling per pillar for breadth, plus specialist deep-dive grilling on the riskiest pillar topic (determined by the persona ensemble: e.g., if Delivery is the constraint, deep-dive there; if Market is unproven, deep-dive there).
- **FR-GRILL-05** Every grill session and its resolutions are captured as decisions with provenance (which persona asked, which human answered, timestamp) and optionally saved as reusable learning notes. Resolutions are linked to their pillar section in the product strategy.
- **FR-GRILL-06 Bounded adversarial discussion (configurable turn cap).** Automated adversarial / multi-persona ("party-mode") agent discussion **per pillar** runs to convergence **or to a configurable maximum number of turns**, whichever comes first. If consensus is not reached within the cap, the discussion **stops and is flagged as an unresolved issue for a human decision** — it never loops indefinitely. The cap is per-tenant/per-stage/per-pillar configurable; the truncated transcript and the open question are surfaced, not discarded. (Directly addresses the recursive-agent-loop failure mode.)

#### Grill-Me Interactive IDE (2-column adversarial Q&A with assumption tracking)

The grill-me engine surfaces as a conversational, back-and-forth IDE where users answer adversarial questions, calibrate confidence, and track assumption validation across a panel of digital-twin personas.

- **FR-GRILL-07 Two-column IDE layout (Q&A conversation | context & history panel):**
  - **Left column — Adversarial Q&A conversation flow:**
    - **Persona card header:** Avatar (emoji or icon), persona name, role title (e.g., "Sarah Chen — Staff Engineer"), one-line thinking style ("focuses on technical risk and scalability")
    - **Question display:** The adversarial question presented in quotation format with full context/framing (e.g., "You said this will scale to 1M users. What's the riskiest component, and how will you verify it holds at scale?")
    - **Background text (italic, smaller):** Why this question matters (e.g., "Delivery depends on unproven infrastructure assumptions")
    - **Answer textarea:** User types response with real-time character count (no limit, but >500 chars encouraged for depth)
    - **Confidence slider (FR-GRILL-08):** Visual slider from 0–100% with color feedback (red <50%, amber 50-90%, green ≥90%) and calibration guide ("100% = certain, tested, proven; 50% = guessing, needs research; 0% = no idea")
    - **Action buttons:**
      - "Answer" (submit response, proceed to next question or persona follow-up)
      - "Edit Assumption" (refine the underlying assumption the question challenges)
      - "Get Hint" (AI suggests answer directions without spoiling depth)
      - "Escape with Rationale" (exit grill early, provide reasoning, logged as explicit decision)
    - **Q&A history (collapsible section below actions):** Timeline of past exchanges in this session (e.g., "Q1:  asked about TAM. You answered: '$500M market opportunity based on...'. Confidence: 75%.  follow-up: 'How did you size it?'")

  - **Right column — Context & assumption tracking panel:**
    - **Session info box:**
      - Feature name (read-only, from Intent Studio)
      - Panel type (Lean 2-3 / Full 12+, from config)
      - Case type (Design / Risk Assessment / Edge Cases)
      - Progress counter (e.g., "Question 3 of 12")
      - **Overall confidence gauge** (large percentage + color bar, aggregated from all user confidence ratings)
    - **Assumption tracker (collapsible):** List of 5–7 key assumptions being challenged in the grill session:
      - Assumption statement (e.g., "The payment processor can handle 10K TPS without queuing")
      - Color badge: green (high confidence, validated), amber (medium confidence, some evidence), red (low confidence, needs validation), slate (not yet addressed)
      - Click to jump to the question about this assumption
      - User can edit assumption inline with expanded reasoning
    - **Q&A history timeline (collapsible):** Chronological view of all exchanges (persona question → user answer + confidence → persona response/follow-up or next question)
    - **Persona panel (collapsible):** Show the 2-3 (Lean) or full personas in the session:
      - Persona card per entry: name, role, avatar
      - Question count for each persona (e.g., "Architecture Expert: 4 questions")
      - Expertise summary (e.g., "Focuses on system design trade-offs, modularity, and scalability")

- **FR-GRILL-08 Confidence slider pattern & visual calibration:**
  - Slider with numeric input (both supported)
  - Color gradient: red (0–49%, "uncertain"), amber (50–89%, "moderate confidence"), green (90–100%, "high confidence")
  - Calibration guide (always visible, non-intrusive): "What does your confidence % mean?" with examples:
    - 100%: "Certain, tested in production, proven with data"
    - 75%: "Confident, based on research + some testing"
    - 50%: "Moderate, some evidence but gaps remain"
    - 25%: "Low, mostly assumption, needs validation"
    - 0%: "No basis, pure guessing"
  - Slider value stored with every answer; confidence history visible in Q&A history

- **FR-GRILL-09 Assumption tracking & color-coding:**
  - Assumptions extracted from user answers (AI-identified key claims)
  - Each assumption tagged with the user's confidence from the answer (inherit slider value)
  - Color-coded in assumption tracker: green (high confidence), amber (medium), red (low), slate (not yet addressed in grill)
  - User can manually edit assumption text and rationale
  - At session end, assumption tracker is the output (FR-GRILL-12)

- **FR-GRILL-10 Persona feedback & follow-up loop:**
  - After user submits answer (with confidence), the selected persona responds:
    - If confidence is high (≥80%) and answer is substantive: persona acknowledges ("You've thought this through well") and moves to next question OR
    - If confidence is low (<50%): persona probes deeper ("Help me understand the basis for this. What testing have you done?") — follow-up question in same session OR
    - If answer is evasive/incomplete: persona reframes ("Let's be concrete. What's the failure case?") — follow-up
  - Follow-ups are bounded by FR-GRILL-06 turn cap; after N exchanges, unresolved assumptions are flagged for manual review

- **FR-GRILL-11 Session persistence & resume:**
  - Grill session state (persona, Q&A history, user answers, confidence ratings, assumptions tracker) persisted in session storage
  - User can pause grill, leave, and resume later (24-hour window)
  - Resuming displays last unanswered question and full Q&A history for context

- **FR-GRILL-12 Grill session output (decision record & assumption validation log):**
  - When user completes all questions (or escapes with rationale), session generates:
    - **Decision record** with all Q&A pairs: question → user answer → confidence → persona follow-up → resolution
    - **Assumption validation log:** all extracted assumptions ranked by confidence (high/medium/low/unaddressed)
    - **Unresolved issues list:** assumptions below confidence threshold or flagged by persona as needing validation
    - **Explicit rationale** if user escaped early (logged as decision)
    - **Lock assumptions** button: user confirms assumptions, session closed, output ready for handoff to next phase (specs, architecture, implementation)
  - Output versioned in Git as a `grill-session.yaml` artifact with full provenance (who, when, which personas, which feature intent)

- **FR-GRILL-13 User workflow (Grill-Me session):**
  1. User starts grill session from Intent Studio (FR-IDE-10)
  2. First persona asks opening question (pillar-specific from FR-GRILL-01a)
  3. User answers, rates confidence via slider
  4. Persona responds with feedback or follow-up (or next question)
  5. Cycle repeats until all pillars covered or user escapes
  6. System flags low-confidence or unresolved assumptions (assumption tracker, right panel, red badges)
  7. User reviews assumption tracker; can edit assumptions with refined rationale
  8. User clicks "Lock Assumptions" → session closes, output generated, assumption record versioned in Git

### 8.3 Product definition

- **FR-PD-01** Capture/generate the **product structure** (NEW APP track): features, capabilities, requirements (REQ-IDs), business rules (BR-IDs), acceptance criteria, numeric NFR thresholds (no vague "fast"). Requirements generation is informed by the RE graph of existing enrolled apps to identify similar features and patterns that could be reused or extended rather than reinvented.
- **FR-PD-01a** **Feature context ingestion** (EXISTING APP track): Load the existing app's **ProductIntent** (moat, wedge, why-now, target segment), business model (unit economics, GTM, margin targets), customer insights (validated pain points, success metrics, NPS drivers), and architecture constraints. Validate completeness and freshness; surface if ProductIntent is stale (last updated >6 months ago, flag for review). Ingestion failure (missing context, conflicting versions) is escalated to PO.
- **FR-PD-02** **CX/UX design** (NEW APP): customer-journey mapping (incl. failure paths), screen flows, design tokens, component-library alignment, accessibility standards.
- **FR-PD-02a** **Feature alignment validation** (EXISTING APP track): Lightweight grill against five critical questions: (1) Does this feature align with the strategic edge (ProductIntent)? (2) Does it serve the target customer segment? (3) Does it contradict any existing business model assumptions? (4) What's the new technical risk? (5) Does it strengthen or dilute the moat? Surface misalignments as **divergence flags** (see FR-PD-03a).
- **FR-PD-03** **Tech specs & solutioning** (NEW APP): translate product into tech specs anchored to the AaC source of truth, the standards registry, the 4-tier context library (org-wide business rules, regulatory constraints, established patterns), and the RE graph of existing enrolled apps (proven patterns, existing integrations, reusable components).
- **FR-PD-03a** **Divergence detection & ProductIntent evolution** (EXISTING APP track): Flag when feature exhibits divergence from existing ProductIntent: (1) SEGMENT-EXPANSION — feature requires a new customer segment not in ProductIntent; (2) WEDGE-SHIFT — feature suggests a new primary wedge, expanding or changing the original; (3) MODEL-VIOLATION — feature contradicts existing business model assumptions (e.g., "free" feature on a paid-only model). Divergence flags are surfaced to the PO: accept as intentional ProductIntent evolution (create new ProductIntent version, re-validate affected REQs) or reject as out-of-scope. Intentional ProductIntent changes are versioned in Git; all REQs tracing to the prior version are flagged with `ProductIntentDriftAdvisory` and re-confirmed by the feature team before proceeding.
- **FR-PD-04** Everything generated is validated, verified, multi-persona-reviewed, and traceable back to the idea and product strategy (NEW APP).
- **FR-PD-04a** **Feature spec output — lightweight** (EXISTING APP track): Instead of full SRS, output is: (1) **Feature spec** (scope, user stories, acceptance criteria aligned to ProductIntent); (2) **Feature assumptions** (smaller register than from-scratch: tied to divergence flags or new business assumptions); (3) **Validation gates** (smaller set, focused on divergence risks and unit-economic assumptions); (4) **Success metric** (what business metric does this feature move? How will we measure success?); (5) **ProductIntent impact** (if any divergences were accepted as intentional evolution, document the new ProductIntent version and re-validated REQ set).
- **FR-PD-05 Strategy-to-spec bridge (no magical handoff).** The leap from business strategy (moat, wedge, why-now, target segment, the product's *strategic edge*) to micro-level REQ-IDs is the highest-risk translation in the platform — if the edge is misread here, the harness will efficiently build the *wrong* product. So the bridge is explicit, not implicit:
  - The strategic edge is captured as a **first-class `ProductIntent` artifact** (§16) — the few load-bearing claims the product must preserve to win.
  - Every generated REQ/BR-ID **traces *up* to a `ProductIntent`**, not just down to code. A requirement with no parent intent is an advisory flag (scope creep or lost thread).
  - A **dedicated grill pass at the boundary** interrogates the translation: "does this requirement set still deliver the stated edge? what did the translation drop, add, or dilute?" — surfaced for human confirmation before specs lock.
  - Drift here is measured: at retro, features are checked against the `ProductIntent` they claimed to serve (feeds the "vision drift" KR).
- **FR-PD-06 ProductIntent governance & versioning.** `ProductIntent` is a versioned, structured artifact with typed fields: `{moat, wedge, whyNow, targetSegment, strategicEdge: string[], version, createdAt, certifiedBy, certifiedAt}`. Creation and first certification require sign-off from the Product Owner role (configurable per tenant). Modification creates a new version (immutable-by-version) with change-log and rationale; on modification, an **impact analysis** runs: all REQs tracing to the previous version are flagged with a `ProductIntentDriftAdvisory` requiring re-confirmation that they still serve the updated intent. For NEW APP, the bridge grill (FR-PD-05) is re-triggered for any affected REQs. For EXISTING APP, the feature team reviews the divergence flags that triggered the change and explicitly re-confirms each affected REQ. Only the Product Owner role can approve a ProductIntent change. ProductIntent versions are persisted in Git as first-class artifacts with full audit trail (who changed it, when, why). Dashboard surfaces ProductIntent version history and currently-active version, with impact metrics (how many features were affected by each version change, how did those features perform).
- **FR-PD-06a** **ProductIntent drift tracking at retro:** At periodic product retro (e.g. end-of-quarter), compare delivered features against the ProductIntent they claimed to serve. Measure: (1) Did the feature set deliver the stated strategic edge? (2) Did any features contradict the ProductIntent? (3) Did any unplanned ProductIntent evolutions occur (divergences accepted)? (4) How many features served the ProductIntent vs. were out-of-scope? Output: **vision drift report** (KR from O1 § 3.2), feeding back into the next planning cycle and highlighting where product strategy has drifted or evolved.

---

## 9. Control Plane — functional requirements

### 9.1 Governance & policy-as-code
- **FR-GOV-01** Policy-as-code engine (OPA/Rego) evaluating standards, anti-patterns, and controls deterministically. Controls **run always and record always**; whether they *advise* or *block* is set by FR-GOV-04, not by the check itself.
- **FR-GOV-02** Anti-pattern detection (extending the `ai-sdlc` identifier index): `VIBE_CODING`, `NO_PROVENANCE`, `AGENT_AS_ENGINEER`, `DIRECT_MODEL_COUPLING`, `STALE_ECL`, `UNGOVERNED_AI_TOOL`, plus duplication/reinvention anti-patterns. Findings are advisory and tracked unless they fall on the blocking list (FR-GOV-04).
- **FR-GOV-03** ADR governance: tiered decision authority, named reviewers, immutable versioned ADRs, ARB routing for tier-1 decisions.
- **FR-GOV-04 Two-tier control model (advisory by default, block rarely).** Every control is one of two tiers:
  - **Advisory (default for nearly everything):** drift, most quality, style, coverage gaps, alignment warnings. The control annotates the PR/artifact, opens a tracked item (severity-rated, like tech-debt), and lets work proceed. It never stops the engineer.
  - **Blocking (a short, deterministic, defensible list only):** hardcoded secrets; critical CVE promoted to production; hard regulatory/compliance violation; irreversible/destructive actions; cross-boundary data-leak (FR-MOD-05); missing unit tests on new public-facing functions; broken traceability link on a feature marked for release; failing security tests — any OWASP/threat-model test failure (FR-TST-05); coverage gap — any REQ-ID with zero passing tests at release (FR-TST-10); accessibility failures on UI-surface features — N/A for API-only/backend/library components (FR-TST-06). Even these are **break-glass overridable** with a signed, justified, time-boxed exception — never a silent bypass. The blocking list is small, explicit, and changes only by governance decision. **This list is the single authority: any FR claiming to "block" must trace here.**
- **FR-GOV-05 Bypass/override ledger.** Every override or advisory-ignored-past-SLA is a first-class event: who, why, what risk, what control, time-boxed expiry. Surfaced on dashboards and aggregated in the measurement plane. **Bypass is data, not defeat** — repeated bypass of one control is a signal to either tune the control or address a real team problem.
- **FR-GOV-06 Escalation ladder for advisory findings.** Advisory ≠ ignorable forever. Unaddressed critical/high advisories on critical surfaces escalate on a clock: notify owner → notify lead → time-boxed auto-escalation to governance. Social visibility and accountability replace the hard block.
- **FR-GOV-07 Trust-tiered friction.** Scrutiny is calibrated to risk × track record. A clean-record team on a low-risk service sees minimal interruption; a new team or a high-blast-radius surface (payments, claims, PII) sees more. Tiers are derived from measured history (bypass rate, change-failure rate, drift incidents), not assigned flat.
- **FR-GOV-08 Agent privilege matrix.** Define and enforce a complete `AgentRole` privilege matrix specifying read scopes, write scopes, and execute permissions per agent role. Enforcement is at the API layer: every graph/context/standards write operation validates the calling agent's role before execution. Agents are instantiated with a capability object that physically cannot issue out-of-scope calls — privilege is structural, not policy-only. A privilege violation is a `CRITICAL` audit event. The complete matrix is a data-model phase output, version-controlled in Git, and reviewed on any change by the platform governance forum.

### 9.2 Verification fabric (continuous, T-shaped, orchestrated by digital-twin)
- **FR-VER-01** Independent verification runs **continuously as a background fabric** over whatever artifacts exist — not as a phase gate. It publishes a **live verification posture** per artifact (verified / advisory-flagged / blocked), not a stop sign. Separate context, no write access, no incentive to pass its own work (extends `sdlc-phase-verifier`).
- **FR-VER-02** **Party-mode broad review** (multi-agent breadth) auto-escalating to **specialist deep-dive** when ≥2 domains show issues. Multi-agent debate is bounded by the configurable turn cap (FR-GRILL-06): unresolved-at-cap is flagged for human decision, never looped.
- **FR-VER-03** Verify against: the AaC target, the standards registry, the context library, and the RE graph (deterministic facts), as well as semantic quality. **Verification is orchestrated by the digital-twin ensemble (FR-EXE-05):** each DT domain expert leads verification in their domain (Architecture Expert verifies AaC alignment, Build Engineer Expert verifies code quality, QA Expert verifies test coverage, Security Expert verifies threat model compliance, SRE Expert verifies observability/runbooks, etc.). All findings reported back to DT for synthesis and assumption validation.
- **FR-VER-04** AI-specific failure-mode checks: hallucinated APIs, silent removal of functionality, context rot, drift from vision/spec. **DT Skeptic persona specifically checks: "Are we still grounded in our ProductIntent? Have we drifted from the business assumptions?"**
- **FR-VER-05** Findings carry severity, exact fix actions, and a clause/standard ID. **By default they are advisory and tracked (FR-GOV-04); they block only if on the blocking list.** Where a control does block, it is a **deterministic check** (graph-diff for drift, link-existence for traceability) — not an LLM judgment — so it cannot be prompt-talked-out-of. LLM-judgment findings are always advisory and their evidence is recorded, making any gaming attempt visible.
- **FR-VER-06 Digital-twin ensemble as verification strategy core.** The DT ensemble (created at ideation, persisting through delivery) is the strategic center for all verification. Each DT domain expert owns verification in their domain; all findings feed back to DT for synthesis. DT learns (e.g., "QA Expert found 30 untested edge cases; updating assumptions about test-generation coverage for next cycle"). Verification is not about "catching mistakes" but about "validating that our assumptions held and learning where they didn't." Findings that contradict ProductIntent or break business assumptions are escalated by the Skeptic persona.

### 9.3 Model router & orchestration
- **FR-MOD-01** Multi-model routing: select the right model per action (cheap/fast for mechanical steps; frontier for reasoning-heavy design/grill/verify).
- **FR-MOD-02** **Optimise for quality or cost** as a tenant/app/action-level policy lever, with the trade-off made explicit and measured.
- **FR-MOD-03** **Bring-your-own-models:** pluggable providers and self-hosted models; no hard lock-in. Domain/application layers must not hardcode model identities (`DIRECT_MODEL_COUPLING` is a blocked anti-pattern).
- **FR-MOD-04** Routing decisions and token/cost are logged per action for chargeback and the cost OKR.
- **FR-MOD-05 Router as Policy Enforcement Point (context firewall).** The router is the single egress where context meets a model, and it enforces information-flow control there. Every context object is **tainted** with `{tenant, scope, classification, residency}`. Taint propagation is **monotonic**: a derived artifact inherits the union of all source taints — the most restrictive scope, classification, and residency of any input. Taint can only be declassified by a named, role-gated governance action (logged as a `DeclassificationEvent`) — never automatically. Before assembling any prompt, the router runs a **deterministic egress check** (OPA/Rego) that **refuses to place a restricted object into a prompt bound for an out-of-boundary or cross-tenant model**. This is a blocking control (FR-GOV-04) and it is testable and logged, not a trust assumption. A cross-boundary leak attempt is recorded as a critical event.
- **FR-MOD-06 No shared inference state across tenants.** Per-tenant embeddings, vector indexes, and prompt/response caches with per-tenant keys. **No embeddings, indexes, or caches are ever shared across tenants** — this is the silent leak vector and is structurally prevented, not policed.
- **FR-MOD-07 Model version pinning and regression detection.** The model router pins resolved model versions in `ModelCall` records. Any provider-side model change triggers an automated regression suite (a subset of the test fabric run against a golden prompt/expected-output bank) before the new version is activated for the tenant. Tenants are notified of pending model updates and must confirm activation. Add `pinnedModelVersion` to the router config per agent-role. Rollback to a prior pinned version is available for 30 days after a provider update.
- **FR-MOD-08 Hard token budget caps.** Hard token budgets are enforced per session and per tenant/month, configurable by the governance role. The router enforces the budget: warn at 80% consumed, pause and surface for human approval at 95%, hard-kill and log a `BudgetExceeded` event at 100%. No agent call is dispatched when the budget is exhausted. Add `budgetCap` and `totalTokensSpent` to the `Session` entity.
- **FR-MOD-09 Context assembly priority and truncation policy.** Define a deterministic context assembly priority stack per agent role. Example for a build agent (highest to lowest priority): system prompt → AaC constraints → certified context entries → RE graph results → standards → uncertified context. If assembled context exceeds 75% of the model's context window (reserving 25% for output), truncate from the bottom of the stack. Every truncation is logged as a `ContextTruncated` event recording which context tiers were dropped.
- **FR-MOD-10 Model provider failover hierarchy.** Define a fallback hierarchy per agent role. Example: Grill-me — primary: frontier model → secondary: mid-tier model → tertiary: degrade to static checklist + human prompt. Verification — primary: mid-tier model → secondary: smaller model → tertiary: deterministic checks only (graph-diff, link-existence) with an advisory flag that semantic review was skipped. Any degradation is a `ModelFallbackEvent` surfaced on the tenant dashboard. Recovery to the primary model is automatic when availability is restored.

### 9.4 Traceability & provenance ledger
- **FR-TRC-01** Maintain an end-to-end trace: idea → REQ/BR-ID → ADR → AaC element → task → code → TC-ID/test → deploy → production metric.
- **FR-TRC-02** Every artifact has a stable, immutable ID; every AI-generated artifact records model, prompt/context provenance, and reviewer.
- **FR-TRC-03** Traceability is queryable and visualised; broken links are surfaced as advisory defects (deterministic link-existence checks) and follow the escalation ladder. A broken traceability link on a feature marked for release is a **blocking control** (added to FR-GOV-04 blocking list) — the deploy gate will not clear until the link is restored or an explicit override is logged with justification.

### 9.5 Multi-tenancy, data fencing & access
- **FR-MT-01 Split-plane topology — data stays home (Phase 2 target / Phase 1 roadmap).** The **data plane** (ingestion fabric, RE graph, context library, vector store) deploys *inside the tenant boundary* (VPC / on-prem). Only governed **metadata and telemetry** cross to the shared **control plane**. For regulated/financial-services tenants this is the target topology and a non-negotiable requirement — "my code and IP leave my perimeter" is the objection that kills adoption, and this removes it. **Phase 1 limitation:** Phase 1 ships logical tenant isolation only (per-tenant Neo4j in a shared cluster). The in-boundary topology is the Phase 2 upgrade. Regulated-tenant GTM is explicitly gated on Phase 2 — do not market this topology until it ships. Phase-1 tenants are non-regulated early adopters only.
- **FR-MT-02 Hard tenant isolation** of data, context, graphs, models, and inference state (see FR-MOD-06: no shared embeddings/indexes/caches); per-tenant configuration of personas, standards, routing, and policy.
- **FR-MT-03 Federated identity — inherit, don't rebuild.** SSO + SCIM against the enterprise IdP; platform roles map to existing directory groups (no parallel identity island). RBAC across personas (§4) with least-privilege; full audit log.
- **FR-MT-04 Compliance as evidence, not as a project.** Pre-built control mappings (SOC 2 / ISO 27001 / FS-relevant regimes), examiner-ready audit logs, and a **per-tenant data-flow diagram auto-generated from the provenance ledger** — turning a bespoke assessment into a review of artifacts the platform already produces.

- **FR-MT-05 Human RBAC — approval authority matrix.** Every gated action in Keel requires an authorised human role. Five capability-based roles (one person can hold multiple; configured per tenant during onboarding):
  - **Platform Admin** (IT/ops lead): tenant provisioning, blocking-list edits, context declassification, tenant offboarding, API key management
  - **Architecture Lead**: AaC target-state changes, modernisation phase approval (FR-MDN), cross-domain orchestration approval, component exclusive-window locks (FR-COL-05), same-tier context conflict resolution for architectural entries
  - **Product Owner**: ProductIntent creation and changes (FR-PD-06), divergence flag resolution, release go/no-go, DT assumptions approval (FR-IDE-02a), same-tier context conflict resolution for product entries
  - **Team Lead / Senior Engineer**: day-to-day break-glass overrides (FR-GOV-04), feature-level AaC advisory dismissal with rationale, modernisation path claim on behalf of team
  - **Compliance Officer** *(optional, for regulated tenants)*: context declassification (FR-MOD-05), tenant offboarding sign-off, audit export authorisation

  Approval matrix (✅ = approves/executes · 🔍 = required reviewer, not final approver · — = no authority):

  | Action | Platform Admin | Arch Lead | Product Owner | Team Lead | Compliance Officer |
  |---|:-:|:-:|:-:|:-:|:-:|
  | Break-glass override (FR-GOV-04) | ✅ | ✅ | — | ✅ (own team) | — |
  | Edit blocking list | ✅ | 🔍 | — | — | — |
  | ProductIntent change | — | 🔍 | ✅ | — | — |
  | AaC target-state change | — | ✅ | 🔍 | — | — |
  | Modernisation phase approval | — | ✅ | 🔍 | — | — |
  | Component exclusive-window lock | — | ✅ | — | — | — |
  | Context conflict resolution | ✅ | ✅ (arch) | ✅ (product) | — | — |
  | Declassify tainted context | ✅ | — | — | — | ✅ |
  | DT assumptions approval | — | 🔍 | ✅ | — | — |
  | Tenant onboarding | ✅ | — | — | — | — |
  | Tenant offboarding / data export | ✅ | — | — | — | ✅ |
  | Audit export | ✅ | — | — | — | ✅ |
  | Release go/no-go | — | 🔍 | ✅ | — | — |

  Every approval action is logged in the provenance ledger (who, when, what, rationale). Roles are federated from the enterprise IdP (FR-MT-03); no Keel-local identity management.

- **FR-MT-06 Tenant onboarding lifecycle.** Tenant provisioning is a governed, step-by-step workflow — not a one-click signup:
  1. **Identity & access:** IdP federation (SAML/OIDC) configured, initial RBAC roles mapped to directory groups, Platform Admin designated, MFA enforced
  2. **Data plane provisioning:** Tenant-isolated data plane stood up (RE graph, vector store, provenance ledger, context library) in chosen residency region; encryption keys provisioned (tenant-owned KMS preferred); split-plane topology validated (FR-MT-01)
  3. **Repository enrollment:** Code repos connected (GitHub/GitLab/ADO); initial RE graph ingestion triggered (cold-start, FR-RE-15); coverage-gap advisory issued (unsupported languages flagged per FR-RE-14)
  4. **Standards & context seeding:** Enterprise-tier context library initialised (imported from org standards, or blank-slate with Keel defaults); AaC initialised from RE graph (current-state); target-state to be defined by Architecture Lead
  5. **Pilot onboarding:** First team walks the journey (NEW APP or EXISTING APP); DT ensemble configured for first product; platform cost baseline established (FR-COST-01)
  
  Each step has an explicit completion gate; the tenant dashboard shows onboarding progress. Onboarding is complete when all five steps pass — no shortcuts to production use.

- **FR-MT-07 Tenant offboarding & verified data destruction.** When a tenant exits, Keel executes a governed offboarding workflow with verifiable data destruction — table-stakes for regulated buyers:
  1. **Data export (tenant-initiated):** Full export of RE graph, context library, provenance ledger, AaC artifacts, DT assumptions files, generated tests, ProductIntent history — delivered to tenant-designated storage (their S3/GCS/Azure Blob) in standard JSON/YAML format
  2. **Verified data destruction:** RE graph nodes and edges deleted; vector embeddings purged; provenance ledger archived to tenant then deleted from Keel; per-tenant model caches destroyed; backup purge scheduled per retention policy (configurable, default 30 days post-export)
  3. **Certificate of deletion:** Signed certificate issued — what was destroyed, when, by whom, which systems — verifiable log entry for compliance audit
  4. **Access revocation:** IdP federation disconnected; all API keys invalidated; all agent roles for this tenant terminated; data-plane VPC decommissioned
  
  Offboarding requires dual authorisation: Platform Admin + Compliance Officer (or Platform Admin alone if no Compliance Officer role is configured). Certificate of deletion is the audit artefact for SOC 2 / ISO 27001 / GDPR right-to-erasure requirements.

### 9.6 Measurement & feedback loop
- **FR-MEAS-01** Capture lifecycle metrics (cycle time, gate pass rates, drift incidents, coverage, auto-test ratio) and runtime/business metrics (DORA, SLOs, and the product KPI the feature was built to move).
- **FR-MEAS-02** Close the loop: production measurement and VoC feed back as evidence for the next iteration. **The loop closes into the team's existing backlog of record (Jira/ADO/Linear) via §9.7 — not a parallel Keel backlog.** The lifecycle does not end at deploy.
- **FR-MEAS-03** Portfolio dashboards for leadership: velocity, quality, cost-per-feature, alignment posture, security posture — per tenant/app/team.

- **FR-COST-01 Build-cost estimate at Strategy→Spec (PO decision support).** Before a feature is committed, Keel surfaces an estimated build cost alongside the business value estimate so POs make build vs. defer decisions with full context:
  ```
  Feature: Refund API v2
  Business value:  success metric (+5% resolution rate) · revenue impact (+$80K/yr modelled)
  Estimated build cost:
    Engineering effort:  ~3 days (safe path) / ~5 days (modernisation path)
    Platform cost (Keel): ~$120 (grill-me, test gen, CVE scans, CI runs)
  ROI estimate: 33x first year
  ```
  Engineering effort is estimated from: similar past features in the RE graph (git history analysis), component complexity, modernisation overhead if chosen. Platform cost is derived from the token budget model (FR-MOD-08) and historical cost-per-feature averages. Estimates are clearly labelled as estimates — POs make the call. Cost estimate is saved as a `FeatureCostEstimate` artifact traceable to the REQ-ID and the eventual actual cost at Measure time (enabling accuracy improvement over iterations).

- **FR-COST-02 Tenant cost dashboard (business terms, not tokens).** Real-time and historical cost visibility at the tenant level expressed in business terms — not raw token counts:
  - **Per-feature cost:** engineering effort + platform cost, actual vs. estimate, trend
  - **Per-month summary:** total platform cost, cost per feature (avg), vs. prior month, vs. O4/KR2 target ("≥20% cost reduction per feature vs. baseline")
  - **Cost driver breakdown:** grill-me sessions, test generation, CVE remediation, RE graph updates, CI runs (so teams can see where cost concentrates)
  - **DT ensemble cost:** frontier-model session cost per iteration (surfaced because a 12-persona × multiple milestones × many branches model has real cost that must be visible and bounded by FR-MOD-08 budget caps)
  
  Dashboard is available to Platform Admin, Product Owner, and Architecture Lead. Feeds the O4 cost OKR with actual measured data. Alerts when monthly cost exceeds the tenant's configured budget threshold.

### 9.7 Integrations & systems of record (no dual maintenance)
- **FR-INT-01 Meet teams where they live.** Product/engineering teams already run their backlog in **Jira / Azure DevOps / Linear**. Keel does **not** ask them to maintain a parallel backlog or product studio — that administrative tax gets the platform rejected. Keel's artifacts **bi-directionally sync** with the existing system of record.
- **FR-INT-02 Bi-directional work-item sync.** REQ/BR-IDs, product strategys, drift/debt items, advisory findings, and CVE remediations map to native tickets; status, comments, and links flow both ways. The ticket tool stays the backlog SoR for *work*; Git stays the SoR for *artifacts*; Keel is the connective tissue and the traceability spine across both.
- **FR-INT-03 Two systems of record, one trace.** Provenance (§9.4) spans both: a production metric → its feature → its REQ-ID → its **Jira epic** → its commits → its tests, with no broken edge, regardless of which tool holds which end.
- **FR-INT-04 Pluggable connectors.** Connectors are modular (start with Jira; ADO/Linear next); field mappings and sync policy are per-tenant configurable; conflicts surface for resolution rather than silent overwrite.
- **FR-INT-05 Sync conflict resolution protocol.** A conflict is defined as the same field updated in both systems within the sync window (default: within 5 minutes of each other by last-write timestamp). Resolution policy is configurable per tenant per field: `keel-wins` (for fields Keel owns — REQ-ID, trace links, acceptance criteria); `ticket-wins` (for fields the ticket tool owns — assignee, sprint, priority); `human-required` (for disputed title/description edits). Unresolved `human-required` conflicts are surfaced in a dedicated conflict inbox in the Keel UI, blocking the next sync for the affected items only (other items sync normally). Add `syncConflict` state to the `WorkItem` entity.

### 9.8 Collaboration & concurrency (multi-player by default)
- **FR-COL-01 Not single-player.** Dozens of engineers, architects, and POs operate simultaneously across many feature branches. Every workspace is branch-scoped and isolated (extending the `ai-sdlc` branch-scoped model); the platform never assumes one user, one linear pass.
- **FR-COL-02 AaC target changes are versioned events with impact analysis.** When an architect changes the Architecture-as-Code **target state**, the change is a versioned event. The platform computes **which in-flight branches/teams are affected** (via the RE graph + traceability) and notifies them.
- **FR-COL-03 Downstream drift is advisory and propagated, not silently breaking.** Affected branches receive an **advisory drift notification** (consistent with the observe-don't-block model): "the target you aligned to has moved — here's the delta and the affected components." Teams choose when to reconcile; the drift item is tracked and escalates on the ladder (FR-GOV-06). No team is hard-stopped mid-feature by someone else's architecture edit.
- **FR-COL-04 Conflict surfacing.** Concurrent edits to shared artifacts (AaC, context, standards) surface conflicts for explicit resolution; certified shared artifacts are immutable-by-version (no silent overwrite). Real-time presence/locking on the genuinely shared surfaces (AaC, context library) prevents lost updates.

- **FR-COL-05 Modernisation component ownership & concurrency control.** When multiple teams work concurrently on the same in-transition component, Keel manages visibility and coordination through a soft-claim model:
  - **Claiming:** When a team opens a modernisation-path feature on a component, Keel prompts: "Do you want to claim `ComponentX` for Phase N refactoring? This signals other teams you're in-flight." Claim is recorded in the modernisation dashboard with: team, PR, phase, start date.
  - **Conflict advisory:** If a second team tries to take the modernisation path on a claimed component, Keel surfaces: "ComponentX is claimed by Team A (PR #234, started 3 days ago). Options: (1) coordinate with Team A, (2) take the safe path instead, (3) claim a different component." Team B can proceed but Keel flags the collision for Architecture Lead review.
  - **Exclusive windows:** Architecture Lead can set a component to `locked-to-phase-N` for a time-boxed period — only one team can take the modernisation path during this window. Used for high-blast-radius components where parallel refactoring is too risky.
  - **Golden test reconciliation:** If two branches both generate golden tests for the same component, the merge PR requires Architecture Lead review. Tests are reconciled (union of behaviours) not raced (last-writer-wins). A conflict that cannot be auto-reconciled is blocked until explicit resolution.
  - **Dashboard visibility:** Modernisation dashboard shows per-component ownership status (unclaimed / claimed by team + PR / locked / complete) so architecture teams have a live picture of in-flight concurrent modernisation work.

---

## 10. Execution Plane — functional requirements

This is the `ai-sdlc` harness, promoted and enhanced. Its strengths are reused (the 24 phases, dual quality agents, 11-layer testing, modernisation track) — **but the phases become a capability library, not a mandatory pipeline.** Teams enter at any module (start with code, architecture, or tests) and compose what they need. Verification, traceability, and alignment still run over whatever artifacts exist (§9.2 Verification fabric, continuously), flagging gaps as advisory and escalating — but they do not force a linear waterfall. The discipline is *always present and always recorded*; it is rarely a stop sign.

### **The Autonomy Model: Engineers Own HOW (within alignment), System Governs WHAT/WHERE/WHY**

**The Execution Plane automates best practices while preserving engineer autonomy.** The contract:

**Engineers own:** *Design decisions, algorithms, naming, patterns, frameworks, testing approach, optimisation strategies — the HOW of solving the problem.* Subject to: enterprise context library, approved technology stack, and architectural-coherence constraints (FR-EXE-04). Engineers can always choose between multiple valid approaches; the system validates they stay in the coherent set.

**System governs:** *WHAT to build (REQ-ID traceability), WHERE it integrates (AaC boundaries), WHY it matters (ProductIntent alignment).* The system verifies: (1) code traces to a requirement (deterministic link check, FR-TRC-03), (2) code stays within architecture boundaries (deterministic graph-diff, FR-EXE-04), (3) design aligns to ProductIntent (grill-me questions, FR-EXE-03a). Drift is surfaced but advisory; blockers are limited to facts: secrets, broken links, critical CVEs, destructive operations (FR-GOV-04).

**Automation:** Unit tests, security scanning, lint/format/type-check, drift detection, traceability validation — all run automatically, non-negotiable (FR-EXE-02). Coverage gaps and quality issues are advisory-tracked and escalate on SLA (FR-GOV-06), never a hard gate unless a blocking condition is met.

**Grill-me adversarial review** (FR-EXE-03a) challenges every major decision but cannot mandate solutions. Engineers can escape with a logged, owned decision; repeated escapes surface patterns for leadership to address systematically, not punitively.

**Primary engineer surface — IDE, not browser.** Keel's primary surface for engineers during code work is the **IDE plugin** (VS Code + JetBrains), not a browser tab. The web app serves architects, POs, and leads. Context-switching is the #1 developer-tool adoption killer.

- **FR-IDE-PLUGIN-01 IDE plugin (VS Code + JetBrains) as the primary engineer surface.** Phase 1 scope: (1) inline drift advisory ("this function diverges from the AaC target — here's the delta"), (2) code-map quick-query shortcut ("what calls this?", "is there already a util for this?"), (3) grill-me panel at the file/function level for design decisions, (4) anti-duplication warning when writing code that matches an existing utility or pattern in the RE graph. Results are inline, one-click, non-blocking (never prevents file saves or commits). The IDE plugin reads from Keel's local MCP server; the platform never needs to be "open in a browser" for core coding workflows.

- **FR-AVAIL-01 Platform availability SLA and Keel-degraded mode.** Keel must never block a production hotfix or sprint delivery due to its own unavailability. Design rule: **no Keel outage may halt a release.** Degraded mode: when Keel services (Neo4j, router, OPA egress check, RE graph API) are unavailable, deterministic blocking controls (secrets regex, CVE severity lookup, link-existence checks) operate from cached/last-known-good state; LLM advisory functions suspend with a visible "Keel advisory unavailable" notice; no engineer is blocked from saving, committing, or deploying. Retroactive audit reconciliation runs when services recover. Platform availability target: 99.5% for the advisory fabric; 99.9% for the cached deterministic blocking controls (which are stateless and local-fallback-capable). Keel service degradation is surfaced as a dashboard event, not a silent failure.

**See also:** [EXECUTION-PLANE-ARCHITECTURE.md](./EXECUTION-PLANE-ARCHITECTURE.md) — detailed architecture patterns for orchestrating long-running business processes: topology decision framework, state management, execution contracts, failure handling, observability, complexity heuristics, versioning, cost architecture, and governance models. Referenced for workflow orchestration topology selection (a team architectural decision guided by the topology decision framework in that document — no specific FR governs this choice), process design grill-me patterns (FR-EXE-03a), and execution-specific SLO/cost considerations.

### 10.1 Development harness — flexible, guided, always transparent

**What teams get:** A flexible development harness that guides teams through a modular set of capabilities without forcing a linear pipeline. Start with code, architecture, tests, or a guided workflow — whatever fits your task. Every step is transparent: what's done, what's skipped, what quality signals exist, what risks are flagged.

- **FR-EXE-01 Modular capability library, pick-your-entry-point.** Teams can start at any module (new project, new feature, bug fix, refactor, modernise) and compose the workflow they need. Keel provides intent-driven routing and suggestions, but never mandates a path. Every skipped step is *recorded* (so leadership sees what was deferred, not hidden) and resurfaces as an advisory later. Nothing silently disappears.

- **FR-EXE-02 Automatic quality baseline (always on, never blocking unless critical).** Keel runs unit tests, security scanning, linting, formatting, type-checking, and architecture drift detection on every file change — automatically, in CI. These findings are tracked on a dashboard and escalate on SLA if unaddressed (FR-GOV-06), but they don't stop engineers except on a short blocking list (secrets, critical CVEs, broken traceability on release-marked code).

- **FR-EXE-03 AI-guided reasoning for the hard parts.** Keel uses agentic reasoning for design decisions, edge-case analysis, adversarial review, and planning — always grounded in your actual code (via the RE graph), your architecture (AaC), and your org standards (context library). Teams get a thinking partner, not a dictator.

- **FR-EXE-03a Grill-me: Multi-persona adversarial challenge at every major step.** At Architecture design, Build, Test, Deploy, and Measure milestones, a **digital-twin ensemble** (Architecture Expert, Build Engineer, QA Expert, SRE Expert, Security Expert, Data/Analytics Expert, Skeptic) grills the work: "Does this still serve the ProductIntent? What could break? Are we making the right trade-offs?" Teams see all questions and can respond or escalate. Grilling is bounded (turns capped at configurable limit) so it doesn't loop infinitely; unresolved issues surface for a human decision. **Grill findings feed back into the DT ensemble's learnings** (e.g., "We overestimated test coverage; refine assumptions for next cycle").

- **FR-EXE-05 Persistent digital-twin ensemble (same experts from idea to shipping).** The agent ensemble created during Ideate persists through Deliver → Measure. No hand-offs; the same personas who validated your product strategy verify it's being built. DT learns across iterations: assumptions about CAC, scale limits, tech risk — updated in Git and carried forward. This prevents "we assumed X" from being forgotten between features.

- **FR-EXE-04 Live alignment posture dashboard (never silent).** Keel continuously checks: Does your code align to architecture? Are requirements traceable? Are you staying within approved patterns? Results show on a live dashboard (not a gate). Drift is detected and surfaced; if critical, it blocks; if advisory, it's tracked with escalation SLA.

- **FR-EXE-04a Smart context injection (only confident signals used).** When Keel's reverse-engineering infers code intent, low-confidence hypotheses are tagged and agents are instructed to treat them as background signal only — no decisions are made on hunches. High-confidence facts go straight into code generation; uncertain inferences surface as assumptions for human review.

### 10.2 Testing fabric — comprehensive, self-managed, health-tracked

**What teams get:** Keel generates and manages a full test suite across 11 test types (unit → E2E → performance → security → accessibility). Tests are deduplicated via a master registry, health-tracked on a dashboard, and required before release.

- **FR-TST-01 Complete test suite generation (11 layers, requirement-traceable).** Keel auto-generates tests for: unit (function-level), integration (component interactions), contract (service interfaces), API (endpoint behavior), E2E (user journeys), UI (visual regression, responsive design), performance (latency & throughput), scalability (load & concurrency), resilience (fault scenarios), observability (metrics/traces/logs), and security (OWASP Top 10 + threat-model scenarios). Generation uses your requirements, API specs, UI flows, data models, and threat model as inputs. Every test is traced to a TC-ID and linked to the REQ-ID it covers — you always know what's tested and why.

- **FR-TST-02 Master test registry (single source of truth, no duplicates).** Keel maintains a canonical registry of all tests by TC-ID. Before creating a new test, Keel checks: "Does this already exist?" If similar tests exist, Keel extends the existing test (adds a scenario) rather than creating a duplicate. If truly new, it's added with full traceability documented in Git. Duplication is detected and flagged automatically. Result: you never have 3 tests checking the same thing.

- **FR-TST-03 E2E journeys aligned to real workflows (UI → API → database).** Keel generates E2E tests that exercise actual user journeys end-to-end: UI action → API call → database state change. For a workflow like "customer places order → payment processed → order ships," Keel generates tests for: happy path (all steps succeed), each failure mode per step (payment fails, inventory unavailable, etc.), and concurrency scenarios (two customers, same inventory). Each test verifies UI reflects the right state, API responds correctly, and database is consistent. Isolated test environments prevent state bleed between tests.

- **FR-TST-04 Performance & scalability gates (always measuring, no surprises).** Keel load-tests every API endpoint against your expected traffic profile (e.g., 1000 req/sec), measures P50/P95/P99 latency, and compares against targets. Stress tests at 10x peak to find your breaking point. Baseline metrics are versioned in code; regressions are flagged on every merge. If P99 latency increases >10%, the test fails and surfaces the issue before it ships.

- **FR-TST-05 Security testing from threat model (attacks automated, verified).** Keel generates security tests from your threat model: OWASP Top 10 scenarios (injection, auth bypass, XSS, CSRF, etc.), input validation edge cases, privilege escalation attempts, and data-exposure checks. Every test verifies the attack is blocked. Failing security tests block deployment.

- **FR-TST-06 Accessibility testing (WCAG 2.1 AA, automated + manual).** Keel auto-checks UI components for contrast ratios, keyboard navigation, screen-reader compatibility, and logical focus management. Complex interactions get a manual accessibility review. Accessibility failures block release for features that ship a UI surface. For API-only, backend, or library components, FR-TST-06 is N/A (not a release blocker).

- **FR-TST-07 Test health dashboard (flaky tests, slow tests, coverage gaps, all visible).** Keel tracks per test: pass rate (flagged if <99%), execution time (flagged if >2x baseline), age (flagged if >6 months without change), and which REQ-ID it covers. Dashboard shows top-10 flaky tests, slowest tests, and coverage gaps. Flaky tests trigger a 1-week fix-or-remove SLA; unmaintained tests are candidates for deprecation. Nothing rots silently.

- **FR-TST-08 Test quality standards (consistent, fast, hermetic, clear).** Every test is: clear (one assertion or related assertions), consistently named (test_[feature]_[scenario]), hermetic (no dependencies on other tests or external state), fast (<100ms unit, <1s integration, <10s E2E), and documented (why it matters, what it guards against). Keel enforces these patterns automatically.

- **FR-TST-09 Test execution tracking (lightweight observability, actionable).** Keel automatically tracks: pass rates, execution time, test age, coverage status, and flakiness. A dashboard shows test health trends and coverage gaps visible in sprint planning. Tracking is lightweight (no manual overhead) and drives action (flaky tests → 1-week SLA, slow tests → investigate, uncovered REQs → add tests).

- **FR-TST-10 Coverage gate (release blocker: every REQ must have a passing test).** Before code ships, Keel verifies: Every REQ-ID has ≥1 passing test. Broken links (REQ with no test) block deployment. Coverage dashboard is part of your release checklist. Note: the gate is ≥1 passing test per REQ-ID — 100% code-line coverage is not required and is not the gate.

### 10.3 Continuous security & CVE remediation — find, fix, verify automatically

**What teams get:** Keel continuously scans for vulnerabilities, auto-generates fixes with tests, and raises PRs for your review. Critical CVEs are tracked with SLAs.

- **FR-SEC-01 Live CVE scanning (not point-in-time).** Keel continuously monitors your dependencies against live CVE feeds and SCA databases. On every new vulnerability, teams are notified immediately.

- **FR-SEC-02 Auto-remediation pipeline (generate fix → verify against certified suite → PR).** When a CVE is found, Keel automatically: (1) locates affected code using the RE graph, (2) generates a fix (dependency upgrade, code change, or workaround), (3) **derives validation tests from the existing certified test suite and golden behavioural-equivalence tests — NOT solely from the fixing agent** (avoiding the self-certifying loop where the AI writes both fix and its validating test), (4) **optionally generates supplementary tests for the specific CVE attack vector** that are reviewed alongside the fix, (5) runs all tests (blocking — fix must pass before proceeding), (6) raises PR only if tests pass. An independent no-write verification agent reviews the fix for semantic correctness (not authoring, not modifying — a separate audit pass). Human review is always required before merging (never auto-merged for security).

- **FR-SEC-03 SLA tracking & visibility.** Security SLAs are tracked by severity: Critical CVEs need fixes within 72 hours, High within 7 days. Progress is visible on the security posture dashboard and surfaced to the deploy gate.

- **FR-SEC-04 Fix validation (generated fix must not introduce new vulnerabilities).** Before a CVE fix PR is raised, Keel verifies: (1) the generated code passes SAST (static analysis), (2) the updated dependency list passes SCA (no new CVEs introduced). If the fix introduces a new issue, it's rejected and Keel attempts a different fix strategy. All scan results are in the PR comments.

### 10.4 Continuous modernisation — track and guide architecture evolution

**What teams get:** Keel shows you your modernisation progress (% of components in current/transitional/target state) and guides which features can advance the architecture as a co-benefit.

- **FR-MDN-01 Guided modernisation phases with verification.** Keel tracks the path from current architecture to target. Each modernisation phase has: which components are affected, the migration strategy (big-bang, canary, strangler pattern, feature-flag), golden tests for equivalence (new code behaves same as old), and acceptance criteria. Phases can be done standalone (pure refactoring PRs) or bundled with features ("add Feature X **and** modernise Component Y as a co-benefit"). Before execution, the plan is reviewed; nothing changes the working tree until approved.

- **FR-MDN-02 Modernisation dashboard (visibility into progress).** Keel shows: % of components in each state (current/transitional Phase 1/Phase 2/target), which phases are blocked/in-progress/complete, and velocity toward target. Multi-branch notifications alert: "Your Feature X branch conflicts with Modernisation Phase 2; coordinate with the arch team or take the safe path."

- **FR-MDN-03 Active guidance & persistent prompting (guide teams through decisions).** When feature work affects modernisation phases, Keel doesn't just alert — it actively guides:
  - **Real-time contextual guidance:** When feature team opens Strategy→Spec, Keel surfaces both paths with:
    - **Safe path:** "Add to monolithic payments (+5% effort, ready now, but locks you in)"
    - **Modernisation path:** "Add to extracted interface (+20% effort, unblocks Phase 2, advances target by 2 weeks)"
    - **Keel's recommendation:** (data-driven) "70% of teams choosing modernisation path for this component; avg effort +18%, avg benefit = faster Phase 2"
  - **Persistent alerts (don't let teams forget):** If feature team chooses safe path:
    - PR comment: "You chose safe path. This means Phase 1 is now at risk of slipping. Current velocity: 60% Phase 1 complete, target: 85% by end of quarter. You're 3 features behind."
    - Weekly digest: "Your feature created +5% technical debt on PaymentsModule. Recommended: next feature takes modernisation path to rebalance."
    - Dashboard highlight: "Phase 1 stalling (60% → 62% in 2 weeks). If pattern continues, Phase 2 will slip by 4 weeks."
  - **Guided decision workflow:** When choosing between paths, Keel walks team through:
    1. **Effort question:** "Modernisation path costs +15% effort. Do you have capacity?"
    2. **Timing question:** "Safe path ships in 1 week. Modernisation in 1.5 weeks. Is time-to-market critical?"
    3. **Impact question:** "Modernisation path unblocks Feature Z for Team B (they're waiting). Strategic impact?"
    4. **Recommendation:** "Based on your answers, recommend modernisation path. Here's why..."
    5. **Escalation option:** "Unsure? Let DT Architect grill this decision." (FR-EXE-03a)
  - **Review gates on PRs:** When modernisation-path feature PR is opened:
    - Automated check: "Code aligns to Phase 1 target design?" (grill-me validates)
    - Manual review nudge: "This feature advances Phase 1. DT Architect should review for alignment."
    - Block if misaligned: "This code doesn't match Phase 1 design. Safe path would have passed CI; modernisation path requires architecture alignment."

- **FR-MDN-04 Modernisation velocity tracking & escalation (catch slowdowns early, escalate if needed).** Keel continuously measures modernisation progress and escalates if slipping:
  - **Velocity dashboard (always visible):** "Phase 1 completion trend: 50% (2 weeks ago) → 62% (today) → projected 75% (end of quarter). Target: 85%. On track? No. Gap: -10%. Trend: green (improving) / red (slipping)."
  - **Blockage detection:** If Phase 2 is blocked on Phase 1 completion:
    - Alert: "Phase 2 ready to start but blocked on Phase 1 finishing. 3 features completed safe path (would have required refactoring). Recommend mandatory modernisation path for next 2 features."
    - Escalation: "Phase 1 slipped >2 weeks. Escalate to DT Architect + Product Lead for re-planning decision: extend timeline, allocate dedicated refactoring team, or accept technical debt?"
  - **Pattern detection (teams gaming the system):** If team pattern shows "always choose safe path":
    - Alert to team lead: "Your team has chosen safe path for 5 consecutive features. Pattern suggests Phase 1 is deprioritised. Discuss with architecture team."
    - Option to enforce: "Architecture team can lock specific components: next feature on PaymentsModule MUST take modernisation path."
  - **Escalation ladder:**
    - Week 1-2 slippage: Feature team nudged (advisory)
    - Week 3-4 slippage: Team lead notified (grill-me with DT Architect)
    - Week 5+ slippage: Product Lead + Architecture Lead grill (re-plan or accept debt)

### 10.5 Ground-zero validation & gating (flexible scaffolding)

**What teams get:** Keel validates that new projects have a complete foundation (repo, CI/CD, environments, IAM, observability) before shipping. You use your own tools and standards; Keel ensures nothing is skipped.

- **FR-SCAF-01 Ground-zero checklist (you own the how, Keel validates that).** Before shipping, Keel validates ground zero is complete. Required items:
  - [ ] **Repository:** created, named per standards, branch protection enabled, permissions configured
  - [ ] **CI/CD pipeline:** build, test, and deploy automation wired end-to-end
  - [ ] **Environments:** dev/staging/prod provisioned with proper isolation, secrets management
  - [ ] **IAM:** roles and permissions configured, human access gated, service accounts created
  - [ ] **Observability baseline:** metrics, logs, traces, alert rules configured
  
  **How you set it up is your choice:** Terraform, CDK, Pulumi, CloudFormation, manual — doesn't matter to Keel. Keel validates the **result**, not the method. Greenfield projects: all items required before shipping. Existing apps adding a service: inherit parent app's ground zero (skip this gate).

- **FR-SCAF-02 Bring-your-own standards or use Keel templates (your choice).** Keel provides optional example blueprints (repo structure, CI/CD templates, IaC starter modules, observability baseline) **or** you bring your org's standards. Keel validates the result, not the source.
  - **Using your Terraform/CDK/Pulumi?** Keel checks: "Does this create the required environments, IAM, observability?"
  - **Using your org's templates?** Keel checks: "Are all ground-zero items configured correctly?"
  - **Building from scratch?** Keel checks: "Did you complete the checklist?" and suggests docs/examples
  - **New team with no templates?** Keel provides examples: "Here's a minimal repo structure, sample CI/CD, IaC starter, observability setup." You adapt or build from scratch.

- **FR-SCAF-03 Pre-flight validation before resources are minted.** Before Keel approves creating real infrastructure:
  - **Dry-run:** "If we execute this plan, what changes? Cost impact? Permission changes?"
  - **Human review & approval:** Team explicitly approves with clear understanding of blast radius
  - **Rollback plan:** "How do we undo this if it fails?" (tested in staging first)
  - **Then provision:** Human button-click only, never automatic

- **FR-SCAF-04 Brownfield path (skip ground-zero validation).** Existing apps adding a service: new service inherits parent app's ground zero. Keel validates the new service is wired into existing infrastructure (repo linked, CI/CD pipeline extended, IAM roles created), not that it has independent ground zero.

- **FR-SCAF-05 Ground-zero gaps (visible, not blocking until critical).** If ground zero is incomplete when code is ready to ship, Keel surfaces gaps with remediation path and effort estimate:
  - **Recommendations (not blocking):** "Observability not wired. Recommended before production: metrics, logs, traces, alerts. Est. 4 hours. Link to docs."
  - **Hard blockers (do before shipping):** "IAM incomplete. Service account not created. BLOCKING deploy. Est. 30 min. Link to runbook."
  - Teams see which gaps are blocking vs. recommendations; prioritize accordingly.

### 10.6 Release readiness gates & deployment monitoring (integrate with your tools)

**What Keel does:** Validates you're ready to ship (all gates passed, rollback plan tested). Integrates with your deployment tool to monitor safety. Grills post-deployment learning.

- **FR-REL-01 Release readiness checklist (validate before shipping).** Before any release, Keel validates:
  - [ ] All tests passed (unit, integration, E2E, security, performance)
  - [ ] Coverage gates met (every REQ-ID has passing test)
  - [ ] Security scans passed (no critical CVEs, SAST clean)
  - [ ] Changelog written & reviewed (features, bug fixes, breaking changes documented)
  - [ ] Rollback plan documented (version-based rollback, <15 min RTO)
  - [ ] Rollback tested in staging (verified it works before production)
  - [ ] Deployment strategy chosen (canary, progressive, big-bang)
  
  All items must be checked before release proceeds. Keel blocks if any gate is incomplete.

- **FR-REL-02 Semantic versioning in Git (immutable audit trail).** Keel validates releases are tagged semantically:
  - **Major:** breaking changes (API incompatibility, schema migrations, state incompatibility)
  - **Minor:** backwards-compatible features
  - **Patch:** bug fixes and hotfixes
  
  Every release tagged in Git as `v{major}.{minor}.{patch}` pointing to commit SHA. **How you bump versions is your choice** (semantic-release, commitizen, manual tagging) — Keel validates the result is semantic and immutable (never re-tagged, never deleted). Version tag is source of truth; artifacts built from tagged SHA.

- **FR-REL-03 Changelog & artifact provenance (document what shipped).** Keel validates changelog exists and is reviewed before release:
  - Features delivered (linked to REQ-IDs)
  - Bug fixes (linked to issues)
  - Security fixes (CVE numbers)
  - Breaking changes (with migration guide)
  - Deprecations (timeline for removal)
  
  **How you generate changelog is your choice** (semantic-release, auto-changelog, manual) — Keel validates it's reviewed, versioned in Git, and ships with release. Artifacts are tagged with version, signed (if org standard), and scanned for vulns before release. Provenance recorded: which commit, which tests passed, who authorized.

- **FR-REL-04 Deployment strategy validation (staging → production with safety gates).** Before deploying to production, Keel validates your deployment strategy:
  - **Staging gate:** All tests pass, all quality gates pass, release checklist complete, manual sign-off
  - **Canary strategy configured:** (if chosen) 1% traffic for 1 hour, metrics monitored, degradation threshold set
  - **Progressive rollout strategy configured:** (if chosen) staged traffic increase with metrics validation between stages
  - **Health checks defined:** per stage, validated before proceeding
  
  **How you deploy is your choice** (ArgoCD, Spinnaker, GitHub Actions, custom) — Keel validates the strategy is sound and gates are in place before you ship.

- **FR-REL-05 Rollback plan & testing (verify you can recover).** Keel validates every release is safe to rollback:
  - Rollback plan documented (version-based, backwards-compatible migrations, feature flags for graceful degradation)
  - Rollback tested in staging (verified: deploy old version, run smoke tests, metrics return to baseline)
  - RTO confirmed (measured time to rollback <15 min)
  - Rollback SOP documented (who triggers, what they do, what they validate)
  
  Keel blocks release if rollback wasn't tested. **You own the rollback execution** — Keel just ensures you have a plan and proved it works.

- **FR-REL-06 Deployment monitoring & incident response (integrate with your observability).** During deployment, Keel aggregates signals from your observability tool (Datadog, New Relic, Prometheus, etc.):
  - Error rate vs. baseline (alert if >5% increase)
  - Latency (P95, P99) vs. baseline
  - Resource consumption (CPU, memory, connections)
  - Customer impact (availability, feature success rate)
  
  Keel displays real-time dashboard: metrics per stage, health checks, alert status. **You own metric collection/storage** — Keel integrates and aggregates. If critical alert fires during deployment and your deployment tool has auto-rollback configured, it triggers; Keel logs the incident. Post-deployment (24h): intensive monitoring; on-call paged if critical issues. Post-release grill-me: "Did we hit our assumptions? What surprised us? What do we do differently next time?"

- **FR-REL-07 Release audit trail (version history traceable, immutable).** Keel validates release history is auditable:
  - Every release tagged in Git (commit SHA immutable)
  - Release notes linked (changelog, issues, PRs)
  - Artifacts linked (container image, binary, manifest SHAs)
  - No re-tagging, no deletion (version history is permanent)
  
  Result: complete audit trail (who shipped what, when, why, what changed). **How you store release notes is your choice** (GitHub Releases, GitLab Releases, your docs site) — Keel validates they exist, are traceable, and survive.

---

## 11. End-to-end journeys

Two layers are always on, for every step of both journeys — they are not phases, they are the permanent operating context:

- **Control Plane** (above every step) — advisory by default · short deterministic blocking list · bypass & override ledger · escalation ladder · trust-tiered friction · context firewall at model-router egress.
- **Knowledge & Context Fabric** (substrate below every step) — two-layer RE graph (L1 deterministic + L2 evidential overlay, back-translation-verified) · 4-tier governed context · Architecture-as-Code SoT · data stays in tenant boundary.

### 11.1 Structure: two tracks, one shared tail

```
╔══════════════════════════════════════════════════════════════════════════════════════════════════════════╗
║  CONTROL PLANE — advisory by default · blocking list · bypass ledger · escalation · context firewall    ║
╠══════════════════════════════════════════════════════════════════════════════════════════════════════════╣
║                                                                                                          ║
║  NEW APP    Login ──▶ Ideate & product ──▶ Strategy→Spec ★ ──▶ Architecture-as-Code ──▶ Scaffolding ★ ──┐ ║
║                                                                                                        │ ║
║                                                                              ┌─────────────────────┐  │ ║
║                                                                              │  Build · Test        │◀─┘ ║
║                                                                              │  · Deploy            │    ║
║                                                                              │  (continuous verify) │──▶ Measure & feedback ──▶┐
║                                                                              └─────────────────────┘                          │
║                                                                                              ▲                                │
║  EXISTING   Login ──▶ Ingest ──▶ Reverse-engineer ──▶ Async map review ★ ──▶ New-feature flow ──────────┘                    │
║  APP                                                                                                                          │
║                                                                                                          │                    │
╠══════════════════════════════════════════════════════════════════════════════════════════════════════════╣                    │
║  KNOWLEDGE & CONTEXT FABRIC — L1+L2 RE graph · 4-tier context · AaC SoT · data stays in tenant boundary║                    │
╚══════════════════════════════════════════════════════════════════════════════════════════════════════════╝                    │
                                                                                                                               │
  ◀──────────────────── feedback closes into existing Jira / ADO / Linear backlog — no parallel Keel backlog ─────────────────┘
```

★ = step added or reshaped. Both tracks converge on the shared Build · Test · Deploy tail; the only structural difference between them is the front end.
*Note:* Business Process Design (domain-conditional, Phase 2) and Process-Impact Analysis (existing-app feature gating, Phase 2) are deferred to Phase 2 planning. **Execution Plane Architecture** (reference architecture for orchestrating long-running business processes, workflow engines, state machines) is documented in [EXECUTION-PLANE-ARCHITECTURE.md](./EXECUTION-PLANE-ARCHITECTURE.md) and is available for consultation during Phase 1 execution planning.

### 11.2 NEW APP track — step notes

| Step | What happens |
|---|---|
| **Login** | Workspace provisioned; personas, standards, model routing, and policy resolved for the tenant. |
| **Ideate & product** | **Four-pillar ideation framework** (Market / Economics / Delivery / Organization) runs in parallel.  persona leads Market (problem severity, market readiness); Economist leads Economics (unit economics, GTM); Architect leads Delivery (technology risk, team gaps); CEO leads Organization (moat, defensibility). Digital-twin ensemble grills each pillar to high standards; all four must reach "ready" before lockdown. Online research, customer interviews, financial modeling per pillar. Output: four-section **product strategy** (pillar-organized, evidence-backed, assumption-explicit) + **`ProductIntent`** (moat, wedge, why-now, target segment) + **assumption register** (every risky assumption with validation path). |
| **Strategy→Spec ★** | Explicit bridge from structured product strategy to micro-level requirements, preserving strategic edge through traceability. Market findings → User Stories; Economics findings → Business Rules & NFRs; Delivery findings → Tech Requirements & Scope; Strategic findings → Strategic Fit Requirements. Every REQ/BR-ID **traces up** to ProductIntent or pillar finding; orphaned requirements flagged. Grill pass validates: "Does this requirement set still deliver the stated edge?" Assumption register items become validation gates (tests to prove/disprove). Specs lock only after human confirmation. This is the step that stops the platform from efficiently building the wrong product. |
| **Architecture-as-Code** | Generate target architecture from requirements using the dual RE graphs (organizational code graph + context library), discovering existing microservices, platforms, and proven patterns to integrate with rather than reinvent. Refine conversationally; adversarial analysis against requirements (attack surfaces, failure modes, cost, evolvability). Strategic Fit posture is advisory and deterministic — a graph-diff against the AaC SoT, not an LLM judgment. |
| **Scaffolding ★** | Ground-zero validation & provisioning — Keel validates checklist (repo, CI/CD, IAM, observability), orchestrates setup using your IaC/blueprints (or optional Keel-provided starters), all human-gated (FR-SCAF). Bring-your-own Terraform/CDK/Pulumi or use Keel's starter templates; dry-run → human approve → provision. Ground zero is a real, named step, not an assumed prerequisite. |

### 11.3 EXISTING APP track — step notes

| Step | What happens |
|---|---|
| **Login** | Workspace provisioned. |
| **Ingest** | Upload or connect code repos and documents (PPT, Word, PDF, images) → Knowledge & Context Fabric. |
| **Reverse-engineer** | **Layer 1:** AST + LSP + Tree-sitter → deterministic code knowledge graph + code maps (facts, no model guessing). **Layer 2:** multi-signal intent harvest (tests, git/tickets, predicates, schema, error strings) + dynamic invariants → evidential semantic overlay of inferred functionality, API surface, data model, process flows, and candidate rules — each grounded in cited evidence, confidence-scored, and back-translated into a characterisation test executed against current behaviour (failed inferences are rejected or flagged, never shown as truth). |
| **Async map review ★** | Engineer browses the **interactive visual code map organically** and flags discrepancies as they go — no forced upfront checklist of hundreds of hypotheses. Each hypothesis offers a simple **confirm / reject / edit UI** with evidence inline and a **one-click deep-link into the exact code spans / IDE**. Review is prioritised (high-blast-radius × low-confidence first) and progressive; **uncertified hypotheses stay `inferred-low-confidence` and never block downstream work** — they harden as engineers touch the code. Every certification compounds accuracy and shrinks the backlog. |
| **New-feature flow** | **Lightweight feature ideation** (not structured from-scratch). Load existing ProductIntent + business model + customer insights + architecture constraints upfront (FR-PD-01a). Grill five critical alignment questions (FR-PD-02a): strategic alignment, customer segment, business model consistency, technical risk, success metric clarity. Surface **divergence flags** (SEGMENT-EXPANSION, WEDGE-SHIFT, MODEL-VIOLATION, TECH-RISK, METRIC-UNCLEAR). **Divergence resolution:** PO reviews flags — reject (backlog) or accept as intentional ProductIntent evolution (create new version, re-validate affected REQs, log to Git with audit trail). **Fast-path if no divergences:** proceed to Strategy→Spec. **Strategy→Spec surfaces two implementation paths:** (1) safe path — add feature to current-state component (low risk, no refactoring); (2) modernization path — add feature to transitional-phase component or refactor as part of the feature (advances architecture, but +effort). Feature team chooses; choice logged. **Feature spec output (lightweight):** scope, assumptions (smaller register), validation gates (smaller set), success metric, ProductIntent impact. **Architecture-as-Code shows three-state model:** current-state baseline, transitional-phases with design/golden-tests, target-state. Build: refactoring runs alongside features; golden tests are blocking gate for modernization commits. Phase 2 adds process-impact analysis: deterministic check per REQ-ID against inferred/certified process models to flag process-breaking changes. |

### 11.4 Shared tail (both tracks converge here)

| Step | What happens |
|---|---|
| **Build · Test · Deploy** | Capability-library lifecycle (FR-EXE-01); continuous T-shaped verification publishing a live advisory posture (FR-VER); full auto-test pyramid traced to TC-IDs (FR-TST); deterministic security checks (FR-SEC); all artifacts written to Git as system of record. |
| **Measure & feedback** | Production and business metrics collected; VoC captured. **Closes into the team's existing Jira / ADO / Linear backlog** (FR-INT) — not a parallel Keel backlog. The next iteration starts with this evidence. |

### 11.5 Multi-player note

Both tracks read linearly for clarity. In reality many engineers, architects, and product owners work concurrently across isolated, branch-scoped workspaces (FR-COL). When an architect moves the AaC **target state**, that change is a versioned event: affected in-flight branches receive an **advisory drift notification with impact analysis** (which branches, which components, what the delta is) — never a hard stop mid-feature. Conflicts on genuinely shared artifacts (AaC, context library) surface for explicit resolution; certified shared artifacts are immutable-by-version, preventing silent overwrites.

---

## 12. Non-functional requirements

- **NFR-01 Multi-tenant, split-plane:** data plane (code, RE graph, context, vectors) deploys inside the tenant boundary; only governed metadata/telemetry cross to the shared control plane. Hard isolation of data, context, graphs, models, and inference state; no shared embeddings/indexes/caches across tenants; per-tenant config and audit (FR-MT-01/02, FR-MOD-06).
- **NFR-02 Multi-modal / multi-model:** right model per task; quality-vs-cost optimisation lever; BYO models; no vendor lock-in.
- **NFR-03 Modularity:** planes and components are independently deployable and swappable behind stable contracts.
- **NFR-04 Determinism & reproducibility:** deterministic steps are reproducible; agentic steps record full provenance (model, context, prompt) for replay/audit.
- **NFR-05 Performance:** RE graph freshness <1 working day (p90) for active repos; interactive studio latency acceptable for conversational refinement; ingestion throughput sized to enterprise repo volumes.
- **NFR-06 Scalability:** scales to thousands of applications and many concurrent tenants/teams. RE graph freshness (<1 working-day p90 for active repos) must hold under enterprise commit volumes — this is an SLO that requires engineering, not just assertion; see FUTURE-WORK.md S1 for the load-testing requirement before scale-out. The architecture deliberately avoids cross-tenant infrastructure economies (FR-MOD-06, FR-MT-01), so cost scales with tenant count — this must be proven viable at 1K/5K/10K seats before broad GA (FUTURE-WORK.md S2).
- **NFR-07 Security, fencing & compliance:** secrets never in artifacts; least-privilege agents (read-only verification/RE agents have no write access); **context firewall at the model-router egress** enforcing taint-based information-flow control (FR-MOD-05); federated identity via SSO/SCIM (FR-MT-03); data residency and model-data-handling configurable per tenant; compliance shipped as auto-generated evidence (FR-MT-04) — all hard requirements in regulated/financial-services contexts.
- **NFR-08 Cost governance:** token/cost telemetry per action/app/tenant; chargeback-ready; cost-per-feature reportable.
- **NFR-09 Observability:** the platform observes itself (OTel) — phase timings, gate outcomes, model calls, costs.
- **NFR-10 Resilience:** graceful degradation — if an agent/model is unavailable, fall back per FR-MOD-10 hierarchy (e.g. inline verification, static checklist). Critically: **no Keel outage may halt a production hotfix or sprint delivery** (FR-AVAIL-01). Deterministic blocking controls (secrets regex, CVE severity lookup, link-existence checks) must operate from cached/last-known-good state when live services are down; LLM advisory functions suspend with a visible notice; engineers are never blocked from committing or deploying. Platform availability targets: 99.5% for advisory fabric; 99.9% for cached deterministic blocking controls.
- **NFR-11 Auditability:** every decision, override, certification, and AI generation is logged and queryable.
- **NFR-12 Git as system of record (artifacts); ticket tool as SoR (work):** all artifacts versioned in Git/GitHub; work items live in the team's Jira/ADO/Linear and sync bi-directionally (FR-INT); the platform is the orchestrator and traceability spine across both, never a parallel backlog.
- **NFR-13 Multi-player concurrency:** the platform supports many concurrent users across many branches; branch-scoped isolated workspaces; presence/locking on genuinely shared surfaces (AaC, context library); shared-state changes propagate as advisory impact analysis, not silent breakage (FR-COL).

---

## 13. What this enhances vs the existing `ai-sdlc` repo

Direct answer to "enhance on it, more comprehensive". The repo is the Execution Plane; the platform adds the rest.

| Capability | `ai-sdlc` today | *Keel* (this PRD) |
|---|---|---|
| Lifecycle harness | ✅ 24 phases, gates, dual quality agents, 11-layer testing | ✅ reused as Execution Plane, wrapped in planes |
| Context | Flat `CLAUDE.md` (global + project) | **4-tier governed, certified, freshness-tracked library** |
| Code understanding | Inline codebase mapping (model-driven) | **Two-layer RE: deterministic syntactic graph (AST/LSP/Tree-sitter → Neo4j) + evidential semantic overlay — multi-signal harvest, dynamic invariants, back-translation verification, calibrated/ontology-bounded, human-certified** |
| Standards | `references/*.md` prose + ARCH-STD-001 | **Curated, terse, machine-enforceable registry + anti-duplication** |
| Architecture | Tech-arch phase + ADRs | **Architecture-as-Code SoT: current/transitional/target + adversarial + alignment gate** |
| Ideation | Delivery + research phases | **product-grade studio: BCG X/YC/Sequoia, digital-twin agents, P&L, fair/deep grill-me** |
| Grill-me | `sdlc-clarifier` (one Q at a time) | **First-class engine: fair, deep, keep-asking, T-shaped, escapable + logged** |
| Security | `audit-deps` + threat model (point-in-time) | **Continuous CVE/SCA → auto-fix → test → PR loop on the RE graph** |
| Models | Claude Code only | **Multi-model router, quality/cost lever, BYO** |
| Ingestion | None | **Multi-format (pdf/ppt/docx/img/code) → ontology** |
| Existing-app review | Brownfield detect + modernize | **Full RE reconstruction + confirm-truth review + gap analysis** |
| Tenancy / UI | CLI / single-repo | **Multi-tenant web platform + RBAC** |
| Measurement | Retro phase | **Closed measurement→feedback loop + portfolio dashboards** |
| Systems of record | File artifacts only | **Bi-directional Jira/ADO/Linear sync; no parallel backlog; one trace across both** |
| Scaffolding | Microservices-setup workflow | **Golden-path blueprints: repo/CI/CD/IaC/IAM, human-gated, reversible provisioning** |
| Concurrency | Branch-scoped state | **Multi-player: AaC-change impact analysis + advisory drift propagation + conflict surfacing** |
| Reconstruction review UX | Inline confirm | **Async interactive code map + simple approval UI + IDE deep-links; progressive, non-blocking** |
| Strategy→spec | (implicit in spec phase) | **Explicit ProductIntent + bridge grill + REQ-traces-up alignment** |
| Ontology | Implicit | **Explicit, robust ontology (§16)** |

---

## 14. Scope & phasing (proposed)

A platform this size ships in waves. The sequencing is designed so each phase generates revenue and proves the moat before the next phase is built. See [docs/INDEX.md](../docs/INDEX.md) for the full phase map and module coupling diagram.

**Phase 1 — Crucible (Intent Formation Layer).** Described in full at [docs/crucible/PRD.md](../docs/crucible/PRD.md). Ships standalone — no dependency on the Keel Knowledge Fabric or Execution Plane. Thin-context mode and industry playbooks carry early sessions. Goal: design-partner pilots prove the spec-quality value narrative and generate the case studies that fund Phase 2.

*Goal: first-time author completes framing phase and gets a grounded assist within 10 minutes of arrival. Design-partner pilot proves time-to-publishable-spec beats the customer's baseline.*

**Phase 2 — Knowledge Fabric, read-only beachhead.** Land **read-only**: git read access + a CI webhook, *not* in the deploy path. First value is *insight* — the code graph, inferred rules, and drift posture — and deeper grounding for Crucible's elicitation engine. Read-only + in-boundary is a far lighter risk review.

**Scope:** Fabric core — ingestion for code + docs; **Layer 1 only** (AST+LSP+Tree-sitter → Neo4j deterministic graph, Tier 1 languages per FR-RE-14); semantic search over the L1 graph; **thin L2 slice: tests-as-specs signal harvesting + back-translation verification on high-confidence rules only**; 2-tier context (enterprise + app), certified; standards registry; advisory drift posture against a hand-authored AaC stub; read-only web UI (code map, semantic search, advisory posture dashboard); VS Code extension (FR-IDE-PLUGIN-01).

**Language scope (Phase 2):** TypeScript/JavaScript + Python (FR-RE-14). Positioned as **modern-stack modernisation**. Do not claim "30-year legacy estate" coverage until Java/.NET are added.

**Isolation model (Phase 2):** Logical tenant isolation — per-tenant Neo4j database in a shared cluster. **This is NOT the split-plane in-boundary topology (FR-MT-01 target).** Regulated-tenant GTM gates on the Phase-3 dedicated data-plane topology.

*Goal: one enrolled real app gets a deterministic L1 code graph + governed context + an advisory discipline posture, with zero write risk. Crucible's grounded assists are now RE-graph-backed.*

**Phase 3 — Execution Plane + Control foundations.** SDLC harness consuming Crucible spec artifacts (MCP-connected), full product definition, Architecture-as-Code SoT with adversarial analysis and alignment gate. Full four-tier context. Multi-model router (quality/cost, BYO). Continuous security/CVE loop. Hosted multi-tenant Execution Plane web UI. Split-plane VPC/on-prem data-plane topology (regulated GTM unlocked).

*Goal: right-product front end + governed architecture + closed spec→delivery→measurement loop.*

**Phase 4 — Full Control & scale.** Full verification fabric (party-mode + specialist), multi-tenancy hardening, measurement plane + dashboards, continuous modernisation engine.

**Phase 5 — Depth.** Richer ontology/insight, advanced transitional modelling, portfolio governance, marketplace of personas/standards/expansion packs.

Phasing is a proposal — sequencing within phases is an open decision (§18).

---

## 15. Dependencies & assumptions

- **Tech building blocks (aligned to existing stack):** Neo4j (code graph), pgvector/ECL (vectors/context), OPA/Rego (policy), Tree-sitter/LSP (parsing), Git/GitHub (SoR), OTel/Dynatrace (observability), GitHub/Jenkins/Ansible (CI/automation). Reuse over new where possible.
- **Assumption:** enrolled repos are in Git and CI can trigger incremental RE updates.
- **Assumption:** tenants will provide or approve model endpoints (incl. self-hosted) for BYO.
- **Assumption:** data-residency/model-handling constraints are configurable and satisfiable per tenant (hard requirement in regulated contexts).

---

## 16. Domain model & ontology (initial)

A robust ontology is required so ingestion, RE, context, and traceability share one vocabulary. Initial core entities and key relationships:

- **Tenant** → owns → **Application / Application-group** → has → **Project** → run by → **Team**
- **ContextEntry** (scope ∈ {Enterprise, Application, Project, Team}; state; owner; certifiedAt; version)
- **Standard / Pattern / ApprovedLibrary** (scope; certified; machine-rule?)
- **Idea → BusinessCase → ProductIntent** *(the strategic edge: the load-bearing claims the product must preserve)* → **Product → Feature → Requirement(REQ) / BusinessRule(BR) → AcceptanceCriterion / NFR**; every REQ/BR **TRACES-UP-TO** a ProductIntent (FR-PD-05)
- **WorkItem** *(native Jira/ADO/Linear ticket, the backlog system of record)* ↔ **MIRRORS** ↔ Requirement/Feature/DriftItem/CVE (bi-directional, FR-INT); Git is SoR for artifacts, the ticket tool is SoR for work, provenance spans both
- **ArchitectureElement** (state ∈ {current, transitional, target}) ← derived-from → **ADR**
- **CodeNode** *(Layer-1 fact)* (file/module/class/function/endpoint/dataEntity) with **CALLS / DEPENDS_ON / IMPLEMENTS / EXPOSES / READS / WRITES**
- **SemanticConcept** *(Layer-2 hypothesis: inferred BusinessRule / Requirement / Process / Capability; ontology-classified)* → **EXPLAINS / CONTRADICTS** → CodeNode / Requirement, via a typed **EvidenceEdge** carrying `{confidence, certification-state ∈ (inferred-low / corroborated / certified), verification-test ref}`
- **EvidenceItem** *(grounds a SemanticConcept)* — testName/assertion · git-commit/PR/ticket · predicate/constraint/enum · errorString · dynamic-invariant · trace-transaction
- **Test(TC)** covers **Requirement/NFR/Endpoint/ADR/Threat**; a **characterization Test** also *verifies* a **SemanticConcept** (back-translation, FR-RE-09)
- **Vulnerability(CVE)** affects **CodeNode/Dependency** → remediated-by → **Change**
- **Persona** (digital-twin/reviewer) with types: 
  - **BusinessPersona** (, economist, /board member)
  - **CustomerPersona** (target customer group agent — configured with segment knowledge: role, budget, pain points, decision criteria, current solutions)
  - **DomainExpertPersona** (super-expert in their domain: Infrastructure, Build Engineer, QA/Test, Security, SRE/Ops, Data/Analytics, Architecture)
  - **ChallengerPersona** (skeptic, challenges all layers)
  
  **IdeationEnsemble** (persistent artifact, versioned in Git):
  - Contains: 4 business personas + 1-3 customer personas + 7 domain expert personas + 1 skeptic
  - Created at ideation (Ideate & product, Step 2)
  - Persists through delivery (ideate → architecture → build → test → deploy → measure)
  - Updated between iterations (learnings feed back: "assumed CAC=$500, actual=$750; economist updates")
  - Each persona has: name, perspective, mandate, domain expertise, assumptions they own, decisions they've made, learnings they've validated
  - Relationships: `grill_led_by` (Persona → Step), `verified_by` (Artifact → Persona), `assumption_owned_by` (Assumption → Persona), `learning_contributed_by` (Learning → Persona)
  
- **Decision** (from grill/ADR/override; with provenance) · **Metric** (lifecycle + runtime/business)
- **Provenance** links every AI-generated artifact → {model, context sources, prompt, reviewer, timestamp}

**Operational entities (added v0.2):**
- **Session** (sessionId, tenantId, userId, startedAt, endedAt, totalTokensSpent, budgetCap)
- **WorkflowRun** (runId, sessionId, phaseId, status, startedAt, completedAt) → BELONGS-TO → Session
- **ModelCall** (callId, runId, agentRole, model, pinnedModelVersion, inputTokens, outputTokens, latencyMs, timestamp) → BELONGS-TO → WorkflowRun; every AI-generated artifact carries a `modelCallRef`
- **PromptTemplate** (templateId, agentRole, version, certifiedAt, certifiedBy, body)
- **AgentRole** (roleId, name, allowedReadScopes[], allowedWriteScopes[], maxTokensPerCall)
- **EvidenceType** (enum) — testAssertion | gitCommit | predicate | schemaConstraint | errorString | dynamicInvariant | traceTransaction
- **BypassEvent** (bypassId, controlId, actorId, justification, expiresAt, riskLevel) — feeds FR-GOV-05 override ledger
- **ConflictEvent** — typed edge variant on EvidenceEdge, emitted when L1 fact and L2 hypothesis disagree; `severity ∈ {high, medium}`, `resolutionState ∈ {open, human-resolved}`
- **GrillSession** → N **GrillTurn** nodes; each GrillTurn carries `{questionId, question, recommendation, answer, answeredAt, followUpOf: turnId | null, resolution: null | escaped | answered}`; an escape produces a linked **Decision** artifact `{decisionText, rationale, ownerId, timestamp}`

**Updates to existing entities (v0.2):**
- **ContextEntry** adds: `vectorId`, `embeddingModelVersion`, `retiredAt`, `injectionScanStatus`, `conflictedWith: entryId[]`, `syncConflict`
- **WorkItem** adds: `externalId` (mirrors native Jira/ADO/Linear ID), `syncConflict` state
- **ProductIntent** is now a structured artifact: `{moat, wedge, whyNow, targetSegment, strategicEdge: string[]}` with `version`, `certifiedBy`, `certifiedAt`; versioned in Git
- **SemanticConcept** adds: `stale-pending-reverification` and `corroborated-stale` as additional `certification-state` values; `inferred-unverified` for hypotheses whose back-translation test could not run

Traceability (FR-TRC-01) is a path query over this graph: `Idea → … → Metric` with no broken edges.

*Note:* Process-impact analysis (Phase 2) will add additional entities (ProcessImpactAnalysis, ProcessChangeDecision, Feature extensions).

---

## 17. Risks & mitigations

| Risk | Mitigation |
|---|---|
| **Data fencing & integration overhead bottlenecks adoption before feature one** | Split-plane topology — data plane stays in the tenant boundary, only metadata crosses (FR-MT-01); land read-only (git read + CI webhook, not in deploy path) so value ships before deep integration; context firewall at router egress with taint-based flow control + no shared embeddings/indexes/caches (FR-MOD-05/06); federate identity via SSO/SCIM, don't rebuild (FR-MT-03); ship compliance as auto-generated evidence, not a project (FR-MT-04) |
| **Platform devolves into AI-enforced waterfall; high-performing teams route around it or game the prompt** | Phases are a capability library, not a pipeline — enter at any module (FR-EXE-01); controls observe/flag/record always but **block rarely** (two-tier model, FR-GOV-04); blocking checks are deterministic graph-diffs/link-existence, unbypassable by prompt (FR-VER-05); advisory findings escalate on a clock rather than stop work (FR-GOV-06); every bypass is recorded as data and trends to governance (FR-GOV-05); trust-tiered friction gives elite teams less interruption, *earned* by their record (FR-GOV-07) |
| Strategy→spec handoff misreads the edge → efficiently builds the wrong product | Explicit `ProductIntent`; REQ/BR trace *up* to intent; dedicated bridge grill pass; intent-drift measured at retro (FR-PD-05) |
| SME fatigue — low-confidence tail is hundreds of rules, "review in seconds" is a fiction | Async interactive map (browse/flag organically, no upfront wall); simple confirm/reject/edit UI with IDE deep-links; prioritised + progressive; uncertified stays advisory and non-blocking; accuracy compounds with use (FR-RE-13) |
| Dual-maintenance tax — teams already live in Jira/ADO/Linear | No parallel backlog; bi-directional work-item sync; ticket tool stays SoR for work, Git for artifacts, one trace across both (FR-INT) |
| Greenfield cold-start brittleness (repo/cloud-auth/CI-CD/IAM from scratch) | Dedicated scaffolding step; golden-path blueprints over from-scratch generation; provisioning human-gated and reversible (FR-SCAF) |
| Multi-user collision — architect moves AaC target while teams are mid-branch | Branch-scoped isolation; AaC change = versioned event with impact analysis; affected branches get advisory drift + delta (not a hard stop); conflict surfacing + version-immutable shared artifacts (FR-COL) |
| Runaway agent debate (recursive loops) | Configurable max-turn cap on adversarial/party-mode discussion; unresolved-at-cap is flagged for human decision, never looped (FR-GRILL-06) |
| RE graph accuracy/coverage gaps across many languages | Tree-sitter/LSP per-language maturity matrix; degrade gracefully; mark low-confidence regions; never present inferred as certified |
| **Semantic gap — hallucinating business intent from rock-solid syntax** (the concept assignment problem; unsolved) | **Two-layer graph** (facts vs hypotheses, never co-mingled); multi-signal intent harvest (tests/git/tickets/predicates/schema/error-strings) so the model synthesises over evidence, not bare structure; dynamic invariants from real behaviour; **back-translation gate** executes every inferred rule via the testing fabric; extractive grounding + confidence-by-corroboration + **abstention**; ontology-bounded classification; human certification only at high-blast-radius/low-confidence margin. Irreducible residue (intent never written down) is quantified and surfaced, never confidently fabricated |
| Context library becomes a new bureaucracy nobody curates | Lightweight certification, auto-staleness flagging, terse-by-policy, owner accountability in dashboards |
| Grill-me / verification too aggressive → user fatigue | Fairness controls, self-answer first, one-question-at-a-time, always-escapable-with-logged-decision |
| Architecture-as-Code becomes shelf-ware that drifts from reality | Generate diagrams *from* the model; bind RE graph to AaC; drift is a deterministic graph-diff surfaced as advisory posture + escalation, and propagated to affected branches (FR-COL) |
| Multi-model routing adds cost/complexity without payoff | Cost telemetry per action; quality-held-constant cost OKR; start single-model in MVP |
| Auto-remediation introduces regressions | Always test-and-PR, never auto-merge; golden/regression tests required before merge |
| Scope is enormous → never ships | Phase 1 proves the moat (substrate + harness) on one real app before breadth |
| Over-determinism slows teams / over-agentism loses control | The deterministic-first principle is explicit and per-action; measure both failure directions |

---

## 18. Open questions / decisions needed

### Resolved (data-model blockers — 2026-06-21; journey design — 2026-06-22)

**Q0 — Business Process Design (Phase 2) → ✅ RESOLVED: Domain-conditional, Phase 2 feature.**  
Domain-conditional for regulated/operational industries (insurance, fintech, healthcare, gov, supply-chain). Enables process modeling (BPMN 2.0, state machines) with grill-me specialization for process-domain questions. Planned 12 FRs.

**Q0b — Process-Impact Analysis (Phase 2, existing-app) → ✅ RESOLVED: Deterministic feature gating, Phase 2 feature.**  
Deterministic control-plane feature flagging process-breaking changes before architecture design in existing-app feature flows. Three resolution paths: approve, re-scope, or escalate to formal redesign. Planned 5 FRs.

**Q2 — MVP target app + Phase 1 language scope → ✅ RESOLVED: Keel dogfoods itself; TypeScript/JavaScript + Python only.**
Keel is the Phase 1 pilot app. The RE engine is enrolled against the Keel codebase as it is built, providing immediate dogfood feedback and eliminating cold-start complexity (the codebase starts at zero and grows incrementally). **Phase 1 languages: TypeScript/JavaScript and Python only** (both official, production-proven, 5+ years stable). LSP servers: `typescript-language-server` (official, by TypeScript/Microsoft team) and `pyright` (official, by Microsoft). Rationale: Only official language processors with proven production track records; no experimental parsers or multi-parser setups. Both languages have massive installed bases (millions of developers), zero critical unfixed bugs, continuous maintenance, and backward compatibility guarantees. Java, Go, C# deferred to Phase 2+ pending evaluation against same production-proven criteria.
*Data-model implications:* CodeNode schema must accommodate TypeScript's ES module system (barrel files, re-exports, ambient declarations, type declarations) and Python's package structure (modules, `__init__.py`, decorators, type hints). Both are Tier 1 languages (FR-RE-14). Cold-start SLA is trivially met at project inception; the RE graph grows with the codebase commit-by-commit. Repos containing other languages (Java, Go, etc.) surface a coverage-gap advisory at ingest time (which files, % of codebase) without blocking the RE process.

**Q4 — Build vs reuse for RE engine → ✅ RESOLVED: wrap official LSP servers only, no custom parsers.**
The RE engine wraps **official language processors** (LSP servers from language vendors/foundations) behind a thin language-agnostic adapter rather than building custom tooling or adopting multi-parser frameworks. This ensures production stability, long-term maintenance, and no vendor lock-in to parser projects. The adapter layer issues standard LSP requests (workspace/initialize, textDocument/documentSymbol, textDocument/references, textDocument/definition, callHierarchy/incomingCalls) and normalises responses into the CodeNode graph schema. Tree-sitter runs in parallel for fine-grained AST detail (function signatures, decorators, type annotations) that LSP does not expose, but only as a secondary syntactic layer — LSP is the source of truth for structural facts (symbols, references, hierarchy). Phase 1 processors: `typescript-language-server` (official TypeScript team), `pyright` (official Microsoft). Future languages (Java, Go, C#) only if their official language processors meet the production-proven criteria (FR-RE-14).
*Data-model implications:* CodeNode stores the *normalised* view — not raw LSP or Tree-sitter output. The graph writer is a separate service that translates adapter output into Neo4j writes. Update pipeline topology: `git webhook → changed-file diff → LSP re-analyse affected files → Tree-sitter re-parse → compute graph delta → write delta to Neo4j`. The `CodeNode` entity must carry `lspSymbolKind`, `treeSitterType`, `filePath` (repo-relative), `startLine`, `endLine`, `language`, `languageTier`, and `lspVersion` (for regression detection per FR-MOD-07) to support per-language degradation surfacing and processor version tracking.

**Q8 — First connector and sync semantics → ✅ RESOLVED: Jira first; Keel-wins on REQ fields.**
Jira is the Phase 1 ticket connector. The Jira issue key is mirrored as `externalId` on the `WorkItem` entity; Keel's REQ-IDs are the primary identifiers. Ownership split per FR-INT-05: Keel-wins on REQ-ID, trace links, and acceptance criteria; Jira-wins on assignee, sprint, and priority; human-required for title/description conflicts. A `TicketConnector` interface abstracts Jira so ADO and Linear are drop-in Phase 2 additions. A `SyncPolicy` configuration entity (per-tenant, per-field) drives the conflict resolution policy.
*Data-model implications:* `WorkItem` adds `externalId` (Jira issue key), `connectorType` (enum: jira | ado | linear), and `syncPolicy: SyncPolicyRef`. New entity `SyncPolicy` (policyId, tenantId, connectorType, fieldPolicies: `{field, owner: keel | ticket | human-required}[]`). The `TicketConnector` interface is a platform entity type, not a graph node — it lives in the service layer.

**Q11 — ProductIntent capture → ✅ RESOLVED: structured fields (locked in FR-PD-06, v0.2).**
`ProductIntent` is a versioned structured artifact: `{moat, wedge, whyNow, targetSegment, strategicEdge: string[]}`. Product Owner sign-off required for creation and any change. Changes are immutable-by-version; in-flight REQs are re-confirmed against the updated intent via a bridge grill pass.

### Open (non-blockers for data-model phase)

1. **Sequencing:** RE engine + context first (Phase 1 as written), or ideation studio first to win hearts? (Recommendation: substrate first — it's the moat and everything depends on it.)
3. **Naming:** keep *Keel* or rename.
5. **Persona library governance:** who curates and certifies digital-twin/reviewer personas at enterprise scale?
6. **Where measurement metrics come from:** integration points for runtime/business KPIs to truly close the loop.
7. **Relationship to the existing `ai-sdlc` repo:** fork-and-absorb into the Execution Plane, or keep it as an independently versioned engine *Keel* orchestrates?
9. **Blocking-list ownership:** who governs the (deliberately short) blocking-control list, and the per-tenant turn-cap and trust-tier thresholds — ARB, security, or a platform-governance forum?
10. **Scaffolding blueprint ownership:** who owns and certifies golden-path blueprints (platform engineering / IDP team), and how do tenants extend them without forking?

---

*End of PRD v0.4 (2026-06-22). v0.2: gap analysis applied 2026-06-21 — 35 findings resolved. v0.3: data-model blockers resolved 2026-06-21 — Q2 (pilot app: Keel dogfood, TS+Python), Q4 (RE engine: wrap LSP servers), Q8 (Jira first, Keel-wins on REQ fields), Q11 (ProductIntent: structured fields). v0.4: journey consolidated with customer-facing track detail, two-track structure with shared Build·Test·Deploy tail, Control Plane and Knowledge Fabric as persistent layers, feedback loop as first-class structural element.*

**Companion document:**
- **CUSTOMER-JOURNEY.md** — Complete end-to-end workflow from ideation through measurement; aligned to §11 with expanded Build·Test·Deploy detail and industry best-practices alignment (93% alignment across DataCamp, BrowserStack, MIT Broad, GeeksforGeeks)

**Traceability status:** All FRs + 13 NFRs traceable. FR count updated following §10 expansion (FR-TST-01..10, FR-MDN-01..04, FR-SCAF-01..05, FR-REL-01..07 additions). NFR count: 13 (NFR-01..13) confirmed correct. Phase 1 complete. Phase 2 features (Business Process Design, Process-Impact Analysis) deferred to Phase 2 planning.*
