# Reverse Engineering Scope — Configuration & Status

**Tier:** RE Engine (Keel Phase 2 component)  
**Status:** Not yet built — this file defines the intended scope  
**Last Updated:** 2026-07-10  
**Owner:** Sean Lew

---

## What the RE Engine will do (Phase 2)

The Keel RE Engine produces two layers:

**Layer 1 — Deterministic facts** (AST + LSP + Tree-sitter → Neo4j graph)
- Every file, module, class, function, endpoint, and data entity — with exact relationships
- Zero hallucination: code structure facts are parsed, not inferred
- Updated on every commit via GitHub webhook

**Layer 2 — Evidential semantic overlay** (harvested intent, back-translation verified)
- Business rules inferred from: test names/assertions, git commit messages, schema constraints, named constants, user-facing error strings
- Every inferred rule verified by running it against the actual code
- Confidence-tagged: `inferred-low` → `corroborated` → `certified`

In Crucible elicitation, these layers power grounded assists: "Your current FNOL entity has a `status` field with values: `draft`, `submitted`, `acknowledged`, `in-assessment` — based on the `FnolStatus` enum in claims-core/src/domain/fnol.ts (L1, certified)."

## Interim model (now)

Until Phase 2, the RE scope is approximated by:
1. `enrolled-repos.md` — which repos WILL be enrolled and their language/framework
2. `coverage-map.md` — what would be indexed and what is explicitly out of scope
3. Human-authored facts in `context/application/*/` files acting as L1 proxies

These files let Crucible produce thin-context grounded assists with explicit provenance ("from context library, manually authored 2026-07-10, review by [owner]") rather than claiming to have indexed code it has not.

## Planned language coverage

| Language | LSP | Phase | Status |
|---|---|---|---|
| TypeScript / JavaScript | typescript-language-server (Microsoft) | Phase 2 | Planned |
| Python | pyright (Microsoft) | Phase 2 | Planned |
| Java | Eclipse JDT Language Server | Phase 3 | Deferred |
| C# / .NET | Roslyn | Phase 3 | Deferred |

## Planned repo enrollment (Zurich Insurance pilot)

See `enrolled-repos.md` for full list. Target at Phase 2 launch: 3–5 repos covering the claims platform core.
