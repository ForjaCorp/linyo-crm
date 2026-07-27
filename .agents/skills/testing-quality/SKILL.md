---
name: testing-quality
description: Use when implementing or changing tests, quality checks, Biome, TypeScript checks, Vitest, Playwright, CI, Git hooks, commitlint, Release Please or code quality workflows.
---

# Testing and Quality Skill

This skill guides quality, testing and CI work for Linyo CRM.

Before using this skill, read:

```txt
AGENTS.md
docs/INDEX.md
docs/engineering/04-agent-guidelines.md
docs/engineering/05-versioning-and-releases.md
.agents/rules/03-quality.md
```

---

## 1. Quality stack

Approved stack:

```txt
Biome
TypeScript
Vitest
Playwright
GitHub Actions
Conventional Commits
Release Please
```

Do not replace these tools without explicit approval and documentation update.

---

## 2. Biome

Biome is the primary lint/format tool.

Expected scripts:

```bash
pnpm check
pnpm check:fix
```

Rules:

* Use Biome for formatting, linting and import organization.
* Do not add ESLint + Prettier unless Biome has a confirmed limitation.
* If ESLint is added later, document exactly why.
* CI should run Biome.

---

## 3. TypeScript

Expected script:

```bash
pnpm typecheck
```

Rules:

* Do not ignore type errors globally.
* Avoid `any` unless justified.
* Prefer explicit DTOs at module boundaries.
* Shared types should live in `packages/shared` when reused across apps.

---

## 4. Unit tests

Tool:

```txt
Vitest
```

Good targets:

```txt
phone normalization
workspace guard helpers
permission helpers
contact deduplication
lead source resolution
lead reentry behavior
webhook payload validation
message status mapping
WhatsApp provider mapping
```

Unit tests should be fast and deterministic.

---

## 5. Integration tests

Use integration tests for backend flows when practical.

Good targets:

```txt
manual lead creation
incoming webhook lead creation
spreadsheet row processing
deal stage change
deal won/lost flows
message send failure
outgoing webhook delivery creation
```

Use test database or isolated test containers when available.

Do not use production services.

---

## 6. E2E tests

Tool:

```txt
Playwright
```

Good targets:

```txt
login
workspace selection
create manual lead
open inbox
move deal stage
mark deal as lost
import preview
webhook settings
WhatsApp settings UI
docs portal navigation
```

Rules:

* Use local app only.
* Do not test real WhatsApp in E2E.
* Mock backend/provider where needed.
* Do not use real customer data.

---

## 7. External service testing

Use mocks/fakes for:

```txt
Evolution
Cloudflare R2
Supabase when needed
outgoing webhook endpoints
email provider if added later
```

Do not call:

```txt
production Evolution
production R2
production Supabase
real customer webhook URLs
```

---

## 8. CI

CI should run on:

```txt
pull_request
push to main
```

Expected checks:

```txt
pnpm install
pnpm check
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm test:e2e
pnpm build
prisma validate
```

CI should fail on:

```txt
format/lint errors
type errors
test failures
coverage regressions in critical packages
build failures
invalid Prisma schema
```

---

## 9. Git hooks

Recommended hooks:

```txt
pre-commit
commit-msg
pre-push
```

Suggested behavior:

```txt
pre-commit: Biome on staged files
commit-msg: commitlint
pre-push: typecheck or lightweight checks
```

Do not make hooks too slow.

CI remains the final quality gate.

---

## 10. Commit and release quality

Use Conventional Commits.

Before creating, splitting or amending a commit, load
`.agents/skills/commit-quality/SKILL.md`. Commit only complete, independently
reviewable units; it defines the required fresh diff and timeline review.

Examples:

```txt
feat(contacts): create contact model
fix(messages): handle whatsapp disconnected state
docs(engineering): add architecture
test(webhooks): add payload validation tests
chore(ci): add github actions workflow
```

Release flow uses Release Please.

Do not manually edit version/changelog unless the release workflow requires correction.

---

## 11. Test data

Use fake data only.

Allowed examples:

```txt
João Silva
Maria Souza
Curso X
Clínica Exemplo
+5582999999999
```

Forbidden:

```txt
real customer names
real phone numbers
production data dumps
screenshots with real data
real webhook payloads containing customer data
```

---

## 12. What to test first

During MVP foundation, prioritize:

```txt
quality scripts exist
Biome runs
TypeScript checks run
Vitest setup works
Playwright setup works
CI runs
Prisma validate runs
```

During product implementation, prioritize:

```txt
workspace isolation
auth/permissions
contact deduplication
lead_event creation
deal reentry behavior
WhatsApp disconnected failure
webhook logging/retry
import row validation
```

---

## 13. Reporting checks

When finishing a task, report:

```txt
Checks run:
- pnpm check: passed
- pnpm typecheck: passed
- pnpm test: passed
- pnpm build: skipped, reason
```

Do not claim checks passed if they were not run.

If commands do not exist yet, say:

```txt
Skipped because foundation setup has not created this command yet.
```

---

## 14. Stop conditions

Stop and ask for a decision if a task requires:

```txt
removing tests to pass CI
disabling CI checks
ignoring TypeScript errors globally
switching from Biome to ESLint/Prettier
changing release strategy
testing against production
using real customer data
adding a large testing dependency
```

---

## 15. Documentation updates

If quality process changes, update:

```txt
docs/engineering/04-agent-guidelines.md
docs/engineering/05-versioning-and-releases.md
.agents/rules/03-quality.md
```

If a new testing approach affects development setup, update:

```txt
docs/engineering/02-environments.md
```
