# Keel — AI-Native Delivery Platform

**Two-layer platform. Starts with Crucible. Scales to Keel.**

---

## The Short Version

**Crucible** (Phase 1) is a standalone guided adversarial specification platform. It solves the spec-quality bottleneck that every enterprise hits when adopting agentic delivery. Agents execute the spec they are given — faithfully and at speed. Crucible makes every PO and BA capable of writing the spec a top-decile product thinker would write.

**Keel** (Phase 2+) wraps Crucible with a Knowledge Fabric (deterministic code graph, governed context), an Execution Plane (SDLC harness, testing, security), and a Control Plane (governance, model routing, traceability). The two layers are lightly coupled via the open five-layer spec artifact and MCP server.

---

## Documentation

**Start here → [docs/INDEX.md](./docs/INDEX.md)**

| What you need | Where to go |
|---|---|
| What is Crucible and what does it do? | [docs/crucible/PRD.md](./docs/crucible/PRD.md) |
| Feature-level specification | [docs/crucible/feature-spec.md](./docs/crucible/feature-spec.md) |
| Customer and user journeys | [docs/crucible/journeys.md](./docs/crucible/journeys.md) |
| The full Keel platform (Phase 2+) | [docs/keel/PRD.md](./docs/keel/PRD.md) |
| End-to-end Keel customer workflows | [docs/keel/customer-journey.md](./docs/keel/customer-journey.md) |
| Deferred backlog | [docs/keel/future-work.md](./docs/keel/future-work.md) |
| Execution plane orchestration | [docs/architecture/execution-plane.md](./docs/architecture/execution-plane.md) |

---

## Running Locally

**Prerequisites:** Node 20+, pnpm 9+, Docker (for local Postgres)

```bash
# 1. Install dependencies
pnpm install

# 2. Start Postgres (+ Redis)
pnpm infra:up

# 3. Environment — root .env.local drives db scripts and the engine;
#    apps/web/.env.local drives the Next app. Set DATABASE_URL and
#    ANTHROPIC_API_KEY at minimum. For login-free local dev, also set:
#    CRUCIBLE_DEV_SESSION=<userId>:<tenantId>:<role>   (dev only, never production)

# 4. Provision the global schema + dev tenant
pnpm db:migrate

# 5. Seed the demo tenant (Northgate Insurance Group, tenant project-001)
pnpm exec dotenv -e .env.local -- tsx packages/db/src/seedInsurance.ts

# 6. Run web (localhost:3000) + engine (localhost:3001)
pnpm dev:local
```

> **Note:** use `pnpm db:migrate` for schema changes in dev — `drizzle-kit push` is currently broken in this repo (outdated drizzle-kit vs drizzle-orm). `migrate.ts` is idempotent and upgrades existing tenants (`provisionTenantSchema`).

The seed creates a complete working dataset: 9 portfolio nodes, 20 key results (with sourced baselines), 3 specs across phases, 5 corpus files, 12 as-is baseline items, teams/modules, change packages, challenges, and sign-off workflows.

### Building multiple products locally (multi-tenant)

The dev stack is multi-tenant. The sidebar shows a **Product (dev)** switcher (visible only when `CRUCIBLE_DEV_SESSION` is set):

- **Switch products** — pick any tenant from the dropdown; the app reloads under it.
- **＋ New product** — name + playbook → provisions a blank tenant (own schema, own corpus/baseline/specs/OKRs/users) and switches straight in.

Switching sets a `crucible_dev_tenant` cookie — no env edits, no restarts. Production tenancy is untouched (bound to WorkOS organizations).

### MCP server (agent consumption)

The engine (`apps/engine`, Fastify) serves the spec-of-record REST API under `/spec/:id` with per-tenant Bearer keys (SHA-256 hashed in `mcp_api_keys`). To try it locally, insert a dev key for your tenant and call:

```bash
curl -H "Authorization: Bearer <key>" http://localhost:3001/spec/<specId>
```

---

## What's Built

### Current-State Grounding (the as-is layer)

Specs are only useful if they connect to what exists today. Crucible now treats current state as a first-class input:

- **As-is baseline** — a per-tenant library of structured current-state facts (business rules, decisions, journey steps, entities, metrics) with stable IDs, source, freshness and confidence. Managed in Context Library (`/context`); extractable from corpus files via an LLM extractor.
- **Idea-time impact map** — when a PO describes an idea, the grounding agent maps it onto baseline elements with delta types (`NEW / MODIFIED / UNCHANGED / CONSTRAINS / OPEN`) and persists it on the spec. `OPEN` rows become blocking challenges, so uncertain current-state mappings gate publish.
- **Baseline in every agent** — challenge generation, challenge assist, foundation chat, phase overview and the red team all receive the relevant baseline items with provenance by default.
- **Delta-typed artifact** — L2 journeys and L3 rules carry optional delta types with "Today:" citations; L1 metrics require sourced, dated baselines (a publish gate blocks unsourced ones).

### Spec Pipeline

Specs move through 12 phases (`idea_capture → foundation_input → framing → journey → process → data → edge_cases → nfr → regulatory → red_team → synthesis → published`), each with dedicated AI-assisted tooling. Playbooks (`generic_saas`, `insurance`, `banking`, `enhancement`, `bug_fix`) trim phases and foundation dimensions; regulated playbooks add a non-deferrable Regulatory Obligations dimension.

### Phase Orientation & Scope Coherence

- **Phase overview agent** — every session phase page (framing → regulatory) opens with an orientation banner: relevant current state, implications for the phase, a **deterministic weak-context signal** (weak/fair/strong computed from the data itself), and the specific missing information required to strengthen it.
- **Scope assessor agent** — on the framing page, a scope-coherence verdict (right-sized / borderline / too big) driven by impact-map signals (not word count), with value-seam split guidance and a PO proceed/split override recorded with rationale.

### Initiative Planning (big PRD → epics → specs)

Large PRDs don't get forced into one spec. An **Initiative** (`/initiatives`) is a planning container: paste the PRD, and the planner agent decomposes it into right-sized epics along value seams — with a dependency DAG and a **coverage matrix** proving every requirement maps to exactly one epic. The PO edits the breakdown (merge/split/reorder), then each epic becomes a **seeded spec** (idea + draft foundation dimensions) running the standard pipeline. The Roadmap tab tracks every epic's live spec phase.

### Challenges & Red Team

Unified challenge system (source, type, severity, blocking flag) across the whole pipeline. The red team runs **10 LLM checks** (3 PO, 3 PE, 4 cross-layer): strategic quality, customer & journey, business logic, technical feasibility, data model, AC precision, cross-layer coherence, regulatory & security, **current-state conflict** (proposed rules/ACs vs the as-is baseline), and **scope coherence** (too-big verdicts without a decision, disjoint AC clusters). Blocking findings gate publish.

### Handoff Payload (MCP + export)

The artifact ships *with its reasoning*: alongside the five layers (L1–L5), the MCP payload and markdown export include the **decisions log** (resolved challenges with rationale), a **risk register** (deferred/accepted/wont_fix findings), the **scope assessment**, and the **impact map**. MCP halts downstream agents on expired assumptions and cautions on deferred high/critical risks (`X-Crucible-Agent-Caution`).

### Access Control (pre-approved membership)

- **Invite-only login** — WorkOS AuthKit (hosted SSO/MFA); the OAuth callback checks the tenant allowlist **before** issuing a session cookie. Unapproved users get no cookie, a `login_denied` audit event, and a clear message.
- **Admin invite flow** — Workspace settings: invite by email + role, revoke pending invites, suspend/reactivate members (self-actions blocked). All auth decisions audit-logged.
- **Production checklist** — disable AuthKit public sign-ups and enforce MFA in the WorkOS dashboard.
- Dev bypass (`CRUCIBLE_DEV_SESSION`) is `NODE_ENV`-gated everywhere and never active in production.

### Portfolio & Strategy Layer

**OKR Map** (`/okr-map`) — read-only hierarchy tree (Enterprise → Portfolio → Product → Domain) with health rollups and coverage gaps, plus a manage tab for full hierarchy/KR editing. Inverse (lower-is-better) KRs propagate correctly through all health rollups.

**Products** (`/products`) — product hubs with domain grids, spec pipelines and team assignments.

### Teams & Delivery

- **Teams/Modules** — capability units owned by teams, linked to domain nodes; spec assignments with owner/contributor roles
- **Change packages** — delta specs tracking changes to published specs: Analysis → Design → Sign-off → In Keel → Building → Merged
- **Sign-off workflows** — PO (L1+L2) and Principal Engineer (L3–L5) approval gates with approval certificates

### Dashboard (`/dashboard`)

Team-scoped view: decision inbox (sign-offs, expiring assumptions, blockers, SME packs), stat tiles, my specs by module with phase progress, change pipeline chart, worst-first OKR health.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Web app | Next.js App Router (`apps/web`) — server + client components |
| Engine | Fastify (`apps/engine`) — MCP REST API, WebSocket sessions |
| Database | PostgreSQL 15 — per-tenant schema isolation (`tenant_{id}`) |
| ORM | Drizzle ORM — typed `getTenantDb()`, global + tenant schemas |
| AI | Anthropic Claude (Sonnet for synthesis/red-team, Haiku for orientation/grounding) |
| Auth | WorkOS AuthKit — pre-approved invite-only membership |
| Styling | Tailwind CSS |
| Monorepo | pnpm workspaces + turbo — `apps/web`, `apps/engine`, `packages/db`, `packages/types` |
| Code graph | graphify (`graphify-out/`, gitignored) — run `graphify update .` after code changes |

---

## Repository Structure

```
keel/
├── apps/
│   ├── web/                        # Next.js application (UI + API routes)
│   │   └── src/
│   │       ├── app/(app)/          # Authenticated app routes
│   │       ├── app/api/            # API route handlers
│   │       ├── components/layout/  # Sidebar, tenant switcher, shell
│   │       └── lib/                # auth/, data helpers, agent context libs
│   └── engine/                     # Fastify — MCP server, session WebSockets
├── packages/
│   ├── db/                         # Drizzle schemas (global + tenant), migrate.ts, seeds
│   └── types/                      # Shared TypeScript types
├── context/                        # Curated MD context corpus (enterprise + application tiers)
├── prototype/                      # Single-file HTML prototype (concept demos)
├── docs/                           # Product and architecture documentation
├── observability/                  # OTel collector, Grafana, Loki, Tempo configs
└── graphify-out/                   # Knowledge graph artifacts (gitignored)
```

---

## Demo Scenario

The seed data models **Northgate Insurance Group** (tenant `project-001`) — a UK insurer:

- **Portfolio:** Digital Claims & Policy Platform
- **Products:** Personal Lines, Commercial & SME Lines
- **Domains:** Motor & Home Claims (FNOL), Motor & Home Underwriting, Renewals & Retention, SME Commercial Underwriting, Claims Fraud Detection

Key results carry sourced baselines (e.g. FNOL STP rate 33% → 60%, `northgate-strategy.md`, high confidence). Three specs are seeded across phases — including a published SME Quote & Bind journey with full L1–L5 layers, challenge history and change packages — plus 5 corpus files and 12 as-is baseline items.

---

## Document Status

| Document | Version | Status |
|---|---|---|
| docs/INDEX.md | v0.1 | Active |
| docs/crucible/PRD.md | v0.2 | Active |
| docs/crucible/journeys.md | v0.2 | Active |
| docs/keel/PRD.md | v0.4 | Active |
| docs/keel/customer-journey.md | v0.4 | Active |
| docs/keel/future-work.md | v1.0 | Active backlog |
| docs/architecture/crucible.md | v0.1 | As-built |
| docs/architecture/execution-plane.md | v0.1 | Reference |

---

**Keel** — the structural backbone of AI-native software delivery.
