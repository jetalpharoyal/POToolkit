# AI-PDLC Platform (Keel) — Complete Customer Journey

**Version:** 0.4 · **Date:** 2026-06-22  
**Purpose:** End-to-end customer workflow from ideation through measurement  
**Audience:** Product owners, engineers, architects, QA, security, ops, leadership

---

## Platform Overview

The Keel platform orchestrates the **full software development lifecycle** with four persistent layers:

- **Control Plane** (above all steps) — advisory by default · blocking rarely · bypass ledger · escalation ladder · context firewall
- **Knowledge & Context Fabric** (substrate below all steps) — L1+L2 RE graph · 4-tier governed context · Architecture-as-Code SoT · data stays in tenant boundary
- **Two tracks, one shared tail** — NEW APP + EXISTING APP tracks converge on Build·Test·Deploy·Measure

---

## Four-Pillar Ideation Framework

The Ideate & Venture step uses a **parallel, four-pillar framework** to validate a business idea across all critical dimensions:

```
┌────────────────────────────────────────────────────────────────────┐
│  DESIRABILITY        VIABILITY           FEASIBILITY  STRATEGIC FIT │
│  (Does it matter?)   (Will it grow?)     (Will it work?) (Can we win?)
├────────────────────────────────────────────────────────────────────┤
│  • Purpose           • Business Model    • Solution         • Alignment
│  • Friction          • Market Size       • Product/IP       • Impact Case
│  • Why Now           • Go-To-Market      • Ecosystem
│  • Competition       • Unit Economics    • Team & Org
│
│  → Led by Founder    → Led by Economist  → Led by Architect → Led by CEO/Investor
│  → Grill: Real pain? → Grill: Profitable? → Grill: Buildable? → Grill: Defensible?
└────────────────────────────────────────────────────────────────────┘
```

Each pillar runs **in parallel** (not sequential) to accelerate time-to-business-case. All four must reach "ready" before the idea locks into spec.

---

## Track 1: NEW APP Journey

### Step 1: Login
**What happens:**
- Workspace provisioned; personas, standards, model routing, and policy resolved for the tenant

### Step 2: Ideate & Venture
**What happens:**

Guided ideation using **four-pillar framework** (runs in parallel, not sequential):

**Pillar 1 — Desirability (Does it matter?)**
- **Founder persona leads:** Market opportunity research (TAM/SAM/SOM, competitive alternatives, wedge validation)
- **Target customer group agents (primary research):** Customer voice research
  - Search: "frustrations with current solution X" (Reddit, support forums, review sites, job postings showing pain)
  - Interviews: "What's your #1 frustration? What have you tried? What would make you switch?"
  - Synthesis: Customer needs, pain severity, solution gaps, willingness to pay
- **Contradiction detection:** Founder estimates TAM=$1B; customers report willingness-to-pay=$50/mo — does the math work?
- **Key questions:** Is this a real, severe, urgent problem customers will pay to solve?
- **Grill:** Is the pain point real (from customer voice, not founder assumption)? Would customers abandon current solution? Why is this the right wedge?

**Pillar 2 — Viability (Will it grow?)**
- **Economist persona leads:** Business model, market opportunity, go-to-market, investment case
- **Distributed research:**
  - Economist: Unit economics benchmarks (CAC/LTV from comparable products, pricing models, retention rates)
  - Domain expert: Competitive product pricing, build-vs-buy ROI
  - **Target customer agents:** Willingness-to-pay studies, switching costs, budget allocation for this problem
  - Founder: Go-to-market strategies in comparable markets, distribution channel benchmarks
- **Financial modeling:** CAC, LTV, gross margin, unit economics, 3-5 year P&L
- **Contradiction resolution:** Economist predicts CAC=$500; customer research shows they'd need 200% annual ROI to switch — implies CAC must be <$333 to work
- **Key question:** At what scale does this become profitable? How fast can we grow? Does customer willingness-to-pay support the unit economics?
- **Grill:** What's the unit-economic failure mode? Can we reach customers cost-effectively? What if customer acquisition costs are 2x our assumptions?

**Pillar 3 — Feasibility (Will it work?)**
- **Architect + Domain Expert personas lead:** Solution, product/IP, ecosystem, team & org
- **Distributed research:**
  - Domain expert: Competitive product features, emerging tech maturity, technical feasibility of wedge, technical debt in competitor solutions
  - Architect: Solution design patterns, integration complexity, infrastructure requirements, deployment models
  - **Target customer agents:** Current tech solutions they use, integration pain points, willingness to adopt new tech
  - Skeptic: What are we underestimating? What technical risks are hidden?
- **MVP scope:** Feature set, roadmap, IP strategy, partnership needs
- **Key question:** What's the riskiest part to build? Do we have the expertise? What do customers think is technically feasible?
- **Grill:** What breaks at scale? What could we be wrong about? What's the hardest part? Would customers trust this solution architecturally?

**Pillar 4 — Strategic Fit (Can we win?)**
- **Investor persona leads:** Alignment with corporate strategy, impact case, defensibility
- **Distributed research:**
  - Investor: Market timing/tailwinds, regulatory changes, macro economic factors, competitive funding/trajectory, threat of disruption
  - Board member: Asset leverage opportunities, portfolio synergies, cannibalization risk
  - **Target customer agents:** How does this fit with their corporate strategy? Are they evaluating alternatives from our competitors?
  - Skeptic: What's the moat really? How long can we defend this?
- **Key question:** How does this strengthen our moat? What's the worst case if competitors do this first?
- **Grill:** How does this defend against disruption? Is this a distraction or a core strength play? Would customers see us as credible in this market?

**Digital-twin agent ensemble:**
- Each persona develops their pillar, challenges the others, rounds to consensus
- Multi-turn debate per pillar, bounded by configurable turn cap
- Unresolved disagreements escalated to human decision (logged)

**Output:**
- **Business case** (four-section, pillar-organized): findings + evidence + assumptions + pillar-pass verdict for each
- Explicit **ProductIntent** capturing the strategic edge (moat, wedge, why-now, target segment)
- **Assumption register:** every business assumption with evidence level (proven/assumed/risky) and escalation path
- All decisions logged with persona attribution and human sign-off

**Best practices aligned:** Four-pillar venture framework (Desirability/Viability/Feasibility/Strategic Fit), customer research, financial modeling, strategic alignment

### Step 3: Strategy→Spec ★
**What happens:**

Explicit bridge from four-pillar business case to micro-level requirements, preserving the strategic edge through traceability.

**Inputs from Ideate & Venture:**
- **ProductIntent** (moat, wedge, why-now, target segment) — the load-bearing claims the product must preserve
- **Four-pillar business case:** desirability findings (customer pain, market readiness), viability findings (unit economics, GTM), feasibility findings (technology, team), strategic findings (defensibility, alignment)
- **Assumption register:** every risky business assumption

**Requirements generation:**
- **Desirability → User Stories + Acceptance Criteria:** "Users need X (from pillar 1)" becomes REQ-ID with acceptance criteria tied to customer pain severity
- **Viability → Business Rules + NFRs:** "Unit economics require <30% COGS" becomes BR-ID or NFR (scalability, performance thresholds)
- **Feasibility → Technical Requirements + Scope Boundaries:** "Risk: auth at scale" becomes explicit tech REQ for auth strategy; scope boundaries from MVP phase-gating
- **Strategic Fit → Alignment Requirements:** "Must integrate with Platform Y" becomes REQ-ID with dependency tracking

**Traceability + grill:**
- Every REQ/BR-ID **traces UP** to a ProductIntent or a specific pillar finding; orphaned requirements flagged as scope-creep advisory
- Dedicated grill pass interrogates the translation: "Does this requirement set still deliver the stated edge? What got dropped? What pillars are under-represented?"
- Unresolved assumption register items become "validation gates" (explicit tests in test cases to prove/disprove assumptions)

**Formal Requirements Specification:**
- SRS structured by pillar themes (Desirability section, Viability section, etc.)
- Clear, complete, consistent, achievable, testable
- Quality-criteria sign-off from Product Owner

**Output:**
- Locked product specification with end-to-end traceability: ProductIntent → Pillar → REQ/BR-ID → TC-ID → Code
- SRS document organized by pillar with quality-criteria sign-off
- ProductIntent certified by Product Owner
- Assumption register with validation gates mapped to test cases

**Best practices aligned:** Formal SRS (GeeksforGeeks Stage 3), strategy-to-spec bridge (MIT), requirements traceability (DataCamp), assumption validation

### Step 4: Architecture-as-Code
**What happens:**
- Generate target architecture from requirements + process models (if applicable)
- **Constrained by:**
  - **Enterprise/Application-tier context:** approved architectural patterns, reference architectures, architectural standards, technology choices
  - **RE graph from existing enrolled apps:** discover proven architectural decisions, identify existing microservices/platforms/libraries to integrate with, maintain consistency with organizational architecture
- Refine conversationally; adversarial analysis against requirements (attack surfaces, failure modes, cost, evolvability)
- Current/transitional/target states modeled
- Alignment posture: deterministic graph-diff against AaC SoT (advisory, never blocking)

**Grill-Me: Architecture Adversarial Review (Digital-Twin Led)**
- **DT Architecture Expert leads** (supported by DT Infrastructure Expert + DT Skeptic):
  - Are we making the right choices for the requirement set? What are the alternatives we didn't pick?
  - What could fail at 10x scale? At 100x scale? What's the breaking point?
  - What dependencies are we introducing? What could we be blind to?
  - How does this defend against future disruption? Is this future-proof?
  - What's the cost of undoing this decision later? Exit cost?
  - **DT check:** Does this align with ProductIntent? Are we still grounded in our business assumptions about scale/cost/time-to-market?
- **Results:** Advisory findings (tracked, escalated if critical); architecture stands or refinements surface; findings fed back to DT ensemble
- **Verification:** Risk assessment attached to ADRs; trade-offs documented; learnings captured for next iteration

**Output:**
- Versioned architecture diagram (C4 models generated from code, never hand-drawn)
- ADRs (Architecture Decision Records) for major choices with grill findings
- Risk assessment and trade-off analysis
- Grill-me session transcript (decisions made, trade-offs accepted)

**Best practices aligned:** Architecture-as-code, C4 models, design principles (GeeksforGeeks), adversarial architecture review

### Step 5: Scaffolding ★
**What happens:**

Ground-zero provisioning for new projects: Keel validates all required foundation items exist and orchestrates setup using your infrastructure tooling.

**Bring-your-own or use Keel templates:**
- **Your Terraform/CDK/Pulumi?** Keel runs your IaC plan (dry-run first, human approves, then provisions)
- **Your org's blueprint templates?** Keel instantiates them parameterised from the AaC model
- **No templates yet?** Keel provides optional starter blueprints (repo layout, CI/CD pipeline, IaC module starters, observability baseline wiring, IAM baseline) — use as-is or adapt

**Ground-zero checklist (Keel validates before continuing):**
- [ ] Repository: created, branch protection, permissions
- [ ] CI/CD pipeline: build, test, deploy automation wired
- [ ] Environments: dev/staging/prod with proper isolation, secrets management
- [ ] IAM: roles, permissions, service accounts configured
- [ ] Observability baseline: metrics, logs, traces, alert rules

**All provisioning is human-gated:**
- Dry-run: "Here's what will change (cost, permissions, blast radius)"
- Human approves
- Rollback plan documented and tested
- Resources created only on explicit approval

**Grill-Me: Scaffolding Readiness Review (Digital-Twin Led)**
- **DT Infrastructure Expert leads** (supported by DT SRE Expert + DT Skeptic):
  - Have we thought through all dependencies? What could break in provisioning?
  - Are secrets/credentials handled safely? What's the blast radius if something leaks?
  - What happens if provisioning fails halfway? Rollback plan tested?
  - Are we monitoring the right signals from day one? What could fail silently?
  - Do we have a runbook for common failure modes?
  - **DT check:** Does this infrastructure support our ProductIntent? Can we scale to our projected growth? Cost aligned with business model assumptions?
- **Results:** Advisory findings; provisioning plan stands or gaps surface; findings fed back to DT
- **Verification:** Rollback plan validated; ground-zero checklist confirmed; DT learnings captured

**Output:**
- Repository and infrastructure provisioned (or validated if pre-existing)
- CI/CD pipeline operational
- Environments (dev/staging/prod) ready for deployment
- Grill-me findings (provisioning risks, gaps, mitigations)
- Rollback plan documented and validated

**Best practices aligned:** Bring-your-own IaC tooling, ground-zero validation, infrastructure safety

---

## Transitional Architecture (EXISTING APP Track)

When adding features to an existing app undergoing modernization, the platform surfaces a **three-state architecture model**:

```
Current State  → Phase 1  → Phase 2  → Phase 3  → Target State
(As-is)        (Design)   (In-progress) (Ready)   (Future)
  [Services        [Design       [Implementation  [Waiting    [Next
   in prod]        + golden       + golden tests]  on Phase 2] gen
                    tests]
```

**Each feature decision is explicit:**
1. **Safe path:** Implement in current-state (no risk, no refactoring)
2. **Modernization path:** Implement in transitional-phase (effort +15%, unblocks downstream features, advances architecture)

Feature team chooses; **the choice is logged and visible to architecture team**. This ensures:
- **Low-friction feature delivery** (current-state features ship fast)
- **Gradual modernization** (features can co-deliver refactoring)
- **Transparency** (leadership sees architecture velocity, not "stuck in transition")
- **Risk management** (in-transition components are flagged; architects watch for conflicts)

---

## Track 2: EXISTING APP Journey

### Step 1: Login
**What happens:**
- Workspace provisioned

### Step 2: Ingest
**What happens:**
- Upload or connect code repositories
- Upload supporting documents (PPT, Word, PDF, images, diagrams)
- All ingested → Knowledge & Context Fabric

**Output:**
- Code and documents accessible to reverse-engineering engine

### Step 3: Reverse-engineer
**What happens:**

**Layer 1 — Deterministic facts:**
- AST + LSP + Tree-sitter → deterministic code knowledge graph + code maps
- No model guessing; purely syntactic structure

**Layer 2 — Evidential semantic overlay:**
- Multi-signal intent harvest:
  - Tests as executable specifications (assertions state expected behaviour)
  - Git history + tickets (blame → PR → linked issue recovers the rule)
  - Predicates, schema, constants, enums (business invariants)
  - User-facing error strings (rules stated verbatim)
- Dynamic invariants from runtime traces (if OTel/Dynatrace configured)
- Back-translation verification: every inferred rule tested against current behaviour

**Output:**
- Interactive visual code map (1,800+ nodes typical)
- Inferred process flows, API surface, data models, business rules
- Confidence-scored hypotheses (low/medium/high)
- Verification tests for each hypothesis

**Best practices aligned:** Two-layer RE (DataCamp), back-translation verification (MIT), deterministic code understanding (BrowserStack)

### Step 4: Async Map Review ★
**What happens:**
- Engineer browses interactive code map organically (no forced upfront checklist)
- **Application/Project-tier context available for reference:** compare inferred rules and patterns against certified org knowledge
- Each hypothesis offers: confirm / reject / edit UI with evidence inline + IDE deep-link
- Review prioritised: high-blast-radius × low-confidence first
- Progressive, non-blocking: uncertified hypotheses stay advisory, harden over time

**Output:**
- Certified understanding of existing codebase
- Gaps in understanding flagged (uncertified hypotheses remain `inferred-low-confidence`)

**Best practices aligned:** Requirements verification (GeeksforGeeks Stage 4), asynchronous review (MIT)

### Step 5: New-feature flow

**Key difference from NEW APP:** Feature ideation is **lightweight and alignment-focused** (not four-pillar from-scratch). Much of the business logic is already proven; the task is to validate feature alignment with existing ProductIntent and flag divergences.

---

**Phase 1: Load Existing Strategy (Ingestion)**

**Ingest existing app context:**
- Load **ProductIntent** (moat, wedge, why-now, target segment, version, last-updated-date)
- Load **business model** (unit economics targets, GTM strategy, margin assumptions, customer acquisition cost targets)
- Load **customer insights** (validated pain points, success metrics, NPS drivers, current customer segment)
- Load **architecture constraints** (current state, transitional phases, target state, stability flags)
- Load **team structure** (who owns what, capacity, expertise gaps from prior features)

**Validate completeness:**
- Is ProductIntent fresh (<6 months old)? Flag if stale.
- Are business model assumptions still valid? Flag if outdated.
- Do customer insights reflect current reality? Flag if last-updated >3 months ago.

---

**Phase 2: Feature Alignment Check (Lightweight Grill)**

Instead of four-pillar depth, ask five critical questions:

1. **Alignment:** Does this feature align with the ProductIntent? Does it serve the strategic edge?
   - ✅ Yes (feature directly serves stated moat/wedge)
   - ⚠️ Adjacent (related but not central to strategic edge)
   - ❌ Misaligned (contradicts ProductIntent)

2. **Segment:** Does this serve the target customer segment?
   - ✅ Yes (existing segment from ProductIntent)
   - ⚠️ New segment (requires ProductIntent SEGMENT-EXPANSION)
   - ❌ Out-of-scope (different market)

3. **Business model:** Does this contradict business model assumptions?
   - ✅ Consistent (aligns with unit economics, GTM strategy)
   - ⚠️ Stretches (marginally affects assumptions, needs validation)
   - ❌ Violates (e.g., free feature on paid-only model, breaks unit economics)

4. **Feasibility:** What's the technical risk? Can we build with current architecture/team?
   - 🟢 Low (existing tech stack, no new expertise needed)
   - 🟡 Medium (some new tech, need one specialist)
   - 🔴 High (new domain, requires new team or rearchitecture)

5. **Impact:** What metric does this move? Is the payback clear?
   - ✅ Clear (feature directly moves a KPI we track)
   - ⚠️ Indirect (feature enables other features or team capacity)
   - ❌ Unclear (no obvious metric, needs clarification)

**Output: Divergence Flags**
- ❌ SEGMENT-EXPANSION: Feature targets new customer segment
- ❌ WEDGE-SHIFT: Feature suggests new primary wedge/focus
- ❌ MODEL-VIOLATION: Feature contradicts business model assumption
- 🟡 TECH-RISK: Feature introduces significant new technical risk
- 🟡 METRIC-UNCLEAR: Success metric not obvious

---

**Phase 3: Divergence Resolution**

**If NO divergence flags:**
- Fast-path to feature spec (skip PO grill)
- Proceed to Architecture-as-Code

**If divergence flags:**
- **PO review:** Product Owner assesses each flag
  - **Reject:** Feature is out-of-scope, return to backlog
  - **Accept as intentional ProductIntent evolution:** Create new ProductIntent version, document change rationale, re-validate affected REQs
    - New version gets: `{version: v1.1, moat: updated, wedge: updated, ...}`
    - All existing REQs tracing to prior version are re-confirmed by feature team
    - Change logged in Git with audit trail (who, when, why)
    - Dashboard shows "ProductIntent evolved from v1.0 → v1.1; 3 features affected"

**If TECH-RISK or METRIC-UNCLEAR flags:**
- Feature team grills these specific risks (not full four-pillar, just the gap)
- Risk mitigation or metric clarification required before proceeding

---

**Phase 4: Feature Specification (Lightweight)**

**Strategy→Spec:** (grounded in RE graph + context library + **AaC transitional model**)

**Inputs:**
- Loaded ProductIntent (original or evolved version)
- Feature alignment validation (passed or resolved divergences)
- Feature assumptions (smaller register than from-scratch)
- Success metric (what we're trying to move)

**Bridge from strategy to requirements:**
- Feature aligned to ProductIntent statements become REQ-IDs with traceability
- Business model assumptions tied to feature become BR-IDs or NFRs (e.g., "margin must stay >40%" → NFR-COST-TARGET)
- New business assumptions from divergence resolution become validation gates (tests to prove/disprove)
- Process-impact analysis: deterministic check per REQ-ID against inferred/certified process models
  - If process-breaking: escalate to Business Process Design (Phase 2) or re-scope
  - If process-neutral: proceed with lower friction

**Architecture-as-Code:** (grounded in RE graph, current/transitional/target states)
- Show the **three-state model:** current-state baseline, transitional-phases with design, target-state
- Display: "60% of components in target, 30% transitional (Phase 2 in-progress), 10% current"
- If feature chose modernization path: show refactoring design + golden tests for equivalence
- If feature chose safe path: show current-state component, flag any dependencies on in-transition components

**Scaffolding (if new service):** Same as NEW APP track

**Output — Feature Spec (Lightweight):**
- **Feature scope:** User stories, acceptance criteria (aligned to ProductIntent)
- **Feature assumptions:** Smaller register (only assumptions specific to this feature, e.g., "customer segment is 10K users")
- **Validation gates:** Focused on divergence risks and unit-economic assumptions (smaller than from-scratch)
- **Success metric:** What KPI does this move? How will we measure success?
- **ProductIntent impact:** If ProductIntent evolved, document new version and re-validated REQ set
- **Architecture decision:** Safe path or modernization path for component implementation

---

## Shared Tail: Build · Test · Deploy · Measure

Both tracks converge here. This phase is **not waterfall** — it is a capability library where phases compose.

**See also:** [EXECUTION-PLANE-ARCHITECTURE.md](./EXECUTION-PLANE-ARCHITECTURE.md) — if your feature includes orchestration of long-running business processes, workflow engines, or multi-step state machines, consult this architecture reference for: topology selection (local, service-scoped, domain-scoped, or cross-domain), state management patterns, execution contracts, failure handling strategies, observability instrumentation, and governance models.

### Step 1: BUILD

**Code generation & alignment:**
- Deterministic: project structure, boilerplate
- Agentic: design decisions, edge-case handling, patterns
- Drift check (deterministic graph-diff against AaC target state)
- Anti-duplication check (RE graph + standards registry)
- Context freshness check (4-tier context library)

**Modernization integration (if feature includes refactoring):**
- Generate refactoring according to **transitional-phase design** (which components, migration strategy)
- Create golden tests for equivalence: current behavior must be preserved during refactoring
- Refactoring code is isolated in separate commits tagged `[modernization-phase-N]`
- Feature code and refactoring code are tested in isolation first, then integrated

**Automation:**
- Lint/format/type-check runs on every file write (advisory by default)
- Secrets scan blocks (hardcoded secrets on blocking list)
- For refactoring: golden tests must pass (equivalence check) — blocking gate

**Grill-Me: Code Design & Implementation Review (Digital-Twin Led)**
- **DT Build Engineer Expert leads** (supported by DT Architect Expert + DT Skeptic):
  - Are we building the right thing? Does this match the spec intent?
  - Are there simpler approaches we're missing? Over-engineered?
  - What edge cases are we handling / not handling? Risks?
  - Are we reusing existing patterns and libraries, or reinventing?
  - What could break this in production? Scaling? Concurrency? Data corruption?
  - Is the code maintainable for the next person? Naming, structure, testability?
  - **DT check:** Does this implementation serve the ProductIntent? Are we still grounded in architecture decisions we made? Any new risks we didn't anticipate?
- **Results:** Advisory findings (complexity, maintainability, risk); blockers if critical logic flaws detected; findings fed back to DT
- **Verification:** Code quality gates (lint, format, type-check) pass; grill findings addressed or escalated; DT learnings captured for next iteration

**Output:** 
- Feature code → Git (feature branch, linked to REQ-ID)
- If modernization included: refactoring commits + golden tests + phase-completion evidence → Git
- Grill-me findings (code quality, risk assessment, maintainability notes); fed back to DT ensemble

**Standards alignment:** Clean architecture, design review discipline, maintainability — see DORA/NIST SSDF for measurable benchmarks.

### Step 2: TEST (parallel with Build, not sequential)

**Test pyramid auto-generation (11 layers):**

| Layer | Purpose | Auto-gen? | Gate |
|---|---|---|---|
| Unit | Single function | ✅ | Advisory |
| Integration | Component interactions | ✅ | Advisory |
| Contract | Service interfaces | ✅ | Advisory |
| API | Endpoint behavior | ✅ | Advisory |
| E2E | User journeys | ✅ | Advisory |
| UI | Visual regression | ⚠️ Partial | Advisory |
| Performance | Latency, throughput | ✅ | Advisory |
| Scalability | Load, concurrency | ✅ | Advisory |
| Resilience | Fault injection | ✅ | Advisory |
| Observability | Logging, metrics, traces | ✅ | Advisory |
| Security | OWASP Top 10 + threat model | ✅ | Blocking (deploy) |

> *Security test failures block deployment. Coverage gate (FR-TST-10) blocks release if any REQ-ID has zero passing tests. Accessibility failures block release for UI-surface features. All other test failures are advisory-tracked with escalation SLA.*

**Test generation informed by:**
- **Enterprise/Application-tier context:** testing standards, approved testing frameworks, testing patterns, quality thresholds

**Coverage gates:**
- Every REQ must have a covering test
- No duplicate tests (de-duped on TC-ID)
- Traceability matrix: REQ → TC-ID → code (no broken links)

**Grill-Me: Test Completeness & Risk Coverage (Digital-Twin Led)**
- **DT QA/Test Expert leads** (supported by DT Build Engineer Expert + DT Skeptic):
  - Are we testing the right things? What's the most likely failure mode we're NOT testing?
  - What edge cases are we missing? Boundary conditions? Data corruption scenarios?
  - Are we testing non-functional requirements (performance, security, resilience)?
  - What happens under load? Concurrency? Database failures? Network timeouts?
  - Are our tests fragile? Do they test implementation or behavior?
  - What would break silently in production that we're not catching?
  - **DT check:** Are we testing what matters for the ProductIntent? Do our tests validate the business assumptions we made?
- **Results:** Advisory findings (gap analysis); blockers if critical coverage missing; findings fed back to DT
- **Verification:** Coverage gates pass; grill findings addressed (new tests written or risks escalated); DT learnings captured

**Output:** Tests → Git; coverage report tracked; failing tests become tech-debt items; grill-me findings (test gaps, risk coverage); fed back to DT ensemble

**Best practices aligned:** 10 testing principles (GeeksforGeeks), TDD (DataCamp), coverage gates (BrowserStack), test completeness

### Step 3: CONTINUOUS PARALLEL PROCESSES (always-on, never block)

**Verification Fabric (FR-VER):**
- Party-mode broad review (architect, ops, security, customer personas)
- Specialist deep-dive if ≥2 domains flag issues
- Published as live advisory posture (tracked, escalates on SLA)

**Security Loop (FR-SEC):**
- Daily CVE/SCA scan
- Impact analysis (use RE graph to locate affected code)
- Auto-remediate + test
- SLA tracking: Critical <72h, High <7d
- CVE fix PR with human review required before merge

**Drift Monitoring:**
- Deterministic graph-diff against AaC target
- Flagged as advisory

**Observability:**
- Metrics, logs, traces live
- SLO dashboard active
- Alerts monitoring

**Grill-Me: Continuous Monitoring & Signal Quality (Digital-Twin Led)**
- **DT SRE/Ops Expert leads** (supported by DT Data/Analytics Expert + DT Skeptic):
  - Are we monitoring the right signals? What could fail silently?
  - Are alerts tuned correctly? False-positive rate? Miss rate?
  - Do we have visibility into data consistency? Transaction integrity?
  - What's happening at the edges (slow responses, retries, error spikes)?
  - Can we correlate issues across services? Do we understand dependencies?
  - What would it take to lose customer data without detecting it?
  - **DT check:** Are we observing what matters for ProductIntent? Can we detect if we're not meeting our business model assumptions (e.g., CAC, retention, SLA)?
- **Results:** Advisory findings; signal improvements flagged; findings fed back to DT
- **Verification:** Observability dashboard reviewed; gaps addressed (new metrics, new alerts, alerting rules tuned); DT learnings captured

**Output:** Live observability posture; grill-me findings (signal gaps, alerting improvements); fed back to DT ensemble

---

### Step 4: DEPLOY

**Pre-deploy checks (staging environment):**
- Security gate: no secrets, no critical CVEs, SAST passed
- Compliance gate: traceability intact, no breaking changes
- SLO alignment check: NFRs met in load test
- Staging deployment + full test suite + smoke tests

**Grill-Me: Deployment Safety Review (Digital-Twin Led)**
- **DT SRE/Ops Expert leads** (supported by DT Skeptic + DT Infrastructure Expert):
  - Is this safe to ship? What could go wrong in production?
  - What's our rollback plan? Tested? How long to rollback?
  - Are we prepared for the failure cases? Broken dependencies? Data corruption?
  - Do we have adequate monitoring in place BEFORE we ship?
  - What's the blast radius if this goes wrong? Who gets impacted? When?
  - Can we roll this out incrementally (canary first) or is it all-or-nothing?
  - **DT check:** Is this deployment aligned with our ProductIntent? Does it preserve our business model assumptions? Any new operational risks we underestimated?
- **Results:** Advisory findings (risk assessment); blockers if safety concerns critical; findings fed back to DT
- **Verification:** Rollback plan validated; deployment strategy confirmed; observability pre-validated; DT learnings captured

**Production deployment:**
- Go/no-go decision (all blocking gates passed, advisory findings reviewed, grill-me concerns addressed)
- **Your deployment tool executes the rollout** (canary, blue-green, rolling — strategy you configured and validated)
- Keel monitors deployment signals in real-time: error rate, latency (P95/P99), resource usage — aggregated from your observability tool (Datadog, New Relic, Prometheus, etc.)
- Health checks validated per stage; if critical alert fires, your deployment tool's configured auto-rollback triggers; Keel logs the incident
- Deployment record → Git (commit SHA, time, who authorized, strategy used)

**Post-deployment (first 24h):**
- Intensive monitoring of signals via your observability integration
- On-call paged if critical issues detected (via your alerting tool)
- Post-deployment grill-me (led by DT): "Did things go as expected? What surprised us? What do we learn for next iteration?"

**Output:** Code running in production via your deployment tool; observability signals nominal; grill-me findings (deployment lessons, risk mitigations); fed back to DT ensemble

**Best practices aligned:** Staging environment (BrowserStack), deployment strategies (GeeksforGeeks), security gates (DataCamp), deployment safety

---

### Step 5: MEASURE & FEEDBACK

**Metrics collection:**

*Lifecycle metrics:*
- Cycle time (idea → merged)
- Gate pass rates
- Drift incidents
- Test coverage
- Security SLA attainment
- DORA metrics (deployment frequency, lead time, change failure rate, MTTR)
- **Modernization metrics (EXISTING APP):** % of components in each state (current/transitional/target), phases completed/in-progress, velocity toward target, which phases are blocked and why

*Runtime metrics:*
- SLO attainment
- Error rate
- Latency (p95)
- User adoption
- Feature-specific KPI (the metric the feature was built to move)

*Business metrics:*
- Revenue impact
- Customer satisfaction (CSAT/NPS)
- Cost

**Grill-Me: Outcome Retrospective & Learning (Digital-Twin Led)**
- **All DT personas grill** (led by DT Economist + DT Founder + DT Customer agents):
  - Did we measure what matters? Were our metrics right?
  - Was the KPI achieved? If not, why? Was it a wrong assumption?
  - What surprised us? What did we learn about customers / market / technology?
  - Did the feature deliver what the spec promised? Or did reality diverge?
  - What would we do differently next time? Quicker to ship? Different approach?
  - Are there systemic issues we discovered? Process gaps? Skill gaps?
  - **DT Learning Loop:** Did our ProductIntent hold? Which assumptions proved correct vs. wrong? How do we update the DT personas for next iteration?
    - Example: "Assumed CAC=$500; actual=$750. Economist persona updates assumption. Impacts viability model for next features."
    - Example: "Customer agents said WTP=$200/mo; we charged $150; faster adoption than projected. Infrastructure Expert flags: scaling needs rework."
- **Results:** Learning findings; assumption validations; backlog improvements; process improvements escalated; **DT personas updated for next iteration**
- **Verification:** Findings linked to next iteration priorities; learning archived and attributed to DT personas; vision drift assessed

**Feedback loop → backlog:**
- Team reviews metrics weekly/bi-weekly
- Was the KPI achieved? Why or why not?
- Grill-me findings incorporated into retrospective
- Technical gaps? Quality issues?
- Customer feedback?
- New tickets created in Jira/ADO/Linear (team's native system, not parallel backlog)
- Linked back to original feature (traceability)
- Prioritized for next iteration
- Vision drift report: Did feature set deliver ProductIntent? (feeds KR)

**Output:** 
- Next feature idea re-enters the journey at Ideate & Venture (NEW APP) or New-feature flow (EXISTING APP)
- Grill-me findings (learning, improvements, process gaps)
- Vision drift assessment (KPI attainment vs ProductIntent)

**Best practices aligned:** Metrics taxonomy (GeeksforGeeks), quality factors (7: portability, usability, reusability, correctness, maintainability, reliability, efficiency), TQM (Total Quality Management) evolution, continuous learning

---

## Feature Ideation: NEW APP vs EXISTING APP

| Dimension | NEW APP (Four-Pillar) | EXISTING APP (Lightweight) |
|---|---|---|
| **Scope** | Build full business case from zero | Align feature to proven strategy |
| **Upfront work** | Research desirability, viability, feasibility, strategic fit | Load existing ProductIntent + business model + customer insights |
| **Ideation timeline** | Weeks (research → grill → business case → spec) | Days (ingest → grill → spec) |
| **Personas involved** | Founder, Economist, Architect, Board Member | Product Owner (light involvement), Feature team |
| **Grill depth** | Deep: 20+ questions across four pillars | Shallow: 5 alignment questions; deep-dive only if divergences |
| **Key output** | 4-section business case + ProductIntent | Feature spec + divergence flags ± ProductIntent evolution |
| **ProductIntent** | Created, certified by PO | Ingested, may evolve with PO approval |
| **Success metric** | Entire business model validated | Feature metric tied to existing KPIs |
| **Risk management** | Validate all four pillars before building | Flag divergences early; validate only at-risk assumptions |

**Decision tree:**
- **NEW APP?** → Go through full four-pillar ideation (weeks)
- **EXISTING APP, feature aligns to ProductIntent?** → Lightweight (days)
- **EXISTING APP, feature diverges from ProductIntent?** → Lightweight + PO grill → (intentional evolution) or (backlog)

---

## Multi-player Note

Both tracks read linearly for clarity. In reality:
- Dozens of engineers, architects, POs work concurrently across isolated, branch-scoped workspaces
- When an architect moves the AaC **target state**, affected in-flight branches get **advisory drift notification + impact analysis** (not a hard stop)
- Conflicts on shared artifacts surface for explicit resolution
- Certified shared artifacts are immutable-by-version (no silent overwrites)

---

## Control Plane Operating Throughout

Every step runs under the Control Plane:

- **Advisory by default:** drift, style, coverage gaps, alignment warnings tracked but don't stop work
- **Blocking rarely:** hardcoded secrets, critical CVEs, broken traceability on release, destructive actions
- **Bypass ledger:** every override logged (who, why, risk, time-boxed expiry) — visible to leadership
- **Escalation ladder:** unresolved critical/high advisories escalate on a clock
- **Trust-tiered friction:** clean-record teams see less interruption; new teams or high-blast-radius surfaces see more

---

## Knowledge & Context Fabric (Substrate Below All Steps)

- **L1 deterministic graph:** AST + LSP + Tree-sitter → Neo4j code knowledge graph
- **L2 evidential overlay:** multi-signal harvest, back-translation verified, confidence-scored, human-certified
- **4-tier context library:** Enterprise → Application → Project → Team (scoped, curated, certified, reviewed)
- **Architecture-as-Code SoT:** current/transitional/target states, versioned in Git
- **Data residency:** code, RE graph, context, vectors stay in tenant boundary; only metadata crosses

---

## Traceability: End-to-End

**Path:** Idea → ProductIntent → REQ/BR-ID → SRS → Test Case (TC-ID) → Code → Git Commit → Deployment → Production Metric → VoC → Next Idea

**Assurance:**
- Every artifact has a stable ID (immutable)
- Every AI-generated artifact records model, prompt, reviewer, timestamp
- Broken links are deterministically detected and flagged as blocking controls (release gate)
- Provenance ledger tracks every decision, override, certification

---

## Phase 2 Extensions (Documented Separately)

- **Business Process Design** (domain-conditional for regulated industries): BPMN models, state machines, grill-me specialization for process questions
- **Process-Impact Analysis** (existing-app feature gating): deterministic check per REQ-ID against process models; flags process-breaking changes before architecture
- **Execution Plane Architecture** (reference architecture for orchestration): topology decision framework, state management patterns, execution contracts, failure handling, observability, complexity heuristics, versioning, cost modeling, and governance for long-running processes — see [EXECUTION-PLANE-ARCHITECTURE.md](./EXECUTION-PLANE-ARCHITECTURE.md)

All documented in separate specs; referenced in PRD §11.3, §18 (Phase 2 backlog), and §10 respectively.

---

## Success Metrics (Phase 1 + Phase 2)

- **Deployment frequency:** 1x per day (per team)
- **Lead time for change:** <5 days (PR to production)
- **Change failure rate:** <15%
- **MTTR:** <1 hour for critical issues
- **Test auto-generation coverage:** ≥80% of TC-IDs
- **Security SLA attainment:** ≥95% of Critical CVEs <72h
- **Drift incidents:** <5% escalated to deploy gate
- **Advisory SLA attainment:** ≥90% of critical/high findings resolved before release
- **End-to-end traceability:** ≥90% of features trace idea → KPI with zero broken links

---

## Standards & Quality Alignment

This journey is designed to align with the following recognised industry standards and frameworks:

- **DORA metrics** — Deployment frequency, lead time, change failure rate, MTTR (directly tracked in §Measure step)
- **SLSA (Supply-chain Levels for Software Artifacts)** — Provenance, reproducibility, build integrity (FR-TRC-02, FR-REL-03)
- **NIST SSDF (Secure Software Development Framework)** — Threat modelling, security testing, vulnerability remediation (FR-SEC-01..04, FR-TST-05)
- **OWASP ASVS (Application Security Verification Standard)** — Security test coverage (FR-TST-05)
- **ISO/IEC 27001** — Risk management, access control, audit logging (FR-MT-04, FR-GOV-05)

Alignment is assessed through measurable outcomes (DORA metrics, CVE SLA attainment, traceability completeness) rather than self-assigned scores. Design-partner validation will establish baseline benchmarks as the platform moves from pilot to GA.

---

## Grill-Me, Verification & Traceability — Complete Coverage

Every step of the journey has **three persistent quality mechanisms**:

| Step | Grill-Me (Adversarial Review) | Verification (Quality Gate) | Traceability (Artifact Chain) |
|---|---|---|---|
| **NEW APP:**
| 1. Login | ✅ — | ✅ Workspace validation | ✅ Workspace ID |
| 2. Ideate & Venture | ✅ Four-pillar + party-mode | ✅ Pillar verdicts + multi-persona | ✅ Business case → ProductIntent |
| 3. Strategy→Spec | ✅ Bridge grill pass | ✅ SRS quality validation | ✅ REQ traces to ProductIntent |
| 4. Architecture-as-Code | ✅ Architect grill (trade-offs, scale, risk) | ✅ Adversarial analysis, risk assessment | ✅ AaC → ADR → Requirements |
| 5. Scaffolding | ✅ Platform engineer grill (provisioning, safety) | ✅ Rollback validation, dependency checklist | ✅ Blueprint → AaC topology |
| 6. BUILD | ✅ Senior engineer grill (design, edge cases) | ✅ Code review, lint/format/type-check | ✅ Code → REQ-ID → Git |
| 7. TEST | ✅ QA grill (coverage gaps, risk scenarios) | ✅ Coverage gates, traceability matrix | ✅ TC-ID → REQ → Code |
| 8. Continuous Processes | ✅ SRE grill (monitoring, signals, observability) | ✅ Verification fabric, security loop, drift check | ✅ Advisory findings tracked |
| 9. DEPLOY | ✅ Release manager grill (safety, rollback, blast radius) | ✅ Pre-deploy checks, post-deploy validation | ✅ Deployment record → Git |
| 10. Measure & Feedback | ✅ Product lead grill (outcome, learning, drift) | ✅ Metric validation, vision drift report | ✅ Metric → Feature → ProductIntent |
| **EXISTING APP:**
| 1. Load Strategy | — | ✅ ProductIntent freshness validation | ✅ ProductIntent loaded + version |
| 2. Alignment Check | ✅ Five-question grill (alignment, segment, model, tech, metric) | ✅ Divergence detection | ✅ Feature → ProductIntent |
| 3. Divergence Resolution | ✅ PO grill (intentional evolution or out-of-scope) | ✅ Impact analysis | ✅ ProductIntent versioning + audit trail |
| 4-10. (Same as NEW APP from Architecture-as-Code onward) | ✅ | ✅ | ✅ |

**Key:** ✅ = Present and explicit in the journey

---

## ProductIntent Evolution & Governance

**ProductIntent is a living artifact.** It's created during NEW APP ideation, then evolves as features signal market changes, customer needs, or strategic shifts. The platform tracks every evolution.

### When ProductIntent Evolves (EXISTING APP Feature Flows)

Divergence flags trigger ProductIntent review:
- **SEGMENT-EXPANSION:** Feature targets new customer segment → PO decides: intentional expansion or out-of-scope?
- **WEDGE-SHIFT:** Feature suggests primary wedge shift → PO decides: intentional pivot or feature misaligned?
- **MODEL-VIOLATION:** Feature breaks unit-economic assumptions → PO decides: intentional model evolution or feature scope error?

**If PO accepts evolution:**
1. Create new ProductIntent version (v1.0 → v1.1) in Git
2. Document change rationale (why the shift? what did we learn?)
3. Flag all existing REQs tracing to v1.0 with `ProductIntentDriftAdvisory`
4. Feature team re-confirms each affected REQ against new ProductIntent
5. Change audit-logged: who, when, why, impact

**If PO rejects evolution:**
1. Feature is out-of-scope; returns to backlog
2. Feature team can re-scope or re-prioritize

### ProductIntent Versioning

Every ProductIntent version is immutable and versioned in Git:

```
ProductIntent v1.0 (2026-Q1)
  moat: proprietary ML model for compliance
  wedge: enterprise compliance automation
  why-now: regulatory pressure post-scandal
  target-segment: large enterprises (1000+ employees)
  strategic-edge: [model accuracy, compliance depth, speed]
  
→ Feature: "Export compliance reports"
   divergence: SEGMENT-EXPANSION (mid-market 100-500 emp)
   PO decision: ACCEPT
   
ProductIntent v1.1 (2026-06-22) 
  moat: proprietary ML model for compliance
  wedge: enterprise + mid-market compliance automation
  why-now: regulatory pressure; market consolidation in mid-market
  target-segment: enterprises (1000+) + mid-market (100-500)
  strategic-edge: [model accuracy, compliance depth, speed, price flexibility]
  rationale: "Strong mid-market demand; expanding wedge without diluting enterprise focus"
  
→ Affected REQs re-confirmed: REQ-001 (enterprise pricing) still valid; 
  REQ-042 (single-tenant) flagged — need multi-tenancy support
```

### Measurement: Vision Drift

At periodic retro (end-of-quarter), measure **ProductIntent fidelity**:

1. **Delivered features:** Which ProductIntent versions did they serve?
2. **Unplanned evolution:** How many ProductIntent versions were created? Why?
3. **REQ alignment:** What % of delivered REQs traced to ProductIntent? Were any features out-of-scope?
4. **Vision drift score:** Did the feature set deliver the stated strategic edge?

**Output: Vision Drift Report** (feeds KR from PRD §3.2: <5% of features flagged as "vision drift" at retro)

---

*End of Customer Journey. See PRD (AI-PDLC-Platform-PRD.md) for full technical specification with all FR-/NFR- IDs and detailed functional requirements.*
