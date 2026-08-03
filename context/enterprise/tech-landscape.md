# Enterprise Context — Technology Landscape

**Tier:** Enterprise  
**Last Updated:** 2026-07-10  
**Owner:** David Park (Platform Lead)  
**Confidence:** High  
**Review cadence:** Quarterly

---

## Approved technology stack

### Languages
| Language | Status | Notes |
|---|---|---|
| TypeScript | ✅ Approved — preferred | All new services |
| Python | ✅ Approved | Data pipelines, ML services |
| SQL (PostgreSQL) | ✅ Approved | Primary database |
| Java | ⚠️ Legacy only | No new Java services; existing services in maintenance mode |
| COBOL | ⚠️ Legacy only | Mainframe only; no new development |

### Frameworks and runtimes
| Framework | Status | Notes |
|---|---|---|
| Next.js | ✅ Approved | Frontend applications |
| Node.js / Fastify | ✅ Approved | Backend APIs |
| React | ✅ Approved | UI components |
| FastAPI | ✅ Approved | Python microservices |
| Spring Boot | ⚠️ Legacy only | Existing Java services only |

### Data
| Technology | Status | Purpose |
|---|---|---|
| PostgreSQL (AWS RDS) | ✅ Approved | Primary relational store |
| Redis | ✅ Approved | Caching, session state |
| S3 | ✅ Approved | Document / file storage |
| pgvector | 🔄 Evaluating | Vector store for embeddings (Crucible use case) |
| Neo4j | 🔄 Evaluating | Graph store for RE engine (Phase 2) |

### Infrastructure
| Component | Standard | Notes |
|---|---|---|
| Cloud | AWS (EU-WEST-1) | All production workloads; EU data residency enforced |
| Container | Docker + ECS Fargate | No self-managed Kubernetes |
| CI/CD | GitHub Actions | All pipelines |
| Secrets | AWS Secrets Manager | No hardcoded secrets; no .env in repos |
| IaC | Terraform | All infrastructure as code |
| Observability | Datadog | Metrics, logs, traces; OTel instrumentation standard |

### Auth and identity
| Component | Standard |
|---|---|
| SSO | Okta (SAML 2.0) |
| SCIM | Okta SCIM 2.0 |
| Service-to-service | AWS IAM roles; short-lived tokens via AWS STS |
| Customer identity | AWS Cognito (customer portal) |

### Messaging and integration
| Component | Standard | Notes |
|---|---|---|
| Async messaging | AWS SQS + SNS | Standard for all async flows |
| Event streaming | AWS EventBridge | Domain events |
| API style | REST (OpenAPI 3.1) | All external APIs; GraphQL for BFF layer only |
| Notification delivery | SendGrid (email), Twilio (SMS) | Approved vendors |

---

## Explicitly NOT approved

- MongoDB, DynamoDB — use PostgreSQL
- Firebase — not compliant with data residency policy
- LangChain, LlamaIndex — use Anthropic SDK directly
- Any LLM provider without ZDR agreement — currently only Anthropic has ZDR in place
- Self-hosted LLM inference — not approved; use Anthropic API

---

## Relevant platform services (reuse before build)

| Service | Owner | What it provides |
|---|---|---|
| `notification-engine` | Platform team | Email/SMS/push via SendGrid/Twilio; all notification delivery goes through here |
| `auth-service` | Platform team | Internal service-to-service auth, token issuance |
| `document-store` | Platform team | S3 wrapper with virus scanning and audit logging |
| `audit-logger` | Platform team | Immutable audit log service; all PII access must be logged here |
| `feature-flags` | Platform team | LaunchDarkly wrapper; use for all feature rollouts |
