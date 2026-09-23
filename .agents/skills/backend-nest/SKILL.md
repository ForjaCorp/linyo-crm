---
name: backend-nest
description: Use when changing NestJS API or worker implementation, including modules, authorization, REST or WebSocket endpoints, jobs, or domain services.
---

# Backend NestJS

Use this skill for backend implementation decisions. Product rules, data-model details, integration contracts and test policy each have a canonical source; load only the references that match the task.

## Route to the relevant source

Read AGENTS.md and docs/engineering/01-architecture.md before changing backend structure. Read docs/engineering/04-agent-guidelines.md when the agent workflow is relevant.

- Product behavior or MVP scope: load .agents/skills/crm-business-rules/SKILL.md and the matching product document.
- Persistence or migrations: load .agents/skills/database-prisma/SKILL.md.
- WhatsApp or webhook contracts: load the matching integration skill.
- Test design or quality tooling: load .agents/skills/testing-quality/SKILL.md.

For routine implementation under an existing rule, use the backend guidance here and consult only the rule or integration contract affected.

## Implementation flow

1. Inspect the owning API or worker module, its callers, service boundaries and existing tests.
2. Keep controllers at the transport boundary: validate inputs, call a use case and shape the response.
3. Put domain behavior in services or explicit use cases. Share that behavior between API and worker instead of maintaining parallel implementations.
4. Route external input through DTO validation and normalization before domain work.
5. Emit domain events after the state change succeeds; use them to coordinate timeline, webhook and realtime effects.

The API owns request/response behavior and may enqueue asynchronous work. Workers own retryable or slow work. Every job must carry enough authorized workspace context to process its records safely.

## Backend boundaries

Resolve an authorized workspace before accessing tenant data. Follow .agents/rules/02-security.md for the complete authorization and environment policy.

Keep provider-specific calls inside their integration module. WhatsApp traffic goes through the provider abstraction; webhook deliveries and imports run through the queue/worker boundary.

Authenticate WebSocket connections and authorize workspace membership before joining rooms. Keep important screens usable when realtime delivery is unavailable.

Return stable, user-safe errors for expected failures. Keep secrets, credentials, raw auth headers and production stack traces out of responses and logs.

## Completion

Before handoff, confirm that the change follows the existing module boundary, does not duplicate API/worker behavior, updates the canonical product or engineering doc when a rule changed, and has the relevant validation recorded. For test selection and reporting, follow testing-quality.
