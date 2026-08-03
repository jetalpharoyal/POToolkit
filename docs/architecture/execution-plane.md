# Execution Plane Architecture

**Document type:** Architecture specification · **Status:** Reference for Keel PRD v0.4  
**Owner:** Architecture leadership · **Audience:** Engineering leaders, architects, platform teams  
**Reference context:** This document extends the PRD (§10 Execution Plane) with detailed architectural patterns, decision frameworks, and governance models for long-running process orchestration at enterprise scale.

---

## Executive Summary

The **execution plane** is the architectural layer that coordinates work across service boundaries and over extended time horizons. It determines:

- How long-running business processes (claims workflows, order fulfillment, customer onboarding) are decomposed into executable steps
- Where state is maintained and how it is persisted across failures
- How failures are detected, handled, and compensated
- Whether systems are observably progressing toward completion
- The cost and complexity of governance

This document provides:

1. **Execution Plane Topology Framework** — Decision tree for choosing between local, service-scoped, domain-scoped, and cross-domain execution (§2)
2. **State Management Patterns** — Where state lives and why it matters (§3)
3. **Execution Contracts** — The specification binding orchestrators and services (§4)
4. **Failure Mode Design** — How failures are classified and handled (§5)
5. **Observability Architecture** — Making invisible processes visible (§6)
6. **Execution Complexity Heuristics** — When to refactor or rearchitect (§7)
7. **Execution Versioning** — Managing process evolution without breaking in-flight instances (§8)
8. **Cost Architecture** — Understanding and optimizing the cost of orchestration (§9)
9. **Execution Governance** — The control systems that keep orchestration coherent at scale (§10)

---

## 1. The Execution Plane Topology Decision Framework

Not all long-running processes require the same execution infrastructure. The right topology depends on: **process complexity** (number of steps, branching logic), **number of participating systems** (single service vs. multiple domains), and **operational maturity** (can the team run a workflow engine?).

### Topology 1: Local Execution (Within-Service)

**What it is:** A long-running operation executed entirely within a single service, maintained in that service's process or database state.

**Example:** An email-sending service that sends a batch of emails, retrying failed sends, tracking delivery status.

**When to use:**
- The entire operation is owned by a single service
- No cross-service coordination required
- State can be maintained in the owning service's database
- Failure is contained to the owning service

**Implementation approach:**
- Simple state machine in code or database
- Retry logic embedded in the service
- Compensation (if needed) in the service
- Observability through the service's standard logging

**Cost:** Minimal — no dedicated orchestration infrastructure

**Risk:** If the state becomes complex (many steps, many conditional branches), the service becomes a hidden orchestration engine that is difficult to reason about and test.

**Complexity limit:** Max 8 steps, max 4 conditional branches, max 1 external service call

**Anti-pattern:** A service with 30+ steps of internal state machine logic is a signal that the process should be externalised to a dedicated execution engine.

---

### Topology 2: Service-Scoped Execution

**What it is:** A dedicated execution engine (Temporal, Kafka Streams, a custom state machine) owned and operated by a single service team, managing processes that are mostly contained within that service's domain but may call external services.

**Example:** The payments service owns a Temporal workflow that orchestrates: validate payment, charge card, record transaction, send confirmation. These steps mostly happen in the payments domain but call the ledger service and the notification service.

**When to use:**
- A single team owns the entire process
- The process calls multiple external services but is fundamentally that team's responsibility
- The process is complex enough (>5 steps, conditional logic, compensation) to justify a dedicated engine
- The team has the operational capability to run a workflow engine

**Implementation approach:**
- Dedicated workflow engine deployed by the service team
- Workflows are code (owned by the service team's repository)
- External service calls go through well-defined APIs
- State is owned by the workflow engine
- Compensation logic is explicit in the workflow

**Cost:** Operational overhead of running the workflow engine (typically 2-4 FTE for an established engine)

**Governance:** The service team's ADR documents the workflow design, integration points, and failure modes.

**Risk:** Over time, the workflow engine becomes a shared infrastructure used by other teams. If not actively managed, it becomes a bottleneck. Transition to Topology 3 before this happens.

**Complexity limit:** Max 15 steps, max 8 conditional branches, max 5 external service calls, max 7-day process duration

---

### Topology 3: Domain-Scoped Execution

**What it is:** A shared workflow engine that coordinates processes within a bounded domain (Claims, Orders, Payments, Customer Onboarding), used by multiple teams within that domain.

**Example:** The Claims domain has a shared Camunda instance. Claims intake, claims assessment, claims approval, and claims payment are all modeled in workflows that reference each other. Teams across the claims domain use the shared engine.

**When to use:**
- Multiple teams within a domain own pieces of a larger process
- The process is complex (>10 steps) with conditional logic and compensation
- The domain has sufficient process governance to manage shared workflows
- The volume justifies the operational investment (>10 active workflows)

**Implementation approach:**
- Shared workflow engine operated by the domain platform team
- Workflows are designed collaboratively: domain leads define the flow, implementation teams define the step logic
- Workflows as BPMN (visually designed, human-readable) or code-based (developer-written)
- External calls (to other domains' services) go through well-defined APIs
- State is owned by the engine, with strict data ownership

**Cost:** Significant operational overhead. A domain-scoped workflow engine typically requires 4-8 FTE (operators, architects, developers who maintain it). Only justified if the domain has >10 active workflows.

**Governance:** 
- Workflow ownership is clear: which team owns each workflow?
- Integration contracts are explicit: which external services does this workflow call, and what are the contracts?
- A workflow review process similar to ADR review for code changes

**Risk:** The domain-scoped engine becomes a bottleneck if the team managing it cannot keep up with workflow definition requests. The platform team ends up owning the domain's business logic.

**Complexity limit:** Max 50 parallel workflows, max 10 participating services, max 1MB instance state, max 10K queue depth

---

### Topology 4: Cross-Domain Execution (Exception)

**What it is:** Orchestration of a process that spans multiple domains, coordinating work across them.

**Example:** A new customer order → charges payment (Payments domain) → checks coverage (Claims domain) → reserves inventory (Supply domain) → schedules delivery (Logistics domain).

**When to use:**
This is the **exception case**, not the default. A cross-domain orchestration should exist only when:
- The process is truly a unified business operation that cannot be decomposed into domain-scoped pieces
- The volume justifies the coordination overhead
- The participating domains have agreed on the execution contract
- There is governance at the organisational level to manage conflicts between domain boundaries and cross-domain execution

**Implementation approach:**
- Dedicated cross-domain orchestrator (typically a central workflow engine)
- Orchestrator calls domain-scoped APIs or domain-scoped orchestrators (never direct integration)
- State of the cross-domain process is owned by the orchestrator; domain-specific state is owned by each domain
- Compensation logic must be negotiated and agreed between domains

**Cost:** Very high. A cross-domain orchestrator requires not just technical infrastructure but organisational governance. You need domain leads to agree on execution contracts.

**Governance:** 
- A formal cross-domain orchestration review board
- Clear ownership of the orchestrator (which team operates it, which team owns the workflow logic)
- Domain isolation rules: the cross-domain orchestrator can call domain APIs, but cannot directly access domain databases or internals
- A contract between the orchestrator and each domain (what the orchestrator expects from the domain, what the domain expects from the orchestrator)

**Red flags:**
- More than 3 cross-domain orchestrations existing in the organisation
- A cross-domain orchestrator that is operated by a team that also owns a participating domain (conflict of interest)
- Domain APIs that exist only to satisfy the cross-domain orchestrator (the domain is being reshaped around the orchestration need)

---

## 2. Execution State Management

Where execution state lives is the most important design decision in execution plane architecture. It determines: observability, resilience, consistency guarantees, and operational complexity.

### Option A: State in the Orchestrator

**What it is:** The workflow engine or orchestrator maintains the state of the process. The service being called (step handler) does not know or care about its position in a larger process.

**Example:**
```
Orchestrator (Temporal/Camunda): "Step 1: Call payment service. 
Step 2: Call inventory service. Step 3: Call notification service."

Payment Service: "I received a call to process a payment. I processed it. 
I returned success. I don't know what happens next."
```

**Advantages:**
- Complete visibility: the orchestrator has the full picture of execution state
- Easy to pause, resume, or inspect any process instance
- Compensation logic is centralised in the orchestrator
- Workflow versioning is managed by the orchestrator
- Observability is comprehensive

**Disadvantages:**
- External services are stateless; if they need to know they are part of a process, they learn through callbacks
- Tight coupling between orchestrator and services: the orchestrator must know the interface of every service it calls
- Long-running processes hold state in the orchestrator, which can create memory/scaling pressure

**When to use:** Topology 2 (service-scoped) and Topology 3 (domain-scoped) execution. The orchestrator is purpose-built for this.

---

### Option B: State in Participating Services

**What it is:** Each participating service maintains state about its role in the process. The orchestrator is merely a routing layer.

**Example:**
```
Order Service: "I'm an order, I have state: intake → pending_payment → 
pending_inventory → pending_delivery → completed"

Payment Service: "I received a payment request. I maintain the payment state.
When payment completes, I publish PaymentCompleted event."

Inventory Service: "I received an inventory request. I maintain the 
reservation state. When inventory is available, I publish InventoryReserved."
```

**Advantages:**
- Services are autonomous; each maintains its own state
- No central orchestrator as a single point of failure
- Natural event-driven architecture
- Scales well; no central state store
- Loose coupling between services

**Disadvantages:**
- No single system has the full picture; you must correlate state across services
- Compensation logic is distributed; each service must know how to undo its work
- Observability requires distributed tracing across all services
- Process versioning is complex (different services have different versions live)
- Deadlocks are possible (order waiting on payment, payment waiting on billing)

**When to use:** Topology 1 (local execution, within a single service) or Topology 4 (cross-domain, where no single orchestrator is appropriate or domains insist on autonomy).

---

### Option C: Hybrid State

**What it is:** The orchestrator maintains a simplified view of process state (current step, status), while participating services maintain detailed state about their work. State is synchronized through events and callbacks.

**Example:**
```
Orchestrator (simplified state): 
{processId, currentStep: "payment", status: "in_progress"}

Payment Service (detailed state):
{paymentId, amount, status: "charged", transactionId, timestamp}

Payment Service publishes PaymentCompleted event → 
Orchestrator updates state to {currentStep: "inventory", status: "in_progress"}
```

**Advantages:**
- Moderate coupling and moderate visibility
- Orchestrator doesn't need to know all details
- Services maintain autonomy
- Good balance of complexity and operational observability

**Disadvantages:**
- Synchronisation between orchestrator and services can drift
- More moving parts; more coordination
- Testing is complex (must verify state coherence across multiple systems)

**When to use:** Topology 3 (domain-scoped) when the domain has moderate complexity and the participating services are relatively independent.

---

## 3. Execution Contracts

An execution contract is the specification that binds the orchestrator and the participating services. Without it, the orchestra and the musicians are playing different songs.

### The Execution Contract Structure

Every workflow step must have an explicit execution contract:

```yaml
EXECUTION_STEP: ProcessPayment

TRIGGER:
  source: orchestrator
  signal: "process_payment"
  context:
    orderId: string (UUID)
    amount: decimal
    customerId: string

EXECUTION:
  service: PaymentService
  endpoint: POST /payments/process
  timeout: 30 seconds
  retries: 3 (exponential backoff, max 5 minutes)
  idempotency: 
    key: orderId + amount + customerId
    duration: 24 hours

SUCCESS_RESPONSE:
  status: 200
  body:
    paymentId: string
    transactionId: string
    timestamp: ISO8601
  next_step: "reserve_inventory"

FAILURE_HANDLING:
  on_timeout:
    action: retry
    after: 5 seconds
  on_4xx:
    action: fail_process
    reason: "invalid_request"
    compensation: refund_reserved_inventory
  on_5xx:
    action: retry
    after: exponential_backoff
    max_retries: 3
    fallback: manual_review_queue

COMPENSATION:
  if_process_fails_after_this_step:
    trigger: RefundPayment
    context: 
      paymentId: from_success_response
      orderId: from_trigger

OBSERVABILITY:
  required_metrics:
    - step_duration
    - success_rate
    - failure_reason_distribution
  required_logs:
    - step_started (log level: info)
    - step_completed (log level: info)
    - step_failed (log level: error, include full context)
  required_trace:
    - correlation_id propagated to service
    - span created for service call
    - span includes outcome

VERSIONS:
  - v1: original implementation
  - v2: added retry logic (deployed 2024-Q2, sunset 2024-Q4)
  - v3: current (deployed 2024-Q3)
```

The execution contract is the service-level SLA for orchestration. It is more specific than a standard API contract because it includes orchestration-specific concerns: timeouts, retries, compensation, failure handling, observability instrumentation.

---

## 4. Execution Failure Mode Design

The way you handle failure in execution defines the reliability of your orchestration.

### Failure Classification

**Transient failures** (the operation might succeed if retried):
- Network timeout (service temporarily unreachable)
- Service overload (503 Service Unavailable)
- Temporary resource unavailability (all connections in pool consumed)

**Permanent failures** (retrying won't help):
- Invalid input (400 Bad Request)
- Authorization failure (401/403)
- Service does not support the operation (404)
- Service permanently rejects the request based on business logic

**Uncertain failures** (might be transient or permanent, unclear):
- Response timeout (did the operation complete or not?)
- Abrupt connection close
- Service went down during operation

### Failure Handling Strategies

**Strategy 1: Retry with Exponential Backoff**

```
Failure: transient
Retry: up to N times
Backoff: 1s, 2s, 4s, 8s, 16s... (exponential)
Jitter: add randomness to prevent thundering herd
Max wait: 5 minutes
```

**Strategy 2: Fail Fast and Compensate**

```
Failure: permanent or uncertain (post-idempotency timeout)
Action: Stop the process
Compensation: Undo all completed steps in reverse order
Owner: The orchestrator triggers compensation workflow
```

**Strategy 3: Human Review Queue**

```
Failure: uncertain or high-value impact
Action: Route to human decision queue
Decision: Operator decides: retry, mark failed, manual intervention
Owner: Separate human workflow process
```

**Strategy 4: Graceful Degradation**

```
Failure: Optional step (e.g., "send notification")
Action: Log the failure, continue process
Compensation: None (notifications are optional)
Owner: The orchestrator continues regardless
```

### The Idempotency Invariant in Failure Handling

A critical property of orchestration-aware services: **idempotency**.

When you retry a step, you are calling the service again with the same inputs. If the service is not idempotent, the second call will produce a different outcome than the first:

```
First call: charge_payment(orderId=123, amount=$100) → success, $100 charged
Network failure → Orchestrator doesn't receive success
Orchestrator retries: charge_payment(orderId=123, amount=$100) → $100 charged again
Result: Customer charged $200

This is a disaster.
```

**Idempotency design:**
1. Client (orchestrator) provides an idempotency key (unique identifier for this operation)
2. Service stores the mapping: idempotency_key → operation_result
3. If the same idempotency key is received again, service returns the same result without re-executing

Idempotency must be enforced at the execution contract level:

```yaml
IDEMPOTENCY:
  required: true
  key_generation: "orderId + operation_type"
  key_lifetime: 24 hours
  key_collision_handling: "return original result"
```

---

## 5. Execution Observability

A process that runs for hours or days is invisible to standard request-response monitoring. Execution observability requires a different model.

### Core Execution Metrics

**Process-level metrics:**

- **Process instance count** (grouped by status: in_progress, completed, failed, waiting)
- **Process duration** (P50, P95, P99 execution time from start to completion)
- **Process failure rate** (percentage of instances that fail)
- **Process step completion rate** (percentage of process instances that complete each step successfully)

**Step-level metrics:**

- **Step duration** (time from invocation to completion, per step)
- **Step success rate** (percentage of invocations that succeed)
- **Step retry rate** (percentage that required retries)
- **Step timeout rate** (percentage that hit timeout)
- **Step compensation rate** (percentage that required compensation)

**Operational metrics:**

- **Queue depth** (number of waiting steps across all process instances)
- **Average wait time** (average time a step waits before being executed)
- **Compensation duration** (time required to undo failed steps)

### Execution Dashboards

A standard operational dashboard for a process should show:

```
PROCESS DASHBOARD: Order Processing

Last 24 hours:
├─ Total instances: 10,542
├─ Success: 10,401 (98.7%)
├─ Failed: 87 (0.8%)
├─ In progress: 54 (0.5%)

By Step (completion rate):
├─ ValidateOrder: 99.9%
├─ ProcessPayment: 98.1% (red flag: lower than others)
├─ ReserveInventory: 97.3%
├─ NotifyCustomer: 99.8%

Latency:
├─ P50: 2.3s
├─ P95: 15.4s
├─ P99: 47.8s

Failures (root cause distribution):
├─ Payment timeout: 45 instances (52%)
├─ Inventory unavailable: 28 instances (32%)
├─ Notification service down: 14 instances (16%)

Recent failures (last 1 hour):
├─ Order 982: failed at step 2, reason: timeout, status: retrying
├─ Order 971: failed at step 3, reason: inventory, status: compensating
├─ Order 960: failed at step 1, reason: validation, status: manual review
```

---

## 6. Execution Complexity Heuristics

When is a process too complex for a given topology?

### Topology 1 (Local Execution) Complexity Limit

- **Max steps:** 8
- **Max conditional branches:** 4
- **Max external service calls:** 1
- **Max loop depth:** 1
- **Max simultaneous executions:** 100 (per process type)

**When exceeded:** Move to Topology 2.

### Topology 2 (Service-Scoped) Complexity Limit

- **Max steps:** 15
- **Max conditional branches:** 8
- **Max external service calls:** 5
- **Max loop depth:** 2
- **Max simultaneous executions:** 10,000 (per process type)
- **Max process duration:** 7 days

**When exceeded:** Move to Topology 3 (if domain-scoped) or re-decompose (if single-service).

### Topology 3 (Domain-Scoped) Complexity Limit

- **Max parallel workflows:** 50
- **Max participating services:** 10
- **Max orchestrator memory per instance:** 1MB
- **Max instance queue depth:** 10,000

**When exceeded:** You need architectural redesign. Consider: splitting workflows, increasing operational resources, or moving to event-driven choreography.

---

## 7. Execution Versioning

Workflow code evolves. Business logic changes. API contracts evolve. What happens to in-flight process instances when you change the workflow?

### Semantic Versioning for Processes

- **Major version** (v1 → v2): Breaking change in the workflow (step reordered, compensation logic changed, new mandatory step added). Old instances cannot migrate mid-flight.
- **Minor version** (v1.0 → v1.1): Additive change (new optional step, improved error handling). Old instances can continue; new instances use new version.
- **Patch version** (v1.0 → v1.0.1): Bug fix. Behavioural change that does not require new instances.

### Handling In-Flight Instances

When you change a workflow:

```
Scenario 1: Breaking change (ProcessPayment moved after ReserveInventory)
├─ Old instances: Continue with old workflow until completion
├─ New instances: Start with new workflow
├─ Migration: Manual (operator decides case-by-case, or automatic if 
              the new order is backwards-compatible)

Scenario 2: Minor change (Added optional step NotifyViaEmail)
├─ Old instances: Continue without the step (acceptable, they don't 
                  know about it)
├─ New instances: Include the step

Scenario 3: Bug fix (Fixed timeout handling in ProcessPayment)
├─ Old instances: Can be migrated automatically (same business outcome, 
                  better reliability)
├─ New instances: Start with fix
```

---

## 8. Execution Cost Architecture

Long-running processes have hidden costs. Orchestration infrastructure scales with the number of in-flight instances, not just with throughput.

### Cost Components

**Orchestrator operational cost:**
- Running the workflow engine (compute, storage, network)
- Scales with: number of concurrent instances, size of instance state, frequency of state updates
- Example: Temporal cluster for 100K concurrent instances costs ~$10K/month in cloud infrastructure

**Service-call overhead:**
- Each orchestrated step makes a service call
- Cost = (calls per process) × (calls per second) × (cost per call)
- 10,000 processes/day × 5 steps per process × $0.0001 per API call = $5/day

**Compensation cost:**
- When processes fail, compensation steps must undo the work
- If failure rate is 2% and compensation costs 2x the original step cost:
  - Extra cost = 2% × 100% × 2x = 4% overhead for compensation

---

## 9. Execution Anti-Patterns and How to Avoid Them

**Anti-pattern 1: The Timeout-Free Orchestration**

A workflow with no timeouts. Steps can wait indefinitely. When a downstream service goes down, in-flight processes hang forever.

**Fix:** Every step must have a timeout. Default: the service's p99 latency + 2x buffer.

**Anti-pattern 2: The Silent Failure**

A step fails but the orchestrator logs it and continues as if nothing happened. The process is corrupted.

**Fix:** Distinguish transient from permanent failures. Transient → retry. Permanent → stop and compensate.

**Anti-pattern 3: The God Orchestrator**

One central orchestration engine coordinating all long-running processes across the entire organization. Every team's process changes require central team involvement.

**Fix:** Multiple orchestrators, each with a clear scope (service-scoped, domain-scoped). The central team operates shared infrastructure, not all workflows.

**Anti-pattern 4: The Uncompensated Failure**

A workflow fails mid-way. Step 1 completed, step 2 failed. No compensation logic exists. The effects of Step 1 stay in place. Data becomes inconsistent.

**Fix:** For every step that has consequences, define compensation.

**Anti-pattern 5: The Tightly-Coupled Orchestration**

The orchestrator has direct knowledge of 20+ services and their APIs. Adding a new service requires changing the orchestrator.

**Fix:** Orchestrators should have limited fan-out (max 4-5 direct service calls). Beyond that, call domain APIs, not individual services.

**Anti-pattern 6: The Invisible Idempotency Key**

Services are supposed to be idempotent, but there is no mechanism to enforce or test this. The orchestrator retries, and half the time the service executes twice.

**Fix:** Idempotency is a contract. Build it into the execution contract. Verify with automated tests.

---

## 10. Execution Governance

At enterprise scale, long-running processes become a governance concern. You need visibility into: how many processes are running, where they are stuck, which are failing, which are consuming resources disproportionately.

### Execution Inventory

Maintain a registry of all orchestrated processes:

```yaml
ProcessRegistry:
  - ProcessName: ClaimsProcessing
    Topology: Domain-Scoped
    Engine: Camunda
    Owner: Claims domain lead
    SLA: Complete within 5 business days
    Annual_volume: 250,000
    Critical: true
    
  - ProcessName: NotificationQueue
    Topology: Service-Scoped  
    Engine: Temporal
    Owner: Notification service team
    SLA: Complete within 1 hour
    Annual_volume: 50M
    Critical: false
```

### Execution SLOs

Every process has an SLO:

```
ProcessName: ClaimsProcessing
├─ P50_duration: 2 days (50% complete in 2 days)
├─ P95_duration: 4 days (95% complete in 4 days)
├─ P99_duration: 7 days (99% complete in 7 days)
├─ Failure_rate_SLO: <1%
└─ Compensation_success_rate: >99%
```

### Execution Conformance Checks

Automated fitness functions that verify execution architecture compliance:

```
☐ Every process has documented SLO and failure handling
☐ Every step has timeout and retry policy
☐ Every step has idempotency key generation
☐ Every process has compensation logic (or explicit rationale for why not)
☐ Every process is included in operational dashboards
☐ Every process has documented versioning strategy
☐ Cross-domain processes: approved by domain leads before deployment
```

---

## Integration with Keel PRD

This Execution Plane Architecture document is referenced in:

1. **PRD §10 (Execution Plane - FR-EXE):** Detailed design decisions for the harness, testing fabric, security & CVE remediation, modernisation engine, and scaffolding
2. **Customer Journey — Build · Test · Deploy · Measure (Shared Tail):** Step-by-step workflow for how features flow through the execution plane

**Key references:**
- Topology selection feeds into AaC decisions (PRD §7.5)
- State management patterns inform workflow design (PRD §10.1)
- Execution contracts are instances of "curated, terse, enforceable" standards (PRD §5, Principle 6)
- Grill-me at each execution step (PRD §10.1, FR-EXE-03a) incorporates these architectural patterns
- Execution cost modeling (this doc §8) feeds into cost governance requirements (PRD §3.2 O4, cost OKR; NFR-08 cost governance)

---

*End of Execution Plane Architecture. Treated as a reference document for the PRD; see PRD §10 and Customer Journey for application details.*
