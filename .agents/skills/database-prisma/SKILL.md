---
name: database-prisma
description: Use when changing Prisma schema, database models, migrations, constraints, indexes, seed data, workspace scoping, relationships or data persistence behavior.
---

# Database and Prisma Skill

This skill guides database and Prisma work for Linyo CRM.

Before using this skill, read:

```txt
AGENTS.md
docs/INDEX.md
docs/product/03-data-model.md
docs/engineering/01-architecture.md
docs/engineering/05-versioning-and-releases.md
```

For product behavior, also read:

```txt
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
```

---

## 1. Source of truth

The conceptual data model is documented in:

```txt
docs/product/03-data-model.md
```

Prisma schema must follow that document unless a product/engineering decision changes it.

If schema and docs conflict, do not silently choose one.

Instead:

```txt
identify the conflict
update docs and schema together when appropriate
ask for human decision if unclear
```

---

## 2. Multi-workspace rule

Every tenant-owned table must include:

```txt
workspace_id
```

Tenant-owned examples:

```txt
contacts
deals
lead_events
deal_touchpoints
conversations
messages
tasks
notes
tags
webhooks
imports
timeline_events
whatsapp_accounts
files
```

Rules:

* Queries must scope by `workspace_id`.
* Updates must scope by `workspace_id`.
* Deletes must scope by `workspace_id`.
* Jobs must carry or resolve `workspace_id`.
* WebSocket events must respect workspace rooms.

Never create tenant data without workspace ownership.

---

## 3. User/workspace model

Core identity tables:

```txt
users
workspaces
workspace_members
```

Supabase Auth handles identity.

Linyo tables handle:

```txt
internal user record
workspace membership
roles
permission checks
```

`users` should include:

```txt
supabase_user_id
email
name
status
```

`workspace_members` should include:

```txt
workspace_id
user_id
role
status
```

Constraint:

```txt
unique(workspace_id, user_id)
```

---

## 4. Contact rules

Contact phone is unique inside workspace.

Correct constraint:

```txt
unique(workspace_id, phone_e164) where deleted_at is null
```

Important:

```txt
phone is not globally unique
email is not unique
```

Do not create:

```txt
unique(phone_e164)
unique(email)
```

unless a future approved rule changes this.

---

## 5. Lead event model

`lead_events` preserves source and reentry history.

It should support:

```txt
ingestion_method
event_type
source_platform
source_channel
campaign fields
UTM fields
ad IDs
click IDs
CTWA metadata
raw_payload
occurred_at
```

Important:

```txt
ingestion_method != source_platform
```

Examples:

```txt
manual + meta_ads
spreadsheet_import + google_ads
webhook + meta_ads
whatsapp_message + whatsapp
```

Never overwrite old source history.

---

## 6. Deal model

`deals` represent commercial opportunities.

Important fields:

```txt
contact_id
pipeline_id
pipeline_stage_id
status
owner_id
created_from_lead_event_id
first_touch_lead_event_id
last_touch_lead_event_id
won_at
lost_at
lost_reason_id
lost_reason_note
```

MVP rule:

```txt
one open deal per contact in the main pipeline
```

Recommended constraint:

```txt
unique(workspace_id, contact_id, pipeline_id) where status = 'open' and deleted_at is null
```

Note:

Prisma may not support every partial index directly in schema syntax. If needed, use SQL migration carefully and document it.

---

## 7. Deal touchpoints

Use `deal_touchpoints` to preserve attribution/reentry.

Fields:

```txt
workspace_id
deal_id
contact_id
lead_event_id
touchpoint_type
occurred_at
```

Constraint:

```txt
unique(deal_id, lead_event_id)
```

Do not duplicate open deals to represent reentry.

---

## 8. Timeline

Timeline is mandatory.

Use `timeline_events` for important business actions.

Fields:

```txt
workspace_id
contact_id
deal_id
conversation_id
actor_type
actor_user_id
event_type
title
description
metadata
created_at
```

Use JSON metadata for structured event details.

Do not skip timeline for important domain actions.

---

## 9. Raw payloads and JSONB

JSONB can be used for:

```txt
raw_payload
metadata
options
provider_raw_payload
request_payload
response_payload
normalized_data
```

Do not use JSONB to avoid modeling core CRM entities.

Good JSONB use:

```txt
provider payloads
webhook raw payloads
timeline metadata
custom fields if MVP needs speed
```

Bad JSONB use:

```txt
contacts core fields
deal status
pipeline stage
workspace ownership
message status
permissions
```

---

## 10. Custom fields

Two possible approaches:

Fast MVP:

```txt
custom_fields JSONB on contacts/deals
```

Robust model:

```txt
custom_field_definitions
custom_field_values
```

If choosing the fast MVP approach, document the decision and keep future migration path in mind.

Do not use custom fields for native attribution fields like:

```txt
utm_source
campaign_id
ad_id
gclid
fbclid
source_platform
phone
owner_id
status
pipeline_stage_id
```

---

## 11. Webhook logs

Incoming and outgoing webhook logs are required.

Incoming:

```txt
incoming_webhooks
incoming_webhook_events
```

Outgoing:

```txt
outgoing_webhooks
outgoing_webhook_deliveries
```

Rules:

* Record every accepted incoming delivery as an event and enforce deduplication
  per incoming webhook.
* Log every outgoing delivery attempt.
* Store status and error message.
* Retry data should be persisted.
* Do not let outgoing webhook failure block main action.

---

## 12. Import jobs

Spreadsheet imports must be tracked by:

```txt
import_jobs
import_job_rows
```

Rules:

* Import processing is async.
* Each row must have a status.
* Row errors must be visible.
* Do not process large imports synchronously.
* Phone is required.

---

## 13. Files

Do not store binary files in Postgres.

Use:

```txt
files
```

to store metadata and R2 object keys.

Fields should include:

```txt
workspace_id
storage_provider
storage_bucket
storage_key
mime_type
size_bytes
original_filename
```

Use signed URLs for sensitive files when possible.

---

## 14. Migrations

Every schema change requires a Prisma migration.

Never edit migrations already applied to shared/prod environments.

Before creating migration, check:

```txt
Does it drop data?
Does it rename a field?
Does it add a non-null field?
Does it need a default?
Does it affect large tables?
Does it need a backfill?
```

Destructive migrations require human approval.

---

## 15. Indexes

Add indexes for common workspace-scoped access patterns.

Examples:

```txt
contacts: workspace_id + phone_e164
deals: workspace_id + pipeline_stage_id + status
conversations: workspace_id + status + last_message_at
messages: workspace_id + conversation_id + created_at
lead_events: workspace_id + contact_id + occurred_at
timeline_events: workspace_id + contact_id + created_at
webhooks: workspace_id + status + created_at
```

Do not rely only on application filtering for data separation.

---

## 16. Seeds

Seed data should use fake data only.

Allowed examples:

```txt
João Silva
Maria Souza
Curso X
Clínica Exemplo
+5582999999999
```

Do not use real customer data.

Seed should create:

```txt
workspace
admin user mapping if needed
default pipeline
default stages
default lost reasons
sample tags if useful
```

---

## 17. Prisma client usage

Expected package:

```txt
packages/database
```

Rules:

* Keep Prisma schema and migrations in database package.
* Export Prisma client or factory from database package.
* Do not instantiate many Prisma clients randomly.
* Backend and worker should share database package patterns.

---

## 18. Validation after changes

After database changes, run when available:

```bash
pnpm prisma validate
pnpm prisma generate
pnpm typecheck
pnpm test
```

If commands are not created yet, mention that the foundation task is incomplete.

---

## 19. Documentation updates

If schema changes, update:

```txt
docs/product/03-data-model.md
```

If schema change affects behavior, also update:

```txt
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
```

If migration/release behavior changes, update:

```txt
docs/engineering/05-versioning-and-releases.md
```

---

## 20. MCP Recommendations

- Recommend **Prisma MCP** to inspect schema and local DB when useful.
- Migrations and schema changes still require validation and human review.

---

## 21. Stop conditions

Stop and ask for human decision if a database task requires:

```txt
production database access
destructive migration
dropping data
removing workspace_id
changing contact uniqueness rules
changing lead source model
changing deal open uniqueness rule
editing applied migrations
using customer data in seeds/tests
```
