# Linyo CRM — Work Management

Status: `draft`
Product: **Linyo**
Repository: `linyo-crm`
Scope: planning and delivery tracking

---

## 1. Purpose

This document defines how the repository backlog and GitHub Issues work
together.

The goal is to preserve implementation context in Git while using GitHub Issues
to organize execution, ownership and discussion. The project no longer uses
Linear.

---

## 2. Sources of truth

Use each system for its intended responsibility:

```txt
Repository backlog -> scope, business rules, acceptance criteria, dependencies,
                      technical decisions and canonical delivery status
GitHub Issues      -> execution, ownership, discussion, proposals and
                      operational dependencies
```

The `Status` field in the relevant file under `docs/backlog/` is authoritative.
An issue must not introduce product scope or mark work delivered when the
backlog does not support that decision. An issue that proposes new scope is a
proposal until the backlog records it.

---

## 3. Creating and linking work

When creating a GitHub issue from the repository:

1. Identify the owning epic and task in `docs/backlog/`. For a proposal not yet
   in the backlog, say so in the issue.
2. Include the source file and task identifier in the issue description.
3. Copy only the execution summary needed by the assignee; do not duplicate the
   full epic text.
4. Apply the existing labels that fit (for example `enhancement`, `bug`,
   `vendavel`). Do not create labels without a reason.
5. Preserve the repository's workspace, provider, security and documentation
   constraints in the issue when they apply.
6. Define the required test evidence: unit test for domain behavior,
   integration test for API/worker/database behavior, E2E for essential user
   actions, and a negative scenario for relevant failures.
7. Link related issues by number (`#N`) and reference the issue from the pull
   request that implements it.

Use one issue per independently executable backlog task. An epic-level issue
is acceptable only while its remaining work is not yet decomposed in the
repository.

The repository is public: never put secrets, production data or customer data
in an issue.

---

## 4. Sync rules

Keep issues and the repository synchronized in the same pull request whenever
work changes scope or delivery state.

| Change | Repository action | Issue action |
|---|---|---|
| New scope | Update/add backlog task and relevant product docs | Create or update the issue after the repository change |
| Work starts | Keep backlog status accurate if it changes | Assign the owner and link the pull request |
| Work is blocked | Document the dependency or decision needed | Comment the blocker and link the dependency |
| Work completes | Update task/epic status and docs in the PR | Close the issue through the merged PR (`Closes #N`) |
| Work is deferred | Record the reason and destination in backlog | Close or relabel the issue with the same reason |

Do not leave a completed repository task as open in an issue, and do not keep
delivery state only in an issue.

---

## 5. Status mapping

The repository uses only:

```txt
planned
in_progress
blocked
done
deferred
```

GitHub issues are open or closed. Do not invent status labels to mirror the
repository vocabulary; the backlog `Status` field is the status.

---

## 6. Agent rules

Agents may read issues to reduce duplication and understand context. They may
create or update issues only when the human task explicitly asks for it.

Before creating an issue, agents must:

1. Read the relevant backlog epic and task.
2. Search existing issues (open and closed) to avoid duplicates.
3. Use the repository path and task ID in the issue description when the work
   is in the backlog.
4. Avoid copying live project status into `AGENTS.md` or `.agents/`.

---

## 7. Review checklist

Before closing a pull request, confirm:

```txt
Does the relevant backlog task still match the implementation?
Does the issue point to the correct source file/task?
Were status and scope changes synchronized?
Did the change introduce any new work that needs a backlog task first?
Does the issue contain the test evidence appropriate to its risk?
```
