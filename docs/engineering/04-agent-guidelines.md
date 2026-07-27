# Linyo CRM — Agent Guidelines

Status: `draft`  
Product: **Linyo**  
Repository: `linyo-crm`  
Scope: AI-assisted development

---

## 1. Purpose

This document defines how AI agents should work inside the Linyo CRM repository.

It exists to reduce:

- hallucinated architecture;
- undocumented changes;
- inconsistent code style;
- unsafe access to environments;
- context overload;
- accidental scope expansion;
- business rule drift.

Main rule:

> Agents may help implement Linyo, but they must follow the product rules, architecture, backlog and environment boundaries.

---

## 2. Primary agent entry points

Before making changes, agents should read:

```txt
AGENTS.md
docs/INDEX.md
docs/backlog/EPIC-00-foundation.md
```

Then read `docs/backlog/README.md` and the epic that owns the task. The
lowercase `Status` field at the top of the relevant epic is authoritative;
agents must not duplicate an "active epic" elsewhere.

Then read only the documents relevant to the task.

Examples:

```txt
Changing data model -> docs/product/03-data-model.md
Changing a product flow -> docs/product/04-critical-flows.md
Changing architecture -> docs/engineering/01-architecture.md
Changing environments -> docs/engineering/02-environments.md
Changing MCP setup -> docs/engineering/03-mcp-setup.md
Changing releases -> docs/engineering/05-versioning-and-releases.md
Changing test infrastructure -> docs/engineering/02-environments.md
```

### 2.1 Platform ownership

Linyo supports any AI agent without maintaining separate policy sets. Codex and
Antigravity are examples of compatible adapters, not the scope of this policy.

| Location | Owner and purpose | Platform use |
| --- | --- | --- |
| `AGENTS.md` | Portable entry point and non-negotiable baseline. | Mandatory for every agent. |
| `docs/engineering/04-agent-guidelines.md` | Canonical explanation of agent process, precedence and conventions. | Read when the process or configuration is relevant. |
| `.agents/rules/` | Concise reusable guardrails. | May be auto-loaded or loaded through `AGENTS.md`. |
| `.agents/skills/` and `.agents/workflows/` | Task routing and repeatable procedures. | Load only what the task needs, regardless of invocation syntax. |
| `.agents/hooks.json` | Lightweight Antigravity automation. | Optional adapter only; it never replaces repository policy or CI. |
| Local adapter configuration, such as `.codex/` | Tool setup, locally configured MCPs and UI-specific preferences. | Ignored by Git and never a source of repository policy. |

Write a rule once in its owner location. A shorter reference is allowed only
when it routes an agent to that owner; do not mirror whole rules between Codex
and Antigravity files.

### 2.2 Portable skill contract

Each directory under `.agents/skills/` exposes one portable skill through its
`SKILL.md`. A platform with slash-command support maps `/skill-name` to
`.agents/skills/skill-name/SKILL.md`. Other platforms must load the same file
when the user names the skill or when the task matches its description.

Do not create parallel copies of a skill for different models or CLIs. Adapter
documentation may describe its invocation syntax, but it must point back to
the shared `SKILL.md`.

---

## 3. Language convention

Use this language convention across the repository:

### PT-BR

Use PT-BR for:

```txt
product documentation
business rules
marketing/commercial docs
backlog content
user-facing documentation
support documentation
apps/docs content
```

Examples:

```txt
docs/product/*
docs/backlog/*
apps/docs/*
```

### EN-US

Use EN-US for:

```txt
code
folder names
file names
API contracts
database tables and fields
enums
event names
commit messages
branch names
engineering docs
agent instructions
```

Examples:

```txt
AGENTS.md
.agents/*
docs/engineering/*
apps/*
packages/*
```

### Mixed language rule

Do not mix languages in the same paragraph unless referring to code, enum names, API fields, event names or library names.

Correct:

```txt
O campo `workspace_id` é obrigatório em dados de tenant.
```

Incorrect:

```txt
O workspace must be valid para salvar contato.
```

---

## 4. Context management

Agents must avoid loading too much context.

Recommended reading flow:

```txt
1. AGENTS.md
2. docs/INDEX.md
3. relevant backlog epic
4. relevant product or engineering docs
5. relevant .agents rule/skill/workflow
6. relevant source files
```

Do not load all documentation for every task.

Use progressive context:

- start from index and relevant epic;
- read only needed docs;
- inspect only related files;
- ask for clarification if scope conflicts.

---

## 5. Source of truth hierarchy

When information conflicts, use this priority order:

```txt
1. Explicit human instruction in the current task
2. AGENTS.md
3. .agents/rules/*
4. Relevant backlog epic
5. docs/product/*
6. docs/engineering/*
7. .agents/skills/*
8. .agents/workflows/*
9. Existing implementation
```

If the implementation conflicts with docs, do not silently follow the implementation.

Instead:

```txt
document the conflict
ask for decision, or
update docs and code together if the intended change is clear
```

---

## 6. Agent working style

Agents should prefer:

```txt
small changes
explicit file updates
clear commit boundaries
documented assumptions
tests when behavior changes
safe defaults
minimal new dependencies
```

Agents should avoid:

```txt
large unrelated refactors
new architecture without docs
silent scope expansion
production access
unreviewed destructive commands
committing generated junk
duplicating documentation across many files
```

---

## 7. Foundation-first rule

Do not start product features before enough of the foundation is ready.

Minimum foundation before CRM feature work:

```txt
README.md
AGENTS.md
docs/INDEX.md
docs/product base docs
docs/engineering base docs
docs/backlog/EPIC-00-foundation.md
.agents base structure
pnpm workspace
Turborepo
Biome
TypeScript config
Docker local
Prisma initialized
CI configured
```

If a user asks for a product feature before foundation is ready, the agent should explain which foundation task blocks it.

---

## 8. Multi-workspace safety

This is non-negotiable.

Agents must never create or query tenant-owned data without `workspace_id`.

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

Rules:

- Every tenant-owned query must scope by `workspace_id`.
- Every tenant-owned record must store `workspace_id`.
- Seller/manager/admin access must be validated through workspace membership.
- Data from one workspace must never leak into another workspace.

---

## 9. WhatsApp provider isolation

Agents must not call Evolution directly from random modules.

Correct:

```txt
MessagesModule
  -> WhatsappModule
    -> WhatsAppProvider
      -> EvolutionWhatsAppProvider
```

Incorrect:

```txt
MessagesModule
  -> direct HTTP call to Evolution API
```

Rules:

- Provider-specific payloads must be normalized.
- Core CRM domain should not depend on Evolution field names.
- Future providers must fit behind the same provider interface.
- Do not expose Evolution as a customer-facing concept.

---

## 10. Database change rules

When changing the data model:

1. Read `docs/product/03-data-model.md`.
2. Use the `database-prisma` skill when available.
3. Update Prisma schema.
4. Create migration.
5. Update docs if behavior/model changed.
6. Add or update tests when possible.
7. Run validation.

Never:

```txt
change schema without migration
edit applied migrations in shared/prod environments
make tenant data global by accident
remove workspace_id from tenant-owned records
make contact email globally unique
make phone globally unique across all workspaces
```

Important product rules:

```txt
phone is unique only inside workspace
email is not unique
lead_events preserve source history
deal_touchpoints preserve reentries
timeline is mandatory
```

---

## 11. API and webhook rules

External APIs and webhooks must be versioned from the beginning.

Use:

```txt
/v1
```

Webhook payloads must include:

```txt
event
api_version
occurred_at
workspace_id
```

Rules:

- Adding optional fields is allowed.
- Removing fields is breaking.
- Renaming fields is breaking.
- Changing field type is breaking.
- Making optional fields required is breaking.

Do not create customer-facing endpoints without versioning.

---

## 12. Auth and authorization rules

Supabase Auth handles identity.

Linyo handles:

```txt
users
workspaces
workspace_members
roles
permissions
```

Agents must not:

```txt
trust frontend-only authorization
expose Supabase service role key to frontend
skip workspace membership checks
treat Supabase Auth user as automatically authorized for a workspace
```

Backend must validate:

```txt
Supabase token
internal user
workspace membership
role permission
resource workspace_id
```

---

## 13. Async/job rules

Use workers for:

```txt
WhatsApp message sending
outgoing webhook delivery
spreadsheet import processing
media processing
retry logic
large file processing
```

Do not process large imports synchronously inside request/response.

Do not let outgoing webhook failures block the main user action.

Jobs should be:

```txt
idempotent when possible
safe to retry
workspace-scoped
logged
```

---

## 14. Realtime rules

Use WebSocket for:

```txt
new messages
message status changes
conversation updates
deal stage changes
WhatsApp status changes
import finished
webhook delivery failed
```

Keep polling fallback available for important screens.

Do not make the app unusable if WebSocket fails.

---

## 15. Documentation rules

Documentation must be updated when behavior changes.

Examples:

```txt
Data model changed -> update docs/product/03-data-model.md
Flow changed -> update docs/product/04-critical-flows.md
Architecture changed -> update docs/engineering/01-architecture.md
Environment changed -> update docs/engineering/02-environments.md
MCP changed -> update docs/engineering/03-mcp-setup.md
Release process changed -> update docs/engineering/05-versioning-and-releases.md
User behavior changed -> update apps/docs when it exists
```

Do not duplicate long docs in agent rules/skills.

Agent files should reference docs instead.

---

## 16. Testing rules

When behavior changes, add or update tests when practical.

Agents should use test-driven development by default for behavior changes:
write a focused failing test from the acceptance rule, implement the smallest
change that passes it, then refactor with the suite green. This does not apply
to documentation-only, generated, formatting-only or purely mechanical
configuration changes; validate those through their affected checks.

Preferred test levels:

| Level | Create it when | Evidence expected |
| --- | --- | --- |
| Unit | A deterministic rule, validation, mapping, permission or error mapping changes. | Success and relevant failure branch. |
| Integration | The flow crosses API, Prisma/Postgres, Redis/BullMQ, worker or transaction boundaries. | Real local dependencies where mocks would hide a persistence or queue defect. |
| E2E | An essential user action spans UI and API, or a regression depends on browser state. | Success path and a user-visible failure when relevant. |

Critical flows usually require a combination of levels. A skipped level must be
explained in the ticket or pull request; it is not skipped merely because a
higher-level test exists.

Initial important test targets:

```txt
phone normalization
contact deduplication
lead source resolution
lead reentry handling
webhook payload validation
permission checks
WhatsApp provider mapping
```

Do not test real WhatsApp in automated E2E during MVP foundation.

Use mocks/fakes for Evolution.

Use Playwright MCP to inspect local browser flows and help author or debug
repository-owned Playwright tests. Add a repeatable E2E test for critical user
flows, and run `pnpm test:e2e` when that suite is relevant.

The E2E suite starts the CRM and documentation apps locally. It must use fake
Supabase, API and WhatsApp responses, never real credentials or tenant data.

Coverage is a delivery criterion, not a percentage-only target. For each
implementation ticket, define the smallest relevant combination:

```txt
domain rule                 -> unit test
API, worker, queue or DB flow -> integration test
essential user action       -> E2E test
relevant failure mode       -> negative scenario
```

Vitest enforces package-level coverage floors for the API and worker. Raise
them only after coverage improves through meaningful risk-focused tests.

Coverage floors are a non-regression gate, not a substitute for the matrix
above. The API floor is 85% for lines/statements and 80% for branches/functions;
the worker floor is 78% for lines/statements, 75% for branches and 45% for
functions. New behavior should be covered above these floors where practical;
do not exclude business logic solely to improve a percentage.

---

## 17. Quality commands

Expected commands after setup:

```bash
pnpm check
pnpm typecheck
pnpm test
pnpm --filter @linyo/database test:integration
pnpm test:e2e
pnpm test:coverage
pnpm build
```

`pnpm typecheck` must cover every workspace package that has TypeScript source.
The pre-commit hook runs Biome on staged JS, TS, TSX, JSON and CSS files; the
pre-push hook runs `pnpm typecheck`.

If commands do not exist yet, foundation tasks should create them.

Before finishing a coding task, run relevant commands and report:

```txt
which commands were run
which passed
which failed
why something was skipped
```

---

## 18. Dependency rules

Before adding a dependency, agents should check:

```txt
Is it necessary?
Is it maintained?
Does it duplicate existing functionality?
Does it increase security risk?
Does it fit the stack?
Can the MVP avoid it?
```

Do not add libraries just because they are convenient for one small task.

Document major dependency decisions in engineering docs.

---

## 19. MCP rules

MCPs are local/dev tools.

Allowed:

```txt
Context7 for docs
Playwright MCP for local UI testing
GitHub MCP with limited scopes
Supabase MCP for dev/read-only where possible
Docker MCP local-only
Postgres/Prisma MCP local-only
```

Forbidden:

```txt
production database
production Supabase
production R2
production Evolution
production VPS
production secrets
real customer data
```

Agents must follow:

```txt
docs/engineering/03-mcp-setup.md
```

---

## 20. Git and commit rules

Use Conventional Commits.

Examples:

```txt
docs(product): add business rules
feat(contacts): create contact model
fix(messages): handle disconnected whatsapp account
chore(ci): add github actions workflow
test(webhooks): add payload validation tests
```

Commit messages should be in EN-US.

Before creating, splitting or amending a commit, load
`.agents/skills/commit-quality/SKILL.md`. It requires a fresh review of the
working tree, staged diff and recent timeline so commit messages and boundaries
come from repository evidence rather than prior conversation context.

Do not commit:

```txt
.env
.env.local
node_modules
build artifacts
coverage
real MCP config with secrets
database dumps
customer data
```

---

## 21. Branch and PR guidance

Preferred branch names:

```txt
feature/foundation-monorepo
feature/auth-workspaces
fix/webhook-validation
docs/product-rules
chore/ci-setup
```

For each PR, summarize:

```txt
what changed
why it changed
files affected
docs updated
tests/checks run
known risks
follow-ups
```

---

## 22. Handling uncertainty

If an agent is unsure, it should not invent product rules.

It should:

```txt
search relevant docs
inspect related code
state the uncertainty
ask for decision if needed
propose options with tradeoffs
```

If the uncertainty is about current external tools or docs, use Context7 or web/documentation sources when available.

---

## 23. Scope control

Agents must not add post-MVP features unless explicitly requested.

Post-MVP examples:

```txt
WhatsApp official API
omnichannel
mass campaigns
Meta Conversions API
visual automation builder
advanced chatbot
mobile app
enterprise permissions
advanced BI
```

If a task seems to require post-MVP scope, the agent should flag it.

---

## 24. Safety and secrets checklist

Before finishing a task, check:

```txt
Did I add any secret?
Did I add any production URL?
Did I expose service role keys?
Did I bypass workspace_id?
Did I add direct Evolution calls?
Did I change schema without migration?
Did I skip relevant docs?
Did I add dependency without reason?
```

---

## 25. Final response format for agents

When an agent completes a task, it should respond with:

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

If a task cannot be completed:

```txt
Blocked:
- reason

Needs human action:
- ...

Safe next step:
- ...
```

---

## 26. Summary

```txt
Keep agents focused.
Keep context small.
Respect workspace isolation.
Do not touch production.
Use docs as source of truth.
Update docs when behavior changes.
Use provider abstraction for WhatsApp.
Use jobs for async work.
Use versioned APIs/webhooks.
Prefer small, reviewable changes.
```
