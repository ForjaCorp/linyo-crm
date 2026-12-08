---
name: whatsapp-evolution
description: Use when implementing or changing WhatsApp QR connection or status, the Evolution integration or WhatsAppProvider, inbound or outbound messages, media or provider payload mapping.
---

# WhatsApp Evolution

Read `docs/product/02-business-rules.md` and `04-critical-flows.md`. Persistence
changes also load `database-prisma`. Statuses and fields come from
`packages/database/prisma/schema.prisma`.

Customer-facing name: "Conectar WhatsApp por QR Code". Keep provider payloads
inside the provider and normalise them, so an official-API provider can fit
later.

## Connection

QR codes are short-lived: do not persist them. A disconnection is recorded on the
account, written to the timeline, pushed to the UI and tells the user to scan the
QR code again.

## Outbound

The API validates workspace, permission, conversation access, contact opt-out and
a connected account, stores the message as pending and enqueues it. The worker
sends through the provider and marks sent or failed. A failure is visible to the
user with a clear reason; never report success the provider did not confirm.

## Inbound

- Unknown contact: create it, named by push name or phone, with a
  `whatsapp_first_message` lead event.
- Known contact: update last interaction only. A weak push name never replaces a
  good name, and replying on WhatsApp never replaces the commercial source.
- One conversation per workspace, contact and WhatsApp account; a new message
  reopens a resolved or archived one.
- One open deal per contact: link the existing deal, create only if none.
- Media goes to R2 through a queue when slow.
- Preserve Click-to-WhatsApp ad metadata when present. The MVP may show the
  probable origin; it sends nothing to Meta.

## Done when

Payload mapping, status mapping, disconnected send and the inbound rules touched
are covered with a faked Evolution, and product docs match.

## Stop conditions

Get a decision before: calling Evolution outside the provider, exposing it
publicly, using a production number locally, promising recovery of messages
missed while disconnected, mass messaging or the official API.
