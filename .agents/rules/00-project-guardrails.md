---
trigger: always_on
---

# Project Guardrails

## Product scope

Linyo is a simple CRM for teams that sell through WhatsApp. Scope comes from the
owning backlog epic and `docs/product/`. Outside the MVP, built only on explicit
request: official WhatsApp API, omnichannel, mass campaigns, advanced chatbot,
visual automation builder, Meta Conversions API, mobile app, enterprise
permissions, advanced BI.

## Workspace isolation

Every tenant-owned record stores `workspace_id`, and every read, write and delete
of tenant data is scoped by it. Data from one workspace is never visible in
another.

## WhatsApp provider boundary

Every WhatsApp operation goes `WhatsappModule -> WhatsAppProvider ->
EvolutionWhatsAppProvider`. Evolution is an internal detail: its field names stay
out of CRM models and customers never see its name.

## Database

Every Prisma schema change ships with a new migration. Applied migrations are
never edited.

## Scope control

Prefer small, reviewable changes. Document the reason for new architecture,
dependencies or scope. If unsure, stop and ask.
