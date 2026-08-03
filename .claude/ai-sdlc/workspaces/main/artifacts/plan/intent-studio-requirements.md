# Intent Studio — Product Foundation Framework Requirements

**Version:** 2.0 (UX Review Fixes Applied)
**Status:** Ready for Implementation
**Last Updated:** 2026-07-01

---

## Executive Summary

Intent Studio is an interactive product development IDE that guides teams through defining a comprehensive product strategy across **14 key dimensions** organized in **4 pillars: Market, Economics, Delivery, Organization**. 

**Key improvements from UX review (v2.0):**
- ✅ Onboarding screen explains Intent Studio and framework
- ✅ Real validation with contradiction detection and dependency checking
- ✅ Contextual grill questions specific to each dimension
- ✅ Save confirmation with timestamps
- ✅ Health score formula transparent and explained
- ✅ Dimension reordering reflects logical dependencies
- ✅ Progress indicators (X of 14 complete)
- ✅ Locking mechanism for dimensions and pillars
- ✅ Help text and tooltips throughout
- ✅ Error handling for unsaved changes

**Core workflow:**
1. User completes onboarding, understands framework
2. Fills in 14 dimensions across 4 pillars (can jump around)
3. Real-time health scoring: **Health = (Completeness × Confidence) / 100**
4. System detects contradictions and flags dependencies
5. Grill-Me challenges weak dimensions with contextual questions
6. Lock dimensions at 80%+ health
7. Lock pillars when all constituent dimensions locked
8. Approve strategy when all 4 pillars locked (100% overall health)

---

## Part 0: Onboarding & Getting Started

### US-000: Onboarding Screen
**Definition:** New users need to understand Intent Studio and the Product Foundation Framework before starting.

**Acceptance Criteria:**

1. **User Story:** As a new user, I want to understand what Intent Studio is and why I should use it.
   - **Given:** I open Intent Studio for the first time
   - **When:** I see the welcome screen
   - **Then:** I see:
     - Clear explanation of Intent Studio (one paragraph)
     - Visual breakdown of 4 pillars (Market, Economics, Delivery, Organization)
     - Why each pillar matters (1-2 sentences per pillar)
   - **And:** I can click "Get Started" to begin

2. **User Story:** As a product manager, I want to see a complete example strategy so I understand what "done" looks like.
   - **Given:** I'm on the onboarding screen
   - **When:** I view the framework explanation
   - **Then:** I see an example: "Smart Notifications Product" with sample content for each pillar
   - **And:** I understand that I'll fill in similar content for my product

---

## Part 1: Health Score & Metrics

### US-001: Health Score Calculation
**Definition:** Users must understand how health scores are calculated so they know why their score changes.

**Acceptance Criteria:**

1. **User Story:** As a product strategist, I want to understand what health score means.
   - **Given:** I'm viewing a dimension card
   - **When:** I see a health percentage (e.g., "64%")
   - **Then:** I can click a "?" tooltip that explains: "Health = (Completeness × Confidence) / 100"
   - **And:** I see examples:
     - "75% Complete, 85% Confident → 64% Health"
     - "100% Complete, 50% Confident → 50% Health"

2. **User Story:** As a user, I want to know what "Completeness" and "Confidence" mean.
   - **Given:** I have a tooltip showing the health formula
   - **When:** I see "Completeness" and "Confidence" terms
   - **Then:**
     - **Completeness** = "How many required fields have content?" (0-100%)
     - **Confidence** = "How validated is this in the market/with customers?" (0-100%, slider)
   - **And:** The tooltip shows these definitions

3. **User Story:** As a PM, I want progress indicators showing how many dimensions I've completed.
   - **Given:** I'm in the main editor
   - **When:** I look at the left sidebar
   - **Then:** I see:
     - "X of 14 Complete" (e.g., "3 of 14")
     - Progress bar showing visual completion
     - Overall strategy health percentage
   - **And:** These update in real-time as I save changes

---

## Part 2: Save & Error Handling

### US-002: Save Confirmation
**Definition:** Users must know when changes are saved and what data persists.

**Acceptance Criteria:**

1. **User Story:** As a user, I want confirmation that my changes were saved.
   - **Given:** I fill in a dimension and click "Save Changes"
   - **When:** The save completes
   - **Then:** I see a green toast notification: "Changes saved ✓"
   - **And:** It disappears after 3 seconds

2. **User Story:** As a user, I want to see when each dimension was last edited.
   - **Given:** I'm viewing a dimension card
   - **When:** I look at the card
   - **Then:** I see "Last saved: 2 minutes ago" (relative time)
   - **And:** Hovering shows exact timestamp (e.g., "2026-07-01 3:45 PM")

3. **User Story:** As a user, I want to be warned if I try to close the editor without saving.
   - **Given:** I'm in the editor modal and have made changes
   - **When:** I click "Cancel" or close the modal
   - **Then:** If content has changed, I see: "Discard changes? You have unsaved content."
   - **And:** I can confirm "Discard" or "Keep Editing"

---

## Part 3: Dimension Editing & Validation

### US-003 through US-016: 14 Dimensions (detailed below)

Each dimension follows this pattern:

**User Story 1:** As a [role], I want to fill in [dimension] so [outcome].
- **Given:** I click "Edit" on the dimension card
- **When:** The editor modal opens
- **Then:** I see:
  - Dimension title and description
  - Context-specific text area(s) for content
  - Confidence slider (0-100%, labeled "Unvalidated" ← → "Market Validated")
  - Help text explaining what to include
  - Examples of good content
  - "Save Changes" and "Get Challenge" buttons

**User Story 2:** As a [role], I want to understand what makes this dimension complete.
- **Given:** I'm editing the dimension
- **When:** I review the requirements
- **Then:** I see a bulleted list of what to address:
  - Required fields (must be filled)
  - Optional fields (nice-to-have)
  - Evidence requirements (what validates this)

**User Story 3:** As a [role], I want to get an adversarial challenge on this dimension.
- **Given:** I fill in the dimension
- **When:** I click "Get Challenge"
- **Then:** A grill modal appears with a contextual question from a Product Strategist persona
- **And:** I can provide a response and rate my confidence
- **And:** I get constructive feedback that acknowledges my answer

---

## MARKET PILLAR (4 Dimensions)

### US-003: Product Vision
**Why it matters:** Clear product vision aligns the team and enables strategic decision-making.

**What to include:**
- Mission statement (1-2 sentences): What is the core purpose?
- Ambition (5-10 year vision): What does success look like?
- Strategic objectives (2-3): What specific goals does this serve?
- Why us: What unique assets or perspective do we have?

**Validation Rules:**
- All three fields must have content (0-100% completeness)
- Mission should be clear and motivating (flagged if too vague)
- Ambition should be aspirational but plausible (flagged if too generic)
- Strategic objectives should map to corporate strategy (checked against Strategic Fit)

**Grill-Me Questions:**
- "What makes this mission defensible against well-funded competitors?"
- "How would you pitch this to a skeptical board in 30 seconds?"
- "What corporate strategy change would invalidate this mission?"

---

### US-004: Problem Definition
**Why it matters:** Validating real user problems prevents building unwanted solutions.

**What to include:**
- User pain points (2-3): What frustrates users today?
- Unmet needs (1-2): What's missing from current solutions?
- Latent desires (1): What might users not yet realize they need?
- Evidence sources: How do you know these are real?
- Quantification: How many users affected? Willingness to pay to solve?

**Validation Rules:**
- ≥2 distinct pain points documented
- ≥1 unmet need identified
- Evidence source indicated (primary/secondary)
- Quantification present (% market, cost, WTP) for credibility

**Grill-Me Questions:**
- "How confident are you that users rank this as their TOP problem (not just A problem)?"
- "What evidence would prove this problem is NOT as severe as you think?"
- "If you solved this tomorrow, would customers actually switch to you?"

---

### US-005: Market Window
**Why it matters:** Timing is everything; a great product at the wrong moment fails.

**What to include:**
- Macro/regulatory drivers: What's changing in the market?
- Technology breakthroughs: What became possible recently?
- Competitive landscape: Are incumbents slow to move?
- Adoption window: Is there a limited-time opportunity?

**Validation Rules:**
- ≥1 macro/regulatory driver identified
- ≥1 technology or trend enabler mentioned
- Window duration clear (when does this close?)
- Not evergreen (if it's "always a good time," it's not a window)

**Grill-Me Questions:**
- "What happens if you're 2 years too early or too late with this product?"
- "How long is this window actually open? (months? years?)"
- "What's preventing incumbents from solving this today?"

---

### US-006: Competitive Position
**Why it matters:** Knowing how you win clarifies strategy and prevents commodity competition.

**What to include:**
- Direct competitors: Who else is in this space?
- Indirect competitors: What are users using today as workarounds?
- Differentiation: What makes you different/better?
- Defensibility: What moat protects you long-term?
- Risk of disruption: What could outflank your approach?

**Validation Rules:**
- ≥2 competitors identified (direct or indirect)
- Differentiation is NOT just "better" (must be specific)
- Moat identified (IP, network effects, switching costs, etc.)
- Realistic assessment of threats

**Grill-Me Questions:**
- "What's the ONE thing competitors would need to do to make your product irrelevant?"
- "Why can't an incumbent dominate this space with their existing customer relationships?"
- "If you win market share, how do you defend against price-based competition?"

---

## ECONOMICS PILLAR (4 Dimensions)

### US-007: Revenue Model
**Why it matters:** Monetization determines viability; wrong model kills great products.

**What to include:**
- Revenue stream(s): SaaS, licensing, marketplace, freemium, etc.?
- Pricing: Per-user? Per-transaction? Per-value-delivered?
- Unit economics: CAC, LTV, gross margin, payback period?
- Pricing tiers: Starter/Professional/Enterprise or simpler?

**Validation Rules:**
- Revenue model explicitly stated (not "TBD")
- Pricing is defensible (connected to value delivered)
- Unit economics make sense (LTV > 3× CAC, gross margin >50%)
- Tiers align with Market segments

**Grill-Me Questions:**
- "How do you win on price without having the lowest costs?"
- "What happens to unit economics at 10× current scale?"
- "Would customers actually pay this price, or is it aspirational?"

---

### US-008: Market Size
**Why it matters:** TAM must be large enough to justify investment and support growth.

**What to include:**
- TAM (Total Addressable Market): Full market if you capture everyone
- SAM (Serviceable Market): Market you can realistically reach
- SOM (Serviceable Obtainable Market): Year 1-3 realistic capture
- Target segments: Who buys first? Who buys biggest?
- Segment sizing: How many customers in each segment?

**Validation Rules:**
- TAM calculation shown (not just "huge")
- SAM is realistic fraction of TAM
- SOM is achievable with stated resources
- Segments are distinct and quantified
- Contradiction check: TAM vs Revenue Model (large TAM should justify pricing tier strategy)

**Grill-Me Questions:**
- "How did you calculate TAM? What data backs this up?"
- "Could TAM be 10× smaller than your estimate and you'd still proceed?"
- "Which segment will you dominate FIRST, and why?"

---

### US-009: Financial Model
**Why it matters:** Profitability path and capital requirements must be realistic.

**What to include:**
- 3-year revenue forecast: Based on what assumptions?
- Cost structure: COGS, S&M, R&D, G&A
- Break-even point: When do you reach profitability?
- Capital required: How much funding do you need?
- Path to scale: How do unit economics improve at scale?

**Validation Rules:**
- Forecast is based on stated assumptions (not magic)
- Costs are itemized, not estimated vaguely
- Break-even timing is realistic for the market
- Capital required is within reasonable venture/corporate boundaries
- Dependency check: Does break-even timeline conflict with Market Window?

**Grill-Me Questions:**
- "What's the biggest cost assumption that could be wrong?"
- "How much would customer acquisition cost need to drop for break-even to be 6 months earlier?"
- "If revenue is 20% below forecast, do you still break even?"

---

### US-010: Launch Plan
**Why it matters:** Good products fail if go-to-market is wrong.

**What to include:**
- Target customer segment (first 100, 1K, 10K)
- Customer acquisition channels: Sales? Marketing? Virality?
- Pricing strategy: Freemium? Trial? Enterprise? 
- Distribution: Direct? Partner? Marketplace?
- Launch timeline: Soft launch? Beta? GA?

**Validation Rules:**
- Launch plan must precede Revenue Model (can't monetize if you can't reach customers)
- Channels aligned with segment behavior (B2B → sales, B2C → marketing)
- CAC assumptions connected to channel choice
- Dependency check: Does Launch Plan support Revenue Model margins?

**Grill-Me Questions:**
- "How will you acquire the first 100 customers (not your friends)?"
- "What if your primary distribution channel closes to you?"
- "How quickly can you adjust if launch plan isn't working?"

---

## DELIVERY PILLAR (4 Dimensions)

### US-011: Architecture
**Why it matters:** Technical decisions determine scalability, security, and team velocity.

**What to include:**
- Core systems: What are the main tech components?
- Infrastructure: Cloud? On-prem? Hybrid?
- Scalability strategy: How do you handle 10× growth?
- Data & security: How do you handle data safely?
- Key risks: What's the riskiest tech dependency?

**Validation Rules:**
- Architecture matches problem scope (don't over-architect)
- Scalability strategy addresses stated Market Window growth
- Security approach appropriate for data sensitivity
- Team has or can hire required expertise (checked against Team Structure)

**Grill-Me Questions:**
- "What's the riskiest part of this architecture?"
- "Could a startup outpace you with a simpler tech stack?"
- "At 1M users, what part of this architecture becomes the bottleneck?"

---

### US-012: Features
**Why it matters:** MVP scope determines time-to-market and capital requirements.

**What to include:**
- MVP scope: Minimum features to solve Problem Definition?
- Differentiating features: What makes you win?
- Nice-to-have features: What to add in year 2?
- Feature roadmap: Prioritization and timeline?
- Dependency chains: Which features depend on others?

**Validation Rules:**
- MVP is truly minimal (not bloated with "nice-to-haves")
- Differentiators are connected to Competitive Position
- Roadmap prioritizes features that drive Revenue Model
- Feature set justified by Problem Definition (not over-scoped)

**Grill-Me Questions:**
- "What ONE feature could you remove without losing viability?"
- "Can you ship MVP without [feature X]? Why or why not?"
- "If a competitor shipped half your features first, could they win?"

---

### US-013: Partnerships
**Why it matters:** External dependencies can make or break a product.

**What to include:**
- Strategic partners: Who do you need to win with?
- Integration dependencies: APIs, data, infrastructure?
- Exclusivity: Can partners work with competitors?
- Risk mitigation: What if key partner fails?
- Timeline: When are partnerships locked?

**Validation Rules:**
- Partnerships are explicitly named (not vague "strategic partners")
- Exclusivity terms documented (do they compete with you?)
- Fallback plan if partnerships don't materialize
- Integration complexity realistic vs. timeline
- Dependency check: Do Architecture and Features require partner commitments?

**Grill-Me Questions:**
- "What's your plan if this partner becomes unavailable?"
- "Could a competitor lock in this same partner and block you?"
- "Are partnership agreements signed or still theoretical?"

---

### US-014: Team Structure
**Why it matters:** You execute through people; missing skills become critical blockers.

**What to include:**
- Org structure: Reporting lines and decision rights?
- Required expertise: What skills are must-haves vs. nice-to-have?
- Current gaps: What do you need to hire?
- Hiring timeline: When do you need each role?
- Culture/process: How will the team work together?

**Validation Rules:**
- Expertise required matches Architecture and Features scope
- Gaps are explicit (don't assume you'll "figure it out")
- Hiring timeline aligns with launch plan (don't launch without key engineers)
- Reporting structure supports decision-making
- Dependency check: Can stated team deliver Delivery Pillar on timeline?

**Grill-Me Questions:**
- "Are you missing expertise in any critical area?"
- "Can existing team deliver or do you need to hire first?"
- "What's your retention risk if acquisition happens?"

---

## ORGANIZATION PILLAR (2 Dimensions)

### US-015: Strategic Fit
**Why it matters:** Great products fail if they don't align with corporate strategy.

**What to include:**
- Corporate assets to leverage: Brands, customer base, technology, data?
- Strategic alignment: Which corporate goals does this serve?
- Synergies: How does this amplify existing business?
- Portfolio fit: Does this cannibalize existing products?
- Exit path: Acquisition target? Core business? Spin-off?

**Validation Rules:**
- Assets identified are REAL (not wishful thinking)
- Synergies are documented with quantification (not vague)
- Cannibalization risk assessed honestly
- Alignment with stated corporate strategy
- Dependency check: Does Strategic Fit justify Delivery Pillar investment?

**Grill-Me Questions:**
- "What corporate assets give you unfair advantage in this space?"
- "What would lose support from the board about this idea?"
- "If this fails, what do we learn for the core business?"

---

### US-016: Value Creation
**Why it matters:** Stakeholder alignment prevents misalignment and supports executive sponsorship.

**What to include:**
- For users: What problem are you solving? What's the benefit?
- For business: Revenue? Market position? Customer retention?
- For employees: Opportunity? Learning? Impact?
- For shareholders: Return on capital? Risk-reward?
- Success metrics: How do you measure if this worked?

**Validation Rules:**
- Value proposition is clear for each stakeholder group
- Success metrics are measurable (not "become category leader")
- Metrics connect to financial model forecasts
- Dependency check: Do success metrics require all other dimensions to succeed?

**Grill-Me Questions:**
- "If you achieve Product Vision but fail financially, was it worth it?"
- "What metric would convince skeptics this was the right bet?"
- "Who loses if you win (and is that a problem)?"

---

## Part 4: Cross-Dimension Validation

### US-017: Contradiction Detection
**Definition:** System must detect logical contradictions between dimensions.

**Acceptance Criteria:**

1. **User Story:** As a strategist, I want the system to flag contradictions so I resolve them.
   - **Given:** I fill in multiple dimensions
   - **When:** A contradiction is detected
   - **Then:** The "Conflicts & Dependencies" panel shows:
     - Title: "Large Market Size / Small Revenue Model"
     - Description: "TAM suggests $2B+ market, but revenue model is freemium-only without enterprise tier"
     - Suggested resolution: "Add enterprise tier to revenue model OR revise TAM estimate"
   - **And:** System suggests which dimension(s) to revisit

**Contradiction Rules:**
1. **Large Market Size + No Revenue Model** → "Can't capture large market without monetization strategy"
2. **Large Market Size + Tiny Launch Segment** → "Launch plan too narrow for stated market"
3. **Complex Architecture + Small Team** → "Microservices require senior engineers; small team should use monolith"
4. **Short Time-to-Market + Large Feature Scope** → "MVP too ambitious for stated launch timeline"
5. **Enterprise Pricing + Direct Sales + 100-person team** → "Sales costs will kill unit economics at this scale"

---

## Part 5: Locking & Sign-Off

### US-018: Dimension Locking
**Definition:** Users must explicitly confirm dimensions are "ready" before locking.

**Acceptance Criteria:**

1. **User Story:** As a PM, I want to lock dimensions when I'm confident in them.
   - **Given:** A dimension has ≥80% health
   - **When:** I click "Lock" on the dimension card
   - **Then:**
     - Dimension shows lock icon + "Locked - read-only"
     - Content is not editable (must unlock to change)
     - Lock timestamp is shown
   - **And:** I can unlock and edit again if needed

---

### US-019: Pillar Locking
**Definition:** Pillar is locked when all constituent dimensions are locked.

**Acceptance Criteria:**

1. **User Story:** As a strategist, I want to lock an entire pillar to signal readiness.
   - **Given:** All 4 dimensions in a pillar are locked
   - **When:** I view the pillar in the sidebar
   - **Then:** A "Lock Pillar" button appears
   - **And:** Clicking it locks all 4 dimensions as a unit
   - **And:** Pillar shows lock icon and can't be edited without unlocking all 4 dimensions

---

### US-020: Strategy Approval
**Definition:** Strategy is "done" when all 4 pillars are locked and overall health ≥100%.

**Acceptance Criteria:**

1. **User Story:** As an executive, I want to approve the final strategy.
   - **Given:** All 4 pillars are locked and overall health = 100%
   - **When:** I click "Approve Strategy"
   - **Then:**
     - System confirms: "🎉 Strategy Approved!"
     - Strategy is marked as "Locked & Approved"
     - Export options appear (PDF, share, etc.)
   - **And:** I can no longer edit (must create a new version to change)

---

## Part 6: Quality Standards

**Test Coverage:** ≥85% of dimension content flows and validation rules  
**Performance:** <200ms for dimension saves, health score updates  
**Accessibility:** WCAG 2.1 AA for form inputs, color contrast, keyboard navigation  
**Data Persistence:** All changes auto-saved; no data loss on browser crash  

---

**End of Requirements Document**
