# System Architecture Overview

## Core Services

### Onboarding Engine
- Stateful flow orchestrator built on Temporal workflows
- Supports branching logic: KYC-lite (< £1,000 risk threshold) vs full KYC
- Average cold-start: 180ms P50, 420ms P99
- Deployed on Fly.io (eu-west-1 primary, us-east-1 failover)

### Identity Verification Service
- Integrates: Onfido (primary), Jumio (fallback), manual review queue
- Document types supported: passport, driving licence, national ID (37 countries)
- Liveness check: passive liveness (default) + active (high-risk triggers)
- SLA: automated decision in <8 seconds for 94% of checks

### Risk Engine
- Real-time scoring: device fingerprint + behavioural biometrics + PEP/sanctions screening
- Score range 0–1000; thresholds: <300 auto-approve, 300–700 enhanced due diligence, >700 manual review
- Sanctions screening: Comply Advantage (updated every 15 minutes)
- False positive rate: 3.2% (industry average: 8–12%)

### Notification Service
- Channels: email (SendGrid), SMS (Twilio), in-app (WebSocket push)
- Retry policy: 3 attempts with exponential backoff; dead-letter queue after 72 hours
- Regulatory constraint: GDPR marketing consent checked before any non-transactional message

## Data Architecture
- Primary database: PostgreSQL 16 (RDS, multi-AZ)
- Event store: Kafka (MSK) — all state transitions published as events
- Search: OpenSearch for document indexing and audit log queries
- Cache: Redis (ElastiCache) — session state and rate limiting
- Object storage: S3 — document scans, audit trails, corpus files

## Key Constraints
- All PII encrypted at rest (AES-256) and in transit (TLS 1.3)
- EU data residency enforced for EU tenants — no cross-region replication of PII
- Rate limits: 1,000 req/min per tenant (burst to 5,000 for 30 seconds)
- API versioning: breaking changes require 6-month deprecation notice

## Integration Patterns
- Inbound: REST API (primary), webhook receiver, Kafka consumer (enterprise)
- Outbound: webhooks with HMAC-SHA256 signing, push to tenant S3 bucket (audit exports)
- SDK: TypeScript/JavaScript SDK (maintained), Python SDK (community-maintained)
