# Application Context — Claims Platform: Business Rules

**Tier:** Application  
**Application:** Claims Platform  
**Last Updated:** 2026-07-10  
**Owner:** James Okafor (Claims Operations Lead)  
**Confidence:** Medium — manually extracted; verify with compliance before using in regulated specs  
**Review cadence:** Monthly

---

## FNOL rules

**BR-FNOL-001:** All FNOL submissions must receive a synchronous acknowledgement response within 30 seconds of submission. The acknowledgement must include a unique case reference number.
- Source: FCA ICOBS 8.1.1; Zurich UK Claims Handling Policy v3.2 (2025)
- Verified by: James Okafor, Claims Operations, 2026-06-15

**BR-FNOL-002:** FNOL submissions require a valid, active policy. The policy must be checked against the mainframe before FNOL submission is accepted. If the policy check fails, the submission is rejected with a user-facing error and a case reference is NOT generated.
- Source: Underwriting policy; verified by: David Park, 2026-06-10

**BR-FNOL-003:** Claim types that always require mandatory manual review, regardless of automated triage score:
- Personal injury claims (any value)
- Third-party liability claims over £50,000
- Claims where the policyholder is also the claimant AND a third party is involved (potential fraud indicator)
- Claims on policies less than 30 days old
- Source: Fraud & Financial Crime Policy v2.1; verified by: Compliance team, 2026-05-20

**BR-FNOL-004:** Draft FNOLs expire after 30 days of inactivity. On expiry: the draft is archived (soft-deleted), the claimant receives an email notification, and the draft is NOT automatically converted to a claim.
- Source: Data governance policy; retention period confirmed by DPO

**BR-FNOL-005:** The same claimant may not submit more than 3 FNOLs in a 24-hour period. The 4th submission within 24 hours triggers a fraud review flag and routes to the specialist queue.
- Source: Fraud & Financial Crime Policy v2.1

**BR-FNOL-006:** FNOL data must remain in the EU data region at all times. Processing (including LLM inference) must not route through non-EU infrastructure.
- Source: FCA requirement; Zurich group data residency policy

---

## Assessment queue rules

**BR-ASSESS-001:** Assessment SLA: new cases must be assigned to an assessor within 2 working days of FNOL acknowledgement.
- Source: FCA ICOBS 8 (fair, prompt handling); internal SLA target

**BR-ASSESS-002:** Queue capacity threshold: when pending assessment queue depth exceeds 200 cases, operations lead must be notified within 5 minutes. *(Automated notification not yet implemented — currently manual monitoring.)*
- Source: Operations policy; James Okafor, 2026-06-20

**BR-ASSESS-003:** Injury claims must be assigned to a specialist assessor (not a general assessor). Specialist queue is separate from general assessment queue.
- Source: FCA ICOBS 8; internal specialisation policy

---

## Settlement rules

**BR-SETTLE-001:** Settlements over £25,000 require dual sign-off (assessor + team lead).
- Source: Delegated authority matrix v4 (2025)

**BR-SETTLE-002:** Settlements over £100,000 require Head of Claims sign-off.
- Source: Delegated authority matrix v4 (2025)

**BR-SETTLE-003:** No settlement can be made on a claim where the fraud score is 'HIGH' until the fraud investigation is complete.
- Source: Fraud & Financial Crime Policy v2.1

---

## Notification rules

**BR-NOTIF-001:** Claimants must receive acknowledgement email within 60 seconds of FNOL submission acceptance. The email must include: case reference number, expected next steps, contact details for claims team.
- Source: FCA ICOBS 8.1.1 + Zurich customer commitment

**BR-NOTIF-002:** If no assessment contact has been made within 2 working days, an automated chase email is sent to the assigned assessor. If no contact within 3 working days, the case is escalated to team lead.
- Source: Internal SLA management process

---

## Data handling rules

**BR-DATA-001:** Claims data retention: 7 years from settlement date, or 7 years from policy expiry (whichever is later). Applies to all claim records including FNOL submissions.
- Source: FCA ICOBS 9; Limitation Act 1980

**BR-DATA-002:** Health data (injury descriptions, medical reports) is special category data under UK GDPR. Access is restricted to: the claimant, assigned assessor, team lead, compliance. Audit log required for every access.
- Source: UK GDPR Art. 9; DPA 2018

---

## Gaps / unverified rules (logged as assumptions in specs)

- Queue capacity threshold of 200 — confirmed by James Okafor verbally; not yet in a documented policy. Treat as assumption in specs until written policy exists.
- Fraud score delivery SLA (30 minutes) — estimated; actual SLA not formally documented with the fraud team.
- Mobile FNOL session timeout — currently believed to be "no timeout, but claimants must complete in one session." Not formally documented.
