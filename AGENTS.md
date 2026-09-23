# AGENTS.md

This repository contains the source code and internal documentation for **Linyo CRM**.

Linyo is a simple CRM for teams that sell through WhatsApp. The MVP focuses on WhatsApp QR, inbox, contacts, opportunities, pipeline, webhooks, imports, tasks, notes and basic reporting.

This project is designed to be developed with AI agents, regardless of the
underlying LLM, CLI or IDE. Codex and Antigravity are examples, not boundaries.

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

When provisioning, deploying, diagnosing, or recovering the production
environment, read `docs/engineering/07-production-deployment-runbook.md` before
acting. It is the current as-built Coolify procedure; planning inventories and
local Compose files are not production deployment instructions.

When the `.agents/` folder exists, also read the relevant rules, skills and workflows for the task.

---

## Unified agent configuration

Every agent platform must use the same repository-owned policy:

```txt
.agents/
  rules/
  skills/
  workflows/
  hooks.json
```

Use them as follows:

* `AGENTS.md`: portable entry point and non-negotiable baseline for every agent.
* `docs/engineering/04-agent-guidelines.md`: canonical process and ownership details.
* `.agents/rules/`: short guardrails that should always be respected.
* `.agents/skills/`: task-specific instructions loaded when relevant.
* `.agents/workflows/`: step-by-step procedures for larger changes.
* `.agents/hooks.json`: Antigravity-specific lightweight automation.

Every agent must read `AGENTS.md` and load relevant `.agents` material as
directed here. A platform may load `.agents/` automatically, but that does not
replace this contract or the canonical engineering guide. Do not duplicate
policy or live delivery state in platform-specific configuration.

### Skill invocation

`.agents/skills/<skill-name>/SKILL.md` is the portable skill contract. When an
agent interface supports slash commands, `/skill-name` must resolve to that
file. In interfaces without slash commands, naming the skill or matching its
task must load the same file. The invocation syntax may vary; the skill content
and behavior must not.

---

## Mandatory routing

Read these shared rules for every implementation or documentation change:

```txt
.agents/rules/00-project-guardrails.md
.agents/rules/02-security.md
.agents/rules/03-quality.md
.agents/rules/04-documentation.md
```

Then load only the task-specific skill or workflow. These files are the
canonical detailed rules for workspace safety, provider isolation, database
migrations, environments, MCPs, quality, TDD and documentation. Product scope
comes from the owning backlog epic and product documentation; versioning and
release rules come from `docs/engineering/05-versioning-and-releases.md`.

Prefer small, reviewable changes. Do not introduce architecture, libraries or
major patterns without documenting the reason.
