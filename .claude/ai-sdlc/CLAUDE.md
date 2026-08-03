# Crucible — AI-SDLC Context
<!-- updated: 2026-07-10 -->

## Stack & Conventions
- Language: TypeScript (strict mode, exactOptionalPropertyTypes, noUncheckedIndexedAccess)
- Monorepo: pnpm workspaces + Turborepo
- Frontend: Next.js 15 (App Router) — apps/web/
- Backend: Fastify 4 + @fastify/websocket — apps/engine/ (on Fly.io)
- Database: Neon Postgres (schema-per-tenant) + Drizzle ORM — packages/db/
- Cache: Upstash Redis (session state)
- Auth: WorkOS (SSO/SAML/SCIM) — httpOnly cookie, CSRF state token, timing-safe comparison
- LLM: Anthropic SDK — claude-sonnet-4-6 (challenges, synthesis), claude-haiku-4-5-20251001 (mechanical)
- Storage: AWS S3 (corpus MD files, DOCX exports)
- Package manager: pnpm — ALWAYS use pnpm. Never npm or yarn.

## Check command
```bash
npx vitest run
```
(vitest.config.ts scopes to apps/*/src/**/*.test.ts and packages/*/src/**/*.test.ts — no node_modules)

## Architecture constraints
- Tenant isolation: schema-per-tenant in Postgres. Every DB call uses getTenantDb(tenantId).
- Cross-tenant data: NEVER. getTenantDb() has an injection guard on tenantId.
- LLM routes: always gated by requireZdr() middleware. No LLM call without ZDR agreement.
- MCP auth: per-tenant API keys stored as SHA-256 hashes in global.mcp_api_keys. TenantId resolved server-side from key — never from client header.
- Audit log: append-only. No UPDATE or DELETE on audit_log or audit_master_log ever.
- Challenge ledger: append-only. No UPDATE or DELETE on challenge_ledger ever.
- Approval certificates: append-only. No UPDATE or DELETE on approval_certificates ever.
- ownerId in APIs: ALWAYS session.userId — never from client input.
- WebSocket auth: Origin header validated + WorkOS session cookie validated before handshake.
- OAuth: CSRF state token generated in login, cookie-bound, validated with timingSafeEqual in callback.

## What NEVER to do
- Never use npm or yarn — pnpm only
- Never trust client-supplied tenant IDs — always resolve from auth
- Never store raw API keys — always hash with SHA-256 before insert
- Never compare tokens with === — use crypto.timingSafeEqual
- Never co-mingle L1 (deterministic facts) and L2 (semantic hypotheses)
- Never share embeddings, vector indexes, or caches across tenants
- Never access DB directly from API layer — always go through getTenantDb(tenantId)
- Never commit with --no-verify

## Security checklist (before any PR)
- [ ] Auth enforced on all new routes (requireAuth or MCP API key)
- [ ] Any new data write uses session.userId for ownership (not client-supplied)
- [ ] No new cross-tenant data access paths
- [ ] Audit log entry written for any sensitive action
- [ ] No raw secrets or tokens committed

## How to verify your work
Run: `npx vitest run`
If it fails, fix before reporting done or moving to the next task.

## Known landmines
- Vitest includes node_modules test files if include patterns are too broad — vitest.config.ts must use explicit app/package paths
- Drizzle GENERATED ALWAYS AS columns cannot be inserted — they are DB-computed only
- getTenantDb() caches connections per process — don't create a new client per request
- WebSocket auth in Fastify: validate then socket.close() before return on rejection; do NOT return reply
- Next.js App Router: cookies() and headers() require async context (Route Handlers only, not Middleware Edge)
- pnpm audit may report more vulns than local due to Dependabot scanning full lockfile including platform-specific optional deps

## Failure Log
[2026-07-10] Vitest ran Zod internal tests when include pattern was **/*.test.ts
  Rule: Always use explicit include patterns in vitest.config.ts: apps/*/src/**/*.test.ts

[2026-07-10] MCP cross-tenant bypass: X-Tenant-Id trusted from client for DB scoping
  Rule: TenantId always resolved server-side from key lookup (mcp_api_keys table), never from request headers

[2026-07-10] OAuth callback had no CSRF state check — forged callback possible
  Rule: Generate state = randomBytes(32).toString('base64url') in login, store in httpOnly cookie, validate with timingSafeEqual in callback, delete cookie after use

[2026-07-10] ownerId accepted from client body in strategy-objects POST
  Rule: ownerId always = session.userId — remove from schema, derive server-side

[2026-07-10] WebSocket endpoint had no auth — any client could open a session
  Rule: Validate Origin header against ALLOWED_ORIGINS allowlist AND validateSessionCookie before any WS handshake completes
