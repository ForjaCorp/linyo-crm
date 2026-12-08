---
name: webhooks
description: Use when implementing or changing incoming or outgoing webhooks (payloads, events, logs, retries, signatures, versions) or integrations with Make, n8n or Zapier.
---

# Webhooks

Read `docs/product/02-business-rules.md` and `04-critical-flows.md`; for payload
versioning, `docs/engineering/05-versioning-and-releases.md`. Persistence changes
also load `database-prisma`. A documented contract may not be shipped yet: check
the owning backlog task.

## Incoming

`POST /v1/webhooks/incoming/{token}`. The token identifies webhook and workspace
without exposing the workspace ID.

The endpoint stays fast: authenticate, validate it is a JSON object, derive a
dedupe key, store the event, enqueue, return 202 with `accepted`, `eventId`,
`status`. A repeated delivery returns the existing event as `duplicate` and
applies nothing twice.

The worker applies the webhook's field mapping (which defines the required
business fields) and records the result or a safe error on the event. A webhook
is an ingestion method, not the commercial source: keep attribution fields
(`source_platform`, `source_channel`, `campaign_name`) as sent.

Errors tell the integrator how to fix the automation without exposing internals.
Mask sensitive payload and header values before showing them.

## Outgoing

Events: `OUTGOING_WEBHOOK_EVENTS` in
`apps/api/src/integrations/outgoing-webhooks/outgoing-webhooks.dto.ts`. Dispatch
comes from domain events in one place, asynchronously through the worker; a
failed delivery never blocks the user's action.

Every payload carries `event`, `api_version`, `event_version`, `occurred_at`,
`workspace_id`. Signing, retries and address safety live in
`apps/worker/src/secure-webhook-delivery.ts` (`x-linyo-signature`). Signing
secrets are never logged or shown again after creation.

Breaking: removing or renaming a field or event, changing a type or
authentication, making an optional field required. Adding optional fields or new
events is not. A change of meaning gets a new event name. When unsure, treat it
as breaking.

## Done when

Token rejection, payload validation, deduplication, delivery record, retry,
signature and failure log are covered where touched, against fake endpoints; and
product docs plus `apps/docs` match.

## Stop conditions

Get a decision before: an unversioned external endpoint, any breaking change,
synchronous delivery, or changing the retry policy or signature format.
