# Linyo CRM — EPIC-10 Beta Deploy Inventory

Status: `historical planning snapshot`
Product: **Linyo**
Repository: `linyo-crm`
Scope: EPIC-10 Beta Production Deploy

---

> [!WARNING]
> This is the pre-deployment planning inventory, not the current operating
> guide. Its recommendations and open questions were written before the beta
> deployment and may be stale. For the verified production setup, use the
> [production deployment runbook](07-production-deployment-runbook.md) and the
> [runtime contract](epic-10-runtime-contract.md).

## 1. Objective

This inventory records the planning work for the **EPIC-10 Beta Production Deploy**.

Its goal is to map what already exists in the repository and what still needs to be defined before deploying Linyo CRM to the existing VPS using Coolify.

The deployment has since been completed. This file is retained as historical
context and should not be used to provision or change production.

---

## 2. Why this file lives here

This file lives in:

```txt
docs/engineering/epic-10-beta-deploy-inventory.md
```

Reason:

- `docs/engineering/01-05` are stable, cross-cutting engineering documents;
- this inventory is epic-specific and operational;
- keeping it as a named working document avoids pretending it is a permanent foundational doc;
- it still belongs in engineering docs because it maps runtime, deploy, infra boundaries and operational gaps.

---

## 3. Repository snapshot reviewed

Minimum repository areas reviewed for this inventory:

```txt
package.json
pnpm-workspace.yaml
turbo.json
.env.example
infra/docker/docker-compose.local.yml

apps/web/package.json
apps/web/src/*
apps/web/next.config.ts

apps/api/package.json
apps/api/src/*
apps/api/nest-cli.json

apps/worker/package.json
apps/worker/src/*
apps/worker/nest-cli.json

packages/database/package.json
packages/database/prisma/schema.prisma
packages/database/prisma/migrations/*
packages/database/src/index.ts

packages/whatsapp-provider/package.json
packages/whatsapp-provider/src/*
```

Important current monorepo characteristics:

- root scripts are based on `turbo`;
- apps are already separated as `web`, `api` and `worker`;
- local infra already exists for Postgres, Redis and Evolution API;
- Prisma schema and migrations already exist;
- a multi-stage production `Dockerfile` and `.dockerignore` exist at the root;
- `pnpm --filter @linyo/database prisma:migrate:deploy` is the production-safe
  migration command; its live operational workflow still requires validation.

---

## 4. Services and external dependencies for beta deploy

### 4.1 Required for first beta deploy

#### Web App

Service:

```txt
Next.js app
Location: apps/web
```

Purpose:

- public CRM UI;
- authenticated user access;
- dashboard and operational pages.

Runtime notes:

- public route required;
- current local dev port is `3000`;
- current production start command is `next start`.

#### API

Service:

```txt
NestJS API
Location: apps/api
```

Purpose:

- authenticated backend API;
- public endpoints for incoming webhooks;
- WhatsApp webhook intake;
- queue enqueue operations;
- Prisma-backed business logic.

Runtime notes:

- public route required;
- incoming webhooks require stable public URL;
- current app listens on `process.env.PORT ?? 4000`;
- CORS is enabled globally, but there is no explicit production origin allowlist yet.

Public routes already visible in code:

```txt
/v1/webhooks/incoming/:token
/v1/webhooks/evolution
```

#### Worker

Service:

```txt
NestJS standalone worker
Location: apps/worker
```

Purpose:

- process BullMQ jobs;
- process incoming webhook events queue;
- process outbound WhatsApp queue.

Runtime notes:

- no public route;
- no HTTP listener;
- starts with `createApplicationContext`, not a web server;
- depends on Redis and database connectivity to function.

#### Postgres

Service:

```txt
PostgreSQL
```

Purpose:

- primary application database;
- required by Prisma, API and worker;
- also required by Evolution when that provider is used.

Runtime notes:

- must not be publicly exposed;
- current schema is managed via Prisma migrations in `packages/database/prisma/migrations`.

#### Redis / BullMQ

Service:

```txt
Redis
```

Purpose:

- queue backend for BullMQ;
- required by API enqueue services and worker processors.

Runtime notes:

- must not be publicly exposed;
- API and worker both fail fast when `REDIS_URL` is missing.

#### Supabase Auth

Service:

```txt
Supabase Auth
```

Purpose:

- authentication provider for frontend and backend token validation.

Runtime notes:

- external service;
- web depends on public Supabase URL and anon key;
- API depends on JWKS URL or fallback JWT secret;
- real domain testing matters for auth and browser session behavior.

#### Prisma migrations

Capability:

```txt
Prisma schema + migrations
```

Purpose:

- keep production beta database schema aligned with application code.

Runtime notes:

- migrations already exist;
- current package script is development-oriented (`prisma migrate dev`);
- production-safe migration execution flow is not yet defined.

### 4.2 Conditional for first beta deploy

#### Evolution API

Service:

```txt
Evolution API
```

Purpose:

- WhatsApp QR provider;
- inbound webhook source for WhatsApp events;
- outbound WhatsApp message delivery backend.

Runtime notes:

- required only if beta validation includes inbox and live WhatsApp flows;
- may be postponed from first publish if the initial beta scope does not require real WhatsApp validation on day one;
- requires `EVOLUTION_API_URL`, `EVOLUTION_API_KEY` and likely `EVOLUTION_WEBHOOK_URL`;
- webhook secret handling exists in API code via `EVOLUTION_WEBHOOK_SECRET`, but this variable is not present in `.env.example`.

#### R2 / Storage

Service:

```txt
Cloudflare R2
```

Purpose:

- future storage capability;
- documented as part of the stack and env surface.

Runtime notes:

- `.env.example` already includes R2 variables;
- no clear runtime storage usage was found in the currently inspected app code;
- beta deploy may not need active R2 integration on day one unless another feature depends on it.


---

## 5. Suggested initial Coolify strategy

### 5.1 Preferred shape for beta

Most likely initial beta strategy:

```txt
Web app as one Coolify app/service
API as one Coolify app/service
Worker as one Coolify app/service
```

And:

```txt
Postgres as internal service or managed external DB
Redis as internal service or managed external Redis
Evolution as separate service only if WhatsApp validation is required in this beta slice
Supabase Auth as external service
R2 as external service if needed
```

Why this seems more appropriate than a single all-in-one runtime:

- `web`, `api` and `worker` already have distinct packages and start commands;
- worker has different runtime behavior from API;
- scaling, restarts and logs are easier to isolate per service;
- public exposure rules differ between web/api and worker;
- queue failures should not force a web restart.

### 5.2 Alternative: single Compose project

A single Coolify-managed Compose project may still be practical for the earliest beta if the goal is operational simplicity.

That would centralize:

- web;
- api;
- worker;
- postgres;
- redis;
- optional evolution.

Pros:

- one deployment unit;
- easier first-time bootstrap;
- simpler internal networking.

Cons:

- weaker separation of concerns;
- harder independent restarts;
- harder to evolve service-by-service later;
- more coupling in one operational unit.

### 5.3 Current recommendation

Initial recommendation:

```txt
Keep web, api and worker as separate deployable services.
Use shared internal networking between them.
Keep Postgres and Redis private.
Add Evolution only if the beta scope explicitly needs live WhatsApp validation.
```

This preserves portability and keeps Coolify as an operational choice, not an application architecture dependency.

### 5.4 Public vs internal exposure

Public:

- Web App;
- API;
- incoming webhook endpoints on the API.

Internal only:

- Worker;
- Postgres;
- Redis.

Conditional:

- Evolution API should only be exposed as much as necessary for its provider flow and should not become a casually public operational surface.

### 5.5 Communication paths

Expected runtime communication:

```txt
Browser
  -> Web App
  -> API

Web App
  -> API
  -> Supabase Auth

API
  -> Postgres
  -> Redis
  -> Evolution API

Worker
  -> Redis
  -> Postgres
  -> Evolution API

External systems
  -> API public webhook endpoints
```

---

## 6. Ports and expected public routes

Current local/runtime behavior found in the repo:

| Service | Current local/default port | Public route needed | Suggested placeholder |
|---|---:|---|---|
| Web | `3000` | Yes | `app.<domain>` |
| API | `4000` | Yes | `api.<domain>` |
| Worker | none | No | internal only |
| Postgres | `5432` local Compose | No | internal only |
| Redis | `6379` local Compose | No | internal only |
| Evolution API | `8080` local Compose | Maybe | internal or tightly controlled |

Important route notes:

- web should be reachable via HTTPS;
- API should be reachable via HTTPS;
- incoming webhooks need stable public URLs on the API domain/path;
- worker should not have a public route;
- Postgres and Redis should remain private;
- if Evolution is included, its exposure model must be reviewed carefully instead of assumed public by default.

Known public API paths already present:

```txt
/v1/webhooks/incoming/:token
/v1/webhooks/evolution
```

---

## 7. Environment variable groups by service

This section groups what appears necessary today.

No real values should be stored here.

### 7.1 Web

Clearly referenced in code:

```txt
NEXT_PUBLIC_API_URL
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
```

Likely deploy-level additions:

```txt
NODE_ENV
PORT
```

Notes:

- `NEXT_PUBLIC_API_URL` currently defaults to `http://localhost:4000` in code if absent;
- for beta production, this should point to the public API URL;
- no dedicated frontend public app URL variable was found in current code.

### 7.2 API

Clearly referenced in code:

```txt
PORT
REDIS_URL
SUPABASE_JWKS_URL
SUPABASE_JWT_SECRET
JWT_SECRET
EVOLUTION_WEBHOOK_SECRET
```

Also required indirectly through imported packages:

```txt
DATABASE_URL
EVOLUTION_API_URL
EVOLUTION_API_KEY
EVOLUTION_WEBHOOK_URL
```

Notes:

- `EVOLUTION_WEBHOOK_SECRET` is used in code but missing from `.env.example`;
- no dedicated CORS origin variable was found in code yet;
- this is a likely beta deploy gap.

### 7.3 Worker

Clearly referenced in code:

```txt
REDIS_URL
DATABASE_URL
EVOLUTION_API_URL
EVOLUTION_API_KEY
```

Potentially also:

```txt
NODE_ENV
```

Notes:

- worker requires Redis immediately at startup;
- worker also needs DB access and provider config for outbound WhatsApp processing.

### 7.4 Database

```txt
DATABASE_URL
```

Notes:

- shared by API, worker and Prisma tooling;
- must target production beta database in deploy workflows.

### 7.5 Redis

```txt
REDIS_URL
```

Notes:

- shared by API queue publishers and worker consumers;
- should use internal/private networking.

### 7.6 Supabase

```txt
SUPABASE_URL
SUPABASE_JWKS_URL
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_JWT_SECRET
```

Notes:

- `SUPABASE_URL` exists in `.env.example` but current inspected app code mainly uses `NEXT_PUBLIC_SUPABASE_URL` on web and `SUPABASE_JWKS_URL` or JWT secret on API;
- production beta should prefer JWKS-based validation if possible.

### 7.7 Evolution

```txt
EVOLUTION_API_URL
EVOLUTION_API_KEY
EVOLUTION_WEBHOOK_URL
EVOLUTION_WEBHOOK_SECRET
```

Notes:

- `EVOLUTION_WEBHOOK_SECRET` should be added to `.env.example` later if the project decides it is part of required configuration;
- `EVOLUTION_WEBHOOK_URL` must point to the public API webhook endpoint.

### 7.8 R2 / storage

Present in `.env.example`:

```txt
R2_ENDPOINT
R2_ACCESS_KEY_ID
R2_SECRET_ACCESS_KEY
R2_BUCKET_NAME
```

Notes:

- no active runtime usage was confirmed in the inspected app code;
- this may remain optional for the earliest beta slice.

### 7.9 Public URLs and routing

Already present or clearly needed:

```txt
NEXT_PUBLIC_API_URL
EVOLUTION_WEBHOOK_URL
```

Likely missing for future clarity:

```txt
APP_PUBLIC_URL
API_PUBLIC_URL
```

These are not implemented now, but they may become useful when beta deploy setup is formalized.

### 7.10 CORS / auth

Observed gap:

```txt
No explicit CORS allowlist variable found in current API bootstrap.
```

This likely becomes relevant in production beta because:

- web and API will run on real HTTPS domains;
- Supabase auth flows and browser credentials must behave correctly;
- webhook/public API exposure must be separated from browser-origin policy concerns.

---

## 8. Current build, start, dev, test and migration commands

### 8.1 Root

```bash
pnpm dev
pnpm build
pnpm check
pnpm check:fix
pnpm typecheck
pnpm test
```

Meaning:

- `pnpm dev` -> `turbo dev`
- `pnpm build` -> `turbo build`
- `pnpm typecheck` -> `turbo typecheck`
- `pnpm test` -> `turbo test`

### 8.2 Web

```bash
pnpm --filter @linyo/web dev
pnpm --filter @linyo/web build
pnpm --filter @linyo/web start
pnpm --filter @linyo/web typecheck
pnpm --filter @linyo/web check
```

Resolved from package:

```txt
dev   -> next dev -p 3000
build -> next build
start -> next start
```

Deploy note:

- `next start` is present;
- no explicit standalone output config was found in `next.config.ts`.

### 8.3 API

```bash
pnpm --filter @linyo/api build
pnpm --filter @linyo/api start
pnpm --filter @linyo/api dev
pnpm --filter @linyo/api start:prod
pnpm --filter @linyo/api test
```

Resolved from package:

```txt
build      -> nest build
start      -> nest start
dev        -> nest start --watch
start:prod -> node dist/main
test       -> vitest run
```

Deploy note:

- `start:prod` exists and is suitable as a production entrypoint after build.

### 8.4 Worker

```bash
pnpm --filter @linyo/worker build
pnpm --filter @linyo/worker start
pnpm --filter @linyo/worker dev
pnpm --filter @linyo/worker start:prod
pnpm --filter @linyo/worker test
```

Resolved from package:

```txt
build      -> nest build
start      -> nest start
dev        -> nest start --watch
start:prod -> node dist/main
test       -> vitest run
```

Deploy note:

- `start:prod` exists and is suitable as a production worker entrypoint after build.

### 8.5 Database / Prisma

```bash
pnpm --filter @linyo/database prisma:generate
pnpm --filter @linyo/database prisma:validate
pnpm --filter @linyo/database prisma:migrate
pnpm --filter @linyo/database prisma:studio
```

Resolved from package:

```txt
prisma:generate -> prisma generate
prisma:validate -> prisma validate
prisma:migrate  -> prisma migrate dev
```

Important deploy note:

- Resolved in PR 2: script `"prisma:migrate:deploy": "prisma migrate deploy"` added in `packages/database/package.json` to run migrations in production/beta without the interactive flow.
- The development-oriented `prisma:migrate` (`prisma migrate dev`) command remains restricted to the development environment.

---

## 9. Migrations status and beta deploy implications

What exists today:

- Prisma schema in `packages/database/prisma/schema.prisma`;
- multiple migrations already committed;
- Prisma client package centralized in `@linyo/database`;
- DB access reused by API and worker.

What this means for beta deploy:

- database schema changes are already tracked properly;
- production beta should not run `prisma migrate dev`;
- a safer production migration path must be defined before first deploy;
- the deploy flow should decide clearly whether migrations run:
  - as a pre-deploy/manual step;
  - as a dedicated one-off job;
  - or as a controlled release step in Coolify.

Care needed:

- migrations should run before the new API/worker revision depends on new schema behavior;
- failures need a rollback or at least a stop-the-line procedure;
- backups matter before applying schema changes on real beta data.

---

## 10. Technical risks and gaps found

### 10.1 Production Docker artifacts

Current state:

- Resolved in PR 3: Multi-stage Dockerfile (`Dockerfile`) and `.dockerignore` added at the monorepo root.
- "1 App per Service in Coolify" strategy chosen, with explicit targets `web`, `api`, and `worker`.

Residual risk:

- The initial Dockerfile version prioritizes a functional and reproducible build containing the pnpm monorepo dependencies. Image size optimizations and Next.js standalone configurations can be introduced in the future.

### 10.2 Production-safe migration command and operational validation

Current state:

- Partially resolved in PR 2: script `"prisma:migrate:deploy": "prisma migrate deploy"` added in `packages/database/package.json`.

Residual risk:

- The production-safe command exists, but the operational workflow of when to execute migrations, backups before migration, and rollback procedures must still be validated in practice during the live deploy.

### 10.3 CORS policy is still too open/implicit

Current state:

- Partially resolved in PR 2: CORS configured in NestJS API using the `API_CORS_ORIGINS` environment variable.
- In production, if `API_CORS_ORIGINS` is absent or empty, browser CORS requests will be blocked.

Residual risk:

- An incorrect configuration of `API_CORS_ORIGINS` could block the beta frontend or allow an unintended origin.
- Real domains must be validated during the beta smoke test.

### 10.4 Some env surface is incomplete

Current state:

- Partially resolved in PR 2: `.env.example` updated with `EVOLUTION_WEBHOOK_SECRET`, `API_CORS_ORIGINS`, `API_PUBLIC_URL`, `APP_PUBLIC_URL`, and the technical runtime contract documented.

Residual risk:

- The contract is documented, but the actual variables still need to be configured correctly in Coolify.
- Real secrets remain outside the repository.

### 10.5 Web build is not optimized yet for standalone container output

Current state:

- `next.config.ts` is effectively empty;
- no standalone output config found.

Risk:

- Docker packaging may be possible, but probably needs a deliberate setup rather than assuming an optimized Next standalone runtime.

### 10.6 Worker execution is clear in code, but not yet in infra

Current state:

- worker runtime exists and is production-startable;
- no deploy artifact or service definition exists yet.

Risk:

- queue processing could be forgotten if deploy focuses only on web and API.

### 10.7 Evolution is operationally optional but architecturally significant

Current state:

- WhatsApp provider path is implemented;
- local Evolution service exists;
- real beta need depends on whether inbox/WhatsApp validation is in scope immediately.

Risk:

- beta deploy may become unnecessarily large if Evolution is treated as mandatory before that decision is explicit.

### 10.8 R2 is documented but not clearly active in runtime

Current state:

- env placeholders exist;
- no confirmed active storage usage found in inspected runtime code.

Risk:

- unnecessary configuration effort if R2 is forced into the first beta deploy before a feature actually needs it.

### 10.9 Real-domain auth and webhook behavior remain unvalidated

Current state:

- local and code-level support exist;
- real HTTPS domain behavior is still unproven.

Risk:

- Supabase auth, browser-origin behavior and public webhooks may surface issues only after deployment.

---

## 11. Suggested PR sequence for EPIC-10

### PR 1 — Technical inventory for beta deploy

Scope:

- create this document;
- align engineering visibility before infra changes.

### PR 2 — Define production runtime contract

Scope:

- formalize required env vars for beta;
- add missing env placeholders such as webhook secret if still required;
- define public/internal service boundaries in deploy docs/checklists.

### PR 3 — Prepare deploy artifacts

Scope:

- Resolved: Multi-stage Dockerfile (`Dockerfile`) and `.dockerignore` added at the monorepo root.
- "1 App per Service in Coolify" strategy defined, with explicit targets `web`, `api`, and `worker`.

### PR 4 — Define migration and operational workflow

Scope:

- Resolved in PR 4 at the documentation level: backup, migration, rollback/forward-fix, and smoke test workflows defined.

Residual risk:
- The workflow still needs to be validated during the first live beta deployment in Coolify.
- Backups must be performed and database restorability tested prior to continued usage with real data.

### PR 5 — Prepare Coolify checklist

Scope:

- Resolved in PR 5 at the documentation level: Coolify service creation, domain placeholder mapping, database options, environment variable lists, and the Evolution API decision path defined.

Residual risk:
- Coolify settings still need to be applied and validated during the first live beta deploy.
- Service networking and no-port worker behavior must be verified in the real Coolify environment.


### PR 6 — Beta deploy validation

Scope:

- first beta deployment;
- smoke test checklist;
- auth, webhook, queue and worker validation;
- manual operational verification.

---

## 12. Recommended starting assumptions for implementation phase

These assumptions look reasonable based on the current repo:

- deploy `web`, `api` and `worker` as separate runtimes;
- keep Postgres and Redis private;
- expose only `web` and `api` publicly;
- add Evolution only if live WhatsApp validation is part of the first beta milestone;
- keep Coolify as operational tooling, not a product dependency;
- define migration flow before the first real deploy attempt.

---

## 13. Summary

The repository already has enough application structure to justify starting EPIC-10.

What exists today:

- separate web, API and worker apps;
- Prisma schema and migrations;
- Redis/BullMQ usage in API and worker;
- local Compose for Postgres, Redis and Evolution;
- production start commands for API and worker.

What is still missing before real beta deploy:

- Resolved: Evolution API will be included in the first beta deploy slice.

Residual risk:
- Evolution service configuration still needs to be applied and validated in Coolify.
- Evolution webhook security and public/internal exposure model must be validated during the first live beta deploy.
- WhatsApp inbox/outbound flows must be included in the beta smoke test.
