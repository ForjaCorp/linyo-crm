---
description:
---

# Workflow — Prepare Release

Use this workflow when preparing a Linyo CRM release, changelog, version bump, release PR, deployment validation or release notes.

---

## 1. Read context

Before preparing a release, read:

```txt
AGENTS.md
docs/INDEX.md
docs/engineering/05-versioning-and-releases.md
docs/engineering/02-environments.md
.agents/skills/testing-quality/SKILL.md
```

If the release includes product behavior changes, also read the relevant product docs:

```txt
docs/product/02-business-rules.md
docs/product/03-data-model.md
docs/product/04-critical-flows.md
```

---

## 2. Confirm release scope

Identify:

```txt
Which version is being prepared?
Which commits/PRs are included?
Which epic/tasks are included?
Are there breaking changes?
Are there database migrations?
Are there API/webhook changes?
Are there user-facing changes?
Are docs updated?
```

Do not prepare a release from unclear scope.

---

## 3. Versioning rules

Linyo uses:

```txt
SemVer
Conventional Commits
Release Please
```

Rules:

```txt
fix -> PATCH
feat -> MINOR
! or BREAKING CHANGE -> MAJOR
```

During MVP:

```txt
v0.x.x
```

Do not mark Linyo as `v1.0.0` until commercially stable.

---

## 4. Check Conventional Commits

Review commit messages.

Good examples:

```txt
feat(contacts): create contact model
fix(messages): handle disconnected whatsapp account
docs(product): update business rules
chore(ci): add github actions workflow
```

If commit history is messy, document the issue before release.

---

## 5. Check CI

Before release, CI should pass.

Expected checks:

```txt
pnpm install
pnpm check
pnpm typecheck
pnpm test
pnpm build
prisma validate
```

Do not release broken code unless a human explicitly approves an emergency exception.

---

## 6. Check database migrations

If release includes migrations, verify:

```txt
Were migrations generated?
Were migrations tested locally?
Are any migrations destructive?
Do they need backfill?
Do they add non-null fields?
Do they rename/drop columns?
Is rollback safe?
```

Destructive migrations require human approval.

---

## 7. Check API and webhook compatibility

If release changes external APIs or webhooks, verify:

```txt
Are endpoints versioned with /v1?
Do webhook payloads include api_version?
Are event names stable?
Are changes backward-compatible?
Are breaking changes documented?
Were docs updated?
```

Breaking changes require explicit approval.

---

## 8. Check docs

Verify docs updated when relevant:

```txt
Product behavior -> docs/product/02-business-rules.md
Data model -> docs/product/03-data-model.md
Critical flows -> docs/product/04-critical-flows.md
Architecture -> docs/engineering/01-architecture.md
Environments -> docs/engineering/02-environments.md
Versioning -> docs/engineering/05-versioning-and-releases.md
User docs -> apps/docs when available
Backlog -> docs/backlog/*
```

---

## 9. Release Please

Expected flow:

```txt
1. Release Please opens or updates release PR.
2. Review generated changelog.
3. Confirm version bump.
4. Confirm included commits.
5. Merge release PR.
6. Git tag is created.
7. GitHub Release is created.
```

Do not manually edit release artifacts unless needed and documented.

---

## 10. Deployment readiness

Before deploying, verify:

```txt
target environment is clear
secrets exist in target environment
production database backup and restore readiness are understood
migrations are backward-compatible with independently deployed API/Worker versions
Coolify health checks are enabled; functional smoke tests cover dependencies
that those checks do not probe
rollback/forward-fix plan is understood
```

For the production beta, merging an approved change to `main` starts separate
Coolify deployments for Web, API, and Worker through the GitHub App webhook.
Confirm human approval before merging a change that will deploy to production;
then verify all three resources and run the
[production deployment runbook](../../docs/engineering/07-production-deployment-runbook.md).
This topology does not wait for a release tag to deploy a `main` commit.

Production deployment requires human control/approval.

Agents must not deploy to production through MCP.

---

## 11. Release notes

Internal changelog can be technical.

Customer-facing release notes should be simpler.

Customer-facing release notes should mention:

```txt
new features
important fixes
behavior changes
known limitations
user action needed
```

Avoid exposing unnecessary internals.

---

## 12. Post-release validation

After deployment, validate:

```txt
app loads
API health check passes
database migrations applied
worker is running
Redis connection works
WebSocket works if relevant
Evolution status check works if relevant
R2 access works if relevant
no obvious errors in logs
```

For production, record:

```txt
version
git_sha
environment
deployed_at
migration_version
status
```

When `app_releases` exists, use it.

---

## 13. Do not do

Do not:

```txt
release from broken CI
release unclear scope
create unversioned external APIs
silently break webhook payloads
run destructive migrations without approval
deploy to production through MCP
use production secrets locally
mark MVP as v1.0.0 too early
```

---

## 14. Final response

Respond with:

```txt
Release prepared:
- version:
- scope:
- breaking changes:
- migrations:
- docs:
- checks:
- risks:
- next human action:
```

If blocked:

```txt
Blocked:
- ...

Needs human decision:
- ...

Safe next step:
- ...
```
