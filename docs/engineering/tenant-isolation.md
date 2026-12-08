# API and worker tenant isolation

This document records the API endpoint and worker processor review for issue #7.
It describes the code-level protections and the tests that exercise them.
Production systems were not accessed.

## API endpoints

All workspace-scoped `/v1` routes use `SupabaseAuthGuard`, `WorkspaceGuard` and
`RolesGuard` at controller level. The workspace comes from the validated
`x-workspace-id` membership and services scope tenant records by that workspace.
The routes below note the role or resource-level rule where it differs.

| Endpoint | Protection | Proving test |
| --- | --- | --- |
| `GET /`, `GET /healthz` | Public liveness/readiness only; no tenant data. | `apps/api/src/app.controller.spec.ts` |
| `GET /auth/me` | Supabase identity required; returns the authenticated internal user. | `apps/api/src/auth/auth.service.spec.ts`, `apps/api/src/auth/jwt.strategy.spec.ts` |
| `GET /workspaces`, `POST /workspaces` | Supabase identity required; reads/creates workspace membership for the current user. | `apps/api/src/workspaces/workspaces.service.spec.ts` |
| `GET /workspaces/members`, `POST /workspaces/members/invites`, `PATCH /workspaces/members/:memberId/role`, `DELETE /workspaces/members/:memberId` | Supabase identity, active workspace membership and `ADMIN`; member mutations resolve the member inside that workspace. | `apps/api/src/workspaces/members.controller.spec.ts`, `apps/api/src/workspaces/members.service.spec.ts`, `apps/api/src/workspaces/workspace.guard.spec.ts`, `apps/api/src/auth/roles.guard.spec.ts` |
| `POST /workspaces/invitations/accept` | Authenticated user plus single-use invitation token and matching email; token selects its workspace. | `apps/api/src/workspaces/members.service.spec.ts` |
| `GET /v1/contacts`, `GET /v1/contacts/:id`, `GET /v1/contacts/:id/tags`, `PUT /v1/contacts/:id/tags`, `POST /v1/contacts/:sourceId/merge` | Workspace-scoped; sellers are limited to owned contacts for reads, tag changes and merge is restricted to `ADMIN`/`MANAGER`. | `apps/api/src/contacts/contacts.controller.spec.ts`, `apps/api/src/contacts/contacts.service.spec.ts` |
| `POST /v1/leads/manual` | Workspace membership and all MVP roles; created records receive the authorized workspace and actor context. | `apps/api/src/leads/leads.service.spec.ts` |
| `GET /v1/deals`, `GET /v1/deals/:id`, `PATCH /v1/deals/:id/stage`, `PATCH /v1/deals/:id/discard` | Workspace-scoped; sellers can read/change only owned opportunities and referenced stages/reasons are workspace-scoped. | `apps/api/src/deals/deals.controller.spec.ts`, `apps/api/src/deals/deals.service.spec.ts` |
| `GET /v1/pipelines/default/board` | Workspace-scoped pipeline and stages; sellers receive only their own deals. | `apps/api/src/pipelines/pipelines.controller.spec.ts`, `apps/api/src/pipelines/pipelines.service.spec.ts` |
| `GET /v1/conversations`, `PATCH /v1/conversations/:id/read`, `PATCH /v1/conversations/:id/assign`, `PATCH /v1/conversations/:id/status`, `POST /v1/conversations/:id/qualify`, `POST /v1/conversations/start` | Workspace-scoped; sellers see assigned or unassigned conversations, may claim unassigned conversations, and can start conversations only for their own contacts. | `apps/api/src/conversations/conversations.controller.spec.ts`, `apps/api/src/conversations/conversations.service.spec.ts` |
| `GET /v1/conversations/quick-replies`, `POST /v1/conversations/quick-replies`, `DELETE /v1/conversations/quick-replies/:id` | Workspace-scoped; write routes require `ADMIN` or `MANAGER`. | `apps/api/src/conversations/conversations.controller.spec.ts`, `apps/api/src/conversations/conversations.service.spec.ts` |
| `GET /v1/conversations/:conversationId/messages`, `POST /v1/conversations/:conversationId/messages` | Workspace-scoped and conversation access checked, including seller assignment/unassigned visibility. | `apps/api/src/messages/messages.controller.spec.ts`, `apps/api/src/messages/messages.service.spec.ts` |
| `GET /v1/whatsapp/accounts`, `POST /v1/whatsapp/accounts`, `GET /v1/whatsapp/accounts/:id/status`, `GET /v1/whatsapp/accounts/:id/qr-code`, `POST /v1/whatsapp/accounts/:id/disconnect`, `POST /v1/whatsapp/accounts/:id/reset`, `POST /v1/whatsapp/accounts/:id/backfill` | Workspace-scoped and limited to `ADMIN`/`MANAGER`; account lookups include workspace ID. | `apps/api/src/whatsapp/whatsapp-accounts.controller.spec.ts`, `apps/api/src/whatsapp/whatsapp-accounts.service.spec.ts` |
| `POST /v1/webhooks/evolution` | Shared secret required; provider instance resolves to its stored WhatsApp account and workspace. | `apps/api/src/whatsapp/webhooks.controller.spec.ts`, `apps/api/src/whatsapp/webhooks.service.spec.ts` |
| `GET /v1/integrations/incoming-webhooks`, `POST /v1/integrations/incoming-webhooks`, `GET /v1/integrations/incoming-webhooks/:id`, `PATCH /v1/integrations/incoming-webhooks/:id`, `DELETE /v1/integrations/incoming-webhooks/:id`, `GET /v1/integrations/incoming-webhooks/:id/events`, `GET /v1/integrations/incoming-webhooks/events/:eventId` | Workspace-scoped and limited to `ADMIN`/`MANAGER`; webhook and event lookups include workspace ID. | `apps/api/src/integrations/incoming-webhooks/incoming-webhooks.controller.spec.ts`, `apps/api/src/integrations/incoming-webhooks/incoming-webhooks.service.spec.ts` |
| `POST /v1/webhooks/incoming/:token` | Public integration endpoint; opaque token is resolved against its stored hash and determines the target workspace. | `apps/api/src/integrations/incoming-webhooks/incoming-webhooks-public.controller.spec.ts`, `apps/api/src/integrations/incoming-webhooks/incoming-webhooks.service.spec.ts` |
| `GET /v1/integrations/outgoing-webhooks`, `POST /v1/integrations/outgoing-webhooks`, `PATCH /v1/integrations/outgoing-webhooks/:id`, `DELETE /v1/integrations/outgoing-webhooks/:id`, `GET /v1/integrations/outgoing-webhooks/:id/deliveries`, `GET /v1/integrations/outgoing-webhooks/deliveries`, `GET /v1/integrations/outgoing-webhooks/deliveries/:deliveryId` | Workspace-scoped and limited to `ADMIN`/`MANAGER`; configuration, delivery and attempt reads are scoped to the active workspace. | `apps/api/src/integrations/outgoing-webhooks/outgoing-webhooks.controller.spec.ts`, `apps/api/src/integrations/outgoing-webhooks/outgoing-webhooks.service.spec.ts` |
| `POST /v1/imports/upload`, `GET /v1/imports`, `GET /v1/imports/:id/errors.csv`, `GET /v1/imports/:id`, `PATCH /v1/imports/:id/mapping`, `POST /v1/imports/:id/confirm` | Workspace-scoped and `ADMIN` only; job and row queries include workspace ID. | `apps/api/src/imports/imports.controller.spec.ts`, `apps/api/src/imports/imports.service.spec.ts` |
| `GET /v1/members`, `GET /v1/timeline`, `GET /v1/tasks`, `POST /v1/notes`, `PATCH /v1/notes/:id`, `DELETE /v1/notes/:id`, `POST /v1/tasks`, `PATCH /v1/tasks/:id`, `DELETE /v1/tasks/:id` | Workspace-scoped; seller task visibility and mutations are assignment-limited, and linked contacts/deals/conversations are checked in workspace and seller context. | `apps/api/src/tasks-notes/tasks-notes.controller.spec.ts`, `apps/api/src/tasks-notes/tasks-notes.service.spec.ts` |
| `GET /v1/dashboard/reports` | Workspace-scoped; only `ADMIN` and `MANAGER` may view reports. | `apps/api/src/dashboard/dashboard.controller.spec.ts`, `apps/api/src/dashboard/dashboard.service.spec.ts` |
| `GET /v1/search` | Workspace-scoped; sellers receive owned contacts/deals and assigned or unassigned conversations. | `apps/api/src/search/search.service.spec.ts`, `apps/api/src/auth/roles.guard.spec.ts` |
| `GET /v1/lost-reasons` | Workspace-scoped and available to all three MVP roles. | `apps/api/src/lost-reasons/lost-reasons.controller.spec.ts`, `apps/api/src/lost-reasons/lost-reasons.service.spec.ts` |
| `GET /v1/automations`, `GET /v1/automations/options`, `POST /v1/automations`, `PATCH /v1/automations/:id`, `DELETE /v1/automations/:id`, `GET /v1/automations/:id/executions` | Workspace-scoped and `ADMIN` only. | `apps/api/src/automations/automations.controller.spec.ts`, `apps/api/src/automations/automations.service.spec.ts` |

## Worker processors

Queue payloads carry workspace IDs. Processors use that ID in tenant record
lookups and writes; related records supplied by a job are checked against the
same workspace before they are used.

| Processor | Protection | Proving test |
| --- | --- | --- |
| WhatsApp outbound | Message lookup uses `(messageId, workspaceId)`; conversation and account must match the job workspace before sending. | `apps/worker/src/whatsapp-outbound.processor.spec.ts` |
| Incoming webhook events | Event lookup and claim use `(eventId, workspaceId)`; linked webhook must belong to that workspace; created contacts and lead events carry the job workspace. | `apps/worker/src/incoming-webhook-events.processor.spec.ts` |
| Imports | Job, rows, contacts, tags, deals, pipeline stages and progress updates are scoped to the queued workspace. | `apps/worker/src/imports.processor.spec.ts` |
| Outgoing webhook deliveries | Delivery lookup uses `(deliveryId, workspaceId)` and the linked webhook workspace must match before network delivery. | `apps/worker/src/outgoing-webhooks.processor.spec.ts` |
| Automations | Rules and action targets are workspace-scoped; contact, deal, stage, tag and assignee references are validated before writes. | `apps/worker/src/automations.processor.spec.ts` |
| WhatsApp status reconciliation | Enumerates accounts by workspace and updates by `(accountId, workspaceId)`. | `apps/worker/src/whatsapp-status-reconciliation.service.spec.ts` |

## Corrections made

- Contact tag routes now pass the authenticated user and workspace role to the
  service; seller queries include `ownerId` and reject contacts owned by others.
- Starting a conversation now applies the same seller contact ownership check
  before creating or queuing an outbound message.
- Dashboard reports now require `ADMIN` or `MANAGER`, matching the MVP role
  policy.
- Automation-created tasks now validate an optional deal against both the event
  workspace and contact. Incoming webhook event jobs reject a webhook from a
  different workspace.

Tests are unit-level authorization and scoping checks. They do not validate live
Supabase, Evolution, Redis, Postgres, or production configuration.
