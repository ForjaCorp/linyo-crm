# Linyo CRM — Backlog

This folder contains the versioned product and engineering backlog for **Linyo CRM**.

The backlog is written in Markdown so humans and AI agents can read the same source of truth directly from the repository.

---

## Status source of truth

The `Status` field at the top of each epic file is the source of truth. Do not
duplicate an "active epic" in this README: it becomes stale as soon as work
moves to another epic or cycle.

The currently functional MVP slice is delivered by EPIC-01 through EPIC-05 and
Cycle 1 of EPIC-06. Remaining MVP slices keep their own `planned` or
`in_progress` status in the relevant epic.

---

## Epic list

```txt
EPIC-00 — Fundação de Engenharia, Ambientes e Agentes
EPIC-01 — Auth, Workspaces e Permissões
EPIC-02 — Contatos, Leads e Oportunidades
EPIC-03 — Funil Comercial
EPIC-04 — Integração WhatsApp (Evolution API)
EPIC-05 — Inbox Compartilhado
EPIC-06 — Integrações e Webhooks
EPIC-07 — Importação de Planilhas
EPIC-08 — Tarefas, Notas e Timeline
EPIC-09 — Dashboard e Relatórios Básicos
EPIC-10 — Deploy do MVP
EPIC-11 — Confiabilidade WhatsApp
EPIC-12 — Busca Global e Navegação
```

---

## Backlog rules

Before implementing any task:

1. Read `AGENTS.md`.
2. Read `docs/INDEX.md`.
3. Read the relevant epic file.
4. Read the relevant product/engineering docs.
5. Load relevant `.agents` rules, skills or workflows when available.

---

## Task format

Each backlog task should include:

```txt
Title
Objective
Implementation method
Impacted files/folders
Main steps
Acceptance criteria
Risks/cautions
```

This format helps humans and agents understand not only **what** to do, but also **how** to do it safely.

---

## Implementation method types

Use one or more of these labels in each task:

```txt
Manual
CLI
Versioned file
Docker
Dashboard
Script
GitHub Actions
Agent-assisted
```

Examples:

```txt
Create GitHub repository → Manual
Initialize pnpm workspace → CLI + Versioned file
Configure Biome → Versioned file
Configure R2 bucket → Dashboard or CLI
Configure local Postgres → Docker
Configure CI → GitHub Actions + Versioned file
```

---

## Status values

Use these values when tracking task or epic status:

```txt
planned
in_progress
blocked
done
deferred
```

Use only these lowercase values in every epic and task status field. Do not use
translated alternatives such as `Concluído`, `Concluída` or `Pendente`.

---

## Priority values

Use these values when needed:

```txt
critical
high
medium
low
```

---

## MVP sequencing

Do not start product feature implementation before the foundation has enough structure to support safe development.

Minimum recommended completion before product features:

```txt
README.md
AGENTS.md
docs/INDEX.md
docs/backlog/EPIC-00-foundation.md
docs/product base docs
docs/engineering base docs
.agents base structure
pnpm workspace
Turborepo
Biome
TypeScript config
Docker local
Prisma initialized
CI configured
```

---

## Relationship with GitHub Issues

For now, Markdown files in this folder are the source of truth.

GitHub Issues or Projects may be used later for execution tracking, but they should not replace these files during early MVP planning.

If GitHub Issues are created later, they should reference the relevant epic and task from this folder.

---

## Updating the backlog

Update backlog files when:

* a task is added;
* a task is completed;
* a task is deferred;
* a task changes scope;
* a dependency is discovered;
* an implementation method changes;
* a decision affects sequencing.

Backlog updates should be committed like any other project change.

Example commit:

```txt
docs(backlog): update foundation task status
```

---

## Agent guidance

AI agents should not invent new product scope without updating the backlog and relevant docs.

When an agent completes a task, it should summarize:

```txt
What changed
Files changed
Checks run
Docs updated
Remaining risks or follow-ups
```

If a task requires credentials, production access or external dashboard actions, the agent must stop and ask a human to perform that step.
