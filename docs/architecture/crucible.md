# Crucible Architecture (As-Built)

Scope: **Crucible only** (Phase 1 of Keel). For the Phase 2+ execution plane, see [execution-plane.md](./execution-plane.md).

---

## 1. System Topology

```
┌─────────────────────────────────────────────────────────────┐
│ apps/web (Next.js App Router)                               │
│  UI (server + client components)  +  API routes (REST)      │
│  Auth: WorkOS AuthKit session cookie / CRUCIBLE_DEV_SESSION │
└──────┬───────────────────────┬──────────────────┬───────────┘
       │ Drizzle (getTenantDb) │ callLlm          │ engine API
       ▼                       ▼                  ▼
┌──────────────┐      ┌─────────────────┐   ┌──────────────────┐
│ PostgreSQL   │      │ Anthropic       │   │ apps/engine      │
│ global +     │      │ Sonnet / Haiku  │   │ (Fastify)        │
│ per-tenant   │      └─────────────────┘   │  MCP REST /spec  │
│ schemas      │                             │  WS sessions     │
└──────────────┘                             └────────┬─────────┘
       ▲                                              │ Bearer keys
       └──────────────────────────────────────────────┘
              (per-tenant schemas, key → tenant binding)
```

- **apps/web** — the product. All UI and most API surface (spec pipeline, agents, context, initiatives, admin).
- **apps/engine** — Fastify service for machine consumers: the MCP REST API (`/spec/:id`, layer and assumptions sub-resources) and WebSocket session channel. Bearer API keys are SHA-256-hashed in the global `mcp_api_keys` table; the tenant is resolved from the key, never from the client.
- **PostgreSQL** — one database, two schema families: `public` (global) and `tenant_<id>` (one per tenant).
- **WorkOS** — hosted AuthKit for SSO/MFA; no credentials are stored locally.

## 2. Tenancy & Data Isolation

- Tenant = a Postgres schema `tenant_<id>` + a row in global `tenants`. Every product table (specs, OKRs, corpus, baseline, challenges, users, teams, initiatives, collaborators) lives in the tenant schema.
- Access is always via `getTenantDb(session.tenantId)` — the session is the only tenant selector; there is no client-supplied tenant scope anywhere.
- **Global tables** (public schema): `tenants`, `mcp_api_keys`, `agent_configs` (+ versions — platform-managed agent registry, shared across tenants by design), `audit_master_log`.
- **Local multi-product dev**: a dev-only `crucible_dev_tenant` cookie overrides the session tenant (gated on `NODE_ENV !== 'production'` + `CRUCIBLE_DEV_SESSION`). A sidebar switcher creates blank tenants (`provisionTenantSchema`) and switches without restarts. Production tenancy is bound to the WorkOS organization.

## 3. Auth & Access

- **Pre-approved membership**: WorkOS AuthKit handles credentials/MFA. The OAuth callback evaluates an allowlist (active `users` row or pending `user_invitations` row) **before** issuing the sealed session cookie; denials get no cookie + a `login_denied` audit event. `getSession` re-evaluates on every request (defense-in-depth). Logout revokes the WorkOS session server-side.
- **Roles**: admin / author / reviewer / viewer / expert (per-tenant `users` rows). Route guards are author-or-admin for drafts; published specs are tenant-public.
- **Spec collaborators**: `spec_collaborators` (editor | commenter) widens draft access via a capability matrix — editor: read+edit+respond; commenter: read+respond. Publish/archive/rename/team-assign/collaborator-management stay author/admin. Resolved by `resolveSpecAccess` + pure `hasCapability` (`apps/web/src/lib/auth/specAccess.ts`).
- **Dev bypass**: `CRUCIBLE_DEV_SESSION=userId:tenantId:role` skips WorkOS entirely, `NODE_ENV`-gated in both `session.ts` and `middleware.ts`.

## 4. Agent Architecture

- All LLM calls go through `callLlm` (`apps/web/src/lib/llm.ts`) with an `agentKey` for OTel tracing (`gen_ai.*` spans). Model tiers: **Sonnet** (synthesis, red team, initiative planning), **Haiku** (orientation, grounding, coaching, distillation).
- **Agent registry**: `agent_configs` (global) seeded from `api/agents/seed` — prompt, model, skills, context sources, evals; editable in Agent Studio with versioning + locking. 14 agents: idea-surfacer, foundation-assessor, foundation-chat, challenge-engine, grounded-assist, spec-synthesizer, ac-linter, red-team, domain-alignment-check, sme-question-gen, sme-answer-merge, phase-overview, scope-assessor, initiative-planner.
- **Context contract**: challenge-tier agents receive the as-is baseline by default via `loadBaselineContext` (keyword-matched `baseline_items` with source/freshness/confidence provenance). Thin context is stated, never confabulated.
- **Parse discipline**: every agent response is regex-JSON parsed by a pure, never-throwing function in an llm-free lib module — unit-tested in the repo's mirror style.

## 5. Context & Current-State Grounding

`corpus_files` (curated/uploaded MD) → **as-is baseline** (`baseline_items`: business rules, decisions, journey steps, entities, metrics with stable keys + provenance) → every agent prompt that needs current state.

- **Impact map**: idea-time grounding maps the idea onto baseline elements with delta types (NEW/MODIFIED/UNCHANGED/CONSTRAINS/OPEN), persisted on the spec; OPEN rows become blocking challenges.
- **Scope assessment**: deterministic breadth signals from the impact map drive a right-sized/borderline/too-big verdict at framing; split suggestions follow value seams.
- Phase-orientation banners (phase-overview agent) show current state + implications + a deterministic weak-context signal per session phase.

## 6. Spec Pipeline & Artifact

- 12 phases (`idea_capture … published`); playbooks trim phases/dimensions. Draft content lives in `foundation_*`, `challenges`, `assumptions`; the artifact is append-only `spec_versions` + `spec_layers` (L1–L5 JSONB, `schema_version`).
- Synthesis is one LLM call per layer; layers tolerate additive fields (delta types, current-state citations) — old content renders unchanged.
- **Publish gates**: red-team ran + no open blocking challenges → no expired assumptions → linked KRs have sourced baselines → PO (L1+L2) + PE (L3–L5) sign-offs.
- **Red team**: 10 LLM checks (3 PO, 3 PE, 4 cross-layer) writing findings into `challenges`; check 9 = current-state conflict, check 10 = scope coherence.

## 7. Initiative Planning

`initiatives` + `initiative_epics` (tenant schema): a large PRD is decomposed by the `initiative-planner` agent into right-sized epics (value seams, dependency DAG, full coverage matrix — every requirement exactly one epic). PO edits the breakdown; each epic becomes a **seeded spec** (idea + draft foundation dimensions distilled from the PRD) running the standard pipeline. Epics with `specId` are locked against re-planning. Roadmap = epic cards + live spec phases.

## 8. Handoff

- **MCP** (`apps/engine`): full spec payload = five layers + open assumptions + **decisions log** (resolved challenges with rationale) + **risk register** (deferred/accepted/wont_fix findings) + **scope assessment** + **impact map**. Headers: expired-assumption HALT, `X-Crucible-Deferred-Risks`, `X-Crucible-Agent-Caution`.
- **Markdown export** (`/api/specs/[id]/export`): same content, human-readable.
- **Change packages** evolve published specs via delta layers (analysis → … → merged).

## 9. Testing & Conventions

- Vitest at repo root; colocated mirror-style unit tests (extracted pure logic, no live DB, no LLM). `pnpm check` = lint (tsc) + typecheck + tests.
- Schema changes: drizzle schema + idempotent SQL in `packages/db/src/migrate.ts` (`pnpm db:migrate`; `drizzle-kit push` is broken — version mismatch). All queries through Drizzle in API routes (established convention).
- Knowledge graph: `graphify update .` after code changes (artifacts gitignored).

## 10. Deployment (intended, not yet provisioned)

- Web → Vercel, engine → Fly.io (`apps/engine/fly.toml`), GitHub Actions `ci.yml` (CI green; deploy jobs pending secrets: `VERCEL_*`, `FLY_API_TOKEN`). Production Postgres via `DATABASE_URL`; `db:migrate` for provisioning.
