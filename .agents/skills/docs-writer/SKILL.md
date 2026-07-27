---
name: docs-writer
description: Use when creating or changing internal docs, product docs, engineering docs, backlog docs, user documentation, agent rules, agent skills, workflows or docs portal content.
---

# Docs Writer Skill

This skill guides documentation work for Linyo CRM.

Before using this skill, read:

```txt
AGENTS.md
docs/INDEX.md
docs/engineering/04-agent-guidelines.md
.agents/rules/04-documentation.md
```

---

## 1. Documentation philosophy

Documentation is part of the product.

Docs should help:

```txt
humans make decisions
agents implement safely
users learn the product
support answer questions
marketing understand positioning
```

Do not treat docs as secondary.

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

Do not mix languages in the same paragraph unless referencing code or technical terms.

Correct:

```txt
O campo `workspace_id` é obrigatório em dados de tenant.
```

Incorrect:

```txt
O workspace must be valid para salvar contato.
```

---

## 3. Internal documentation structure

Internal docs live in:

```txt
docs/
```

Structure:

```txt
docs/
  INDEX.md
  product/
  engineering/
  backlog/
```

Product docs:

```txt
docs/product/01-commercial-summary.md
docs/product/02-business-rules.md
docs/product/03-data-model.md
docs/product/04-critical-flows.md
docs/product/05-roadmap-post-mvp.md
```

Engineering docs:

```txt
docs/engineering/01-architecture.md
docs/engineering/02-environments.md
docs/engineering/03-mcp-setup.md
docs/engineering/04-agent-guidelines.md
docs/engineering/05-versioning-and-releases.md
```

Backlog docs:

```txt
docs/backlog/README.md
docs/backlog/EPIC-00-foundation.md
```

---

## 4. User documentation structure

User docs will live in:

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

User docs should include:

```txt
primeiros passos
conectar WhatsApp
reconectar WhatsApp
criar lead manual
importar planilha
usar inbox
usar funil
configurar webhook de entrada
configurar webhook de saída
limitações do WhatsApp QR
boas práticas
erros comuns
```

---

## 5. Agent documentation structure

Agent docs live in:

```txt
AGENTS.md
.agents/
```

Structure:

```txt
.agents/
  rules/
  skills/
  workflows/
  hooks.json
```

Rules:

* `AGENTS.md` should stay short.
* `.agents/rules` should be short and always relevant.
* `.agents/skills` should be task-specific.
* `.agents/workflows` should be step-by-step.
* Do not copy all product docs into agent files.
* Link to source docs instead.

---

## 6. Source of truth

Use the correct source of truth:

```txt
Product behavior -> docs/product/02-business-rules.md
Data model -> docs/product/03-data-model.md
Critical flows -> docs/product/04-critical-flows.md
Post-MVP scope -> docs/product/05-roadmap-post-mvp.md
Architecture -> docs/engineering/01-architecture.md
Environments -> docs/engineering/02-environments.md
MCP setup -> docs/engineering/03-mcp-setup.md
Agent behavior -> docs/engineering/04-agent-guidelines.md
Versioning -> docs/engineering/05-versioning-and-releases.md
Backlog -> docs/backlog/
Work tracking -> docs/engineering/06-work-management.md
```

---

## 7. When to update docs

Update docs when changing:

```txt
business behavior
data model
critical flows
architecture
environment setup
MCP policy
versioning/release process
API or webhook contracts
user-facing behavior
agent behavior
backlog scope
```

Do not let implementation drift from docs.

---

## 8. Writing style

Good docs are:

```txt
clear
direct
specific
decision-oriented
easy to scan
easy for agents to follow
```

Avoid:

```txt
vague principles without decisions
long duplicated sections
unsupported promises
hidden assumptions
mixing MVP and post-MVP scope
```

---

## 9. Product docs style

Product docs should be readable by product, marketing and leadership.

Use PT-BR.

Technical terms may remain in EN-US when they are part of implementation language.

Example:

```txt
O `lead_event` preserva a entrada ou reentrada de um lead.
```

Use concrete examples.

---

## 10. Engineering docs style

Engineering docs should be readable by developers and agents.

Use EN-US.

Include:

```txt
approved decisions
rules
expected structure
examples
forbidden patterns
references to related docs
```

---

## 11. Backlog docs style

Backlog content should be in PT-BR.

Each task should include:

```txt
Objetivo
Método de implementação
Arquivos/pastas impactados
Passos principais
Critério de aceite
Riscos/cuidados
```

Backlog should explain not only what to do, but how to do it safely.

Use only these statuses in epic headers and task tables:

```txt
planned
in_progress
blocked
done
deferred
```

The status in the relevant epic is authoritative. Do not duplicate an active
epic or a delivery-status summary in agent files.

---

## 12. User docs style

User docs should be PT-BR, practical and support-oriented.

Good user docs:

```txt
explain what the feature does
show when to use it
give step-by-step instructions
show common errors
explain limitations honestly
link to related pages
```

Avoid:

```txt
internal architecture details
developer-only language
overpromising
hiding WhatsApp QR limitations
```

---

## 13. Updating `docs/INDEX.md`

When adding a new document, update:

```txt
docs/INDEX.md
```

unless the new document is intentionally temporary or already covered by a directory index.

---

## 14. Updating agent docs

When changing agent rules, skills or workflows:

```txt
check for overlap
avoid duplication
keep files short
link to source docs
preserve context efficiency
```

Agent docs should improve agent behavior, not overload context.

---

## 15. Documentation review checklist

Before finishing a docs task, check:

```txt
Is the language correct for the folder?
Is the doc in the right location?
Does docs/INDEX.md need updating?
Does this duplicate another doc?
Does this conflict with product rules?
Does this introduce post-MVP scope as MVP?
Does this expose secrets or sensitive strategy?
Does this help humans and agents?
```

---

## 16. Stop conditions

Stop and ask for a decision if:

```txt
docs conflict with each other
docs conflict with implementation
a requested doc changes product scope
a requested doc exposes sensitive information
language convention is unclear
a large rewrite would change decisions
you are unsure whether content is MVP or post-MVP
```

---

## 17. Final response for docs tasks

When finishing docs work, report:

```txt
Done:
- ...

Files changed:
- ...

Docs updated:
- ...

Notes / risks:
- ...
```

If docs were not updated despite behavior change, explain why.
