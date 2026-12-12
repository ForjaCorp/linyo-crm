# AGENTS.md

This repository contains the source code and internal documentation for **Linyo CRM**.

Linyo is a simple CRM for teams that sell through WhatsApp. The MVP focuses on WhatsApp QR, inbox, contacts, opportunities, pipeline, webhooks, imports, tasks, notes and basic reporting.

This project is designed to be developed with AI agents, regardless of the
underlying LLM, CLI or IDE. Codex and Antigravity are examples, not boundaries.

---

## Before changing code or documentation

1. Read every file in `.agents/rules/`.
2. Read `docs/INDEX.md`, then the backlog epic that owns the task. The `Status`
   field at the top of that epic is the only source of truth for delivery state.
3. Load the skill in `.agents/skills/<name>/SKILL.md` whose description matches
   the task, and the workflow in `.agents/workflows/` when one covers it. A
   `/name` request means that same file.

Any change to what a user sees or touches loads
`.agents/skills/linyo-ui/SKILL.md` (identity, usability, accessibility).

## Read before acting

- Issue and work tracking (GitHub Issues): `docs/engineering/06-work-management.md`.
- Provisioning, deploying, diagnosing or recovering production:
  `docs/engineering/07-production-deployment-runbook.md`. It is the as-built
  Coolify procedure; planning inventories and local Compose files are not.
- Changing agent configuration: `docs/engineering/04-agent-guidelines.md`.
  Policy lives in this repository, never in platform-specific configuration.
