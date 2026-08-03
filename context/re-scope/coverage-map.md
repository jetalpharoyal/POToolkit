# RE Coverage Map

**Status:** Interim — manually authored proxy (Phase 2 will generate this automatically)  
**Last Updated:** 2026-07-10  
**Confidence:** Medium (based on codebase review; not yet machine-verified)

This file maps what the RE engine WILL cover once enrolled, and what Crucible can and cannot answer from the corpus today (using interim MD files as proxy).

---

## What Crucible can answer today (from MD proxy corpus)

These questions can be grounded from the files in `context/application/claims-platform/`:

| Question type | Source file | Confidence |
|---|---|---|
| What is the FNOL entity structure? | `data-model.md` | Medium |
| What are the FNOL status transitions? | `business-rules.md` | Medium |
| What business rules govern FNOL completion? | `business-rules.md` | Medium |
| What APIs does the claims platform expose? | `api-contracts.md` | Medium |
| What are the core data entities? | `data-model.md` | Medium |
| What did prior specs in this domain decide? | `prior-specs.md` | Medium |
| What is the strategic context for claims work? | `enterprise/strategic-objectives.md` | High |
| What tech stack is approved? | `enterprise/tech-landscape.md` | High |

---

## What Crucible cannot answer today (thin-context fallback)

These will require thin-context fallback ("I don't have this indexed — here is what industry patterns suggest"):

| Question type | Why unavailable | Phase 2 answer |
|---|---|---|
| Exact function signatures and call graphs | RE L1 not built | L1 graph from typescript-language-server |
| Test-derived business rules with confidence scores | RE L2 not built | L2 evidential overlay from test suite harvest |
| Runtime behaviour (actual transaction volumes, performance) | OTel integration not built | RE L2 dynamic invariants from OTel |
| Exact schema constraints and enum values | DB not enrolled | `claims-platform-db` L1 graph |
| Git history intent ("why was this written?") | RE L2 not built | Git commit + ticket harvest |
| Code duplicates and reinvention risks | RE graph not built | L1 duplicate detection |

---

## Coverage gaps to document manually (short-term actions)

These are high-value for Crucible grounded assists and can be authored now:

- [ ] FNOL status enum values — add to `data-model.md`
- [ ] Queue capacity configuration — add to `business-rules.md`
- [ ] Notification SLA timings — add to `api-contracts.md`
- [ ] Fraud scoring rules threshold — add to `business-rules.md` (ask James Okafor)
- [ ] Regulatory retention periods for claims data — add to `enterprise/data-governance.md`
