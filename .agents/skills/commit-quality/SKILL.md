---
name: commit-quality
description: Prepare and create complete, atomic Conventional Commits for Linyo CRM. Use when asked to commit, split commits, prepare a commit message, amend a commit, or review staged changes before committing.
---

# Commit Quality Skill

Create commits from repository evidence, not from the conversation summary.

## Read the repository state again

Treat prior context as a hypothesis only. Before selecting a message or staging
files, inspect the current working tree and recent timeline:

```bash
git status --short
git diff
git diff --cached
git log --oneline -n 12
```

Read every changed file that may be committed. Read its owning backlog epic and
the relevant product or engineering documentation when the diff changes behavior,
contracts, persistence, tests, CI, or public documentation. Use this fresh
evidence to decide both the commit boundary and its message.

## Define an atomic, complete unit

A commit is atomic when it contains one independently understandable and
reviewable outcome, and all artifacts needed for that outcome to work safely.

- Include behavior, tests, documentation, migrations, generated lockfiles and
  configuration together when they are mutually required.
- Keep unrelated ready outcomes in separate commits.
- Leave unrelated work unstaged.
- Do not split a feature if an intermediate commit breaks the build, a database
  contract, required documentation, or a critical user flow.
- Do not commit partial implementations, temporary workarounds, failing tests,
  incomplete migrations, placeholders, or only one side of a cross-layer change.
- If no complete unit is ready, do not commit. Report what remains to make it
  complete instead of creating a misleading checkpoint.

For Linyo, preserve business integrity in each boundary: workspace-scoped data,
Prisma schema plus migration, provider abstraction, API/webhook contracts,
relevant documentation, and the necessary test level must travel with the
change that requires them.

## Stage and validate one unit at a time

Stage explicit paths only. Do not use broad staging commands such as `git add .`
or `git commit -a`.

```bash
git add <paths-for-one-complete-unit>
git diff --cached --check
git diff --cached
```

Confirm that the staged diff contains neither an unrelated edit nor a missing
required companion change. Run the checks appropriate to the staged outcome;
follow `.agents/rules/03-quality.md` and the relevant task skill. At minimum,
run targeted tests when code behavior changed. Run `pnpm check`, `pnpm typecheck`,
`pnpm test`, and `pnpm build` when their scope warrants it or repository rules
require them. Do not hide a failed check; fix it or report it before committing.

## Write the message from the diff and timeline

Use Conventional Commits with an optional precise scope:

```txt
type(scope): imperative summary
```

Choose the type from what the staged change actually does:

```txt
feat  fix  refactor  test  docs  chore  ci  build  perf
```

Make the summary specific, factual and consistent with recent repository
terminology. Prefer the smallest accurate scope (`api`, `worker`, `webhooks`,
`quality`, `docs`) and omit it when it adds no clarity. Never invent completed
behavior or derive the message solely from the task wording.

## Commit and verify

Create the commit only after the staged unit and its checks are ready. Then
inspect the remaining tree and timeline before proceeding to another independent
unit:

```bash
git status --short
git log --oneline -n 3
```

Repeat the fresh inspection and staging process for each next atomic unit. In
the handoff, list commits created, checks run, and any deliberately uncommitted
work with its reason.
