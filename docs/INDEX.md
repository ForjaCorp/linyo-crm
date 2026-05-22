# Linyo CRM — Documentation Index

This is the internal documentation index for **Linyo CRM**.

Use this file as the first entry point before changing product rules, architecture, backlog, data model, integrations or agent instructions.

---

## 1. Product documentation

Product docs describe what Linyo is, what the MVP includes, what is out of scope and how the CRM should behave.

```txt
docs/product/
```

Planned files:

```txt
docs/product/01-commercial-summary.md
docs/product/02-business-rules.md
docs/product/03-data-model.md
docs/product/04-critical-flows.md
docs/product/05-roadmap-post-mvp.md
```

### 1.1 Commercial summary

```txt
docs/product/01-commercial-summary.md
```

High-level commercial description of Linyo.

Use this when working on:

* positioning;
* marketing;
* onboarding;
* landing pages;
* sales narrative;
* user-facing documentation.

### 1.2 Business rules

```txt
docs/product/02-business-rules.md
```

Core MVP rules.

Use this when changing behavior related to:

* contacts;
* deals;
* conversations;
* WhatsApp QR;
* lead sources;
* imports;
* webhooks;
* permissions;
* pipeline;
* tasks;
* timeline.

### 1.3 Data model

```txt
docs/product/03-data-model.md
```

Conceptual and technical data model.

Use this before changing:

* Prisma schema;
* migrations;
* database constraints;
* indexes;
* workspace scoping;
* relationships between entities.

### 1.4 Critical flows

```txt
docs/product/04-critical-flows.md
```

End-to-end product flows.

Use this when implementing or changing:

* manual lead creation;
* spreadsheet import;
* incoming webhook lead creation;
* WhatsApp message received;
* seller reply from inbox;
* pipeline stage change;
* lead reentry from another campaign;
* won/lost deal;
* outgoing webhook delivery;
* WhatsApp disconnection.

### 1.5 Post-MVP roadmap

```txt
docs/product/05-roadmap-post-mvp.md
```

Features intentionally excluded from MVP.

Use this when discussing:

* WhatsApp official API;
* omnichannel;
* Meta Conversions API;
* mass campaigns;
* advanced automations;
* mobile app;
* enterprise permissions.

---

## 2. Engineering documentation

Engineering docs describe how Linyo should be built, deployed, tested and maintained.

```txt
docs/engineering/
```

Planned files:

```txt
docs/engineering/01-architecture.md
docs/engineering/02-environments.md
docs/engineering/03-mcp-setup.md
docs/engineering/04-agent-guidelines.md
docs/engineering/05-versioning-and-releases.md
```

### 2.1 Architecture

```txt
docs/engineering/01-architecture.md
```

Technical architecture of the MVP.

Use this when changing:

* monorepo structure;
* backend modules;
* frontend architecture;
* worker architecture;
* Redis/BullMQ;
* WebSocket/realtime;
* Evolution provider;
* storage;
* deployment layout.

### 2.2 Environments

```txt
docs/engineering/02-environments.md
```

Environment separation.

Use this when configuring:

* local development;
* dev resources;
* staging;
* production;
* Docker Compose;
* Supabase projects;
* R2 buckets;
* database URLs;
* MCP access boundaries.

### 2.3 MCP setup

```txt
docs/engineering/03-mcp-setup.md
```

Recommended local MCPs for Antigravity.

Use this when configuring:

* Context7;
* Playwright MCP;
* GitHub MCP;
* Supabase MCP;
* Docker MCP;
* local database MCPs.

MCPs must not access production.

### 2.4 Agent guidelines

```txt
docs/engineering/04-agent-guidelines.md
```

Guidelines for AI agents working on this repository.

Use this when changing:

* `.agents/rules`;
* `.agents/skills`;
* `.agents/workflows`;
* `.agents/hooks.json`;
* agent workflows;
* context management rules.

### 2.5 Versioning and releases

```txt
docs/engineering/05-versioning-and-releases.md
```

Rules for product versioning, API versioning, webhook contracts, database migrations and releases.

Use this when changing:

* release process;
* Conventional Commits;
* Release Please;
* SemVer rules;
* changelog;
* API versions;
* webhook payload versions;
* deploy tracking.

---

## 3. Backlog

Backlog docs describe what should be built and in what order.

```txt
docs/backlog/
```

Current files:

```txt
docs/backlog/README.md
docs/backlog/EPIC-00-foundation.md
```

Planned epics:

```txt
EPIC-00 — Foundation
EPIC-01 — Auth, Workspaces and Permissions
EPIC-02 — Contacts, Leads and Deals
EPIC-03 — Pipeline
EPIC-04 — WhatsApp QR and Inbox
EPIC-05 — Webhooks
EPIC-06 — Spreadsheet Imports
EPIC-07 — Timeline, Tasks and Notes
EPIC-08 — Basic Dashboard
EPIC-09 — User Documentation
EPIC-10 — MVP Deployment
```

Before implementing a task, always read the relevant epic.

---

## 4. Agent configuration

Agent-specific files live in:

```txt
.agents/
```

Planned structure:

```txt
.agents/
  rules/
  skills/
  workflows/
  hooks.json
```

Root entry point:

```txt
AGENTS.md
```

Rules:

* `AGENTS.md` must stay short.
* `.agents/rules` must contain short, always-relevant guardrails.
* `.agents/skills` must contain task-specific instructions.
* `.agents/workflows` must contain repeatable step-by-step processes.
* Avoid copying full documentation into agent files.
* Prefer linking to the relevant docs.

---

## 5. Current status

Current project phase:

```txt
Foundation setup
```

Current active epic:

```txt
docs/backlog/EPIC-00-foundation.md
```

Do not start CRM feature implementation before the foundation tasks are complete enough to support safe development.

Minimum required before product features:

```txt
- README.md
- AGENTS.md
- docs/INDEX.md
- docs/product base docs
- docs/engineering base docs
- docs/backlog/EPIC-00-foundation.md
- .agents base structure
- pnpm workspace
- Turborepo
- Biome
- TypeScript config
- Docker local
- Prisma initialized
- CI configured
```

---

## 6. Documentation rules

When behavior changes, update documentation in the same pull request.

Examples:

* Data model changed → update `docs/product/03-data-model.md`.
* Critical flow changed → update `docs/product/04-critical-flows.md`.
* API/webhook contract changed → update related contract docs.
* Architecture changed → update `docs/engineering/01-architecture.md`.
* Environment changed → update `docs/engineering/02-environments.md`.
* Agent process changed → update `AGENTS.md` or `.agents/`.

Documentation is part of the product, not an afterthought.
