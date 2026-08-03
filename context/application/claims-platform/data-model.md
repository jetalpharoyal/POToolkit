# Application Context — Claims Platform: Data Model

**Tier:** Application  
**Application:** Claims Platform  
**Last Updated:** 2026-07-10  
**Owner:** David Park (Tech Lead)  
**Confidence:** Medium — manually authored from code review; RE engine will verify in Phase 2  
**Review cadence:** On schema change (tracked via claims-platform-db migrations)

---

## Core entities

### FNOL (First Notification of Loss)

Primary entity for this domain. Source of truth: `claims-core/src/domain/fnol/`.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | System-generated; becomes the case reference |
| `policyId` | UUID | FK to Policy; validated against mainframe |
| `claimantId` | UUID | FK to Claimant |
| `claimType` | Enum | `MOTOR`, `PROPERTY`, `LIABILITY`, `INJURY` |
| `status` | Enum | See lifecycle states below |
| `submittedAt` | Timestamp | null for drafts |
| `acknowledgedAt` | Timestamp | null until acknowledged |
| `channel` | Enum | `WEB`, `PHONE`, `APP`, `BROKER` |
| `fraudScore` | Float? | null until fraud service responds; 0–1 scale |
| `fraudFlag` | Boolean | true if fraudScore > 0.75 OR BR-FNOL-003 applies |
| `assessmentQueueEntryId` | UUID? | null until queued for assessment |
| `expiresAt` | Timestamp | For drafts: submittedAt + 30 days |
| `createdAt` | Timestamp | |
| `updatedAt` | Timestamp | |

**FNOL status enum (FnolStatus):**
```
DRAFT → SUBMITTED → ACKNOWLEDGED → IN_ASSESSMENT
     → ASSESSMENT_COMPLETE → SETTLED → DECLINED → WITHDRAWN
     [proposed] QUEUE_AT_CAPACITY
```

### Claimant

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | |
| `firstName`, `lastName` | String | PII — encrypted at rest |
| `email` | String | PII — encrypted; primary contact channel |
| `phone` | String? | PII — encrypted |
| `dateOfBirth` | Date | PII — used for identity verification |
| `address` | JSONB | PII — structured address |
| `customerId` | UUID? | FK to CRM if existing customer; null for new claimants |

### Policy

Replicated from mainframe (T+1). **Read-only** from claims platform perspective.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | Internal ID (mainframe ref stored separately) |
| `mainframeRef` | String | Mainframe policy number |
| `type` | Enum | `MOTOR`, `PROPERTY`, `LIABILITY`, `TRAVEL` |
| `status` | Enum | `ACTIVE`, `LAPSED`, `CANCELLED`, `EXPIRED` |
| `sumInsured` | Decimal | |
| `inceptionDate` | Date | Used for BR-FNOL-003 (30-day rule) |
| `expiryDate` | Date | |
| `holderId` | UUID | FK to Claimant (policyholder) |

### AssessmentQueueEntry

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | |
| `fnolId` | UUID | FK to FNOL |
| `assignedAssessorId` | UUID? | null until assigned |
| `queueType` | Enum | `GENERAL`, `SPECIALIST`, `FRAUD_REVIEW` |
| `priority` | Enum | `STANDARD`, `URGENT`, `ESCALATED` |
| `createdAt` | Timestamp | |
| `assignedAt` | Timestamp? | |
| `slaDeadline` | Timestamp | createdAt + 2 working days |

---

## Key relationships

```
Policy ──────< FNOL >────── Claimant
                │
                ▼
        AssessmentQueueEntry ──────< Assessor (Agent)
                │
                ▼
         SettlementOffer ──────> Payment
```

---

## Data contracts (APIs)

### POST /fnol/submit (claims-api)

**Request:**
```json
{
  "policyId": "uuid",
  "claimantId": "uuid",
  "claimType": "MOTOR | PROPERTY | LIABILITY | INJURY",
  "incidentDate": "ISO-8601",
  "incidentDescription": "string (max 2000 chars)",
  "channel": "WEB | APP | BROKER"
}
```

**Response (success, 201):**
```json
{
  "fnolId": "uuid",
  "caseReference": "ZU-2026-XXXXXXXX",
  "status": "SUBMITTED",
  "acknowledgementSentAt": "ISO-8601",
  "nextSteps": "string"
}
```

**Response (policy invalid, 422):**
```json
{
  "error": "POLICY_INVALID",
  "message": "The policy could not be verified. Please check your policy number.",
  "retryable": false
}
```

### GET /fnol/{id}/status (claims-api)

Returns current FNOL status, case reference, assigned assessor (if any), and next scheduled contact.

---

## Schema deltas planned in Claims FNOL Automation P2

1. **New FNOL status:** `QUEUE_AT_CAPACITY` — added to `FnolStatus` enum
2. **New FNOL field:** `queueAtCapacityAt` timestamp — records when capacity threshold was hit
3. **New notification event:** `FNOL_QUEUE_CAPACITY_ALERT` — triggers ops lead notification
