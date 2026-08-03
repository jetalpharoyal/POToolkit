# Design-Partner Onboarding Runbook

**Crucible v0.1 · Phase 0 Pilots**  
**Owner:** Sean Lew, Founder  
**Last Updated:** 2026-07-10

---

## Prerequisites (complete before day of onboarding)

- [ ] Design-partner NDA and pilot agreement signed
- [ ] ZDR agreement with Anthropic executed (2–4 weeks — start at contract signature)
- [ ] WorkOS: IdP metadata received (SAML XML or OIDC endpoint)
- [ ] Design-partner IT contact confirmed for SSO troubleshooting
- [ ] AWS S3 bucket `crucible-corpus-{tenantId}` pre-created in eu-west-1
- [ ] Neon Postgres: DATABASE_URL accessible from Vercel and Fly.io

---

## Step 1: Provision tenant (15 min)

```bash
npx tsx scripts/onboard-tenant.ts \
  --name "Zurich Insurance UK" \
  --domain zurich.com \
  --plan enterprise \
  --playbook insurance
```

Capture: tenantId, schema name, WorkOS org ID.

**Check:** `SELECT id, name, status FROM tenants WHERE domain = 'zurich.com';` → one active row.

---

## Step 2: Configure SSO (30 min)

1. WorkOS dashboard → Organizations → {org ID} → Add SAML connection
2. Test: `https://app.crucible.ai/api/auth/login` → should redirect to partner IdP
3. Confirm callback lands on `/dashboard`

**Check:** Login with a test user from the partner domain succeeds.  
**Rollback:** Disable SAML connection in WorkOS — no data at risk.

---

## Step 3: Enable ZDR (2 min — after Anthropic contract only)

```sql
UPDATE tenants SET zdr_agreement = true, zdr_agreed_at = NOW() WHERE domain = 'zurich.com';
```

**Check:** No 503 ZDR error on a test challenge request.  
**Warning:** Do NOT set before Anthropic ZDR contract is executed.

---

## Step 4: Upload corpus (45 min)

```bash
aws s3 sync ./context/ s3://crucible-corpus-{tenantId}/ \
  --region eu-west-1 --exclude "*.docx" --exclude "*.pdf"
```

Minimum corpus for a useful pilot:
- `enterprise/strategic-objectives.md`
- `enterprise/tech-landscape.md`
- `application/{domain}/system-overview.md`
- `application/{domain}/business-rules.md`

**Check:**
```bash
curl -H "Authorization: Bearer {admin-key}" https://api.crucible.ai/api/admin/grounding-report
```
Target: `coverageScore >= 60`, `readyForPilot: true`.

---

## Step 5: Strategy object hierarchy (20 min)

In the Crucible UI (Strategy Objects screen):
1. Enterprise-level strategy object
2. Portfolio-level objects per business division
3. Product-level objects per product in scope
4. Domain-level objects per domain the pilot POs will author against

**Check:** Portfolio Map shows full hierarchy. No domain nodes missing OKRs.

---

## Step 6: Cohort enablement (90 min)

| Time | Topic |
|---|---|
| 15 min | What Crucible is — spec quality narrative, agentic delivery context |
| 15 min | Dashboard walkthrough — strategy objects, "you are here" hierarchy |
| 20 min | Live demo: idea → Foundation Input → challenges → grounded assist |
| 15 min | Session mechanics: assumptions, SME packs, deferral |
| 10 min | Week 2–3 trough — naming it and how to get through it |
| 15 min | Q&A + first spec started live |

**Check:** Every pilot PO has started a spec session before the call ends.

---

## Week 1 daily monitoring

```sql
-- Session activity (are POs using it?)
SELECT COUNT(*), status FROM elicitation_sessions
WHERE created_at > NOW() - INTERVAL '24 hours' GROUP BY status;

-- Assumption debt (are deferrals accumulating?)
SELECT COUNT(*) FROM assumptions
WHERE status = 'open' AND expires_at < NOW() + INTERVAL '7 days';

-- Challenge response rate (are challenges landing well?)
SELECT ROUND(COUNT(*) FILTER (WHERE response IS NOT NULL) * 100.0 / COUNT(*), 1) AS pct_answered
FROM challenge_ledger WHERE created_at > NOW() - INTERVAL '7 days';
```

**Kill/fix thresholds:**
- Response rate < 30% → review challenge intensity / Foundation Input quality
- Assumption debt > 10 open with no owner → run an assumption triage session
- ZDR blocks > 0 → Anthropic agreement not in place; pause LLM features immediately

---

## Escalation contacts

| Issue | Contact | Escalation |
|---|---|---|
| SSO / auth | Design partner IT | WorkOS support |
| Corpus / grounding | Sean Lew (founder) | Re-upload context library |
| LLM latency > 5s | Anthropic status page | Degrade to static playbook challenges |
| Neon DB | Neon status page | Fly.io → Neon pooler connection |
| Data residency | Partner DPO | Audit log review; eu-west-1 confirmed |

---

## Rollback plan

```sql
-- Pause LLM immediately (ZDR flag)
UPDATE tenants SET zdr_agreement = false WHERE domain = '...';

-- Suspend all access
UPDATE tenants SET status = 'suspended' WHERE domain = '...';
```

Data export: `GET /api/admin/soc2-evidence` exports all audit events.

**Data is never deleted on suspension.** Full deletion requires a formal erasure request per data governance policy.
