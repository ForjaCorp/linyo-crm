---
trigger: always_on
---

# Documentation Rules

These rules guide documentation work for Linyo CRM.

Before changing docs, read:

```txt
docs/INDEX.md
docs/engineering/04-agent-guidelines.md
```

---

## 1. Documentation is part of the product

Documentation is not optional.

When product behavior changes, update documentation in the same task.

When architecture changes, update engineering documentation in the same task.

When user behavior changes, update user documentation when `apps/docs` exists.

---

## 2. Language convention

Use PT-BR for:

```txt
docs/product/*
docs/backlog/*
apps/docs/*
marketing docs
business rules
user-facing docs
support docs
```

Use EN-US for:

```txt
AGENTS.md
.agents/*
docs/engineering/*
code
API contracts
database fields
event names
commit messages
branch names
```

Do not mix languages in the same paragraph unless referring to code or technical names.

Correct:

```txt
O campo `workspace_id` é obrigatório em dados de tenant.
```

Incorrect:

```txt
O workspace must be valid para salvar contato.
```

---

## 3. Documentation structure

Internal docs:

```txt
docs/
  INDEX.md
  product/
  engineering/
  backlog/
```

User docs:

```txt
apps/docs/
```

Agent docs:

```txt
AGENTS.md
.agents/
```

Do not move docs without updating `docs/INDEX.md`.

---

## 4. Source of truth

Use these docs as source of truth:

```txt
Product rules -> docs/product/02-business-rules.md
Data model -> docs/product/03-data-model.md
Critical flows -> docs/product/04-critical-flows.md
Post-MVP roadmap -> docs/product/05-roadmap-post-mvp.md
Architecture -> docs/engineering/01-architecture.md
Environments -> docs/engineering/02-environments.md
MCPs -> docs/engineering/03-mcp-setup.md
Agent behavior -> docs/engineering/04-agent-guidelines.md
Versioning -> docs/engineering/05-versioning-and-releases.md
Backlog -> docs/backlog/
Work tracking -> docs/engineering/06-work-management.md
```

---

## 5. Do not duplicate long docs

Agent files should be short and directive.

Do not copy entire product docs into:

```txt
AGENTS.md
.agents/rules
.agents/skills
.agents/workflows
```

Instead, reference the relevant docs.

Reason:

```txt
avoid context overload
reduce drift
make docs easier to maintain
```

---

## 6. Updating docs

Update docs when changing:

```txt
business behavior
data model
critical flows
API contracts
webhook contracts
architecture
environment setup
MCP usage
release process
security rules
user-facing behavior
```

Examples:

```txt
Changed contact deduplication -> update business rules and data model.
Changed webhook payload -> update webhook docs and versioning notes.
Changed worker architecture -> update architecture docs.
Changed MCP policy -> update MCP setup docs.
```

---

## 7. Backlog updates

Backlog files live in:

```txt
docs/backlog/
```

Use exactly one status vocabulary in epic headers and task tables:

```txt
planned
in_progress
blocked
done
deferred
```

The `Status` field in the relevant epic is authoritative. Do not maintain a
second "active epic" list in indexes, READMEs, skills or workflows.

When Linear is used, follow `docs/engineering/06-work-management.md`. Agent
rules and workflows may link to that document, but must not mirror live Linear
projects, assignments or delivery state.

Update backlog when:

```txt
a task is added
a task is completed
a task is deferred
scope changes
implementation method changes
dependency is discovered
```

Backlog should describe:

```txt
what to do
how to do it
acceptance criteria
risks/cautions
```

---

## 8. User documentation

User documentation will live in:

```txt
apps/docs/
```

Language:

```txt
PT-BR
```

Target audiences:

```txt
vendedores
gerentes
admins
usuários técnicos
```

User docs should explain:

```txt
how to use features
limitations
best practices
troubleshooting
common errors
webhook setup
WhatsApp QR limitations
```

Avoid exposing unnecessary internal architecture in user docs.

---

## 9. Technical documentation style

Engineering docs should be:

```txt
clear
direct
decision-oriented
easy for agents to follow
linked to source of truth
```

Use examples.

Prefer concise sections over long vague explanations.

---

## 10. Product documentation style

Product docs should be:

```txt
PT-BR
clear
business-readable
specific
decision-oriented
```

Avoid excessive technical jargon unless needed.

Technical names may remain in EN-US.

Example:

```txt
O `lead_event` preserva a entrada ou reentrada de um lead.
```

---

## 11. Documentation consistency

When adding a new document:

1. Add it to the correct folder.
2. Update `docs/INDEX.md`.
3. Reference it from relevant agent files if needed.
4. Use the correct language convention.
5. Keep file names stable.

---

## 12. Stop conditions

Stop and ask for a decision if:

```txt
docs conflict with implementation
two docs disagree
a requested feature contradicts MVP scope
a change would make docs misleading
language convention is unclear
the agent needs to delete or rewrite major docs
```
