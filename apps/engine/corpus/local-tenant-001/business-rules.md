# Business Rules & Policies

## Onboarding Rules

### BR-001: Identity Verification Threshold
Transactions or account types above £10,000 cumulative monthly value require full KYC (passport + selfie liveness). Below this threshold, email + phone verification (KYC-lite) is sufficient. Threshold reviewed quarterly by compliance team.

### BR-002: Re-verification Trigger
Existing customers must re-verify identity if: (a) 24 months have elapsed since last verification, (b) they change their registered address to a new country, or (c) risk score increases by >300 points within 30 days.

### BR-003: Onboarding Abandonment
A session is considered abandoned after 30 minutes of inactivity. Partial data is retained for 7 days for re-entry (regulatory minimum). After 7 days, PII is purged and the session is permanently closed.

### BR-004: Minor Protection
Users declaring age <18 during onboarding are rejected and directed to a guardian-assisted account type. Date of birth must be validated against document scan — mismatch triggers manual review.

## Compliance Rules

### BR-005: GDPR Consent
Marketing consent must be collected as a separate, un-pre-ticked checkbox. Withdrawal of consent must be honoured within 72 hours. Consent records must be auditable for 7 years.

### BR-006: AML Screening
Every applicant screened against PEP (Politically Exposed Persons) and sanctions lists at onboarding and quarterly thereafter. Matches are escalated to the compliance team within 4 business hours.

### BR-007: Data Retention
- KYC documents: 5 years post-account closure (AML regulation)
- Transaction records: 7 years (financial services regulation)
- Audit logs: 10 years
- Abandoned session PII: 7 days
- Marketing data: until consent withdrawn + 30 days

### BR-008: Thin-Context Fallback
When AI-assisted decisions cannot be grounded in verified corpus data, the system must flag the response as thin-context and escalate to a human reviewer. Automated decisions without corpus grounding are not permitted for risk scores >500.

## Product Rules

### BR-009: Step Ordering
Onboarding steps must follow: (1) email verification → (2) phone verification → (3) personal details → (4) document upload → (5) liveness check → (6) risk score → (7) decision. Steps 4–6 may be parallelised on high-end devices.

### BR-010: Retry Limits
Liveness check: max 3 attempts before escalating to manual review. Document upload: max 5 attempts with guidance overlay after attempt 2. Exceeded retry limits trigger a 24-hour cooling-off period.

### BR-011: Decision Communication
Approval decisions communicated within 60 seconds of final verification. Referral (manual review) communicated within 4 business hours. Rejection communicated with reason code (never specific risk detail) and appeal pathway.

### BR-012: Accessibility
All onboarding flows must meet WCAG 2.1 AA. Alternative flows (voice, assisted) must be available for users who cannot complete digital-only verification.
