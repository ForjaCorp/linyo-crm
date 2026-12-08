---
trigger: always_on
---

# Architecture Rules

Source of truth: `docs/engineering/01-architecture.md`. Update it in the same
task when architecture changes.

- Modular monolith: one API organised by domain module, plus a worker process.
  Microservices need explicit approval.
- Business rules live in the owning domain module and are enforced by the
  backend (auth, workspace access, role, ownership); the frontend is never the
  only guard.
- Slow, retryable or external work runs in a queue and worker, and is logged:
  message sending, outgoing webhooks, imports, media, maintenance.
- Realtime is WebSocket with polling fallback; screens stay usable without it.
- Binary files go to object storage (Cloudflare R2) with metadata in Postgres;
  sensitive files use signed URLs.
- Postgres with Prisma: core CRM data is relational, JSONB holds raw payloads and
  flexible metadata, workspace-scoped queries are indexed.
- Customer-facing and integration endpoints are versioned under `/v1`.
- Important business changes emit domain events (`deal.won`, `message.received`),
  which drive timeline, webhooks and realtime. Provider events are normalised
  before becoming domain events.
