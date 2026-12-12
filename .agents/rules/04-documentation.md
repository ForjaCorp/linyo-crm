---
trigger: always_on
---

# Documentation Rules

Behaviour, architecture and process changes update their docs in the same task.
`docs/INDEX.md` locates each source of truth; update it when adding or moving a
document. User-visible behaviour also updates `apps/docs`.

## Language

- PT-BR: `docs/product/`, `docs/backlog/`, `apps/docs/`, user and support text.
- EN-US: `AGENTS.md`, `.agents/`, `docs/engineering/`, code, API contracts,
  database names, events, commits and branches.

## One source

Agent files point to docs instead of copying them.

## Backlog

Statuses are `planned`, `in_progress`, `blocked`, `done`, `deferred`. The epic's
`Status` field is authoritative: keep no second list of active epics and do not
mirror issue tracker state.

## Stop conditions

Get a decision when docs conflict with each other or with the code, a request
contradicts MVP scope, or a major doc would be deleted or rewritten.
