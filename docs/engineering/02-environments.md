# Linyo CRM — Environments

Status: `draft`  
Product: **Linyo**  
Repository: `linyo-crm`  
Scope: MVP

---

## 1. Purpose

This document defines how Linyo separates environments, credentials, databases, storage, third-party services and AI agent access.

It should guide:

- local development;
- dev resources;
- staging resources;
- production resources;
- MCP configuration;
- Supabase setup;
- R2 setup;
- database setup;
- deployment rules.

Main rule:

> Local and AI-assisted development must never touch production resources.

---

## 2. Environment list

Linyo should support these environments:

```txt
local
dev
staging
production
```

During early MVP, `staging` may be deferred, but the architecture should not prevent adding it later.

---

## 3. Environment responsibilities

## 3.1 `local`

Runs on the developer machine.

Used for:

```txt
daily development
AI agent coding
local tests
local database experiments
local Docker services
mocking providers
testing migrations before shared environments
```

Rules:

- local must not use production credentials;
- local must not access production database;
- local must not access production R2 bucket;
- local must not access production Supabase project;
- local may use Docker for Postgres, Redis and Evolution;
- local may use MCPs.

---

## 3.2 `dev`

Shared development environment.

Used for:

```txt
testing features before production
testing integrations with dev credentials
testing frontend/backend deployment
testing auth against a shared dev Supabase project
testing R2 dev bucket
```

Rules:

- dev can have fake/test data;
- dev must not contain real customer production data;
- dev credentials must be separate from production;
- MCP access to dev is allowed only when explicitly configured and safe.

---

## 3.3 `staging`

Pre-production environment.

Used for:

```txt
release validation
migration rehearsal
production-like testing
QA before deploy
testing webhook contracts
testing user docs
```

Rules:

- staging should be as close as possible to production;
- staging should use separate credentials;
- staging should not use production database;
- staging may be skipped in earliest MVP, but should be added before scale.

---

## 3.4 `production`

Real customer environment.

Used for:

```txt
real users
real CRM data
real WhatsApp connections
real files
real webhooks
real billing in the future
```

Rules:

- production must never be accessed by local MCPs;
- production secrets must not be stored in the repo;
- production database must not be used for development;
- production resources must have backups;
- production deploys should be tied to a release version and git SHA.

---

## 4. Environment matrix

| Resource | local | dev | staging | production |
|---|---|---|---|---|
| Postgres | Docker local | Shared dev DB | Staging DB | Production DB |
| Redis | Docker local | Shared dev Redis | Staging Redis | Production Redis |
| Supabase Auth | Local or dev project | Dev project | Staging project | Production project |
| R2 bucket | Dev bucket or local mock | Dev bucket | Staging bucket | Production bucket |
| Evolution | Docker local | Dev instance | Staging instance | Production instance |
| MCP access | Allowed | Limited | Avoid | Forbidden |
| Real customer data | No | No | Avoid/anonymized | Yes |
| Deploy automation | No | Optional | Recommended | Coolify auto-deploy from `main` |

---

## 5. Local development

Preferred local setup:

```txt
Docker:
  postgres
  redis
  evolution-api

Local processes:
  apps/web
  apps/api
  apps/worker
  apps/docs
```

Reason:

- better hot reload;
- easier debugging;
- infra remains isolated;
- agents can work locally without production access.

Expected future command:

```bash
pnpm dev
```

Expected infra command:

```bash
docker compose -f infra/docker/docker-compose.local.yml up -d
```

The database integration suite uses this local Postgres instance. Before
running it, apply the repository migrations and use only the local database:

```bash
pnpm --filter @linyo/database prisma:migrate:deploy
pnpm --filter @linyo/database test:integration
```

It must never be pointed at dev, staging or production. The suite creates
isolated fake workspaces and removes them after each run.

---

## 6. Environment variables

Each environment must have its own variables.

Required files:

```txt
.env.example
.env.local
```

Rules:

- `.env.example` is committed.
- `.env.local` is not committed.
- `.env.production` is not committed.
- real secrets are never committed.
- GitHub Actions secrets are stored in GitHub, not in the repo.
- VPS secrets are stored on the VPS, not in Git.

---

## 7. `.env.example` groups

The `.env.example` file should group variables like this:

```txt
# App
APP_ENV=
APP_URL=
API_URL=
DOCS_URL=

# Database
DATABASE_URL=

# Redis
REDIS_URL=

# Supabase
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_JWKS_URL=
SUPABASE_SERVICE_ROLE_KEY=

# Evolution
EVOLUTION_API_URL=
EVOLUTION_API_KEY=
EVOLUTION_WEBHOOK_URL=

# Cloudflare R2
R2_ENDPOINT=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
R2_PUBLIC_URL=

# Webhooks
WEBHOOK_SIGNING_SECRET=

# Realtime
WEBSOCKET_ALLOWED_ORIGINS=
```

Important:

```txt
SUPABASE_SERVICE_ROLE_KEY must never be exposed to frontend.
R2_SECRET_ACCESS_KEY must never be exposed to frontend.
WEBHOOK_SIGNING_SECRET is shared only by API and Worker, must be at least 32 bytes,
and must remain stable while encrypted outgoing webhook secrets are stored.
EVOLUTION_API_KEY must never be exposed to frontend.
EVOLUTION_WEBHOOK_URL must point to a server-reachable `/v1/webhooks/evolution` endpoint.
```

---

## 8. Database environments

## 8.1 Local database

Use Docker Postgres.

Rules:

- local database can be reset often;
- local database may use seed data;
- local migrations must be tested before pushing;
- local DB can be accessed by MCPs if useful.

---

## 8.2 Dev database

Shared dev database.

Rules:

- no production customer data;
- safe for testing;
- credentials separate from production;
- can be reset if necessary, but with communication.

---

## 8.3 Production database

Initial MVP production database may run on the VPS.

Rules:

- must have backups;
- migrations must be applied through controlled deploy process;
- do not run destructive queries manually;
- never connect AI MCPs directly to production;
- production connection strings must not be copied into local configs.

Future improvement:

```txt
Move production Postgres to managed service or separate VPS when revenue allows.
```

---

## 9. Supabase Auth environments

Supabase Auth handles identity and sessions.

Linyo still controls:

```txt
users
workspaces
workspace_members
roles
permissions
```

## 9.1 Local

Options:

```txt
Supabase local via CLI
or Supabase dev project
```

For MVP, either is acceptable.

Preferred:

```txt
Use Supabase dev project first if it reduces setup time.
```

But never use production Supabase in local development.

## 9.2 Dev

Create a separate Supabase project for dev if possible.

## 9.3 Production

Production Supabase project must be separate.

Rules:

- production project keys must not be used by MCPs;
- service role key must never go to frontend;
- use project-specific allowed redirect URLs;
- keep dev/staging/prod callback URLs separated.

---

## 10. Cloudflare R2 environments

Use separate buckets.

Suggested buckets:

```txt
linyo-dev
linyo-staging
linyo-prod
```

Early MVP can use:

```txt
linyo-dev
linyo-prod
```

Rules:

- local/dev should not write to prod bucket;
- production files should not be public by default;
- prefer signed URLs for sensitive files;
- use separate credentials where possible;
- avoid committing bucket credentials.

Use cases:

```txt
WhatsApp media
spreadsheet imports
future exports
avatars if needed
```

---

## 11. Evolution environments

Evolution is used for WhatsApp QR.

## 11.1 Local

Run Evolution with Docker.

Use local/test WhatsApp number if needed.

Rules:

- do not use customer production numbers in local;
- do not expose local Evolution publicly unless necessary;
- local Evolution is for development and payload testing.

## 11.2 Dev

Dev Evolution instance may be used for integration testing.

## 11.3 Production

Production Evolution instance handles real customer sessions.

Rules:

- protect Evolution API strongly;
- do not expose publicly if avoidable;
- prefer Docker internal network access from API/worker;
- if exposed, use token and network restrictions where possible;
- monitor disconnections and errors.

---

## 12. MCP access policy

MCPs are local development tools.

Allowed:

```txt
local codebase access
local docs access
local Docker services
local/dev Supabase where safe
local/dev database where safe
local Playwright browser testing
GitHub repo access with limited scopes
Context7 documentation lookup
```

Forbidden:

```txt
production database
production Supabase project
production R2 bucket
production Evolution instance
production VPS SSH
production secrets
customer data
```

Recommended MCPs:

```txt
Context7
Playwright MCP
GitHub MCP with limited toolsets
Supabase MCP for dev/read-only when possible
Docker MCP optional
Prisma/Postgres MCP local-only if used
```

Rules:

- never commit real MCP config with secrets;
- document recommended setup in `docs/engineering/03-mcp-setup.md`;
- use least privilege;
- prefer read-only where possible;
- disable MCPs that are not needed for the current task.

---

## 13. GitHub environments and secrets

Use GitHub Secrets for CI/CD.

Potential environments:

```txt
dev
staging
production
```

Secrets should be scoped to the environment when possible.

Examples:

```txt
DEV_DATABASE_URL
PRODUCTION_DATABASE_URL
R2_ACCESS_KEY_ID
R2_SECRET_ACCESS_KEY
SUPABASE_SERVICE_ROLE_KEY
VPS_SSH_KEY
```

Rules:

- do not expose production secrets in PRs;
- do not print secrets in CI logs;
- protect `main` and require review/CI because each merge triggers production
  deployment through Coolify's GitHub App webhook;
- preserve human approval for production changes in the release workflow.

---

## 14. Deployment environments

## 14.1 Current beta production

Current production beta target:

```txt
VPS + Coolify
```

As-built resources:

```txt
linyo-web (Dockerfile target: web; public HTTPS)
linyo-api (Dockerfile target: api; public HTTPS)
linyo-worker (Dockerfile target: worker; private, no port)
linyo-postgres (private PostgreSQL)
linyo-redis (private Redis)
linyo-evolution-postgres (private PostgreSQL for Evolution)
linyo-evolution (separate Coolify Service, private Evolution API)
Supabase Auth (external)
```

All Coolify resources use the same production project, environment, server and
destination. The GitHub App integration deploys each application from `main`.
The complete setup, runtime variable matrix, first-deploy sequence and smoke
tests live in the [production deployment runbook](07-production-deployment-runbook.md).
The repository's `docker-compose.coolify.yml` is a separate single-stack
alternative; do not combine its service DNS names with the split-resource
production topology.

## 14.2 Future improvement

When revenue allows, consider separating:

```txt
managed Postgres or separate DB VPS
managed Redis or separate Redis
dedicated Evolution instance
R2 when an application feature starts using object storage
```

---

## 15. Backups

Production must have backups.

As of 2026-09-23, both production PostgreSQL databases have enabled Coolify
dump schedules at `02:00 UTC`, with local retention set to 14 backups/14 days.
S3 storage is disabled, and neither schedule has an execution recorded yet.
Confirm the first dumps succeed and restore each database into a disposable
target before relying on these backups. See the
[production deployment runbook](07-production-deployment-runbook.md#13-known-operational-gaps-to-close).

Minimum MVP backup requirements:

```txt
daily Postgres backup
backup retention
manual restore procedure documented
R2 files retained
.env/secrets backed up securely outside Git
```

Future improvements:

```txt
automated backup verification
point-in-time recovery
offsite backups
restore drills
```

---

## 16. Data safety rules

Never use production customer data in:

```txt
local
dev
agent experiments
screenshots for docs
public examples
tests
seed data
```

Use fake data.

Example fake data:

```txt
João Silva
Maria Souza
Curso X
Clínica Exemplo
+5582999999999
```

If production data is needed for debugging, anonymize it first.

---

## 17. Environment naming convention

Use `APP_ENV`:

```txt
local
dev
staging
production
```

Do not use ambiguous names like:

```txt
test
prod2
new-prod
real
```

---

## 18. Branch/environment relationship

Recommended target once staging and a release-based production process exist:

```txt
local = any branch
dev = main or selected test branch
staging = release candidate/tag
production = release tag
```

During early MVP:

```txt
local = development
production = Coolify automatic deploy from main after merge
```

This beta configuration is the current as-built behavior. Add staging before
adopting the future release-based model.

---

## 19. Environment-specific docs

Docs should clearly say which environment a setup applies to.

Examples:

```txt
Local setup
Dev setup
Production deploy
Production backup
MCP local setup
```

Avoid mixing production instructions into local quickstart.

---

## 20. Acceptance criteria

This environment strategy is considered valid when:

- `.env.example` exists;
- `.env.local` is ignored by Git;
- Docker local can run Postgres and Redis;
- Supabase dev/prod separation is documented;
- R2 dev/prod bucket separation is documented;
- MCPs are documented as local/dev only;
- production access rules are explicit;
- backup requirements are documented;
- agents can understand which resources they may access.

---

## 21. Summary

```txt
Use local Docker for Postgres, Redis and Evolution.
Use Supabase Auth, but separate dev and production projects.
Use separate R2 buckets for dev and production.
Use MCPs only for local/dev.
Never connect agents to production.
Keep secrets out of Git.
Run production on VPS with Coolify; use the production runbook.
Add staging before broader production use.
Confirm the scheduled production backups run and can be restored.
```
