# Linyo CRM — EPIC-10 Runtime Contract

This document formalizes the runtime contract for Linyo CRM in production beta environments.

---

## 1. Objective

Define the technical requirements, service boundaries, environment variables, database migrations process, and CORS rules for the beta deployment without implementing containerization or provisioning infrastructure.

---

## 2. Beta Services and Components

The Linyo CRM application suite consists of the following services:

1. **Web App (`web`)**: Next.js client application (`apps/web`). Accessible to public browser traffic.
2. **API (`api`)**: NestJS backend application (`apps/api`). Accessible to public browser traffic (CORS-restricted) and public server-to-server webhooks.
3. **Worker (`worker`)**: NestJS standalone application (`apps/worker`). Private queue worker. No public route.
4. **Database (`postgres`)**: PostgreSQL database instance. Private networking only.
5. **Queue / Cache (`redis`)**: Redis queue backend for BullMQ. Private networking only.
6. **Authentication (`supabase`)**: Supabase Auth authentication service. External SaaS dependency.
7. **WhatsApp QR Provider (`evolution` - conditional)**: Evolution API service. Required only when inbox/WhatsApp synchronization feature testing is enabled. Private/internal access preferred.
8. **Object Storage (`R2` - conditional)**: Cloudflare R2 object storage. External cloud dependency.

---

## 3. Environment Variables Contract

All configuration in production beta is driven by environment variables. The monorepo contains a template in `.env.example` mapping all variables.

### 3.1 Web App (`apps/web`) env surface
- `NEXT_PUBLIC_API_URL`: Public backend API URL (e.g. `https://api.linyo.example.com`).
- `NEXT_PUBLIC_SUPABASE_URL`: Public Supabase URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Public Supabase anonymous client key.
- `NODE_ENV`: Must be set to `production` in host environments.
- `PORT`: Frontend port (defaults to `3000`).

### 3.2 API (`apps/api`) env surface
- `PORT`: Backend listener port (defaults to `4000`).
- `NODE_ENV`: Must be set to `production`.
- `DATABASE_URL`: Production PostgreSQL database connection string.
- `REDIS_URL`: Production Redis queue connection URL.
- `SUPABASE_JWKS_URL`: URL to fetch Supabase JSON Web Key Set for token signature verification.
- `SUPABASE_JWT_SECRET`: Fallback Supabase JWT secret.
- `JWT_SECRET`: Local internal API JWT secret.
- `API_PUBLIC_URL`: Public API endpoint URL.
- `API_CORS_ORIGINS`: Comma-separated list of allowed browser domains (e.g. `https://app.linyo.example.com`).
- `EVOLUTION_API_URL` (conditional): Base URL of Evolution API instance.
- `EVOLUTION_API_KEY` (conditional): Security API key of Evolution instance.
- `EVOLUTION_WEBHOOK_URL` (conditional): Callback URL for Evolution API to push webhook events.
- `EVOLUTION_WEBHOOK_SECRET` (conditional): Secret token for validating Evolution webhook requests.
- `R2_ENDPOINT` (conditional): Cloudflare R2 endpoint URL.
- `R2_ACCESS_KEY_ID` (conditional): Access key ID for storage bucket.
- `R2_SECRET_ACCESS_KEY` (conditional): Secret key for storage bucket.
- `R2_BUCKET_NAME` (conditional): Target bucket name.
- `WEBHOOK_SIGNING_SECRET`: Secret key for signing outgoing webhooks.

### 3.3 Worker (`apps/worker`) env surface
- `NODE_ENV`: Must be set to `production`.
- `DATABASE_URL`: PostgreSQL connection string.
- `REDIS_URL`: Redis queue connection string.
- `EVOLUTION_API_URL` (conditional): Evolution instance API URL.
- `EVOLUTION_API_KEY` (conditional): Evolution instance key.

---

## 4. Public Routing and CORS Rules

### 4.1 Expected Public Routing URL Mapping
- **`APP_PUBLIC_URL`**: Public URL of the frontend (e.g. `https://app.linyo.example.com`).
- **`API_PUBLIC_URL`**: Public URL of the API backend (e.g. `https://api.linyo.example.com`).
- **`NEXT_PUBLIC_API_URL`**: Must point to `API_PUBLIC_URL`.
- **`EVOLUTION_WEBHOOK_URL`**: Must point to `API_PUBLIC_URL/v1/webhooks/evolution`.

### 4.2 CORS Behavior
Browser-level Cross-Origin Resource Sharing (CORS) restricts which domains can query the NestJS API.
- **`API_CORS_ORIGINS` configured**: NestJS API parses the comma-separated origins, trims spaces, and configures them as allowed origins.
- **`NODE_ENV === "production"` and `API_CORS_ORIGINS` absent**: Browser-based CORS requests are blocked globally (`origin: false`) and a warning is printed to stdout. This prevents unsafe open policies in production.
- **`NODE_ENV !== "production"` (Local dev) and `API_CORS_ORIGINS` absent**: Standard open development configuration applies.

> [!IMPORTANT]
> `API_CORS_ORIGINS` must use exact origins, without paths and preferably without trailing slash. Example: `https://app.example.com`, not `https://app.example.com/`.
> Do not use `*` in beta production.

> [!NOTE]
> Webhook integrations (incoming webhooks from third-parties, Evolution callbacks) perform **server-to-server** requests. They do not run inside a browser sandboxed context and are therefore completely unaffected by browser CORS policies.

---

## 5. Database Migrations Contract

Database migrations in production beta are handled strictly via Prisma.

### 5.1 Migration Execution Command
To apply database schema changes in production, the following script has been added:
```bash
pnpm --filter @linyo/database prisma:migrate:deploy
```
This script runs `prisma migrate deploy` to apply already committed migrations in production/beta without using the development-oriented migrate dev flow.

### 5.2 Safety Guardrails
- **Use `prisma migrate deploy` in beta production to apply committed migrations.**
- **Do not use `prisma migrate dev` in beta production.** Running `prisma migrate dev` on a production/beta database will fail in non-interactive environments, prompts for database reset, and risks data loss.
- Always apply migrations prior to updating/restarting the backend API and worker services to ensure database compatibility with the newer application bundle.

---

## 6. Containerization and Deploy Artifacts

### 6.1 Deployment Strategy
Linyo CRM uses **Option A: 1 App per Service** as the deployment strategy in Coolify.
- **Web App (`web`)** and **API Backend (`api`)** are deployed as separate public applications, each with auto-generated SSL certificates mapped by Coolify/Traefik.
- **Worker (`worker`)** is deployed as an isolated background service with no listener ports or public routing.
- **PostgreSQL** and **Redis** are kept as private services on the internal network.

### 6.2 Monorepo Multi-stage Dockerfile
A single multi-stage `./Dockerfile` is located at the root of the repository, accepting the monorepo root as its build context. It exposes three distinct target stages to build and run the services:
- **`web`**: Next.js client, running `pnpm --filter @linyo/web start` (Port 3000).
- **`api`**: NestJS API server, running `pnpm --filter @linyo/api start:prod` (Port 4000).
- **`worker`**: Background queue worker, running `pnpm --filter @linyo/worker start:prod`.

### 6.3 Prisma Client Generation
The Prisma client is generated during the Docker image build phase (`pnpm --filter @linyo/database prisma:generate`). Database migrations are **not** executed inside the Docker build phase; they must be run as a separate runtime/deploy operation using:
```bash
pnpm --filter @linyo/database prisma:migrate:deploy
```

---

## 7. Gaps and Out-of-Scope Gaps

The following capabilities are excluded from the current scope of the runtime contract:
- Production Docker Compose files.
- Actual Coolify deployment configuration.
- Real production database backup configuration.
- Actual provisioning of beta VPS hosts or DNS domains.
