import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { requireAuth } from '@/lib/auth/requireAuth';
import {
  getTenantDb, globalDb,
  tenants,
  portfolioNodes, keyResults, guardrails,
  specs, foundationInputs, foundationDimensions,
  elicitationSessions, assumptions, challengeLedger,
  specVersions, specLayers, redTeamFindings,
  signOffWorkflows, signOffApprovals, approvalCertificates,
  smePacks, smeQuestions, smeAnswers,
  teams, teamMembers, modules, specModuleAssignments,
  changePackages, changePackageLayers,
  challenges, users, corpusFiles,
} from '@crucible/db';

const TENANT_ID = 'local-tenant-001';
const USER_ID  = 'dev-user-001';
const USER_ID2 = 'dev-user-002';
const USER_ID3 = 'dev-user-003';
const USER_ID4 = 'dev-user-004';

const NOW = new Date('2026-07-12T09:00:00Z');
const VALID_UNTIL = new Date('2027-06-30T00:00:00Z');

// Node IDs
const ENT = 'ent-meridian-001';
const PORT = 'port-digital-001';
const PROD_RETAIL = 'prod-retail-001';
const PROD_BIZ = 'prod-business-001';
const DOM_PAY = 'dom-payments-001';
const DOM_CA = 'dom-current-001';
const DOM_SAV = 'dom-savings-001';
const DOM_SME = 'dom-sme-001';
const DOM_TRADE = 'dom-trade-001';

// Spec IDs
const SPEC_PAY = 'spec-payments-001';
const SPEC_CA = 'spec-ca-001';
const SPEC_SME = 'spec-sme-001';

// Team / Module IDs
const TEAM_IDENTITY   = 'team-identity-001';
const TEAM_SME        = 'team-sme-001';
const TEAM_PAYMENTS   = 'team-payments-001';
const TEAM_CA         = 'team-ca-001';
const MOD_KYC         = 'mod-kyc-001';
const MOD_APPLICATION = 'mod-application-001';
const MOD_OPS         = 'mod-ops-001';
const MOD_OBPAY       = 'mod-obpay-001';
const MOD_MOBILE      = 'mod-mobile-001';

// Other IDs
const FI_PAY = 'fi-payments-001';
const FI_CA = 'fi-ca-001';
const FI_SME = 'fi-sme-001';
const SESS_PAY = 'sess-payments-001';
const SESS_CA = 'sess-ca-001';
const SESS_SME = 'sess-sme-001';
const SV_CA = 'sv-ca-001';
const SV_SME = 'sv-sme-001';
const SOW_SME = 'sow-sme-001';
const CERT_SME = 'cert-sme-001';
const PACK_PAY = 'pack-payments-001';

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

function dim(
  prefix: string,
  fiId: string,
  idx: number,
  content: string,
  conf: number,
  ts: Date,
) {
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

export async function POST() {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Seed is disabled in production' }, { status: 403 });
  }
  const session = await requireAuth();
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const db = getTenantDb(TENANT_ID);

  // ── 1. Clear all tenant data (preserve auditLog) ────────────────────────
  await db.delete(corpusFiles);
  await db.delete(changePackageLayers);
  await db.delete(changePackages);
  await db.delete(specModuleAssignments);
  await db.delete(modules);
  await db.delete(teamMembers);
  await db.delete(teams);
  await db.delete(smeAnswers);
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

  // ── 2. Update tenant ─────────────────────────────────────────────────────
  await globalDb
    .update(tenants)
    .set({ activePlaybook: 'banking', zdrAgreement: true, zdrAgreedAt: NOW, updatedAt: NOW })
    .where(eq(tenants.id, TENANT_ID));

  // ── 3. Portfolio nodes ───────────────────────────────────────────────────
  await db.insert(portfolioNodes).values([
    {
      id: ENT, name: 'Meridian Bank Group', level: 'enterprise', parentNodeId: null,
      objectiveText: 'Become the UK\'s most recommended retail and business bank — Digital NPS ≥ 68, SME NPS ≥ 42, revenue per digital user £380/yr by December 2026.',
      ownerId: USER_ID, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'banking', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: PORT, name: 'Digital Banking Platform', level: 'portfolio', parentNodeId: ENT,
      objectiveText: 'Deliver a digital-first banking experience that retains 95%+ of active users, reduces support cost per user by 20%, and grows revenue per digital user to £380/yr by Q4 2026.',
      ownerId: USER_ID, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'banking', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: PROD_RETAIL, name: 'Retail Banking', level: 'product', parentNodeId: PORT,
      objectiveText: 'Grow retail active user base to 2.8M and reduce churn below 4.2% through best-in-class mobile experience and payments reliability by Q3 2026.',
      ownerId: USER_ID, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'banking', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: PROD_BIZ, name: 'Business Banking', level: 'product', parentNodeId: PORT,
      objectiveText: 'Increase SME acquisition by 35% and grow business banking revenue per relationship to £4,800 by Q4 2026 through faster onboarding and digital-first servicing.',
      ownerId: USER_ID, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'banking', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: DOM_PAY, name: 'Payments & Transfers', level: 'domain', parentNodeId: PROD_RETAIL,
      objectiveText: 'Achieve domestic payment failure rate < 0.02% and increase international payment tracking adoption above 65% by Q2 2026.',
      ownerId: USER_ID, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'banking', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: DOM_CA, name: 'Current Account Experience', level: 'domain', parentNodeId: PROD_RETAIL,
      objectiveText: 'Increase mobile app feature adoption to 78% of active current account holders and reduce account management support calls by 30% by Q3 2026.',
      ownerId: USER_ID, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'banking', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: DOM_SAV, name: 'Savings & Interest', level: 'domain', parentNodeId: PROD_RETAIL,
      objectiveText: 'Grow savings pot adoption to 52% of current account holders and increase average savings balance to £3,200 by Q4 2026.',
      ownerId: USER_ID, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'banking', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: DOM_SME, name: 'SME Onboarding', level: 'domain', parentNodeId: PROD_BIZ,
      objectiveText: 'Increase digital onboarding completion rate from 62% to 85% for sole traders and limited companies (≤ 50 employees) by Q2 2026 with no increase in fraud charge-offs.',
      ownerId: USER_ID, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'banking', createdAt: NOW, updatedAt: NOW,
    },
    {
      id: DOM_TRADE, name: 'Trade Finance', level: 'domain', parentNodeId: PROD_BIZ,
      objectiveText: 'Digitise 40% of trade finance document collection and reduce letter of credit processing time from 4 days to 1 day by Q4 2026.',
      ownerId: USER_ID, validUntil: VALID_UNTIL, status: 'active', activePlaybook: 'banking', createdAt: NOW, updatedAt: NOW,
    },
  ]);

  // ── 4. Key results ───────────────────────────────────────────────────────
  await db.insert(keyResults).values([
    // Enterprise
    { id: 'kr-ent-001', nodeId: ENT, name: 'Digital NPS ≥ 68 by December 2026', target: 68, current: 54, unit: 'NPS score', contributionWeightPct: 40, createdAt: NOW, updatedAt: NOW },
    { id: 'kr-ent-002', nodeId: ENT, name: 'SME NPS ≥ 42 by December 2026', target: 42, current: 31, unit: 'NPS score', contributionWeightPct: 30, createdAt: NOW, updatedAt: NOW },
    { id: 'kr-ent-003', nodeId: ENT, name: 'Revenue per digital user ≥ £380/yr by Q4 2026', target: 380, current: 298, unit: '£/yr', contributionWeightPct: 30, createdAt: NOW, updatedAt: NOW },
    // Portfolio
    { id: 'kr-port-001', nodeId: PORT, name: 'Platform availability ≥ 99.95% rolling 30 days', target: 99.95, current: 99.87, unit: '%', contributionWeightPct: 50, createdAt: NOW, updatedAt: NOW },
    { id: 'kr-port-002', nodeId: PORT, name: 'Active digital users 3.1M by Q4 2026', target: 3.1, current: 2.14, unit: 'M users', contributionWeightPct: 50, createdAt: NOW, updatedAt: NOW },
    // Retail Banking
    { id: 'kr-retail-001', nodeId: PROD_RETAIL, name: 'App active users 2.8M by Q3 2026', target: 2.8, current: 2.14, unit: 'M users', contributionWeightPct: 35, createdAt: NOW, updatedAt: NOW },
    { id: 'kr-retail-002', nodeId: PROD_RETAIL, name: 'Retail churn rate < 4.2% by Q3 2026', target: 4.2, current: 5.8, unit: '%', inverse: true, contributionWeightPct: 35, createdAt: NOW, updatedAt: NOW },
    { id: 'kr-retail-003', nodeId: PROD_RETAIL, name: 'Domestic payments failure rate < 0.05%', target: 0.05, current: 0.09, unit: '%', inverse: true, contributionWeightPct: 30, createdAt: NOW, updatedAt: NOW },
    // Business Banking
    { id: 'kr-biz-001', nodeId: PROD_BIZ, name: 'SME net new accounts +35% YoY', target: 35, current: 12, unit: '%', contributionWeightPct: 50, createdAt: NOW, updatedAt: NOW },
    { id: 'kr-biz-002', nodeId: PROD_BIZ, name: 'Business revenue per relationship £4,800/yr', target: 4800, current: 3420, unit: '£/yr', contributionWeightPct: 50, createdAt: NOW, updatedAt: NOW },
    // Payments domain
    { id: 'kr-pay-001', nodeId: DOM_PAY, name: 'Domestic payment failure rate < 0.02% by Q2 2026', target: 0.02, current: 0.09, unit: '%', inverse: true, contributionWeightPct: 65, createdAt: NOW, updatedAt: NOW },
    { id: 'kr-pay-002', nodeId: DOM_PAY, name: 'International payment tracking adoption > 65%', target: 65, current: 38, unit: '%', contributionWeightPct: 35, createdAt: NOW, updatedAt: NOW },
    // Current Account domain
    { id: 'kr-ca-001', nodeId: DOM_CA, name: 'Mobile app feature adoption 78% by Q3 2026', target: 78, current: 55, unit: '%', contributionWeightPct: 60, createdAt: NOW, updatedAt: NOW },
    { id: 'kr-ca-002', nodeId: DOM_CA, name: 'Account management support calls reduced 30%', target: 2940, current: 4200, unit: 'calls/month', inverse: true, contributionWeightPct: 40, createdAt: NOW, updatedAt: NOW },
    // Savings domain
    { id: 'kr-sav-001', nodeId: DOM_SAV, name: 'Savings pot adoption 52% of current account holders', target: 52, current: 23, unit: '%', contributionWeightPct: 55, createdAt: NOW, updatedAt: NOW },
    { id: 'kr-sav-002', nodeId: DOM_SAV, name: 'Average savings balance £3,200', target: 3200, current: 1840, unit: '£', contributionWeightPct: 45, createdAt: NOW, updatedAt: NOW },
    // SME Onboarding domain
    { id: 'kr-sme-001', nodeId: DOM_SME, name: 'Digital onboarding completion rate 85% by Q2 2026', target: 85, current: 62, unit: '%', contributionWeightPct: 65, createdAt: NOW, updatedAt: NOW },
    { id: 'kr-sme-002', nodeId: DOM_SME, name: 'Application-to-approval cycle time ≤ 3 days', target: 3, current: 6.5, unit: 'days', inverse: true, contributionWeightPct: 35, createdAt: NOW, updatedAt: NOW },
    // Trade Finance domain
    { id: 'kr-trade-001', nodeId: DOM_TRADE, name: 'Digitised document collection 40% of trade finance volume', target: 40, current: 8, unit: '%', contributionWeightPct: 60, createdAt: NOW, updatedAt: NOW },
    { id: 'kr-trade-002', nodeId: DOM_TRADE, name: 'Letter of credit processing time ≤ 1 day', target: 1, current: 4, unit: 'days', inverse: true, contributionWeightPct: 40, createdAt: NOW, updatedAt: NOW },
  ]);

  // ── 5. Guardrails ────────────────────────────────────────────────────────
  await db.insert(guardrails).values([
    { id: 'gr-pay-001', nodeId: DOM_PAY, text: 'All payment flows must maintain PCI-DSS Level 1 compliance — no unencrypted card data in transit or at rest.', createdAt: NOW },
    { id: 'gr-pay-002', nodeId: DOM_PAY, text: 'Zero-defect policy: any change causing > 0.01% increase in payment failure rate triggers automatic rollback via feature flag.', createdAt: NOW },
    { id: 'gr-ca-001', nodeId: DOM_CA, text: 'FCA Consumer Duty PS22/9: no feature may obscure exit routes or create sludge practices. Each feature promotion must include a visible dismiss option.', createdAt: NOW },
    { id: 'gr-ca-002', nodeId: DOM_CA, text: 'WCAG 2.2 AA accessibility compliance is mandatory before any phased launch under Equality Act 2010 provisions.', createdAt: NOW },
    { id: 'gr-sme-001', nodeId: DOM_SME, text: 'AML Regulations 2017: every new business account must produce a complete Customer Due Diligence record before account activation.', createdAt: NOW },
    { id: 'gr-sme-002', nodeId: DOM_SME, text: 'Financial Crime Compliance review gate is mandatory before any Phase 1 launch — no exceptions.', createdAt: NOW },
  ]);

  // ── 6. Specs ─────────────────────────────────────────────────────────────
  const t1 = new Date('2026-06-20T10:00:00Z');
  const t2 = new Date('2026-05-15T09:00:00Z');
  const t3 = new Date('2026-04-01T08:00:00Z');

  await db.insert(specs).values([
    { id: SPEC_PAY, name: 'Open Banking Payments Integration', domainStrategyObjectId: DOM_PAY, playbook: 'banking', phase: 'foundation_input', status: 'active', authorId: USER_ID, createdAt: t1, updatedAt: new Date('2026-07-10T14:30:00Z') },
    { id: SPEC_CA,  name: 'Current Account Mobile Redesign',   domainStrategyObjectId: DOM_CA,  playbook: 'banking', phase: 'red_team',        status: 'active',    authorId: USER_ID, createdAt: t2, updatedAt: new Date('2026-07-08T16:00:00Z') },
    { id: SPEC_SME, name: 'SME Digital Onboarding',            domainStrategyObjectId: DOM_SME, playbook: 'banking', phase: 'published',       status: 'published', authorId: USER_ID, createdAt: t3, updatedAt: new Date('2026-06-30T11:00:00Z') },
  ]);

  // ── 7. Foundation inputs & dimensions ────────────────────────────────────
  // Each inner tuple: [content, confidencePct]. Index = dimensionIndex (0–8).

  // SPEC 1 — Payments — 6/9 dims filled (dims 3 and 8 intentionally empty)
  const PAY_DIMS: [string, number][] = [
    ['Reduce domestic payment failure rate from 0.09% to below 0.02% for all retail current account holders by 30 April 2026. Currently 4,200 failed transactions per month generate £18,000 in direct remediation costs and 380 support calls. Primary beneficiary: 1.38M retail current account customers. Success metric: sub-0.02% failure rate measured over rolling 30 days verified against Vocalink settlement data.', 75],
    ['Faster Payments failure rate sits at 0.09% — three times the PSR-published industry average of 0.03% (PSR Annual Report Q4 2025). Root cause: sort-code and account number validation module references a 2019 database snapshot missing 14% of accounts opened since February 2023, due to a data pipeline failure during the AWS migration. Each failed payment triggers a 3-day manual resolution involving Operations, the originating bank CHAPS team, and a customer callback.', 85],
    ['PSR regulatory instrument CP23/20, published August 2025, mandates FSMA-authorised payment service providers achieve domestic payment failure rate below 0.05% by 30 June 2026. Meridian is at 0.09% — above both thresholds. FCA supervisory notice risk if not compliant. Secondary trigger: retail switching campaign launches 3 March 2026 and payment reliability is the primary acquisition claim. Competitors Monzo and Starling actively cite 0.01–0.02% failure rates in marketing.', 90],
    ['', 0],
    ['Direct costs: £18,000/month in remediation (£216k/yr). Support: 380 calls/month at £12 average cost = £54,600/yr. Regulatory penalty exposure: up to 4% of annual revenues per FSMA 2000 s.206 — estimated £2.4M on 2024 audited accounts. Total risk: £2.67M/yr. Open Banking API via Ozone Bank Connect: £340,000 build (4 engineers, 12 weeks). API licence: £120k/yr. Year 1 net benefit: £2.21M. Payback: 1.8 months. Sponsor: James Whitfield, Chief Payments Officer.', 80],
    ['Phase 1 (1 March 2026): domestic GBP payments above £250 for 180,000 Premium current account holders. Inclusion criteria: account open > 90 days, no active fraud markers, UK residential address. Phase 2 (15 May 2026): all domestic Faster Payments above £50 across standard current accounts (1.2M customers). Phase 3 (September 2026): international SEPA Credit Transfers. Excluded from all phases: business accounts, joint accounts, branch or telephone banking-initiated payments.', 75],
    ['In scope: real-time account verification via Open Banking directory before every Faster Payment submission. 24-hour lookup cache with 60% estimated hit rate. Structured error codes replacing generic ERR-PAY-001. Retry with exponential back-off for transient 5xx gateway responses (max 3 attempts). Customer-facing error messages distinguishing account not found, closed, insufficient funds, temporarily unavailable. Not in scope: changing the Faster Payments gateway (Vocalink contract locked until 2028), mobile or internet banking UI beyond error copy, international SWIFT payments.', 70],
    ['Directly advances KR "domestic payment failure rate < 0.02%" under Payments & Transfers domain, rolling up to Retail Banking KR "payments failure rate < 0.05%". Contributes to Portfolio KR "platform availability ≥ 99.95%" — each payment failure is classified as a platform availability event under Meridian SLA framework. Links to enterprise OKR "Digital NPS ≥ 68": payment failures ranked #2 NPS detractor in Q3 2025 Qualtrics survey (n=14,200), behind mobile app downtime.', 80],
    ['', 0],
  ];

  // SPEC 2 — Current Account Redesign — all 9 dims filled
  const CA_DIMS: [string, number][] = [
    ['Increase mobile app feature adoption rate from 55% to 78% for active current account holders by 30 September 2026. Feature adoption: customer uses ≥ 3 non-transactional features (Savings Pots, Spending Insights, Bill Manager, Card Controls) within a rolling 30-day window. Primary beneficiary: 2.14M monthly active mobile app users. Customers using ≥ 3 features have a 2.8x higher mortgage conversion rate per Q2 2025 CRM analysis.', 80],
    ['Despite 2.14M monthly active users, 73% use the app only for balance checking and transfers. The current navigation architecture — unchanged since 2021 — buries high-value features 3–4 levels deep. Usability testing (August 2025, n=240) showed median time-to-feature 47 seconds for Savings Pots vs 11-second benchmark. App feature NPS: 31, vs overall app NPS of 54. Savings Pots and Bill Manager together generate £2.3M annual revenue but combined discovery rate is 23%.', 85],
    ['Three converging triggers: (1) iOS 18 dynamic island support requires a navigation rebuild — doing this now avoids a second disruptive redesign 12 months later. (2) Monzo launched Trends in October 2025, directly matching our Spending Insights feature — churn risk among 18–35 segment measurable in NPS verbatims. (3) Mortgage cross-sell campaign Q1 2026 requires the app to surface pre-approval prompts contextually — impossible with current navigation depth. Board approval secured December 2025.', 85],
    ['Option 1: Incremental navigation tweaks — rejected. Usability research showed customers need a mental model reset; incremental changes tested flat in A/B test (September 2025, n=18,000, p=0.72). Option 2: Progressive Web App replacing native app — rejected. Biometric auth and offline mode need native APIs; PWA does not support Face ID on iOS. Option 3: Third-party white-label (Backbase) — rejected. £4.2M licensing vs £1.8M build, and loss of data sovereignty for FCA-regulated customer data.', 80],
    ['Feature adoption increase 55% → 78% projected to generate £6.4M incremental annual revenue: Savings Pots upsell £2.1M, Bill Manager subscription upsell £1.8M, mortgage pre-approval conversions £2.5M. Build cost: £1.8M (6 engineers, 3 designers, 24-week delivery). Annual maintenance uplift: £180k. Year 1 net benefit: £4.42M. Payback: 5.1 months. Sponsor: Rachel Obi, Chief Digital Officer. ExCo approval: 15 December 2025.', 80],
    ['Phase 1 (15 February 2026): 50,000 opt-in beta users — 18–35, Premium accounts, iOS 17+. Criteria: no active fraud marker, opted into app updates, not enrolled in accessibility accommodations programme. Phase 2 (1 April 2026): full iOS rollout to 1.4M iOS users. Phase 3 (1 June 2026): Android rollout (740k users). Excluded: web banking portal (separate programme Q3 2026), business banking app (separate team), accessibility review (parallel track, must not block Phase 2).', 75],
    ['In scope: redesigned bottom navigation (5 tabs: Home, Move Money, Accounts, Insights, More). Quick action carousel on Home showing top 4 most-used actions per customer. Persistent Savings Pots widget above fold. Bill Manager promoted to second-level navigation. Card Controls surfaced from Settings to More tab. Spending Insights badge for unreviewed transactions. Not in scope: changing the transaction categorisation engine, new savings products or interest rate logic, joint account functionality, business banking features, web portal changes, notification preferences engine.', 75],
    ['Directly advances KR "mobile app feature adoption 78% by Q3 2026" under Current Account Experience domain. Contributes to Retail Banking KR "app active users 2.8M by Q3 2026" — churn reduction from improved experience lifts MAU. Links to Portfolio KR "revenue per digital user £380/yr" — feature adoption is the primary driver of ancillary product revenue. OKR link confirmed in Q4 2025 quarterly planning by Digital Banking leadership.', 80],
    ['FCA Consumer Duty PS22/9: redesign must not create sludge practices or obscure product exit routes. Each feature promotion must include a visible dismiss option. WCAG 2.2 AA accessibility compliance mandatory before any phased launch under Equality Act 2010. PSD2 SCA: payment initiation from the new navigation must preserve existing Strong Customer Authentication flows — no changes to SCA journeys permitted. UK GDPR Article 9: home screen personalisation cannot use inferred sensitive categories (disability, financial vulnerability markers).', 85],
  ];

  // SPEC 3 — SME Onboarding — all 9 dims filled
  const SME_DIMS: [string, number][] = [
    ['Increase SME digital onboarding completion rate from 62% to 85% for sole traders and limited companies with ≤ 50 employees applying for a Meridian Business Current Account by 30 June 2026. Currently 1,840 applications per month abandon midway — 68% at the Companies House verification step. Target: 2,550 completed applications/month at 85% completion rate with zero increase in fraud-related charge-offs.', 85],
    ['38% of SME applications abandon during identity and verification — 45-minute average completion time vs 12-minute fintech benchmark per Allica Bank public data (November 2025). Primary friction points: (1) Companies House officer information must be re-entered manually, not pre-filled from API. (2) Proof of address requires document upload — 31% of applicants lack acceptable documentation immediately. (3) Single-session completion forced — no save-and-return. Lost applications cost £3.8M/yr in revenue foregone (LTV model: average SME relationship £8,200/yr).', 90],
    ['PRA/FCA joint letter October 2025 flagged Meridian SME onboarding abandonment rate as outlier — average for comparable tier-2 banks is 28% vs Meridian 38%. PRA expects a remediation plan by Q2 2026. Secondary trigger: Starling, Tide, and HSBC Kinetic now offer sub-15-minute SME onboarding. Three corporate relationships lost in Q3 2025 attributed to onboarding friction in exit interviews (Meridian relationship team records).', 90],
    ['Option 1: manual process optimisation — rejected. Root cause is UX friction, not process gaps; operations at minimum viable staffing. Option 2: third-party platform (Encompass, Onfido managed) — rejected. £840k/yr licence, SME applicant data on US servers (incompatible with UK GDPR BCRs), 9-month integration. Option 3: in-house Companies House API integration + multi-session capability — selected. £620k build, 16 weeks, full data control, Companies House API free tier covers volume.', 85],
    ['Revenue foregone from abandonment: £3.8M/yr (1,840 abandoned × 50% conversion if frictionless × £8,200 LTV). Manual review process: £420k/yr (3.5 FTE, 40% of business banking ops time). Build: £620,000 (5 engineers, 16 weeks). API licences (Companies House, Equifax KYC): £95k/yr. Ops FTE saving: 2.5 FTE = £125k/yr. Year 1 net benefit: £1.98M. Payback: 3.7 months. Sponsor: Patrick Devereux, Head of Business Banking. CFO approval: 8 January 2026.', 85],
    ['Phase 1 (1 March 2026): sole traders and limited companies ≤ 10 employees, England and Wales only, Business Current Account. Excluded from Phase 1: partnerships, LLPs, PLCs, Scotland and Northern Ireland (HMRC API unavailable). Phase 2 (1 June 2026): companies 11–50 employees. Phase 3 (Q4 2026): Scotland, Northern Ireland, partnerships, LLPs pending regulatory review. All phases exclude: existing Meridian customers migrating from personal accounts, regulated entities requiring enhanced DDD.', 80],
    ['In scope: Companies House API pre-filling director/officer information from company registration number. Equifax KYC API for automated identity verification (passports and driving licences). Multi-session save-and-return via single-use email link (24-hour validity, OTP on re-entry). Onfido liveness check for director biometric capture. Automated officer mismatch flagging queued to manual review without blocking application. £1 SCA account verification payment at activation. Not in scope: KYC risk thresholds, credit decisioning, overdraft assessment, enhanced DDD for regulated entities, international business applicants.', 80],
    ['Directly advances KR "digital onboarding completion rate 85% by Q2 2026" under SME Onboarding domain. Contributes to Business Banking KR "application-to-approval cycle time ≤ 3 days" — automated KYC removes a 2-day manual queue. Links to Portfolio KR "revenue per digital user £380/yr" — SME customers have 4.2x higher revenue per relationship than retail. Business banking NPS currently 38 vs retail 54 — identified as drag on enterprise composite Digital NPS score.', 85],
    ['FCA Consumer Duty PS22/9: information must be presented clearly; onboarding must not create sludge practices. AML Regulations 2017: Customer Due Diligence mandatory for all new business accounts — Equifax KYC integration must produce complete CDD record per Schedule 3A. Financial Crime Compliance review gate mandatory before Phase 1 launch. UK GDPR: applicant data retained 6 years from submission date per FCA SYSC 9.1; minimised at year 3. PSD2 SCA: £1 activation payment must complete SCA. Companies House data must be verified against live API — cached data not permissible for CDD.', 90],
  ];

  await db.insert(foundationInputs).values({ id: FI_PAY, specId: SPEC_PAY, contentHash: computeHash(PAY_DIMS.map(([c]) => c)), createdAt: t1, updatedAt: new Date('2026-07-10T14:30:00Z') });
  await db.insert(foundationDimensions).values(PAY_DIMS.map(([content, conf], idx) => dim('fd-pay', FI_PAY, idx, content, conf, t1)));

  await db.insert(foundationInputs).values({ id: FI_CA, specId: SPEC_CA, contentHash: computeHash(CA_DIMS.map(([c]) => c)), createdAt: t2, updatedAt: new Date('2026-07-01T10:00:00Z') });
  await db.insert(foundationDimensions).values(CA_DIMS.map(([content, conf], idx) => dim('fd-ca', FI_CA, idx, content, conf, t2)));

  await db.insert(foundationInputs).values({ id: FI_SME, specId: SPEC_SME, contentHash: computeHash(SME_DIMS.map(([c]) => c)), createdAt: t3, updatedAt: new Date('2026-05-20T14:00:00Z') });
  await db.insert(foundationDimensions).values(SME_DIMS.map(([content, conf], idx) => dim('fd-sme', FI_SME, idx, content, conf, t3)));

  // ── 8. Elicitation sessions ──────────────────────────────────────────────
  await db.insert(elicitationSessions).values([
    { id: SESS_PAY, specId: SPEC_PAY, phase: 'foundation_input', status: 'active', createdAt: t1, updatedAt: new Date('2026-07-10T14:30:00Z') },
    { id: SESS_CA,  specId: SPEC_CA,  phase: 'red_team',         status: 'active', createdAt: t2, updatedAt: new Date('2026-07-08T16:00:00Z') },
    { id: SESS_SME, specId: SPEC_SME, phase: 'published',        status: 'closed', createdAt: t3, updatedAt: new Date('2026-06-30T11:00:00Z') },
  ]);

  // ── 9. Assumptions ───────────────────────────────────────────────────────
  await db.insert(assumptions).values([
    // Spec 1 — 3 open
    { id: 'assm-pay-001', specId: SPEC_PAY, text: 'Ozone Bank Connect Open Banking API achieves ≥ 98% uptime SLA for production traffic — if lower, the 24-hour cache will not provide sufficient cover and per-payment failure rates will remain elevated.', owner: 'James Whitfield (Chief Payments Officer)', confidencePct: 70, expiresAt: new Date('2026-08-15T00:00:00Z'), status: 'open', createdAt: new Date('2026-07-01T10:00:00Z'), updatedAt: new Date('2026-07-01T10:00:00Z') },
    { id: 'assm-pay-002', specId: SPEC_PAY, text: 'The 2019 account database snapshot accounts for ≥ 85% of current payment failures — if other causes contribute materially, Open Banking API verification alone will not hit the 0.02% target.', owner: 'Payments Engineering Lead', confidencePct: 65, expiresAt: new Date('2026-07-31T00:00:00Z'), status: 'open', createdAt: new Date('2026-07-05T11:00:00Z'), updatedAt: new Date('2026-07-05T11:00:00Z') },
    { id: 'assm-pay-003', specId: SPEC_PAY, text: 'PSR CP23/20 compliance deadline will not be brought forward before our 30 April 2026 Phase 1 launch — legal have confirmed based on current consultation status, but final instrument is not yet published.', owner: 'Meridian Legal & Compliance', confidencePct: 80, expiresAt: new Date('2026-09-01T00:00:00Z'), status: 'open', createdAt: new Date('2026-07-08T09:00:00Z'), updatedAt: new Date('2026-07-08T09:00:00Z') },
    // Spec 2 — 2 open
    { id: 'assm-ca-001', specId: SPEC_CA, text: 'The accessibility review parallel track will complete sign-off before 1 April 2026 (Phase 2 launch) — accessibility team has confirmed 6-week timeline from design handoff but this is contingent on no major WCAG failures in the prototype review.', owner: 'Rachel Obi (Chief Digital Officer)', confidencePct: 72, expiresAt: new Date('2026-03-01T00:00:00Z'), status: 'open', createdAt: new Date('2026-07-01T14:00:00Z'), updatedAt: new Date('2026-07-01T14:00:00Z') },
    { id: 'assm-ca-002', specId: SPEC_CA, text: 'iOS 18 dynamic island API will not introduce breaking changes to the navigation rebuild before our February 2026 beta — Apple developer preview reviewed but final SDK not yet released.', owner: 'Mobile Engineering Lead', confidencePct: 68, expiresAt: new Date('2026-01-15T00:00:00Z'), status: 'open', createdAt: new Date('2026-07-05T15:00:00Z'), updatedAt: new Date('2026-07-05T15:00:00Z') },
    // Spec 3 — 2 resolved (history)
    { id: 'assm-sme-001', specId: SPEC_SME, text: 'Equifax KYC API no-match rate for sole traders will remain below 10% — internal pilot on 2,000 applications (April 2026) confirmed 7.2% no-match rate.', owner: 'Business Banking Engineering', confidencePct: 85, expiresAt: new Date('2026-06-01T00:00:00Z'), status: 'validated' as const, resolvedAt: new Date('2026-05-15T10:00:00Z'), resolutionNote: 'Pilot confirmed 7.2% no-match rate. Within acceptable tolerance. Manual review SLA set to 4 hours. Assumption closed.', createdAt: new Date('2026-04-10T09:00:00Z'), updatedAt: new Date('2026-05-15T10:00:00Z') },
    { id: 'assm-sme-002', specId: SPEC_SME, text: 'Financial Crime Compliance team will complete their review gate within 3 weeks of feature freeze — confirmed with FCR team lead, contingent on no major AML alert backlog.', owner: 'Patrick Devereux (Head of Business Banking)', confidencePct: 80, expiresAt: new Date('2026-06-15T00:00:00Z'), status: 'validated' as const, resolvedAt: new Date('2026-06-20T16:00:00Z'), resolutionNote: 'FCR review completed 20 June 2026. No blocking findings. Approval letter on file. Assumption closed.', createdAt: new Date('2026-05-01T10:00:00Z'), updatedAt: new Date('2026-06-20T16:00:00Z') },
  ]);

  // ── 10. SME Pack (Spec 1 — Payments) ────────────────────────────────────
  await db.insert(smePacks).values({
    id: PACK_PAY, specId: SPEC_PAY, assigneeEmail: 'k.okonkwo@meridianbank.co.uk', assigneeName: 'Kingsley Okonkwo',
    channel: 'email', channelTarget: 'k.okonkwo@meridianbank.co.uk', effortEstimateMinutes: 15, status: 'sent',
    sentAt: new Date('2026-07-10T15:00:00Z'), createdAt: new Date('2026-07-10T14:50:00Z'), updatedAt: new Date('2026-07-10T15:00:00Z'),
  });

  await db.insert(smeQuestions).values([
    { id: 'smq-pay-001', packId: PACK_PAY, specId: SPEC_PAY, questionText: 'Does the Vocalink Faster Payments gateway expose a webhook or callback when a payment is submitted with an unresolvable sort code, or does the failure only surface in the next-day settlement report?', deduplicationHash: 'smq-pay-001-dedup', createdAt: new Date('2026-07-10T14:55:00Z') },
    { id: 'smq-pay-002', packId: PACK_PAY, specId: SPEC_PAY, questionText: 'What is the current P99 latency for Ozone Bank Connect account verification in UK production, and is there a burst limit that could affect peak payment volumes (estimated 4,200 payments/hour 12–2pm weekdays)?', deduplicationHash: 'smq-pay-002-dedup', createdAt: new Date('2026-07-10T14:55:00Z') },
    { id: 'smq-pay-003', packId: PACK_PAY, specId: SPEC_PAY, questionText: 'PSR-mandated access to the UK Open Banking directory requires FAPI 2.0 compliance. Has Meridian\'s current API gateway been certified for FAPI 2.0, or is a separate compliance exercise required before Phase 1?', deduplicationHash: 'smq-pay-003-dedup', createdAt: new Date('2026-07-10T14:55:00Z') },
  ]);

  // ── 11. Spec 2 (CA Redesign) — draft specVersion + red team findings ─────
  await db.insert(specVersions).values({
    id: SV_CA, specId: SPEC_CA, versionNumber: 1, status: 'draft',
    acLintPassed: true, acLintErrors: null, redTeamPassed: false,
    createdAt: new Date('2026-07-01T10:00:00Z'), updatedAt: new Date('2026-07-08T16:00:00Z'),
  });

  await db.insert(redTeamFindings).values([
    {
      id: 'rtf-ca-001', specVersionId: SV_CA, checkNumber: 3, severity: 'high', isBlocking: true,
      title: 'SCA flow disruption risk on Move Money tab',
      description: 'The proposed bottom navigation places "Move Money" as a primary tab. The current PSD2 SCA implementation triggers re-authentication when a payment is initiated more than 90 seconds after the last SCA event. The existing SCA timer is bound to the legacy navigation stack, not to the payment initiation event itself. Navigating directly to Move Money from the home screen bypasses the session timer logic — customers could initiate payments that bypass the SCA re-authentication requirement, constituting a PSD2 compliance violation.',
      suggestion: 'Decouple the SCA timer from the navigation stack before Phase 1 beta. Bind the timer to the payment initiation event regardless of entry path. Requires coordination with the Payments & Transfers domain team and a dedicated FCA compliance review of the updated SCA flow.',
      createdAt: new Date('2026-07-08T14:00:00Z'),
    },
    {
      id: 'rtf-ca-002', specVersionId: SV_CA, checkNumber: 7, severity: 'medium', isBlocking: false,
      title: 'Feature adoption KR gaming risk via quick action carousel',
      description: 'The success metric "customer uses ≥ 3 non-transactional features within a rolling 30-day window" is measured by tap events. The quick action carousel exposes Savings Pots, Spending Insights, Bill Manager, and Card Controls as direct-tap targets. A customer who taps all 4 in a single session without meaningful engagement will count as a 78% adopter. The metric does not distinguish between a tap-and-leave and genuine feature interaction. The KR could be met via UI exposure, not behavioural change.',
      suggestion: 'Redefine adoption metric to require at least one meaningful downstream action per feature (e.g. for Savings Pots: pot created or deposit made; for Spending Insights: category viewed > 5 seconds). Update the KR definition in the OKR Map before Phase 1 launch.',
      createdAt: new Date('2026-07-08T14:15:00Z'),
    },
  ]);

  // ── 12. Spec 3 (SME Onboarding) — full lifecycle ─────────────────────────

  // 12a. Challenge ledger (7 entries, all resolved, append-only)
  await db.insert(challengeLedger).values([
    {
      id: 'cl-sme-001', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 1, isMandatory: true,
      challengeText: 'You cite a 45-minute average completion time vs a 12-minute fintech benchmark — but the benchmark source is "Allica Bank public data". Has Allica published this figure for a comparable customer segment (sole traders applying for a business current account), or is this from a different product or customer type that makes the comparison misleading?',
      whyItMatters: 'If the benchmark is for a simpler product or a pre-verified customer segment, the 12-minute target may be structurally unachievable without scope changes. The business case payback period depends on this gap being real and closeable.',
      resolutionPaths: ['Confirm Allica benchmark is for comparable product and segment (adjusting target if not)', 'Commission independent benchmark study against Tide and Starling for sole trader BCA applications'],
      response: 'Confirmed: Allica published the 12-minute benchmark specifically for sole trader Business Current Account applications in their November 2025 Investor Day deck (slide 14, available in Meridian competitor intelligence library). Segment is directly comparable. Target stands.',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-04-08T10:00:00Z'),
    },
    {
      id: 'cl-sme-002', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 4, isMandatory: true,
      challengeText: 'The business case assumes 50% conversion of abandoned applications if friction is removed. On what basis? Not all abandoners are willing customers who hit a process wall — some are ineligible, some are price-shopping, some intend to defraud. Have you modelled addressable abandonment vs total abandonment?',
      whyItMatters: 'If the addressable abandonment rate is 25% rather than 50%, Year 1 net benefit halves to £0.99M and payback doubles to 7.4 months. The investment decision may look different.',
      resolutionPaths: ['Analyse CRM data for abandoned applications by drop-off reason code', 'Use completed applications as proxy — calculate actual conversion rate for applications that do complete', 'Accept 50% as a conservative estimate and note it as a documented assumption'],
      response: 'CRM analysis (May 2026, Business Banking Ops): of 1,840 monthly abandonments, 34% dropped at Companies House step (addressable), 22% dropped at document upload (addressable via save-and-return), 19% are likely ineligible entities, and 25% are unknown. Addressable rate is approximately 56% — the 50% assumption is conservative. Business case validated.',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-04-10T11:00:00Z'),
    },
    {
      id: 'cl-sme-003', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 8, isMandatory: true,
      challengeText: 'The save-and-return email link is a security risk — if the email is intercepted or the applicant\'s email account is compromised, an attacker has access to a partially completed business account application containing company registration, director identity, and a pending Equifax KYC request. What controls prevent exploitation?',
      whyItMatters: 'A compromised save-and-return link could be used to complete a fraudulent account application under a legitimately started identity. This is a financial crime vector, not a UX risk.',
      resolutionPaths: ['Make the link single-use and require email OTP on re-entry', 'Require biometric re-verification (Onfido) on save-and-return rather than just OTP', 'Time-limit the link to 24 hours and purge all session data on expiry'],
      response: 'Resolution: link is single-use and invalidated on first access. After first access, continuation requires a fresh email OTP (6-digit, 10-minute expiry). Link does not function from email preview clients (X-Robots-Tag noindex). Session data purged after 24 hours whether accessed or not. Security design reviewed by FCR team — accepted as adequate.',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-04-15T14:00:00Z'),
    },
    {
      id: 'cl-sme-004', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 5, isMandatory: false,
      challengeText: 'Your KR is "digital onboarding completion rate 85% by Q2 2026" but Phase 1 covers only England and Wales. Scotland and Northern Ireland represent approximately 14% of your SME applicant volume. If the KR is measured UK-wide, Phase 1 alone will not hit 85%.',
      whyItMatters: 'If the KR is UK-wide, you will miss it even with a perfect Phase 1 rollout, and will be reporting a KR as at-risk when it is actually on-track for the scoped Phase 1 population.',
      resolutionPaths: ['Formally scope the KR to England and Wales for Q2 2026 with a separate sub-KR for Scotland and Northern Ireland extension', 'Redefine the KR as "85% completion rate in covered regions" to make phase-gate measurement unambiguous'],
      response: 'Accepted: KR formally scoped to England and Wales for Q2 2026. OKR Map updated with sub-KR "digital onboarding completion rate 85% by Q4 2026 — all UK regions" tied to Phase 3 completion. Q2 KR now reads "digital onboarding completion rate 85% by Q2 2026 (England and Wales)". Confirmed with Business Banking leadership.',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-04-22T09:00:00Z'),
    },
    {
      id: 'cl-sme-005', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 6, isMandatory: false,
      challengeText: 'The regulatory obligations mention PSD2 SCA for payment setup during onboarding — but the functional scope does not describe any payment initiation. Where exactly does SCA apply, and what is being initiated?',
      whyItMatters: 'If SCA is required but not designed into the journey, it can fail at the last step and block account activation. If SCA is not actually required but implemented unnecessarily, it adds friction that directly reduces the completion rate you are trying to improve.',
      resolutionPaths: ['Clarify whether a payment is made during onboarding and document the exact SCA trigger', 'If no payment is made during onboarding, remove SCA from regulatory obligations as inapplicable'],
      response: 'Clarified: a £1 BACS credit from the applicant\'s linked personal account is made at account activation to confirm the applicant controls the linked account. This triggers PSD2 SCA. The £1 is credited to the new business account on T+1. SCA flow uses the existing personal banking SCA infrastructure — no new SCA implementation required. Functional scope updated to document this as the "£1 SCA activation payment".',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-04-28T11:30:00Z'),
    },
    {
      id: 'cl-sme-006', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 6, isMandatory: false,
      challengeText: 'The Onfido liveness check requires a smartphone camera. What is the fallback for applicants who do not have a smartphone, or whose device camera does not meet Onfido\'s minimum specification — particularly relevant for older SME owners?',
      whyItMatters: 'If there is no fallback, you are excluding a segment of your target customers from digital onboarding, which directly reduces the achievable completion rate and may constitute indirect age discrimination under Equality Act 2010.',
      resolutionPaths: ['Provide a branch video identification appointment as fallback with same-day availability', 'Allow postal certified copy document submission as an alternative liveness channel'],
      response: 'Accepted: fallback is a branch video identification appointment (30-minute slot, same-day availability policy, bookable from the onboarding failure screen). Documented as an out-of-scope exception path handled by the existing branch booking system. Equality Act 2010 review confirmed this is an adequate reasonable adjustment. Postal option rejected — 5-day lead time is incompatible with the completion rate target.',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-05-05T10:00:00Z'),
    },
    {
      id: 'cl-sme-007', specId: SPEC_SME, sessionId: SESS_SME, phase: 'foundation_input', dimensionTarget: 8, isMandatory: false,
      challengeText: 'UK GDPR requires 6-year retention for rejected application data. Rejected applicants are more sensitive than accepted ones — a rejection signals a failed KYC or credit check. Do you have a separate deletion policy for rejected vs accepted data, and who owns the data minimisation obligation at year 3?',
      whyItMatters: 'Without a defined minimisation schedule for rejected applications, Meridian risks holding excessive personal data beyond what is required under the data minimisation principle (UK GDPR Article 5(1)(c)), potentially in breach of FCA SYSC sourcebook requirements.',
      resolutionPaths: ['Legal to confirm a single 6-year retention policy covering both accepted and rejected, with defined minimisation at year 3', 'Define separate retention schedules for accepted vs rejected applications, with rejected minimised sooner'],
      response: 'Legal confirmed (June 2026): single 6-year retention policy covers both accepted and rejected per FCA SYSC 9.1.1A — this is a regulatory floor, not discretionary. Data minimisation at year 3: only the CDD record is retained; application content is deleted. Right to Erasure (UK GDPR Article 17) requests are actable only for non-CDD data; the CDD record is exempt under FCA regulatory retention override per ICO guidance. DPO sign-off obtained.',
      resolutionType: 'confirmed',
      createdAt: new Date('2026-05-12T14:00:00Z'),
    },
  ]);

  // 12b. Published specVersion
  await db.insert(specVersions).values({
    id: SV_SME, specId: SPEC_SME, versionNumber: 1, status: 'published',
    acLintPassed: true, acLintErrors: null, redTeamPassed: true,
    publishedAt: new Date('2026-06-30T11:00:00Z'), publishedBy: USER_ID,
    approvalCertificateId: CERT_SME,
    createdAt: new Date('2026-06-25T09:00:00Z'), updatedAt: new Date('2026-06-30T11:00:00Z'),
  });

  // 12c. Spec layers L1–L5 (restructured)
  await db.insert(specLayers).values([
    {
      id: 'sl-sme-l1', specVersionId: SV_SME, layer: 'L1', schemaVersion: 2,
      content: {
        title: 'Strategic Intent',
        summary: 'Meridian Bank\'s SME Digital Onboarding project directly advances the "digital onboarding completion rate 85% by Q2 2026" key result for the SME Onboarding domain, within the Business Banking product and Digital Banking Platform portfolio. The project addresses a structural abandonment rate of 38% — twice the peer-group benchmark — driven by friction in the Companies House verification and identity confirmation steps. By integrating real-time Companies House and Equifax KYC APIs, introducing multi-session save-and-return, and automating liveness verification via Onfido, Meridian will compress the average application completion time from 45 minutes to under 12 minutes.',
        outcomeStatement: 'Increase SME digital onboarding completion rate from 62% to 85% for sole traders and limited companies with ≤ 50 employees (England and Wales) by 30 June 2026, with no increase in fraud-related charge-offs.',
        keyResultLinks: [
          { krId: 'kr-sme-001', krName: 'Digital onboarding completion rate 85% by Q2 2026', contribution: 'Primary' },
          { krId: 'kr-sme-002', krName: 'Application-to-approval cycle time ≤ 3 days', contribution: 'Secondary' },
          { krId: 'kr-biz-001', krName: 'SME net new accounts +35% YoY', contribution: 'Indirect' },
        ],
        inScope: [
          'Companies House API integration: pre-fill director and officer information from company registration number (CRN)',
          'Equifax KYC API: automated identity verification for UK passports and driving licences; manual document upload fallback for no-match cases',
          'Multi-session save-and-return via single-use email link (24-hour validity, OTP on re-entry)',
          'Onfido liveness check: biometric selfie capture for director identity confirmation',
          'Automated officer mismatch flagging queued to manual review without blocking the application',
          '£1 SCA account verification payment at activation using existing personal banking SCA infrastructure',
          'Structured error messaging: CRN not found, company not Active, officer mismatch, KYC no-match, SCA failure',
          'Branch video identification appointment fallback for applicants without a compatible smartphone camera',
        ],
        outOfScope: [
          'Changes to KYC risk thresholds or credit decisioning algorithms',
          'Credit limit setting, overdraft assessment, or loan decisions',
          'Enhanced Due Diligence for regulated entities (solicitors, financial advisers, estate agents)',
          'International business applicants or foreign-registered companies',
          'Scotland, Northern Ireland, partnerships, and LLPs (Phase 3, Q4 2026)',
          'Joint account holders beyond the primary director at Phase 1',
          'Existing Meridian customers migrating from personal to business accounts (separate journey)',
        ],
      },
      createdAt: new Date('2026-06-25T09:00:00Z'),
    },
    {
      id: 'sl-sme-l2', specVersionId: SV_SME, layer: 'L2', schemaVersion: 2,
      content: {
        title: 'User Journeys',
        journeys: [
          {
            id: 'j1', name: 'Sole Trader New Application',
            actor: 'Sole trader applying for Meridian Business Current Account',
            steps: [
              'Applicant visits /business/apply, selects "Sole Trader", enters UTR and National Insurance number',
              'Equifax KYC API validates identity in real-time (< 4 seconds). Score ≥ 75: automated pass. Score 50–74: manual document upload triggered. Score < 50: rejection with reference code ONB-KYC-003',
              'Applicant enters business trading name and registered address',
              'Onfido liveness check: applicant captures a biometric selfie',
              'Applicant reviews pre-filled data and signs declaration',
              '£1 SCA payment initiated to linked personal account; applicant approves via existing personal banking SCA flow',
              'Decision: automated approval → Business Current Account number issued. Or: manual review queue (4-hour SLA) → applicant notified with reference number',
            ],
            successMetric: 'Application completed from UTR entry to account number issued in < 12 minutes (P50 target)',
          },
          {
            id: 'j2', name: 'Limited Company Director Application',
            actor: 'Director of a limited company applying for Meridian Business Current Account',
            steps: [
              'Applicant enters company registration number (CRN)',
              'Companies House API returns company name, registered address, status, and director/officer list within 3 seconds',
              'If company status is not "Active": rejected with error ONB-001',
              'Applicant confirms they are an authorised officer and selects their name from the pre-filled director list',
              'Name fuzzy match (Levenshtein ≤ 2): pass. Mismatch: flagged to manual review queue without blocking; applicant given reference number',
              'Equifax KYC validates director identity; Onfido liveness check; applicant signs declaration',
              '£1 SCA payment and account activation (as per Journey 1)',
            ],
            successMetric: 'Director list pre-filled from CRN within 3 seconds; zero manual re-entry of company details for applicants with Active CRN',
          },
          {
            id: 'j3', name: 'Save and Return',
            actor: 'Applicant who cannot complete the application in one session',
            steps: [
              'Applicant clicks "Save and continue later" at any step',
              'System sends a single-use email link within 60 seconds — link carries an encrypted session token, not application data',
              'If link expires (> 24 hours): applicant directed to restart; all session data purged',
              'Applicant returns within 24 hours, clicks link (invalidated on first access), enters 6-digit OTP (10-minute expiry)',
              'OTP validated: applicant returned to the last completed step with all previously entered data intact',
            ],
            successMetric: 'Save-and-return completion rate ≥ 40% within 24 hours of link issuance',
          },
          {
            id: 'j4', name: 'Manual Review Queue',
            actor: 'Business Verification team member',
            steps: [
              'Queue item arrives with application data, applicant reference, and flag reason (KYC no-match / officer mismatch / document review)',
              'Reviewer completes manual document review within 4-hour SLA',
              'Decision: Approve (manual CDD record created, account activated) | Request additional documents | Reject with reason codes',
              'Applicant notified by email within 30 minutes of decision',
            ],
            successMetric: 'Manual review SLA compliance ≥ 95% within 4 hours',
          },
        ],
      },
      createdAt: new Date('2026-06-25T09:05:00Z'),
    },
    {
      id: 'sl-sme-l3', specVersionId: SV_SME, layer: 'L3', schemaVersion: 2,
      content: {
        title: 'Business Rules & Constraints',
        rules: [
          { id: 'BR-ONB-001', category: 'Eligibility', rule: 'CRN lookup must confirm company status is "Active". Companies with status Dissolved, Struck Off, In Administration, or Dormant are rejected at CRN lookup with error code ONB-001. Rejection is non-appealable digitally — applicant directed to the business banking helpline.' },
          { id: 'BR-ONB-002', category: 'Identity Verification', rule: 'Applicant name must fuzzy-match (Levenshtein distance ≤ 2) at least one active officer on the Companies House record. Mismatch triggers manual review queue — application is not rejected. Applicant is notified with a reference number. Manual reviewer SLA: 4 hours.' },
          { id: 'BR-ONB-003', category: 'KYC Confidence', rule: 'Equifax KYC confidence score ≥ 75: automated pass, proceed to liveness check. Score 50–74: manual document upload triggered; application routed to manual review queue after upload. Score < 50: application rejected with error ONB-KYC-003; applicant directed to branch video ID appointment.' },
          { id: 'BR-ONB-004', category: 'Save and Return', rule: 'Save-and-return link is single-use: invalidated on first HTTP access regardless of OTP outcome. Link validity: 24 hours from issuance. A second click of an invalidated link returns HTTP 410 Gone. After 24 hours, all session data is purged. The link URL contains only an encrypted session token — no decodable PII.' },
          { id: 'BR-ONB-005', category: 'SCA Activation', rule: '£1 BACS credit from the applicant\'s linked personal account must successfully complete PSD2 SCA before Business Current Account activation. SCA failure 3 times: application suspended with status ONB-SCA-003. No further SCA attempts permitted without calling the business banking helpline. £1 credited to new business account on T+1.' },
          { id: 'BR-ONB-006', category: 'Concurrent Applications', rule: 'A CRN may not have more than 2 open applications simultaneously. A third attempt is rejected with error ONB-007 and applicant directed to the business banking helpline.' },
          { id: 'BR-ONB-007', category: 'Data Retention', rule: 'All application data (accepted, rejected, or abandoned) retained for 6 years from submission date per FCA SYSC 9.1.1A. Data minimised at year 3: only the CDD record retained; application content deleted. Right to Erasure (UK GDPR Article 17) applies only to non-CDD data; CDD record exempt under FCA regulatory retention override. Automated purge job owned by DPO.' },
        ],
        systemBehaviors: [
          {
            id: 'SB-ONB-001',
            trigger: 'When the applicant submits a Companies Registration Number (CRN)',
            action: 'System calls Companies House live API; validates company status is "Active" (BR-ONB-001); pre-fills legal name, registered address, company type, incorporation date, and active officer list into the application form; disables pre-filled fields to prevent tampering; stores a CompaniesHouseSnapshot record linked to the application',
            errorBehavior: 'If API returns 404: reject with error ONB-001, display "This company could not be found on Companies House — check the CRN and try again", do not create a snapshot. If API times out (>5 s) or returns 5xx: display "Companies House is temporarily unavailable — please try again in a few minutes", retain CRN in field, do not advance. Cached data must never be substituted per AML Regulations 2017.',
          },
          {
            id: 'SB-ONB-002',
            trigger: 'When the applicant submits their personal identity details (name, DOB, address)',
            action: 'System calls Equifax KYC API with PII payload; receives confidence score; evaluates per BR-ONB-003: score ≥ 75 → advance to Onfido liveness check step; score 50–74 → trigger document upload step and route application to manual review queue; score < 50 → reject with ONB-KYC-003; creates IdentityVerification record with score, kycStatus, and raw API reference',
            errorBehavior: 'If Equifax API is unavailable or returns a non-200 response: set application status to awaiting_review, notify the manual review team via internal alert, display "Identity verification is temporarily unavailable — your application has been saved and our team will continue your verification within 4 hours", do not reject automatically.',
          },
          {
            id: 'SB-ONB-003',
            trigger: 'When the applicant clicks "Save and return later" on any step',
            action: 'System serialises current form state to SavedSession record; generates an encrypted, single-use return URL containing only a session token (no PII); sends URL to applicant\'s verified email address; displays confirmation screen with email address partially masked (e.g. j***@gmail.com); records issuedAt timestamp for 24-hour validity window',
            errorBehavior: 'If email delivery fails (bounce or provider error): display the full return URL on-screen with copy button and warning "We couldn\'t send this by email — copy your link now"; log delivery failure to DPO audit trail. Do not suppress the URL.',
          },
          {
            id: 'SB-ONB-004',
            trigger: 'When the applicant clicks a save-and-return link',
            action: 'System validates token: checks not expired (<24 h from issuedAt), checks not previously used; if valid → marks link used (invalidates immediately on first HTTP access regardless of OTP outcome), presents OTP challenge sent to applicant\'s registered mobile; on OTP success → restores application to saved step with all fields pre-populated from SavedSession; updates SavedSession.returnedAt',
            errorBehavior: 'If token expired or already used: return HTTP 410, display "This link has expired or already been used — please restart your application or contact us". If OTP fails 3 times: invalidate session, display ONB-SCA-003, direct to business banking helpline. Do not offer OTP resend after 3rd failure.',
          },
          {
            id: 'SB-ONB-005',
            trigger: 'When the applicant submits the final declaration and consents to account opening',
            action: 'System initiates £1 BACS credit from applicant\'s linked personal account via PSD2 SCA using existing personal banking SCA infrastructure; sets application status to sca_pending; displays waiting screen with reference number and 24-hour SLA statement; on SCA success → sets status to approved, creates CDDRecord, triggers account provisioning in core banking',
            errorBehavior: 'If SCA fails: decrement attempt counter on application; after 3rd failure set status to sca_suspended, display ONB-SCA-003 with helpline number, block all further SCA attempts without helpline verification. If core banking provisioning fails after SCA success: set status to approved with provisioning_failed flag, alert ops team, do not expose failure to applicant — display "Your account is being set up and will be ready within 2 hours".',
          },
          {
            id: 'SB-ONB-006',
            trigger: 'When an officer mismatch is detected between the applicant\'s declared name and the Companies House officer list (Levenshtein distance > 2)',
            action: 'System does not reject the application; creates a review flag on the application record with mismatch details; routes to manual review queue; sets application status to awaiting_review; sends applicant a confirmation email with reference number and "4-hour review" SLA statement; displays in-app message: "We\'re doing some additional checks on your application — we\'ll be in touch within 4 hours"',
            errorBehavior: 'If manual review queue is unavailable: log the routing failure, retain the application in awaiting_review status, alert the ops team; do not advance or reject the application automatically.',
          },
        ],
        regulatoryConstraints: [
          'Companies House live API only — cached data not permissible for CDD purposes (AML Regulations 2017)',
          'Equifax KYC must produce a complete CDD record per AML Regulations 2017 Schedule 3A before account activation',
          'All applicant data retained for 6 years from submission date per FCA SYSC 9.1 (accepted, rejected, and abandoned)',
          'PSD2 SCA mandatory for £1 activation payment — existing personal banking SCA infrastructure used; no new SCA implementation',
          'FCA Consumer Duty PS22/9: onboarding must not create sludge practices or obscure exit routes at any step',
        ],
      },
      createdAt: new Date('2026-06-25T09:10:00Z'),
    },
    {
      id: 'sl-sme-l4', specVersionId: SV_SME, layer: 'L4', schemaVersion: 2,
      content: {
        title: 'Data & Domain Model',
        entities: [
          {
            name: 'Application',
            description: 'Core record for each SME onboarding attempt — created on first step submission',
            fields: [
              { name: 'id', type: 'UUID', notes: 'Primary key' },
              { name: 'type', type: 'ENUM(sole_trader, ltd_company)', notes: 'Determines verification path — sole_trader requires UTR+NI, ltd_company requires CRN' },
              { name: 'status', type: 'ENUM(in_progress, awaiting_review, sca_pending, approved, rejected, sca_suspended, awaiting_video_id, abandoned)', notes: 'Drives UI state and BR eligibility checks' },
              { name: 'crn', type: 'VARCHAR(8) NULLABLE', notes: 'Companies House registration number — present for ltd_company only' },
              { name: 'utr', type: 'VARCHAR(10) NULLABLE', notes: 'Unique Taxpayer Reference — present for sole_trader only' },
              { name: 'submittedAt', type: 'TIMESTAMP NULLABLE', notes: 'Null until applicant reaches final declaration step' },
              { name: 'createdAt', type: 'TIMESTAMP', notes: 'Retention clock starts here per BR-ONB-007' },
            ],
          },
          {
            name: 'IdentityVerification',
            description: 'KYC and liveness check result for the primary applicant — one record per application',
            fields: [
              { name: 'applicationId', type: 'UUID FK→Application', notes: 'One-to-one' },
              { name: 'equifaxScore', type: 'INTEGER NULLABLE', notes: '0–100 confidence score from Equifax KYC API — null until check completes' },
              { name: 'kycStatus', type: 'ENUM(pass, manual_review, rejected)', notes: 'Derived from equifaxScore per BR-ONB-003: ≥75=pass, 50-74=manual_review, <50=rejected' },
              { name: 'onfidoCheckId', type: 'VARCHAR NULLABLE', notes: 'Reference to Onfido liveness check — null until liveness step reached' },
              { name: 'livenessStatus', type: 'ENUM(pass, fail, pending, not_reached)', notes: '' },
            ],
          },
          {
            name: 'CompaniesHouseSnapshot',
            description: 'Point-in-time data fetched from Companies House live API at CRN submission — cached data not permissible for CDD',
            fields: [
              { name: 'applicationId', type: 'UUID FK→Application', notes: 'One per ltd_company application' },
              { name: 'crn', type: 'VARCHAR(8)', notes: '' },
              { name: 'companyStatus', type: 'VARCHAR', notes: 'Must be "Active" for application to proceed (BR-ONB-001)' },
              { name: 'companyName', type: 'VARCHAR', notes: 'Pre-filled into application form — not editable' },
              { name: 'registeredAddress', type: 'JSONB', notes: 'Full address object from Companies House response' },
              { name: 'officers', type: 'JSONB[]', notes: 'Array of officer records used for Levenshtein fuzzy-match (BR-ONB-002)' },
              { name: 'fetchedAt', type: 'TIMESTAMP', notes: 'Must be within the same session as submission — not cached across days' },
            ],
          },
          {
            name: 'SavedSession',
            description: 'Enables multi-session save-and-return — one record per save event, invalidated on first link access (BR-ONB-004)',
            fields: [
              { name: 'applicationId', type: 'UUID FK→Application', notes: '' },
              { name: 'tokenHash', type: 'VARCHAR', notes: 'bcrypt hash of single-use token — raw token never stored; only emailed' },
              { name: 'usedAt', type: 'TIMESTAMP NULLABLE', notes: 'Null until first HTTP access — link invalidated on first click regardless of OTP outcome' },
              { name: 'expiresAt', type: 'TIMESTAMP', notes: '24 hours from issuance — nightly cron purges application data after this' },
              { name: 'otpHash', type: 'VARCHAR NULLABLE', notes: 'Hash of 6-digit OTP sent after link click' },
              { name: 'otpExpiresAt', type: 'TIMESTAMP NULLABLE', notes: '10 minutes from OTP generation' },
            ],
          },
          {
            name: 'CDDRecord',
            description: 'Customer Due Diligence record — regulatory artifact created for all terminal outcomes and retained 6 years (AML Regulations 2017, FCA SYSC 9.1)',
            fields: [
              { name: 'applicationId', type: 'UUID FK→Application', notes: 'Created for approved, rejected, and abandoned applications' },
              { name: 'outcome', type: 'ENUM(approved, rejected, abandoned)', notes: '' },
              { name: 'retainUntil', type: 'DATE', notes: 'application.createdAt + 6 years — regulatory floor, not discretionary' },
              { name: 'minimiseAt', type: 'DATE', notes: 'application.createdAt + 3 years — application content deleted, CDDRecord retained' },
              { name: 'rightToErasureEligible', type: 'BOOLEAN DEFAULT false', notes: 'Always false — CDDRecord exempt from UK GDPR Article 17 per FCA regulatory retention override' },
            ],
          },
        ],
        dataFlows: [
          'Applicant submits CRN → Companies House live API called → CompaniesHouseSnapshot stored → fields pre-filled in form',
          'Applicant submits identity → Equifax KYC API called → IdentityVerification.equifaxScore recorded → kycStatus derived',
          'kycStatus=pass → Onfido liveness check initiated → IdentityVerification.onfidoCheckId recorded',
          'Applicant clicks save → SavedSession created (tokenHash stored) → single-use link emailed → token never stored raw',
          'Application reaches terminal state (approved/rejected/abandoned) → CDDRecord created → retention clock started',
          'Nightly cron job → purges SavedSession data after expiresAt → purges Application content after CDDRecord.minimiseAt',
        ],
        retentionRules: [
          'All application data retained 6 years from application.createdAt per FCA SYSC 9.1.1A (accepted, rejected, and abandoned)',
          'At CDDRecord.minimiseAt (year 3): Application content fields deleted; only CDDRecord retained',
          'CDDRecord exempt from UK GDPR Article 17 Right to Erasure — FCA regulatory retention override per ICO guidance',
          'Automated purge job owned by DPO — runs nightly, processes records past retainUntil and minimiseAt dates',
        ],
      },
      createdAt: new Date('2026-06-25T09:15:00Z'),
    },
    {
      id: 'sl-sme-l5', specVersionId: SV_SME, layer: 'L5', schemaVersion: 2,
      content: {
        title: 'Acceptance Criteria',
        criteria: [
          { id: 'AC-001', priority: 'MUST', given: 'A sole trader applicant with a valid UTR and NI number', when: 'They submit their UTR and NI number on the first step', then: 'The Equifax KYC API returns a match response within 4 seconds and the applicant is advanced to the liveness check step without manual intervention, with no error messages displayed' },
          { id: 'AC-002', priority: 'MUST', given: 'A limited company director applicant enters a valid, Active CRN', when: 'They submit the CRN form', then: 'The company name, registered address, and director/officer list are pre-filled from Companies House API within 3 seconds. No manual entry fields are displayed for company name, registered address, or director list.' },
          { id: 'AC-003', priority: 'MUST', given: 'An Equifax KYC confidence score < 50 is returned', when: 'The KYC response is received', then: 'The applicant is shown error code ONB-KYC-003 with an application reference number and instructions to book a branch video identification appointment. The application record is set to status "manual_review_required" and is not automatically rejected. No applicant personal data is displayed in the error message.' },
          { id: 'AC-004', priority: 'MUST', given: 'An applicant clicks "Save and continue later" at any step', when: 'The request is submitted', then: 'A single-use email link is dispatched to the applicant\'s registered email address within 60 seconds. The link contains no applicant PII. A second click of the same link (after first access) returns HTTP 410 Gone. If not accessed within 24 hours, the link returns HTTP 410 Gone and all session data is purged.' },
          { id: 'AC-005', priority: 'MUST', given: 'An applicant clicks a valid save-and-return link within 24 hours', when: 'They enter a valid 6-digit OTP delivered to the same email address', then: 'They are navigated to the last completed step with all previously entered data intact. No data re-entry is required for steps already completed.' },
          { id: 'AC-006', priority: 'MUST', given: 'The £1 SCA activation payment fails 3 consecutive times', when: 'The third failure is recorded', then: 'The application is set to status "sca_suspended" with error code ONB-SCA-003. The applicant receives an email within 5 minutes containing the reference number and the business banking helpline number. No further SCA attempts can be initiated from the digital journey.' },
          { id: 'AC-007', priority: 'MUST', given: 'A CRN already has 2 open applications in the system', when: 'A third application is initiated with the same CRN', then: 'The system returns error code ONB-007. No new application record is created. The error page displays the business banking helpline number.' },
          { id: 'AC-008', priority: 'SHOULD', given: 'An applicant\'s device cannot complete the Onfido liveness check', when: 'The liveness check step is reached and fails to load', then: 'A "Book a branch video ID appointment" link is displayed, opening the existing Meridian branch booking system. The application is saved with status "awaiting_video_id" and the reference number is shown to the applicant.' },
        ],
        nfrs: [
          { id: 'NFR-001', category: 'Performance', given: 'The onboarding journey is under normal load (≤ 500 concurrent applicants)', when: 'A CRN is submitted to the Companies House API', then: 'The API response is received and the form pre-filled within 3 seconds at P95' },
          { id: 'NFR-002', category: 'Performance', given: 'The onboarding journey is under normal load', when: 'An identity check is submitted to the Equifax KYC API', then: 'The confidence score is returned within 4 seconds at P95' },
          { id: 'NFR-003', category: 'Availability', given: 'Meridian standard business hours (07:00–22:00 UK time)', when: 'An applicant attempts to access the onboarding journey', then: 'The journey is available with ≥ 99.5% uptime measured monthly — planned maintenance windows excluded' },
          { id: 'NFR-004', category: 'Security', given: 'A save-and-return link has been clicked once', when: 'The same link URL is accessed a second time', then: 'The system returns HTTP 410 Gone within 100ms and no session data is returned — invalidation must occur before any OTP prompt is shown' },
          { id: 'NFR-005', category: 'Data Retention', given: 'An application record has passed its minimiseAt date (3 years from createdAt)', when: 'The nightly DPO purge job runs', then: 'All application content fields are deleted and only the CDDRecord is retained — the purge must complete within the same calendar day and produce an audit log entry' },
        ],
      },
      createdAt: new Date('2026-06-25T09:20:00Z'),
    },
  ]);

  // 12d. Sign-off workflow, approvals, and certificate
  await db.insert(signOffWorkflows).values({
    id: SOW_SME, specVersionId: SV_SME, specId: SPEC_SME, status: 'approved',
    requiredRoles: ['product_owner', 'tech_lead', 'compliance'],
    completedAt: new Date('2026-06-28T16:00:00Z'),
    createdAt: new Date('2026-06-25T10:00:00Z'), updatedAt: new Date('2026-06-28T16:00:00Z'),
  });

  await db.insert(signOffApprovals).values([
    {
      id: 'soa-sme-001', workflowId: SOW_SME, reviewerRole: 'product_owner', reviewerId: USER_ID,
      layersToReview: ['L1', 'L2', 'L3'], status: 'approved',
      slaDeadlineAt: new Date('2026-06-27T16:00:00Z'), approvedAt: new Date('2026-06-26T14:30:00Z'),
      notes: 'L1–L3 reviewed. Strategic intent is clear and OKR links are accurate. Journey 3 (Save and Return) covers the edge case raised in the challenge ledger. Approved.',
      createdAt: new Date('2026-06-25T10:00:00Z'), updatedAt: new Date('2026-06-26T14:30:00Z'),
    },
    {
      id: 'soa-sme-002', workflowId: SOW_SME, reviewerRole: 'tech_lead', reviewerId: USER_ID,
      layersToReview: ['L2', 'L4', 'L5'], status: 'approved',
      slaDeadlineAt: new Date('2026-06-27T16:00:00Z'), approvedAt: new Date('2026-06-27T11:00:00Z'),
      notes: 'L2 scope is clearly bounded. L4 business rules are implementable and consistent with L5 ACs. BR-ONB-004 single-use link requirement is correctly specified. Acceptance criteria are testable. Approved.',
      createdAt: new Date('2026-06-25T10:00:00Z'), updatedAt: new Date('2026-06-27T11:00:00Z'),
    },
    {
      id: 'soa-sme-003', workflowId: SOW_SME, reviewerRole: 'compliance', reviewerId: USER_ID,
      layersToReview: ['L1', 'L2', 'L4'], status: 'approved',
      slaDeadlineAt: new Date('2026-06-28T16:00:00Z'), approvedAt: new Date('2026-06-28T15:45:00Z'),
      notes: 'AML CDD requirements correctly specified in L4 BR-ONB-007. SCA flow documented in L3 Journey 1 and AC-006. Data retention is aligned with FCA SYSC and ICO guidance. Financial Crime Compliance review gate is documented as a mandatory constraint. Approved with no conditions.',
      createdAt: new Date('2026-06-25T10:00:00Z'), updatedAt: new Date('2026-06-28T15:45:00Z'),
    },
  ]);

  await db.insert(approvalCertificates).values({
    id: CERT_SME, workflowId: SOW_SME, specVersionId: SV_SME,
    approversSnapshot: [
      { role: 'product_owner', reviewerId: USER_ID, approvedAt: '2026-06-26T14:30:00Z', notes: 'Approved — L1–L3 verified.' },
      { role: 'tech_lead',     reviewerId: USER_ID, approvedAt: '2026-06-27T11:00:00Z', notes: 'Approved — L2, L4, L5 verified.' },
      { role: 'compliance',    reviewerId: USER_ID, approvedAt: '2026-06-28T15:45:00Z', notes: 'Approved — regulatory obligations and data retention verified.' },
    ],
    generatedAt: new Date('2026-06-28T16:00:00Z'),
  });

  // ── 13. Teams, modules, and spec-module assignments ──────────────────────
  await db.insert(teams).values([
    { id: TEAM_IDENTITY,  name: 'Identity & Compliance', description: 'Owns KYC, AML, identity verification and regulatory compliance controls.', createdAt: NOW, updatedAt: NOW },
    { id: TEAM_SME,       name: 'SME Onboarding',        description: 'Owns the end-to-end digital onboarding journey for SME customers.', createdAt: NOW, updatedAt: NOW },
    { id: TEAM_PAYMENTS,  name: 'Payments Engineering',  description: 'Owns open banking integrations, payment rails, and transaction processing.', createdAt: NOW, updatedAt: NOW },
    { id: TEAM_CA,        name: 'Current Account',       description: 'Owns retail current account features including mobile and web navigation.', createdAt: NOW, updatedAt: NOW },
  ]);

  // Demo users — upsert so re-runs don't fail; workosUserId matches teamMembers.userId
  await db.insert(users).values([
    { id: 'usr-dev-001', workosUserId: USER_ID,  email: 'sam.patel@meridian.dev',   name: 'Sam Patel',    role: 'admin',  status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: 'usr-dev-002', workosUserId: USER_ID2, email: 'alex.chen@meridian.dev',   name: 'Alex Chen',   role: 'author', status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: 'usr-dev-003', workosUserId: USER_ID3, email: 'priya.sharma@meridian.dev',name: 'Priya Sharma', role: 'author', status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: 'usr-dev-004', workosUserId: USER_ID4, email: 'tom.walsh@meridian.dev',   name: 'Tom Walsh',   role: 'author', status: 'active', createdAt: NOW, updatedAt: NOW },
  ]).onConflictDoNothing();

  await db.insert(teamMembers).values([
    // Identity team — Sam leads, Alex is a member (Alex straddles Identity + Payments)
    { id: 'tm-identity-lead',    teamId: TEAM_IDENTITY,  userId: USER_ID,  role: 'lead',   createdAt: NOW },
    { id: 'tm-identity-alex',    teamId: TEAM_IDENTITY,  userId: USER_ID2, role: 'member', createdAt: NOW },
    // SME Onboarding — Sam leads, Priya is a member (Priya straddles SME + CA)
    { id: 'tm-sme-lead',         teamId: TEAM_SME,       userId: USER_ID,  role: 'lead',   createdAt: NOW },
    { id: 'tm-sme-priya',        teamId: TEAM_SME,       userId: USER_ID3, role: 'member', createdAt: NOW },
    // Payments — Sam leads, Alex member (straddle), Tom is a dedicated member
    { id: 'tm-payments-lead',    teamId: TEAM_PAYMENTS,  userId: USER_ID,  role: 'lead',   createdAt: NOW },
    { id: 'tm-payments-alex',    teamId: TEAM_PAYMENTS,  userId: USER_ID2, role: 'member', createdAt: NOW },
    { id: 'tm-payments-tom',     teamId: TEAM_PAYMENTS,  userId: USER_ID4, role: 'member', createdAt: NOW },
    // Current Account — Sam leads, Priya member (straddle)
    { id: 'tm-ca-lead',          teamId: TEAM_CA,        userId: USER_ID,  role: 'lead',   createdAt: NOW },
    { id: 'tm-ca-priya',         teamId: TEAM_CA,        userId: USER_ID3, role: 'member', createdAt: NOW },
  ]);

  await db.insert(modules).values([
    { id: MOD_KYC,         name: 'Identity & KYC',           description: 'Identity verification, document checks, biometrics, and CDD records.', domainNodeId: DOM_SME, teamId: TEAM_IDENTITY, status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: MOD_APPLICATION, name: 'Application Journey',      description: 'SME application flow: eligibility, form capture, save-and-return, submission.', domainNodeId: DOM_SME, teamId: TEAM_SME, status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: MOD_OPS,         name: 'Operations & Compliance',  description: 'Manual review queues, FCC gate, sanctions screening, audit trail.', domainNodeId: DOM_SME, teamId: TEAM_IDENTITY, status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: MOD_OBPAY,       name: 'Open Banking Integration', description: 'Open banking payment initiation, account data, and TPP consent flows.', domainNodeId: DOM_PAY, teamId: TEAM_PAYMENTS, status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: MOD_MOBILE,      name: 'Mobile Navigation',        description: 'Current account mobile app navigation, bottom tab bar, and deep linking.', domainNodeId: DOM_CA, teamId: TEAM_CA, status: 'active', createdAt: NOW, updatedAt: NOW },
  ]);

  await db.insert(specModuleAssignments).values([
    { id: `sma-${SPEC_SME}-${MOD_APPLICATION}`, specId: SPEC_SME, moduleId: MOD_APPLICATION, role: 'owner',       createdAt: NOW },
    { id: `sma-${SPEC_SME}-${MOD_KYC}`,         specId: SPEC_SME, moduleId: MOD_KYC,         role: 'contributor', createdAt: NOW },
    { id: `sma-${SPEC_PAY}-${MOD_OBPAY}`,       specId: SPEC_PAY, moduleId: MOD_OBPAY,       role: 'owner',       createdAt: NOW },
    { id: `sma-${SPEC_CA}-${MOD_MOBILE}`,       specId: SPEC_CA,  moduleId: MOD_MOBILE,      role: 'owner',       createdAt: NOW },
  ]);

  // ── 14. Change packages ───────────────────────────────────────────────────
  await db.insert(changePackages).values([
    {
      id: 'cp-sme-001',
      specId: SPEC_SME,
      type: 'feature',
      title: 'Enhanced fraud screening for high-risk CRNs',
      rationale: 'CRN fraud via dissolved-company impersonation has increased 34% YoY. Companies House status check alone is insufficient — high-risk CRNs (recently reactivated, director history mismatches, high-velocity registrations) need an additional Cifas/National Hunter lookup before proceeding to KYC. This directly reduces fraud-related charge-offs and protects the 85% completion rate KR from eroding due to post-approval fraud reversals.',
      linkedKrId: 'kr-sme-001',
      qualityDimension: null,
      status: 'design',
      createdById: USER_ID,
      createdAt: new Date('2026-07-01T09:00:00Z'),
      updatedAt: new Date('2026-07-03T14:00:00Z'),
      mergedAt: null,
    },
    {
      id: 'cp-sme-002',
      specId: SPEC_SME,
      type: 'tech_debt',
      title: 'Equifax KYC API v2 → v3 migration',
      rationale: 'Equifax deprecates KYC API v2 on 31 October 2026. v3 introduces a breaking change to the confidence score scale (0–100 becomes 0–1000) and adds structured address verification as a required field. Migration is non-optional; failure means KYC calls return 410 from 1 November. No new business logic — pure like-for-like swap with score rescaling and updated field mapping.',
      linkedKrId: null,
      qualityDimension: 'reliability',
      status: 'in_keel',
      createdById: USER_ID,
      createdAt: new Date('2026-06-28T10:00:00Z'),
      updatedAt: new Date('2026-07-05T09:00:00Z'),
      mergedAt: null,
    },
  ]);

  await db.insert(changePackageLayers).values([
    {
      id: 'cpl-sme-001-l3',
      packageId: 'cp-sme-001',
      layer: 'L3',
      schemaVersion: 2,
      content: {
        title: 'Business Rules & Constraints — delta',
        rules: [
          { id: 'BR-ONB-008', category: 'Fraud Screening', rule: 'CRNs flagged as high-risk (reactivated within 90 days, ≥3 director changes in 12 months, or company age < 6 months) must pass a Cifas/National Hunter lookup before proceeding to KYC. A Cifas marker results in immediate application rejection with error ONB-FRAUD-001 and a mandatory referral to the Financial Crime Compliance team.' },
          { id: 'BR-ONB-009', category: 'Fraud Screening', rule: 'High-risk CRN classification must be computed in real-time from the CompaniesHouseSnapshot at CRN submission. Pre-computed risk scores must not be used. Classification logic is owned by the Identity & Compliance team and versioned separately from this spec.' },
        ],
        systemBehaviors: [
          {
            id: 'SB-ONB-007',
            trigger: 'When a CRN is classified as high-risk after Companies House lookup',
            action: 'System calls Cifas/National Hunter API with company CRN and director details from the CompaniesHouseSnapshot; awaits synchronous response (timeout 8s); if no marker → continue to KYC step; if marker found → reject with ONB-FRAUD-001, create FraudReferral record, notify FCC team queue',
            errorBehavior: 'If Cifas API times out or returns 5xx: do not proceed — hold application in awaiting_review status, alert the FCC team for manual check, display "Additional verification is required — our team will contact you within 4 hours". Never fail open on a fraud check timeout.',
          },
        ],
        regulatoryConstraints: [
          'Cifas/National Hunter lookup mandatory for high-risk CRNs per FCA Financial Crime Guide 3.2.7',
          'Referral to FCC team must be documented in the CDD record per AML Regulations 2017 Regulation 28',
        ],
      },
      createdAt: new Date('2026-07-03T14:00:00Z'),
      updatedAt: new Date('2026-07-03T14:00:00Z'),
    },
    {
      id: 'cpl-sme-002-l3',
      packageId: 'cp-sme-002',
      layer: 'L3',
      schemaVersion: 2,
      content: {
        title: 'Business Rules & Constraints — delta',
        rules: [
          { id: 'BR-ONB-003-v2', category: 'KYC Confidence', rule: 'Replaces BR-ONB-003. Equifax KYC v3 confidence score uses a 0–1000 scale. Score ≥ 750: automated pass, proceed to liveness check. Score 500–749: manual document upload triggered; routed to manual review queue. Score < 500: rejected with ONB-KYC-003. Structured address verification field (addressVerification.status) must be "confirmed" or "partial" for any pass outcome; "unconfirmed" is treated as score < 500 regardless of numeric score.' },
        ],
        systemBehaviors: [
          {
            id: 'SB-ONB-002-v2',
            trigger: 'When Equifax KYC v3 check completes (replaces SB-ONB-002)',
            action: 'System receives v3 response; reads confidenceScore (0–1000) and addressVerification.status; applies BR-ONB-003-v2 thresholds; proceeds as before. Stores raw v3 response in IdentityVerification.equifaxRawV3 field alongside legacy equifaxScore mapped to legacy scale (divide by 10) for audit trail.',
            errorBehavior: 'Same as SB-ONB-002. Additionally: if v3 response schema does not include addressVerification field, treat as "unconfirmed" and route to manual review — never assume confirmation.',
          },
        ],
        regulatoryConstraints: [],
      },
      createdAt: new Date('2026-07-05T09:00:00Z'),
      updatedAt: new Date('2026-07-05T09:00:00Z'),
    },
  ]);

  // ── 15. Challenges (unified adversarial system) ──────────────────────────
  // SPEC_CA (red_team phase) — 2 AI red-team challenges, 1 author challenge
  // SPEC_PAY (foundation_input phase) — 1 open author challenge
  await db.insert(challenges).values([
    // CA — blocking: SCA violation (mirrors redTeamFindings entry but now in challenges table)
    {
      id: 'ch-ca-001', specId: SPEC_CA, source: 'ai_red_team', type: 'regulatory',
      severity: 'high', phase: 'red_team', isBlocking: true,
      title: 'SCA flow disruption risk on Move Money tab',
      description: 'The proposed bottom navigation places "Move Money" as a primary tab. The current PSD2 SCA implementation triggers re-authentication when a payment is initiated more than 90 seconds after the last SCA event. The existing SCA timer is bound to the legacy navigation stack, not to the payment initiation event itself. Navigating directly to Move Money from the home screen bypasses the session timer logic — customers could initiate payments that bypass the SCA re-authentication requirement, constituting a PSD2 compliance violation.',
      suggestion: 'Decouple the SCA timer from the navigation stack before Phase 1 beta. Bind the timer to the payment initiation event regardless of entry path. Requires coordination with the Payments & Transfers domain team and a dedicated FCA compliance review of the updated SCA flow.',
      status: 'open', sessionId: SESS_CA, dimensionIndex: null,
      createdAt: new Date('2026-07-08T14:00:00Z'), updatedAt: new Date('2026-07-08T14:00:00Z'),
    },
    // CA — non-blocking: metric gaming risk
    {
      id: 'ch-ca-002', specId: SPEC_CA, source: 'ai_red_team', type: 'design_risk',
      severity: 'medium', phase: 'red_team', isBlocking: false,
      title: 'Feature adoption KR gaming risk via quick action carousel',
      description: 'The success metric "customer uses ≥ 3 non-transactional features within a rolling 30-day window" is measured by tap events. The quick action carousel exposes Savings Pots, Spending Insights, Bill Manager, and Card Controls as direct-tap targets. A customer who taps all 4 in a single session without meaningful engagement will count as a 78% adopter.',
      suggestion: 'Redefine adoption metric to require at least one meaningful downstream action per feature (e.g. for Savings Pots: pot created or deposit made; for Spending Insights: category viewed > 5 seconds). Update the KR definition in the OKR Map before Phase 1 launch.',
      status: 'open', sessionId: SESS_CA, dimensionIndex: null,
      createdAt: new Date('2026-07-08T14:15:00Z'), updatedAt: new Date('2026-07-08T14:15:00Z'),
    },
    // CA — author-raised challenge
    {
      id: 'ch-ca-003', specId: SPEC_CA, source: 'author', type: 'technical',
      severity: 'low', phase: 'red_team', isBlocking: false,
      title: 'Android rollout gap — no A/B test plan defined',
      description: 'Phase 3 (Android, 740k users) has no defined A/B testing or phased rollout plan. Phase 1 and 2 have opt-in beta and phased rollout mechanisms, but Phase 3 is described as a full cutover. A full cutover with no experiment framework risks large-scale UX regression with no quick rollback path.',
      suggestion: 'Define an Android holdout group (10%) running the legacy navigation for 4 weeks post-launch, measured against the same feature adoption metric, before full cutover.',
      status: 'open', sessionId: null, dimensionIndex: null,
      createdAt: new Date('2026-07-09T09:00:00Z'), updatedAt: new Date('2026-07-09T09:00:00Z'),
    },
    // PAY — author-raised, open
    {
      id: 'ch-pay-001', specId: SPEC_PAY, source: 'author', type: 'assumption',
      severity: 'medium', phase: 'foundation_input', isBlocking: false,
      title: 'Cache hit rate assumption untested at scale',
      description: 'The spec assumes a 60% cache hit rate for the 24-hour Open Banking lookup cache. This figure is not backed by production data or a pilot. If the cache hit rate is materially lower (e.g. 30%), per-payment API call volume will be 2x higher than projected, potentially breaching Ozone Bank Connect rate limits during peak hours (4,200 payments/hour 12–2pm).',
      suggestion: 'Run a 2-week shadow-mode pilot logging account lookup frequency before Phase 1 to validate the cache hit rate assumption. Block Phase 1 launch if observed hit rate < 40%.',
      status: 'open', sessionId: null, dimensionIndex: null,
      createdAt: new Date('2026-07-10T16:00:00Z'), updatedAt: new Date('2026-07-10T16:00:00Z'),
    },
  ]);

  // ── 16. Context library (Meridian Bank corpus) ───────────────────────────
  const corpusSeed = [
    {
      id: 'corpus-001', fileName: 'meridian-bank-strategy.md', tier: 'enterprise' as const,
      content: [
        '# Meridian Bank Group — Strategic Objectives FY2026',
        '',
        '## Mission',
        "Become the UK's most recommended retail and business bank — combining digital-first convenience with the trust and stability of a full-service institution.",
        '',
        '## Enterprise OKRs (December 2026)',
        '- O1: Digital NPS >= 68 (currently 54). #1 NPS detractor: payment failures (Q3 2025 Qualtrics n=14,200).',
        '- O2: SME NPS >= 42 (currently 31). SME abandonment rate 38% vs 28% peer-group average (PRA/FCA joint letter Oct 2025).',
        '- O3: Revenue per digital user >= 380 GBP/yr (currently 298). Primary driver: ancillary product adoption (savings, mortgages).',
        '',
        '## Digital Banking Platform OKRs',
        '- Platform availability >= 99.95% rolling 30 days (currently 99.87%)',
        '- Active digital users 3.1M by Q4 2026 (currently 2.14M)',
        '',
        '## Retail Banking OKRs (Q3 2026)',
        '- App active users 2.8M (currently 2.14M)',
        '- Retail churn rate < 4.2% (currently 5.8%)',
        '- Domestic payments failure rate < 0.05% (currently 0.09%)',
        '',
        '## Business Banking OKRs (Q4 2026)',
        '- SME net new accounts +35% YoY (currently +12%)',
        '- Business revenue per relationship 4,800 GBP/yr (currently 3,420)',
        '',
        '## Domain KRs',
        'Payments & Transfers: failure rate < 0.02% by Q2 2026; international tracking adoption > 65%.',
        'Current Account: mobile feature adoption 78% by Q3 2026 (currently 55%); support calls -30%.',
        'Savings & Interest: pot adoption 52% of current account holders (currently 23%); avg balance 3,200 GBP.',
        'SME Onboarding: digital completion rate 85% by Q2 2026 (currently 62%); approval cycle <= 3 days.',
        'Trade Finance: digitised document collection 40% of volume (currently 8%); letter of credit <= 1 day.',
        '',
        '## Regulatory Environment',
        'Active playbook: banking. Key obligations: FCA Consumer Duty PS22/9, PSD2 SCA, AML Regulations 2017, FSMA 2000, UK GDPR, PCI-DSS Level 1.',
        'PSR CP23/20: domestic payment failure rate < 0.05% mandatory by 30 June 2026 (Meridian currently non-compliant at 0.09%).',
        'PRA/FCA joint letter Oct 2025: SME abandonment rate flagged — remediation plan required by Q2 2026.',
      ].join('\n'),
    },
    {
      id: 'corpus-002', fileName: 'regulatory-framework.md', tier: 'enterprise' as const,
      content: [
        '# Meridian Bank — UK Regulatory Framework',
        '',
        '## FCA Consumer Duty (PS22/9)',
        'Effective: 31 July 2023. Applies to all retail and SME products.',
        'Obligations: no sludge practices; each promotion must include a visible dismiss option; Consumer Understanding test required; annual Price and Value assessment.',
        '',
        '## PSD2 Strong Customer Authentication (SCA)',
        'Re-authentication required when payment initiated more than 90 seconds after last SCA event.',
        'SCA methods: TOTP, biometric, hardware key. SMS OTP deprecated for new implementations.',
        'Exemptions: low-value (< 30 GBP), recurring fixed amounts, whitelisted payees.',
        'Non-compliance: FCA enforcement action under PSRs 2017 Regulation 98.',
        'KNOWN DEBT: ForgeRock SCA timer is bound to navigation session, not payment initiation event. Decoupling in backlog — not yet funded.',
        '',
        '## AML Regulations 2017',
        'Schedule 3A: Customer Due Diligence (CDD) mandatory for all new business accounts.',
        'CDD: identity verification, beneficial owner verification, source of funds.',
        'Enhanced Due Diligence (EDD): required for PEPs, complex structures, high-risk jurisdictions.',
        'Record retention: CDD records minimum 5 years from business relationship end (Regulation 40).',
        '',
        '## UK GDPR & Data Protection Act 2018',
        'Data minimisation (Article 5(1)(c)): collect only what is necessary.',
        'Retention: FCA SYSC 9.1.1A requires 6-year retention for regulated activity records.',
        'Right to Erasure (Article 17): not applicable to regulatory retention records (FCA override).',
        'PII encryption mandatory at rest. Customer data stored EU-West-1 only.',
        '',
        '## PCI-DSS Level 1',
        'All card data flows. Zero tolerance for unencrypted card data. Annual QSA audit. Quarterly penetration test.',
        '',
        '## Equality Act 2010',
        'WCAG 2.2 AA mandatory before any public launch. Branch video ID required as fallback for digital identity verification.',
        '',
        '## FSMA 2000 / PSR Enforcement',
        'Section 206: FCA can impose penalties up to 4% of annual revenues.',
        'CP23/20: domestic payment failure rate < 0.05% mandatory by 30 June 2026.',
        'Supervision: Meridian is Tier 1 — significant rule changes require FCA notification under SUP 15.',
      ].join('\n'),
    },
    {
      id: 'corpus-003', fileName: 'tech-architecture.md', tier: 'application' as const,
      content: [
        '# Meridian Bank — Technology Architecture',
        '',
        '## Core Banking Platform',
        'Core banking: Temenos T24. Trade finance: Oracle FLEXCUBE.',
        'API layer: internal REST over mTLS. No direct DB access — all via core banking API.',
        'Event bus: Kafka (customer events, payment events). Consumers subscribe to topic streams.',
        'Deployment: Azure UK South primary, UK West DR. On-premises for core banking.',
        '',
        '## Channel Stack',
        '- Mobile: React Native (iOS + Android). 85% shared codebase.',
        '- Web: Angular 17 (retail). React (business banking, launched Q4 2025).',
        '- API gateway: Kong with mTLS. Rate limiting: 100 req/s per client app.',
        '- Auth: ForgeRock Identity Platform (SSO, MFA, FIDO2 biometric). SCA events via ForgeRock.',
        '',
        '## Payment Infrastructure',
        '- Faster Payments: Vocalink rails. Contract locked until 2028 — no gateway changes permitted.',
        '- CHAPS: direct Bank of England RTGS participant.',
        '- Open Banking: Ozone Bank Connect (FAPI 2.0-certified, Open Banking Directory member).',
        '- International: SWIFT MT103/MT202. SEPA via correspondent bank.',
        '',
        '## Identity & KYC Stack',
        '- KYC: Equifax Identity Verification API v2 (deprecating Oct 2026 — v3 migration required; v3 uses 0-1000 scale vs v2 0-100).',
        '- Liveness: Onfido. Biometric selfie + document capture. SDK in mobile and web.',
        '- Business verification: Companies House live API (no caching — AML Regulations 2017 requirement).',
        '- Sanctions: Dow Jones Risk & Compliance (real-time on account open + daily batch).',
        '',
        '## Data & Analytics',
        '- Data warehouse: Snowflake (Azure UK South). 48-hour freshness SLA.',
        '- A/B testing: Optimizely. Feature flags: LaunchDarkly.',
        '- Observability: Dynatrace APM. Alerting: PagerDuty.',
        '',
        '## Key Constraints',
        '- No production data in dev/staging (FCA requirement).',
        '- PII encrypted at rest (AES-256) and in transit (TLS 1.3 minimum).',
        '- Vocalink gateway: 90-day change notice required. Contract until 2028.',
        '- ForgeRock SCA timer: bound to navigation session — known debt, decoupling in backlog.',
        '- PCI-DSS CDE isolated from general product teams. Card flows require QSA sign-off.',
      ].join('\n'),
    },
    {
      id: 'corpus-004', fileName: 'product-business-rules.md', tier: 'application' as const,
      content: [
        '# Meridian Bank — Product Business Rules',
        '',
        '## Account Eligibility',
        'BR-ACC-001: Retail Current Account — UK resident 18+, Equifax credit score >= 450.',
        'BR-ACC-002: Business Current Account — Companies House Active status (ltd companies) or valid UTR (sole traders). Excluded Phase 1: partnerships, LLPs, PLCs.',
        'BR-ACC-003: Max 2 open applications per CRN simultaneously.',
        '',
        '## KYC & CDD',
        'BR-KYC-001: Equifax score >= 75 (v2 scale, 0-100): auto-pass. 50-74: manual review. < 50: rejection + branch referral.',
        'BR-KYC-002: Equifax v3 (0-1000 scale, from Nov 2026): score >= 750 auto-pass; 500-749 manual; < 500 rejected.',
        'BR-KYC-003: Companies House data must be live API call at CRN submission — no cached data permissible (AML Regulations 2017).',
        'BR-KYC-004: Onfido liveness mandatory for all director-level business applicants.',
        'BR-KYC-005: Financial Crime Compliance review gate mandatory before any launch touching account opening or payments.',
        '',
        '## Payments',
        'BR-PAY-001: Faster Payments via Vocalink. Current failure rate 0.09% (target < 0.02% by Q2 2026).',
        'BR-PAY-002: Open Banking account verification via Ozone Bank Connect must precede every Faster Payment submission.',
        'BR-PAY-003: PSD2 SCA required on every payment initiation. Timer currently bound to ForgeRock navigation session — known gap.',
        'BR-PAY-004: Zero-defect policy — > 0.01% failure rate increase triggers LaunchDarkly rollback.',
        '',
        '## Data Retention',
        'BR-RET-001: Account data retained 6 years from account close date per FCA SYSC 9.1.',
        'BR-RET-002: CDD records 5 years from relationship end per AML Regulations 2017 Regulation 40.',
        'BR-RET-003: Data minimisation at year 3: application content deleted; CDD record retained. Owned by DPO.',
        '',
        '## Access Control',
        'BR-ACL-001: FCC team must explicitly sign off before launch of any feature in payments or account-opening domain.',
        'BR-ACL-002: PCI-DSS scope changes require QSA pre-approval and 30-day change notice.',
      ].join('\n'),
    },
    {
      id: 'corpus-005', fileName: 'prior-decisions.md', tier: 'product' as const,
      content: [
        '# Meridian Bank — Prior Product Decisions',
        '',
        '## Open Banking Directory Onboarding (Published Q3 2025)',
        'Integrated Ozone Bank Connect as FAPI 2.0-certified TPP for Open Banking data and payment initiation.',
        'Key decisions:',
        '- 24-hour lookup cache introduced to manage rate limits. 60% hit rate assumed — not load-tested at peak (4,200 payments/hour 12-2pm).',
        '- International payment tracking out of scope. Separate SWIFT tracker programme.',
        '',
        '## ForgeRock SCA Upgrade (Published Q2 2025)',
        'Upgraded PSD2 SCA from legacy OTP to ForgeRock FIDO2 biometric + TOTP.',
        'Key decisions:',
        '- SCA timer bound to ForgeRock navigation session object, not payment initiation event. Known architectural debt.',
        '- SCA re-authentication window: 90 seconds from last ForgeRock session event.',
        'Open issue: Move Money tab in CA redesign bypasses 90-second timer. FCA compliance risk — logged as blocker in CA Redesign red team.',
        '',
        '## Equifax KYC Integration (Published Q1 2025)',
        'Replaced manual document KYC with Equifax Identity Verification API v2 (0-100 score).',
        'Key decisions:',
        '- Score >= 75: auto-pass. 50-74: manual document. < 50: rejection.',
        '- Onfido liveness added for director-level business applicants.',
        '- v3 API migration deferred — Equifax v2 deprecation confirmed October 2026. Migration spec in progress.',
        '',
        '## Architecture Decision Log',
        'ADR-001: No cached Companies House data for CDD. Live API call mandatory per AML Regulations 2017.',
        'ADR-002: Vocalink gateway frozen until 2028. Payment failure reduction must work within existing gateway constraints.',
        'ADR-003: ForgeRock SCA timer-navigation coupling is architectural debt. Decoupling funded for Q3 2026.',
        'ADR-004: PCI-DSS CDE isolated from product development. Card flows require QSA sign-off before any change.',
        'ADR-005: Scotland and Northern Ireland excluded from Phase 1 SME onboarding — HMRC API unavailable for sole traders in those regions.',
        '',
        '## SME Digital Onboarding (Published Q2 2026)',
        'Companies House API pre-fill + Equifax KYC + Onfido liveness + multi-session save-and-return.',
        'Key outcomes: completion rate 62% -> 85% (England and Wales), application-to-approval 6.5 days -> 2.8 days.',
        'Equifax v2 still in use — v3 migration required by October 2026 before Equifax deprecates v2.',
        'Open change package (cp-sme-002): v2 -> v3 migration, score scale change (0-100 -> 0-1000).',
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
      uploadedBy: USER_ID,
    });
  }

  return NextResponse.json({
    ok: true,
    message: 'Meridian Bank seed complete',
    summary: {
      portfolioNodes: 9, keyResults: 20, guardrails: 6,
      specs: 3, foundationDimensions: 27, elicitationSessions: 3, assumptions: 7,
      challenges: 4, challengeLedger: 7, specVersions: 2, specLayers: 5, redTeamFindings: 2,
      smePacks: 1, smeQuestions: 3, signOffWorkflow: 1, signOffApprovals: 3, approvalCertificate: 1,
      teams: 4, modules: 5, specModuleAssignments: 4,
      changePackages: 2, changePackageLayers: 2,
      corpusFiles: 5,
    },
  });
}
