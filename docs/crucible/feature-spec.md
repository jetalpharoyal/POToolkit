# Crucible — Foundation Module: Feature Specification

**Version:** 1.0  **Date:** July 2026  **Status:** As-Built  **Author:** Sean Lew

---

## 1. Purpose

The Foundation Module is the first structured step in Crucible's spec lifecycle. Before any challenge session or synthesis layer is generated, a product manager must articulate their idea across nine structured dimensions — covering desirability, viability, feasibility, strategic fit, and regulatory context. These dimensions, taken together, constitute a "foundation input": a structured decomposition of product intent that gives Crucible's challenge agents something specific to interrogate.

The module exists because the quality of downstream challenge sessions is entirely dependent on input quality. A vague or incomplete foundation leads to generic challenges; a well-grounded, specific foundation enables precise, domain-tuned adversarial questioning. The Foundation Module enforces this quality contract through a combination of a mandatory fill gate, per-dimension AI coaching, and content-hash-based drift detection.

The foundation gates entry to the Crucible synthesis pipeline. The synthesize route returns HTTP 422 if fewer than three dimensions meet the minimum word count threshold. Once synthesis has run, any subsequent edit to the foundation is tracked: a SHA-256 content hash on `foundationInputs` is compared against `foundationContentHash` on `specVersions`, and downstream routes signal `foundationChanged: true` if the foundation has drifted since the last synthesis.

---

## 2. Dimension System

The nine dimensions are defined in `apps/web/src/lib/foundation-dimensions.ts` and `apps/web/src/app/(app)/specs/[id]/foundation/page.tsx`. The first eight are available for all playbooks; dimension 8 (Regulatory Obligations) is only created for playbooks that include it (e.g. `banking`, `insurance`).

| Index | Label | Pillar | Placeholder |
|-------|-------|--------|-------------|
| 0 | Outcome / Purpose | DESIRABILITY | What result are you trying to achieve, for whom? Include a measurable target. |
| 1 | Friction / Problem | DESIRABILITY | What is breaking or missing today? How painful is it — quantify if you can. |
| 2 | Why Now | DESIRABILITY | What specifically triggered this? Name the event, deadline, or signal. |
| 3 | Alternatives Considered | DESIRABILITY | What else did you consider? Why was each rejected? |
| 4 | Business Case | VIABILITY | What is the quantified value (£, %, time)? Who is the named sponsor? |
| 5 | Rollout Scope | VIABILITY | Who gets this first, with what criteria? What are the phases? |
| 6 | Solution Scope | FEASIBILITY | What are we building? List at least 3 explicit non-goals. |
| 7 | Strategic Alignment | STRATEGIC FIT | Which strategy object and which KR does this directly advance? |
| 8 | Regulatory Obligations | REGULATORY | Which regulations apply (cite instruments)? Are there enforcement deadlines or audit requirements? |

**Pillar groupings and why they matter for agent specialisation:** The five pillars map directly to the four parallel pillar agents used in POST /analyse. Each agent is given a domain-specific system prompt tuned to the expertise of its pillar. DESIRABILITY agents look for quantified user pain, named beneficiaries, specific trigger events, and explicit rejection reasons for alternatives. VIABILITY agents look for financial value and phased rollout plans. FEASIBILITY agents look for explicit non-goals. STRATEGIC FIT & REGULATORY agents look for named strategy objectives, specific KR references, and instrument-cited regulatory obligations. This specialisation produces better assessment quality than a single generic agent seeing all nine dimensions at once.

---

## 3. Data Model

| Table | Key Columns | Purpose |
|-------|-------------|---------|
| `foundation_inputs` | `id`, `specId`, `contentHash`, `createdAt`, `updatedAt` | One row per spec. Holds the rolling SHA-256 hash of all dimension contents. |
| `foundation_dimensions` | `id`, `foundationInputId`, `dimensionIndex`, `label`, `content`, `wordCount`, `confidencePct`, `updatedAt` | One row per dimension per spec. `content` is the current text; `wordCount` is recomputed on every PATCH; `confidencePct` is set by the client (0–100). |
| `spec_versions` | `foundationContentHash` (among other cols) | Snapshot of `contentHash` at the time synthesis ran. Used for drift detection. |

`contentHash` on `foundationInputs` is recomputed after every PATCH to any dimension. It is a SHA-256 digest of all nine dimension contents joined with `\0` as separator (position-sensitive — see §5.2).

---

## 4. API Surface

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/api/foundation-inputs/[specId]/dimensions` | `requireAuth` | Return all dimension rows for a spec in index order. |
| PATCH | `/api/foundation-inputs/[specId]/dimensions` | `requireAuth` | Update one dimension's content, wordCount, and confidencePct; recompute contentHash. |
| POST | `/api/foundation-inputs/[specId]/chat` | `requireAuth` | Context-aware LLM coaching or finalize for one dimension. |
| POST | `/api/foundation-inputs/[specId]/analyse` | `requireZdr` | Run 4 parallel pillar agents + synthesis agent; return dimension classifications and challenge plan. |

**GET /dimensions** — reads `foundationDimensions` for the spec's `foundationInputs` row and returns `{ dimensions: [{ dimensionIndex, content, confidencePct, wordCount }] }` ordered by `dimensionIndex` ascending. Returns `{ dimensions: [] }` (not 404) if no foundation input exists yet.

**PATCH /dimensions** — accepts `{ dimensionIndex: 0–8, content: string, confidencePct: 0–100 }`. Writes the dimension, recomputes `wordCount` via `content.trim().split(/\s+/).filter(Boolean).length`, then refetches all nine dimensions and stores a fresh `contentHash` on `foundationInputs`. Returns `{ ok: true }`.

**POST /chat** — accepts the full `BodySchema` (see §5.4). Routes to coaching mode (Haiku) or finalize mode (Sonnet) based on the `finalize` flag. Returns `{ reply, suggestion, readyToFinalize }`.

**POST /analyse** — requires `requireZdr` (zero-data-residency session). Reads all dimension rows, classifies empty ones as `Missing` without an LLM call, then fans out to 4 parallel pillar agents and a sequential synthesis agent. Returns `{ targeted, accepted, challengePlan, dimensions }`.

---

## 5. Features

### 5.1 View-First UI

The Foundation page (`apps/web/src/app/(app)/specs/[id]/foundation/page.tsx`) always opens in **view mode**. The user sees all nine dimension cards in a 2-column grid. Each card shows the pillar badge, dimension label, current content (or the placeholder in italic if empty), word count, and a "Refine further" button to open the chat panel.

**Edit mode** is entered by clicking the "Edit" button in the page header. In edit mode, all dimension cards switch from static text to `<textarea>` fields. The header shows "Save changes" and "Cancel" buttons. On save, all 9 dimensions are PATCHed in parallel (`Promise.all`). On cancel, the draft state is reset to the last saved state.

Two distinct state arrays underpin this:
- `saved` — the last-confirmed DB state, shown in view mode and used as context for the chat panel.
- `draft` — the in-progress edits, only written back to `saved` after a successful bulk PATCH.

### 5.2 Content Hash & Drift Detection

Every PATCH to any dimension triggers a full content hash recompute in the route handler:

```ts
const contentHash = createHash('sha256')
  .update(allDims.map(d => d.content ?? '').join('\0'))
  .digest('hex');
await db.update(foundationInputs).set({ contentHash, updatedAt: new Date() })...
```

The `\0` (null byte) separator makes the hash position-sensitive: moving content from dimension 0 to dimension 8 produces a different hash even if the strings are identical.

At synthesis time, `foundationContentHash` is snapshotted onto the `specVersions` row. Downstream routes (layers, red-team) compare this snapshot against the current `foundationInputs.contentHash`. If they differ, the response includes `foundationChanged: true`, signalling that the synthesis results may be stale.

Drift detection logic (mirrored in `foundation-input.test.ts`):
- If `versionHash` is null → no drift (pre-feature spec version with no baseline).
- If `currentHash` is null → no drift (foundation never saved).
- Otherwise: `versionHash !== currentHash`.

### 5.3 Synthesis Gate

The synthesize route enforces: **at least 3 dimensions must have `wordCount >= 10`**. If the gate fails, it returns HTTP 422 with `{ error: 'FOUNDATION_INCOMPLETE', filledCount, required: 3 }`.

Gate logic constants (from `foundation-input.test.ts`):
- `REQUIRED_FILLED = 3`
- `MIN_WORD_COUNT = 10`

Word count is computed from the stored `wordCount` column (not re-derived at gate time). A null `wordCount` is treated as 0. TC-F-001–012 cover boundary conditions: exactly 9 words does not count (TC-F-001), exactly 10 words does (TC-F-002), null is treated as 0 (TC-F-003), and high word counts do not double-count (TC-F-011).

### 5.4 Dimension Chat — Coaching Mode

**Model:** `claude-haiku-4-5-20251001`  
**Max tokens:** 1500  
**Agent key:** `foundation-chat`

Coaching mode is active when `finalize` is absent or `false` in the POST /chat body.

**Context injected:** All other dimensions (i.e., all entries in `allDimensions` whose `label` differs from the current `dimensionLabel` and whose `content` is non-empty after trimming) are injected into the system prompt as a `FULL FOUNDATION CONTEXT` block using `## label\ncontent` formatting. If no other dimensions are filled, the block reads: `FOUNDATION CONTEXT: Other dimensions are not yet filled in.`

**Starter prompts** (displayed in the empty-state chat panel):
1. "What's missing from this section?"
2. "How does this connect to other dimensions?"
3. "Draft the structured version for me"

**History limit:** 40 messages (`history: z.array(MessageSchema).max(40)`).

**JSON response shape:**
```json
{
  "reply": "<conversational markdown response>",
  "suggestion": "<revised dimension text or null>",
  "readyToFinalize": false
}
```

`suggestion` is non-null when the LLM decides to draft or rewrite the dimension content. `readyToFinalize` turns true when the LLM judges the content is specific enough to finalize — it is not forced server-side in coaching mode.

### 5.5 Dimension Chat — Finalize Mode

**Model:** `claude-sonnet-4-6`  
**Max tokens:** 2000  
**Agent key:** `foundation-finalize`

Finalize mode activates when `finalize: true` is included in the POST /chat body. Three things change from coaching mode:

1. **User content override:** The actual `userMessage` is discarded and replaced with: `"Finalize now. Produce the complete structured output for the ${dimensionLabel} dimension using the template. Incorporate the context provided. If any specific details are missing, note your assumptions inline but do not ask for clarification — output the result immediately."`

2. **System prompt addendum:** The base system prompt includes a finalize-mode override section: `"Finalize mode rules (when finalize=true) — OVERRIDE all other rules: You MUST produce a complete suggestion immediately. Do NOT ask for more information. If details are missing, make clearly-labelled reasonable assumptions and proceed. The suggestion field MUST be a non-null string containing the full structured output."`

3. **Server-forced readyToFinalize:** Regardless of what the LLM returns in the JSON, the route always returns `readyToFinalize: true` when the request had `finalize=true`. This prevents test flakiness from LLM non-compliance.

On the client, a successful finalize response with a non-null `suggestion` is auto-applied: `onApply(data.suggestion)` is called, which PATCHes the dimension and closes the chat panel.

**Per-dimension structured output templates** (defined in `DIMENSION_TEMPLATES` in `chat/route.ts`):

| Dimension | Template Structure |
|-----------|-------------------|
| Outcome / Purpose | One sentence: result, for whom, by when. One measurable target: metric + baseline + goal. The baseline must cite its source, measured date, and confidence; an unsourced baseline blocks publish until evidenced or converted to a tracked assumption. |
| Friction / Problem | Three parts: (1) specific broken state, (2) quantified impact, (3) who feels this most and how often. |
| Why Now | Two sentences max: (1) specific trigger/event/signal, (2) cost of delay. |
| Alternatives Considered | Table-style list — name, reason considered, reason rejected. Minimum 2 alternatives. |
| Business Case | Three numbers: (1) quantified value (£/$/%), (2) investment required, (3) payback/ROI. Named sponsor. |
| Rollout Scope | Phased rollout: Phase 1 — who, criteria, exclusions. Phase 2+ — next cohort + timing. At least 2 phases. |
| Solution Scope | Two sections: IN SCOPE (≥3 capabilities), OUT OF SCOPE (≥3 explicit non-goals). |
| Strategic Alignment | Two links: (1) named strategic objective, (2) specific OKR/KR with quoted metric. |
| Regulatory Obligations | Each regulation: name, instrument reference (§N), obligation, deadline. Explicit "none" if not applicable. |

### 5.6 Analysis — Parallel Pillar Agents

POST /analyse replaces the previous single sequential LLM call with **4 concurrent specialist agents** plus a sequential synthesis agent.

**Empty dimension fast path:** Dimensions with `wordCount === 0` are classified `Missing` immediately — no LLM call is made for them. This keeps latency low when the foundation is sparsely filled.

**Pillar agents (run concurrently via `Promise.all`):**

| Agent | Pillar | Dimensions Assessed | Expertise Focus |
|-------|--------|--------------------|----|
| `foundation-assessor-desirability` | Desirability | 0–3 (Outcome, Friction, Why Now, Alternatives) | User needs, problem evidence, urgency signals, option analysis |
| `foundation-assessor-viability` | Viability | 4–5 (Business Case, Rollout Scope) | Financial value, delivery planning |
| `foundation-assessor-feasibility` | Feasibility | 6 (Solution Scope) | Technical boundaries, build scope, explicit non-goals |
| `foundation-assessor-strategic-fit-&-regulatory` | Strategic Fit & Regulatory | 7–8 (Strategic Alignment, Regulatory Obligations) | Strategy traceability, compliance obligations |

Each agent is called with `model: 'claude-haiku-4-5-20251001'`, `max_tokens: 800`, and a system prompt that combines the pillar's domain expertise with `SHARED_ASSESSMENT_RULES`. It returns a JSON array: `[{ index, classification, reason }]`. On parse failure, a word-count heuristic fallback applies: `wordCount < 30` → `NeedsDepth`, otherwise `Strong`.

**Classification values:** `Strong` | `NeedsDepth` | `Missing`

**Per-dimension assessment questions** (in `DIMENSION_QUESTIONS` in `analyse/route.ts`) — each pillar agent receives the label-specific question alongside the content to make assessment criteria explicit and consistent.

**Synthesis agent** (runs sequentially after all 4 pillar agents complete):  
Agent key: `foundation-assessor-synthesis`. Model: `claude-haiku-4-5-20251001`. Max tokens: 200. Receives the full combined assessment results and returns exactly two sentences: (1) the primary area needing work and why it matters, (2) what the author should tackle first. Falls back to a template string on error: `"Challenges will focus on N areas: [label list]."` If all dimensions are Strong, returns: `"All dimensions assessed as strong. Crucible will run a light consistency pass only."`

**Response shape:** `{ targeted: DimResult[], accepted: DimResult[], challengePlan: string, dimensions: DimResult[] }`

---

## 6. Agent Design Summary

| Agent Key | Model | Max Tokens | Trigger | Purpose |
|-----------|-------|-----------|---------|---------|
| `foundation-chat` | `claude-haiku-4-5-20251001` | 1500 | POST /chat (`finalize=false`) | Conversational coaching on a single dimension |
| `foundation-finalize` | `claude-sonnet-4-6` | 2000 | POST /chat (`finalize=true`) | Structured output generation using per-dimension templates |
| `foundation-assessor-desirability` | `claude-haiku-4-5-20251001` | 800 | POST /analyse | Assess dims 0–3 for user evidence, urgency, and alternatives |
| `foundation-assessor-viability` | `claude-haiku-4-5-20251001` | 800 | POST /analyse | Assess dims 4–5 for financial value and rollout concreteness |
| `foundation-assessor-feasibility` | `claude-haiku-4-5-20251001` | 800 | POST /analyse | Assess dim 6 for explicit non-goals and scope clarity |
| `foundation-assessor-strategic-fit-&-regulatory` | `claude-haiku-4-5-20251001` | 800 | POST /analyse | Assess dims 7–8 for strategy traceability and cited regulations |
| `foundation-assessor-synthesis` | `claude-haiku-4-5-20251001` | 200 | POST /analyse (after all pillar agents) | Narrative 2-sentence challenge plan |

---

## 7. Test Coverage

| TC Range | Type | What It Covers | Count |
|----------|------|----------------|-------|
| TC-F-001–012 | Unit | Gate enforcement: word count threshold, filled count threshold, structured error payload | 12 |
| TC-F-013–018 | Unit | Hash computation: determinism, sensitivity to content change, position-sensitivity, format | 6 |
| TC-F-019–023 | Unit | Drift detection: matching hashes, mismatched hashes, null versionHash, null currentHash, both null | 5 |
| TC-F-024–034 | Unit | `ChatBodySchema` validation: dimensionIndex bounds, userMessage bounds, history/allDimensions max, role enum, finalize default | 11 |
| TC-F-035–038 | Unit | Template selection: known labels return correct templates, unknown labels fall back to placeholder | 4 |
| TC-F-039–045 | Unit | Context block construction: current label excluded, empty/whitespace content excluded, `## label` format, fallback message | 7 |
| TC-F-046–049 | Unit | Finalize user-content override: finalize=false returns original message, finalize=true returns override containing dimension label, same override regardless of userMessage | 4 |
| TC-F-050–057c | Unit | LLM response parsing: clean JSON, JSON embedded in prose, missing fields, null suggestion, non-JSON fallback, finalize forces readyToFinalize=true even on parse failure | 10 |
| TC-F-058–062 | Unit | Word count computation: empty string, trimming, multi-space, newlines/tabs, single word | 5 |
| TC-F-063–067 | Unit | `PatchSchema` validation: valid body, confidencePct bounds (−1, 101, 0, 100), dimensionIndex bounds | 5 |
| TC-E-010–013 | E2E | GET dimensions: 200 with 9 rows, row shape, 404 for unknown spec, new spec has 9 empty rows | 4 |
| TC-E-014–017 | E2E | PATCH dimension: 200 `{ ok: true }`, content and wordCount persisted, invalid index → 400, confidencePct > 100 → 400 | 4 |
| TC-E-018–025 | E2E | POST chat: response shape, non-empty reply, finalize=true readyToFinalize/suggestion, validation errors (400/404) | 8 |
| TC-E-026 | E2E | Full round-trip: POST finalize → PATCH suggestion → GET confirms content and wordCount saved | 1 |
| **Total** | | | **86** |

**Unit test isolation:** All unit tests (`foundation-input.test.ts`, `foundation-chat.test.ts`) are pure logic tests with no DB or HTTP dependencies. Route logic is extracted into standalone functions and mirrored verbatim in the test files so the tests remain independent of route-level imports.

**E2E test auth:** All E2E tests use `CRUCIBLE_DEV_SESSION=dev-user-001:local-tenant-001:admin`. Cross-user 403 scenarios (IDOR) are covered by unit tests TC-S-032–043 rather than E2E, because the dev bypass uses a single identity and cannot simulate a second user session.

**E2E spec creation:** Mutation E2E tests create fresh specs with `playbook: 'banking'` to ensure 9 dimensions are created (including Regulatory Obligations at index 8). The `generic_saas` playbook creates only 8 dimensions.

**Running tests:**
- Unit: `pnpm test` from repo root (runs `vitest run` using vitest config's include glob)
- E2E: `pnpm exec playwright test e2e/foundation-dimensions.spec.ts` from `apps/web/` against a running dev server with `ANTHROPIC_API_KEY` set (LLM tests make real API calls)

---

## 8. Security

All routes that mutate or read foundation data enforce **IDOR protection** using the pattern:

```ts
if (spec.authorId !== session.userId && session.role !== 'admin') {
  return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
}
```

| Route | IDOR Check Applied |
|-------|-------------------|
| GET /dimensions | Yes — spec ownership checked before reading |
| PATCH /dimensions | Yes — spec ownership checked before writing; validation runs before DB access |
| POST /chat | Yes — spec ownership checked before LLM call |
| POST /analyse | Yes — spec ownership checked; additionally requires `requireZdr` (zero-data-residency session) rather than standard `requireAuth` |

PATCH /dimensions validates the request body before the ownership check to return 400 on malformed input without leaking whether the spec exists.

The analyse route uses `requireZdr` rather than `requireAuth` — analysis involves sending dimension content to an external LLM, which is a stronger data-residency action than read/write operations within the tenant DB.

### Access control (pre-approved membership)

Workspace membership is invite-only. Admins invite members from Workspace settings (`POST /api/members/invite`), which records a `user_invitations` row and sends a WorkOS invitation. The OAuth callback checks this allowlist before issuing a session: an authenticated-but-unapproved user gets no session cookie, and the refusal is written to the audit log as a `login_denied` event. Invitations are revocable (`DELETE /api/members/invite/[id]`) and members are suspendable (`PATCH /api/members/[id]` with `status`) — a suspended member's session is rejected on the next request. All membership changes (`member_invited`, `invite_revoked`, `member_role_changed`, `member_status_changed`) are audit-logged with actor, IP, and user agent.

Deployment note: in the WorkOS dashboard, disable AuthKit public sign-ups and enforce MFA. These are dashboard configuration, not application code.

### Spec collaborators (multi-PO draft access)

A draft spec can be shared with other tenant members via `spec_collaborators` (`spec_id`, `user_id`, `role: editor|commenter`, unique per spec+user). Route guards resolve an access level in precedence order — admin → author → collaborator row → none — via `resolveSpecAccess` (`@/lib/auth/specAccess`), then check a capability with the pure `hasCapability`:

| Capability | author | admin | editor | commenter |
|---|---|---|---|---|
| read (draft spec, layers, challenges, progress, export, red-team GET) | ✓ | ✓ | ✓ | ✓ |
| edit (foundation dims/chat/analyse, layers PATCH, grounding, generate/seed challenges, session assist, advance-phase, synthesize, red-team POST, scope-assessment, phase-overview) | ✓ | ✓ | ✓ | — |
| comment (challenges PATCH) | ✓ | ✓ | ✓ | ✓ |
| manage (publish, archive, rename, team-assign, collaborators writes) | ✓ | ✓ | — | — |

Published specs remain readable by all tenant members. Publish and all other manage actions stay exclusive to the author and admins — collaborators can never publish, archive, rename, assign teams, or add/remove collaborators (except self-removal). Collaborators are managed from the spec header (`GET/POST /api/specs/[id]/collaborators`, `DELETE .../collaborators/[userId]`); adds reject the author (`AUTHOR_CANT_BE_COLLABORATOR`), duplicates (409), and non-active members (404), and both adds and removals are audit-logged (`collaborator_added`/`collaborator_removed`). `GET /api/specs` additionally returns a `shared` list (collaborator specs with `accessRole` and `ownerName`) powering the "Shared with me" section.

---

## 9. Design Decisions

| Decision | Rationale |
|----------|-----------|
| Haiku for coaching | Coaching is a back-and-forth interaction — latency per message matters. Haiku provides acceptable quality at low cost and sub-second response times. |
| Sonnet for finalize | Finalize is a high-intent, low-frequency action. The user is done iterating and wants a complete, structured output. Quality outweighs cost here. |
| 4 parallel pillar agents instead of 1 | Domain-specialised prompts produce higher-quality assessments. 4 concurrent Haiku calls at 800 tokens each complete in roughly the same wall-clock time as 1 sequential call, while each agent reasons only about the dimensions it understands best. |
| `readyToFinalize` forced true server-side when `finalize=true` | LLMs (especially Haiku) occasionally fail to set `readyToFinalize: true` in their JSON even when producing a complete suggestion. Forcing this server-side decouples the client signal from LLM compliance, preventing test flakiness and UX confusion. The client trusts the server signal, not the LLM's self-assessment. |
| SHA-256 with `\0` separator | The null-byte separator makes the hash position-sensitive: moving content from one dimension to another changes the hash. This ensures drift detection fires correctly even if total content volume is unchanged. |
| View-first UI pattern | The foundation is a read-heavy artifact — users consult it more than they edit it. View mode gives a clean, scannable layout without textarea chrome. Edit mode is explicit and guarded by Save/Cancel, preventing accidental writes from focus changes. |
| Empty dimensions skip LLM in analyse | Empty dimensions have no content to assess. Classifying them `Missing` immediately avoids unnecessary LLM calls and keeps assess latency proportional to actual content filled, not to dimension count. |
| `confidencePct` set to 70 on chat-apply | When the chat panel auto-applies a finalized suggestion, it uses a default `confidencePct` of 70. This is a deliberate heuristic: the content was AI-assisted, so it warrants slightly less than full confidence until the author has reviewed it. |

---

## 10. Spec Lifecycle

### 10.1 Creation

`POST /api/specs` — `requireAuth`. Validates: `name` (3–200 chars), `domainStrategyObjectId` (must exist at `level='domain'`), `playbook` (`insurance|banking|generic_saas`). Single transaction inserts: `specs` (phase=`foundation_input`, status=`active`), `foundationInputs`, 8 base `foundationDimensions` (indices 0–7) + dim 8 Regulatory Obligations only for `banking`/`insurance`, and an `elicitationSessions` row (phase=`foundation_input`). Returns `{specId, sessionId, foundationInputId}` 201.

`GET /api/specs` — `requireAuth`. Returns `{ specs, shared }`: all specs where `authorId = session.userId`, joined with `ownerModule`/`teamName` via `specModuleAssignments`, plus `shared` — specs where the user is a collaborator (with `accessRole` and `ownerName`).

`GET /api/specs/[id]` — `requireAuth`. Returns spec + `latestVersion`. Draft specs: author/admin/collaborators. Published: all tenant users.

`PATCH /api/specs/[id]` — author/admin only. Renames spec (`name` 1–200 chars). Returns `{ok: true}`.

`DELETE /api/specs/[id]` — author/admin only. Soft-deletes: sets `status='archived'`. 409 if `status='published'`.

**Phase lifecycle:** `foundation_input` → challenge session → synthesis → publish.

---

### 10.2 Five-Layer Synthesis

`POST /api/specs/[id]/synthesize` — `requireZdr`, edit capability (author/admin/editor). Gate: ≥3 foundation dims with `wordCount ≥ 10` (else 422 with `filledCount`/`required`). Idempotent: 409 if draft `specVersions` exists. Builds context from foundation dims + challenge-response history + open assumptions. Runs 5 parallel `claude-sonnet-4-6` calls, one per layer. Inserts `specVersions` (draft) + 5 `specLayers`. Returns `{specVersionId}` 201. `agentKey: spec-synthesizer`.

| Layer | Content schema |
|-------|---------------|
| L1 | Strategic intent: outcome, KR links, in/out scope |
| L2 | Customer & journey: journey steps, success metric, journey selector. Future-state stages pair 1:1 with current-state stages; each future stage carries a `delta_type` (`NEW`/`MODIFIED`/`RETIRED`/`UNCHANGED`) plus a `was:` citation naming the current-state stage it replaces |
| L3 | Business process & rules: business rules by category, system behaviors (trigger/action/errorBehavior), regulatory constraints. Each rule carries a `delta_type` (`NEW`/`MODIFIED`/`RETIRED`/`UNCHANGED`) against the as-is baseline; `MODIFIED`/`NEW` rules carry a `today:` current-state citation, `UNCHANGED` rules note they are carried over and verified |
| L4 | Data & domain model: entities with field tables, data flows, retention rules |
| L5 | Executable specification: acceptance criteria (Given/When/Then + priority badge), NFRs with category |

`GET /api/specs/[id]/layers` — `requireAuth`. Prefers published version, falls back to latest draft. Draft visible to author/admin/collaborators. Returns `{spec, version: {…, foundationChanged}, layers: {L1..L5}}`. `foundationChanged=true` when `foundationInputs.contentHash ≠ specVersions.foundationContentHash`.

---

### 10.3 Challenge Session

The session page (`/specs/[id]/session`) connects via WebSocket to `NEXT_PUBLIC_ENGINE_WS/session/[id]` (default `ws://localhost:3001`).

| Direction | Message | Payload |
|-----------|---------|---------|
| Inbound | `session_restored` | Existing session loaded |
| Inbound | `challenge` | question, whyItMatters, resolutionPaths chips |
| Inbound | `pong` | Heartbeat reply |
| Inbound | `error` | Engine error string |
| Outbound | `challenge_response` | `{answer\|defer\|sme_route}` |
| Outbound | `ping` | 30s heartbeat |

UI: left panel — challenge cards + text input + Defer button (disabled until connected and active challenge); right panel — "Spec taking shape" lists decided items by resolution type, open challenges, link to red-team review.

`GET /api/sessions` — `requireAuth`. Returns active sessions for author's specs with live-computed `decisionsCount` (challengeLedger rows with response) and `openAssumptionsCount` (assumptions with `status=open`).

---

### 10.4 Spec View

`/specs/[id]/view` fetches `GET /api/specs/[id]/layers`. Shows spec name + version badge (Draft/Published) + layer tabs L1–L5. Each tab renders typed sub-components matching the layer schema. Links to the Changes page.

---

## 11. Sign-off Workflow

`POST /api/specs/[id]/sign-off` — `requireAuth` + role must be `admin` or `reviewer`. Body `{roles?: string[]}` defaults to `['compliance', 'legal', 'risk']`; allowed values: `compliance`, `legal`, `risk`, `domain_sme`. Transaction: inserts `signOffWorkflows` (status=`in_review`) + one `signOffApprovals` row per role.

| Role | SLA (business days) | Layers reviewed |
|------|---------------------|----------------|
| compliance | 5 | L3, L5 |
| legal | 10 | L1, L3 |
| risk | 3 | L3, L4 |
| domain_sme | 3 | L2, L4, L5 |

Returns `{workflowId, specVersionId, roles}` 201.

`GET /api/specs/[id]/sign-off` — `requireAuth`. Returns `{workflowId: null, status: 'not_initiated', approvals: []}` when no workflow exists, else `{workflowId, status, approvals[]}`.

`POST /api/specs/[id]/sign-off/approve` — `requireAuth`. Validates `{reviewerRole: enum, notes?: string (max 2000)}`. 404 if no workflow or not `in_review`. 409 if approval not `pending`. Updates approval: `status=approved`, `reviewerId`, `approvedAt`, `notes`. When all approvals are approved: inserts `approvalCertificates` (append-only SOC 2 artifact, snapshots all approver IDs + timestamps), sets workflow `status=approved`, links certificate to `specVersions.approvalCertificateId`. Returns `{approved, certificateId, allApproved, remaining}`.

**Publish page** (`/specs/[id]/publish`): fetches layers + red-team + sign-off in parallel. Client-side gates:
1. Red-team ran + zero blocking findings
2. Spec version exists
3. No expired assumptions

UI: gate checklist, optional sign-off panel (initiate or show per-role approval status), L1–L5 layer preview (JSON tabs), publish button disabled until all gates pass.

---

## 12. Change Packages

### 12.1 CRUD

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/specs/[id]/changes` | requireAuth | Lists all packages for spec, joins KR names |
| POST | `/api/specs/[id]/changes` | requireAuth | Creates package; initial status: `analysis` |
| GET | `/api/changes/[id]` | requireAuth + IDOR | Returns package + `linkedKrName` + layers |
| PATCH | `/api/changes/[id]` | IDOR | Updates title/rationale/linkedKrId/qualityDimension; 409 if `merged` |

POST validates: `type` (`feature|tech_debt|hygiene`), `title` (3–200), `rationale` (max 2000), `linkedKrId?`, `qualityDimension?` (`performance|security|reliability|maintainability|ux`).

### 12.2 Pipeline

`POST /api/changes/[id]/advance` — requireAuth + IDOR. Pipeline: `analysis → design → sign_off → in_keel → building → merged`. Gate 1: `feature` packages leaving `analysis` require `linkedKrId` (422). Gate 2: advancing past `sign_off` or `in_keel` requires admin (403). Sets `mergedAt` on reaching `merged`.

`PUT /api/changes/[id]/layers` — requireAuth. Validates `{layer: L1-L5, content: Record<string,unknown>}`. Editable only when status is `analysis` or `design` (409 otherwise). Upserts `changePackageLayers`; `schemaVersion=2`.

`POST /api/changes/[id]/merge` — requireAuth, admin only. Package must be `building` or `in_keel` (422); 409 if already `merged`. Loads latest `specVersion` + `specLayers` + `changePackageLayers` in parallel. Merges: current layers updated with delta content where present; delta-only layers appended. Transaction: inserts new `specVersions` (`versionNumber+1`, `status=published`) + merged `specLayers`, sets package `status=merged`. Returns `{ok: true, newVersionId}`.

### 12.3 UI

Changes list (`/specs/[id]/changes`): active packages + merged section. Create form: type selector, title, rationale, KR ID (feature only), quality dimension dropdown (tech_debt/hygiene only).

Change package detail (`/specs/[id]/changes/[packageId]`): type badge, pipeline progress bar (6 steps), advance button (label changes per stage), rationale block, per-layer delta JSON. Warning shown when feature type has no KR linked. Merged state shows merge date.

---

## 13. Red Team Review

`POST /api/specs/[id]/red-team` — `requireZdr`. Edit capability (author/admin/editor collaborator). Requires draft `specVersion` (404 if not — synthesize first). Deletes all previous findings before re-run. Runs 6 parallel `claude-sonnet-4-6` (max_tokens 1000) checks:

| Check | What it assesses |
|-------|-----------------|
| Consistency | Internal contradictions, scope conflicts |
| Alignment | Scope vs strategy objective and KR |
| Feasibility | Unchallenged assumptions, unconfirmed dependencies |
| AC Verifiability | Vague ACs; requests Given/When/Then rewrites |
| Regulatory Conformance | Skipped for `generic_saas` playbook |
| Current-State Conflict | Proposed rules and ACs checked against the as-is baseline for contradictions — e.g. ACs assuming automation for claim types an UNCHANGED carried-over rule forces into manual review; deltas to live rules shipping on unresolved OPEN impact-map rows |

`isBlocking=true` for critical/high severity findings. Updates `specVersions.redTeamPassed`. Returns `{specVersionId, findings[], passed, blockingCount}`.

`GET /api/specs/[id]/red-team` — `requireAuth`. Returns `{specVersionId, findings[], ran, redTeamPassed, foundationChanged}`. `foundationChanged` computed from `contentHash` comparison.

`PATCH /api/red-team-findings/[id]` — `requireAuth` + IDOR via spec author join. Validates `{resolutionType: accepted|deferred|fixed|wont_fix, resolutionNote: 5–1000 chars}`. Sets `resolvedAt`, `isBlocking=false`. Returns `{ok: true}`.

Red team page (`/specs/[id]/red-team`): 3-step flow:
1. Synthesize button (shown when no `specVersion` exists)
2. Run red-team button (shown when not yet run)
3. Findings grouped by severity: HIGH / REGULATORY / MEDIUM / LOW — each with inline resolve panel (type selector + required note ≥5 chars)

Status bar: blocking count + total/resolved. "Proceed to Publish" CTA appears when `ran && blockingCount === 0`.

---

## 14. Strategy & OKR

### 14.1 Portfolio Nodes

`GET /api/strategy-objects` — `requireAuth`. Filters by `?level=enterprise|portfolio|product|domain`. Returns all active `portfolioNodes` matching filter.

`POST /api/strategy-objects` — `requireAuth`. Validates: `objectiveText` (10–500), `level` (`enterprise|portfolio|product|domain`), `parentNodeId?`, `name?`, `metrics[1–5]`, `guardrailTexts?[0–5]`, `validUntil` (datetime). Role guard: `author` role may only create `domain` level. Validates parent-level hierarchy: portfolio→enterprise, product→portfolio, domain→product; enterprise requires no parent. Creates node + keyResults + guardrails in one transaction. `ownerId` always from session. Returns `{id}` 201.

`PATCH /api/strategy-objects/[id]` — `requireAuth`, admin only. Updates `name` and/or `objectiveText`. Returns `{ok: true}`.

### 14.2 Key Results

`GET /api/strategy-objects/[id]/key-results` — `requireAuth`. Returns all `keyResults` for the node.

`POST /api/key-results` — `requireAuth`, admin only. Validates: `nodeId`, `name` (1–100), `target` (positive), `unit` (1–50), `current` (≥0, default 0). Returns `{id}` 201.

`PATCH /api/key-results/[id]` — `requireAuth`. Node owner or admin only. Updates `current`, `name`, `target`, or `unit`. Returns `{ok: true}`.

### 14.3 Portfolio Map

`GET /api/portfolio-map` — `requireAuth`. Fetches all active nodes, all KRs, and all active specs in parallel. Computes per-node `healthPct` (avg KR progress). Tags domain nodes with `coverageGap` (`healthPct < 50` AND no active spec). Marks `isCurrentUserDomain` when the user has authored a spec in that domain. Builds parent-child tree. Returns `{tree, summary: {totalNodes, coverageGaps, avgHealthPct}}`.

### 14.4 Pages

**Strategy** (`/strategy`): create form (level selector, `validUntil`, `parentNodeId`, `name`, `objectiveText`, one KR). Lists nodes grouped by level enterprise→portfolio→product→domain. Each card shows KRs with inline "Update current" edit that PATCHes `/api/key-results/[id]`.

**OKR Map** (`/okr-map`): two tabs — Tree and Manage.
- Tree: collapsible hierarchy with health pills, AT RISK badges, coverage gap indicators, "You are here" (📍). Filters: All / Active Specs Only / Off-track Only. Show Contributions toggle. Click node → detail panel (objective, KRs with bars, active specs). Domain nodes with no specs show "Start one →" link.
- Manage: identical create form.
- Summary bar: `totalNodes`, `coverageGaps`, `avgHealthPct`.

**Portfolio** (`/portfolio`): standalone OKR tree (no Manage tab). Same tree rendering, filter bar, and detail panel.

---

## 15. Teams & Modules

### 15.1 Teams

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/teams` | requireAuth | `?mine=true` filters to user's memberships; returns `[{id, name, description, createdAt, memberCount, moduleCount}]` |
| POST | `/api/teams` | requireAuth + admin | Validates name (1–100), description (≤500); auto-inserts creator as `lead`; returns `{id}` 201 |
| GET | `/api/teams/[id]` | requireAuth | Returns team + `members[]` + `modules[]` each with `specs[]`; 404 if not found |
| PATCH | `/api/teams/[id]` | admin only | Updates `name` and/or `description` |
| POST | `/api/teams/[id]/members` | admin only | Validates `userId`, `role` (lead\|member); upserts on `(teamId, userId)`; returns `{ok: true}` 201 |
| DELETE | `/api/teams/[id]/members` | admin only | Body `{userId}`; returns `{ok: true}` |

### 15.2 Modules

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/modules` | requireAuth | `?domainNodeId=` filter; returns `[{id, name, description, domainNodeId, teamId, status, teamName, specCount}]` |
| POST | `/api/modules` | admin only | Validates name, description, domainNodeId, teamId; `status='active'`; returns `{id}` 201 |
| PATCH | `/api/modules/[id]` | admin only | Updates name and/or description; only on active modules |

### 15.3 Spec-Module Assignments

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/specs/[id]/teams` | requireAuth + IDOR | Returns `[{id, role, moduleId, moduleName, teamId, teamName}]` |
| POST | `/api/specs/[id]/teams` | IDOR | Validates `moduleId`, `role` (owner\|contributor); upserts on `(specId, moduleId)`; returns `{ok: true}` 201 |
| DELETE | `/api/specs/[id]/teams` | IDOR | Body `{moduleId}`; returns `{ok: true}` |

### 15.4 Pages

**Teams list** (`/teams`): SWR list showing `memberCount` and `moduleCount`. Empty state: "No teams yet. Teams are created by admins."

**Team detail** (`/teams/[id]`): members list (userId + role badge), modules list each with assigned specs (owner/contributor badge + link to `/specs/[specId]/view`). Read-only — no admin actions in the UI.

---

## 16. Assumptions

`GET /api/assumptions` — `requireAuth`. Returns `{assumptions: [{id, text, owner, status, expiresAt, confidencePct, specId}]}`. Fetches `status=open` assumptions across all specs where `authorId = session.userId`.

No write endpoints exist in the API — assumptions are created by the challenge engine (external service) during sessions.

Assumptions page (`/assumptions`): server component. Lists open assumptions across the user's specs ordered by `expiresAt`. Shows owner, expiry date, and confidence %. Expired assumptions highlighted red. Read-only — no resolution UI on this page.

---

## 17. Expert Packs

`GET /api/sme-packs` — `requireAuth`. Returns `{packs}` with live `questionCount` and `answeredCount` per pack (parallel subqueries). Scoped to specs where `authorId = session.userId`.

`POST /api/sme-packs` — `requireAuth`. Validates: `specId`, `assigneeName`, `assigneeEmail`, `channel` (`email|slack`), `effortEstimateMinutes` (1–120). Verifies spec exists. Inserts with `status='draft'`. Returns `{packId}` 201.

Expert Packs page (`/sme-packs`): 4 status tabs (All / Draft / Sent / Answered). Create-pack form: spec dropdown, assignee name/email, channel radio (email/slack), effort minutes. Pack list: progress bar (`answeredCount/questionCount`), sent date, spec name, channel.

---

## 18. Agent Studio

`GET /api/agents` — `requireAuth`. Returns all `agentConfigs` from `globalDb` ordered by key.

`GET /api/agents/[key]` — `requireAuth`. Returns single agent config; 404 if not found.

`PATCH /api/agents/[key]` — `requireAuth` + admin. Validates and updates: `systemPrompt`, `model`, `maxTokens`, `skills[]`, `contextSources[]`, `memoryType` (`none|session|corpus|long-term`), `memoryDescription`, `evals[]`, `isActive`. Returns `{agent}`.

**Agent pipeline order** (as shown in `/agents` page):

`foundation-assessor → challenge-engine → grounded-assist → spec-synthesizer → ac-linter → red-team`

`grounded-assist` is marked async in the pipeline diagram.

**Agent editor** (`/agents/[key]`) — 6 tabs, all PATCH on save:

| Tab | Editable fields |
|-----|----------------|
| Overview | Role, pipeline position, runtime config (read-heavy) |
| System Prompt | Model selector (3 options), maxTokens, system prompt textarea, reset-to-default |
| Skills | Toggle enable/disable, inline edit name/description, add/delete |
| Context | Toggle required/optional, inline edit, add/delete |
| Memory | Radio (none/session/corpus/long-term) + notes textarea |
| Evals | Metric name/target/current + test cases (input/expected/why) |

---

## 19. MCP Preview

`GET /api/mcp-preview` — `requireAuth`. Queries published `specVersions` joined to `specs` (tenant-scoped), fetches `specLayers` per version, reads active `mcpApiKeys` from `globalDb`. Returns `{publishedSpecs[{id, name, publishedAt, versionNumber, layerKeys}], engineUrl, hasApiKey}`.

MCP Preview page (`/mcp-preview`): server component. Shows engine URL, API key presence, and MCP tool reference:

| Tool endpoint | Description |
|---------------|-------------|
| `GET /spec/{id}` | Full spec metadata |
| `GET /spec/{id}/layer/{layer}` | Single layer content (L1–L5) |
| `GET /spec/{id}/assumptions` | Open assumptions for the spec |

Auth header format shown. Table of published specs with L1–L5 availability badges.

---

## 20. Dashboard

`getDashboardData` (`lib/data/getDashboardData.ts`) — computed per request, not materialised.

| Component | What it computes |
|-----------|-----------------|
| Team context | User's teams from `teamMembers` + `teams`; lead role takes priority |
| Module groups | Team modules → `specModuleAssignments` → specs, split published vs WIP |
| Change pipeline | Count by status: analysis/design/sign_off/in_keel/building/merged |
| KR health | Scoped to KRs linked by team's change packages (falls back to all KRs); sorted worst-first; top 5 shown |
| OKR objectives | Domain nodes with at least one KR |
| Coverage gaps | Domain nodes with avg KR health < 50% AND no active spec |
| Stats | `inBuild = in_keel + building`, `inDesign = analysis + design`, `krsLagging = KRs < 50%`, `coverageGaps = count` |

**Decision inbox** — 5 computed item types:

| Type | Priority | Trigger condition |
|------|----------|------------------|
| `sign_off_waiting` | critical | Change packages at `sign_off` status |
| `assumption_expiring` | high | Open assumptions expiring within 7 days |
| `feature_no_kr` | high | Feature change packages in `analysis` with `linkedKrId = null` |
| `challenge_waiting` | medium | Unanswered `challengeLedger` rows for team specs |
| `sme_pack_pending` | medium | `sent` SME packs for team specs |

---

## 21. Initiative Planning

Big PRD → epics → seeded specs (FR-IN-01…08 in PRD §8.5a). An Initiative is a planning container above specs; epics are specs — no parallel artifact hierarchy.

**Data model** (tenant schema, `packages/db/src/schema/tenant/initiatives.ts`):

| Table | Key fields |
|-------|-----------|
| `initiatives` | id, name, prdText, domainStrategyObjectId → portfolio_nodes, authorId, status (`planning`/`in_progress`/`complete`), coverageMatrix jsonb (requirementId → epicId), requirementTexts jsonb (requirementId → text) |
| `initiative_epics` | id, initiativeId FK cascade, name, scope, rationale, dependsOn jsonb (sibling epic ids, DAG), position, specId → specs.id nullable (set when converted; locks the epic) |

**API surface** (`/api/initiatives/*`): writes are author-or-admin on the initiative row.

| Route | Purpose |
|-------|---------|
| `GET/POST /api/initiatives` | List (with epic + created-spec counts) / create (prdText ≥ 200 chars, domain-level node required) |
| `GET/DELETE /api/initiatives/[id]` | Detail + epics + roadmap (spec phase per converted epic) / delete (cascade) |
| `POST /api/initiatives/[id]/plan` | Runs the planner agent; replaces unconverted epics only (specId-locked epics preserved); remaps dependsOn tempIds to real ids |
| `POST/PATCH/DELETE /api/initiatives/[id]/epics[...]` | Manual epic management; dependsOn validated for sibling existence + cycles (400 CYCLE); delete blocked when specId set (409 EPIC_LOCKED) |
| `POST .../epics/[epicId]/create-spec` | 409 when coverage invalid or already created; creates the spec + foundation input, drafts dimension content via Haiku distillation (degrades to empty dimensions on failure), links epic.specId, initiative → in_progress |

**Planner agent** (`initiative-planner`, claude-sonnet-4-6, registry entry #14): decomposes the PRD along value seams (actor / journey stage / rule cluster / channel) into 3–8 right-sized epics with a dependency DAG and a full coverage matrix (every requirement exactly one epic). Inputs: PRD, domain OKRs, as-is baseline via `loadBaselineContext`. Parse/validation in `apps/web/src/lib/initiative-plan.ts` (never-throws regex-JSON, dangling dependsOn dropped, cycles broken deterministically).

**UI**: `/initiatives` (list + new-initiative form), `/initiatives/[id]` three tabs — PRD (source), Plan (editable epic cards, dependency chips, coverage panel, per-epic or bulk create-spec gated on full coverage), Roadmap (epic cards with dependency labels + live spec phases + rollup). Entry link on `/specs/new`; sidebar nav entry after My Specs.

**Design rules**: agent proposes, PO disposes (merge/split/rename/re-scope/reorder before creation); seeds are drafts — the epic spec owns its truth from creation, the parent PRD stays context; no story-level planning (delivery tooling).
