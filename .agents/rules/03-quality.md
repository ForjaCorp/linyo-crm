---
trigger: always_on
---

# Quality Rules

Stack: Biome, TypeScript, Vitest, Playwright, GitHub Actions, Conventional
Commits (EN-US), Release Please. Releases and versioning:
`docs/engineering/05-versioning-and-releases.md`. Before creating, splitting or
amending a commit, load `.agents/skills/commit-quality/SKILL.md`.

## Code

- `any` needs a stated reason; type errors are fixed, not ignored.
- DTOs and enums reused across apps live in `packages/shared`.
- Every package with TypeScript source exposes a `typecheck` script.

## Tests

Behaviour changes use TDD: write the focused failing test, make it pass with the
smallest change, refactor green. Documentation, generated, formatting and
mechanical config changes are validated by their affected checks instead.

- Unit: deterministic rule, validation, mapping, permission or error mapping.
- Integration: crosses API, Postgres, Redis/BullMQ, worker or transaction.
- E2E: essential user action across screens and API.

Critical flows combine levels. Every new testable failure mode has a negative
test at the lowest level that proves it. External services are faked.

## Checks

Before finishing, run what the change affects: `pnpm check`, `pnpm typecheck`,
`pnpm test`, `pnpm test:e2e`, `pnpm build`. CI is the final gate; broken CI is
merged only with explicit emergency approval.

## Diffs

When the user asks to show, review or analyse a diff, paste it in a code block
before commenting. If too large: stat, file names, main excerpts, and say it was
cut.

## Dependencies

Add one only when it is needed, maintained, safe (including install scripts), not
a duplicate and fits the stack. Major choices go in engineering docs.

## Completion report

Done, files changed, checks run (with results, and why any were skipped), docs
updated, risks.

## Stop conditions

Get a decision before: changing the stack or release strategy, removing tests or
CI checks, ignoring type errors globally, adding a risky dependency or bypassing
Conventional Commits.
