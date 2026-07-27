# AGENTS.md

This repository contains the source code and internal documentation for **Linyo CRM**.

Linyo is a simple CRM for teams that sell through WhatsApp. The MVP focuses on WhatsApp QR, inbox, contacts, opportunities, pipeline, webhooks, imports, tasks, notes and basic reporting.

This project is designed to be developed with AI agents, especially in Antigravity.

---

## First files to read

Before changing code or documentation, read:

```txt
docs/INDEX.md
docs/backlog/EPIC-00-foundation.md
```

Then read `docs/backlog/README.md` and the epic that owns the task. The
`Status` field at the top of that epic is the only source of truth for its
delivery state; do not infer status from an index or a previous epic.

When a task involves Linear, follow `docs/engineering/06-work-management.md`.

When the `.agents/` folder exists, also read the relevant rules, skills and workflows for the task.

---

## Antigravity structure

This project uses workspace-level agent configuration in:

```txt
.agents/
  rules/
  skills/
  workflows/
  hooks.json
```

Use them as follows:

* `rules/`: short guardrails that should always be respected.
* `skills/`: task-specific instructions loaded when relevant.
* `workflows/`: step-by-step procedures for larger changes.
* `hooks.json`: lightweight automation for agent guardrails.

Do not duplicate all project documentation inside agent files. Agent files should point to the right docs when deeper context is needed.

---

## Non-negotiable rules

### Multi-workspace safety

Never create or query CRM tenant data without respecting `workspace_id`.

Tenant-owned records must be scoped by workspace.

Examples of tenant-owned data:

```txt
contacts
deals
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

A user from one workspace must never access data from another workspace.

---

### WhatsApp provider isolation

Never call Evolution API directly from random modules.

All WhatsApp operations must go through the provider layer:

```txt
WhatsAppProvider
  -> EvolutionWhatsAppProvider
```

Future providers, such as the official WhatsApp API, must be added behind the same abstraction.

---

### Database changes

Never change the Prisma schema without a migration.

Never edit a migration that has already been applied to a shared or production environment.

When changing the data model, update:

```txt
docs/product/03-data-model.md
```

or create it first if it does not exist yet.

---

### Documentation updates

If behavior changes, update the relevant documentation.

Examples:

* business rules;
* data model;
* critical flows;
* API contracts;
* webhook contracts;
* user docs;
* agent rules or workflows.

Do not let implementation drift away from docs.

---

### Secrets and environments

Never commit secrets.

Do not commit real values for:

```txt
DATABASE_URL
REDIS_URL
SUPABASE_SERVICE_ROLE_KEY
EVOLUTION_API_KEY
R2_ACCESS_KEY_ID
R2_SECRET_ACCESS_KEY
JWT_SECRET
WEBHOOK_SIGNING_SECRET
```

Use `.env.example` for variable names only.

MCPs and agents must not access production resources.

---

### MCP Usage Policy

MCPs must be used selectively to improve accuracy, reduce assumptions, or help diagnose issues. Do not use them as a mandatory ritual.

Use MCPs when:
- the task depends on current/version-specific behavior of libraries or frameworks;
- debugging frontend behavior, visual layout, browser console or Network;
- inspecting CI/GitHub Actions failures;
- validating Prisma schema/database behavior;
- interacting with Supabase dev auth/config;
- checking external documentation for APIs/libraries when local code is insufficient.

Do not use MCPs when:
- the task can be solved by reading local repository files;
- the task is simple text/style cleanup;
- the MCP would produce large irrelevant output;
- the task involves production data or secrets;
- the action would write/change external state without explicit approval.

Write actions through MCPs require explicit human approval.
MCPs must never be used to access production, expose secrets, bypass repo rules or skip git diff/review.
See `docs/engineering/03-mcp-setup.md` for full details.

---

### Quality checks

Before finishing implementation work, run the relevant checks:

```bash
pnpm check
pnpm typecheck
pnpm test
pnpm build
```

If a command does not exist yet, create or document it as part of the current foundation task.

---

## Product boundaries for MVP

The MVP includes:

```txt
WhatsApp QR
Inbox
Contacts
Deals
Pipeline
Manual lead creation
Spreadsheet import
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
```

---

## Versioning

Linyo uses:

```txt
SemVer
Conventional Commits
Release Please
```

During MVP, the product version stays in `v0.x.x`.

External APIs and webhooks must be versioned from the beginning, starting with `/v1`.

---

## Working style

Prefer small, reviewable changes.

When creating or modifying a feature:

1. Read the relevant backlog epic.
2. Read relevant product and engineering docs.
3. Load relevant `.agents` rules, skills or workflows.
4. Implement the smallest useful change.
5. Update docs if behavior changed.
6. Run checks.
7. Summarize what changed and what remains.

Do not introduce new architecture, libraries or major patterns without documenting the reason.
