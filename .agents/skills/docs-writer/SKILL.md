---
name: docs-writer
description: Use when creating or changing Linyo product, engineering, backlog, user or agent documentation.
---

# Docs Writer

Use this skill to make the smallest clear documentation change while keeping one authoritative source for each rule.

## Read and route

Before writing, read AGENTS.md, docs/INDEX.md, docs/engineering/04-agent-guidelines.md and .agents/rules/04-documentation.md.

Use docs/INDEX.md to locate the current canonical document. Common routes:

- Product behavior: docs/product/02-business-rules.md.
- Data model: docs/product/03-data-model.md.
- Critical user or integration flow: docs/product/04-critical-flows.md.
- Architecture: docs/engineering/01-architecture.md.
- Environments or MCP policy: docs/engineering/02-environments.md or 03-mcp-setup.md.
- Release and versioning: docs/engineering/05-versioning-and-releases.md.
- Backlog and work tracking: the owning epic in docs/backlog/ or docs/engineering/06-work-management.md.

Read only the sources that govern the requested change. When another doc owns the rule, link to it instead of copying its contents.

## Write for the audience

- Product, business, backlog and user-facing docs use PT-BR.
- AGENTS.md, .agents/, engineering docs, code and API contracts use EN-US.
- Product docs state decisions and user-visible behavior in concrete language.
- Engineering docs state current contracts, rationale and operating steps.
- User docs explain prerequisites, steps, errors and limitations.
- Backlog tasks state objective, implementation method, affected files, steps, acceptance criteria and risks.
- Agent rules and skills stay task-specific. Their descriptions say when to load them; their bodies give the relevant procedure and completion criteria.

Do not copy whole source documents into agent files or preserve a directory inventory that docs/INDEX.md already owns.

## Review and finish

Before handoff:

1. Check that the change agrees with the canonical source and does not create a second version of the same rule.
2. Confirm paths, commands and links against the current repository.
3. Update docs/INDEX.md when adding a document, unless an existing directory index already covers it.
4. Keep historical notes only when they preserve a durable decision or operational evidence.

Stop for a human decision when documents conflict, the request changes product scope, or the intended audience or language is unclear. Report files changed, checks run and any unresolved conflict.
