---
trigger: always_on
---

# Quality Rules

These rules guide code quality, tests, commits, CI and release hygiene for Linyo CRM.

Before changing quality tooling, tests, CI or releases, read:

```txt
docs/engineering/04-agent-guidelines.md
docs/engineering/05-versioning-and-releases.md
docs/backlog/EPIC-00-foundation.md
```

Before creating, splitting or amending a commit, also read:

```txt
.agents/skills/commit-quality/SKILL.md
```

---

## 1. Quality stack

Approved quality stack:

```txt
Biome
TypeScript
Vitest
Playwright
GitHub Actions
Conventional Commits
Release Please
```

Do not replace these tools without an explicit decision and docs update.

---

## 2. Biome

Biome is the primary formatter/linter.

Expected commands:

```bash
pnpm check
pnpm check:fix
```

Rules:

- Do not add ESLint + Prettier unless Biome has a confirmed limitation.
- If adding ESLint later, document why.
- CI should run Biome.
- Formatting should be automated where possible.
- Pre-commit checks staged JS, TS, TSX, JSON and CSS files with Biome.

---

## 3. TypeScript

Type safety is required.

Expected command:

```bash
pnpm typecheck
```

Rules:

- Avoid `any` unless there is a clear reason.
- Prefer explicit types at module boundaries.
- Shared DTOs/enums should live in `packages/shared` when reused.
- Do not ignore type errors just to pass CI.
- Every workspace package that contains TypeScript source must expose a `typecheck` script.

---

## 4. Tests

Approved test tools:

```txt
Vitest
Playwright
```

Use Vitest for:

```txt
unit tests
backend integration tests where practical
pure function tests
domain rule tests
```

Use Playwright for:

```txt
E2E web flows
critical UI flows
docs UI checks when useful
```

Use Playwright MCP to inspect local UI flows and help author or debug the
repository-owned Playwright suite.

Important test targets:

```txt
phone normalization
workspace access guards
contact deduplication
lead source resolution
lead reentry handling
webhook payload validation
message status mapping
WhatsApp provider mapping
```

Do not test real WhatsApp in automated E2E during MVP foundation.

Use mocks/fakes for Evolution.

### Test-driven development

For behavior changes, use TDD by default:

```txt
1. identify the relevant acceptance rule and test level;
2. add a focused failing test;
3. implement the smallest change that makes it pass;
4. refactor while the suite remains green.
```

TDD is not required for documentation-only changes, generated files, formatting,
or mechanical configuration changes with no behavior. In those cases, validate
the affected command or artifact instead.

### Choosing the test level

Create a unit test when changing a deterministic domain rule, validation,
mapping, permission decision or error mapping. Create an integration test when
the behavior crosses API, Prisma/Postgres, Redis/BullMQ, worker or transaction
boundaries. Create an E2E test when a user-facing critical flow changes across
screens or API calls.

For a critical flow, use the relevant combination of all three levels. Every
new testable failure mode must have a negative test at the lowest level that
proves the behavior.

---

## 5. CI

CI must run on pull requests and main.

Expected checks:

```txt
pnpm install
pnpm check
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm test:e2e
pnpm --filter @linyo/database test:integration
pnpm build
prisma validate
```

Do not merge broken CI unless explicitly approved for emergency reasons.

If CI fails, fix the cause or document the blocker.

---

## 6. Git hooks

Local hooks should help but not replace CI.

Recommended hooks:

```txt
pre-commit: check staged files
commit-msg: validate Conventional Commits
pre-push: typecheck or lightweight checks
```

Do not make pre-commit so heavy that developers bypass it.

---

## 7. Commits

Use Conventional Commits.

Examples:

```txt
feat(contacts): create contact model
fix(messages): handle disconnected whatsapp account
docs(product): add business rules
chore(ci): add github actions workflow
test(webhooks): add payload validation tests
```

Commit messages should be in EN-US.

---

## 8. Diff display

When the user explicitly asks to run, show, review or analyze:

```txt
git diff
git diff --cached
git diff <file>
git diff --cached <file>
or equivalent diff variations
```

The agent must paste the textual diff output in the chat inside a code block.

It is not enough to say the diff was reviewed, summarize it, or only describe the changes.

Rules:

- If the user specifically asks only for `git diff --stat`, showing only the stat is acceptable.
- If the user asks to analyze a diff, the agent should first present the diff or the most relevant diff excerpts in the chat, then provide the analysis.
- If the diff is too large to paste in full, the agent should show:

```txt
1. git diff --stat
2. git diff --name-only or git diff --cached --name-only
3. the most relevant diff excerpts
4. a clear note that the full diff was too large to paste completely
```

- Before a commit, when files are staged and the user asks for a diff or review, the agent should show:

```bash
git diff --cached --stat
git diff --cached
```

- If the staged diff is too large, the agent should show:

```bash
git diff --cached --stat
git diff --cached --name-only
git diff --cached <main-files>
```

- Do not mark a diff as reviewed if it was not shown in the chat, unless the user explicitly asked only for a summary.

---

## 9. Releases

Use Release Please.

Do not manually create releases unless the release workflow is unavailable and a human approves.

Versioning rules:

```txt
fix -> PATCH
feat -> MINOR
! or BREAKING CHANGE -> MAJOR
```

During MVP, versions stay in:

```txt
v0.x.x
```

External APIs and webhooks must remain versioned even during MVP.

---

## 10. Dependencies

Before adding a dependency, check:

```txt
Is it necessary?
Is it maintained?
Does it duplicate existing functionality?
Does it fit the stack?
Does it increase security risk?
Can the MVP avoid it?
```

Do not add dependencies for one-off convenience.

Major dependency decisions should update engineering docs.

---

## 11. Generated files

Do not commit generated or build artifacts unless intentionally required.

Avoid committing:

```txt
node_modules
dist
build
.next
.turbo
coverage
local database files
database dumps
real generated secrets
```

---

## 12. Task completion report

When finishing a task, agents should report:

```txt
Done
Files changed
Checks run
Docs updated
Risks or follow-ups
```

If checks were skipped, explain why.

Example:

```txt
Checks run:
- pnpm check: passed
- pnpm typecheck: passed
- pnpm test: skipped, test setup not created yet
```

---

## 12. Stop conditions

Stop and ask for a decision if a task requires:

```txt
changing approved quality stack
removing tests instead of fixing them
disabling CI checks
ignoring TypeScript errors globally
adding a risky dependency
changing release strategy
bypassing Conventional Commits
```
