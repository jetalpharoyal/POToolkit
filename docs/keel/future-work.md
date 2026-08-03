# Keel — Future Work Backlog

**Source:** C-Suite Adversarial Panel Review (7 reviewers: CTO, CPO, CISO, CFO, CRO, COO, VP Engineering)  
**Panel verdict:** CONDITIONAL — strong thesis, right instincts, fixable gaps.  
**Date captured:** 2026-06-25

This file tracks two categories of deferred work:
1. **Fix Before Scale** — must complete before expanding beyond pilot / beyond ~100 engineers
2. **Deferred Acceptable** — known gaps that can wait for a later release without blocking market entry

Items in **Fix Before Launch** have been actioned directly in the PRD. This file covers what comes after.

---

## Fix Before Scale (Pilot → Enterprise)

These are not blockers for the initial launch but must be resolved before rolling out beyond a pilot team or a single business unit.

---

### S1 — RE-graph freshness as engineered, load-tested SLO
**Owner:** CTO / Distributed Systems lead  
**Raised by:** CTO, CPO, CISO, CRO, COO, VP Engineering (6/7)  
**FRs affected:** FR-RE-05, FR-RE-18, NFR-05, NFR-06

**What needs to happen:**
- Convert the FR-RE-05/18 "freshness <1 working-day p90" claim from an assertion into an engineered, load-tested SLO
- Specify and test: Neo4j write-contention handling under thousands of commits/hour; LSP server pooling, warm-up cost, and memory ceiling; cross-repo/shared-library symbol fan-out blast-radius; consistency model under concurrent writes
- Prototype AaC-change impact fan-out and golden-test reconciliation under a simulated 1,000-branch load
- Document the per-language LSP memory/CPU profile at 1M and 10M LOC to validate the <4hr ingestion target
- Only after load-testing: update FR-RE-05/18 with concrete p90 SLO values derived from measurement, not assertion

**Why it matters:** The RE graph is the moat. If freshness degrades under real commit load, the deterministic-truth guarantee (Principle 2) collapses and the entire "ground truth over guesswork" thesis falls with it.

---

### S2 — Fully-loaded capacity and cost-and-margin model at scale
**Owner:** CFO + CTO  
**Raised by:** CFO, CPO, CRO, COO (4/7)  
**FRs affected:** FR-COST-01, FR-COST-02, FR-MOD-08, NFR-08

**What needs to happen:**
- Build a bottoms-up per-feature COGS model at 1K/5K/10K concurrent engineers, accounting for: DT ensemble inference cost (per-milestone, per-persona tier), RE graph storage + freshness compute, vector store retrieval, OPA egress checks, CI test generation, CVE scan runs
- The architecture forbids cross-tenant inference/embedding economies (FR-MOD-06). Cost scales super-linearly with engineer count — prove the price floor clears target gross margin at the isolation-heavy top end where the biggest contracts sit
- Define overage and burst pricing so FR-MOD-08 token caps never silently degrade a paid product mid-sprint (a budget cap firing should be a billing event, not a silent feature degradation)
- Re-baseline the O4/KR2 "≥20% cost reduction" OKR against the actual status-quo stack (GitHub Copilot + Jira + manual QA + dedicated QA engineers), not a single-model self-referential baseline
- Produce a customer-runnable before/after TCO protocol with cost crossover and payback period charts for the enterprise sales motion

---

### S3 — Rollout, change-management, and adoption programme beyond the single pilot
**Owner:** COO / Head of Customer Success  
**Raised by:** COO, CPO (2/7)  
**FRs affected:** FR-MT-06 (onboarding), FR-MDN-03, FR-MDN-04

**What needs to happen:**
- Define a phased rollout playbook: waves with explicit entry/exit criteria (metrics, readiness gates), not just "pilot then GA"
- Champion network: target ~1 champion per 50 engineers (trusted practitioners who vouch for and support adoption, not mandated platform admins)
- Baseline capture protocol: before Keel lands in a team, capture the pre-Keel state of the improvement OKRs (cycle time, test coverage, CVE SLA, cost-per-feature) so improvement can be demonstrated rather than asserted
- Adoption KPIs: distinguish "active use" (grill-me engaged, RE graph queried, drift acted upon) from "installed but bypassed" (advisory backlog growing, bypass rate high)
- A "sunset the old way" decision point: explicit criteria for when a team stops manual PRD, manual architecture review, manual test writing — and what support they get through the transition
- Change management materials: team lead briefing, engineer onboarding, PO/business stakeholder orientation — the platform touches all three audiences and needs tailored on-ramps for each

---

### S4 — Keel-as-a-service operations: SLOs, support tiers, runbooks, graceful-degradation contracts
**Owner:** COO / SRE lead  
**Raised by:** COO, VP Engineering (2/7)  
**FRs affected:** NFR-10 (resilience), FR-GOV-04 (blocking controls), FR-TRC-03, FR-TST-05/10

**What needs to happen:**
- Platform availability SLA: define uptime targets per environment (dev/staging/prod) and per-tier (read-only beachhead vs full platform)
- Explicit design rule formalised as an FR: **"No Keel outage may halt a production hotfix."** Blocking controls (traceability link check, security test gate, OPA egress) must operate from cached/last-known-good state when live services are down, with retroactive audit reconciliation on recovery
- Keel-degraded mode: deterministic blocking checks (secrets regex, CVE severity lookup, link existence) run from cached state; LLM-based advisory functions suspend with a "Keel advisory unavailable" notice; no engineer is blocked from deploying a fix
- Mass RE-graph-staleness recovery runbook: what happens when webhooks fail across 50+ enrolled repos simultaneously — detection, prioritisation, recovery SLA
- Per-integration blast-radius map: for each integration point (GitHub, Jira/ADO, CI/CD, Datadog, ArgoCD) — what fails if this integration goes down, what the containment boundary is, and the recovery procedure
- Support tier definitions: self-serve (docs + advisory backlog tool), platform-team-supported (named CSM), enterprise (on-call SLA)

---

### S5 — Named advisory-operations function with control-health loop
**Owner:** Platform / Governance owner  
**Raised by:** CISO, COO, CTO, CPO (4/7)  
**FRs affected:** FR-GOV-05, FR-GOV-06, FR-MDN-03, FR-MDN-04

**What needs to happen:**
- Assign a named role/team that owns: control fire-rate, action-rate, bypass-rate, and advisory-backlog age across the tenant estate
- Control-health loop: an automatic process that detects and escalates noisy controls (high fire-rate, low action-rate, high bypass-rate) for review and potential retirement or recalibration — an advisory control that nobody acts on is worse than no control (noise without signal)
- Model the advisory-debt steady state: at 10K engineers, estimate the volume of advisories generated per week and the capacity needed to action, escalate, or retire them within SLA — if it exceeds available capacity, the model is wrong, not the team
- Grill-gaming as a first-class metric: instrument and surface "bypass + logged-decision" patterns per team/engineer, feed into trust tiers (FR-GOV-07) — teams gaming grill-me should see their trust tier reduce, increasing scrutiny
- Critical-surface backstop: for the highest-blast-radius surfaces (payments, claims, PII, auth), advisory controls should have a hard backstop (e.g., if >3 unacted advisories on a critical surface, escalate automatically regardless of advisory SLA)

---

### S6 — Scale modernisation coordination beyond a single Architecture Lead; add brownfield-intent bootstrap
**Owner:** Architecture Lead / Head of Modernisation + CPO  
**Raised by:** COO, CPO, VP Engineering (3/7)  
**FRs affected:** FR-MDN-01..04, FR-COL-05, FR-PD-01a, FR-PD-02a

**What needs to happen:**
- **Modernisation coordination at scale:** The Architecture Lead is a single-role bottleneck across 50+ repos. Define a Modernisation Guild (representatives from each domain/platform team, meeting cadence, decision authority) that distributes coordination without requiring central approval for every component claim or exclusive window
- **Component ownership tiers:** distinguish high-blast-radius components (Architecture Lead veto power, FR-COL-05 exclusive windows) from routine components (guild advisory, no veto) — don't route everything through the same lane
- **Brownfield intent bootstrap:** FR-PD-01a and the lightweight 5-question grill presuppose a certified ProductIntent, but a genuine 30-year legacy estate has none as structured artifacts. Add a one-time intent-reconstruction on-ramp: a targeted session that uses the L2 RE graph + git history + key-stakeholder interviews to reconstruct a "best available" ProductIntent, clearly marked as `confidence: reconstructed` and subject to a rapid certification campaign before the lightweight flow can run

---

### S7 — Experience-tiered UX and per-tenant RE-confidence calibration dashboard
**Owner:** CPO / VP Engineering  
**Raised by:** VP Engineering, CPO (2/7)  
**FRs affected:** FR-GOV-07 (trust tiers), FR-RE-10/11/13, FR-EXE-03a

**What needs to happen:**
- **Experience-tiered UX:** At 10K engineers, juniors are the majority, yet the platform's autonomy model asks engineers to adjudicate architecture trade-offs, evaluate inferred-rule confidence, and decide safe-path vs modernisation-path effort trade-offs — senior calls that most engineers can't make well. Add experience tiers to the UX:
  - Junior/default: pre-filled recommended grill answers with "why" explanations; safe-path pre-selected with a clear explanation; DT recommendations shown as single synthesised guidance, not multi-persona debate transcripts; escalate-to-lead on complex trade-offs
  - Senior/expert: current full model — multi-persona debate visible, manual path selection, full advisory detail
  - Trust tier input (FR-GOV-07): experience tier adjusts friction in combination with team track record
- **RE calibration dashboard:** Confidence labels (high/med/low on FR-RE-10/11) won't earn engineer trust without a visible track record. Add per-tenant calibration data: "High-confidence rules on this repo: 94% confirmed by engineers (sample of last 30 days)." Auto-demote a tier's authority if precision drops below threshold. Show staleness-triggered re-verifications as a "due for re-check" lane, distinct from new inferences.

---

### S8 — Tamper-evident provenance/bypass ledgers and dual-auth for security break-glass
**Owner:** CISO  
**Raised by:** CISO (1/7 — but flagged as compliance table-stakes)  
**FRs affected:** FR-TRC-02, FR-GOV-04, FR-GOV-05, FR-MT-07

**What needs to happen:**
- **Tamper-evident ledgers:** The provenance ledger (FR-TRC-02) and bypass ledger (FR-GOV-05) are the audit backbone and the basis for the certificate of deletion (FR-MT-07). They must be: append-only (no deletion, no modification), hash-chained (each entry references the hash of the prior entry), and externally anchored (periodic external timestamp/notarisation service) — so no internal actor, including a compromised platform admin, can silently alter the audit trail
- **Dual-auth for security break-glass:** FR-MT-05 allows a single Team Lead to override any FR-GOV-04 blocking control, including hardcoded secrets, critical CVE to prod, and failing security tests. Require two-person authorisation for the security-relevant subset (secrets, critical CVE to prod, failing OWASP/security tests); the second authoriser must be Architecture Lead or CISO for the highest-severity items
- **DT web research through context firewall:** FR-IDE-03 personas conduct live web research (Reddit, forums, analyst reports) that feeds ProductIntent and go/no-go decisions. Route web-search tool calls through the same taint/egress control as the model router (FR-MOD-05) to prevent tenant product strategy leaking via search query content

---

## Deferred Acceptable

These are known gaps that the panel agreed can wait without blocking market entry. Each item has a note on the condition under which it becomes a blocker.

---

### D1 — 11-layer auto-test generation at full fidelity
**Panel note:** Scope the MVP/early releases to high-trust layers (unit/contract/API/security) and make performance/scalability/resilience auto-generation "scaffold + human" opt-in with engineer-set baselines. Meaningful auto-generation of resilience, scalability, and observability tests is a multi-year sub-product; shipping it weak risks coverage-theatre (trivial auto-generated tests satisfying the coverage gate).

**Becomes a blocker when:** Teams are reporting that auto-generated tests are not catching real bugs in their specific performance/resilience scenarios, and the gap is visible enough to affect platform credibility.

**Target scope for MVP:** FR-TST-01 layers 1-4 (unit, integration, contract, API) + layer 11 (security) auto-generated at full fidelity. Layers 5-10 generated as scaffolding with engineer-completed assertions.

---

### D2 — Split-plane VPC/on-prem data-plane topology for non-regulated tenants
**Panel note:** Acceptable to ship Phase-1 logical isolation (per-tenant Neo4j in shared cluster) for non-regulated early adopters. The in-boundary guarantee must NOT be marketed to regulated buyers until the dedicated topology ships.

**Becomes a blocker when:** The first regulated-industry customer (FS, healthcare, government) enters serious procurement — gate regulated-tenant GTM on the Phase-2 dedicated data-plane topology, not on the Phase-1 logical isolation.

**Condition:** Marketing and sales must clearly distinguish "logical isolation (Phase 1)" from "physical in-boundary data plane (Phase 2/target)" in all customer-facing materials.

---

### D3 — Rich bi-directional ticket-field sync
**Panel note:** Narrow v1 to REQ-ID↔ticket linkage + status, with Keel-wins on REQ fields. Defer full bi-directional field sync (all custom fields, rich comment threading, attachment sync) to reduce the conflict surface and support load at scale.

**Becomes a blocker when:** Customer success reports significant manual reconciliation overhead between Keel trace spine and the ticket system — a leading indicator of adoption failure.

---

### D4 — Full four-pillar venture studio as marquee launch capability
**Panel note:** Deferrable to an expansion play for a narrower venture/incubation buyer once the brownfield substrate wedge has landed. The full four-pillar process is weeks-long, expensive (heaviest per-feature inference cost while a new greenfield app generates no revenue), and produces LLM-synthesised financials most enterprises won't treat as decision-grade without heavy rework. The lightweight alignment track should be the default.

**Becomes a blocker when:** Targeting genuine new-venture / incubation buyers (VC-backed startups, enterprise innovation labs launching new business lines) as a primary segment — at that point the studio is the core value prop.

---

### D5 — Tier 2+ language coverage (C#/.NET, Rust, Go beyond Phase 1)
**Panel note:** Deferrable IF brownfield is repositioned as "modern-stack modernisation" (TS/JS/Python). NOT deferrable if the "30-year legacy estate" promise is retained — Java/.NET must move into Phase 1 in that case (Java is Tier 1 by the platform's own FR-RE-14 criteria and represents the dominant enterprise legacy language).

**Becomes a blocker when:** Any named brownfield design-partner or early customer has a Java or C#/.NET codebase as their primary estate — which is the majority of FS and enterprise legacy. Address this in conjunction with the launch-wedge decision (Fix Before Launch item 1).

---

### D6 — Phase 2 features already scoped as Phase 2
The following are explicitly deferred and the panel raised no objection:
- Business Process Design (domain-conditional, BPMN/state machines for regulated industries)
- Process-Impact Analysis (existing-app feature gating)
- Dynamic invariant detection (FR-RE-08, OTel-sourced runtime invariants)
- L2 back-translation verification at full coverage (FR-RE-09/16) — a thin slice should be in Phase 1 per Fix Before Launch item 2, but full coverage is Phase 2+

---

### D7 — Targeted certification campaign mode for high-blast-radius never-touched code
**Panel note:** Organic hardening (FR-RE-13, engineers certify as they touch code) is acceptable for actively-touched code in early releases. But stable critical code that no one touches — precisely the most dangerous code in a legacy estate — is perpetually uncertified under the organic model. A targeted campaign mode (periodic, bounded-effort certification sprints on the highest-blast-radius uncertified code) is a valuable later addition.

**Becomes a blocker when:** Design partners report that the highest-risk code in their estate remains uncertified after 6-12 months of organic hardening — at that point the organic model has demonstrably failed on the hardest problem.

---

### D8 — Governance ownership of open questions (§18 Q5/Q9/Q10)
The following governance ownership questions from §18 are acceptable to carry through the pilot, but must be resolved before broad GA (>5 enterprise tenants or >500 engineers):
- Q5: Who governs the persona library (who can add/modify/retire DT personas, and what change-control applies)?
- Q9: Who owns the blocking list (addition/removal requires what process and what authority)?
- Q10: Who owns turn caps, trust tier thresholds, and blueprint governance?

**Recommendation:** Name the governance forum (an Architecture + Product + Security "platform council") before the first enterprise contract is signed — regulated buyers will ask in procurement.

---

### D9 — Marketplace of personas, standards, expansion packs (Phase 4)
The Phase 4 "marketplace" and richer ontology/portfolio governance are correctly deep-backlog. No near-term concern raised by the panel.

---

*This file is the companion to the live PRD. Items here should be reviewed at the start of each planning cycle and promoted to the PRD when they become active requirements.*
