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
docs/product/06-roadmap-decisions.md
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

### 1.6 Roadmap decisions

```txt
docs/product/06-roadmap-decisions.md
```

Formal product and roadmap decisions that affect backlog order or delivery strategy.

Use this when documenting:

* roadmap reprioritization;
* epic sequencing changes;
* beta vs production rollout decisions;
* scope guardrails tied to delivery timing.

### 1.7 Visual identity

[`docs/product/07-identidade-visual.md`](product/07-identidade-visual.md) records the web palette, typography, shape and UI token rules.

### 1.8 Landing research

[`docs/product/landing-research.md`](product/landing-research.md) records the landing audience research, positioning, source URLs and objection map.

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
docs/engineering/06-work-management.md
docs/engineering/07-production-deployment-runbook.md
docs/engineering/criteria-8-10.md

docs/engineering/criteria-ui.md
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

For the current production Coolify setup, follow the [production deployment
runbook](engineering/07-production-deployment-runbook.md). This environment
document describes isolation rules and principles; the runbook owns the
current deploy procedure and as-built topology.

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

### 2.6 Work management

```txt
docs/engineering/06-work-management.md
```

Repository backlog and Linear coordination rules.

Use this when:

* creating or updating Linear projects or issues;
* changing backlog scope or delivery status;
* assigning, prioritizing or planning documented work.

### 2.7 Production deployment runbook

[`docs/engineering/07-production-deployment-runbook.md`](engineering/07-production-deployment-runbook.md)

End-to-end guide for provisioning and operating the production beta on Coolify.
Use it when setting up a fresh environment, deploying code, checking automatic
deploys, validating product flows, or troubleshooting production. It records
the current topology, required environment variables, migrations, backups, and
known operational gaps.

### 2.8 EPIC-10 Beta Deploy Inventory

```txt
docs/engineering/epic-10-beta-deploy-inventory.md
```

Historical pre-deployment inventory. It is retained for context and is not an
operational guide; use the production deployment runbook for current setup.

Use this only when reviewing the original planning decisions:

* initial runtime inventory;
* alternatives considered before the beta deployment;
* historical deployment assumptions.

### 2.9 EPIC-10 Runtime Contract

```txt
docs/engineering/epic-10-runtime-contract.md
```

Current production runtime boundaries, migration behavior, and recovery rules.

Use this when validating:

* migration and recovery safety;
* service network boundaries;
* JWT and CORS behavior;
* deployment validation constraints.

### 2.10 Issues 8–10 acceptance review

[`docs/engineering/criteria-8-10.md`](engineering/criteria-8-10.md) records
criterion-by-criterion evidence for GitHub issues #8, #9 and #10, including
remaining owner validation.

### 2.11 API and worker tenant isolation

[`docs/engineering/tenant-isolation.md`](engineering/tenant-isolation.md)
records the endpoint and processor authorization review, tenant scoping rules,
and proving tests.

### 2.12 UI acceptance criteria

[`docs/engineering/criteria-ui.md`](engineering/criteria-ui.md) records browser
verification and E2E evidence for the UI criteria in issues #11, #12, #15 and
#16.

### 2.13 Issue 17 Automation Criteria

[`docs/engineering/criteria-17.md`](engineering/criteria-17.md) records each
automation requirement, implementation evidence and outstanding work.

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
docs/backlog/EPIC-01-auth-workspaces.md
docs/backlog/EPIC-02-contacts-deals.md
docs/backlog/EPIC-03-pipeline.md
docs/backlog/EPIC-04-whatsapp-integration.md
docs/backlog/EPIC-05-inbox.md
docs/backlog/EPIC-06-integrations-webhooks.md
docs/backlog/EPIC-07-imports.md
docs/backlog/EPIC-08-tasks-notes.md
docs/backlog/EPIC-09-dashboard-reports.md
docs/backlog/EPIC-10-mvp-deployment.md
docs/backlog/EPIC-11-whatsapp-reliability.md
docs/backlog/EPIC-12-global-search.md
docs/backlog/EPIC-13-automations.md
```

Planned epics:

```txt
EPIC-00 — Fundação de Engenharia, Ambientes e Agentes
EPIC-01 — Auth, Workspaces e Permissões
EPIC-02 — Contatos, Leads e Oportunidades
EPIC-03 — Funil Comercial
EPIC-04 — Integração WhatsApp (Evolution API)
EPIC-05 — Inbox Compartilhado
EPIC-06 — Integrações e Webhooks
EPIC-07 — Importação de Planilhas
EPIC-08 — Tarefas, Notas e Timeline
EPIC-09 — Dashboard e Relatórios Básicos
EPIC-10 — Deploy do MVP
EPIC-11 — Confiabilidade WhatsApp
EPIC-12 — Busca Global e Navegação
EPIC-13 — Automações Simples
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
* `.agents/rules` must contain short, always-relevant shared guardrails.
* `.agents/skills` must contain task-specific instructions.
* `.agents/workflows` must contain repeatable step-by-step processes.
* Avoid copying full documentation into agent files.
* Prefer linking to the relevant docs.
* Use `AGENTS.md` as the portable entry point for every agent; keep
  platform-specific adapter configuration local and outside policy ownership.

---

## 5. Current delivery status

Do not use this index as a second source of truth for epic status. The `Status`
field at the top of each file in `docs/backlog/` is authoritative.

Current functional MVP slice:

```txt
Auth and workspaces
Contacts, leads, deals and pipeline
WhatsApp QR and shared inbox
Incoming webhooks
Simple workspace automations
Simple workspace automations
```

Planned MVP slices include imports, tasks/notes/tags, dashboard and realtime
WebSocket delivery. Outgoing webhooks are implemented in EPIC-06. Consult the relevant epic before
planning or implementing any of them.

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
