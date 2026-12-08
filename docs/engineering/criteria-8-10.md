# Acceptance review: GitHub issues #8–#10

This review checks the acceptance criteria represented by the owning backlog
epics and product rules against the current implementation. “Needs owner” means
the code path exists but requires an owner-controlled runtime or real-account
check. It does not imply a production check was run.

## Issue #8 — WhatsApp reliability

| Criterion | Status | Evidence |
|---|---|---|
| Recover at most 100 recent provider messages, limited to the last 24 hours. | met | `WhatsappAccountsService.backfillRecentMessages` requests 100, applies the 24-hour cutoff, and reports fetched/processed counts. Covered in `whatsapp-accounts.service.spec.ts`. |
| Scope recovery to an authenticated account in the active workspace. | met | `POST /v1/whatsapp/accounts/:id/backfill` takes `ActiveWorkspace`; the service queries by account ID and workspace ID. Controller and service specs cover workspace context and foreign-account rejection. |
| Reuse inbound processing and provider message IDs for deduplication and inbound side effects. | met | Backfill parses each record and passes it to `WebhooksService.handleInboundMessage`; provider mapping and webhook service specs cover duplicate IDs and message effects. |
| Preserve outbound/fromMe, unread, and CRM side-effect rules during recovery. | met | The shared inbound handler applies the regular webhook semantics; `webhooks.service.spec.ts` covers `fromMe` as outbound and no unread increment. |
| Reset by removing/recreating the provider session while preserving the Linyo account; keep disconnect as logout. | met | Separate `reset` and `disconnect` endpoints call provider `resetInstance` and `disconnectInstance`. Service specs cover reset and logout behavior. |
| Keep provider operations behind the WhatsApp provider interface. | met | Reset and recent-message history are provider interface methods implemented by Evolution; provider specs cover these mappings. |
| Reconcile all accounts on a periodic schedule with workspace-scoped reads/writes and useful logs. | met | Worker reconciliation runs immediately and every 60 seconds, loops by workspace, scopes `updateMany`, and logs checked/updated totals and provider failures. Worker specs cover these cases. |
| Preserve valid connected/disconnected state when provider reports are transient or inconsistent. | met | Reconciliation preserves `CONNECTED` on `CONNECTING`/`DISCONNECTED` and does not promote `DISCONNECTED` from one `CONNECTED` response. Covered by worker specs. |
| Validate QR reset/backfill against a real WhatsApp number and provider account. | needs owner | The issue comment says no real number was tested. This review uses fake provider tests; owner must run the connection, reset, and recovery flow with an authorized test number. |

## Issue #9 — Quick replies, tags, and conversation assignee

| Criterion | Status | Evidence |
|---|---|---|
| Store quick replies per workspace; allow sellers to list/use them and admins/managers to create/remove them. | met | Conversation service queries and soft deletes by workspace; controller role guards and service/controller specs cover access. Inbox inserts a selected reply into the composer. |
| Create and apply contact tags within the active workspace. | fixed | Inbox already listed/applied workspace tags, and spreadsheet import could create tags. Added admin-only `POST /v1/contacts/tags`, duplicate/name validation and an Inbox create form. Service/controller specs cover creation, duplicate, invalid name, and workspace context. |
| Restrict tag creation to admins, while keeping contact-tag updates workspace-scoped. | met | Tag creation has an ADMIN route guard. Tag listing and assignment scope both contact and tag queries to active workspace; contacts service specs reject cross-workspace tag IDs. |
| Allow sellers to assume unassigned conversations; allow admins/managers to assign, transfer, or clear an assignee. | met | `assignConversation` validates seller self-claim and active same-workspace members for managers/admins. Specs cover unauthorized assignment and invalid membership. |
| Automatically assign an unassigned conversation to the seller who replies. | fixed | The outbound controller now calls the existing assignment use case before creating/enqueuing a seller's reply. `messages.controller.spec.ts` verifies the seller is assigned to the conversation. |
| Keep conversation visibility and assignee data isolated by workspace and role. | met | Conversation list/access predicates scope by workspace and seller assignment; service tests cover seller visibility and cross-workspace access. |

## Issue #10 — Outgoing webhooks

| Criterion | Status | Evidence |
|---|---|---|
| Configure, activate/deactivate, and inspect outgoing webhook deliveries within a workspace, with admin/manager authorization. | met | Versioned controller routes are guarded by workspace and role; service queries scope webhook and deliveries. Controller/service specs cover CRUD, authorization, and isolation. |
| Emit supported domain events asynchronously, so an external failure does not block the user action. | met | Worker dispatches timeline events into persisted deliveries and BullMQ jobs. Queue/processor specs cover dispatch and delivery processing. |
| Include the versioned event envelope and sign the exact JSON body with HMAC-SHA256. | met | Worker payload includes event, API/event versions, timestamp and workspace; secure delivery sets `x-linyo-signature`. Specs verify payload and signature. |
| Retry failures four times with backoff and persist attempt and failure details. | met | Queue config uses four attempts and three configured delays; processor writes an attempt record and final/retry state. Worker specs cover non-2xx, network failure, and retry exhaustion. |
| Block unsafe destinations and validate every redirect before connecting. | met | Delivery requires HTTPS/public addresses, rejects private DNS answers, pins the checked address, and validates redirects. Network specs cover mixed DNS and redirected private targets. |
| Encrypt destination signing secrets at rest and reveal the generated secret only on creation. | met | API encrypts with AES-256-GCM; list/update responses omit it, and create returns the plain secret once. Tests cover encryption/decryption and safe response shape. |
| Pass the same stable `WEBHOOK_SIGNING_SECRET` (at least 32 bytes) into API and Worker runtime. | fixed | `docker-compose.coolify.yml` now requires the variable for both services; runtime docs define its shared/stable use. |
| Set the same actual signing secret in the target runtime. | needs owner | The owner must provide/configure the value in the target runtime. No secrets or production systems were accessed. |

## Checks and scope

The code changes in this review are limited to the missing direct tag-creation
flow, the automatic conversation assignment, the Worker runtime variable, their
tests, and documentation. Validation passed: `pnpm check`, `pnpm typecheck`, and
`pnpm test` (53 API test files / 416 tests, 11 worker files / 73 tests, and 1
provider file / 16 tests). `pnpm test:e2e` was not run. No real WhatsApp number,
external customer endpoint, runtime secret, production system, issue state, or
remote branch was used or changed.
