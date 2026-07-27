---
description:
---

# Workflow — Add Webhook Event

Use this workflow when adding or changing an outgoing webhook event, incoming webhook behavior, webhook payload, webhook version, signature behavior or retry behavior.

Before changing a webhook capability, identify its owning backlog epic and
confirm its status there. Do not describe a capability as available unless its
owning task or cycle is `done`.

---

## 1. Read context

Before changing webhooks, read:

```txt
AGENTS.md
docs/INDEX.md
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
docs/engineering/05-versioning-and-releases.md
.agents/skills/webhooks/SKILL.md
```

If persistence changes, also read:

```txt
docs/product/03-data-model.md
.agents/skills/database-prisma/SKILL.md
```

---

## 2. Identify the webhook change

Define:

```txt
Is this incoming or outgoing?
Is this a new event or changed event?
Who consumes it?
Is it customer-facing?
Does it affect Make/n8n/Zapier users?
Does it require payload version change?
Does it require database changes?
Does it require user docs?
```

External-facing webhook behavior must be versioned.

---

## 3. Check event naming

Use stable event names.

Examples:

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

Do not rename existing events casually.

If semantics change significantly, prefer creating a new event.

---

## 4. Define payload

Every outgoing webhook payload must include:

```txt
event
api_version
occurred_at
workspace_id
```

Recommended:

```txt
event_version
```

Example:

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

## 5. Check breaking changes

Breaking changes include:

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

If breaking, stop and ask for approval.

---

## 6. Implement through domain events

Webhook dispatch should be triggered by domain events.

Correct:

```txt
deal.won domain event
  -> timeline event
  -> outgoing webhook delivery
  -> realtime update
```

Avoid scattering webhook sending logic across controllers.

---

## 7. Delivery behavior

Outgoing webhook delivery must be:

```txt
asynchronous
logged
retryable
non-blocking
```

Failure must not block the main product action.

Use:

```txt
outgoing_webhooks
outgoing_webhook_deliveries
webhook-delivery-queue
```

---

## 8. Incoming webhook behavior

Incoming webhook should:

```txt
authenticate token
create log
validate payload
normalize phone
create/update contact
create lead_event
create deal or touchpoint
create timeline
return clear response
```

Webhook is an ingestion method, not commercial source.

---

## 9. Security

Rules:

```txt
do not log tokens or secrets
store incoming tokens hashed when possible
show raw token only once
do not expose signing secret
use safe error messages
do not call real customer endpoints in tests
```

Suggested signature header:

```txt
X-Linyo-Signature
```

---

## 10. Update docs

Update relevant docs:

```txt
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
docs/engineering/05-versioning-and-releases.md
```

When user docs exist, update:

```txt
apps/docs
```

If data model changes, update:

```txt
docs/product/03-data-model.md
```

---

## 11. Add tests

Test when practical:

```txt
event creation
payload shape
api_version presence
signature generation
delivery record creation
retry scheduling
failure logging
incoming token validation
incoming payload validation
```

Use fake endpoints/mocks.

Never call real customer endpoints in tests.

---

## 12. Run checks

Run when available:

```bash
pnpm check
pnpm typecheck
pnpm test
pnpm build
```

If commands do not exist yet, report that foundation setup has not created them.

---

## 13. Final response

Respond with:

```txt
Done:
- ...

Webhook changes:
- ...

Payload/version impact:
- ...

Docs updated:
- ...

Checks run:
- ...

Risks / follow-ups:
- ...
```
