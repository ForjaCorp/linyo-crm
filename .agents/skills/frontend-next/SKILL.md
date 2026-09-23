---
name: frontend-next
description: Use when implementing or changing the Linyo Next.js frontend, including routes, UI flows, forms, data fetching, dashboard, inbox, pipeline, settings or documentation UI.
---

# Frontend Next.js

This skill owns frontend implementation and UX behavior. Product rules and end-to-end flows stay in the canonical product docs.

## Before editing

1. Inspect the affected route, nearby components, shared UI primitives, tokens and data-fetching pattern.
2. Read the matching flow in docs/product/04-critical-flows.md when the change affects a user journey.
3. Load crm-business-rules when a product rule or MVP boundary is changing; load backend-nest when the API contract or server behavior is part of the task.
4. Load whatsapp-evolution or webhooks when changing those integration settings or status flows.

## Frontend contract

- Keep user-facing UI in PT-BR and code, APIs and event names in EN-US.
- Use the existing design tokens and components before adding a new visual pattern.
- Treat backend authorization and persisted state as authoritative. Frontend checks improve UX but do not grant access or prove that an action succeeded.
- Show useful summaries to sellers; keep provider payloads, attribution IDs and internal identifiers in admin or diagnostic surfaces.
- Show the selected workspace and make workspace-dependent actions unavailable until one is selected.

## Interaction and states

Use semantic controls with labels, keyboard operation and visible focus. Status and errors must not rely on color alone. Keep mobile and desktop layouts usable when content density or navigation changes.

Core interactions should have clear loading, empty, error, unauthorized and success states. Show WhatsApp disconnection and message failure explicitly; never display success for a failed send.

For feature-specific UX, follow the canonical flow rather than copying its business rules here:

- Inbox and WhatsApp: read the relevant critical flow and whatsapp-evolution.
- Lead creation, pipeline and imports: read the relevant critical flow and crm-business-rules.
- Webhook settings: read the webhook flow and webhooks.

## Validation

Use testing-quality to choose component, integration and browser validation. For a changed browser flow, verify its successful path and the relevant failure or empty state in the local app when the environment supports it. Use mocks for WhatsApp in automated browser tests.
