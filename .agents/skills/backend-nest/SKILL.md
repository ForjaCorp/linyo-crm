---
name: backend-nest
description: Use when implementing or changing the NestJS API, backend modules, auth guards, workspace authorization, REST endpoints, WebSocket gateways, queues, workers integration or domain services.
---

# Backend NestJS Skill

This skill guides backend work for Linyo CRM.

Before using this skill, read:

```txt
AGENTS.md
docs/INDEX.md
docs/engineering/01-architecture.md
docs/engineering/04-agent-guidelines.md
docs/product/02-business-rules.md
```

When changing data persistence, also read:

```txt
docs/product/03-data-model.md
.agents/skills/database-prisma/SKILL.md
```

---

## 1. Backend role

The NestJS API is the source of truth for:

```txt
auth validation
workspace authorization
role permissions
business rules
domain events
timeline creation
job scheduling
webhook receiving
realtime events
```

Do not put critical product rules only in the frontend.

---

## 2. App boundary

Backend app:

```txt
apps/api
```

Worker app:

```txt
apps/worker
```

Shared database package:

```txt
packages/database
```

Shared types/utilities:

```txt
packages/shared
```

Rules:

- API handles request/response flows.
- Worker handles async jobs.
- API can enqueue jobs.
- Worker should reuse domain services where practical.
- Do not duplicate core business logic between API and worker.

---

## 3. Module structure

Use domain modules.

Expected modules:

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

Rules:

- Keep business rules in domain services.
- Keep controllers thin.
- Keep provider-specific code inside provider modules.
- Avoid giant generic services.

---

## 4. Auth flow

Supabase Auth handles identity.

Backend must:

```txt
validate Supabase JWT
resolve internal user
verify workspace membership
verify role permission
verify resource workspace_id
```

Never assume:

```txt
valid Supabase token = access to workspace
```

---

## 5. Workspace context

Most requests must resolve a workspace context.

Common sources:

```txt
route param
header
subdomain later
selected workspace in frontend
webhook token
job payload
```

Rules:

- Controllers/services must not operate on tenant data without workspace context.
- Jobs must carry or resolve workspace_id.
- WebSocket connections must join workspace-scoped rooms only after auth.

---

## 6. Permissions

MVP roles:

```txt
admin
manager
seller
```

Basic rules:

```txt
admin -> workspace settings and all data
manager -> all operational CRM data
seller -> own conversations/deals and unassigned conversations
```

Always enforce permissions on backend.

Frontend permission checks are UX only.

---

## 7. DTOs and validation

All external inputs should be validated.

Use DTOs for:

```txt
REST requests
webhook payloads
query filters
message sending
imports
workspace settings
```

Rules:

- Normalize phone numbers in backend.
- Validate required fields.
- Return clear errors.
- Do not trust frontend payloads.
- Do not trust webhook payloads.

---

## 8. Controllers

Controllers should:

```txt
parse request
call service/use case
return response
```

Controllers should not:

```txt
contain complex business rules
call Prisma directly for complex flows
call Evolution directly
perform long-running work
```

---

## 9. Services/use cases

Services should handle business behavior.

Examples:

```txt
CreateManualLeadService
ProcessIncomingWebhookLeadService
HandleInboundWhatsappMessageService
SendOutboundMessageService
MoveDealStageService
MarkDealWonService
MarkDealLostService
ProcessImportJobService
```

Prefer explicit use-case services for complex flows.

---

## 10. Domain events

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

Do not use raw Evolution events as domain events.

Normalize first.

---

## 11. Timeline

Timeline is mandatory for important actions.

When implementing a flow, check whether it should create timeline events.

Examples:

```txt
lead created
lead reentered
deal created
deal moved
deal won
deal lost
message received
message sent
message failed
conversation assigned
note created
task completed
webhook received
webhook delivered
whatsapp disconnected
```

---

## 12. Queues

Use BullMQ for async work.

Queues:

```txt
message-send-queue
webhook-delivery-queue
import-processing-queue
media-processing-queue
maintenance-queue
```

API should enqueue jobs for:

```txt
sending WhatsApp messages
outgoing webhook delivery
spreadsheet imports
media processing
```

Rules:

- Jobs must include workspace_id.
- Jobs must be safe to retry when possible.
- Jobs must log failures.
- Jobs must not access production resources in local/dev.

---

## 13. WebSocket

Use WebSocket for realtime updates.

Rooms:

```txt
workspace:{workspace_id}
conversation:{conversation_id}
user:{user_id}
```

Rules:

- Authenticate socket connection.
- Validate workspace membership before joining room.
- Do not broadcast tenant data globally.
- Keep polling fallback available for important views.

---

## 14. Webhooks

Incoming webhooks:

```txt
authenticate token
create log
validate payload
process lead
return clear response
```

Outgoing webhooks:

```txt
create delivery record
enqueue delivery
retry failure
do not block main action
```

External APIs/webhooks must use `/v1`.

---

## 15. WhatsApp provider

Never call Evolution directly outside `WhatsappModule`.

Use:

```txt
WhatsAppProvider
EvolutionWhatsAppProvider
```

Rules:

- Normalize provider responses.
- Store provider raw payload where useful.
- Keep core CRM model provider-agnostic.
- Fail clearly if account is disconnected.

---

## 16. Error handling

Errors should be clear and safe.

Good errors:

```txt
invalid_phone
workspace_not_found
forbidden
whatsapp_disconnected
contact_not_found
deal_not_found
invalid_webhook_token
```

Do not leak:

```txt
secrets
stack traces in production
internal provider credentials
raw auth headers
```

---

## 17. Testing backend

Prioritize tests for:

```txt
workspace guards
permission checks
phone normalization
contact deduplication
lead_event creation
deal reentry behavior
webhook payload validation
message send failure
stage movement
won/lost flows
```

Use mocks/fakes for:

```txt
Evolution
R2
Supabase when needed
external webhooks
```

Do not test real WhatsApp in automated tests.

---

## 18. Documentation updates

If backend behavior changes, update relevant docs:

```txt
docs/product/02-business-rules.md
docs/product/03-data-model.md
docs/product/04-critical-flows.md
docs/engineering/01-architecture.md
```

If endpoint/webhook behavior changes, update API/webhook docs when they exist.

---

## 19. MCP Recommendations

- Recommend **Context7** for NestJS or external libs when API behavior is uncertain.
- Recommend **GitHub MCP** to investigate CI logs if there is a remote failure.

---

## 20. Stop conditions

Stop and ask for a decision if backend work requires:

```txt
changing workspace isolation rules
changing contact uniqueness
changing lead source model
calling Evolution outside provider
processing imports synchronously
making outgoing webhooks synchronous
adding new dependency
production credentials
destructive database operation
```
