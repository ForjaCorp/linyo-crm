# Linyo CRM — Versioning and Releases

Status: `draft`  
Product: **Linyo**  
Repository: `linyo-crm`  
Scope: MVP and future releases

---

## 1. Purpose

This document defines how Linyo handles:

- product versioning;
- monorepo versioning;
- internal package versioning;
- API versioning;
- webhook payload versioning;
- database migrations;
- changelog;
- releases;
- deploy tracking.

Main rule:

> Versioning must start early, before production customers depend on Linyo.

---

## 2. Versioning standard

Linyo uses Semantic Versioning.

Format:

```txt
MAJOR.MINOR.PATCH
```

Meaning:

```txt
MAJOR = incompatible/breaking change
MINOR = backward-compatible feature
PATCH = backward-compatible fix
```

Examples:

```txt
0.1.0
0.2.0
0.2.1
1.0.0
1.1.0
1.1.1
```

---

## 3. Product versioning

Linyo is a SaaS product.

Customers do not install versions, but versioning is still required for:

```txt
support
debugging
release notes
changelog
deploy tracking
rollback
documentation compatibility
API/webhook compatibility
```

During MVP:

```txt
v0.x.x
```

First public MVP:

```txt
v0.1.0
```

First commercially stable release:

```txt
v1.0.0
```

Rule:

> Do not call Linyo `v1.0.0` too early.

Use `v1.0.0` only when core CRM behavior is stable enough for real customers and breaking changes are less likely.

---

## 4. Monorepo versioning

Linyo uses a monorepo.

Apps:

```txt
apps/web
apps/api
apps/worker
apps/docs
```

Packages:

```txt
packages/database
packages/shared
packages/config
packages/ui
```

Decision:

> Use one product version for the entire monorepo during the MVP.

Example:

```txt
Linyo v0.3.0
web build from v0.3.0
api build from v0.3.0
worker build from v0.3.0
docs build from v0.3.0
```

Reason:

- simpler support;
- simpler changelog;
- simpler release process;
- easier for agents;
- better for SaaS product versioning.

---

## 5. Internal package versioning

Internal packages are private.

During MVP:

```txt
packages/database version = 0.0.0 or workspace-managed
packages/shared version = 0.0.0 or workspace-managed
packages/config version = 0.0.0 or workspace-managed
packages/ui version = 0.0.0 or workspace-managed
```

Rule:

> Do not version internal packages independently during MVP.

If a package becomes public or reused outside this repo later, independent versioning can be reconsidered.

---

## 6. Commit standard

Linyo uses Conventional Commits.

Examples:

```txt
feat(contacts): create contact model
fix(messages): handle disconnected whatsapp account
docs(product): add business rules
chore(ci): add github actions workflow
test(webhooks): add payload validation tests
refactor(api): simplify workspace guard
```

Commit messages should be in EN-US.

---

## 7. Commit types

Recommended types:

```txt
feat
fix
docs
chore
test
refactor
perf
ci
build
style
revert
```

Meaning:

```txt
feat     = new feature
fix      = bug fix
docs     = documentation only
chore    = maintenance
test     = tests
refactor = code change without behavior change
perf     = performance improvement
ci       = CI/CD changes
build    = build/dependency changes
style    = formatting-only changes
revert   = revert commit
```

---

## 8. Version bump rules

Default release behavior:

```txt
fix:  PATCH
feat: MINOR
!:    MAJOR
```

Examples:

```txt
fix(messages): handle failed whatsapp send
```

Creates patch release:

```txt
0.2.1
```

```txt
feat(imports): add spreadsheet validation preview
```

Creates minor release:

```txt
0.3.0
```

```txt
feat(api)!: change incoming webhook payload format
```

Creates major release.

Breaking change can also be written as:

```txt
BREAKING CHANGE: incoming webhook payload changed
```

---

## 9. MVP versioning nuance

While Linyo is in `0.x.x`, breaking changes may happen more often.

Even so:

- mark breaking changes with `!`;
- document breaking changes;
- update affected docs;
- avoid breaking external webhook/API contracts once customers use them.

Rule:

> Discipline starts in v0. Breaking changes should not be silent.

---

## 10. Release tooling

Decision:

```txt
Release Please
```

Reason:

- works well with Conventional Commits;
- generates release PRs;
- updates changelog;
- creates GitHub releases;
- fits SaaS with single product version.

Flow:

```txt
Conventional Commits
  -> Release Please
  -> Release PR
  -> CHANGELOG.md
  -> version bump
  -> Git tag
  -> GitHub Release
```

### 10.1 Automation Status (Temporarily Manual)

> [!IMPORTANT]
> The automatic execution of Release Please on every `push` to the `main` branch has been temporarily **paused** and reconfigured to run manually via **`workflow_dispatch`**.

**Rationale and Limitations:**
*   **GITHUB_TOKEN Limitation**: The default `GITHUB_TOKEN` in GitHub Actions does not have permissions to create release Pull Requests in this repository due to workflow security restrictions.
*   **No PAT Approach**: We intentionally chose **not to use a PAT** (Personal Access Token) or external secrets at this stage of the MVP to avoid unnecessary security risks and the maintenance overhead of write-scope credentials on personal accounts.
*   **Reevaluation**: Full automation on push will be reevaluated later using a minimal-scope GitHub App or a dedicated token when there is an actual need for stable, public/commercial releases.

---

## 11. Release files

%0
```txt
.github/workflows/release-please.yml
release-please-config.json
.release-please-manifest.json
CHANGELOG.md
```

Root `package.json` should contain the product version.

Internal packages should not drive independent release versions during MVP.

---

## 12. Changelog

Linyo should maintain:

```txt
CHANGELOG.md
```

Changelog should include:

```txt
features
fixes
breaking changes
important docs updates
migration notes
known limitations when relevant
```

Do not manually edit changelog if Release Please manages it, except when intentionally correcting release notes.

---

## 13. Branching strategy

Recommended MVP branching:

```txt
main
feature/*
fix/*
docs/*
chore/*
```

Meaning:

```txt
main       = stable branch / production candidate
feature/*  = new feature
fix/*      = bug fix
docs/*     = documentation
chore/*    = maintenance
```

Avoid `develop` during early MVP unless the team explicitly needs it.

Reason:

- simpler flow;
- less branch confusion;
- easier for agents;
- less release complexity.

---

## 14. Pull request rules

Before merging a PR:

```txt
CI must pass
docs must be updated if behavior changed
migrations must be included if schema changed
tests should be added or updated when practical
scope should be clear
no secrets committed
```

PR summary should include:

```txt
what changed
why it changed
files affected
docs updated
checks run
risks/follow-ups
```

---

## 15. CI release relationship

CI must run before release.

Required checks:

```txt
pnpm install
pnpm check
pnpm typecheck
pnpm test
pnpm build
prisma validate
```

A release should not be created from broken code.

---

## 16. Deployment and release relationship

Production deploys should be tied to:

```txt
version
git tag
git SHA
migration version
deploy timestamp
environment
```

Example:

```txt
version: v0.3.0
git_sha: a1b2c3d
environment: production
deployed_at: 2026-06-02T14:10:00Z
migration_version: 202606021410_add_lead_events
```

---

## 17. App release tracking

The data model includes planned table:

```txt
app_releases
```

Purpose:

```txt
track deployed versions
track git SHA
track environment
track migration version
support debugging
support rollback investigation
```

Suggested fields:

```txt
id
version
git_sha
environment
deployed_at
deployed_by
migration_version
status
created_at
```

This table can be implemented after the foundation is usable, but it should remain part of the release plan.

---

## 18. API versioning

All external or integration-facing APIs must be versioned from the beginning.

Use:

```txt
/v1
```

Examples:

```txt
POST /v1/incoming-webhooks/{token}/leads
GET  /v1/webhook-events
POST /v1/outgoing-webhooks/test
```

Rules:

- customer-facing endpoints must never be unversioned;
- Make/n8n-facing endpoints must be versioned;
- public API endpoints must be versioned;
- internal frontend endpoints may also use `/v1` for consistency.

---

## 19. API breaking changes

Breaking changes include:

```txt
removing fields
renaming fields
changing field types
changing required fields
changing response shape
changing authentication behavior
changing endpoint path without compatibility
changing webhook payload structure
```

Non-breaking changes include:

```txt
adding optional fields
adding new endpoints
adding new events
adding new enum values if clients can ignore unknowns
adding metadata fields
```

When unsure, treat the change as potentially breaking.

---

## 20. Webhook versioning

Outgoing webhook payloads must include version data.

Minimum fields:

```json
{
  "event": "deal.won",
  "api_version": "v1",
  "occurred_at": "2026-05-21T15:30:00Z"
}
```

Recommended fields:

```json
{
  "event": "deal.won",
  "api_version": "v1",
  "event_version": "1.0",
  "occurred_at": "2026-05-21T15:30:00Z",
  "workspace_id": "uuid"
}
```

Rules:

- adding optional fields is allowed;
- removing fields is breaking;
- renaming fields is breaking;
- changing field types is breaking;
- making optional fields required is breaking.

---

## 21. Webhook event names

Use stable event names.

Examples:

```txt
contact.created
contact.updated
lead_event.created
deal.created
deal.stage_changed
deal.won
deal.lost
conversation.created
message.received
message.sent
task.created
task.completed
```

Do not rename event names casually.

If a new semantic event is needed, create a new event name.

---

## 22. Database versioning

Database versioning is handled through Prisma migrations.

Rules:

```txt
every schema change requires a migration
never edit migrations already applied to shared/prod environments
never change production schema manually without tracking it
test migrations locally before applying to production
include migration notes in PR when relevant
```

Prisma schema source:

```txt
packages/database/prisma/schema.prisma
```

Migration directory:

```txt
packages/database/prisma/migrations/
```

---

## 23. Migration safety

Before applying a migration to production, check:

```txt
Does it drop data?
Does it rename a column?
Does it change a required field?
Does it add a non-null field without default?
Does it affect large tables?
Does it need a backfill?
Can it be rolled back?
Was it tested locally?
```

Destructive migrations require explicit human approval.

---

## 24. Docs versioning

Internal docs:

```txt
docs/
```

Versioned with the repository.

User docs:

```txt
apps/docs
```

Versioned with the product.

During MVP, user docs do not need fully versioned documentation per release.

But each page should eventually show:

```txt
last updated
compatible product version or version range
```

---

## 25. User-facing release notes

For customers, release notes should be simpler than internal changelog.

Customer release notes should focus on:

```txt
new features
important fixes
behavior changes
known limitations
action needed by users
```

Avoid exposing unnecessary internal technical details.

---

## 26. Release process

Suggested release process:

```txt
1. Merge feature/fix/docs PRs into main.
2. CI runs.
3. Release Please opens or updates release PR.
4. Review release notes.
5. Merge release PR.
6. Git tag is created.
7. GitHub Release is created.
8. Deploy tagged version to production.
9. Run migrations through deploy process.
10. Verify health checks.
11. Register deploy metadata.
```

During early MVP, deploy may be manual after step 7, but it should still be tied to a tag/version.

---

## 27. Production deploy rule

Production should deploy from:

```txt
release tag
```

or, during earliest MVP only:

```txt
main with explicit commit SHA
```

Preferred long-term:

```txt
deploy vX.Y.Z tag
```

---

## 28. Rollback rule

Rollback should consider:

```txt
application code
database migrations
background jobs
webhook retries
message sending side effects
```

Important:

> Rolling back code does not always roll back database changes or external effects.

For risky releases, prefer forward fixes unless rollback is clearly safe.

---

## 29. Environment versioning

Each environment should be able to answer:

```txt
Which app version is running?
Which git SHA is running?
Which migrations are applied?
When was it deployed?
```

Admin/support view should eventually show:

```txt
Version: v0.3.0
Build: a1b2c3d
Environment: production
```

---

## 30. Pre-release labels

Allowed pre-release labels:

```txt
alpha
beta
rc
```

Examples:

```txt
v0.1.0-alpha.1
v0.1.0-beta.1
v0.1.0-rc.1
```

Use only if the release workflow needs them.

For early internal MVP, simple `v0.x.x` may be enough.

---

## 31. Relationship with backlog

Each release should relate to backlog progress.

When possible, release notes should reference:

```txt
epic
task
issue
PR
```

Example:

```txt
EPIC-04 — WhatsApp QR and Inbox
```

Do not let implementation drift away from backlog.

---

## 32. Agent instructions for releases

Agents working on release tasks must read:

```txt
AGENTS.md
docs/INDEX.md
docs/engineering/05-versioning-and-releases.md
.agents/workflows/prepare-release.md
```

Agents must not:

```txt
create releases manually without workflow
tag broken builds
change versioning rules silently
edit changelog inconsistently
run production deploy without human approval
```

---

## 33. Versioning summary

```txt
Use SemVer.
Use one product version for the whole monorepo.
Use v0.x.x during MVP.
Use v1.0.0 only when commercially stable.
Use Conventional Commits.
Use Release Please.
Keep internal packages private and not independently versioned during MVP.
Version external APIs with /v1.
Version webhook payloads.
Use Prisma migrations for DB versioning.
Tie production deploys to version, tag and git SHA.
```
