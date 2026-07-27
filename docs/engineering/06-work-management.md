# Linyo CRM — Work Management

Status: `draft`
Product: **Linyo**
Repository: `linyo-crm`
Scope: planning and delivery tracking

---

## 1. Purpose

This document defines how the repository backlog and Linear work together.

The goal is to preserve implementation context in Git while using Linear to
organize execution, ownership and prioritization.

---

## 2. Sources of truth

Use each system for its intended responsibility:

```txt
Repository backlog -> scope, business rules, acceptance criteria, dependencies,
                      technical decisions and canonical delivery status
Linear             -> execution, ownership, priority, cycle, discussion and
                      operational dependencies
```

The `Status` field in the relevant file under `docs/backlog/` is authoritative.
Linear must not introduce product scope or mark work delivered when the backlog
does not support that decision.

---

## 3. Creating and linking work

When creating a Linear issue from the repository:

1. Identify the owning epic and task in `docs/backlog/`.
2. Include the source file and task identifier in the issue description.
3. Copy only the execution summary needed by the assignee; do not duplicate the
   full epic text.
4. Link the issue to the appropriate Linear project, cycle or milestone.
5. Preserve the repository's workspace, provider, security and documentation
   constraints in the issue when they apply.
6. Define the required test evidence: unit test for domain behavior,
   integration test for API/worker/database behavior, E2E for essential user
   actions, and a negative scenario for relevant failures.

Use one Linear issue per independently executable backlog task. An epic-level
issue is acceptable only while its remaining work is not yet decomposed in the
repository.

---

## 4. Sync rules

Keep Linear and the repository synchronized in the same pull request whenever
work changes scope or delivery state.

| Change | Repository action | Linear action |
|---|---|---|
| New scope | Update/add backlog task and relevant product docs | Create or update issue after the repository change |
| Work starts | Keep backlog status accurate if it changes | Move issue to the active state and assign owner |
| Work is blocked | Document the dependency or decision needed | Mark issue blocked and link the dependency |
| Work completes | Update task/epic status and docs in the PR | Mark issue done after the PR is merged |
| Work is deferred | Record the reason and destination in backlog | Move/cancel issue with the same reason |

Do not create work only in Linear. Do not leave a completed repository task as
open in Linear.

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

Map those states to the closest configured Linear state. Linear labels such as
`Backlog`, `Todo`, `In Progress` and `Done` are execution views; they do not
replace the repository status vocabulary.

---

## 6. Agent rules

Agents may read Linear to reduce duplication and understand execution context.
They may create or update Linear work only when the human task explicitly asks
for it.

Before a Linear write, agents must:

1. Read the relevant backlog epic and task.
2. Check for an existing Linear issue or project to avoid duplicates.
3. Use the repository path and task ID in the issue description.
4. Avoid copying live project status into `AGENTS.md` or `.agents/`.

Linear access must not expose secrets, production data or customer data.

---

## 7. Review checklist

Before closing a pull request, confirm:

```txt
Does the relevant backlog task still match the implementation?
Does the Linear issue point to the correct source file/task?
Were status and scope changes synchronized?
Did the change introduce any new work that needs a backlog task first?
Does the issue contain the test evidence appropriate to its risk?
```
