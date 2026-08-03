# Enterprise Context — Strategic Objectives

**Tier:** Enterprise  
**Last Updated:** 2026-07-10  
**Owner:** Sarah Chen (Head of Product, Claims Platform)  
**Confidence:** High  
**Review cadence:** Quarterly

---

## Active Strategy Objects (2026)

### SO-001: Reduce claims processing cycle by 40%
- **Objective:** Reduce end-to-end claims cycle time from 13.4 days to ≤8 days by Q4 2026
- **Sponsors:** CTO (James Whitfield), COO (Maria Santos)
- **Success metrics:**
  - Claims cycle time: ≤8 days (baseline 13.4 days)
  - First-call resolution: ≥72% (baseline 61%)
  - Automation rate: ≥60% (baseline 22%)
- **Guardrails:** No changes to regulatory sign-off steps | Capital spend ≤£2M | No mandatory overtime
- **Valid until:** December 2026
- **Linked specs:** Claims FNOL Automation P2, FNOL Triage Automation, Reserve Calculation Engine

### SO-002: Improve agent productivity by 25%
- **Objective:** Increase claims agents' handled volume by 25% without increasing headcount
- **Sponsors:** COO (Maria Santos)
- **Success metrics:**
  - Calls handled per agent per day: +25% (baseline 42 calls/day)
  - Average handling time: -15% (baseline 8.4 min)
  - Quality score: ≥85% (baseline 87%)
- **Guardrails:** Maintain quality scores | No automated handling of complex or litigated claims
- **Valid until:** September 2026
- **Linked specs:** Agent Reallocation Engine

### SO-003: NPS improvement — Customer Portal
- **Objective:** Improve NPS by 15 points through digital self-service
- **Sponsors:** CPO (Helen Park)
- **Success metrics:**
  - NPS: +15 points (baseline 34)
  - Portal self-service rate: ≥40% (baseline 18%)
- **Valid until:** March 2027
- **Linked specs:** Customer Portal v3

---

## Portfolio guardrails (apply to all specs)

These guardrails apply across all specs unless explicitly overridden by the relevant strategy sponsor:

1. **Regulatory compliance is non-negotiable.** Any spec touching claims handling, policy administration, or customer data must maintain compliance with FCA ICOBS and the UK Data Protection Act 2018.
2. **Data residency: EU only.** All customer data and processing must remain within the EU data region. No exceptions without CISO sign-off.
3. **No individual performance surveillance.** Platform telemetry must not be surfaced as individual agent or PO performance scoring without explicit HR and legal sign-off.
4. **Agent-facing changes require change management.** Any change to agent workflows must include a change management plan approved by the COO.
5. **Third-party integrations require security review.** Any new third-party integration must pass InfoSec review before production deployment.
