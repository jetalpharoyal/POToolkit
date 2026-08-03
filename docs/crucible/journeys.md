# Crucible — Customer and User Journeys

**Companion to:** [PRD.md](./PRD.md)  
**Version:** 0.5 · July 2026 · Updated following 8-reviewer expert panel (50-squad banking context) · Confidential — Company Proprietary

*Two journey layers, deliberately separated because they succeed or fail on different clocks. The customer journey (Part A) is measured in quarters and owned by the founder and GTM. The user journey (Part B) is measured in sessions and owned by product. The unit of failure is a lost account (A) or a quiet abandonment (B).*

---

## Part A — Customer Journey (Account Lifecycle)

Six stages. The buying motion is top-down enterprise with a champion-led pilot; the dominant risk shifts from credibility (early) to change management (late).

### A1. Stage Map

| Stage | Customer state and trigger | Crucible touchpoints | Exit criteria |
|---|---|---|---|
| **A1. Problem recognition** | Agentic coding rollout has outrun spec quality; leadership sees rework, "working but wrong" agent output, delivery misses. Trigger: a visible incident or a stalled AI-ROI review. | Category content (founder's publishing voice), benchmark data, conference talks, consulting-partner referrals | Named executive articulates the spec bottleneck as their problem in their words |
| **A2. Evaluation** | CTO/VP Eng sponsor assigns a champion (Head of Product / Product Ops); security and procurement engage early in regulated accounts | Executive briefing; live adversarial demo on the prospect's own (sanitised) spec; security pack (SOC 2, residency, ZDR); reference calls | Signed pilot agreement with success criteria, named squads, and an executive sponsor on the steering cadence |
| **A3. Onboarding & ingestion** | 2–4 weeks. Connectors stood up, day-1 corpus indexed, strategy object hierarchy set up, **domain-specific regulated playbook configured** (including Regulatory Obligations dimension activation, Consumer Duty module for retail, non-customer-facing mode for fraud/AML/API squads), pilot cohort trained | White-glove ingestion, grounding-quality report, 90-minute author enablement covering: portfolio hierarchy, regulated playbook configuration, NFR elicitation phase, sign-off workflow routing setup | Grounding quality above usefulness bar for pilot domain; portfolio hierarchy and strategy objects live; **regulated playbook configured and tested against a sample spec before cohort enablement**; cohort has completed first framing session including Regulatory Obligations dimension |
| **A4. Pilot** | 8–12 weeks, 10–15 authors, real specs feeding real delivery. The account's emotional low point is week 2–3 (challenge fatigue before payoff) | Weekly tuning of playbook and challenge intensity; champion metrics review; deferred-item hygiene; executive checkpoint at midpoint | Success criteria met: time-to-spec beats baseline, abandonment under threshold, 2+ specs delivered downstream with visible quality delta |
| **A5. Adoption & rollout** | Contract conversion; squad-by-squad rollout in waves; internal champions certified; portfolio dashboard live for leadership | Rollout playbook, train-the-trainer, custom playbook authoring, sign-off workflow configuration | Target % of squad specs authored in Crucible; NRR-relevant usage baseline established |
| **A6. Expansion & advocacy** | New domains, new regions, telemetry opt-in (FR-53), executive becomes a reference | Outcome benchmark participation, case study, advisory council seat | Expansion order; referenceable named case study; telemetry loop live |

### A2. Moments that matter (account level)

**The live demo on their spec (A2).** The single highest-leverage moment in the funnel. Crucible must find a material, defensible gap in a spec the prospect believed was good — politely, in front of the sponsor. Scripted demos on synthetic specs do not convert; the demo protocol therefore requests a real, sanitised spec in advance.

**The grounding-quality report (A3).** First proof that "challenge and answer" is real on their corpus, not a promise. If grounding is thin, this is said explicitly — with thin-context mode framed as the honest fallback — rather than discovered by users mid-session.

**The week-3 trough (A4).** Challenge fatigue peaks before artifact payoff registers. The champion must be armed in advance: this dip is predicted, named, and countered with every-session-pays-for-itself wins made visible (journey maps and Jira items authors would have had to produce anyway).

**First downstream delivery comparison (A4→A5).** The first side-by-side of a Crucible-authored spec versus a baseline spec through the same delivery pipeline. This is the conversion artifact; the pilot plan engineers for it deliberately by pairing comparable stories.

### A3. Failure moments and countermeasures (account level)

| Failure moment | Signal | Countermeasure |
|---|---|---|
| Security review stalls the deal | Procurement silence after enthusiasm; security questionnaire ages past 2 weeks | Security pack shipped at A2 entry, not on request; residency and ZDR answered pre-emptively; champion given the internal-selling deck |
| Champion is junior to the change | Pilot squads deprioritise sessions; no executive at checkpoints | Executive sponsor on steering cadence is a pilot entry criterion, not a hope |
| Pilot squads chosen badly | Squads with no live delivery, or hostile leads assigned as a test | Squad selection criteria in the pilot agreement: live roadmap, willing lead, comparable baseline work |
| Grounding underwhelms on a messy corpus | Assist dispute rate high; users stop trusting citations | Grounding-quality gate at A3 exit; scope pilot domain to where corpus is strongest; thin-context mode with explicit unknowns |
| "Surveillance" rumour spreads | Authors ask who sees their challenge history; usage dips after a leadership review | Individual-performance prohibition stated in writing at enablement, contractually backed; dashboards aggregate only |

---

## Part B — User Journeys

### U1. PO/BA — first-time author (day 1 to first published spec)

**The make-or-break journey.** Target: first published spec within 2 weeks of enablement; abandonment under 15%.

**The mental model this journey is built around:** The PO comes with an objective they are already working toward and an idea about how to close a gap. Crucible's job is to show them what it already knows, help them think through what is not yet decided, and guide that thinking into a machine-verifiable spec. The PO should never feel like they are filling in a tool's forms — they should feel like they have a thinking partner who already knows their domain.

| Step | What happens | User feeling / risk | Design response |
|---|---|---|---|
| **1. Login → Dashboard** | Author sees their domain objective (the domain-level strategy object they work against) with KR progress bars, the cascade chain above it (Product → Portfolio → Enterprise), a snapshot of what Crucible knows about their domain today, their work in progress with original ideas and decision state visible, and an attention inbox. | Relief: "I can see exactly where I am in the portfolio and what I need to do — I'm not starting from nothing." | Objective-first dashboard (FR-OC-01): domain strategy object + cascade context displayed before anything else. The author sees not just their target but why it matters to the business above it. Attention inbox surfaces only what genuinely needs the author's action. |
| **2. Describe the idea** | Author clicks "+ New idea" and describes the change in plain language — no playbook selection, no form. "I want to automate the FNOL intake form so claimants who reported by phone don't have to re-enter their data online." | Naturalness: "I'm just describing what I want to do, like I'd explain it to a colleague." | Idea-first entry (FR-OC-02): free text as the starting point. No structure imposed before the author has expressed their thinking. |
| **3. Context surfacing — the trust moment** | Immediately after the idea is described, Crucible surfaces what it already knows that's relevant: corpus-backed facts ("BR-FNOL-001: 30s ack SLA", "no mid-session save on mobile portal"), thin-context gaps explicitly named ("phone-to-digital transfer mechanism not in corpus"), and the 5 open questions this idea raises. | "It already knows our system — and it's telling me what it doesn't know." Trust forms here — before any elicitation begins. | Proactive context surfacing (FR-OC-03): corpus facts shown before any challenge fires. Thin-context gaps named honestly. The "oh it knows our stuff" moment is front-loaded, not buried in the middle of a session. |
| **4. Foundation Input** | Having seen the current state and open questions, the author organises their thinking across 8 dimensions. This feels like a canvas for capturing what they know — not a gatekeeper. Crucible shows health scores live and identifies which dimensions need more depth. | Agency: "I'm organising what I know, not being interrogated about what I don't." | Foundation Input (FR-00 through FR-00c): 8-dimension structured capture positioned as thinking organiser, not entry gate. Gap analysis reveals where challenges will focus. |
| **5. Targeted challenges** | Challenges fire only on dimensions flagged as Needs Depth or Missing, framed as "to close the gap toward your objective — here is what needs to be decided." The persistent context strip (Objective / Current State / Decided / Open) is pinned above every challenge. | "The challenge is clearly about my objective, not about filling in a form." | Objective-anchored challenges (FR-OC-05): every challenge explicitly references the objective it protects. Persistent context strip (FR-OC-04) keeps the author's north star visible at all times. |
| **6. Deep-dive phases** | Journey → process → data → edge cases → **NFRs (dedicated phase)** → regulated-domain elicitation (if applicable). At the start of the Journey phase, the author opens the Journey Coverage Map. The spec dependencies panel shows upstream and downstream dependencies. As challenges resolve, decisions accumulate in the emerging spec panel. **The NFR phase is now a dedicated step** — the author categorises each NFR as aspirational quality attribute, engineering SLO, counterparty SLA, or regulatory obligation. Regulatory obligation NFRs are non-deferrable and automatically generate verifiable L5 ACs with numeric predicates. For regulated playbooks, the Regulatory Obligations Foundation dimension surfaces non-deferrable compliance challenges throughout. | Progress is viscerally visible: "Every response I give makes the spec more real." For regulated domains: "I can see the compliance map being built alongside the product spec." | Journey Coverage Map (FR-JM-01, FR-NEW-014 — 30+ steps, branching support); Spec Dependencies panel (FR-JM-03, FR-NEW-008); NFR Elicitation phase (FR-NEW-004) with four-category taxonomy; Regulatory Obligations dimension (FR-NEW-001) with non-deferrable challenge tracks. |
| **7. SME loop** | Batched question pack routed via Slack/Teams/email. Author sees SME response in their attention inbox on the dashboard. Answers merge with attribution. | "I asked the right person the right question — not a 30-minute meeting." | Effort estimate on pack (~12 min); deduplication across concurrent specs; SME sees their words verbatim in the spec. |
| **8. Red-team review** | Five-check adversarial pass: (1) consistency — does the spec contradict itself? (2) alignment — does it serve the stated objective? (3) feasibility — are there unchallenged assumptions? (4) AC verifiability — can an agent produce a deterministic test for every AC? (5) **regulatory conformance** — does this spec demonstrably satisfy its applicable regulatory requirements, with every mandatory requirement either resolved or owned, and every regulatory obligation traceable to at least one AC? For regulated playbooks, a red-team fail on check 5 is a blocking gate. | "Dread → relief — and for regulated specs, confidence that compliance sign-off will not send this back." | Findings ranked by stakes; each finding one-tap resolvable. Regulatory conformance findings (check 5) are non-deferrable for regulated playbooks. Sign-off routing triggered on publish for regulated tenants. |
| **9. Synthesis & publish** | Five-layer artifact generated; AC linting passes; Jira/Linear items emitted. For regulated tenants: sign-off workflow triggered automatically — routes relevant spec layers to named approvers (Legal, Compliance, Risk, domain SME) with configured SLAs per role. An immutable approval certificate is embedded in the published artifact. A regulated spec cannot reach Published state without this certificate. | "The payoff — hours of downstream work appeared. And for regulated specs: the compliance certificate means this can go into an audit pack." | Publish gates: consistency, AC verifiability, unresolved conflicts, regulatory conformance (for regulated playbooks), sign-off certificate (for regulated tenants). |
| **10. Downstream echo** | Delivery consumes the spec; author sees fewer clarification pings. | Quiet conviction; returns to start the next spec unprompted. | Where telemetry is opted in, first-pass results surfaced back to the author — closing their personal loop and updating domain OKR progress. |

**Regulated vs non-regulated pathway:** The U1 journey above describes the full regulated-domain path. For non-regulated squads (internal tooling, data engineering, infrastructure), the journey is shorter: no Regulatory Obligations dimension in Foundation Input, no regulatory conformance check in red-team review, no sign-off workflow on publish. For fraud/AML, API platform, and infrastructure squads, the Consumer Journey paradigm is replaced by the Operational Pipeline mode (FR-NEW-012): L2 becomes a pipeline stage map rather than a customer journey map, and Foundation Input uses Operational Obligation dimensions rather than Desirability dimensions. Playbook configuration determines which mode activates — the author does not manually select it.

### U2. PO/BA — steady-state author

**Behaviour shift:** Returning authors do not come back to Crucible because a process requires it. They come back because the dashboard shows them where they are, what needs their attention, and what decisions they still need to make — and that view is more useful than any Jira board or Confluence page they would otherwise check.

**The return experience:** The author opens the dashboard and sees: domain OKR progress updated since their last session, the attention inbox (challenges waiting, SME responses, context becoming stale), and their active spec with all decisions made so far and what's still open. They click "Continue this spec →" and land directly in the session with the full context strip already populated — objective, current state, decided, open. No re-orientation required.

**Earlier in the idea lifecycle:** Steady-state authors describe new ideas earlier — before a feature is committed, not after. Describing the idea in plain language and seeing what Crucible already knows immediately (FR-OC-03) has become the fastest way to find out an idea is weak or duplicates a prior decision. This replaces informal Slack conversations about "has anyone thought about X?"

**Adaptive scaffolding:** Demonstrated mastery reduces guidance density; the tool asks more and tells less, handing thinking back. Progression is visible to the author (and only the author).

**Drift re-validation:** When a domain OKR or strategy object changes, the author receives a targeted re-elicitation of affected sections — linked to the specific KR that changed, not a full rework.

**Retention metric:** % of the author's specs started in Crucible (not migrated in); target above 80% by month 3 of steady state. Secondary signal: author opens the dashboard to check domain OKR progress even when no active spec is in flight — indicating the dashboard has replaced other portfolio-tracking tools.

### U3. SME contributor

The SME never opens Crucible cold. Their entire journey is: receive a batched pack in their own channel (Slack/Teams/email) with an effort estimate; answer inline; see attribution when the spec publishes.

**Design rules:** No login wall for answering. Questions deduplicated across concurrent specs so the same SME is never asked twice. Monthly per-SME load capped and visible to the champion.

**Success:** Median pack turnaround under 48 hours; SME fatigue survey stable as spec volume grows.

### U4. Architect / principal engineer

Invited at two points: the NFR/feasibility phase (scoped contribution: integration reality, data contracts, budget-level NFRs) and L4/L5 sign-off where the customer configures it.

**The architect's win:** Constraints surface during elicitation instead of during delivery. Their contribution is section-scoped and attributed; conflicts with SME or PO input are surfaced for resolution before publish, not silently overwritten.

### U5. Executive sponsor

Touches the product monthly, not daily.

**Journey:** Reviews the portfolio map (their primary Crucible surface) to see cascade health from enterprise OKRs down to domain level. At onboarding, authors the upper levels of the strategy hierarchy — enterprise and portfolio/product-level objects — which then anchor the domain-level objects that PO/BAs work against. Navigates strategy objects by level (using the level filter tabs) to see the full cascade: which domain objects are contributing to which product KRs, which are off-track, and which have no active spec. Triggers re-validation when a strategy object changes. Harvests case-study data at expansion time.

**What they see on the portfolio map:**
- Enterprise OKRs with roll-up progress from all levels below
- Which products and domains are on-track (green), at-risk (amber), or off-track (red)
- Which domains have no active spec despite an off-track OKR — the most actionable signal
- The full cascade: tapping a domain shows exactly which specs are contributing to which KRs

**The sponsor's moments that matter:**
1. **The first drift catch** — a spec flagged mid-flight as misaligned before it burned a squad-quarter
2. **The coverage gap** — a domain is off-track and no spec is in flight; the portfolio map surfaces this before the quarterly review does
3. **The cascade confirmation** — seeing that the FNOL Automation domain's KR progress is visibly rolling up to the Claims Platform KR, which rolls up to the enterprise NPS target

### U8. Portfolio Leader (CPO / Head of Portfolio)

The Portfolio Leader owns the full hierarchy — from enterprise objectives down to which domains have active specs. They are the person who feels the pain when a quarter ends with off-track OKRs and no spec coverage to explain why.

**Journey:**

1. **Hierarchy setup (onboarding, one-time):** Creates the full strategy object hierarchy in Crucible: Enterprise → Product Portfolio → Product → Domain. Each node gets an objective, 2–3 key results, and a contribution weight to its parent. The Strategy Objects screen shows all levels with a level navigator (filter tabs: All / Enterprise / Portfolio / Product / Domain ★). Domain-level objects are marked ★ — these are the ones PO/BAs link specs to. Takes ~2 hours for a typical enterprise pilot scope. Once domain nodes exist, POs can start specs against them immediately.

2. **Quarterly OKR planning:** Updates key results with new targets at the start of each quarter. Cascade health recalculates across all nodes. Specs in flight are checked for alignment to updated OKRs — Crucible flags any spec whose domain OKR has materially changed.

3. **Weekly portfolio review (5 minutes):** Opens the Portfolio Map. Looks at:
   - Which domains are red (off-track)?
   - Which red domains have no active spec?
   - Is there a new spec needed, or is the domain deliberately deprioritised?
   - Are there active specs whose domain's parent product is off-track — is the right work happening?

4. **Coverage gap response:** For each domain with no active spec and OKR health <50%, the Portfolio Leader either: (a) commissions a new spec (assigns a PO, starts the session from the domain node), or (b) marks the domain as deliberately deprioritised with a rationale (removes the gap alert).

5. **Cascade health report (monthly):** Exports the cascade health view as a board-level artifact — showing the chain from enterprise OKRs down to spec-level contribution. This replaces the manually constructed OKR status decks.

**The Portfolio Leader's moment that matters:** The first time a cascade health view replaces a manually curated OKR deck — and the portfolio leader sees a gap (off-track domain, no spec) that wasn't visible in the deck because it was lost in a spreadsheet.

**Retention metric:** Portfolio Leader returns to check the portfolio map at least weekly without being prompted. This indicates the map has become their system of record for portfolio health.

### U7. Platform Lead / Context Library manager (new role)

*Added with the Context Library and RE Scope management surfaces.*

The Platform Lead is responsible for maintaining the corpus that powers grounded assists. In Phase 1 (MD proxy), this is a content management role. In Phase 2 (RE graph), this becomes a governance role.

**Phase 1 journey (MD proxy corpus):**
1. At onboarding: populates `context/enterprise/` (strategic objectives, tech landscape, data governance) — one-time setup, ~2 hours
2. Per application: populates `context/application/{system}/` (system overview, business rules, data model, prior specs) — ~4 hours per new system
3. Ongoing: reviews freshness alerts when any MD file exceeds 60 days without update; reviews coverage gaps flagged by the Context Library screen
4. When a spec's grounded assist is disputed: investigates the disputed entry and updates the relevant MD file
5. Monitors the RE Scope enrollment plan — defines which repos will be enrolled at Phase 2, ensures prerequisites are met (access, gitignore, data residency)

**Phase 2 journey (RE graph, when built):**
1. Manages repo enrollment via the RE Scope screen (approve/reject repos, set language tier, configure webhooks)
2. Reviews L2 evidential overlay certification queue — confirms or rejects inferred business rules at high-blast-radius areas
3. Monitors graph freshness dashboard (staleness alerts if a repo's graph falls behind >1 working day)
4. Governs the 4-tier context library — approves new Enterprise-tier entries; reviews Application-tier entries on their cadence

**The Platform Lead's moment that matters:** The first time a grounded assist prevents a wrong assumption from becoming a logged assumption — saving an SME question that would have taken 48 hours to answer.

### U6. The non-human consumer (agent pipelines)

Agents consume the spec of record via the MCP server or exported context files.

**Their journey:** Resolve the artifact by version; query layers as needed (an implementation agent reads L5 and L4; a test-generation agent reads acceptance criteria predicates; a review agent checks the assumption log before trusting a constraint).

**Contract guarantees:** Schema validity, stable IDs across versions, machine-verifiable AC predicates, explicit assumption flags (agents distinguish decided from assumed).

**Failure design:** An agent encountering an expired assumption halts and routes to the owner rather than proceeding on stale intent.

---

## The Interlock: Where User Journeys Feed the Customer Journey

| User-journey event | Customer-journey effect |
|---|---|
| U1 step 3 trust moment succeeds at scale | A3 grounding-quality gate passes; pilot proceeds on schedule |
| U1 step 7 publish volume + U2 retention | A4 pilot success criteria; the conversion evidence |
| U3 SME load stays flat as volume grows | Removes the classic enterprise objection to rollout (A5): "our SMEs can't absorb this" |
| U5 first drift catch | Executive advocacy trigger; the anecdote that opens A6 expansion |
| U6 telemetry opt-in results | Case-study material; feeds the outcome dataset moat |

**Cross-squad dependency interlock:** In a 50-squad enterprise, individual spec journeys are nodes in a dependency graph. A Payments spec decision about BACS timing propagates a constraint to an ISA Transfer spec. An Identity spec's EDD decision constrains a Mortgage origination spec's CDD requirements. Crucible manages these cross-spec interlocks through FR-NEW-008 (inter-spec dependency objects with bidirectional registration) and FR-NEW-009 (blocking dependency variant preventing downstream publish until upstream decisions are confirmed). When an upstream spec republishes a changed decision, downstream specs receive a targeted re-elicitation notification — the same mechanism as strategy-object drift (FR-32), extended to peer-spec technical contracts.

---

## The Emotional Curve (Design Target)

Both journeys share one shape: an early **trust spike** (the grounded-assist moment), a **predictable trough** (challenge fatigue before payoff — week 2–3 at account level, session 2–4 at author level), then **compounding conviction** as artifacts and downstream results accumulate.

Product and GTM both design against the trough explicitly:

1. **Name it in advance** — Enablement tells authors and champions the dip is coming and why
2. **Shorten it** — Front-load every-session-pays-for-itself artifacts so payoff registers before fatigue peaks
3. **Instrument it** — Abandonment rate and challenge-deferral rate are watched daily during pilots, with kill/fix thresholds

If the trough is deeper or longer than designed, the fix is calibration (playbook tuning, Foundation Input gap analysis to reduce unnecessary challenges), not persuasion. Visible progress — decisions accumulating in the emerging spec panel — is the primary mechanism for shortening the trough: payoff registers before fatigue peaks because the author can see the spec taking shape in real time.

---

## Open Questions (Journey-Raised)

| ID | Question | Current stance | Revisit |
|---|---|---|---|
| OD-J1 | Should the SME answer flow support voice notes (mobile-first SMEs in operations roles)? Adds ingestion complexity; may halve turnaround time. | Defer — text first | Phase 1 design-partner feedback |
| OD-J2 | Does the first-time author journey need a sandboxed "practice spec" before a real one, or does that delay time-to-value? | Real spec, gentle calibration — validate with design partners | Design-partner pilots |
| OD-J3 | At what point does the executive dashboard become a board-level artifact, and does that change the aggregation guarantees? | Revisit at A6 | Phase 2 |
