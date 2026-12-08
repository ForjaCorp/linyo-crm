# Linyo CRM — Production Deployment Runbook

- Status: `active`
- Product: **Linyo**
- Repository: `ForjaCorp/linyo-crm`
- Target: production beta on Coolify
As-built snapshot verified: `2026-09-23`

---

## 1. Purpose and authority

Use this runbook to provision or operate the production beta from a fresh
Coolify project. It describes the current split-resource deployment: three
Dockerfile applications, private databases and Redis, a separate Evolution
Service, and Supabase Auth.

Before a deployment, read `AGENTS.md`, this runbook, the [runtime contract](epic-10-runtime-contract.md), and the [release workflow](../../.agents/workflows/prepare-release.md). AI agents must follow the production-control rule in that workflow. This runbook contains no production secret values; retrieve those from the approved secret store or enter them directly in Coolify.

The repository also contains `docker-compose.coolify.yml`. That file is an
alternative single-stack topology. Do not mix its Compose DNS names with the
split Coolify resources documented here. In one Compose stack, `evolution`
resolves by its Compose service name; a separate Coolify Service needs a shared
network and its actual Coolify-generated alias.

### 1.1 Current production topology

| Resource | Coolify name | Public address / internal role |
| --- | --- | --- |
| Web | `linyo-web` | `https://app.linyo.forjacorp.com`, port `3000` |
| API | `linyo-api` | `https://api.linyo.forjacorp.com`, port `4000` |
| Worker | `linyo-worker` | Private background process; no domain or exposed port |
| CRM database | `linyo-postgres` | Private PostgreSQL, internal port `5432` |
| Queue | `linyo-redis` | Private Redis, internal port `6379` |
| Evolution database | `linyo-evolution-postgres` | Private PostgreSQL for Evolution state |
| Evolution | `linyo-evolution` | Private Service, component listens on `8080` |
| Auth | Supabase production project | External Supabase Auth project |

All Coolify resources belong to project `Linyo CRM`, environment `production`,
and the same server/destination. The destination's shared Docker network is
`coolify`. Public traffic reaches only Web and API through the Coolify proxy.

## 2. Prerequisites

Have these ready before creating application resources:

1. A Linux VPS connected to a working self-hosted Coolify instance. The
   deployment server must be able to reach GitHub, Docker registries, Supabase,
   and the required package registries. If starting without Coolify, provision
   a fresh supported Linux host, install self-hosted Coolify using its
   [official installation guide](https://coolify.io/docs/start-with-self-hosted),
   create the first admin account immediately, open the documented firewall
   ports, and back up Coolify's installation secrets outside the host. The
   published Coolify minimum is for the control plane; allow additional
   resources for Linyo's containers, databases, and image builds.
2. A domain you control. Create A records for `app.<domain>` and `api.<domain>`
   pointing to the VPS public IPv4 address. Allow inbound TCP `80` and `443` to
   the Coolify proxy; restrict SSH and the Coolify administration endpoint.
3. A GitHub App source in Coolify installed for the `ForjaCorp` organization
   with access to the private `linyo-crm` repository. In Coolify, open Sources,
   add a GitHub App, complete the GitHub authorization/install flow for the
   organization, and grant repository access to `linyo-crm`. Use Coolify's
   automated GitHub App installation when available; it creates the provider
   webhook. Verify the repository appears as a source before creating apps.
4. A production Supabase project with Email Auth enabled. Configure its Site URL
   to the Web domain and configure SMTP/email confirmation before inviting
   real users.
5. Strong unique secrets for PostgreSQL, Evolution API authentication,
   Evolution webhook authentication, and JWT fallback. Generate and store them
   in a password manager or Coolify's secret fields; never put them in Git,
   build logs, screenshots, or this document.

Coolify's proxy must be running before issuing HTTPS domains. The configured
hostnames must resolve to this VPS and TCP `80`/`443` must reach the proxy for
certificate issuance and renewal. See [Coolify Domains](https://coolify.io/docs/core/networking/domains).

## 3. Create the production project and private dependencies

1. In Coolify, create project `Linyo CRM` and environment `production`.
2. Use one server and one destination for all Linyo applications, databases,
   Redis, and the Evolution Service. A matching project or environment name
   alone does not create Docker network connectivity.
3. Create a standalone PostgreSQL resource named `linyo-postgres` for CRM data.
   Keep it private, use its internal port `5432`, and retain Coolify's
   persistent volume.
4. Create standalone Redis named `linyo-redis`. Keep it private on internal
   port `6379`; use the internal URL with authentication if enabled.
5. Create a second standalone PostgreSQL resource named
   `linyo-evolution-postgres` for Evolution's own instance/session state. Do not
   point Evolution at the CRM database. Use Coolify's generated internal
   connection URL so the database name and credentials match the resource.
6. Copy Coolify's **Internal URL** for `linyo-postgres` into both API and Worker
   `DATABASE_URL`. Copy the internal Redis URL into API and Worker
   `REDIS_URL`, and into Evolution's `CACHE_REDIS_URI` if the Service template
   uses Redis. Keep public access disabled. Coolify's internal URL is designed
   for applications on the same destination network; do not replace it with a
   public IP or expose database ports for app-to-app traffic.
7. Coolify has an enabled daily dump schedule for both PostgreSQL databases:
   `0 2 * * *` (02:00 UTC), with `dump_all` enabled and local retention set to
   14 backups/14 days. S3 storage is not configured. As of this snapshot, neither
   schedule has an execution recorded; confirm the first dump succeeds, then
   restore each database into a disposable target. Redis queues are not covered
   by Coolify's scheduled database backup feature; retain its persistent volume
   and decide whether queue recovery requires a separate backup policy.

See [Coolify Databases](https://coolify.io/docs/databases/) for internal URLs,
persistent volumes, and [database backups](https://coolify.io/docs/databases/backups).

## 4. Configure Supabase Auth

1. In Supabase, create or select the production project. The Linyo CRM's
   relational data belongs in `linyo-postgres`; Supabase is used for identity
   and sessions.
2. Copy the project's URL and its publishable key (or legacy anon key) into
   Web's `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` build variables.
3. Configure an asymmetric JWT signing key (RS256 or ES256) in Supabase Auth.
   Set API `SUPABASE_JWKS_URL` to:

   ```txt
   https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json
   ```

   Check that the endpoint returns a non-empty `keys` array. Supabase does not
   publish JWKS for symmetric HS256 signing keys. If the project must remain on
   HS256, set `SUPABASE_JWT_SECRET` (or the API's `JWT_SECRET` fallback) only
   in Coolify instead of configuring a JWKS URL. The API code prefers JWKS
   whenever `SUPABASE_JWKS_URL` is present.
4. In Supabase Auth URL Configuration, set Site URL to the production Web
   origin and add only the required production redirect URLs. Configure a
   working SMTP sender when email confirmation is enabled.
5. Never place a Supabase `service_role` secret in Web or any `NEXT_PUBLIC_*`
   variable. The publishable/anon key is the browser key; the JWKS URL contains
   public signing keys.

Supabase reference: [JWT verification and JWKS](https://supabase.com/docs/guides/auth/jwts).

## 5. Configure Evolution API

1. In the same Coolify project/environment/destination, create the Evolution
   Service using the pinned image version `evoapicloud/evolution-api:v2.3.7`
   unless an intentional tested upgrade is being performed.
2. Attach its Evolution component to `linyo-evolution-postgres` and
   `linyo-redis` using their internal URLs. Configure its database and cache
   connection variables (`EVOLUTION_DATABASE_URL` and `CACHE_REDIS_URI`) with
   those private URLs, enable PostgreSQL/Redis in the Evolution configuration,
   and keep its internal listener on port `8080`.
3. Require API-key authentication. Set `AUTHENTICATION_API_KEY` in the
   Evolution Service; the same value must be used as `EVOLUTION_API_KEY` by API
   and Worker. Store the key only in Coolify's secret fields.
4. Set the webhook URL only in API, and configure a separate non-empty webhook
   secret in API `EVOLUTION_WEBHOOK_SECRET`; the provider sends it in the
   webhook `apikey` header.
5. Enable **Connect To Predefined Network** on the Evolution Service. Ensure
   Web, API, and Worker are attached to the same `coolify` destination network.
   Coolify Services otherwise have a resource-specific network; matching
   project names do not make separate services discoverable by DNS.
6. Find the component's actual alias on the shared network. On the VPS, identify
   the Evolution container with `docker ps`, then inspect its aliases:

   ```bash
   docker ps --format 'table {{.ID}}\t{{.Names}}' | grep evolution
   docker inspect <evolution-container-id> --format '{{json .NetworkSettings.Networks}}'
   ```

   Use an alias listed on the shared `coolify` network, not the Coolify display
   name `linyo-evolution`. Set API and Worker `EVOLUTION_API_URL` to
   `http://<coolify-generated-alias>:8080`. Re-check the alias after recreating
   the Service because generated aliases can change.
7. Set API `EVOLUTION_WEBHOOK_URL` to
   `https://api.<domain>/v1/webhooks/evolution`. The API configures the
   Evolution webhook when an account is created or connected. Evolution does
   not need a public domain for this topology.
8. From the API container's Coolify Terminal, verify internal DNS and API
   connectivity without printing the key:

   ```bash
   node -e 'fetch(`${process.env.EVOLUTION_API_URL}/instance/fetchInstances`, { headers: { apikey: process.env.EVOLUTION_API_KEY } }).then((r) => { console.log(`Evolution HTTP ${r.status}`); if (!r.ok) process.exitCode = 1; }).catch((e) => { console.error(e.cause?.code || e.name); process.exitCode = 1; })'
   ```

   A DNS failure such as `EAI_AGAIN` means the hostname or shared network is
   wrong. An HTTP `401` means the API key does not match.

Coolify reference: [Service networking](https://coolify.io/docs/services/configuration/networking).

## 6. Connect GitHub and create the three applications

Use the GitHub App source installed in Section 2. For each application create
an Application resource from `ForjaCorp/linyo-crm`, branch `main`, base
directory `/`, Build Pack `Dockerfile`, Dockerfile location `/Dockerfile`.
Set **Connect To Predefined Network** so the app can use private dependencies.

| Resource name | Docker target | Exposed port | Domain |
| --- | --- | ---: | --- |
| `linyo-api` | `api` | `4000` | `https://api.<domain>` |
| `linyo-worker` | `worker` | None | None |
| `linyo-web` | `web` | `3000` | `https://app.<domain>` |

These values match the root [Dockerfile](../../Dockerfile). Do not set a public
domain or exposed port on the Worker. API and Web domains are routed by
Coolify's proxy; do not publish host ports for them. Point the two DNS A records
at the VPS before requesting certificates.

## 7. Set Coolify variables

Set variables on the matching Coolify resource, never in the Dockerfile or Git.
The names below are the production runtime surface used by current code; local
development values are in [`.env.example`](../../.env.example).

### Web (`linyo-web`)

| Variable | Value | Coolify flag |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `https://api.<domain>` | Build-time and runtime |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Build-time and runtime |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable/anon key | Build-time and runtime |

Next.js embeds `NEXT_PUBLIC_*` values in the production bundle. Changing one
requires a new Web build/deploy; a container restart alone does not replace the
embedded value. The root Dockerfile declares the corresponding `ARG`s.

### API (`linyo-api`)

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `4000` |
| `DATABASE_URL` | Internal URL from `linyo-postgres` |
| `REDIS_URL` | Internal URL from `linyo-redis` |
| `SUPABASE_JWKS_URL` | Project JWKS endpoint from Section 4 |
| `JWT_SECRET` | Strong unique fallback secret; keep it stable. If using HS256, set `SUPABASE_JWT_SECRET` instead or use this fallback and omit `SUPABASE_JWKS_URL`. |
| `API_PUBLIC_URL` | `https://api.<domain>` (currently configured in Coolify; current app code does not read it) |
| `API_CORS_ORIGINS` | `https://app.<domain>` (origin only, no path or trailing slash) |
| `EVOLUTION_API_URL` | `http://<coolify-generated-alias>:8080` |
| `EVOLUTION_API_KEY` | Same key as Evolution `AUTHENTICATION_API_KEY` |
| `EVOLUTION_WEBHOOK_URL` | `https://api.<domain>/v1/webhooks/evolution` |
| `EVOLUTION_WEBHOOK_SECRET` | Separate secret sent in the webhook `apikey` header |
| `WEBHOOK_SIGNING_SECRET` | Strong shared encryption key (at least 32 bytes), identical in API and Worker; keep stable for stored webhook secrets |

`SUPABASE_JWKS_URL` is the production token-validation setting. If it is
present, the API uses its public keys and accepts RS256/ES256; it does not fall
back to `JWT_SECRET` for a token that fails JWKS verification.
`API_PUBLIC_URL` is optional for the current split Dockerfile runtime; the
actual callback URL is supplied through `EVOLUTION_WEBHOOK_URL`.

### Worker (`linyo-worker`)

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Same internal CRM database URL as API |
| `REDIS_URL` | Same internal Redis URL as API |
| `EVOLUTION_API_URL` | Same internal Evolution alias as API |
| `EVOLUTION_API_KEY` | Same key as Evolution `AUTHENTICATION_API_KEY` |
| `WEBHOOK_SIGNING_SECRET` | Same stable encryption key configured in the API |

The Worker has no HTTP port. API/Worker do not need the browser Supabase
publishable key. `WEBHOOK_SIGNING_SECRET` encrypts signing secrets at rest and
must remain identical and stable in both services. Rotating it requires
re-encrypting stored webhook secrets first. `SUPABASE_URL`,
`SUPABASE_ANON_KEY` and the R2 variables are not required by this topology.

### 7.1 Container health checks

The repository Dockerfile defines image-level health checks. Coolify uses the
image's `HEALTHCHECK` when one is present, so the Dockerfile is the source of
their timing and command. The production resources still run images from before
these checks were added; health status will be available after deploying the
updated targets.

| Target | Check | Readiness meaning | Timing |
| --- | --- | --- | --- |
| Web | `GET http://127.0.0.1:3000/healthz` | Next.js serves the health route | 30s interval, 5s timeout, 60s start period, 3 retries |
| API | `GET http://127.0.0.1:4000/healthz` | NestJS serves the health route; it does not probe PostgreSQL or Redis | 30s interval, 5s timeout, 180s start period, 3 retries |
| Worker | `GET http://127.0.0.1:4100/healthz` | Both BullMQ workers report ready; otherwise it returns HTTP 503 | 30s interval, 5s timeout, 60s start period, 3 retries |

The Worker listener binds to loopback inside its container. Do not publish port
`4100`; Docker's image health check reaches it locally.

## 8. First deployment

1. Confirm PostgreSQL, Redis, and Evolution are running and have persistent
   storage. Confirm API/Worker and Evolution use the same destination network.
2. Set all required runtime variables. Set all Web public variables as
   build-time variables before building the Web image.
3. Deploy `linyo-api` first. Its Dockerfile command runs
   `pnpm --filter @linyo/database prisma:migrate:deploy` at container startup,
   then starts NestJS. The migrations are not run during image build. Review
   deployment logs and require migrations plus Nest startup to succeed before
   continuing. Never run `prisma migrate dev` against production.
4. Deploy `linyo-worker` and confirm its log contains
   `Linyo CRM Worker successfully started.`
5. Deploy `linyo-web` and confirm the Next.js process reports `Ready`.
6. Confirm the Coolify deployments for all three resources finish on the same
   commit. A finished deployment request alone is not a smoke test.
7. Confirm Web and API `/healthz` return HTTP 200 and each container's Docker
   health status becomes `healthy`. Confirm the Worker health status becomes
   `healthy` after both queues connect; do not expose its internal listener.

For an empty CRM database, API startup applies all committed Prisma migrations.
Before a schema change on a database with real data, take a verified backup and
use backward-compatible migrations. Prisma does not automatically roll back
applied production migrations.

## 9. Enable and verify automatic deployment

All three current Coolify applications use the GitHub App source, branch
`main`, and have **Auto Deploy** enabled. Confirm this in each resource's
Configuration > Advanced > Deployment & Git.

The repository's GitHub Actions workflow runs on pull requests and pushes to
`main`. It validates formatting, types, Prisma, tests, Playwright, and builds;
it does not call Coolify. The GitHub App webhook independently starts the three
Coolify deployments on a push to `main`. Therefore:

1. Protect `main` and require the `validate` CI job before merge.
2. Merge a reviewed pull request only after CI passes.
3. In Coolify, confirm a webhook deployment appears for `linyo-web`,
   `linyo-api`, and `linyo-worker` with the merge commit SHA.
4. Wait for all three deployments to finish and run the smoke tests in
   Section 10.

There is no GitHub Actions-to-Coolify deploy token in this topology. Coolify's
native GitHub App integration owns repository webhooks and automatic deploys.
If no deployment appears, verify repository installation access and Auto Deploy
before adding another webhook mechanism.

References: [Set up a GitHub App](https://coolify.io/docs/applications/sources/github/app) and [GitHub Auto Deploy](https://coolify.io/docs/applications/sources/github/auto-deploy).

## 10. Smoke tests and completion criteria

After the first deploy and each production release, verify every check below:

1. In Coolify, `linyo-postgres`, `linyo-redis`, and `linyo-evolution-postgres`
   show healthy/running. Check recent logs for restart loops.
2. `https://app.<domain>` loads the login page with no browser console errors;
   `https://app.<domain>/healthz` returns HTTP 200.
3. `https://api.<domain>/` returns HTTP 200 and `Hello World!`, and
   `https://api.<domain>/healthz` returns HTTP 200. The health route does not
   probe database or Redis availability.
4. Sign up with a controlled test email, confirm the email if enabled, log in,
   load the workspace selector, and create a test workspace. Confirm API logs
   have no JWT/JWKS or Prisma user-sync errors.
5. Create a test contact and deal, move the deal between pipeline stages, and
   verify data persists after reload.
6. Connect a test WhatsApp number through the QR flow. Confirm the account
   reaches `CONNECTED`, send a message from the Inbox, receive a reply, and
   verify both directions appear in the conversation.
7. If inbound webhook integrations are enabled, send a test event through the
   UI and confirm the API accepted it and the Worker processed it.
8. Review API, Worker, and Web logs for recurring errors. Never paste raw
   production logs or environment values into issues without redacting them.

The release is complete only when all three Coolify deployments are finished,
the public Web/API checks pass, authentication and workspace creation work,
the Worker starts, and the WhatsApp smoke test passes when that feature is in
scope.

## 11. Ongoing deploy and configuration changes

- For code releases, use a pull request to `main`, pass CI, merge, wait for all
  three automatic deploys, then repeat the smoke tests.
- A push starts separate Web/API/Worker deployments; Coolify does not guarantee
  a cross-app release order. Keep migrations backward-compatible with the
  currently running API and Worker.
- API migrations run when the API container starts. Back up production data
  before risky migrations; do not manually execute `prisma migrate dev`.
- Runtime API/Worker variable changes require redeploy/restart of the affected
  application. Changes to `NEXT_PUBLIC_*` require a Web image rebuild.
- If the Evolution Service is recreated, re-check its `coolify` network alias,
  update both API and Worker `EVOLUTION_API_URL`, and redeploy both.
- Coolify health checks are deployed for all three apps. If an app reports
  `running:unknown`, inspect the current container's Docker health state and
  request its `/healthz` route where public; readiness checks still do not
  replace the functional smoke tests above.
- If a release fails after schema changes have been applied, prefer a forward
  fix. Restore a database backup only under a deliberate recovery plan and
  after assessing writes since the backup; see the [migration recovery
  contract](epic-10-runtime-contract.md#5-database-migrations-and-recovery).

### 11.1 Build performance and cache benchmark

The pre-optimization Coolify baseline for commit `c440ea9` on 2026-09-23 was
about 1m29s for Web, 5m04s for API, and 6m24s for Worker. API image export and
unpack took about 190s; Worker took about 205s. Worker waited about 91s for a
build slot. The source checkout and Docker context (about 2.36 MB) were not the
dominant costs.

Commit `2143a66` scopes Turbo builds to each Docker target and adds persistent
BuildKit cache mounts for the pnpm store and Turbo task cache. The first
automatic deployment built new images after those Dockerfile changes. A second
run on the same SHA used Coolify's `force=true` option to ensure the build steps
ran again. Coolify documents this as a [force rebuild without the Docker layer
cache](https://coolify.io/docs/api/endpoints/deployments/deploy-by-tag-or-uuid);
it is not a normal incremental build. The measured runs were:

| App | First deployment | Forced rebuild | First pnpm install | Forced pnpm install | Turbo cache hits (first / forced) | Image export + unpack (first / forced) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Web | 5m36s | 4m55s | 94.8s | 33.1s | 0/1 / 0/1 | 125.0s / 135.2s |
| API | 5m22s | 4m28s | 70.1s | 29.7s | 0/4 / 0/4 | 115.5s / 120.1s |
| Worker | 9m17s | 8m49s | 22.4s | 39.5s | 3/4 / 0/4 | 107.6s / 96.1s |

The Worker totals include queue time: it waited 5m34s before its first build
and 4m35s before the forced rebuild. The forced rebuild shortened total time
by 41s for Web, 54s for API, and 28s for Worker, but this is not a controlled
warm-layer comparison because the forced runs bypassed Docker's instruction
cache and overlapped on the two available build slots.

The pnpm install step was faster for Web and API on the forced run, while
Worker was slower. Turbo reported no cached tasks for any target in the forced
run, despite a 3/4 hit rate for Worker in the first run. Treat the package
store result as a partial improvement; persistent Turbo task-cache reuse is
not confirmed. A normal deployment of the same SHA can reuse its already-built
image and therefore does not measure a new build. A representative warm-layer
benchmark needs a new source SHA with unchanged dependency manifests and a
non-forced deployment.

Image export and unpack still took 96–135s per app and remain a major cost. The
next image-size investigation should evaluate `turbo prune` or `pnpm deploy`
for API/Worker and Next.js standalone output for Web. Preserve the Prisma CLI
and migration files required by the API startup command. Do not raise Coolify's
current two concurrent builds until image export time and server resource use
have been measured after image slimming. Review Coolify `watch_paths` separately
before using them to skip deployments; all shared package, lockfile, and
Dockerfile changes must still trigger affected apps.

## 12. Common failures

| Symptom | First checks |
| --- | --- |
| Web loads but cannot call API | Rebuild Web after verifying `NEXT_PUBLIC_API_URL`; verify API domain and `API_CORS_ORIGINS` exactly match the Web origin. |
| `Invalid login credentials` after signup | Confirm the test user's email and password; check the Supabase project URL/key baked into the Web build. |
| API reports JWT/JWKS verification failures | Verify `SUPABASE_JWKS_URL` belongs to the same project as Web and returns keys; confirm Supabase uses asymmetric signing when using JWKS. |
| Workspace creation says `User verification failed` | Check API logs for database availability and user synchronization errors; verify `DATABASE_URL` and that migrations completed. |
| WhatsApp connect reports service unavailable or `EAI_AGAIN` | Verify Evolution and API/Worker share the `coolify` network; inspect the current component alias; verify port `8080`; test from API Terminal using Section 5. |
| Evolution returns HTTP 401 | Match API/Worker `EVOLUTION_API_KEY` with Evolution `AUTHENTICATION_API_KEY`. |
| WhatsApp connects but receives no messages | Verify `EVOLUTION_WEBHOOK_URL`, API public HTTPS reachability, `EVOLUTION_WEBHOOK_SECRET`, and API logs for `/v1/webhooks/evolution`. |
| Worker queues do not process | Check Worker startup logs, `DATABASE_URL`, authenticated `REDIS_URL`, and Redis availability. |
| Coolify shows `running:unknown` | Confirm the container includes the Dockerfile `HEALTHCHECK`; inspect Docker health state and request `/healthz` where public. Use startup logs and functional smoke tests for dependencies outside the readiness check. |

## 13. Known operational gaps to close

These are remaining gaps in the current production snapshot:

- Confirm the first scheduled dump for each PostgreSQL database succeeds, then
  test restoring each into a disposable database. Schedules are local-only;
  offsite backup storage is not configured.
- Decide whether Redis queue data needs a separate backup/recovery policy;
  Coolify's PostgreSQL backup schedules do not cover Redis.
- Confirm persistent Turbo task-cache behavior in a normal, non-forced build
  on a new source SHA, then reduce runtime image size to address the remaining
  export/unpack time.
- Provision a separate staging environment before adopting changes that need
  pre-production validation.

## 14. Reference files and provider documentation

- [`Dockerfile`](../../Dockerfile) — production image stages and API migration startup command.
- [`docker-compose.coolify.yml`](../../docker-compose.coolify.yml) — alternative single-stack topology; not the current split-resource production configuration.
- [`.env.example`](../../.env.example) — local-development variable template, not a production secret file.
- [`docs/engineering/02-environments.md`](02-environments.md) — environment isolation and data-safety rules.
- [`docs/engineering/epic-10-runtime-contract.md`](epic-10-runtime-contract.md) — runtime, migration, and recovery constraints.
- [Coolify Dockerfile applications](https://coolify.io/docs/applications/builds/dockerfile).
- [Coolify internal database URLs](https://coolify.io/docs/databases/).
- [Coolify service networking](https://coolify.io/docs/services/configuration/networking).
- [Coolify domains and TLS](https://coolify.io/docs/core/networking/domains).
- [Coolify scheduled backups](https://coolify.io/docs/databases/backups).
- [Coolify health checks](https://coolify.io/docs/applications/configuration/health-checks).
- [Docker BuildKit cache mounts](https://docs.docker.com/build/cache/optimize/).
- [Supabase JWT/JWKS verification](https://supabase.com/docs/guides/auth/jwts).
