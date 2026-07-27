---
trigger: always_on
---

# Shared Project Guardrails

These are non-negotiable shared repository rules for AI agents working on Linyo
CRM. Every agent loads them through the routing in `AGENTS.md`, whether its
interface discovers `.agents/` automatically or not.

Before changing anything, read:

```txt
AGENTS.md
docs/INDEX.md
```

For product behavior, read:

```txt
docs/product/02-business-rules.md
docs/product/03-data-model.md
docs/product/04-critical-flows.md
```

For engineering behavior, read:

```txt
docs/engineering/01-architecture.md
docs/engineering/04-agent-guidelines.md
```

---

## 1. Product scope

Linyo MVP is a simple CRM for teams that sell through WhatsApp.

The MVP includes:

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

The MVP does not include:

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

Do not add post-MVP scope unless explicitly requested.

---

## 2. Workspace isolation

Every tenant-owned record must include and respect `workspace_id`.

Never query, create, update or delete tenant data without workspace scoping.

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
```

Data from one workspace must never be visible in another workspace.

---

## 3. WhatsApp provider boundary

Never call Evolution directly from random modules.

All WhatsApp operations must go through:

```txt
WhatsAppProvider
  -> EvolutionWhatsAppProvider
```

Evolution is an implementation detail, not the CRM core.

Future providers must fit behind the same abstraction.

---

## 4. Database changes

Never change Prisma schema without a migration.

Never edit migrations that have already been applied to shared or production environments.

When changing data model behavior, update:

```txt
docs/product/03-data-model.md
```

---

## 5. Documentation

Docs are part of the product.

If behavior changes, update the relevant docs in the same task.

Examples:

```txt
Business rule changed -> docs/product/02-business-rules.md
Data model changed -> docs/product/03-data-model.md
Flow changed -> docs/product/04-critical-flows.md
Architecture changed -> docs/engineering/01-architecture.md
Environment changed -> docs/engineering/02-environments.md
Release process changed -> docs/engineering/05-versioning-and-releases.md
```

Do not let implementation drift away from documentation.

---

## 6. Secrets

Never commit secrets.

Forbidden:

```txt
.env
.env.local
database credentials
Supabase service role keys
Evolution API keys
R2 secret keys
GitHub tokens
SSH keys
production URLs with secrets
MCP configs containing secrets
```

Use `.env.example` for variable names only.

---

## 7. MCP boundaries

MCPs are local/dev tools only.

MCPs must not access:

```txt
production database
production Supabase
production R2
production Evolution
production VPS
production secrets
real customer data
```

Follow:

```txt
docs/engineering/03-mcp-setup.md
```

---

## 8. Quality

Before finishing implementation work, run relevant checks:

```bash
pnpm check
pnpm typecheck
pnpm test
pnpm build
```

If the commands do not exist yet, mention that the foundation task has not created them yet.

---

## 9. Scope control

Prefer small, reviewable changes.

Do not introduce new architecture, dependencies or product scope without documenting the decision.

If unsure, stop and ask for a decision.
