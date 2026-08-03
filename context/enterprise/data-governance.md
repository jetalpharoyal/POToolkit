# Enterprise Context — Data Governance

**Tier:** Enterprise  
**Last Updated:** 2026-07-10  
**Owner:** Legal & Compliance (Helen Foster, DPO)  
**Confidence:** High  
**Review cadence:** Quarterly or on regulatory change

---

## Data residency

All customer data — including claims data, personal data, and policy data — must be stored and processed within the EU (AWS EU-WEST-1, Ireland). This is a contractual requirement with Lloyd's of London and a regulatory requirement under UK GDPR Article 46.

Exceptions require written sign-off from the DPO and CISO. No exceptions for production data.

---

## Retention periods

| Data type | Retention period | Legal basis | Deletion method |
|---|---|---|---|
| Claims data (all types) | 7 years from settlement | FCA ICOBS 9; Limitation Act 1980 | Soft-delete → hard-delete after legal hold check |
| FNOL submissions | 7 years | FCA ICOBS 9 | As above |
| Customer personal data | Lifetime of policy + 7 years | FCA requirement | Right-to-erasure subject to legal hold |
| Agent interaction logs | 3 years | FCA SYSC 10; MiFID II analogue | Hard-delete |
| Audit logs | 7 years minimum | FCA SYSC | Immutable; no deletion without DPO approval |
| Platform telemetry (aggregate, de-identified) | Indefinite | Legitimate interest | N/A |

---

## Key regulatory obligations

**FCA ICOBS** (Insurance: Conduct of Business Sourcebook)
- All claims handling must be fair, prompt, and transparent
- Claimants must be kept informed of progress at defined intervals
- Any automation in claims handling must be explainable and auditable

**UK GDPR / Data Protection Act 2018**
- Lawful basis for claims data processing: contract performance + legal obligation
- Right to erasure: must be fulfilled within 30 days, subject to legal hold
- Data minimisation: collect only what is necessary for the claims process
- Privacy by design: all new features must include a DPIA if they introduce new personal data processing

**FCA SYSC** (Senior Management Arrangements, Systems and Controls)
- Audit trails for all key decisions in the claims process
- Personal accountability: senior manager must be named for each material process

---

## PII classification

| Category | Examples | Handling |
|---|---|---|
| Personal identifiers | Name, address, date of birth, NI number | Encrypted at rest (AES-256); access logged |
| Financial data | Bank account details, payment amounts | PCI-DSS scope; additional access controls |
| Health data | Injury descriptions, medical reports | Special category data; separate consent required; restricted access |
| Vehicle data | Registration, VIN, MOT history | Linked to claimant; handle as personal data |
| Communication records | Call recordings, chat transcripts, emails | Retain 3 years; access restricted to compliance |

---

## What specs must include

Any spec that touches claims data, customer data, or agent workflows **must** include in L3 (Business Process & Rules):
- Explicit data retention period for any new data collected
- Lawful basis for processing any new personal data
- Audit logging requirement for any access to PII
- DPIA flag if new category of personal data processing is introduced

Crucible will challenge any spec that is silent on these points if the domain is insurance claims.
