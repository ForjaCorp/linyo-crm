# Linyo CRM — Architecture

Status: `draft`  
Product: **Linyo**  
Repository: `linyo-crm`  
Scope: MVP

---

## 1. Purpose

This document describes the technical architecture for the Linyo CRM MVP.

It should guide:

- monorepo structure;
- app boundaries;
- backend modules;
- database usage;
- queues and workers;
- realtime communication;
- WhatsApp provider integration;
- storage;
- deployment;
- future scalability decisions.

Before changing the architecture, also check:

```txt
docs/product/02-business-rules.md
docs/product/03-data-model.md
docs/product/04-critical-flows.md
docs/engineering/02-environments.md
docs/engineering/05-versioning-and-releases.md
```

---

## 2. Architecture principles

### 2.1 Modular monolith first

The MVP should use a modular monolith approach.

This means:

```txt
one main backend application
clear internal modules
shared domain rules
single primary database
workers separated from request/response flow
```

Do not start with microservices.

Microservices would add operational complexity before the product is validated.

---

### 2.2 CRM core must not depend on Evolution

Evolution is a WhatsApp QR provider.

It is not the core of Linyo.

Correct dependency direction:

```txt
CRM Core
  -> WhatsAppProvider interface
    -> EvolutionWhatsAppProvider
```

Incorrect dependency direction:

```txt
Evolution payloads
  -> define CRM domain model
```

All WhatsApp operations must go through the provider layer.

---

### 2.3 Workspace isolation is mandatory

Every tenant-owned record must be scoped by `workspace_id`.

Examples:

```txt
contacts
deals
lead_events
conversations
messages
tasks
notes
tags
webhooks
imports
timeline_events
whatsapp_accounts
```

No API, query, job or websocket event should bypass workspace isolation.

---

### 2.4 Async where needed

The following operations should not block the main request longer than necessary:

```txt
message sending
outgoing webhook delivery
spreadsheet imports
media processing
retry logic
large file processing
```

Use queues and workers.

---

### 2.5 Realtime where it matters

The current MVP uses polling for inbox message status and WhatsApp connection
status. This keeps the delivered slice simple and operationally predictable.

WebSocket remains the planned realtime evolution for inbox and pipeline updates;
it is not a dependency of the current MVP slice.

Primary mechanism:

```txt
WebSocket
```

Fallback mechanism:

```txt
polling
```

---

### 2.6 Documentation is part of the product

When behavior changes, update docs.

Architecture, data model, flows, webhooks and user-facing docs should not drift away from the implementation.

---

## 3. Stack

Approved MVP stack:

```txt
Monorepo: pnpm + Turborepo
Frontend: Next.js
Backend API: NestJS
Worker: NestJS/Node + BullMQ
Docs app: Nextra
Database: Postgres
ORM: Prisma
Auth: Supabase Auth
Queue: Redis + BullMQ
Realtime: polling today; WebSocket planned with polling fallback
WhatsApp QR: Evolution API self-hosted
Storage: Cloudflare R2
Beta production deploy: VPS + Coolify (separate Web, API, and Worker Dockerfile apps)
Local/alternative deployment: Docker Compose
Reverse proxy: Coolify-managed Traefik in production
Quality: Biome + TypeScript + Vitest + Playwright
CI/CD: GitHub Actions
Releases: Conventional Commits + Release Please
```

---

## 4. High-level system diagram

```txt
User
  ↓
Next.js Web App
  ↓ HTTP/polling (WebSocket planned)
NestJS API
  ↓
Postgres

NestJS API
  ↓
Redis / BullMQ
  ↓
NestJS Worker

NestJS API / Worker
  ↓
WhatsAppProvider
  ↓
Evolution API
  ↓
WhatsApp QR

Evolution API
  ↓ webhook
NestJS API

NestJS API / Worker
  ↓
Cloudflare R2
```

---

## 5. Monorepo structure

Planned structure:

```txt
linyo-crm/
  apps/
    web/
    api/
    worker/
    docs/

  packages/
    database/
    shared/
    config/
    ui/

  infra/
    docker/
    nginx/
    scripts/

  docs/
    product/
    engineering/
    backlog/

  .agents/
    rules/
    skills/
    workflows/
    hooks.json

  .github/
    workflows/
```

---

## 6. Apps

## 6.1 `apps/web`

Frontend web app.

Technology:

```txt
Next.js
TypeScript
```

Responsibilities:

```txt
authentication UI
workspace selection
inbox
conversations
contacts
deals
pipeline
tasks
notes
tags
imports
webhook settings
WhatsApp settings
basic dashboard
admin settings
```

Rules:

- Do not put critical business rules only in the frontend.
- Always validate permissions on the backend.
- Frontend may optimize UX, but backend is the source of truth.
- Frontend should consume backend APIs, not access database directly.

---

## 6.2 `apps/api`

Main backend API.

Technology:

```txt
NestJS
TypeScript
Prisma
REST API (WebSocket Gateway planned)
```

Responsibilities:

```txt
REST API
authentication verification
workspace authorization
domain rules
webhook receivers
Evolution event receiver
polling-friendly endpoints
job creation
business events
timeline creation
outgoing webhook scheduling
```

Rules:

- API validates Supabase Auth tokens.
- API maps Supabase user identity to internal `users`.
- API enforces workspace membership and role permissions.
- API does not execute long-running work synchronously when a worker is appropriate.
- API does not call Evolution directly outside the WhatsApp provider layer.

---

## 6.3 `apps/worker`

Background worker.

Technology:

```txt
NestJS or Node
BullMQ
TypeScript
```

Responsibilities:

```txt
send WhatsApp messages
process outgoing webhook deliveries
process spreadsheet imports
process media
run retries
execute maintenance jobs
```

Rules:

- Worker must enforce workspace isolation.
- Worker must use the same domain services when possible.
- Worker should be idempotent when processing jobs.
- Jobs must be safe to retry.

---

## 6.4 `apps/docs`

User documentation portal.

Technology:

```txt
Nextra
Next.js
MDX
```

Responsibilities:

```txt
user documentation
admin guides
technical webhook guides
limitations and best practices
onboarding docs
```

Target audiences:

```txt
sellers
managers
admins
technical users
```

Language:

```txt
PT-BR
```

---

## 7. Packages

## 7.1 `packages/database`

Database package.

Responsibilities:

```txt
Prisma schema
Prisma migrations
Prisma client generation
seed scripts
database utilities
```

Rules:

- Prisma schema changes require migrations.
- Never edit migrations already applied to shared/prod environments.
- Update `docs/product/03-data-model.md` when changing the data model.

---

## 7.2 `packages/shared`

Shared types and utilities.

Responsibilities:

```txt
shared DTOs
shared enums
event names
validation helpers
phone normalization helpers
date helpers
webhook payload types
```

Rules:

- Keep this package framework-agnostic when possible.
- Do not put database access here.
- Do not put UI-only code here.

---

## 7.3 `packages/config`

Shared configuration package.

Responsibilities:

```txt
TypeScript configs
Biome config helpers if needed
test config helpers
shared environment validation patterns
```

---

## 7.4 `packages/ui`

Shared UI package.

Responsibilities:

```txt
shared components
design primitives
common UI patterns
```

Rules:

- Keep product-specific business logic out of generic UI components.
- Do not access API directly from low-level UI primitives.

---

## 8. Backend modules

The NestJS API is organized by domain modules. The list below includes both
implemented modules and planned MVP modules; consult the relevant epic before
assuming a module exists.

Initial modules:

```txt
AuthModule
WorkspacesModule
MembersModule
ContactsModule
LeadEventsModule
DealsModule
PipelinesModule
ConversationsModule
MessagesModule
WhatsappModule
WebhooksModule
ImportsModule
TasksModule
NotesModule
TagsModule
TimelineModule
FilesModule
ReportsModule
RealtimeModule
```

---

## 8.1 `AuthModule`

Responsibilities:

```txt
validate Supabase JWT
resolve internal user
create internal user record if needed
provide current user context
```

Supabase Auth answers:

```txt
Who is this user?
```

Linyo backend answers:

```txt
Which workspace can this user access?
What role does this user have?
What can this user do?
```

---

## 8.2 `WorkspacesModule`

Responsibilities:

```txt
create workspace
update workspace
select workspace
list user workspaces
workspace settings
```

---

## 8.3 `MembersModule`

Responsibilities:

```txt
workspace membership
roles
invites
member status
permission helpers
```

MVP roles:

```txt
admin
manager
seller
```

---

## 8.4 `ContactsModule`

Responsibilities:

```txt
contact CRUD
phone normalization
deduplication by workspace + phone
safe updates
owner assignment
source summary fields
```

Important rule:

```txt
phone is unique only inside workspace
```

---

## 8.5 `LeadEventsModule`

Responsibilities:

```txt
create lead_events
preserve source history
handle lead reentry
update contact source summary
connect lead_events to deals
```

Important rule:

```txt
ingestion_method != source_platform
```

---

## 8.6 `DealsModule`

Responsibilities:

```txt
deal CRUD
open deal rule
stage changes
won/lost flows
deal touchpoints
owner assignment
```

Important rule:

```txt
do not duplicate open deals for the same contact in the main pipeline
```

---

## 8.7 `PipelinesModule`

Responsibilities:

```txt
pipeline management
pipeline stages
default pipeline creation
stage ordering
won/lost stage handling
```

---

## 8.8 `ConversationsModule`

Responsibilities:

```txt
conversation creation
conversation reopening
conversation assignment
conversation status
unread count
conversation filters
```

---

## 8.9 `MessagesModule`

Responsibilities:

```txt
message persistence
message status
inbound message handling
outbound message creation
message failure handling
media association
```

Message sending should be queued.

---

## 8.10 `WhatsappModule`

Responsibilities:

```txt
WhatsApp account management
QR generation
connection status
provider abstraction
Evolution integration
webhook/event receiver from Evolution
```

Do not expose Evolution as a domain concept outside this module.

---

## 8.11 `WebhooksModule`

Responsibilities:

```txt
incoming webhook keys
incoming webhook logs
incoming lead processing
outgoing webhook configuration
outgoing webhook delivery scheduling
signature generation
delivery logs
retry metadata
```

Outgoing webhooks must be asynchronous.

---

## 8.12 `ImportsModule`

Responsibilities:

```txt
spreadsheet upload
import job creation
row validation
preview generation
background processing
import result reporting
```

Imports must not trigger mass messaging in the MVP.

---

## 8.13 `TimelineModule`

Responsibilities:

```txt
create timeline events
query timeline by contact/deal/conversation
standardize event titles and metadata
```

Timeline is mandatory in MVP.

---

## 8.14 `FilesModule`

Responsibilities:

```txt
upload file metadata
store files in R2
generate signed URLs
associate files with messages/imports
```

Note attachments currently keep files of up to 5 MB in Postgres because no
object storage service is configured. This is a temporary shortcut; migrate
those bytes to R2 when storage is available. Other binary files follow R2.

---

## 8.15 `RealtimeModule`

Responsibilities:

```txt
WebSocket authentication
workspace rooms
conversation rooms
user rooms
emit domain event updates
```

---

## 8.16 `SearchModule`

The API performs bounded Prisma queries for contacts, deals and conversations.
It receives the active workspace, user and role from the existing auth and
workspace guards and applies the same seller ownership and conversation
assignment rules as the corresponding list endpoints.

---

## 9. Database

Primary database:

```txt
Postgres
```

ORM:

```txt
Prisma
```

Database package:

```txt
packages/database
```

Rules:

- Use `workspace_id` on all tenant-owned records.
- Add indexes for workspace-scoped queries.
- Use migrations for every schema change.
- Prefer relational structure for core CRM data.
- JSONB can be used for flexible fields and raw payloads.
- Keep binary files in R2, except note attachments up to 5 MB while object
  storage is not configured; migrate those bytes to R2 when it is available.

---

## 10. Auth and authorization

Authentication provider:

```txt
Supabase Auth
```

Flow:

```txt
1. User signs in through Supabase Auth in the frontend.
2. Frontend receives Supabase access token.
3. Frontend sends token to NestJS API.
4. API validates token.
5. API resolves internal `users` record by `supabase_user_id`.
6. API validates `workspace_members`.
7. API enforces role-based permissions.
```

Internal tables still required:

```txt
users
workspaces
workspace_members
```

Rules:

- Supabase Auth handles identity and session.
- Linyo handles workspace membership and permissions.
- Never rely on frontend-only authorization.
- Never expose Supabase service role keys to frontend.

---

## 11. Realtime architecture

Current mechanism:

```txt
polling
```

Planned evolution:

```txt
WebSocket with polling fallback
```

### WebSocket rooms

Suggested rooms:

```txt
workspace:{workspace_id}
conversation:{conversation_id}
user:{user_id}
```

### Realtime events

Examples:

```txt
message.received
message.sent
message.status_updated
conversation.updated
conversation.assigned
deal.stage_changed
deal.won
deal.lost
whatsapp.status_changed
import.finished
webhook.delivery_failed
```

### Polling fallback endpoints

Examples:

```txt
GET /v1/conversations?updated_after=timestamp
GET /v1/conversations/:id/messages?after=timestamp
GET /v1/whatsapp-accounts/status
GET /v1/deals?updated_after=timestamp
```

Rules:

- Polling is the supported mechanism in the current MVP slice.
- WebSocket may improve UX in a future cycle, while polling remains the
  compatibility fallback.

---

## 12. Queue and workers

Queue system:

```txt
Redis + BullMQ
```

Initial queues:

```txt
message-send-queue
webhook-delivery-queue
import-processing-queue
media-processing-queue
maintenance-queue
```

---

## 12.1 `message-send-queue`

Purpose:

```txt
send outbound WhatsApp messages
```

Job input:

```txt
message_id
workspace_id
```

Worker process:

```txt
load message
validate workspace
validate status
validate WhatsApp account
send through WhatsAppProvider
update message status
emit domain event
emit realtime update
schedule webhook if needed
```

---

## 12.2 `webhook-delivery-queue`

Purpose:

```txt
deliver outgoing webhooks
```

Job input:

```txt
outgoing_webhook_delivery_id
workspace_id
```

Worker process:

```txt
load delivery
POST payload to configured URL
save status code
save response body
mark success or retrying/failed
schedule retry if needed
```

---

## 12.3 `import-processing-queue`

Purpose:

```txt
process spreadsheet imports
```

Job input:

```txt
import_job_id
workspace_id
```

Worker process:

```txt
load import job
load parsed rows scoped to workspace
validate each mapped row
create/update contacts
create lead_events
create deals/touchpoints
update row statuses
update counters
finish job
notify frontend
```

The API parses the upload for its preview and persists parsed rows before confirmation. Import workers receive both `import_job_id` and `workspace_id`; row and contact queries stay scoped to that workspace. Original CSV/XLSX files are not stored; parsed row data and outcomes remain in Postgres for progress and error reports.

---

## 12.4 `media-processing-queue`

Purpose:

```txt
process uploaded or received media
```

Possible tasks:

```txt
download media from provider
upload media to R2
extract metadata
create file record
link file to message
```

---

## 13. WhatsApp architecture

MVP provider:

```txt
Evolution API self-hosted
```

Abstraction:

```ts
interface WhatsAppProvider {
  getStatus(input: GetStatusInput): Promise<GetStatusResult>;
  getQrCode(input: GetQrCodeInput): Promise<GetQrCodeResult>;
  sendTextMessage(input: SendTextMessageInput): Promise<SendMessageResult>;
  sendMediaMessage(input: SendMediaMessageInput): Promise<SendMessageResult>;
  disconnect(input: DisconnectInput): Promise<void>;
}
```

Implementation:

```txt
EvolutionWhatsAppProvider
```

Future implementation:

```txt
MetaOfficialWhatsAppProvider
```

Rules:

- Only `WhatsappModule` can know provider-specific details.
- Store provider raw payload when useful for debug.
- Normalize provider events into Linyo domain events.
- Do not leak Evolution field names into core domain unless required.

---

## 14. Storage architecture

Storage provider:

```txt
Cloudflare R2
```

Use cases:

```txt
WhatsApp media
uploaded files
spreadsheet imports
future exports
avatars if needed
```

Suggested object paths:

```txt
workspaces/{workspace_id}/messages/{message_id}/file.ext
workspaces/{workspace_id}/imports/{import_job_id}/original.xlsx
workspaces/{workspace_id}/avatars/{contact_id}.jpg
```

Rules:

- Store file metadata in Postgres.
- Store binary files in R2.
- Prefer signed URLs for access.
- Do not use permanent public URLs for sensitive files by default.
- Use separate buckets/environments for dev and production.

---

## 15. Webhooks architecture

## 15.1 Incoming webhooks

Purpose:

```txt
external systems send leads to Linyo
```

Endpoint style:

```txt
POST /v1/incoming-webhooks/{token}/leads
```

Rules:

- Token identifies workspace/webhook key.
- Token should be stored hashed when possible.
- Every request creates a log.
- Valid payload creates `lead_event`.
- Invalid payload returns clear error.
- Incoming webhook processing must respect workspace isolation.

---

## 15.2 Outgoing webhooks

Purpose:

```txt
Linyo sends domain events to external systems
```

Rules:

- Outgoing webhook delivery is asynchronous.
- Failures do not block the main action.
- Every delivery attempt is logged.
- Payloads must include `api_version`.
- Use signing secret when configured.
- Retry basic failures.
- Persist one delivery per timeline event and destination; `source_event_id` makes worker recovery idempotent.
- Resolve DNS on every attempt and redirect, reject any non-public answer, and pin the validated IP for the TLS connection.

Suggested header:

```txt
X-Linyo-Signature
```

---

## 16. Domain events

Domain events are internal business events.

Examples:

```txt
contact.created
contact.updated
lead_event.created
deal.created
deal.stage_changed
deal.won
deal.lost
conversation.created
conversation.assigned
conversation.status_changed
message.received
message.sent
message.failed
webhook.received
webhook.sent
webhook.failed
whatsapp.connected
whatsapp.disconnected
import.completed
```

Domain events may trigger:

```txt
timeline events
outgoing webhooks
realtime events
dashboard updates
workspace-scoped automation rules and execution history
```

Rules:

- Domain events should represent business changes.
- Do not use provider-specific events directly as domain events.
- Normalize external events first.
- Automation actions run in the worker and do not emit automation trigger events.
- WhatsApp inbound messages marked `fromMe` never enter the automation queue.

---

## 17. API versioning

External or integration-facing APIs must be versioned from the beginning.

Use:

```txt
/v1
```

Examples:

```txt
POST /v1/incoming-webhooks/{token}/leads
GET  /v1/webhook-events
POST /v1/outgoing-webhooks/test
```

Internal frontend APIs can still use `/v1`, but anything used by customers, Make, n8n or external systems must never be unversioned.

---

## 18. Deployment architecture

Current beta production deployment:

```txt
VPS + Coolify
```

Coolify applications built from the root multi-stage Dockerfile:

```txt
linyo-web      -> Docker target web    -> public HTTPS, port 3000
linyo-api      -> Docker target api    -> public HTTPS, port 4000
linyo-worker   -> Docker target worker -> private background process, no port
```

Private dependencies are `linyo-postgres`, `linyo-redis`,
`linyo-evolution-postgres`, and the separate Coolify Service `linyo-evolution`.
Supabase Auth remains external. All resources use one Coolify destination and
the shared Docker network. The GitHub App source deploys all three apps from
`main` after a push.

The root [`docker-compose.coolify.yml`](../../docker-compose.coolify.yml) is an
alternative single-stack deployment topology. It is separate from the
production split-resource setup described in the
[production deployment runbook](07-production-deployment-runbook.md). Do not
mix the Compose service hostnames with Coolify-generated network aliases.

The production Dockerfile defines image-level health checks for all three
targets. Web and API expose `/healthz`; Worker uses a loopback-only listener on
port `4100` and reports ready after both BullMQ workers connect. Coolify
reported all three apps healthy after deployment of commit `2143a66`; the
runbook records the checks and measured build behavior.

Current production domains:

```txt
app.linyo.forjacorp.com -> web
api.linyo.forjacorp.com -> api
```

The current domain and DNS setup is recorded in the
[production deployment runbook](07-production-deployment-runbook.md).

Evolution should ideally be accessible only inside the Docker network.

If exposed externally, protect it strongly.

---

## 19. Local development architecture

Preferred local setup:

```txt
Docker:
  postgres
  redis
  evolution-api

Local process:
  web
  api
  worker
  docs
```

Reason:

- Hot reload is easier outside Docker.
- Infra services stay isolated.
- Developers and agents can run apps locally.

Alternative:

```txt
Docker for everything
```

Allowed, but not required.

---

## 20. CI/CD architecture

CI tool:

```txt
GitHub Actions
```

Required checks:

```txt
pnpm install
pnpm check
pnpm typecheck
pnpm test
pnpm build
prisma validate
```

Release tool:

```txt
Release Please
```

Commit standard:

```txt
Conventional Commits
```

Rules:

- PRs should not merge if checks fail.
- Release PR should update changelog and version.
- Production deploy should be tied to a version/tag and git SHA.

---

## 21. Security principles

Minimum rules:

```txt
repository is public: commit nothing sensitive
never commit secrets
never expose production credentials to MCPs
workspace isolation is mandatory
Supabase service role key must never reach frontend
Evolution should not be publicly exposed without protection
R2 files should not be public by default
webhook tokens/secrets must be protected
```

---

## 22. Observability and support

The MVP must include enough logs to debug common issues.

Important logs/entities:

```txt
incoming_webhook_logs
outgoing_webhook_deliveries
import_jobs
import_job_rows
messages.status
messages.error_message
whatsapp_accounts.status
timeline_events
```

Important support questions the system should answer:

```txt
Why did this lead not enter?
Why did this message fail?
Why did this webhook fail?
Which import row failed?
When did WhatsApp disconnect?
Who moved this deal?
Who sent this message?
```

---

## 23. Architecture decisions summary

```txt
Use modular monolith, not microservices.
Use Next.js frontend and NestJS backend.
Use separate worker process.
Use Postgres as primary database.
Use Prisma for ORM.
Use Supabase Auth for identity only.
Use workspace_members for permissions.
Use Redis + BullMQ for async jobs.
Use polling for the current MVP slice; introduce WebSocket with polling fallback
only in its dedicated future cycle.
Use Evolution only behind WhatsAppProvider.
Use Cloudflare R2 for files.
Use Coolify for beta production deployment; use Docker Compose for local or
the documented alternative stack.
Use Nextra for user docs.
Use Biome for lint/format.
Use Release Please for product releases.
Keep MCPs local/dev only.
```

---

## 24. What not to do

Do not:

```txt
start with microservices
put core business rules only in frontend
call Evolution directly from random modules
skip workspace_id in tenant-owned data
process imports synchronously in a request
send outgoing webhooks synchronously as part of main action
store note attachments up to 5 MB in Postgres as a temporary shortcut
commit secrets
connect local MCPs to production
expose Evolution publicly without protection
start product features before foundation is usable
```

## 14. WhatsApp recovery and status reconciliation

The API exposes workspace-scoped manual recovery and instance reset actions. Recovery asks the provider for at most 100 recent messages, applies a 24-hour cutoff, and reuses the inbound webhook handler to retain message idempotency and CRM side-effect rules. Provider history retrieval and instance deletion remain behind `WhatsAppProvider`.

The worker periodically reconciles Evolution accounts with each query scoped to one workspace. It preserves `CONNECTED` during transient `CONNECTING`/`DISCONNECTED` reports and does not promote a persisted `DISCONNECTED` account from one provider `CONNECTED` report. Provider failures are logged without changing account state.
