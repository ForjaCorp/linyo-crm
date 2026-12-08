# Linyo CRM — EPIC-10 Runtime Contract

Status: `active`
Product: **Linyo**
Repository: `ForjaCorp/linyo-crm`
Scope: production beta runtime contract
As-built snapshot: `2026-09-23`

---

## 1. Purpose and source of truth

This document records the production runtime boundaries and safety constraints.
The [production deployment runbook](07-production-deployment-runbook.md) is the
operational source of truth for provisioning, Coolify settings, environment
variables, first deployment, automatic deployments, smoke tests, and recovery.
Use `.env.example` for local development only; it is not a production template.

The current production deployment runs three independent Dockerfile targets
from the repository root: Web, API, and Worker. PostgreSQL, Redis, and Evolution
are private Coolify resources, while Supabase Auth is external. The optional
`docker-compose.coolify.yml` is an alternative single-stack topology and must
not be mixed with production's Coolify-generated network aliases.

Commit `2143a66` is deployed to Web, API, and Worker. Their Dockerfile
health checks are active and all three reported healthy after the 2026-09-23
rollout. The target-scoped builds and BuildKit cache mounts are also deployed;
their measured behavior and remaining limits are recorded in the
[production deployment runbook](07-production-deployment-runbook.md#111-build-performance-and-cache-benchmark).

## 2. Service boundaries

| Component | Runtime role | Network/public exposure |
| --- | --- | --- |
| `linyo-web` (`web` target) | Next.js client | Public HTTPS on port `3000` |
| `linyo-api` (`api` target) | NestJS API and Evolution webhook receiver | Public HTTPS on port `4000`; browser CORS allowlisted |
| `linyo-worker` (`worker` target) | BullMQ jobs and WhatsApp work | Private process; no public port |
| `linyo-postgres` | CRM data | Private PostgreSQL, port `5432` |
| `linyo-redis` | BullMQ queues | Private Redis, port `6379` |
| `linyo-evolution-postgres` | Evolution session/state data | Private PostgreSQL |
| `linyo-evolution` | Evolution API | Private service, port `8080` |
| Supabase Auth | User identity and JWT issuer | External HTTPS service |

All Coolify applications and private services must use the same production
server/destination and be attached to the shared network required by the
runbook. Coolify resource names are not guaranteed to be DNS aliases. For the
separate Evolution Service, use its current alias on the shared network and
update API and Worker after recreating that service.

## 3. Configuration contract

The runbook's Section 7 owns the current per-resource variable matrix. In
particular:

- Web receives `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`. These are embedded in the Next.js production
  bundle, so changes require rebuilding and deploying Web.
- API and Worker use the private CRM `DATABASE_URL` and `REDIS_URL`.
- API verifies Supabase JWTs using `SUPABASE_JWKS_URL` for asymmetric signing
  keys, or `SUPABASE_JWT_SECRET` / `JWT_SECRET` as the shared-secret fallback.
- API and Worker use `EVOLUTION_API_URL` and `EVOLUTION_API_KEY`. API also uses
  `EVOLUTION_WEBHOOK_URL` and `EVOLUTION_WEBHOOK_SECRET` to configure and
  authenticate provider callbacks.
- `API_CORS_ORIGINS` must be the exact browser origin, without a path or
  trailing slash. Do not use `*` in production.
- Never place secrets in Git, a browser `NEXT_PUBLIC_*` variable, screenshots,
  or unredacted logs. The Supabase service-role key is not needed by this
  browser-auth topology.

`WEBHOOK_SIGNING_SECRET` must be configured identically in API and Worker. It
encrypts outgoing webhook signing keys at rest and must remain stable while
those keys are stored. R2 credentials and backend
`SUPABASE_URL`/`SUPABASE_ANON_KEY` are not required by the current application
flow.

## 4. Authentication, CORS, and webhooks

Supabase Auth issues user tokens. The API validates tokens against the
configured project's JWKS endpoint when `SUPABASE_JWKS_URL` is present; the
JWKS endpoint must return keys and the Supabase signing algorithm must be
asymmetric (RS256 or ES256). For HS256, omit the JWKS URL and configure the
matching secret in Coolify. The Web URL/key and API JWKS URL must refer to the
same Supabase project.

In production, the API allows browser requests only from `API_CORS_ORIGINS`.
An absent or empty allowlist blocks browser-origin requests. CORS does not
control server-to-server webhook calls. Evolution callbacks must reach the
public API URL at `/v1/webhooks/evolution` and authenticate with the configured
webhook secret.

## 5. Database migrations and recovery

Prisma Client is generated during the Docker image build. Migrations are not
run at build time. The API image's startup command runs
`pnpm --filter @linyo/database prisma:migrate:deploy` before starting NestJS.
Do not manually run `prisma migrate dev` against production. If API startup
fails, inspect the API deployment logs for migration errors before deploying
other application revisions.

Coolify deploys Web, API, and Worker independently; there is no cross-resource
release transaction or guaranteed deployment order. Keep migrations
backward-compatible with currently running API and Worker containers. Prefer
add/backfill/transition/drop phases over destructive renames or removals.
Prisma does not automatically roll back an applied migration.

Before risky schema changes, require a verified restorable backup. If users
have written data after a migration, prefer a forward-fix rather than restoring
an older snapshot. A restore can discard newer writes and must follow a
recovery plan. Never use destructive restore flags without explicitly
establishing the target database and accepting the data-loss consequences.

## 6. Deploy and validation contract

A reviewed change merged to `main` starts separate Coolify deployments for all
three applications through the GitHub App webhook. GitHub Actions CI validates
changes but does not call Coolify. Protect `main` and require CI before merge.

After deployment, verify the merge SHA and completion of all three resources,
then follow the end-to-end smoke checklist in the
[production deployment runbook](07-production-deployment-runbook.md#10-smoke-tests-and-completion-criteria).
The API root `GET /` returns `Hello World!`. API and Web expose `GET /healthz`,
plus a Worker-only readiness listener on
`127.0.0.1:4100/healthz`. The Worker reports ready only after both BullMQ
workers connect. The Dockerfile defines image-level health checks for all
three targets; API's check does not probe PostgreSQL or Redis. Coolify reported
all three production apps healthy after deployment of commit `2143a66` on
2026-09-23. Continue to use functional smoke tests for database, queue, and
provider behavior beyond these readiness checks.

The Dockerfile scopes Turbo builds to each target and adds BuildKit cache
mounts for pnpm packages and Turbo task outputs. The Coolify baseline, forced
rebuild measurements, and remaining image-size work are recorded in the
[deployment runbook](07-production-deployment-runbook.md#111-build-performance-and-cache-benchmark).

AI agents must follow the production-control and release rules in
[`.agents/workflows/prepare-release.md`](../../.agents/workflows/prepare-release.md).
Do not use production MCP access to bypass that workflow.

## 7. Known operational gaps

As of `2026-09-23`:

- Both PostgreSQL databases have enabled daily Coolify dump schedules at
  `02:00 UTC`, with local retention set to 14 backups/14 days. S3 is disabled.
  No execution is recorded yet; confirm a successful dump and restore each
  database into a disposable target.
- A forced rebuild did not produce Turbo cache hits. Confirm task-cache reuse
  in a representative non-forced build on a new source SHA.
- API, Web, and Worker image export/unpack still take about 96–135s. Evaluate
  smaller runtime images while preserving API migration requirements.
- Production deploys automatically from `main`; there is no separate staging
  environment in the current topology.
- R2 variables are present in the local example, but active application use
  has not been established.

The deployment runbook contains the current follow-up steps and provider
configuration references.
