# Application Context — Claims Platform: System Overview

**Tier:** Application  
**Application:** Claims Platform  
**Last Updated:** 2026-07-10  
**Owner:** David Park (Tech Lead, Claims Platform)  
**Confidence:** High  
**Review cadence:** Monthly or on significant architecture change

---

## What this system does

The Claims Platform handles the full lifecycle of insurance claims at Zurich Insurance UK — from first notification of loss (FNOL) through assessment, settlement, and closure. It serves motor, property, and liability claims across B2C (customer-direct) and B2B (broker) channels.

**Daily volumes (approximate):**
- FNOL submissions: 800–1,200/day (peak ~2,000 after severe weather events)
- Active claims in assessment: ~14,000
- Settlements processed: 300–500/day
- Agent sessions: ~180 concurrent peak

---

## Architecture overview

```
Customer / Broker
      │
      ▼
customer-portal-api (Next.js/Fastify, REST)
      │
      ▼
claims-api (TypeScript/Fastify, REST + GraphQL BFF)
      │
      ├──► claims-core (TypeScript — domain logic)
      │         │
      │         ├──► claims-platform-db (PostgreSQL)
      │         ├──► document-store (S3 via platform service)
      │         └──► audit-logger (platform service)
      │
      ├──► notification-engine (platform service)
      │
      └──► legacy-mainframe (COBOL via MQ bridge — read-only for policy lookup)
```

**Key facts:**
- `claims-core` owns all domain logic and is the source of truth for claim state
- `claims-api` is the only authorised consumer of `claims-core` — no direct DB access from outside
- The legacy mainframe is **read-only** from the platform's perspective; policy data is replicated nightly to `claims-platform-db`
- All async work (notifications, document processing, audit events) goes through SQS queues

---

## Claim lifecycle states

```
FNOL_DRAFT → FNOL_SUBMITTED → FNOL_ACKNOWLEDGED → IN_ASSESSMENT
    → ASSESSMENT_COMPLETE → SETTLEMENT_OFFERED → SETTLED / DECLINED / WITHDRAWN
```

**Current FNOL-specific states:**
- `FNOL_DRAFT` — partially completed, not yet submitted
- `FNOL_SUBMITTED` — all required fields complete, submitted by claimant
- `FNOL_ACKNOWLEDGED` — acknowledgement sent, case reference assigned, assessment queue entry created
- `FNOL_QUEUE_AT_CAPACITY` — *(proposed in Claims FNOL Automation P2)* — submitted but assessment queue full

**FNOL draft expiry:** 30 days of inactivity → auto-archived with claimant notification.

---

## Key integrations

| Integration | Direction | Purpose | SLA |
|---|---|---|---|
| Legacy mainframe | Inbound (read) | Policy lookup — valid policy, cover type, sum insured | <2s p95 |
| SendGrid (via notification-engine) | Outbound | Email acknowledgements, status updates | Best-effort |
| Twilio (via notification-engine) | Outbound | SMS notifications | Best-effort |
| Fraud scoring service | Outbound (async) | ML-based fraud risk score; result async | <30min |
| Lloyds of London bordereaux | Outbound (batch) | Monthly claims data export | Nightly batch |

---

## Known constraints and limitations

1. **Mainframe dependency:** Policy validity checks must pass before FNOL can be submitted. Mainframe downtime windows are Sundays 02:00–04:00 BST. FNOL submissions during this window fail with a user-facing error.

2. **Assessment queue capacity:** The assessment team currently handles ~200 new cases/day. Queue depth above 200 pending cases creates SLA risk for assessment. There is no automated handling of queue-at-capacity — this is a known gap (addressed in Claims FNOL Automation P2).

3. **No draft resumption on mobile:** The current customer portal does not support mid-session save for FNOL forms on mobile. Claimants must complete in one session. This is a known CX pain point.

4. **Fraud scoring is async:** Claims do not wait for fraud score before acknowledgement. Fraud-flagged claims are escalated post-acknowledgement. Agents see a fraud flag on the case when the score arrives.

5. **Mainframe policy data is T+1:** Policy data in `claims-platform-db` is replicated from mainframe nightly. Intraday policy changes (mid-day renewals, same-day cancellations) may not be reflected until next morning.
