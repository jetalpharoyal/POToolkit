# Product Documentation Index

**Platform family:** Crucible + Keel  
**Author:** Sean Lew, Founder  
**Version:** 0.1 · July 2026 · Confidential — Company Proprietary

---

## The Two-Layer Story

This platform is built in two layers, deliberately separated so the first layer can ship and generate revenue while the second layer is built.

### Layer 1 — Crucible (shipping now)

**What it is:** A standalone guided adversarial specification platform that raises every PO and BA to the effective capability of a top-decile product thinker.

**The problem it solves:** Enterprises adopting agentic delivery discover that specification quality, not coding capacity, is now the binding constraint. Agentic coders execute the spec they are given — faithfully and at speed. Specification defects become the dominant defect class and their cost is multiplied by agent throughput.

**Why it stands alone:** Crucible works from day one with thin context (industry playbooks + uploaded documents). It does not require a reverse-engineering engine, a code graph, or deep integration. A customer can be in a live elicitation session within hours of signing.

**What it produces:** A five-layer spec artifact — open schema, machine-verifiable acceptance criteria, versioned, served via MCP to any downstream agentic pipeline.

### Layer 2 — Keel Platform (Phase 2+)

**What it is:** The full agentic delivery platform — wrapping Crucible with a Knowledge Fabric (reverse-engineering, governed context), a Control Plane (governance, model routing, traceability), and an Execution Plane (SDLC harness, testing, continuous security, modernisation).

**What it adds to Crucible:** The Knowledge Fabric gives Crucible's elicitation engine grounded answers from the customer's actual codebase, schemas, and prior specifications — transforming thin-context playbook operation into deep, cited, corpus-grounded elicitation. The Execution Plane acts directly on Crucible's spec artifacts, closing the full loop from intent to delivery to measurement.

**Why it's Phase 2:** It requires deep integration (code graph, connectors, hosted execution), regulated-tenant data plane, and a proven substrate before it earns enterprise trust. Crucible proves the value narrative and generates the revenue that funds Keel.

---

## Module Map

```
┌───────────────────────────────────────────────────────────────┐
│  CRUCIBLE  (Phase 1 — standalone product)                     │
│                                                               │
│  Strategy objects  →  Guided adversarial elicitation         │
│  Challenge engine  →  Grounded assists (thin-context first)  │
│  SME question packs  →  Five-layer spec artifact             │
│  Red-team review   →  MCP server (open, agent-consumable)    │
│                                                               │
└──────────────────────────┬────────────────────────────────────┘
                           │  five-layer spec (open schema)
                           │  MCP queries
                           ▼
┌───────────────────────────────────────────────────────────────┐
│  KEEL PLATFORM  (Phase 2+ — wraps and extends Crucible)       │
│                                                               │
│  Knowledge Fabric ──► deepens Crucible grounding             │
│  • L1 deterministic RE graph (AST/LSP/Tree-sitter)           │
│  • L2 evidential semantic overlay (harvested + verified)     │
│  • 4-tier governed context library                            │
│  • Architecture-as-Code source of truth                      │
│                                                               │
│  Execution Plane ──► acts on Crucible's spec artifacts        │
│  • SDLC harness (agentic + deterministic)                    │
│  • 11-layer testing fabric                                    │
│  • Continuous security / CVE remediation                     │
│  • Continuous modernisation engine                            │
│                                                               │
│  Control Plane ──► governs everything                         │
│  • Model router (multi-model, BYO, cost/quality)             │
│  • Governance / policy-as-code / traceability                │
│  • Multi-tenancy / data fencing / RBAC                       │
│  • Measurement & feedback loop                               │
│                                                               │
└───────────────────────────────────────────────────────────────┘
```

### Coupling interface (light, explicit)

The two layers are deliberately lightly coupled. The only hard interface is the spec artifact:

| Interface | Direction | Description |
|---|---|---|
| Five-layer spec artifact | Crucible → Keel Execution | Open schema; MCP server; versioned REST API |
| Context queries | Crucible → Knowledge Fabric | Crucible queries the RE graph for grounded assists |
| Strategy objects | Crucible → Control Plane | Strategy objects feed portfolio alignment dashboard |
| Telemetry ingestion | Execution → Crucible | Opted-in delivery telemetry feeds the outcome dataset moat |

Crucible is a customer of the Knowledge Fabric, not part of it. A customer can run Crucible without the Keel platform; the Keel platform deepens Crucible's capabilities when it is present.

---

## Phase Map

| Phase | Product | What ships | Target buyer | Revenue |
|---|---|---|---|---|
| **Phase 1 (now)** | Crucible | Elicitation engine, challenge engine, thin-context grounding, five-layer spec, MCP server | Head of Product / PO team leads at enterprises adopting agentic delivery | Design-partner pilots → first paid seats |
| **Phase 2** | Keel Knowledge Fabric | RE graph (L1 deterministic + thin L2), governed context library, AaC alignment posture | Platform/Architecture lead adding grounding depth to Crucible | Enterprise contract uplift; new Platform/Arch buyers |
| **Phase 3** | Keel Execution Plane | SDLC harness consuming Crucible specs, testing fabric, CVE loop, modernisation engine | Engineering leaders closing the spec→delivery→measurement loop | Full-platform enterprise contracts |
| **Phase 4** | Full Keel Platform | Control plane at scale, multi-model routing, regulated-tenant data plane, portfolio governance | CTOs/CIOs of multi-squad enterprises | Category leadership, NRR expansion |

---

## Document Registry

### Crucible (Phase 1)

| Document | What it covers |
|---|---|
| [crucible/PRD.md](./crucible/PRD.md) | Strategy, market, design principles, functional requirements (FR-01–FR-53), week 1 build focus, roadmap, open decisions |
| [crucible/journeys.md](./crucible/journeys.md) | Account lifecycle (A1–A6), user journeys (U1–U6), moments that matter, failure countermeasures, emotional curve |
| [crucible/feature-spec.md](./crucible/feature-spec.md) | As-built specification — dimensions, data model, API surface, agents, red team, access control, collaborators, initiative planning |

### Keel Platform (Phase 2+)

| Document | What it covers |
|---|---|
| [keel/PRD.md](./keel/PRD.md) | Full platform PRD — Knowledge Fabric, Intent Plane, Control Plane, Execution Plane; all FR/NFR IDs |
| [keel/customer-journey.md](./keel/customer-journey.md) | End-to-end customer workflows — NEW APP track, EXISTING APP track, shared Build/Test/Deploy/Measure tail |
| [keel/future-work.md](./keel/future-work.md) | Deferred backlog from C-suite adversarial panel — Fix Before Scale (S1–S8) + Deferred Acceptable (D1–D9) |

### Architecture Reference

| Document | What it covers |
|---|---|
| [architecture/crucible.md](./architecture/crucible.md) | As-built Crucible architecture — topology, tenancy, auth, agent architecture, grounding, artifact, initiatives, handoff |
| [architecture/execution-plane.md](./architecture/execution-plane.md) | Orchestration topology decision framework, state management patterns, execution contracts, failure handling, observability |

---

## Key Concepts Glossary

**Five-layer spec artifact** — Crucible's output. Layers: L1 Strategic intent, L2 Customer & journey, L3 Business process & rules, L4 Data & domain model, L5 Executable specification. Open schema, machine-verifiable ACs, MCP-served.

**Strategy object** — A lightweight in-product artifact capturing an objective, success metrics, guardrails, owner, and validity window. Every Crucible spec links to one. The entry point for the executive sponsor journey.

**Challenge engine** — Crucible's adversarial core. Stakes-calibrated challenge intensity; consulting-grade question repertoire; constructive framing contract (every challenge states why it matters and offers a resolution path).

**Grounded assist** — When a user can't answer a question, Crucible answers from the ingested corpus with provenance (source, freshness, confidence). In thin-context mode, Crucible is explicit about what it doesn't know.

**Knowledge Fabric** — Keel's substrate: L1 deterministic code graph (AST/LSP/Tree-sitter → Neo4j) + L2 evidential semantic overlay (harvested intent, back-translation verified) + 4-tier governed context library + Architecture-as-Code source of truth.

**ProductIntent** — The structured strategic edge artifact in Keel: `{moat, wedge, whyNow, targetSegment, strategicEdge[]}`. Created at ideation, versioned in Git, propagates through the full Keel lifecycle.

**Digital-twin ensemble** — Keel's persistent multi-persona advisory system: business strategy, customer perspective, domain expert, and challenger personas that guide a product from ideation through measurement.

**MCP server** — Model Context Protocol server. Both Crucible and Keel expose spec artifacts and context over MCP so any downstream agentic pipeline (Claude Code, Cursor, Devin, etc.) can query them live.

---

## Traceability (Keel full-platform)

```
Idea → Strategy object → Crucible spec (L1–L5) → ProductIntent
     → REQ/BR-ID → SRS → TC-ID → Code → Git Commit
     → Deployment → Production Metric → VoC → Next Idea
```

Every artifact has a stable ID and a provenance chain. In Phase 1 (Crucible standalone), the chain runs: `Strategy object → Spec artifact → Jira/Linear items`. In Phase 3+, the full chain closes.

---

## Design Principles (The Spine — apply to both layers)

1. **Deterministic-first, agentic-where-it-earns-it** — Use deterministic checks for enforcement; agents only where judgment adds value
2. **Ground truth over guesswork** — Context from corpus, RE graph, or explicit unknowns — never silent hallucination
3. **Outcome-anchored, advisory-mostly-blocking-rarely** — Observe always, flag always, block only on a short defensible list
4. **Verify everywhere** — Adversarial review at every phase; independent verification context
5. **Traceable by construction** — Every artifact has a stable ID and provenance chain
6. **Curated, terse, enforceable** — Standards and context are short and machine-checkable
7. **Right model for the task** — Multi-model routing, optimise for quality or cost per action
8. **Open by architecture** — Spec artifact is an open schema; lock-in comes from being better
9. **Git is the system of record** — All artifacts versioned and reviewable
10. **Fair adversary** — Challenge agents are robust and deep but fair; human can always escape with a logged decision
11. **Data stays home** — Customer IP and context never leave tenant boundary by default
12. **Earn autonomy** — Trust is data-driven; friction scales with risk × track record
