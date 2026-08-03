# Application Context — Claims Platform: Prior Specs Index

**Tier:** Application  
**Last Updated:** 2026-07-10  
**Owner:** Sarah Chen  
**Confidence:** High  
**Review cadence:** Updated when specs are published or superseded

---

## Published specs (active)

| Spec | Version | Published | Key decisions | Status |
|---|---|---|---|---|
| Reserve Calculation Engine v2 | v1.0 | 2026-07-08 | Automated reserve calculation using actuarial tables; dual sign-off for reserves >£25K; 9 ACs | Active — in delivery |
| FNOL Triage Automation | v2.1 | 2026-06-30 | ML-based triage scoring; specialist routing rules; fraud flag thresholds; 14 ACs | Active — in delivery |
| Customer Notification Engine | v1.2 | 2026-06-15 | Unified notification service across email/SMS; template versioning; retry logic; 8 ACs | Active — live |

## In-flight specs

| Spec | Phase | Strategy object | Author |
|---|---|---|---|
| Claims FNOL Automation — Phase 2 | Journey | SO-001 | Sarah Chen |
| Agent Reallocation Engine | Data Model | SO-002 | David Park |
| Customer Portal v3 | Process | SO-003 | Sarah Chen |

## Key prior decisions (relevant to active specs)

**DEC-001 (from FNOL Triage v2.1):** Fraud scoring is asynchronous — acknowledgement does not wait for fraud score. Rationale: fraud scoring SLA (30 min) would violate FNOL acknowledgement SLA (30 sec). Decision: acknowledge immediately, escalate post-acknowledgement if fraud flag arrives.

**DEC-002 (from FNOL Triage v2.1):** Specialist queue is separate from general queue. Injury and third-party liability claims never enter the general queue. This was a compliance requirement (FCA ICOBS 8).

**DEC-003 (from Customer Notification Engine v1.2):** All notification delivery goes through the `notification-engine` platform service. Direct SendGrid/Twilio integration is not permitted in new specs. Rationale: centralised retry logic, rate limiting, and audit trail.

**DEC-004 (from Reserve Calculation Engine v2):** Settlement amounts over £25K require dual sign-off in the system — this is enforced at the API layer, not just the UI. Any spec that touches settlement must account for this gate.

## Deprecated / superseded specs

| Spec | Superseded by | Reason |
|---|---|---|
| FNOL Triage Automation v1.0 | v2.1 | ML model upgrade; fraud flag thresholds revised |
| Claims Notification Legacy | Customer Notification Engine v1.2 | Migrated to platform service |
