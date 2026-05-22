---
trigger: always_on
---

# Architecture Rules

These rules guide architecture decisions for Linyo CRM.

Before changing architecture, read:

```txt
docs/engineering/01-architecture.md
docs/product/03-data-model.md
docs/product/04-critical-flows.md
```

---

## 1. Architecture style

Linyo MVP uses a modular monolith.

Do not introduce microservices during MVP unless explicitly approved.

The backend should be one main API application organized by domain modules, plus a separate worker process for async jobs.

Expected apps:

```txt
apps/web
apps/api
apps/worker
apps/docs
```

Expected packages:

```txt
packages/database
packages/shared
packages/config
packages/ui
```

---

## 2. Dependency direction

Correct direction:

```txt
Frontend
  -> API
    -> Domain services
      -> Database / Queue / Provider interfaces
```

Do not make the frontend the source of business truth.

Do not put critical product rules only in the frontend.

Backend must validate:

```txt
auth
workspace access
role permissions
data ownership
business rules
```

---

## 3. Domain modules

Backend modules should be organized by domain.

Initial modules:

```txt
AuthModule
WorkspacesModule
MembersModule
ContactsModule
LeadEventsModule
DealsModule
PipelinesModule
ConversationsModule
MessagesModule
WhatsappModule
WebhooksModule
ImportsModule
TasksModule
NotesModule
TagsModule
TimelineModule
FilesModule
ReportsModule
RealtimeModule
```

Do not create random utility modules that hide business logic.

Business behavior should live in the relevant domain module.

---

## 4. WhatsApp provider isolation

Evolution is only a provider.

Correct:

```txt
MessagesModule
  -> WhatsappModule
    -> WhatsAppProvider
      -> EvolutionWhatsAppProvider
```

Incorrect:

```txt
MessagesModule
  -> direct HTTP call to Evolution
```

Rules:

- Do not leak Evolution-specific field names into core CRM models.
- Normalize provider payloads into Linyo domain events.
- Keep future providers possible.
- Do not expose Evolution as a customer-facing concept.

---

## 5. Async architecture

Use queues for operations that are slow, retryable or external.

Use workers for:

```txt
WhatsApp message sending
outgoing webhook delivery
spreadsheet imports
media processing
retry logic
maintenance jobs
```

Do not process large imports synchronously.

Do not block user actions while waiting for outgoing webhooks.

Do not leave retryable external operations without logs.

---

## 6. Realtime architecture

Primary realtime mechanism:

```txt
WebSocket
```

Fallback:

```txt
polling
```

Use realtime for:

```txt
message.received
message.sent
message.status_updated
conversation.updated
conversation.assigned
deal.stage_changed
deal.won
deal.lost
whatsapp.status_changed
import.finished
webhook.delivery_failed
```

Do not make the app unusable if WebSocket fails.

---

## 7. Storage architecture

Do not store binary files in Postgres.

Use object storage for:

```txt
WhatsApp media
spreadsheet imports
documents
future exports
avatars if needed
```

Approved provider for MVP:

```txt
Cloudflare R2
```

Database stores metadata only.

Prefer signed URLs for sensitive files.

---

## 8. API versioning

External and integration-facing APIs must be versioned.

Use:

```txt
/v1
```

Examples:

```txt
POST /v1/incoming-webhooks/{token}/leads
GET /v1/webhook-events
POST /v1/outgoing-webhooks/test
```

Do not create customer-facing endpoints without versioning.

---

## 9. Database architecture

Use Postgres and Prisma.

Rules:

- Tenant-owned tables must include `workspace_id`.
- Core CRM data should be relational.
- JSONB can be used for raw payloads and flexible metadata.
- Prisma migrations are required for schema changes.
- Add indexes for workspace-scoped queries.

Do not make tenant-owned records global by accident.

---

## 10. Event-driven behavior

Important business changes should produce domain events.

Examples:

```txt
contact.created
lead_event.created
deal.created
deal.stage_changed
deal.won
deal.lost
message.received
message.sent
message.failed
webhook.received
webhook.sent
whatsapp.connected
whatsapp.disconnected
```

Domain events may trigger:

```txt
timeline
outgoing webhooks
realtime updates
dashboard updates
future automations
```

Do not use raw provider events as domain events without normalization.

---

## 11. Documentation requirement

If architecture changes, update:

```txt
docs/engineering/01-architecture.md
```

If the change affects product behavior, also update relevant product docs.

Do not introduce architecture by implementation only.
