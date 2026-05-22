---
name: crm-business-rules
description: Use when implementing or changing Linyo CRM product behavior, business rules, lead flows, contacts, deals, conversations, WhatsApp flows, imports, webhooks, timeline, tasks or MVP scope.
---

# CRM Business Rules Skill

This skill guides implementation of Linyo CRM product behavior.

Before using this skill, read:

```txt
AGENTS.md
docs/INDEX.md
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
```

When data model changes are involved, also read:

```txt
docs/product/03-data-model.md
```

---

## 1. Product scope

Linyo MVP is a simple CRM for teams that sell through WhatsApp.

MVP includes:

```txt
WhatsApp QR
Inbox
Contacts
Deals
Pipeline
Manual lead creation
Spreadsheet imports
Incoming webhooks
Outgoing webhooks
Timeline
Tasks
Notes
Tags
Basic dashboard
User documentation
```

MVP does not include:

```txt
WhatsApp official API
Omnichannel
Mass campaigns
Advanced chatbot
Visual automation builder
Meta Conversions API
Mobile app
Enterprise permissions
Advanced BI
```

Do not implement post-MVP scope unless explicitly requested.

---

## 2. Core product principle

Use this principle for product decisions:

```txt
Complexity in the backend, simplicity for the user.
```

The user should not need to understand:

```txt
UTMs
ad IDs
provider payloads
ctwa metadata
webhook internals
Evolution internals
database relationships
```

The user should see useful views, summaries and actions.

---

## 3. Core entity separation

Do not confuse these entities:

```txt
Contact = person or company being served
Conversation = WhatsApp communication thread
Deal = commercial opportunity
Lead event = lead entry or reentry
Timeline = historical record of important events
```

Important:

```txt
Contact is not a deal.
Conversation is not a deal.
Lead event is not a contact.
```

---

## 4. Workspace isolation

Every product rule must respect `workspace_id`.

A contact, deal, message, webhook or import belongs to one workspace.

Never assume global CRM data.

---

## 5. Contact rules

Contacts are unique by phone inside a workspace.

Correct:

```txt
unique(workspace_id, phone_e164)
```

Incorrect:

```txt
unique(phone_e164)
```

Email is not unique.

When updating existing contacts, default to safe update:

```txt
fill empty fields
do not overwrite existing filled fields by default
```

---

## 6. Lead source rules

Always separate:

```txt
ingestion_method = how the lead entered Linyo
source_platform = where the lead came from commercially
```

Examples:

```txt
manual + meta_ads
spreadsheet_import + google_ads
webhook + meta_ads
whatsapp_message + whatsapp
```

Never treat `manual` or `spreadsheet_import` as the commercial source by default.

---

## 7. Lead events

Create `lead_event` for:

```txt
manual lead creation
spreadsheet import row
incoming webhook lead
first WhatsApp message from new contact
relevant lead reentry
```

Never overwrite lead source history.

Use:

```txt
lead_events
deal_touchpoints
```

to preserve source and reentry history.

---

## 8. Deal rules

In MVP:

```txt
one open deal per contact in the main pipeline
```

If a lead reenters while an open deal exists:

```txt
create lead_event
create deal_touchpoint
update last_touch_lead_event_id
do not create duplicate open deal
```

Create a new deal only if:

```txt
no open deal exists
previous deal was won
previous deal was lost
```

---

## 9. Pipeline rules

Default stages:

```txt
Novo lead
Em atendimento
Qualificado
Oferta enviada
Ganho
Perdido
```

Stage types:

```txt
open
won
lost
```

Moving to won/lost must trigger the appropriate won/lost flow, not only update a column.

---

## 10. Won/lost rules

When deal is won:

```txt
status = won
won_at = now
pipeline_stage_id = won stage
timeline event is created
webhook event may be dispatched
```

When deal is lost:

```txt
status = lost
lost_at = now
lost_reason_id is required
lost_reason_note is optional
timeline event is created
webhook event may be dispatched
```

Lost reason is required.

---

## 11. WhatsApp QR rules

MVP uses WhatsApp via QR.

The customer-facing concept is:

```txt
Connect WhatsApp by QR Code
```

Do not expose Evolution as a customer-facing concept.

If WhatsApp is disconnected:

```txt
show clear status
fail sending clearly
do not pretend message was sent
do not promise recovering messages received while disconnected
```

---

## 12. Conversation rules

Do not create a conversation just because a lead was manually created or imported.

Create or reopen conversation when:

```txt
lead sends WhatsApp message
user starts WhatsApp conversation
```

If seller replies to an unassigned conversation:

```txt
assign conversation to that seller automatically
```

---

## 13. Message rules

Messages must be persisted.

Statuses:

```txt
pending
sent
delivered
read
failed
```

Failures must be visible.

If WhatsApp is disconnected, message should not silently succeed.

---

## 14. Import rules

Spreadsheet import is for CRM organization, not mass messaging.

Allowed:

```txt
create contacts
create deals
create lead_events
apply tags
assign owners
create tasks
```

Forbidden in MVP:

```txt
import spreadsheet and send message to everyone automatically
```

Imports must use jobs and row-level logs.

---

## 15. Webhook rules

Incoming webhook:

```txt
authenticates workspace
logs request
validates payload
creates lead_event
creates/updates contact
creates deal or touchpoint
```

Outgoing webhook:

```txt
asynchronous
logged
retryable
does not block main action
versioned payload
```

---

## 16. Timeline rules

Timeline is mandatory.

Important actions should create timeline events.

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
conversation.assigned
note.created
task.completed
webhook.received
webhook.sent
whatsapp.connected
whatsapp.disconnected
```

---

## 17. User-facing simplicity

Do not expose raw technical fields to sellers by default.

Prefer summaries like:

```txt
Origem: Meta Ads
Campanha: Curso X - Maio
Última entrada: Hoje
Lead voltou 2 vezes nos últimos 15 dias
```

Advanced/technical details should be hidden under admin/debug areas.

---

## 18. Documentation

If product behavior changes, update:

```txt
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
```

If the data model changes, also update:

```txt
docs/product/03-data-model.md
```
