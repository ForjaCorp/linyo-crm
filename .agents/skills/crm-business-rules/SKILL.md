---
name: crm-business-rules
description: Use when deciding or changing Linyo CRM product behavior, MVP scope, or rules spanning contacts, leads, deals, conversations or integrations.
---

# CRM Business Rules

Use this skill to route product decisions to their canonical source. It is not a second copy of the business-rules document.

## Read by branch

- Current product rule or MVP scope: docs/product/02-business-rules.md.
- End-to-end user or integration flow: docs/product/04-critical-flows.md.
- Data shape, ownership or constraint: docs/product/03-data-model.md.
- Post-MVP boundary: docs/product/05-roadmap-post-mvp.md.

Read only the branches affected by the task. For implementation details, load the relevant backend, frontend, database, WhatsApp or webhook skill.

## Resolve a product change

1. Find the current rule and the flow it affects before proposing implementation.
2. Trace which entities and surfaces change; keep product decisions in the product docs and technical steps in the layer-specific skill.
3. When a request conflicts with a canonical rule, identify the conflict and follow the explicit user decision only after the intended behavior is clear. Update the canonical source in the same task when the decision changes.
4. Keep MVP scope explicit. Treat an absent feature as out of scope only when the roadmap or product docs say so.

## Cross-flow checks

For any change that crosses CRM boundaries, verify workspace isolation, the distinction between contact, lead event, deal and conversation, preservation of source history, and visible outcomes for asynchronous failures. Use the canonical docs for the exact rules and acceptance criteria.

## Completion

The task is ready when the intended behavior is unambiguous, affected canonical docs are updated, and each implementation layer has a clear owner. Record any unresolved product decision instead of encoding an assumption.
