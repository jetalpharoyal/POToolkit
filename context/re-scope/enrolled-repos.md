# Enrolled Repositories

**Status:** Planned (Phase 2) — not yet enrolled  
**Last Updated:** 2026-07-10  
**Owner:** David Park (Platform Lead)

Repositories planned for RE engine enrollment at Phase 2 launch. Listed in priority order — enroll highest-value repos first to maximise grounded assist coverage during the pilot.

---

## Tier 1 — Enroll at Phase 2 launch

| Repo | Language | Purpose | Lines of code (est.) | Connectors |
|---|---|---|---|---|
| `claims-core` | TypeScript | Core claims domain — FNOL, assessment, settlement entities and business logic | ~45K | GitHub webhook |
| `claims-api` | TypeScript | REST/GraphQL API layer exposing claims-core to consumers | ~18K | GitHub webhook |
| `claims-platform-db` | SQL (Postgres migrations) | Schema history, constraints, named constants | ~8K | GitHub webhook |

**Expected L1 graph:** ~4,500 nodes (files, classes, functions, endpoints, entities), ~12,000 edges.

**Expected L2 harvest signals:**
- `claims-core` test suite: ~340 test files with named scenarios → highest-value intent signal
- Git history: 18 months of commits, many linked to Jira tickets with business context
- Schema constraints: 47 NOT NULL constraints, 12 CHECK constraints, 8 named enums → business invariants
- Error strings: ~120 user-facing strings, many state business rules verbatim

---

## Tier 2 — Enroll in first month post-launch

| Repo | Language | Purpose |
|---|---|---|
| `customer-portal-api` | TypeScript | Customer-facing FNOL submission API; integration point for this spec |
| `notification-engine` | Python | Email/SMS notification service; relevant for acknowledgement flows |

---

## Tier 3 — Deferred (language not yet supported)

| Repo | Language | Reason deferred |
|---|---|---|
| `legacy-claims-mainframe` | COBOL | Language support not planned until Phase 4 |
| `underwriting-core` | Java | Java support Phase 3 |
| `reporting-platform` | C# | C# support Phase 3 |

---

## Exclusions (explicitly out of RE scope)

- `hr-systems` — irrelevant to delivery context
- `finance-ledger` — separate domain; enrollment to be assessed separately
- Any repo containing PII outside the claims domain — data governance review required first
- Vendor / third-party repos (no read access or no business value in RE)

---

## Enrollment prerequisites checklist (per repo)

Before a repo is enrolled:
- [ ] Repository owner has approved read access for RE engine service account
- [ ] `.gitignore` confirmed to exclude secrets (RE engine scans for secrets at ingestion — any found are quarantined, not embedded)
- [ ] Language in Tier 1 supported list (TypeScript/JavaScript/Python for Phase 2)
- [ ] Webhook configured: `POST /re/ingest/{repoId}` on push to main/master
- [ ] Data residency: repo hosted in EU region (Zurich pilot requirement)
