#!/usr/bin/env tsx
/**
 * Full data seed — Northgate Insurance Group (motor, home, SME commercial).
 * Seeds the tenant pointed at by CRUCIBLE_DEV_SESSION so the running app at
 * localhost:3000 shows a complete insurance demo dataset on next page load.
 *
 * Usage: DATABASE_URL=... tsx packages/db/src/seedInsurance.ts [tenantId]
 * Default tenantId: project-001 (the tenant used by the current dev session).
 */
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { getTenantDb, globalDb } from './tenantDb.js';
import { tenants } from './schema/global.js';
import { portfolioNodes, keyResults, guardrails } from './schema/tenant/strategy.js';
import {
  specs, foundationInputs, foundationDimensions,
  elicitationSessions, assumptions, challengeLedger,
} from './schema/tenant/spec.js';
import { specVersions, specLayers, redTeamFindings } from './schema/tenant/artifact.js';
import {
  signOffWorkflows, signOffApprovals, approvalCertificates,
  smePacks, smeQuestions,
} from './schema/tenant/collaboration.js';
import { teams, teamMembers, modules, specModuleAssignments } from './schema/tenant/teams.js';
import { changePackages, changePackageLayers } from './schema/tenant/changePackages.js';
import { challenges } from './schema/tenant/challenges.js';
import { corpusFiles, baselineItems } from './schema/tenant/corpus.js';
import { users } from './schema/tenant/identity.js';

const TENANT_ID = process.argv[2] ?? 'project-001';

// Reuses the existing admin user created by createTenant.ts / onboard-tenant.ts
// for this tenant, so seeded specs/nodes show up as "mine" under the active
// CRUCIBLE_DEV_SESSION without needing a new session.
const ADMIN_USER = 'user-44fdc4f5-eacc-42cd-9454-3d490fb6ed5e';
const USER_ID2 = 'ins-user-002'; // Claims
const USER_ID3 = 'ins-user-003'; // Underwriting & Pricing
const USER_ID4 = 'ins-user-004'; // SME Commercial

const NOW = new Date('2026-07-20T09:00:00Z');
const VALID_UNTIL = new Date('2027-06-30T00:00:00Z');
const BASELINE_MEASURED = new Date('2026-07-10T00:00:00Z');

// Portfolio node IDs
const ENT = 'ins-ent-001';
const PORT = 'ins-port-001';
const PROD_PERSONAL = 'ins-prod-personal-001';
const PROD_COMMERCIAL = 'ins-prod-commercial-001';
const DOM_CLAIMS = 'ins-dom-claims-001';
const DOM_UW = 'ins-dom-uw-001';
const DOM_RENEW = 'ins-dom-renewals-001';
const DOM_SME = 'ins-dom-sme-uw-001';
const DOM_FRAUD = 'ins-dom-fraud-001';

// Spec IDs
const SPEC_FNOL = 'ins-spec-fnol-001';
const SPEC_UW = 'ins-spec-uw-001';
const SPEC_SME = 'ins-spec-sme-001';

// Team / module IDs
const TEAM_CLAIMS = 'ins-team-claims-001';
const TEAM_UW = 'ins-team-uw-001';
const TEAM_SME = 'ins-team-sme-001';
const TEAM_FRAUD = 'ins-team-fraud-001';
const MOD_FNOL = 'ins-mod-fnol-001';
const MOD_CLAIMS_OPS = 'ins-mod-claimsops-001';
const MOD_PRICING = 'ins-mod-pricing-001';
const MOD_QUOTE_BIND = 'ins-mod-quotebind-001';
const MOD_BROKER = 'ins-mod-broker-001';

// Other IDs
const FI_FNOL = 'ins-fi-fnol-001';
const FI_UW = 'ins-fi-uw-001';
const FI_SME = 'ins-fi-sme-001';
const SESS_FNOL = 'ins-sess-fnol-001';
const SESS_UW = 'ins-sess-uw-001';
const SESS_SME = 'ins-sess-sme-001';
const SV_UW = 'ins-sv-uw-001';
const SV_SME = 'ins-sv-sme-001';
const SOW_SME = 'ins-sow-sme-001';
const CERT_SME = 'ins-cert-sme-001';
const PACK_FNOL = 'ins-pack-fnol-001';

function wc(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function computeHash(contents: string[]): string {
  return createHash('sha256').update(contents.join('\0')).digest('hex');
}

type Pillar = 'desirability' | 'viability' | 'feasibility' | 'strategic_fit' | 'regulatory';

const DIMS: { label: string; pillar: Pillar; mandatory: boolean }[] = [
  { label: 'Outcome / Purpose',        pillar: 'desirability',   mandatory: true  },
  { label: 'Friction / Problem',       pillar: 'desirability',   mandatory: true  },
  { label: 'Why Now',                  pillar: 'strategic_fit',  mandatory: false },
  { label: 'Alternatives Considered',  pillar: 'viability',      mandatory: false },
  { label: 'Business Case',            pillar: 'viability',      mandatory: true  },
  { label: 'Rollout Scope',            pillar: 'feasibility',    mandatory: false },
  { label: 'Solution Scope',           pillar: 'feasibility',    mandatory: false },
  { label: 'Strategic Alignment',      pillar: 'strategic_fit',  mandatory: false },
  { label: 'Regulatory Obligations',   pillar: 'regulatory',     mandatory: true  },
];

function dim(prefix: string, fiId: string, idx: number, content: string, conf: number, ts: Date) {
  const d = DIMS[idx]!;
  return {
    id: `${prefix}-${idx}`,
    foundationInputId: fiId,
    dimensionIndex: idx,
    label: d.label,
    pillar: d.pillar,
    content,
    wordCount: wc(content),
    confidencePct: conf,
    isNonDeferrable: d.mandatory,
    createdAt: ts,
    updatedAt: ts,
  };
}

async function main(): Promise<void> {
  console.log(`Seeding Northgate Insurance Group data into tenant: ${TENANT_ID}`);
  const db = getTenantDb(TENANT_ID);

  // ── 1. Clear existing tenant data (preserve users, auditLog) ─────────────
  await db.delete(corpusFiles);
  await db.delete(baselineItems);
  await db.delete(changePackageLayers);
  await db.delete(changePackages);
  await db.delete(specModuleAssignments);
  await db.delete(modules);
  await db.delete(teamMembers);
  await db.delete(teams);
  await db.delete(smeQuestions);
  await db.delete(smePacks);
  await db.delete(approvalCertificates);
  await db.delete(signOffApprovals);
  await db.delete(signOffWorkflows);
  await db.delete(redTeamFindings);
  await db.delete(specLayers);
  await db.delete(specVersions);
  await db.delete(challenges);
  await db.delete(challengeLedger);
  await db.delete(assumptions);
  await db.delete(elicitationSessions);
  await db.delete(foundationDimensions);
  await db.delete(foundationInputs);
  await db.delete(specs);
  await db.delete(guardrails);
  await db.delete(keyResults);
  await db.delete(portfolioNodes);

  // ── 2. Update tenant record ────────────────────────────────────────────
  await globalDb
    .update(tenants)
    .set({
      name: 'Northgate Insurance Group',
      domain: 'northgateinsurance.co.uk',
      plan: 'enterprise',
      activePlaybook: 'insurance',
      zdrAgreement: true,
      zdrAgreedAt: NOW,
      updatedAt: NOW,
    })
    .where(eq(tenants.id, TENANT_ID));

  // ── 3. Users (admin already exists — upsert additional team members) ────
  await db.insert(users).values([
    { id: 'ins-usr-002', workosUserId: USER_ID2, email: 'fiona.ahern@northgateinsurance.co.uk', name: 'Fiona Ahern',   role: 'author', status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: 'ins-usr-003', workosUserId: USER_ID3, email: 'marcus.webb@northgateinsurance.co.uk',  name: 'Marcus Webb',  role: 'author', status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: 'ins-usr-004', workosUserId: USER_ID4, email: 'priti.nkemelu@northgateinsurance.co.uk', name: 'Priti Nkemelu', role: 'author', status: 'active', createdAt: NOW, updatedAt: NOW },
  ]).onConflictDoNothing();

  // ── 4. Portfolio nodes ────────────────────────────────────────────────
  await db.insert(portfolioNodes).values([
    {
      id: ENT, name: 'Northgate Insurance Group', level: 'enterprise', parentNodeId: null,
      objectiveText: 'Become the UK\'s most trusted digital-first general insurer — Claims NPS ≥ 65, Combined Operating Ratio ≤ 93%, digital self-service adoption ≥ 70% by December 2026.',
      ownerId: ADMIN_USER, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'insurance', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: PORT, name: 'Digital Claims & Policy Platform', level: 'portfolio', parentNodeId: ENT,
      objectiveText: 'Deliver a digital-first claims and policy servicing platform achieving 99.9%+ availability and lifting straight-through-processing claims rate to 55%+ by Q4 2026.',
      ownerId: ADMIN_USER, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'insurance', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: PROD_PERSONAL, name: 'Personal Lines', level: 'product', parentNodeId: PORT,
      objectiveText: 'Grow motor and home new-business conversion to 34% and lift renewal retention to 82% through faster claims handling and fairer risk pricing by Q3 2026.',
      ownerId: ADMIN_USER, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'insurance', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: PROD_COMMERCIAL, name: 'Commercial & SME Lines', level: 'product', parentNodeId: PORT,
      objectiveText: 'Reduce SME quote-to-bind cycle time to under 2 days and grow commercial GWP 18% YoY by Q4 2026 through digital-first underwriting.',
      ownerId: ADMIN_USER, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'insurance', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: DOM_CLAIMS, name: 'Motor & Home Claims (FNOL)', level: 'domain', parentNodeId: PROD_PERSONAL,
      objectiveText: 'Achieve FNOL straight-through processing rate of 60% and reduce average settlement time to under 5 days by Q2 2026.',
      ownerId: ADMIN_USER, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'insurance', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: DOM_UW, name: 'Motor & Home Underwriting', level: 'domain', parentNodeId: PROD_PERSONAL,
      objectiveText: 'Increase risk pricing model accuracy (Gini) to 0.62 and new-business quote conversion to 34% by Q3 2026, without breaching FCA fair-pricing rules.',
      ownerId: ADMIN_USER, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'insurance', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: DOM_RENEW, name: 'Renewals & Retention', level: 'domain', parentNodeId: PROD_PERSONAL,
      objectiveText: 'Increase motor and home renewal retention to 82% and digital renewal completion to 68% by Q4 2026.',
      ownerId: ADMIN_USER, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'insurance', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: DOM_SME, name: 'SME Commercial Underwriting', level: 'domain', parentNodeId: PROD_COMMERCIAL,
      objectiveText: 'Increase digital quote-to-bind completion rate from 38% to 70% and reduce cycle time from 6.5 days to 2 days by Q2 2026, with no increase in bound-business loss ratio.',
      ownerId: ADMIN_USER, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'insurance', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: DOM_FRAUD, name: 'Claims Fraud Detection', level: 'domain', parentNodeId: PROD_COMMERCIAL,
      objectiveText: 'Increase identified-fraud detection rate to 18% of suspected claims while holding the false-positive rate at or below 8% by Q4 2026.',
      ownerId: ADMIN_USER, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'insurance', createdAt: NOW, updatedAt: NOW,
    },
  ]);

  // ── 5. Key results ────────────────────────────────────────────────────
  await db.insert(keyResults).values([
    // Enterprise
    { id: 'ins-kr-ent-001', nodeId: ENT, name: 'Claims NPS ≥ 65 by December 2026', target: 65, current: 48, unit: 'NPS score', contributionWeightPct: 40, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'high', createdAt: NOW, updatedAt: NOW },
    { id: 'ins-kr-ent-002', nodeId: ENT, name: 'Combined Operating Ratio ≤ 93% by December 2026', target: 93, current: 97.8, unit: '%', inverse: true, contributionWeightPct: 35, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'high', createdAt: NOW, updatedAt: NOW },
    { id: 'ins-kr-ent-003', nodeId: ENT, name: 'Digital self-service adoption ≥ 70% by December 2026', target: 70, current: 41, unit: '%', contributionWeightPct: 25, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'high', createdAt: NOW, updatedAt: NOW },
    // Portfolio
    { id: 'ins-kr-port-001', nodeId: PORT, name: 'Platform availability ≥ 99.9% rolling 30 days', target: 99.9, current: 99.82, unit: '%', contributionWeightPct: 50, baselineSource: 'tech-architecture.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'medium', createdAt: NOW, updatedAt: NOW },
    { id: 'ins-kr-port-002', nodeId: PORT, name: 'Straight-through-processing claims rate ≥ 55% by Q4 2026', target: 55, current: 33, unit: '%', contributionWeightPct: 50, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'medium', createdAt: NOW, updatedAt: NOW },
    // Personal Lines
    { id: 'ins-kr-personal-001', nodeId: PROD_PERSONAL, name: 'FNOL digital completion 75% by Q3 2026', target: 75, current: 41, unit: '%', contributionWeightPct: 40, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'high', createdAt: NOW, updatedAt: NOW },
    { id: 'ins-kr-personal-002', nodeId: PROD_PERSONAL, name: 'Motor renewal retention 82% by Q4 2026', target: 82, current: 74, unit: '%', contributionWeightPct: 30, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'high', createdAt: NOW, updatedAt: NOW },
    { id: 'ins-kr-personal-003', nodeId: PROD_PERSONAL, name: 'New-business quote conversion 34% by Q3 2026', target: 34, current: 24, unit: '%', contributionWeightPct: 30, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'medium', createdAt: NOW, updatedAt: NOW },
    // Commercial & SME
    { id: 'ins-kr-commercial-001', nodeId: PROD_COMMERCIAL, name: 'SME quote-to-bind cycle time ≤ 2 days by Q2 2026', target: 2, current: 6.5, unit: 'days', inverse: true, contributionWeightPct: 55, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'high', createdAt: NOW, updatedAt: NOW },
    { id: 'ins-kr-commercial-002', nodeId: PROD_COMMERCIAL, name: 'Commercial GWP growth +18% YoY by Q4 2026', target: 18, current: 6, unit: '%', contributionWeightPct: 45, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'medium', createdAt: NOW, updatedAt: NOW },
    // Claims domain
    { id: 'ins-kr-claims-001', nodeId: DOM_CLAIMS, name: 'FNOL straight-through processing rate 60% by Q2 2026', target: 60, current: 33, unit: '%', contributionWeightPct: 60, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'high', createdAt: NOW, updatedAt: NOW },
    { id: 'ins-kr-claims-002', nodeId: DOM_CLAIMS, name: 'Average settlement time ≤ 5 days', target: 5, current: 8.4, unit: 'days', inverse: true, contributionWeightPct: 40, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'medium', createdAt: NOW, updatedAt: NOW },
    // Underwriting domain
    { id: 'ins-kr-uw-001', nodeId: DOM_UW, name: 'Risk pricing model accuracy (Gini) ≥ 0.62', target: 0.62, current: 0.54, unit: 'Gini coefficient', contributionWeightPct: 55, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'medium', createdAt: NOW, updatedAt: NOW },
    { id: 'ins-kr-uw-002', nodeId: DOM_UW, name: 'New-business quote conversion 34%', target: 34, current: 24, unit: '%', contributionWeightPct: 45, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'high', createdAt: NOW, updatedAt: NOW },
    // Renewals domain
    { id: 'ins-kr-renew-001', nodeId: DOM_RENEW, name: 'Renewal retention rate 82%', target: 82, current: 74, unit: '%', contributionWeightPct: 60, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'high', createdAt: NOW, updatedAt: NOW },
    { id: 'ins-kr-renew-002', nodeId: DOM_RENEW, name: 'Digital renewal completion 68%', target: 68, current: 45, unit: '%', contributionWeightPct: 40, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'medium', createdAt: NOW, updatedAt: NOW },
    // SME domain
    { id: 'ins-kr-sme-001', nodeId: DOM_SME, name: 'Digital quote-to-bind completion rate 70% by Q2 2026', target: 70, current: 38, unit: '%', contributionWeightPct: 55, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'high', createdAt: NOW, updatedAt: NOW },
    { id: 'ins-kr-sme-002', nodeId: DOM_SME, name: 'Quote-to-bind cycle time ≤ 2 days', target: 2, current: 6.5, unit: 'days', inverse: true, contributionWeightPct: 45, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'medium', createdAt: NOW, updatedAt: NOW },
    // Fraud domain
    { id: 'ins-kr-fraud-001', nodeId: DOM_FRAUD, name: 'Identified-fraud detection rate ≥ 18%', target: 18, current: 11, unit: '%', contributionWeightPct: 55, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'medium', createdAt: NOW, updatedAt: NOW },
    { id: 'ins-kr-fraud-002', nodeId: DOM_FRAUD, name: 'False-positive rate ≤ 8%', target: 8, current: 13.5, unit: '%', inverse: true, contributionWeightPct: 45, baselineSource: 'northgate-strategy.md', baselineMeasuredAt: BASELINE_MEASURED, baselineConfidence: 'high', createdAt: NOW, updatedAt: NOW },
  ]);

  // ── 6. Guardrails ─────────────────────────────────────────────────────
  await db.insert(guardrails).values([
    { id: 'ins-gr-claims-001', nodeId: DOM_CLAIMS, text: 'FCA ICOBS 8: claims must be handled promptly, fairly, and without unreasonable dispute — no claim decision may rely solely on automated photo-triage without a documented manual-review escalation path.', createdAt: NOW },
    { id: 'ins-gr-claims-002', nodeId: DOM_CLAIMS, text: 'FCA Consumer Duty PS22/9: any automated FNOL decision (repair booking, courtesy car eligibility) must offer a visible, low-friction escalation path to a human claims handler at every step.', createdAt: NOW },
    { id: 'ins-gr-uw-001', nodeId: DOM_UW, text: 'Equality Act 2010 s.29 and FCA General Insurance Pricing Practices rules (PS21/5): no rating factor, direct or proxy, may produce indirect discrimination against a protected characteristic. Any new or retrained pricing model requires a documented fairness audit before deployment.', createdAt: NOW },
    { id: 'ins-gr-uw-002', nodeId: DOM_UW, text: 'PRA model risk management expectations (SS1/23): any material change to a pricing or reserving model requires independent Model Validation sign-off before production deployment — no exception for shadow-mode-validated models.', createdAt: NOW },
    { id: 'ins-gr-sme-001', nodeId: DOM_SME, text: 'Insurance Act 2015 s.3 (duty of fair presentation): the SME proposal journey must prompt sufficiently to elicit a fair presentation of risk — any digital journey reducing disclosure prompts below the current call-based standard requires Underwriting sign-off.', createdAt: NOW },
    { id: 'ins-gr-fraud-001', nodeId: DOM_FRAUD, text: 'ABI CUE (Claims and Underwriting Exchange) code of practice: all claims-history checks against CUE must be logged with purpose and retained per the ABI data-sharing agreement — unauthorised bulk CUE queries are a reportable data-governance breach.', createdAt: NOW },
  ]);

  // ── 7. Specs ──────────────────────────────────────────────────────────
  const t1 = new Date('2026-07-15T10:00:00Z'); // FNOL
  const t2 = new Date('2026-06-05T09:00:00Z'); // Underwriting
  const t3 = new Date('2026-03-20T08:00:00Z'); // SME

  await db.insert(specs).values([
    { id: SPEC_FNOL, name: 'FNOL Digital Self-Service for Motor Claims', domainStrategyObjectId: DOM_CLAIMS, playbook: 'insurance', phase: 'foundation_input', status: 'active',    authorId: ADMIN_USER, createdAt: t1, updatedAt: new Date('2026-07-19T14:00:00Z') },
    { id: SPEC_UW,   name: 'Motor & Home Underwriting Risk Pricing Modernisation', domainStrategyObjectId: DOM_UW, playbook: 'insurance', phase: 'red_team', status: 'active',    authorId: ADMIN_USER, createdAt: t2, updatedAt: new Date('2026-07-17T16:00:00Z') },
    { id: SPEC_SME,  name: 'SME Commercial Quote & Bind Digital Journey', domainStrategyObjectId: DOM_SME, playbook: 'insurance', phase: 'published', status: 'published', authorId: ADMIN_USER, createdAt: t3, updatedAt: new Date('2026-06-20T11:00:00Z') },
  ]);

  // ── 8. Foundation inputs & dimensions ────────────────────────────────
  // SPEC 1 — FNOL — 7/9 dims filled (dims 3 Alternatives and 8 Regulatory intentionally empty)
  const FNOL_DIMS: [string, number][] = [
    ['Increase motor claims FNOL (First Notification of Loss) digital self-service completion rate from 41% to 75% for retail motor policyholders by 30 September 2026. Digital completion: claimant reports and receives an approved next step (repair booking, courtesy car, or engineer visit) with no call-centre transfer. Currently 8,400 FNOL calls per month average 14 minutes handle time. Primary beneficiary: 1.9M retail motor policyholders. Success metric: sub-8-minute median digital FNOL completion time, verified against Guidewire ClaimCenter session logs.', 78],
    ['68% of motor FNOL still starts by phone despite a live digital FNOL form launched in 2023 — usability testing (September 2025, n=180) found the digital form abandons at 44% before submission, chiefly at the "incident description" free-text step, which has no guided prompts and no photo capture requirement. Call-centre FNOL costs £34 per call in agent time; digital FNOL costs £2.10. Monthly cost delta: £268,000. Claims NPS detractor #1 in the Q3 2025 survey (n=9,600): "had to repeat my story on the phone after already starting online."', 88],
    ['FCA\'s General Insurance Value Measures Reporting thematic review (published September 2025) flagged Northgate\'s claims handling time as bottom-quartile among comparable Tier 2 motor insurers. The FY2026 Combined Operating Ratio target of 93% depends on reducing claims handling cost per FNOL — currently the single largest controllable cost line in the claims P&L. Direct Line and Aviva both launched AI-guided FNOL with photo-based damage triage in 2025, each citing over 30% reduction in average settlement time in investor updates. Board-approved claims transformation budget released 4 December 2025.', 85],
    ['', 0],
    ['Direct cost: £268,000/month in call-centre handling delta (£3.2M/yr). Indirect: 12% of abandoned digital FNOL claimants who called instead reported dissatisfaction sufficient to trigger a retention-risk flag at renewal — estimated £1.8M/yr in at-risk GWP. Build: guided FNOL redesign with photo-triage AI (Tractable integration) — £480,000, 5 engineers, 14 weeks. Tractable API licence: £140k/yr. Year 1 net benefit: £2.4M. Payback: 2.4 months. Sponsor: Fiona Ahern, Chief Claims Officer.', 78],
    ['Phase 1 (1 April 2026): single-vehicle non-fault motor claims under £5,000 estimated damage, London and South East postcode regions, 340,000 eligible policyholders. Phase 2 (1 July 2026): all UK regions, single-vehicle claims to £10,000. Phase 3 (Q4 2026): multi-vehicle and third-party claims. Excluded from all phases: claims involving personal injury, claims where the policyholder is under 21 (higher fraud-risk cohort requiring manual triage under current underwriting rules), and total-loss claims.', 72],
    ['In scope: guided step-by-step FNOL form replacing free-text incident description with structured prompts (what happened, when, where, other party involved). Mandatory photo capture (minimum 4 angles) processed through Tractable AI damage triage within 90 seconds. Automatic repair-network booking for damage assessed under £5,000. Real-time claim reference and next-step summary. Not in scope: changing the Guidewire ClaimCenter core claims engine, personal-injury claim handling, the existing call-centre IVR system, and third-party claims management (separate programme).', 68],
    ['Directly advances KR "FNOL straight-through processing rate 60% by Q2 2026" under Motor & Home Claims domain, rolling up to Digital Claims & Policy Platform KR "STP claims rate ≥ 55%". Contributes to enterprise KR "Claims NPS ≥ 65" — claims handling speed and repeat-explanation friction ranked #1 and #3 NPS detractors respectively in the Q3 2025 survey. Confirmed in the Q4 2025 claims transformation steering committee.', 78],
    ['', 0],
  ];

  // SPEC 2 — Underwriting — all 9 dims filled
  const UW_DIMS: [string, number][] = [
    ['Improve motor and home risk pricing model accuracy (Gini coefficient) from 0.54 to 0.62 and increase quote-to-bind conversion rate from 24% to 34% for new business by 30 September 2026, without breaching FCA general insurance pricing practices rules (PS21/5). Primary beneficiary: pricing actuarial team and 2.1M annual quote requests. Success metric: Gini ≥ 0.62 measured on a rolling 6-month holdout sample, verified by the Actuarial Model Validation team.', 82],
    ['The current pricing model (built 2019, last recalibrated 2022) underperforms the peer benchmark Gini of 0.61–0.65 (EY General Insurance Pricing Benchmark, 2025). Consequence: 22% of new-business quotes are mispriced by more than 15% against true risk, driving adverse selection — the loss ratio on quotes accepted below model-implied price is 9 points higher than the book average. The underwriting actuarial team spends 6 hours/week on manual override requests the model should resolve algorithmically. Quote conversion (24%) trails the 31–35% peer range, partly attributable to price-competitiveness gaps caused by pricing inaccuracy.', 88],
    ['Three converging triggers: (1) FCA\'s September 2025 supervisory letter to general insurers requested evidence that pricing models do not indirectly discriminate against protected characteristics under Equality Act 2010 s.29 — Northgate\'s current model uses postcode-derived features correlated with ethnicity data per an internal fairness audit (November 2025, Actuarial Function). (2) Loss-ratio deterioration of 4 points over 18 months threatens the FY2026 Combined Operating Ratio target of 93%. (3) Two competitor insurers published Consumer Duty fair-value pricing model overhauls in 2025, raising conduct-risk visibility at Board level. Chief Actuary sign-off obtained 8 January 2026.', 90],
    ['Option 1: incremental recalibration of the existing GLM (Generalised Linear Model) — rejected. The fairness audit found the bias is structural (feature selection), not calibration drift; recalibration would not remove the protected-characteristic proxy risk. Option 2: third-party pricing platform (Earnix, Duck Creek) — rejected. £2.1M licence plus 14-month implementation exceeds the FY2026 remediation deadline implied by the FCA supervisory letter. Option 3: in-house GBM (Gradient Boosted Model) rebuild with an explicit fairness-constrained feature set, reviewed by an external actuarial consultancy — selected. £1.4M build, 7 months, full model ownership and auditability for FCA and PRA model-risk requirements.', 82],
    ['Adverse-selection loss reduction: £6.8M/yr (9-point loss-ratio gap on £76M mispriced-quote book). Conversion uplift (24% → 34%) on 2.1M annual quotes at average £62 GWP: £4.9M/yr incremental new-business premium. Build: £1.4M (external actuarial consultancy £380k, 6 internal actuaries/engineers, 7 months). Ongoing model monitoring and quarterly fairness re-audit: £210k/yr. Year 1 net benefit: £10.1M. Payback: 1.9 months. Sponsor: Marcus Webb, Chief Actuary and Chief Risk Officer. Board Risk Committee approval: 15 January 2026.', 85],
    ['Phase 1 (1 May 2026): shadow-mode parallel run — the new model scores every quote alongside the live GLM with no customer-facing price change, for 8 weeks, to validate Gini and fairness metrics against real traffic. Phase 2 (1 July 2026): 20% traffic cutover for motor comprehensive new business, London and Midlands regions. Phase 3 (1 September 2026): full motor new-business cutover; home insurance pricing follows Q1 2027 as a separate programme. Excluded from all phases: existing policyholder renewals (separate renewal pricing model, unchanged), commercial and SME lines.', 75],
    ['In scope: GBM risk-model retrain using an explicit fairness-constrained feature set (excludes postcode-derived features flagged in the November 2025 audit as ethnicity-correlated proxies; retains permitted rating factors under ICOBS and the ABI\'s agreed rating-factor list). Real-time price explainability output (SHAP values) surfaced to underwriters for manual-override review. Automated model-drift monitoring dashboard. Not in scope: home insurance model (separate Q1 2027 programme), commercial/SME pricing, the renewal pricing engine, and any change to Insurance Premium Tax (IPT) calculation logic.', 78],
    ['Directly advances KR "risk pricing model accuracy (Gini) ≥ 0.62" and "new-business quote conversion 34%" under Motor & Home Underwriting domain. Contributes to enterprise KR "Combined Operating Ratio ≤ 93%" via improved loss ratio. Confirmed as the top FY2026 pricing priority in the November 2025 Actuarial Function annual plan, endorsed by the Board Risk Committee.', 82],
    ['FCA General Insurance Pricing Practices rules (PS21/5, effective January 2022): new-business and renewal pricing must not differ for equivalent risk absent a permitted rating factor — "price walking" is prohibited. Equality Act 2010 s.29: pricing must not directly or indirectly discriminate against protected characteristics; indirect discrimination via correlated proxy features (e.g. postcode-derived ethnicity correlation) is in scope even without explicit protected-characteristic data use. FCA Consumer Duty PS22/9 Price and Value outcome: an annual fair-value assessment is required, evidencing the pricing model does not produce systematically poor value for any identifiable customer group. PRA model risk management expectations (SS1/23): model validation, explainability, and independent review are required before deployment of any material pricing model change.', 88],
  ];

  // SPEC 3 — SME Commercial — all 9 dims filled
  const SME_DIMS: [string, number][] = [
    ['Reduce SME commercial insurance quote-to-bind cycle time from 6.5 days to 2 days, and increase digital (no broker call) quote-to-bind completion rate from 38% to 70%, for businesses with fewer than 50 employees seeking combined liability and property cover, by 30 June 2026. Currently 1,200 SME applications per month require at least one underwriter phone call before a bindable quote is issued. Target: 2,100 applications/month completed digitally end-to-end with no increase in loss ratio on bound SME business.', 85],
    ['62% of SME applications require manual underwriter referral — primarily because the online proposal form cannot capture multi-location risk data or prior claims history in a structured way, forcing a phone-based underwriting conversation. Average cycle time is 6.5 days vs a 1.5-day benchmark from comparable digital-first SME insurers (reviewed November 2025). The underwriting team spends 55% of capacity on manual data-gathering calls rather than risk assessment. Lost or delayed SME applications are estimated at £2.9M/yr in foregone GWP (broker feedback survey, October 2025, n=140 brokers).', 90],
    ['A PRA/FCA joint portfolio letter to general insurers (November 2025) named SME underwriting cycle time as a market-wide friction point contributing to the UK\'s SME insurance protection gap. Secondary trigger: Northgate\'s top three broker panels each flagged cycle time as the primary reason for placing SME business with faster digital-first competitors in Q3 2025 broker satisfaction scores. Commercial Lines annual planning (December 2025) named this the top FY2026 growth-enablement priority. CEO commitment to Board: "SME quote-to-bind under 2 days" cited in the FY2026 investor day deck (January 2026).', 88],
    ['Option 1: manual process re-engineering (faster call scripts, dedicated SME underwriting pod) — rejected. Root cause is data-capture structure, not underwriter throughput; a pod trial (Q3 2025, 8 weeks) reduced cycle time by only 0.4 days. Option 2: broker-portal white-label licence — rejected. £620k/yr and loss of proprietary risk-scoring differentiation versus building in-house. Option 3: in-house digital proposal form with Companies House and prior-claims API integration plus real-time risk scoring — selected. £540,000 build, 18 weeks, retains underwriting IP and integrates directly with the existing pricing engine.', 82],
    ['Revenue recovered from reduced application abandonment: £2.9M/yr (broker survey-derived). Underwriter capacity redeployed from manual data-gathering to risk assessment: 1.8 FTE = £108k/yr efficiency gain. Build: £540,000 (5 engineers, 2 underwriting SMEs, 18 weeks). API licences (Companies House, Experian Commercial Delphi): £78k/yr. Year 1 net benefit: £2.65M. Payback: 2.9 months. Sponsor: Priti Nkemelu, Head of Commercial & SME Lines. CFO approval: 20 January 2026.', 82],
    ['Phase 1 (1 March 2026): single-location retail and professional-services SMEs, fewer than 10 employees, combined liability + property cover, England and Wales. Excluded: hospitality, construction, and manufacturing sectors (higher-complexity risk profiles requiring Phase 2 underwriting rules). Phase 2 (1 May 2026): businesses up to 50 employees, all Phase 1 sectors, multi-location risk (up to 3 sites). Phase 3 (Q4 2026): hospitality, construction, manufacturing sectors, and Scotland/Northern Ireland. All phases exclude businesses with a claims history exceeding 2 claims in 3 years (routed to manual underwriting regardless of phase).', 78],
    ['In scope: structured digital proposal form capturing business activity (SIC code lookup), multi-location risk data, and prior claims history via a self-declared claims questionnaire cross-checked against the CUE (Claims and Underwriting Exchange) database. Companies House API pre-fill of registered business details. Experian Commercial Delphi risk-score integration feeding the real-time pricing engine. Automatic referral to manual underwriting for any risk outside the automated risk appetite (flagged, not blocked). Instant bindable quote with IPT-inclusive premium display for in-appetite risks. Not in scope: claims handling, renewal pricing logic, broker commission structures, and risks outside Phase 1–3 sector and size scope.', 80],
    ['Directly advances KR "SME quote-to-bind cycle time ≤ 2 days" and "digital quote-to-bind completion rate 70%" under SME Commercial Underwriting domain. Contributes to Commercial & SME Lines product KR "commercial GWP growth +18%" — cycle time is the #1 cited broker placement factor. Links to enterprise KR "Combined Operating Ratio ≤ 93%" via improved risk selection from structured claims-history capture versus the current self-report-only process. Confirmed in the December 2025 Commercial Lines annual plan.', 82],
    ['FCA ICOBS 6 (product disclosure) and ICOBS 8 (claims handling) apply to all bound policies. The Consumer Insurance (Disclosure and Representations) Act 2012 does not apply to commercial policyholders — Insurance Act 2015 s.3 "duty of fair presentation" applies instead: the proposal form must prompt sufficiently to elicit a fair presentation of risk, since SME policyholders (unlike consumers) bear the disclosure duty and non-disclosure can void cover. FCA Consumer Duty PS22/9 applies to SME policyholders classified as "small business customers" under the Consumer Duty scope extension (SMEs with <£6.5M turnover). UK GDPR: the Experian Commercial Delphi score is not personal data at company level, but director-linked credit checks require an Article 6(1)(f) legitimate-interest assessment. CUE database checks must be logged per the ABI CUE code of practice.', 88],
  ];

  await db.insert(foundationInputs).values({ id: FI_FNOL, specId: SPEC_FNOL, contentHash: computeHash(FNOL_DIMS.map(([c]) => c)), createdAt: t1, updatedAt: new Date('2026-07-19T14:00:00Z') });
  await db.insert(foundationDimensions).values(FNOL_DIMS.map(([content, conf], idx) => dim('ins-fd-fnol', FI_FNOL, idx, content, conf, t1)));

  await db.insert(foundationInputs).values({ id: FI_UW, specId: SPEC_UW, contentHash: computeHash(UW_DIMS.map(([c]) => c)), createdAt: t2, updatedAt: new Date('2026-07-10T10:00:00Z') });
  await db.insert(foundationDimensions).values(UW_DIMS.map(([content, conf], idx) => dim('ins-fd-uw', FI_UW, idx, content, conf, t2)));

  await db.insert(foundationInputs).values({ id: FI_SME, specId: SPEC_SME, contentHash: computeHash(SME_DIMS.map(([c]) => c)), createdAt: t3, updatedAt: new Date('2026-04-10T14:00:00Z') });
  await db.insert(foundationDimensions).values(SME_DIMS.map(([content, conf], idx) => dim('ins-fd-sme', FI_SME, idx, content, conf, t3)));

  // ── 9. Elicitation sessions ──────────────────────────────────────────
  await db.insert(elicitationSessions).values([
    { id: SESS_FNOL, specId: SPEC_FNOL, phase: 'foundation_input', status: 'active', createdAt: t1, updatedAt: new Date('2026-07-19T14:00:00Z') },
    { id: SESS_UW,   specId: SPEC_UW,   phase: 'red_team',         status: 'active', createdAt: t2, updatedAt: new Date('2026-07-17T16:00:00Z') },
    { id: SESS_SME,  specId: SPEC_SME,  phase: 'published',        status: 'closed', createdAt: t3, updatedAt: new Date('2026-06-20T11:00:00Z') },
  ]);

  // ── 10. Assumptions ──────────────────────────────────────────────────
  await db.insert(assumptions).values([
    // FNOL — 3 open
    { id: 'ins-assm-fnol-001', specId: SPEC_FNOL, text: 'Tractable AI damage-triage API achieves ≥ 92% agreement with human engineer assessment for damage-severity classification — if lower, the automatic repair-network booking threshold (£5,000) will misclassify claims and increase post-booking re-triage volume.', owner: 'Fiona Ahern (Chief Claims Officer)', confidencePct: 70, expiresAt: new Date('2026-08-20T00:00:00Z'), status: 'open', createdAt: new Date('2026-07-15T11:00:00Z'), updatedAt: new Date('2026-07-15T11:00:00Z') },
    { id: 'ins-assm-fnol-002', specId: SPEC_FNOL, text: 'The 68% call-first behaviour is primarily a UX/discoverability issue, not a customer preference for phone contact — if a meaningful share of claimants prefer phone regardless of digital quality, the 75% digital-completion target may be structurally unreachable.', owner: 'Claims Digital Product Lead', confidencePct: 65, expiresAt: new Date('2026-08-31T00:00:00Z'), status: 'open', createdAt: new Date('2026-07-16T09:00:00Z'), updatedAt: new Date('2026-07-16T09:00:00Z') },
    { id: 'ins-assm-fnol-003', specId: SPEC_FNOL, text: 'FCA thematic review findings (claims handling time bottom-quartile) will not escalate to a formal supervisory action before the Phase 1 launch (1 April 2026) — Compliance has assessed current risk as monitored, not escalated, but the final FCA report is not yet published.', owner: 'Northgate Compliance & Legal', confidencePct: 80, expiresAt: new Date('2026-09-30T00:00:00Z'), status: 'open', createdAt: new Date('2026-07-18T10:00:00Z'), updatedAt: new Date('2026-07-18T10:00:00Z') },
    // Underwriting — 2 open
    { id: 'ins-assm-uw-001', specId: SPEC_UW, text: 'Removing postcode-derived features from the pricing model will not increase adverse-selection loss ratio by more than 1 point — actuarial simulation suggests some genuine risk signal is lost alongside the proxy-discrimination risk, and the net effect on loss ratio is not yet validated on live traffic.', owner: 'Marcus Webb (Chief Actuary)', confidencePct: 68, expiresAt: new Date('2026-08-15T00:00:00Z'), status: 'open', createdAt: new Date('2026-06-20T10:00:00Z'), updatedAt: new Date('2026-06-20T10:00:00Z') },
    { id: 'ins-assm-uw-002', specId: SPEC_UW, text: 'The FCA\'s September 2025 supervisory-letter response deadline will not be brought forward ahead of the Phase 2 cutover (1 July 2026) — Compliance has confirmed based on current correspondence, but a formal deadline has not been issued in writing.', owner: 'Northgate Compliance & Legal', confidencePct: 75, expiresAt: new Date('2026-08-01T00:00:00Z'), status: 'open', createdAt: new Date('2026-06-25T11:00:00Z'), updatedAt: new Date('2026-06-25T11:00:00Z') },
    // SME — 2 resolved (history)
    { id: 'ins-assm-sme-001', specId: SPEC_SME, text: 'Experian Commercial Delphi no-match rate for micro-SMEs (fewer than 5 employees) will remain below 12% — internal pilot on 800 applications (February 2026) confirmed 8.4% no-match rate.', owner: 'Commercial Lines Engineering', confidencePct: 85, expiresAt: new Date('2026-05-01T00:00:00Z'), status: 'validated' as const, resolvedAt: new Date('2026-03-10T10:00:00Z'), resolutionNote: 'Pilot confirmed 8.4% no-match rate. Within acceptable tolerance. Manual review SLA set to 4 hours. Assumption closed.', createdAt: new Date('2026-02-01T09:00:00Z'), updatedAt: new Date('2026-03-10T10:00:00Z') },
    { id: 'ins-assm-sme-002', specId: SPEC_SME, text: 'Underwriting Counsel review of the "sufficient prompting" disclosure design (BR-SME-006) will complete within 2 weeks of design freeze — confirmed with Head of Legal, Insurance, contingent on no major redraft.', owner: 'Priti Nkemelu (Head of Commercial & SME Lines)', confidencePct: 80, expiresAt: new Date('2026-04-01T00:00:00Z'), status: 'validated' as const, resolvedAt: new Date('2026-03-18T15:00:00Z'), resolutionNote: 'Legal review completed 18 March 2026. No blocking findings. Sign-off letter on file. Assumption closed.', createdAt: new Date('2026-03-01T10:00:00Z'), updatedAt: new Date('2026-03-18T15:00:00Z') },
  ]);

  // ── 11. Expert pack (Spec 1 — FNOL) ──────────────────────────────────
  await db.insert(smePacks).values({
    id: PACK_FNOL, specId: SPEC_FNOL, assigneeEmail: 'r.osei@northgateinsurance.co.uk', assigneeName: 'Ruth Osei',
    channel: 'email', channelTarget: 'r.osei@northgateinsurance.co.uk', effortEstimateMinutes: 15, status: 'sent',
    sentAt: new Date('2026-07-19T15:00:00Z'), createdAt: new Date('2026-07-19T14:50:00Z'), updatedAt: new Date('2026-07-19T15:00:00Z'),
  });

  await db.insert(smeQuestions).values([
    { id: 'ins-smq-fnol-001', packId: PACK_FNOL, specId: SPEC_FNOL, questionText: 'Does the Tractable damage-triage API expose a confidence score alongside the severity classification, or only a binary pass/fail against the £5,000 repair-network threshold?', deduplicationHash: 'ins-smq-fnol-001-dedup', createdAt: new Date('2026-07-19T14:55:00Z') },
    { id: 'ins-smq-fnol-002', packId: PACK_FNOL, specId: SPEC_FNOL, questionText: 'What is the current P95 latency for Tractable photo-triage in UK production, and is there a queueing behaviour if a claimant uploads all 4 photos simultaneously versus sequentially?', deduplicationHash: 'ins-smq-fnol-002-dedup', createdAt: new Date('2026-07-19T14:55:00Z') },
    { id: 'ins-smq-fnol-003', packId: PACK_FNOL, specId: SPEC_FNOL, questionText: 'FCA ICOBS 8 requires claim decisions to be documented and auditable — does the Tractable API response payload include enough detail (image references, model version, confidence) to satisfy an FOS complaint audit trail without additional logging on our side?', deduplicationHash: 'ins-smq-fnol-003-dedup', createdAt: new Date('2026-07-19T14:55:00Z') },
  ]);

  // ── 12. Spec 2 (Underwriting) — draft specVersion + red-team findings ──
  await db.insert(specVersions).values({
    id: SV_UW, specId: SPEC_UW, versionNumber: 1, status: 'draft',
    acLintPassed: true, acLintErrors: null, redTeamPassed: false,
    createdAt: new Date('2026-07-10T10:00:00Z'), updatedAt: new Date('2026-07-17T16:00:00Z'),
  });

  await db.insert(redTeamFindings).values([
    {
      id: 'ins-rtf-uw-001', specVersionId: SV_UW, checkNumber: 3, severity: 'high', isBlocking: true,
      title: 'Residual indirect-discrimination risk via vehicle-registration-area proxy feature',
      description: 'Removing postcode-derived features addresses the ethnicity-correlation finding from the November 2025 fairness audit, but the retrained feature set retains a "vehicle registration region" field. SHAP explainability output for the shadow-mode run shows this feature carries a similar correlation strength to the removed postcode features for several protected-characteristic proxy groups — the indirect-discrimination risk under Equality Act 2010 s.29 has not been fully eliminated, only relocated to a different feature.',
      suggestion: 'Run a formal disparate-impact statistical test (standardised mean difference across protected-characteristic proxy groups) on the retained feature set before the Phase 2 cutover, with sign-off from Model Validation and Legal. Do not treat postcode removal alone as sufficient remediation.',
      createdAt: new Date('2026-07-17T14:00:00Z'),
    },
    {
      id: 'ins-rtf-uw-002', specVersionId: SV_UW, checkNumber: 7, severity: 'medium', isBlocking: false,
      title: 'Conversion KR gaming risk via aggressive quote-only pricing',
      description: 'The success metric "quote-to-bind conversion rate 34%" is measured purely by bind events. A model that systematically underprices a segment of price-sensitive customers would inflate near-term conversion while degrading loss ratio on that segment — the KR does not distinguish a genuinely fairly-priced accepted quote from an opportunistically underpriced one accepted because it is cheap.',
      suggestion: 'Pair the conversion KR with a loss-ratio-on-new-business tripwire reviewed monthly during Phase 2 and Phase 3 — automatic escalation to the Pricing Committee if new-business loss ratio moves more than 3 points against the book average.',
      createdAt: new Date('2026-07-17T14:15:00Z'),
    },
  ]);

  // ── 13. Spec 3 (SME) — full lifecycle ────────────────────────────────

  // 13a. Challenge ledger (7 entries, all resolved, append-only)
  await db.insert(challengeLedger).values([
    {
      id: 'ins-cl-sme-001', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 1, isMandatory: true,
      challengeText: 'You cite a 1.5-day cycle-time benchmark from "comparable digital-first SME insurers" — what is the actual source, and is the compared risk profile genuinely equivalent to Northgate\'s Phase 1 scope (retail and professional-services SMEs, combined liability + property)?',
      whyItMatters: 'If the benchmark is for a simpler product or a narrower risk appetite, the 2-day target may be structurally unachievable without further scope changes. The business case payback period depends on this gap being real and closeable.',
      resolutionPaths: ['Confirm the benchmark source and segment comparability (adjusting the target if not comparable)', 'Commission an independent mystery-shopping benchmark against named competitors for the same SME risk profile'],
      response: 'Confirmed via a mystery-shopping exercise (Commercial Lines team, October 2025, n=12 quotes) showing a median 1.8-day cycle time for comparable SME risk profiles at named digital-first competitors. Segment is directly comparable — sole trader and small business liability + property. Target of 2 days stands as achievable-but-stretch.',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-03-22T10:00:00Z'),
    },
    {
      id: 'ins-cl-sme-002', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 4, isMandatory: true,
      challengeText: 'The business case assumes £2.9M/yr foregone GWP is fully addressable by this spec. Not all cycle-time-driven losses are addressable — some brokers would place with Northgate regardless of speed, and some are price-driven, not speed-driven. Have you segmented addressable vs total foregone GWP?',
      whyItMatters: 'If the addressable share is materially lower than 100%, the Year 1 net benefit and payback period both change, and the investment decision may look different to the CFO.',
      resolutionPaths: ['Segment the broker survey by stated reason for placing elsewhere', 'Use bound-vs-lost application data as a proxy for addressability', 'Accept the full £2.9M as a conservative estimate and document the assumption'],
      response: 'Broker survey segmented: 61% of respondents cited cycle time as the primary reason for placing with a competitor (addressable), 24% cited price (separate lever, addressed by spec-uw-001), 15% cited product fit (not addressable by this spec). Addressable GWP recalculated at £1.77M/yr (61% of £2.9M) — business case revised, payback extends to 3.7 months but remains strongly positive. CFO approval reconfirmed on the revised figure 2 February 2026.',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-03-24T11:00:00Z'),
    },
    {
      id: 'ins-cl-sme-003', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 8, isMandatory: true,
      challengeText: 'The Experian Commercial Delphi check is director-linked, meaning it touches personal credit data even though the policy is commercial. What is the lawful basis under UK GDPR, and has a DPIA been completed?',
      whyItMatters: 'Director-linked checks without a documented lawful basis and DPIA expose Northgate to a UK GDPR enforcement risk and could invalidate the underwriting decision if challenged.',
      resolutionPaths: ['Confirm legitimate-interest basis with a documented balancing test and DPIA', 'Switch to explicit consent at the proposal-form step', 'Restrict the check to company-level data only, dropping director-linked scoring'],
      response: 'DPO confirmed (January 2026): legitimate interest (Article 6(1)(f)) applies, with the balancing test documented in DPIA ref DPIA-2026-014. Director-linked checks are proportionate to the underwriting risk-assessment purpose. Applicants are informed via the privacy notice at proposal-form entry with an objection route that routes to manual underwriting rather than blocking the application. DPIA approved by the DPO on 15 January 2026.',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-03-28T14:00:00Z'),
    },
    {
      id: 'ins-cl-sme-004', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 5, isMandatory: false,
      challengeText: 'Your KR is "digital quote-to-bind completion rate 70% by Q2 2026" but Phase 1–2 cover only retail and professional-services sectors, excluding hospitality, construction, and manufacturing until Phase 3 (Q4 2026). If the KR is measured across all sectors, you will miss it even with a perfect Phase 1–2 rollout.',
      whyItMatters: 'If the KR is sector-agnostic, you will be reporting an at-risk KR that is actually on-track for the scoped Phase 1–2 population — an accuracy problem that undermines trust in the OKR Map.',
      resolutionPaths: ['Formally scope the KR to Phase 1–2 sectors for Q2 2026 with a separate sub-KR for Phase 3 sectors', 'Redefine the KR as "70% completion rate in covered sectors" to make phase-gate measurement unambiguous'],
      response: 'Accepted: KR formally scoped to Phase 1–2 sectors (retail, professional services) for Q2 2026 measurement. OKR Map updated with a sub-KR "digital quote-to-bind completion 70% — all sectors" tied to Phase 3 (Q4 2026) completion. Confirmed with Commercial Lines leadership 28 January 2026.',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-04-01T09:00:00Z'),
    },
    {
      id: 'ins-cl-sme-005', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 6, isMandatory: false,
      challengeText: 'Insurance Act 2015 s.3 places the duty of fair presentation on the SME policyholder, and Northgate must have "prompted sufficiently" to elicit it. A structured digital form with closed-question fields may elicit less disclosure than an open-ended underwriter phone call — does the functional scope address this?',
      whyItMatters: 'If the digital form under-prompts relative to the phone call it replaces, Northgate weakens its own non-disclosure defence in a future claims dispute, and the SME loses cover it reasonably believed it had disclosed enough to secure.',
      resolutionPaths: ['Add an open-text prompt at the end of the structured form for anything else relevant to the risk', 'Retain a mandatory underwriter call for any risk with claims history, regardless of automation', 'Accept the reduced-prompting risk and document it as a residual risk'],
      response: 'Underwriting Counsel reviewed (February 2026): the structured form must include an open-text "anything else relevant to your risk" prompt at the final step, not just closed-question fields, to preserve "sufficient prompting" under Insurance Act 2015 s.3 guidance. Added as BR-SME-006. Any future non-disclosure dispute defence therefore remains available. Sign-off obtained from Head of Legal, Insurance.',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-04-05T10:30:00Z'),
    },
    {
      id: 'ins-cl-sme-006', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 6, isMandatory: false,
      challengeText: 'What happens when a business enters a SIC code that the automated risk-appetite engine does not recognise or has not been mapped to a Phase 1–2 sector category?',
      whyItMatters: 'Without a defined fallback, unrecognised SIC codes could either silently block legitimate applications or silently bind risks outside the intended appetite — both are unacceptable outcomes.',
      resolutionPaths: ['Route unrecognised SIC codes to manual underwriting referral with an SLA', 'Reject unrecognised SIC codes outright and direct the applicant to call'],
      response: 'Accepted: unrecognised or unmapped SIC codes route automatically to manual underwriting referral with a 4-hour SLA, rather than blocking the application. Documented as an explicit exception path. No sector is silently rejected without human review.',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-04-08T11:00:00Z'),
    },
    {
      id: 'ins-cl-sme-007', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 8, isMandatory: false,
      challengeText: 'What is the retention schedule for CUE (Claims and Underwriting Exchange) check logs and the underlying rejected-application data, and does it align with both the ABI CUE code of practice and the FCA\'s general retention floor?',
      whyItMatters: 'CUE has its own data-sharing agreement with a distinct retention schedule from Northgate\'s general FCA claims-record retention floor — applying the wrong schedule risks either premature deletion (breaching the ABI agreement) or over-retention (breaching UK GDPR data minimisation).',
      resolutionPaths: ['Confirm the CUE-specific retention schedule with the DPO and align application-data minimisation to it', 'Apply the general 6-year FCA retention floor uniformly and accept any CUE agreement mismatch as a documented risk'],
      response: 'Confirmed with the DPO: CUE check logs are retained 7 years per the ABI CUE code of practice data-sharing agreement — longer than the general 6-year FCA claims-record retention floor, since CUE has its own retention schedule. Rejected-application content is minimised at year 2; the CUE check log and outcome are retained for the full 7 years. Automated purge job owned by the DPO.',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-04-10T13:00:00Z'),
    },
  ]);

  // 13b. Published specVersion
  await db.insert(specVersions).values({
    id: SV_SME, specId: SPEC_SME, versionNumber: 1, status: 'published',
    acLintPassed: true, acLintErrors: null, redTeamPassed: true,
    publishedAt: new Date('2026-06-20T11:00:00Z'), publishedBy: ADMIN_USER,
    approvalCertificateId: CERT_SME,
    createdAt: new Date('2026-06-10T09:00:00Z'), updatedAt: new Date('2026-06-20T11:00:00Z'),
  });

  // 13c. Spec layers L1–L5
  await db.insert(specLayers).values([
    {
      id: 'ins-sl-sme-l1', specVersionId: SV_SME, layer: 'L1', schemaVersion: 2,
      content: {
        title: 'Strategic Intent',
        summary: 'Northgate\'s SME Commercial Quote & Bind Digital Journey directly advances the "SME quote-to-bind cycle time ≤ 2 days" and "digital quote-to-bind completion rate 70%" key results for the SME Commercial Underwriting domain, within the Commercial & SME Lines product and Digital Claims & Policy Platform portfolio. The project addresses a structural 62% manual-referral rate driven by an unstructured proposal form that cannot capture multi-location risk or prior claims history, forcing a phone-based underwriting conversation. By integrating Companies House pre-fill, a structured claims-history declaration cross-checked against CUE, and Experian Commercial Delphi risk scoring feeding the pricing engine directly, Northgate will compress median quote-to-bind cycle time from 6.5 days to under 2 days for in-appetite Phase 1–2 SME risks.',
        outcomeStatement: 'Reduce SME commercial quote-to-bind cycle time from 6.5 days to 2 days and increase digital completion rate from 38% to 70% for single- and multi-location retail and professional-services SMEs (≤ 50 employees) by 30 June 2026, with no increase in loss ratio on bound SME business.',
        keyResultLinks: [
          { krId: 'ins-kr-sme-001', krName: 'Digital quote-to-bind completion rate 70%', contribution: 'Primary' },
          { krId: 'ins-kr-sme-002', krName: 'Quote-to-bind cycle time ≤ 2 days', contribution: 'Primary' },
          { krId: 'ins-kr-commercial-002', krName: 'Commercial GWP growth +18% YoY', contribution: 'Indirect' },
        ],
        inScope: [
          'Structured digital proposal form with SIC code lookup and business-activity classification',
          'Companies House API integration: pre-fill registered business name, address, and director list from company registration number',
          'Multi-location risk capture for up to 3 sites (Phase 2)',
          'Self-declared claims-history questionnaire cross-checked against the CUE (Claims and Underwriting Exchange) database',
          'Experian Commercial Delphi risk-score integration feeding the real-time pricing engine',
          'Automated risk-appetite engine with non-blocking referral to manual underwriting for out-of-appetite or unmapped SIC codes',
          'Instant bindable quote with IPT-inclusive premium display for in-appetite risks',
          'Open-text "anything else relevant to your risk" prompt to preserve duty-of-fair-presentation sufficiency',
        ],
        outOfScope: [
          'Claims handling and FNOL (separate programme, spec-fnol-001)',
          'Renewal pricing logic and renewal journey (separate domain)',
          'Broker commission structures and broker portal functionality (Phase 2, spec cp-ins-001 sector questionnaires excepted)',
          'Hospitality, construction, and manufacturing sectors (Phase 3, Q4 2026)',
          'Scotland and Northern Ireland (Phase 3, Q4 2026)',
          'Businesses with a claims history exceeding 2 claims in 3 years (always routed to manual underwriting)',
        ],
      },
      createdAt: new Date('2026-06-10T09:00:00Z'),
    },
    {
      id: 'ins-sl-sme-l2', specVersionId: SV_SME, layer: 'L2', schemaVersion: 2,
      content: {
        title: 'User Journeys',
        journeys: [
          {
            id: 'j1', name: 'Sole Trader / Small Business New Business Quote',
            actor: 'Sole trader or small business owner applying for combined liability and property cover',
            steps: [
              'Applicant visits /commercial/quote, enters business name and SIC code (auto-suggest from typed business description)',
              'Companies House API returns registered name, address, and status within 3 seconds; fields pre-filled and locked from manual edit',
              'Applicant completes the structured claims-history declaration (last 3 years); system cross-checks against CUE in real time',
              'Experian Commercial Delphi API scores the risk (< 4 seconds); score feeds the pricing engine alongside declared risk data',
              'Applicant completes the open-text "anything else relevant to your risk" prompt (BR-SME-006)',
              'System evaluates automated risk appetite: in-appetite → instant bindable quote with IPT-inclusive premium; out-of-appetite or unmapped SIC → routed to manual underwriting referral with a 4-hour SLA',
              'Applicant reviews and binds; policy documents and IPT-inclusive schedule issued within 2 minutes of bind',
            ],
            successMetric: 'Quote-to-bind completed from SIC entry to policy issue in under 2 days (P50 target), with no underwriter call for in-appetite Phase 1–2 risks',
          },
          {
            id: 'j2', name: 'Multi-Location Risk Capture',
            actor: 'SME owner with business premises at more than one site (Phase 2)',
            steps: [
              'Applicant adds each additional site (up to 3) with address, activity at that site, and approximate square footage',
              'System requests a Companies House lookup confirmation for each registered site address where available',
              'Aggregate multi-site risk score computed by summing per-site Experian Delphi and declared-risk inputs, weighted by site activity',
              'Sites exceeding the 3-location automated cap are flagged for manual underwriting referral without blocking the other sites\' quote',
            ],
            successMetric: 'Multi-location quotes (up to 3 sites) complete digitally with zero additional manual steps versus single-location for in-appetite risks',
          },
          {
            id: 'j3', name: 'Save and Return',
            actor: 'Applicant who cannot complete the proposal in one session',
            steps: [
              'Applicant clicks "Save and continue later" at any step',
              'System sends a single-use email link within 60 seconds — the link carries an encrypted session token, not application data',
              'If the link expires (> 24 hours): the applicant is directed to restart; all session data is purged',
              'Applicant returns within 24 hours, clicks the link (invalidated on first access), enters a 6-digit OTP (10-minute expiry)',
              'OTP validated: applicant is returned to the last completed step with all previously entered data intact',
            ],
            successMetric: 'Save-and-return completion rate ≥ 40% within 24 hours of link issuance',
          },
          {
            id: 'j4', name: 'Manual Underwriting Referral Queue',
            actor: 'Commercial Underwriting team member',
            steps: [
              'Queue item arrives with application data, applicant reference, and flag reason (out-of-appetite / unmapped SIC / claims-history threshold exceeded / multi-site cap exceeded)',
              'Underwriter completes manual risk assessment and pricing within the 4-hour SLA',
              'Decision: bind at underwriter-set price | request further information | decline with reason codes',
              'Applicant notified by email within 30 minutes of decision',
            ],
            successMetric: 'Manual referral SLA compliance ≥ 95% within 4 hours',
          },
        ],
      },
      createdAt: new Date('2026-06-10T09:05:00Z'),
    },
    {
      id: 'ins-sl-sme-l3', specVersionId: SV_SME, layer: 'L3', schemaVersion: 2,
      content: {
        title: 'Business Rules & Constraints',
        rules: [
          { id: 'BR-SME-001', category: 'Eligibility', rule: 'Phase 1–2 eligibility: retail and professional-services SMEs, ≤ 50 employees, ≤ 3 sites, England and Wales only. Hospitality, construction, manufacturing, Scotland, and Northern Ireland route to a "not yet available digitally" message with a callback-request option (Phase 3 scope).' },
          { id: 'BR-SME-002', category: 'Claims History', rule: 'Any business with more than 2 claims in the preceding 3 years, per the self-declaration and CUE cross-check, is routed to mandatory manual underwriting regardless of phase or automated risk-appetite outcome.' },
          { id: 'BR-SME-003', category: 'Risk Scoring', rule: 'Experian Commercial Delphi score ≥ 650 (0–999 scale): automated in-appetite pass, proceed to instant quote. Score 400–649: manual underwriting referral. Score < 400: rejected with error code SME-RISK-003, applicant directed to the commercial underwriting helpline.' },
          { id: 'BR-SME-004', category: 'SIC Mapping', rule: 'SIC codes not mapped to a Phase 1–2 sector category are routed to manual underwriting referral without blocking the application. Mapping table is owned by the Commercial Underwriting team and versioned separately from this spec.' },
          { id: 'BR-SME-005', category: 'Multi-Location', rule: 'Automated quoting supports up to 3 declared sites. A 4th or subsequent site triggers manual underwriting referral for the whole application, not just the additional sites.' },
          { id: 'BR-SME-006', category: 'Duty of Fair Presentation', rule: 'The proposal form must include a mandatory open-text prompt ("Is there anything else relevant to your risk that hasn\'t been covered above?") immediately before the final review step, to preserve sufficiency of prompting under Insurance Act 2015 s.3.' },
          { id: 'BR-SME-007', category: 'Data Retention', rule: 'CUE check logs and outcomes retained 7 years per the ABI CUE code of practice, independent of application status. Application content for rejected or abandoned applications minimised at year 2; CUE check log retained for the full 7 years. Automated purge job owned by the DPO.' },
        ],
        systemBehaviors: [
          {
            id: 'SB-SME-001',
            trigger: 'When the applicant submits a business name and SIC code',
            action: 'System calls the Companies House live API to resolve the registration number, company status, and registered address; pre-fills these fields and disables manual edit; if SIC code is unmapped, flags the application for BR-SME-004 routing without blocking form progress',
            errorBehavior: 'If Companies House API times out (> 5s) or returns 5xx: display "Companies House is temporarily unavailable — you can continue and we\'ll verify your details before binding", allow the applicant to proceed with manually entered business details, flag the application for a pre-bind verification step.',
          },
          {
            id: 'SB-SME-002',
            trigger: 'When the applicant submits the claims-history declaration',
            action: 'System cross-checks declared claims against the CUE database; discrepancies (undeclared claims found in CUE) are logged to a ClaimsMismatch record and routed to manual underwriting referral; matches are logged as a CUE check event per BR-SME-007',
            errorBehavior: 'If the CUE API is unavailable: hold the application at "awaiting verification" status, do not proceed to automated risk-appetite evaluation, alert the underwriting operations queue, notify the applicant that verification is in progress.',
          },
          {
            id: 'SB-SME-003',
            trigger: 'When the applicant submits identity and business details for risk scoring',
            action: 'System calls the Experian Commercial Delphi API with company and director-linked data under the documented legitimate-interest basis (DPIA-2026-014); receives a 0–999 confidence score; evaluates per BR-SME-003',
            errorBehavior: 'If the Experian API is unavailable or returns a non-200 response: set application status to awaiting_review, notify the manual review team, display "Risk assessment is temporarily unavailable — your application has been saved and our team will continue within 4 hours", do not reject automatically.',
          },
          {
            id: 'SB-SME-004',
            trigger: 'When the applicant clicks "Save and return later" on any step',
            action: 'System serialises the current form state to a SavedSession record; generates an encrypted, single-use return URL containing only a session token (no PII); emails the URL to the applicant\'s verified email address; records issuedAt for the 24-hour validity window',
            errorBehavior: 'If email delivery fails: display the full return URL on-screen with a copy button and a warning that email delivery failed; log the delivery failure to the DPO audit trail. Do not suppress the URL.',
          },
          {
            id: 'SB-SME-005',
            trigger: 'When an in-appetite risk completes the open-text prompt and reviews the quote',
            action: 'System generates an IPT-inclusive bindable quote from the pricing engine output; on bind confirmation, issues policy documents and schedule within 2 minutes; creates a CDD-equivalent underwriting record capturing all inputs used for the pricing decision',
            errorBehavior: 'If policy-document generation fails after bind confirmation: set policy status to bound_documents_pending, alert operations, do not expose the failure to the applicant — display "Your policy is confirmed; documents will arrive by email within 2 hours".',
          },
          {
            id: 'SB-SME-006',
            trigger: 'When a claims-history mismatch, out-of-appetite score, unmapped SIC code, or 4th-site declaration is detected',
            action: 'System does not reject the application; creates a referral record with the specific flag reason; routes to the manual underwriting queue; sets application status to awaiting_review; confirms to the applicant by email with a reference number and the 4-hour SLA statement',
            errorBehavior: 'If the manual referral queue is unavailable: log the routing failure, retain the application in awaiting_review status, alert the underwriting operations team; do not advance or reject the application automatically.',
          },
        ],
        regulatoryConstraints: [
          'Insurance Act 2015 s.3 duty of fair presentation: the proposal form must prompt sufficiently, including the mandatory open-text prompt (BR-SME-006)',
          'FCA ICOBS 6 product disclosure and ICOBS 8 claims-handling standards apply to all bound policies',
          'FCA Consumer Duty PS22/9 applies to SME policyholders under the small-business-customer scope extension (< £6.5M turnover)',
          'UK GDPR Article 6(1)(f) legitimate interest, documented under DPIA-2026-014, is the lawful basis for director-linked Experian Commercial Delphi checks',
          'ABI CUE code of practice governs all claims-history cross-checks and their retention (BR-SME-007)',
        ],
      },
      createdAt: new Date('2026-06-10T09:10:00Z'),
    },
    {
      id: 'ins-sl-sme-l4', specVersionId: SV_SME, layer: 'L4', schemaVersion: 2,
      content: {
        title: 'Data & Domain Model',
        entities: [
          {
            name: 'Application',
            description: 'Core record for each SME quote-to-bind attempt — created on first step submission',
            fields: [
              { name: 'id', type: 'UUID', notes: 'Primary key' },
              { name: 'sicCode', type: 'VARCHAR(5)', notes: 'Used for BR-SME-004 sector mapping and risk-appetite routing' },
              { name: 'status', type: 'ENUM(in_progress, awaiting_review, quoted, bound, rejected, abandoned)', notes: 'Drives UI state and BR eligibility checks' },
              { name: 'companiesHouseNumber', type: 'VARCHAR(8) NULLABLE', notes: 'Present once Companies House lookup succeeds' },
              { name: 'siteCount', type: 'INTEGER', notes: 'Drives BR-SME-005 multi-location cap check' },
              { name: 'submittedAt', type: 'TIMESTAMP NULLABLE', notes: 'Null until applicant reaches final review step' },
              { name: 'createdAt', type: 'TIMESTAMP', notes: 'Retention clock starts here per BR-SME-007' },
            ],
          },
          {
            name: 'RiskAssessment',
            description: 'Experian Commercial Delphi score and derived risk-appetite decision — one record per application',
            fields: [
              { name: 'applicationId', type: 'UUID FK→Application', notes: 'One-to-one' },
              { name: 'experianScore', type: 'INTEGER NULLABLE', notes: '0–999 confidence score — null until check completes' },
              { name: 'appetiteDecision', type: 'ENUM(in_appetite, manual_review, rejected)', notes: 'Derived from experianScore per BR-SME-003' },
              { name: 'shapExplanation', type: 'JSONB NULLABLE', notes: 'Feature contribution values surfaced to underwriters on manual review' },
            ],
          },
          {
            name: 'ClaimsHistoryDeclaration',
            description: 'Self-declared claims history plus CUE cross-check result',
            fields: [
              { name: 'applicationId', type: 'UUID FK→Application', notes: 'One-to-one' },
              { name: 'declaredClaims', type: 'JSONB[]', notes: 'Applicant-entered claims for the preceding 3 years' },
              { name: 'cueMatchStatus', type: 'ENUM(matched, mismatch, unavailable)', notes: 'Result of the CUE cross-check (BR-SME-002 / SB-SME-002)' },
              { name: 'claimsCount3yr', type: 'INTEGER', notes: 'Drives the BR-SME-002 mandatory-manual-review threshold' },
            ],
          },
          {
            name: 'CUECheckLog',
            description: 'Append-only log of every CUE database query — regulatory artifact under the ABI code of practice, retained 7 years independent of application outcome (BR-SME-007)',
            fields: [
              { name: 'applicationId', type: 'UUID FK→Application', notes: '' },
              { name: 'queriedAt', type: 'TIMESTAMP', notes: '' },
              { name: 'purpose', type: 'VARCHAR', notes: 'Fixed value: "SME underwriting claims history verification"' },
              { name: 'resultSummary', type: 'JSONB', notes: 'Non-PII summary of the CUE match outcome' },
            ],
          },
          {
            name: 'CompaniesHouseSnapshot',
            description: 'Point-in-time data fetched from the Companies House live API at business-name submission',
            fields: [
              { name: 'applicationId', type: 'UUID FK→Application', notes: 'One per application with a resolved CRN' },
              { name: 'companyName', type: 'VARCHAR', notes: 'Pre-filled into the application form — not editable' },
              { name: 'companyStatus', type: 'VARCHAR', notes: '' },
              { name: 'registeredAddress', type: 'JSONB', notes: 'Full address object from the Companies House response' },
              { name: 'fetchedAt', type: 'TIMESTAMP', notes: '' },
            ],
          },
          {
            name: 'SavedSession',
            description: 'Enables multi-session save-and-return — one record per save event, invalidated on first link access',
            fields: [
              { name: 'applicationId', type: 'UUID FK→Application', notes: '' },
              { name: 'tokenHash', type: 'VARCHAR', notes: 'bcrypt hash of the single-use token — raw token never stored, only emailed' },
              { name: 'usedAt', type: 'TIMESTAMP NULLABLE', notes: 'Null until first HTTP access' },
              { name: 'expiresAt', type: 'TIMESTAMP', notes: '24 hours from issuance' },
            ],
          },
        ],
        dataFlows: [
          'Applicant submits business name and SIC code → Companies House live API called → CompaniesHouseSnapshot stored → fields pre-filled in the form',
          'Applicant submits claims history → CUE cross-check called → CUECheckLog created → ClaimsHistoryDeclaration.cueMatchStatus set → mismatch routes to manual referral',
          'Applicant submits risk data → Experian Commercial Delphi API called → RiskAssessment.experianScore recorded → appetiteDecision derived per BR-SME-003',
          'appetiteDecision = in_appetite and claims/SIC/site checks pass → instant bindable quote generated from the pricing engine',
          'Any flag (mismatch, out-of-appetite, unmapped SIC, 4th site) → referral record created → routed to manual underwriting queue',
          'Application reaches a terminal state (bound, rejected, abandoned) → data minimisation clock started per BR-SME-007',
        ],
        retentionRules: [
          'CUE check logs and outcomes retained 7 years from queriedAt, independent of application status, per the ABI CUE code of practice',
          'Application content for rejected or abandoned applications minimised at year 2 from createdAt — only the CUECheckLog and RiskAssessment decision are retained',
          'Bound-policy application data retained per the standard FCA policy-record retention schedule (separate from this spec)',
          'Automated purge job owned by the DPO — runs nightly, processes records past their minimisation and retention dates',
        ],
      },
      createdAt: new Date('2026-06-10T09:15:00Z'),
    },
    {
      id: 'ins-sl-sme-l5', specVersionId: SV_SME, layer: 'L5', schemaVersion: 2,
      content: {
        title: 'Acceptance Criteria',
        criteria: [
          { id: 'AC-001', priority: 'MUST', given: 'An applicant enters a business name and a SIC code mapped to a Phase 1–2 sector', when: 'They submit the first step of the proposal form', then: 'The Companies House API returns registered name, address, and status within 3 seconds, and these fields are pre-filled and locked from manual edit. No manual entry fields are shown for company name, status, or registered address.' },
          { id: 'AC-002', priority: 'MUST', given: 'An applicant declares claims history that does not match the CUE database record', when: 'The CUE cross-check completes', then: 'The application is routed to the manual underwriting referral queue with a ClaimsMismatch flag, is not automatically rejected, and the applicant receives a reference number and the 4-hour SLA statement.' },
          { id: 'AC-003', priority: 'MUST', given: 'An Experian Commercial Delphi score below 400 is returned', when: 'The risk-assessment response is received', then: 'The applicant is shown error code SME-RISK-003 with an application reference number and the commercial underwriting helpline number. The application record is set to status "rejected" and no applicant personal data is displayed in the error message.' },
          { id: 'AC-004', priority: 'MUST', given: 'An applicant clicks "Save and continue later" at any step', when: 'The request is submitted', then: 'A single-use email link is dispatched within 60 seconds containing no applicant PII. A second click of the same link returns HTTP 410 Gone. If not accessed within 24 hours, the link returns HTTP 410 Gone and all session data is purged.' },
          { id: 'AC-005', priority: 'MUST', given: 'An in-appetite application reaches the final review step', when: 'The applicant confirms and binds the quote', then: 'Policy documents and an IPT-inclusive premium schedule are issued within 2 minutes of bind confirmation, with no underwriter involvement.' },
          { id: 'AC-006', priority: 'MUST', given: 'An applicant enters a 4th business site', when: 'The site is submitted', then: 'The entire application (not just the additional site) is routed to manual underwriting referral, and the applicant is shown a message explaining that multi-site applications above 3 locations require underwriter review.' },
          { id: 'AC-007', priority: 'MUST', given: 'An applicant reaches the final review step of the proposal form', when: 'The form is rendered', then: 'A mandatory open-text prompt "Is there anything else relevant to your risk that hasn\'t been covered above?" is displayed and must be explicitly acknowledged (left blank is a valid explicit answer) before the applicant can proceed to bind.' },
          { id: 'AC-008', priority: 'SHOULD', given: 'A SIC code entered by the applicant has no mapping to a Phase 1–2 sector category', when: 'The SIC code is submitted', then: 'The application proceeds without blocking, is flagged for manual underwriting referral per BR-SME-004, and the applicant is not shown any error suggesting the application failed.' },
        ],
        nfrs: [
          { id: 'NFR-001', category: 'Performance', given: 'The quote journey is under normal load (≤ 300 concurrent applicants)', when: 'A business name and SIC code are submitted to the Companies House API', then: 'The API response is received and the form pre-filled within 3 seconds at P95' },
          { id: 'NFR-002', category: 'Performance', given: 'The quote journey is under normal load', when: 'A risk assessment is submitted to the Experian Commercial Delphi API', then: 'The score is returned within 4 seconds at P95' },
          { id: 'NFR-003', category: 'Availability', given: 'Northgate standard business hours (07:00–20:00 UK time)', when: 'An applicant attempts to access the SME quote journey', then: 'The journey is available with ≥ 99.5% uptime measured monthly — planned maintenance windows excluded' },
          { id: 'NFR-004', category: 'Security', given: 'A save-and-return link has been clicked once', when: 'The same link URL is accessed a second time', then: 'The system returns HTTP 410 Gone within 100ms and no session data is returned — invalidation must occur before any OTP prompt is shown' },
          { id: 'NFR-005', category: 'Data Retention', given: 'A rejected or abandoned application has passed its year-2 minimisation date', when: 'The nightly DPO purge job runs', then: 'All application content fields are deleted while the CUECheckLog and RiskAssessment decision are retained for the full 7-year CUE retention period — the purge must complete within the same calendar day and produce an audit log entry' },
        ],
      },
      createdAt: new Date('2026-06-10T09:20:00Z'),
    },
  ]);

  // 13d. Sign-off workflow, approvals, and certificate
  await db.insert(signOffWorkflows).values({
    id: SOW_SME, specVersionId: SV_SME, specId: SPEC_SME, status: 'approved',
    requiredRoles: ['product_owner', 'tech_lead', 'compliance'],
    completedAt: new Date('2026-06-18T16:00:00Z'),
    createdAt: new Date('2026-06-10T10:00:00Z'), updatedAt: new Date('2026-06-18T16:00:00Z'),
  });

  await db.insert(signOffApprovals).values([
    {
      id: 'ins-soa-sme-001', workflowId: SOW_SME, reviewerRole: 'product_owner', reviewerId: ADMIN_USER,
      layersToReview: ['L1', 'L2', 'L3'], status: 'approved',
      slaDeadlineAt: new Date('2026-06-17T16:00:00Z'), approvedAt: new Date('2026-06-15T14:30:00Z'),
      notes: 'L1–L3 reviewed. Strategic intent is clear and KR links are accurate. Journey 3 (Save and Return) covers the edge case raised in the challenge ledger. Approved.',
      createdAt: new Date('2026-06-10T10:00:00Z'), updatedAt: new Date('2026-06-15T14:30:00Z'),
    },
    {
      id: 'ins-soa-sme-002', workflowId: SOW_SME, reviewerRole: 'tech_lead', reviewerId: ADMIN_USER,
      layersToReview: ['L2', 'L4', 'L5'], status: 'approved',
      slaDeadlineAt: new Date('2026-06-17T16:00:00Z'), approvedAt: new Date('2026-06-16T11:00:00Z'),
      notes: 'L2 scope is clearly bounded. L4 business rules are implementable and consistent with L5 ACs. BR-SME-002 CUE cross-check requirement is correctly specified. Acceptance criteria are testable. Approved.',
      createdAt: new Date('2026-06-10T10:00:00Z'), updatedAt: new Date('2026-06-16T11:00:00Z'),
    },
    {
      id: 'ins-soa-sme-003', workflowId: SOW_SME, reviewerRole: 'compliance', reviewerId: ADMIN_USER,
      layersToReview: ['L1', 'L2', 'L4'], status: 'approved',
      slaDeadlineAt: new Date('2026-06-18T16:00:00Z'), approvedAt: new Date('2026-06-18T15:45:00Z'),
      notes: 'Duty of fair presentation requirement correctly specified in L3 BR-SME-006 and L5 AC-007. CUE data-sharing obligations documented in L4 with the correct 7-year retention. Experian legitimate-interest basis referenced with DPIA citation. Approved with no conditions.',
      createdAt: new Date('2026-06-10T10:00:00Z'), updatedAt: new Date('2026-06-18T15:45:00Z'),
    },
  ]);

  await db.insert(approvalCertificates).values({
    id: CERT_SME, workflowId: SOW_SME, specVersionId: SV_SME,
    approversSnapshot: [
      { role: 'product_owner', reviewerId: ADMIN_USER, approvedAt: '2026-06-15T14:30:00Z', notes: 'Approved — L1–L3 verified.' },
      { role: 'tech_lead',     reviewerId: ADMIN_USER, approvedAt: '2026-06-16T11:00:00Z', notes: 'Approved — L2, L4, L5 verified.' },
      { role: 'compliance',    reviewerId: ADMIN_USER, approvedAt: '2026-06-18T15:45:00Z', notes: 'Approved — regulatory obligations and data retention verified.' },
    ],
    generatedAt: new Date('2026-06-18T16:00:00Z'),
  });

  // ── 14. Teams, modules, and spec-module assignments ─────────────────
  await db.insert(teams).values([
    { id: TEAM_CLAIMS, name: 'Motor & Home Claims',       description: 'Owns FNOL, claims handling, and settlement journeys for motor and home policyholders.', createdAt: NOW, updatedAt: NOW },
    { id: TEAM_UW,     name: 'Underwriting & Pricing',    description: 'Owns risk pricing models, underwriting rules, and pricing engine integrations.', createdAt: NOW, updatedAt: NOW },
    { id: TEAM_SME,    name: 'SME Commercial',            description: 'Owns the end-to-end digital quote-to-bind journey for SME commercial policyholders.', createdAt: NOW, updatedAt: NOW },
    { id: TEAM_FRAUD,  name: 'Claims Fraud & Financial Crime', description: 'Owns fraud detection, CUE data governance, and financial crime compliance controls.', createdAt: NOW, updatedAt: NOW },
  ]);

  await db.insert(teamMembers).values([
    // Claims — Fiona leads, Admin is a member (straddles Claims + Fraud)
    { id: 'ins-tm-claims-lead',  teamId: TEAM_CLAIMS, userId: USER_ID2,     role: 'lead',   createdAt: NOW },
    { id: 'ins-tm-claims-admin', teamId: TEAM_CLAIMS, userId: ADMIN_USER,   role: 'member', createdAt: NOW },
    // Underwriting & Pricing — Marcus leads, Admin member (straddles UW + SME)
    { id: 'ins-tm-uw-lead',      teamId: TEAM_UW,      userId: USER_ID3,    role: 'lead',   createdAt: NOW },
    { id: 'ins-tm-uw-admin',     teamId: TEAM_UW,      userId: ADMIN_USER,  role: 'member', createdAt: NOW },
    // SME Commercial — Priti leads, Admin member (straddle)
    { id: 'ins-tm-sme-lead',     teamId: TEAM_SME,     userId: USER_ID4,    role: 'lead',   createdAt: NOW },
    { id: 'ins-tm-sme-admin',    teamId: TEAM_SME,     userId: ADMIN_USER,  role: 'member', createdAt: NOW },
    // Fraud — Admin leads, Fiona member (straddle)
    { id: 'ins-tm-fraud-lead',   teamId: TEAM_FRAUD,   userId: ADMIN_USER,  role: 'lead',   createdAt: NOW },
    { id: 'ins-tm-fraud-fiona',  teamId: TEAM_FRAUD,   userId: USER_ID2,    role: 'member', createdAt: NOW },
  ]);

  await db.insert(modules).values([
    { id: MOD_FNOL,        name: 'FNOL Journey',              description: 'Digital first-notification-of-loss capture, photo triage, and repair-network booking.', domainNodeId: DOM_CLAIMS, teamId: TEAM_CLAIMS, status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: MOD_CLAIMS_OPS,  name: 'Claims Operations',         description: 'Manual review queues, escalation handling, and claims audit trail.', domainNodeId: DOM_CLAIMS, teamId: TEAM_FRAUD, status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: MOD_PRICING,     name: 'Risk Pricing Engine',       description: 'Motor and home risk pricing models, fairness monitoring, and pricing explainability.', domainNodeId: DOM_UW, teamId: TEAM_UW, status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: MOD_QUOTE_BIND,  name: 'SME Quote & Bind',          description: 'SME proposal capture, risk scoring, and instant bind for in-appetite risks.', domainNodeId: DOM_SME, teamId: TEAM_SME, status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: MOD_BROKER,      name: 'Broker Integration',        description: 'Broker panel data feeds, commission visibility, and referral routing.', domainNodeId: DOM_SME, teamId: TEAM_SME, status: 'active', createdAt: NOW, updatedAt: NOW },
  ]);

  await db.insert(specModuleAssignments).values([
    { id: `ins-sma-${SPEC_SME}-${MOD_QUOTE_BIND}`, specId: SPEC_SME, moduleId: MOD_QUOTE_BIND, role: 'owner',       createdAt: NOW },
    { id: `ins-sma-${SPEC_SME}-${MOD_BROKER}`,     specId: SPEC_SME, moduleId: MOD_BROKER,     role: 'contributor', createdAt: NOW },
    { id: `ins-sma-${SPEC_FNOL}-${MOD_FNOL}`,      specId: SPEC_FNOL, moduleId: MOD_FNOL,      role: 'owner',       createdAt: NOW },
    { id: `ins-sma-${SPEC_UW}-${MOD_PRICING}`,     specId: SPEC_UW,  moduleId: MOD_PRICING,    role: 'owner',       createdAt: NOW },
  ]);

  // ── 15. Change packages ───────────────────────────────────────────────
  await db.insert(changePackages).values([
    {
      id: 'ins-cp-sme-001',
      specId: SPEC_SME,
      type: 'feature',
      title: 'Sector-specific risk questionnaires for hospitality and construction SMEs',
      rationale: 'Phase 3 extends the automated risk-appetite engine to hospitality and construction sectors, which carry materially different risk profiles (footfall/liquor licensing for hospitality; site safety and subcontractor liability for construction) than the Phase 1–2 retail and professional-services baseline. Generic questions under-elicit sector-specific risk; a bespoke questionnaire per sector, reviewed by Underwriting, is required before these sectors can be safely automated. This directly extends the digital quote-to-bind completion KR to Phase 3 scope.',
      linkedKrId: 'ins-kr-sme-001',
      qualityDimension: null,
      status: 'design',
      createdById: ADMIN_USER,
      createdAt: new Date('2026-06-25T09:00:00Z'),
      updatedAt: new Date('2026-06-30T14:00:00Z'),
      mergedAt: null,
    },
    {
      id: 'ins-cp-sme-002',
      specId: SPEC_SME,
      type: 'tech_debt',
      title: 'Experian Commercial Delphi API v2 → v3 migration',
      rationale: 'Experian deprecates Commercial Delphi API v2 on 30 November 2026. v3 introduces a breaking change to the confidence-score scale (0–999 becomes 0–100) and adds a structured director-risk-flag field as a required response element. Migration is non-optional; failure means risk-scoring calls return 410 from 1 December. No new business logic — a like-for-like swap with score rescaling and updated field mapping.',
      linkedKrId: null,
      qualityDimension: 'reliability',
      status: 'in_keel',
      createdById: ADMIN_USER,
      createdAt: new Date('2026-06-15T10:00:00Z'),
      updatedAt: new Date('2026-07-05T09:00:00Z'),
      mergedAt: null,
    },
  ]);

  await db.insert(changePackageLayers).values([
    {
      id: 'ins-cpl-sme-001-l3',
      packageId: 'ins-cp-sme-001',
      layer: 'L3',
      schemaVersion: 2,
      content: {
        title: 'Business Rules & Constraints — delta',
        rules: [
          { id: 'BR-SME-008', category: 'Sector Risk', rule: 'Hospitality-sector applications must additionally capture liquor-licence status, maximum footfall capacity, and outdoor-seating exposure. Construction-sector applications must additionally capture subcontractor headcount, working-at-height exposure, and public-liability claims in the preceding 5 years (extended from the standard 3-year window given elevated sector risk).' },
          { id: 'BR-SME-009', category: 'Sector Risk', rule: 'Sector-specific questionnaire responses feed a sector risk multiplier applied to the base Experian Commercial Delphi score before the BR-SME-003 appetite thresholds are evaluated. The multiplier table is owned by the Commercial Underwriting team and versioned separately from this spec.' },
        ],
        systemBehaviors: [
          {
            id: 'SB-SME-007',
            trigger: 'When a SIC code maps to the hospitality or construction sector category',
            action: 'System renders the sector-specific questionnaire in addition to the standard proposal form; applies the BR-SME-009 risk multiplier to the RiskAssessment before appetite evaluation; stores questionnaire responses as a SectorRiskDeclaration record linked to the application',
            errorBehavior: 'If the sector questionnaire fails to load: block progression past the SIC-code step (unlike the general unmapped-SIC fallback in BR-SME-004) and display "This sector requires additional information we can\'t load right now — please try again shortly or call our commercial team".',
          },
        ],
        regulatoryConstraints: [
          'Sector-specific liability exposures (working-at-height, liquor licensing) must be reflected in the bound policy schedule per FCA ICOBS 6 product-disclosure requirements',
        ],
      },
      createdAt: new Date('2026-06-30T14:00:00Z'),
      updatedAt: new Date('2026-06-30T14:00:00Z'),
    },
    {
      id: 'ins-cpl-sme-002-l3',
      packageId: 'ins-cp-sme-002',
      layer: 'L3',
      schemaVersion: 2,
      content: {
        title: 'Business Rules & Constraints — delta',
        rules: [
          { id: 'BR-SME-003-v2', category: 'Risk Scoring', rule: 'Replaces BR-SME-003. Experian Commercial Delphi v3 uses a 0–100 confidence scale. Score ≥ 65: automated in-appetite pass. Score 40–64: manual underwriting referral. Score < 40: rejected with error SME-RISK-003. The v3 director-risk-flag field, when present and "elevated", forces manual referral regardless of numeric score.' },
        ],
        systemBehaviors: [
          {
            id: 'SB-SME-003-v2',
            trigger: 'When Experian Commercial Delphi v3 check completes (replaces SB-SME-003)',
            action: 'System receives the v3 response; reads confidenceScore (0–100) and the directorRiskFlag field; applies BR-SME-003-v2 thresholds; proceeds as before. Stores the raw v3 response in RiskAssessment.experianRawV3 alongside the legacy score mapped to the old scale (multiply by 9.99) for audit-trail continuity.',
            errorBehavior: 'Same as SB-SME-003. Additionally: if the v3 response schema omits the directorRiskFlag field, treat it as "elevated" and route to manual referral — never assume a clean flag.',
          },
        ],
        regulatoryConstraints: [],
      },
      createdAt: new Date('2026-07-05T09:00:00Z'),
      updatedAt: new Date('2026-07-05T09:00:00Z'),
    },
  ]);

  // ── 16. Challenges (unified adversarial system) ─────────────────────
  await db.insert(challenges).values([
    // UW — blocking: residual indirect-discrimination risk (mirrors redTeamFindings entry)
    {
      id: 'ins-ch-uw-001', specId: SPEC_UW, source: 'ai_red_team', type: 'regulatory',
      severity: 'high', phase: 'red_team', isBlocking: true,
      title: 'Residual indirect-discrimination risk via vehicle-registration-area proxy feature',
      description: 'Removing postcode-derived features addresses the ethnicity-correlation finding from the November 2025 fairness audit, but the retrained feature set retains a "vehicle registration region" field showing similar correlation strength for several protected-characteristic proxy groups per the shadow-mode SHAP output.',
      suggestion: 'Run a formal disparate-impact statistical test on the retained feature set before Phase 2 cutover, with sign-off from Model Validation and Legal.',
      status: 'open', sessionId: SESS_UW, dimensionIndex: null,
      createdAt: new Date('2026-07-17T14:00:00Z'), updatedAt: new Date('2026-07-17T14:00:00Z'),
    },
    // UW — non-blocking: conversion metric gaming risk
    {
      id: 'ins-ch-uw-002', specId: SPEC_UW, source: 'ai_red_team', type: 'design_risk',
      severity: 'medium', phase: 'red_team', isBlocking: false,
      title: 'Conversion KR gaming risk via aggressive quote-only pricing',
      description: 'The "quote-to-bind conversion rate 34%" KR is measured purely by bind events and does not distinguish genuinely fairly-priced accepted quotes from opportunistically underpriced ones, which would inflate near-term conversion while degrading loss ratio.',
      suggestion: 'Pair the conversion KR with a loss-ratio-on-new-business tripwire reviewed monthly during Phase 2 and Phase 3.',
      status: 'open', sessionId: SESS_UW, dimensionIndex: null,
      createdAt: new Date('2026-07-17T14:15:00Z'), updatedAt: new Date('2026-07-17T14:15:00Z'),
    },
    // UW — author-raised challenge
    {
      id: 'ins-ch-uw-003', specId: SPEC_UW, source: 'author', type: 'technical',
      severity: 'low', phase: 'red_team', isBlocking: false,
      title: 'No rollback plan defined for Phase 3 full motor cutover',
      description: 'Phase 3 (1 September 2026) is described as a full motor new-business cutover with no holdout group or rollback mechanism, unlike Phase 1–2 which are traffic-percentage-gated. A full cutover with no experiment framework risks large-scale mispricing exposure with no quick rollback path.',
      suggestion: 'Define a 10% holdout group running the legacy GLM for 4 weeks post-cutover, measured against the same Gini and conversion metrics, before fully retiring the legacy model.',
      status: 'open', sessionId: null, dimensionIndex: null,
      createdAt: new Date('2026-07-18T09:00:00Z'), updatedAt: new Date('2026-07-18T09:00:00Z'),
    },
    // FNOL — author-raised, open
    {
      id: 'ins-ch-fnol-001', specId: SPEC_FNOL, source: 'author', type: 'assumption',
      severity: 'medium', phase: 'foundation_input', isBlocking: false,
      title: 'Tractable damage-triage accuracy assumption untested at Northgate scale',
      description: 'The spec assumes Tractable AI achieves ≥ 92% agreement with human engineer assessment for damage severity. This figure is drawn from Tractable\'s published benchmarks, not a Northgate-specific pilot. If actual agreement is materially lower, the £5,000 automatic repair-booking threshold will misclassify claims and increase re-triage volume, undermining the settlement-time benefit case.',
      suggestion: 'Run a 4-week shadow-mode pilot comparing Tractable classifications against engineer assessments on live Northgate claims before Phase 1 launch. Block Phase 1 if observed agreement is below 85%.',
      status: 'open', sessionId: null, dimensionIndex: null,
      createdAt: new Date('2026-07-19T16:00:00Z'), updatedAt: new Date('2026-07-19T16:00:00Z'),
    },
  ]);

  // ── 17. Context library (Northgate Insurance corpus) ──────────────────
  const corpusSeed = [
    {
      id: 'ins-corpus-001', fileName: 'northgate-strategy.md', tier: 'enterprise' as const,
      content: [
        '# Northgate Insurance Group — Strategic Objectives FY2026',
        '',
        '## Mission',
        'Become the UK\'s most trusted digital-first general insurer — combining fast, fair claims handling with pricing that is demonstrably accurate and demonstrably fair.',
        '',
        '## Enterprise OKRs (December 2026)',
        '- O1: Claims NPS >= 65 (currently 48). #1 NPS detractor: claims handling speed (Q3 2025 survey n=9,600).',
        '- O2: Combined Operating Ratio <= 93% (currently 97.8%). Driven by adverse selection from pricing inaccuracy and claims handling cost.',
        '- O3: Digital self-service adoption >= 70% (currently 41%). Primary blocker: FNOL and SME quote journeys still default to phone.',
        '',
        '## Digital Claims & Policy Platform OKRs',
        '- Platform availability >= 99.9% rolling 30 days (currently 99.82%)',
        '- Straight-through-processing claims rate >= 55% by Q4 2026 (currently 33%)',
        '',
        '## Personal Lines OKRs (Q3 2026)',
        '- FNOL digital completion 75% (currently 41%)',
        '- Motor renewal retention 82% (currently 74%)',
        '- New-business quote conversion 34% (currently 24%)',
        '',
        '## Commercial & SME Lines OKRs (Q4 2026)',
        '- SME quote-to-bind cycle time <= 2 days (currently 6.5 days)',
        '- Commercial GWP growth +18% YoY (currently +6%)',
        '',
        '## Domain KRs',
        'Motor & Home Claims: FNOL STP rate 60% by Q2 2026 (currently 33%); average settlement time <= 5 days.',
        'Motor & Home Underwriting: pricing model Gini >= 0.62 (currently 0.54); quote conversion 34%.',
        'Renewals & Retention: retention 82% (currently 74%); digital renewal completion 68% (currently 45%).',
        'SME Commercial Underwriting: digital quote-to-bind completion 70% (currently 38%); cycle time <= 2 days.',
        'Claims Fraud Detection: identified-fraud detection rate >= 18% (currently 11%); false-positive rate <= 8% (currently 13.5%).',
        '',
        '## Regulatory Environment',
        'Active playbook: insurance. Key obligations: FCA ICOBS, FCA Consumer Duty PS22/9, FCA General Insurance Pricing Practices (PS21/5), Insurance Act 2015, Equality Act 2010, UK GDPR, ABI CUE code of practice.',
        'FCA September 2025 supervisory letter: pricing model indirect-discrimination risk flagged — remediation in progress via spec-uw-001.',
        'PRA/FCA joint portfolio letter Nov 2025: SME underwriting cycle time flagged as a market-wide friction point — remediation plan required.',
      ].join('\n'),
    },
    {
      id: 'ins-corpus-002', fileName: 'regulatory-framework.md', tier: 'enterprise' as const,
      content: [
        '# Northgate Insurance Group — UK Regulatory Framework',
        '',
        '## FCA ICOBS (Insurance: Conduct of Business Sourcebook)',
        'ICOBS 6: product disclosure — customers must receive clear information before purchase.',
        'ICOBS 8: claims handling — claims must be handled promptly, fairly, and without unreasonable dispute; unreasonable rejection is a reportable conduct issue.',
        '',
        '## FCA Consumer Duty (PS22/9)',
        'Effective 31 July 2023. Applies to retail policyholders and to SME "small business customers" (< £6.5M turnover) under the Duty\'s scope extension.',
        'Four outcomes: products and services, price and value, consumer understanding, consumer support.',
        'Price and Value: annual fair-value assessment required for every product line, including pricing models.',
        '',
        '## FCA General Insurance Pricing Practices (PS21/5)',
        'Effective January 2022. Prohibits "price walking" — new business and renewal pricing must not differ for equivalent risk absent a permitted rating factor.',
        'KNOWN ISSUE: legacy GLM pricing model (2019, recalibrated 2022) uses postcode-derived features correlated with protected characteristics — remediation via spec-uw-001, not yet fully resolved (see red-team finding on vehicle-registration-area proxy).',
        '',
        '## Equality Act 2010',
        's.29: services must not directly or indirectly discriminate against protected characteristics. Indirect discrimination via correlated proxy features is in scope even without explicit protected-characteristic data use.',
        '',
        '## Insurance Act 2015',
        's.3: duty of fair presentation. Consumer policyholders have disclosure duty limited by the insurer\'s prompting; commercial (SME) policyholders bear the full disclosure duty but the insurer must still prompt sufficiently for the duty to be meaningfully dischargeable.',
        '',
        '## PRA Model Risk Management (SS1/23)',
        'Material pricing and reserving model changes require independent Model Validation sign-off, explainability, and documented governance before production deployment.',
        '',
        '## UK GDPR & Data Protection Act 2018',
        'Article 6(1)(f) legitimate interest: used for director-linked commercial credit checks (Experian Commercial Delphi) — requires a documented balancing test and DPIA.',
        'Data minimisation (Article 5(1)(c)): collect only what is necessary; SME application content minimised at year 2, CUE logs retained separately for 7 years.',
        '',
        '## ABI CUE (Claims and Underwriting Exchange) Code of Practice',
        'All CUE database queries must be logged with purpose and retained per the ABI data-sharing agreement — 7-year retention independent of the general FCA claims-record retention floor.',
        'Unauthorised bulk CUE queries are a reportable data-governance breach.',
        '',
        '## Insurance Premium Tax (IPT)',
        'Standard rate 12% (higher rate 20% for specified categories, not applicable to Northgate\'s motor/home/SME liability lines). All customer-facing quotes must display IPT-inclusive premium.',
      ].join('\n'),
    },
    {
      id: 'ins-corpus-003', fileName: 'tech-architecture.md', tier: 'application' as const,
      content: [
        '# Northgate Insurance Group — Technology Architecture',
        '',
        '## Core Claims & Policy Platform',
        'Claims: Guidewire ClaimCenter. Policy administration: Guidewire PolicyCenter.',
        'API layer: internal REST over mTLS. No direct DB access — all via Guidewire APIs.',
        'Event bus: Kafka (claims events, policy events). Consumers subscribe to topic streams.',
        'Deployment: Azure UK South primary, UK West DR.',
        '',
        '## Channel Stack',
        '- Web: React (customer portal, launched 2023). Angular 16 (broker portal, legacy).',
        '- API gateway: Kong with mTLS. Rate limiting: 80 req/s per client app.',
        '- Auth: Okta (SSO, MFA). Customer-facing auth: WorkOS.',
        '',
        '## Claims Infrastructure',
        '- FNOL: Guidewire ClaimCenter session logs, current digital form launched 2023.',
        '- Damage triage: Tractable AI (photo-based severity classification), 90-second SLA.',
        '- Repair network: Solera/Enterprise repair-network booking API.',
        '',
        '## Underwriting & Pricing Stack',
        '- Pricing engine: in-house GLM (2019, recalibrated 2022) — retrain in progress (spec-uw-001, GBM replacement).',
        '- Business verification: Companies House live API (no caching for CDD-equivalent purposes).',
        '- Commercial risk scoring: Experian Commercial Delphi API v2 (deprecating November 2026 — v3 migration required, 0-999 scale becomes 0-100).',
        '- Claims history: CUE (Claims and Underwriting Exchange) database, ABI-governed access.',
        '- Model validation: internal Actuarial Model Validation team, quarterly fairness re-audit cadence.',
        '',
        '## Data & Analytics',
        '- Data warehouse: Snowflake (Azure UK South). 24-hour freshness SLA.',
        '- A/B testing: LaunchDarkly feature flags. Observability: Datadog APM.',
        '',
        '## Key Constraints',
        '- No production data in dev/staging (FCA requirement).',
        '- PII encrypted at rest (AES-256) and in transit (TLS 1.3 minimum).',
        '- CUE database: query volume capped under the ABI data-sharing agreement — bulk queries require Compliance pre-approval.',
        '- Guidewire ClaimCenter: quarterly release train, 6-week change-freeze before each release.',
      ].join('\n'),
    },
    {
      id: 'ins-corpus-004', fileName: 'product-business-rules.md', tier: 'application' as const,
      content: [
        '# Northgate Insurance Group — Product Business Rules',
        '',
        '## FNOL Eligibility',
        'BR-FNOL-001: Automated FNOL — single-vehicle non-fault claims under damage-value threshold (phased: £5,000 then £10,000).',
        'BR-FNOL-002: Personal-injury claims always route to manual claims handling — never automated.',
        'BR-FNOL-003: Policyholders under 21 route to manual triage regardless of claim value (fraud-risk cohort).',
        '',
        '## Underwriting & Pricing',
        'BR-UW-001: Motor/home pricing must not differ between new business and renewal for equivalent risk absent a permitted rating factor (FCA PS21/5).',
        'BR-UW-002: Any pricing model change requires a documented fairness audit and PRA-aligned Model Validation sign-off before deployment.',
        'BR-UW-003: Postcode-derived features are prohibited in the retrained pricing model pending full disparate-impact remediation.',
        '',
        '## SME Commercial Underwriting',
        'BR-SME-001 through BR-SME-007: see spec-sme-001 L3 layer for the full, current rule set (Companies House pre-fill, CUE cross-check, Experian Commercial Delphi thresholds, multi-location cap, duty-of-fair-presentation prompting, CUE retention).',
        '',
        '## Claims Fraud',
        'BR-FRAUD-001: All CUE database queries must be logged with purpose per the ABI code of practice.',
        'BR-FRAUD-002: Suspected-fraud referrals require a documented reason code and are never auto-declined without human review.',
        '',
        '## Data Retention',
        'BR-RET-001: CUE check logs retained 7 years independent of application/claim outcome (ABI code of practice).',
        'BR-RET-002: General policy and claims records retained per the FCA regulatory retention floor (separate schedule, minimum 6 years).',
        'BR-RET-003: SME rejected/abandoned application content minimised at year 2; CUE logs and risk-decision data retained for the full 7 years.',
        '',
        '## Access Control',
        'BR-ACL-001: Compliance must pre-approve any bulk CUE query outside the standard per-application check pattern.',
        'BR-ACL-002: Pricing model changes require Model Validation and Legal sign-off before any production traffic exposure, including shadow mode.',
      ].join('\n'),
    },
    {
      id: 'ins-corpus-005', fileName: 'prior-decisions.md', tier: 'product' as const,
      content: [
        '# Northgate Insurance Group — Prior Product Decisions',
        '',
        '## Digital FNOL Launch (Published Q1 2023)',
        'Introduced the first digital FNOL form, replacing phone-only claims reporting.',
        'Key decisions:',
        '- Free-text incident description field, no guided prompts, no mandatory photo capture.',
        '- Known limitation: 44% abandonment before submission (usability testing, September 2025). Root cause behind spec-fnol-001.',
        '',
        '## GLM Pricing Model Recalibration (Published Q2 2022)',
        'Recalibrated the 2019 GLM pricing model without changing the underlying feature set.',
        'Key decisions:',
        '- Postcode-derived features retained from the original 2019 build.',
        '- Fairness audit not performed at recalibration time — gap identified by the November 2025 Actuarial Function audit, driving spec-uw-001.',
        '',
        '## Experian Commercial Delphi Integration (Published Q3 2024)',
        'Integrated Experian Commercial Delphi v2 for SME risk scoring, replacing manual credit reference checks.',
        'Key decisions:',
        '- 0-999 confidence scale, thresholds at 75/50/<50 (legacy — since revised, see spec-sme-001 BR-SME-003).',
        '- v3 API migration deferred — Experian v2 deprecation confirmed November 2026. Migration change package (cp-ins-002) in progress.',
        '',
        '## Architecture Decision Log',
        'ADR-001: Companies House data must be a live API call — cached data not permissible for underwriting decisions.',
        'ADR-002: Guidewire ClaimCenter quarterly release train — no FNOL feature ships outside a scheduled release window.',
        'ADR-003: Postcode-derived pricing features are architectural debt pending the spec-uw-001 GBM rebuild — do not reintroduce in any interim pricing change.',
        'ADR-004: CUE query volume is capped under the ABI agreement — any feature adding CUE calls requires a volume-impact assessment before build.',
        'ADR-005: Scotland and Northern Ireland excluded from SME Phase 1-2 — data-source and underwriting-rule parity work not yet complete for those jurisdictions.',
        '',
        '## SME Commercial Quote & Bind (Published Q2 2026)',
        'Companies House pre-fill + CUE cross-check + Experian Commercial Delphi + structured claims declaration.',
        'Key outcomes: cycle time 6.5 days -> under 2 days for in-appetite Phase 1-2 risks, digital completion 38% -> on track for 70%.',
        'Experian v2 still in use — v3 migration required by November 2026 before Experian deprecates v2 (cp-ins-002, status in_keel).',
        'Open feature change package (cp-ins-001): hospitality/construction sector questionnaires for Phase 3 expansion.',
      ].join('\n'),
    },
  ];

  for (const seed of corpusSeed) {
    await db.insert(corpusFiles).values({
      id: seed.id,
      fileName: seed.fileName,
      tier: seed.tier,
      content: seed.content,
      fileSize: seed.content.length,
      uploadedBy: ADMIN_USER,
    });
  }

  // ── 18. Current-state baseline items (derived from the corpus above) ────
  await db.insert(baselineItems).values([
    // Business rules — product-business-rules.md
    { id: 'bl-fnol-001', domainNodeId: DOM_CLAIMS, kind: 'business_rule', stableKey: 'BR-FNOL-001', summary: 'Automated FNOL limited to single-vehicle non-fault claims under the damage-value threshold (phased: £5,000 then £10,000).', sourceFile: 'product-business-rules.md', freshnessDate: '2026-07-10', confidence: 'high', status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: 'bl-fnol-002', domainNodeId: DOM_CLAIMS, kind: 'business_rule', stableKey: 'BR-FNOL-002', summary: 'Personal-injury claims always route to manual claims handling — never automated.', sourceFile: 'product-business-rules.md', freshnessDate: '2026-07-10', confidence: 'high', status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: 'bl-fnol-003', domainNodeId: DOM_CLAIMS, kind: 'business_rule', stableKey: 'BR-FNOL-003', summary: 'Policyholders under 21 route to manual triage regardless of claim value (fraud-risk cohort).', sourceFile: 'product-business-rules.md', freshnessDate: '2026-07-10', confidence: 'high', status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: 'bl-uw-001', domainNodeId: DOM_UW, kind: 'business_rule', stableKey: 'BR-UW-001', summary: 'Motor/home pricing must not differ between new business and renewal for equivalent risk absent a permitted rating factor (FCA PS21/5).', sourceFile: 'product-business-rules.md', freshnessDate: '2026-07-10', confidence: 'high', status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: 'bl-fraud-001', domainNodeId: DOM_FRAUD, kind: 'business_rule', stableKey: 'BR-FRAUD-001', summary: 'All CUE database queries must be logged with purpose per the ABI code of practice.', sourceFile: 'product-business-rules.md', freshnessDate: '2026-07-10', confidence: 'high', status: 'active', createdAt: NOW, updatedAt: NOW },
    // Decisions — prior-decisions.md
    { id: 'bl-adr-001', domainNodeId: null, kind: 'decision', stableKey: 'ADR-001', summary: 'Companies House data must be a live API call — cached data not permissible for underwriting decisions.', sourceFile: 'prior-decisions.md', freshnessDate: '2026-07-10', confidence: 'high', status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: 'bl-adr-002', domainNodeId: DOM_CLAIMS, kind: 'decision', stableKey: 'ADR-002', summary: 'Guidewire ClaimCenter quarterly release train — no FNOL feature ships outside a scheduled release window.', sourceFile: 'prior-decisions.md', freshnessDate: '2026-07-10', confidence: 'high', status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: 'bl-adr-003', domainNodeId: DOM_UW, kind: 'decision', stableKey: 'ADR-003', summary: 'Postcode-derived pricing features are architectural debt pending the spec-uw-001 GBM rebuild — do not reintroduce in any interim pricing change.', sourceFile: 'prior-decisions.md', freshnessDate: '2026-07-10', confidence: 'high', status: 'active', createdAt: NOW, updatedAt: NOW },
    // Journey steps — FNOL digital journey as documented in the corpus
    { id: 'bl-js-fnol-001', domainNodeId: DOM_CLAIMS, kind: 'journey_step', stableKey: 'JS-FNOL-001', summary: 'Claimant reports the incident via the digital FNOL form (free-text description, no guided prompts, no mandatory photo capture) — 44% abandonment before submission.', detail: 'Current digital form launched 2023 on Guidewire ClaimCenter; usability testing September 2025 identified abandonment root cause behind spec-fnol-001.', sourceFile: 'prior-decisions.md', freshnessDate: '2026-07-10', confidence: 'medium', status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: 'bl-js-fnol-002', domainNodeId: DOM_CLAIMS, kind: 'journey_step', stableKey: 'JS-FNOL-002', summary: 'Damage triage via Tractable AI photo-based severity classification under a 90-second SLA, feeding Solera/Enterprise repair-network booking.', sourceFile: 'tech-architecture.md', freshnessDate: '2026-07-10', confidence: 'medium', status: 'active', createdAt: NOW, updatedAt: NOW },
    // Entity — core platform
    { id: 'bl-ent-claim-001', domainNodeId: DOM_CLAIMS, kind: 'entity', stableKey: 'ENT-CLAIM-001', summary: 'Claim — managed in Guidewire ClaimCenter; all access via internal REST APIs over mTLS, no direct DB access. Claims events published on Kafka.', sourceFile: 'tech-architecture.md', freshnessDate: '2026-07-10', confidence: 'high', status: 'active', createdAt: NOW, updatedAt: NOW },
    // Metric — strategy
    { id: 'bl-met-stp-001', domainNodeId: DOM_CLAIMS, kind: 'metric', stableKey: 'MET-FNOL-STP-001', summary: 'FNOL straight-through processing rate — currently 33%, target 60% by Q2 2026.', sourceFile: 'northgate-strategy.md', freshnessDate: '2026-07-10', confidence: 'high', status: 'active', createdAt: NOW, updatedAt: NOW },
  ]);

  console.log('✓ Northgate Insurance Group seed complete');
  console.log(JSON.stringify({
    tenant: TENANT_ID,
    portfolioNodes: 9, keyResults: 20, guardrails: 6,
    specs: 3, foundationDimensions: 27, elicitationSessions: 3, assumptions: 7,
    challenges: 4, challengeLedger: 7, specVersions: 2, specLayers: 5, redTeamFindings: 2,
    smePacks: 1, smeQuestions: 3, signOffWorkflow: 1, signOffApprovals: 3, approvalCertificate: 1,
    teams: 4, modules: 5, specModuleAssignments: 4,
    changePackages: 2, changePackageLayers: 2,
    corpusFiles: 5, baselineItems: 12,
  }, null, 2));
  console.log('\nVisit http://localhost:3000/dashboard to view the seeded data.');

  process.exit(0);
}

main().catch((err) => { console.error('Insurance seed failed:', err); process.exit(1); });
