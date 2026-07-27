---
description:
---

# Workflow — Create Feature

Use this workflow when implementing a new Linyo CRM feature or meaningful product behavior.

---

## 1. Read context

Before coding, read:

```txt
AGENTS.md
docs/INDEX.md
docs/backlog/EPIC-00-foundation.md
docs/backlog/README.md
```

Then read the epic that owns the task and use its lowercase `Status` field as
the source of truth. Do not infer scope or delivery status from an index.

Common docs:

```txt
docs/product/02-business-rules.md
docs/product/03-data-model.md
docs/product/04-critical-flows.md
docs/engineering/01-architecture.md
docs/engineering/04-agent-guidelines.md
```

Relevant skills:

```txt
.agents/skills/crm-business-rules/SKILL.md
.agents/skills/backend-nest/SKILL.md
.agents/skills/frontend-next/SKILL.md
.agents/skills/testing-quality/SKILL.md
.agents/skills/docs-writer/SKILL.md
```

Only load the skills needed for the feature.

---

## 2. Confirm scope

Before implementing, identify:

```txt
What is the feature?
Which epic/task does it belong to?
Is it MVP or post-MVP?
Which user persona uses it?
Which modules are affected?
Does it need database changes?
Does it need docs update?
Does it need tests?
```

Do not implement post-MVP scope unless explicitly requested.

---

## 3. Check product rules

Check whether the feature affects:

```txt
workspace isolation
contacts
lead_events
deals
conversations
messages
WhatsApp QR
webhooks
imports
timeline
tasks
tags
permissions
```

If yes, follow the product docs.

Do not invent product behavior silently.

---

## 4. Design the implementation

Define:

```txt
Backend changes
Frontend changes
Database changes
Worker/queue changes
Realtime changes
Webhook changes
Docs changes
Tests
```

Prefer small, reviewable steps.

For each behavior change, choose the test level before implementation and write
the focused failing test first. Follow the TDD loop described in
`.agents/rules/03-quality.md`; documentation-only and mechanical changes are
validated by their affected checks instead.

---

## 5. MCP Checkpoint

Before implementation, consider if an MCP is materially useful:

- **Context7**: use for APIs/frameworks/libs when current behavior or version is unclear.
- **Playwright/Chrome DevTools**: use for frontend, layout, console, Network and manual browser flows.
- **Prisma**: use for schema, migrations, relations, and local/dev database inspection.
- **GitHub**: use for CI, Actions, PRs, issues and remote logs.
- **Supabase**: use only for dev environment, auth/config, never production.

If no MCP is needed, proceed normally. Do not call MCPs just as a ritual.

---

## 6. Implement safely

Rules:

- backend validates permissions;
- backend enforces workspace isolation;
- frontend does not become source of truth;
- long-running work goes to worker/queue;
- important actions create timeline;
- external webhooks are async;
- WhatsApp calls go through provider;
- APIs/webhooks are versioned when external-facing.

---

## 7. Update docs

If behavior changed, update relevant docs.

Examples:

```txt
Product behavior -> docs/product/02-business-rules.md
Data model -> docs/product/03-data-model.md
Critical flow -> docs/product/04-critical-flows.md
Architecture -> docs/engineering/01-architecture.md
User behavior -> apps/docs when available
Backlog progress -> docs/backlog/*
```

---

## 8. Add or update tests

Use the test written before implementation as the acceptance guard. Add/update
supporting tests when practical.

Choose each level explicitly:

```txt
unit        -> deterministic rule, validation, mapping, permission or error mapping
integration -> API, database, queue, worker or transaction boundary
E2E         -> essential user flow spanning UI and API
```

Add a negative test for every relevant failure mode. A critical flow normally
needs more than one level; state a brief reason when one is not applicable.

Prioritize:

```txt
workspace isolation
permissions
domain rules
validation
critical user flow
regression cases
```

Use mocks/fakes for external systems.

Do not test real WhatsApp in automated tests.

---

## 9. Run checks

Run relevant checks:

```bash
pnpm check
pnpm typecheck
pnpm test
pnpm build
```

If commands do not exist yet, report that foundation setup has not created them.

---

## 10. Final response

Respond with:

```txt
Done:
- ...

Files changed:
- ...

Checks run:
- ...

Docs updated:
- ...

Notes / risks:
- ...
```

If blocked:

```txt
Blocked:
- ...

Needs human action:
- ...

Safe next step:
- ...
```
