---
description:
---

# Workflow — Change Database Schema

Use this workflow when changing Prisma schema, migrations, database constraints, indexes, seed data or persistence behavior.

---

## 1. Read context

Before changing schema, read:

```txt
AGENTS.md
docs/INDEX.md
docs/product/03-data-model.md
docs/engineering/05-versioning-and-releases.md
.agents/skills/database-prisma/SKILL.md
```

If behavior changes, also read:

```txt
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
```

---

## 2. Identify the change

Describe:

```txt
Which entity changes?
What fields are added/changed/removed?
What relationships change?
What indexes/constraints change?
Is this MVP scope?
Is this breaking?
Does it affect existing data?
```

Do not proceed with unclear schema changes.

---

## 3. Check workspace isolation

For tenant-owned tables, confirm:

```txt
workspace_id exists
queries will scope by workspace_id
indexes support workspace-scoped access
relations do not leak cross-workspace data
```

Tenant-owned examples:

```txt
contacts
deals
lead_events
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

---

## 4. Check product invariants

Do not break these rules:

```txt
contact phone is unique only inside workspace
contact email is not unique
lead_events preserve source history
deal_touchpoints preserve reentries
one open deal per contact in main pipeline
timeline is mandatory
webhook logs are required
import jobs are row-traceable
```

If a requested change violates one, stop and ask.

---

## 5. Plan migration safety

Before creating migration, check:

```txt
Does it drop data?
Does it rename a column?
Does it change a type?
Does it add non-null field without default?
Does it affect large tables?
Does it need backfill?
Can it be rolled back?
```

Destructive migrations require human approval.

---

## 6. Update Prisma

Make schema changes in:

```txt
packages/database/prisma/schema.prisma
```

If the project is not initialized yet, create the appropriate task under EPIC-00 instead of inventing structure.

---

## 7. Create migration

Use Prisma migration flow when available.

Expected pattern:

```bash
pnpm prisma migrate dev --name descriptive_name
```

If Prisma setup does not exist yet, document that this belongs to the foundation task.

Never edit migrations already applied to shared or production environments.

---

## 8. Update docs

Update:

```txt
docs/product/03-data-model.md
```

If behavior changed, also update:

```txt
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
```

If release/migration process changed, update:

```txt
docs/engineering/05-versioning-and-releases.md
```

---

## 9. Update tests/seeds

If relevant, update:

```txt
seed data
database tests
service tests
integration tests
fixtures
```

Use fake data only.

Do not use real customer data.

---

## 10. Validate

Run when available:

```bash
pnpm prisma validate
pnpm prisma generate
pnpm typecheck
pnpm test
```

If commands do not exist yet, report why.

---

## 11. MCP Checkpoint

- Prisma MCP can help inspect schema/local DB.
- Migrations continue requiring a reviewed SQL diff.
- Schema changes still need to follow the validation and approval flow.
- MCP does not replace `prisma:validate`, tests, build, diff and human review.

---

## 12. Final response

Respond with:

```txt
Done:
- ...

Schema changes:
- ...

Migration:
- ...

Docs updated:
- ...

Checks run:
- ...

Risks / follow-ups:
- ...
```

If blocked:

```txt
Blocked:
- ...

Needs human decision:
- ...
```
