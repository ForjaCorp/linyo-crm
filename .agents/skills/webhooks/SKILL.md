---
name: webhooks
description: Use when implementing or changing incoming webhooks, outgoing webhooks, webhook payloads, webhook logs, retries, signatures, event names, API versions or integrations with Make/n8n/Zapier.
---

# Webhooks Skill

This skill guides webhook implementation for Linyo CRM.

Before using this skill, read:

```txt
AGENTS.md
docs/INDEX.md
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
docs/engineering/01-architecture.md
docs/engineering/05-versioning-and-releases.md
```

When changing persistence, also read:

```txt
docs/product/03-data-model.md
.agents/skills/database-prisma/SKILL.md
```

---

## 1. Webhook types

Linyo has two webhook types:

```txt
incoming webhooks
outgoing webhooks
```

Incoming webhooks:

```txt
external systems send leads into Linyo
```

Outgoing webhooks:

```txt
Linyo sends domain events to external systems
```

Before changing either type, confirm the owning task or cycle in
`docs/backlog/`. Do not assume that a documented contract is already available
in the product.

---

## 2. Incoming webhook purpose

Incoming webhooks allow integrations with:

```txt
Make
n8n
Zapier
landing pages
forms
checkouts
Google Sheets
Typeform
RD Station
custom systems
```

Incoming webhook is an ingestion method, not the commercial source.

Example:

```txt
ingestion_method = webhook
source_platform = meta_ads
source_channel = paid_social
campaign_name = Curso X - Maio
```

---

## 3. Incoming webhook endpoint

Use the implemented versioned endpoint:

```txt
POST /v1/webhooks/incoming/{token}
```

Rules:

* external/integration-facing endpoints must use `/v1`;
* token identifies an incoming webhook and its workspace without exposing the workspace ID;
* invalid token returns safe error.

---

## 4. Incoming webhook processing

Expected flow:

```txt
authenticate token
validate payload
derive a stable deduplication key
create incoming_webhook_event with status = received
enqueue the event for the worker
return 202 with event id and queued status
worker validates the configured field mapping
worker applies the mapped CRM operation in the webhook workspace
worker records normalized payload, result or safe error on the event
```

Return an existing event as a duplicate without applying the CRM operation twice.
Keep the ingestion endpoint fast: do not make external callers wait for contact,
lead, deal, timeline or outgoing-webhook processing.

---

## 5. Incoming webhook payload

Simple example:

```json
{
  "name": "João Silva",
  "phone": "+5582999999999",
  "email": "joao@email.com",
  "source_platform": "meta_ads",
  "source_channel": "paid_social",
  "campaign_name": "Curso X - Maio",
  "tags": ["curso-x", "lead-quente"],
  "custom_fields": {
    "produto_interesse": "Curso X",
    "temperatura": "quente"
  }
}
```

Rules:

* The raw request is a JSON object; required business fields are defined by the
  webhook field mapping, not by a single fixed payload schema.
* Keep raw payload only for event processing and support, masking sensitive values
  when it is later exposed.
* Map recognized attribution fields to native CRM fields.

---

## 6. Incoming webhook response

Accepted example:

```json
{
  "accepted": true,
  "eventId": "uuid",
  "status": "QUEUED"
}
```

Duplicate example:

```json
{
  "duplicate": true,
  "eventId": "uuid",
  "status": "DUPLICATE"
}
```

Error example:

```json
{
  "success": false,
  "error": "invalid_phone",
  "message": "Telefone ausente ou inválido."
}
```

Return errors that help users fix automations without exposing internals.

---

## 7. Incoming webhook logs

Use:

```txt
incoming_webhooks
incoming_webhook_events
```

Log:

```txt
workspace_id
incoming_webhook_id
external_event_id
dedupe_key
status
payload_json
headers_json
normalized_payload_json
error_code
error_message
contact_id
lead_event_id
received_at
processed_at
```

Rules:

* Every accepted incoming call creates an event; repeated deliveries reuse the
  existing event selected by its deduplication key.
* Do not persist secrets and mask sensitive payload or header values before
  displaying them.
* Logs are important for support.

---

## 8. Outgoing webhook purpose

Outgoing webhooks notify external tools when Linyo events happen.

Examples:

```txt
lead entered
deal created
deal moved
deal won
deal lost
message received
message sent
task completed
```

---

## 9. Outgoing webhook events

MVP events:

```txt
contact.created
contact.updated
lead_event.created
deal.created
deal.stage_changed
deal.won
deal.lost
conversation.created
message.received
message.sent
task.created
task.completed
```

Do not rename event names casually.

Create a new event name if semantics change.

---

## 10. Outgoing webhook processing

Expected flow:

```txt
domain event happens
find active outgoing_webhooks for event
create outgoing_webhook_delivery
enqueue webhook-delivery job
worker POSTs payload
save status code and response body
mark success or schedule retry
emit/log failure if needed
```

Important:

> Outgoing webhook failure must not block the main product action.

---

## 11. Outgoing webhook payload versioning

Payloads must include version data.

Minimum:

```json
{
  "event": "deal.won",
  "api_version": "v1",
  "occurred_at": "2026-05-21T15:30:00Z",
  "workspace_id": "uuid"
}
```

Recommended:

```json
{
  "event": "deal.won",
  "api_version": "v1",
  "event_version": "1.0",
  "occurred_at": "2026-05-21T15:30:00Z",
  "workspace_id": "uuid"
}
```

---

## 12. Breaking changes

Breaking webhook changes include:

```txt
removing fields
renaming fields
changing field types
making optional fields required
changing event names
changing authentication behavior
```

Non-breaking changes include:

```txt
adding optional fields
adding new event types
adding metadata fields
```

When unsure, treat as potentially breaking.

---

## 13. Webhook delivery logs

Use:

```txt
outgoing_webhooks
outgoing_webhook_deliveries
```

Track:

```txt
outgoing_webhook_id
event_type
api_version
event_version
payload
status
attempt_count
last_attempt_at
next_retry_at
response_status_code
response_body
error_message
```

---

## 14. Retry policy

MVP retry suggestion:

```txt
attempt 1: immediate
attempt 2: after 1 minute
attempt 3: after 5 minutes
attempt 4: after 30 minutes
```

After final failure:

```txt
status = failed
```

Retries should be handled by worker/queue.

---

## 15. Signatures

Outgoing webhooks may use a signing secret.

Suggested header:

```txt
X-Linyo-Signature
```

Rules:

* do not expose signing secret after creation;
* do not log signing secret;
* document signature verification in user docs when available.

---

## 16. Security

Incoming tokens:

```txt
store hashed when possible
show raw token only once
do not log token
```

Outgoing secrets:

```txt
store securely
do not expose in frontend after creation
do not log
```

Never include secrets in example payloads.

---

## 17. Timeline and domain events

Webhook events should usually be triggered from domain events, not random controller actions.

Example:

```txt
deal.won domain event
  -> timeline event
  -> outgoing webhook delivery
  -> realtime update
```

Do not duplicate webhook dispatch logic in many modules.

---

## 18. Testing

Test:

```txt
incoming token validation
payload validation
phone required
contact creation
lead_event creation
deal/touchpoint creation
outgoing delivery creation
retry scheduling
signature generation
failed webhook logging
```

Use fake URLs/mocks for external delivery.

Do not call real customer endpoints in tests.

---

## 19. Documentation updates

If webhook behavior changes, update:

```txt
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
docs/engineering/05-versioning-and-releases.md
```

When user docs exist, update webhook setup docs in:

```txt
apps/docs
```

---

## 20. Stop conditions

Stop and ask for decision if a webhook task requires:

```txt
unversioned external endpoint
changing existing event names
removing payload fields
making webhook delivery synchronous
logging secrets
calling production customer webhook in tests
changing retry policy
changing signature format
```
