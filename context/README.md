# Crucible Context Library — Interim Corpus

**Status:** Manual MD files (interim) · Keel Knowledge Fabric (Phase 2 — not yet built)  
**Last reviewed:** 2026-07-10  
**Owner:** Sean Lew

---

## What this is

Until the Keel Knowledge Fabric (RE graph + 4-tier governed context library) is built, these MD files serve as Crucible's corpus. They are the source of grounded assists during elicitation sessions.

When a PO asks "what is our current claims journey?" or "what does the policy entity look like?", Crucible reads these files to produce cited, provenance-tagged answers — rather than hallucinating or falling back to generic industry patterns.

These files **are not code**. They are curated, human-authored scope documents. They should be maintained like living documentation: updated when systems change, reviewed at least quarterly, and explicitly marked stale when they are out of date.

## Structure

```
context/
  README.md                          ← this file
  re-scope/
    README.md                        ← RE scope configuration and status
    enrolled-repos.md                ← Repositories enrolled (or planned)
    coverage-map.md                  ← What is indexed vs pending vs out-of-scope
  enterprise/
    strategic-objectives.md          ← Portfolio strategy, OKRs, guardrails
    tech-landscape.md                ← Approved stack, platforms, services
    data-governance.md               ← Data policies, residency, retention rules
  application/
    claims-platform/
      system-overview.md             ← What the claims platform is and does
      business-rules.md              ← Known business rules (extracted or authored)
      data-model.md                  ← Core entities, relationships, sources of truth
      api-contracts.md               ← Key API surfaces and contracts
      prior-specs.md                 ← Index of prior specs and their outcomes
```

## Tiers (maps to Keel 4-tier context library)

| Tier | Scope | Owners | Review cadence |
|---|---|---|---|
| **Enterprise** | Org-wide truths: strategy, approved tech, data governance | CTO, CPO, Data Lead | Quarterly |
| **Application** | System-specific facts: business rules, data model, APIs | Application owner / Tech lead | Monthly or on change |
| **Project** | Delivery-initiative context (added inline per spec) | PO / BA | Per spec |
| **Team** | Squad conventions (added inline) | Tech lead | Per squad |

## Freshness and trust

Each file carries a `Last Updated` and `Confidence` header. Crucible will:
- Cite the file name and `Last Updated` date on every grounded assist drawn from it
- Downgrade confidence if `Last Updated` is >60 days ago
- Show explicit thin-context fallback if a question cannot be answered from any file

## Phase 2 migration path

When the Keel Knowledge Fabric is available:
1. These MD files become seed content for the governed context library
2. The RE engine supplements them with deterministic facts from enrolled repos
3. Freshness tracking becomes automated (commit-driven, not manual)
4. Certification workflow replaces the manual review cadence
