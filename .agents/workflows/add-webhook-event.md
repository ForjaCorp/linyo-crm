---
description: Add or change a webhook event, payload, signature or retry behaviour
---

# Add Webhook Event

Load `.agents/skills/webhooks/SKILL.md`; it owns the contract.

1. State direction, new or changed event, who consumes it, and whether it is
   breaking. Breaking needs approval before code.
2. Write the failing test, then implement through the domain event.
3. Update product docs, versioning notes and `apps/docs`.
4. Run the checks. Report using the completion report in `.agents/rules/03-quality.md`, plus payload and version impact.
