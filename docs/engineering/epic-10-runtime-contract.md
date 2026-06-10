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
- **Do not use `prisma migrate dev` in beta production.** Running `prisma migrate dev` on a production/beta database will fail in non-interactive environments, prompts for database reset, and risks database table resets or data loss.

### 5.3 Pre-Migration Backup Protocol
A database backup must be taken prior to executing any migrations in the production beta environment. Depending on where the database is hosted, use one of the following approaches:

#### Option A: PostgreSQL running as a container or Coolify service on the VPS
Create a backup directory on the host and run `pg_dump` via the Docker container. Use placeholders for container name, database user, and database name:
```bash
mkdir -p ./backups

docker exec <postgres_container> pg_dump \
  -U <db_user> \
  -d <db_name> \
  -Fc > ./backups/linyo-beta-$(date +%Y%m%d-%H%M%S).dump
```

#### Option B: Managed external PostgreSQL
Use standard client backup tools or pg_dump pointing to the database URI:
```bash
pg_dump <DATABASE_URL> -Fc > ./backups/linyo-beta-$(date +%Y%m%d-%H%M%S).dump
```

### 5.4 Deployment Timing
- The desired operational flow is: database migrations must be executed **prior** to the actual swapping of the API and Worker container versions.
- If the migration fails, the operator must abort the deployment process and keep the current running version active.
- The exact behavior of pre-deploy hooks or commands within Coolify must be validated during the first live beta deployment.

### 5.5 Database Rollback & Forward-Fix Protocol
Database schema updates are not automatically rolled back by Prisma. If a migration failure or application incompatibility requires recovery, apply one of these strategies:

#### Strategy A: Database Restore (Destructive Rollback)
- **Only consider restoring the database if the deployment failed BEFORE any new production data was written to the database.**
- Database restoration is a highly destructive operation. It requires establishing a maintenance window or temporarily locking writes.
- To restore a custom format dump file:
```bash
cat ./backups/<backup_file>.dump | docker exec -i <postgres_container> pg_restore \
  -U <db_user> \
  -d <db_name> \
  --clean \
  --if-exists
```
> [!CAUTION]
> Using the `--clean --if-exists` flags drops database objects before recreating them. This will delete existing tables and data. Use with extreme caution.

#### Strategy B: Forward-Fix (Preferred for Active Environments)
- If users have already written new or modified records on the updated schema, a database restore is not viable.
- Roll forward by creating and committing a new Prisma migration that explicitly reverts the broken schema changes or fixes the incompatibility.

### 5.6 Backward-Compatibility Guardrails
To prevent downtime when migrations run prior to the container upgrades, migrations should remain backward-compatible:
- Add new columns as **nullable** first, then backfill them, and only make them required in a subsequent release.
- Avoid renaming columns or tables destructively. Use a transition phase (add new column, copy data, read/write to both, then drop old column).
- Avoid dropping columns or tables without a verified backup and confirmation that no running container is accessing them.
- Ensure the existing running API and Worker containers do not break immediately when the database schema changes before the deployment completes.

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

---

## 8. Post-Deployment Smoke Test & Operator Checklist

### 8.1 Operator Release Checklist
Perform these steps for each production beta release:
1. Announce the maintenance window or warning message to beta users.
2. Execute a manual database backup (per Section 5.3).
3. Run migrations using `pnpm --filter @linyo/database prisma:migrate:deploy`.
4. Deploy the Worker background container.
5. Deploy the API and Web App containers in Coolify.
6. Perform the smoke test checklist.
7. Monitor application and database logs for errors.

### 8.2 Post-Deployment Smoke Test Checklist
Run these verification checks immediately after deployment to validate the environment:
- **API Status**: Verify the backend responds through a known existing endpoint, or add a dedicated health endpoint in a future PR before relying on `/v1/health`.
- **Worker Status**: Check Worker container logs to verify successful database and Redis/BullMQ connections with no repeating connection error loops.
- **Client Access**: Load the login page, sign in successfully, and verify active workspace loading.
- **Data Persistence**: Create a new contact, view the contact details, and verify that the contact creation event is recorded in the timeline.
- **Pipeline Activity**: Create a basic opportunity/deal and move it through the funnel (if pipeline logic is enabled).
- **Incoming Webhook Ingestion**:
  1. Post a test payload to `/v1/webhooks/incoming/<token>` using curl.
  2. Verify that the webhook log records the incoming event.
  3. Verify that the background worker picked up the event.
  4. Confirm that the test Contact and corresponding `LeadEvent` were created in the database.
- **Browser CORS Verification**: Verify that queries from the Web client domain (e.g. `app.example.com`) to the API domain (e.g. `api.example.com`) do not raise CORS errors in the browser console.
- **Logs Inspection**: Check the Coolify logs panel for both API and Worker to ensure no recurring runtime errors are being thrown.

---

## 9. Coolify Service Configuration Checklist

This checklist provides standard procedures for configuring Linyo CRM within a Coolify environment for the beta production release. 

> [!NOTE]
> All domain names listed below (e.g., `app.<domain>`, `api.<domain>`) are placeholders. The final domain mapping will be decided and configured during live deployment.

---

### 9.1 Coolify Application Resources Setup

The monorepo contains a single Dockerfile in the root. The operator must create three separate Application resources in Coolify, all pointing to the same repository:

#### 1. Web App
- [ ] **Resource Type**: Application
- [ ] **Build Context**: `.`
- [ ] **Dockerfile Path**: `./Dockerfile`
- [ ] **Docker Build Target**: `web`
- [ ] **Public Route**: Yes
- [ ] **Suggested Domain**: `https://app.<domain>` (or `https://app.example.com`)
- [ ] **Port**: `3000`

#### 2. API App
- [ ] **Resource Type**: Application
- [ ] **Build Context**: `.`
- [ ] **Dockerfile Path**: `./Dockerfile`
- [ ] **Docker Build Target**: `api`
- [ ] **Public Route**: Yes
- [ ] **Suggested Domain**: `https://api.<domain>` (or `https://api.example.com`)
- [ ] **Port**: `4000`

#### 3. Worker App
- [ ] **Resource Type**: Application configured as a private/background runtime
- [ ] **Build Context**: `.`
- [ ] **Dockerfile Path**: `./Dockerfile`
- [ ] **Docker Build Target**: `worker`
- [ ] **Public Route**: No (Private service)
- [ ] **Port**: None (No port should be exposed)
- [ ] **Validation Note**: Coolify's handling of services without an exposed port must be validated during the initial deployment to ensure the container starts and runs continuously without healthy/ready port-check failures.

---

### 9.2 Database and Redis Topology Options

Before deploying the applications, the backing databases must be provisioned. Choose one of the following two options:

*   **Option A: Coolify Managed/Private Postgres & Redis**
    *   Create Postgres and Redis services directly in the Coolify dashboard.
    *   Ensure they are bound to the same private network as the Web, API, and Worker applications.
*   **Option B: External Managed Postgres & Redis**
    *   Use external database providers (e.g., Supabase PostgreSQL, AWS RDS, Upstash Redis).

#### Security and Integrity Guardrails:
- [ ] **Private Networking**: Ensure PostgreSQL does not expose its port publicly.
- [ ] **Private Networking**: Ensure Redis does not expose its port publicly.
- [ ] **Connectivity**: Confirm that both the API App and Worker App can reach `DATABASE_URL` and `REDIS_URL`.
- [ ] **Backups**: Define a backup strategy and schedule before real users start writing production data.

---

### 9.3 Environment Variables by Service

Configure the following environment variables in the Coolify settings panel for each respective service:

#### 1. Web App (`web`)
- [ ] `NODE_ENV=production`
- [ ] `PORT=3000`
- [ ] `NEXT_PUBLIC_API_URL=https://api.<domain>`
- [ ] `NEXT_PUBLIC_SUPABASE_URL=<supabase_project_url>`
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase_anon_key>`

#### 2. API App (`api`)
- [ ] `NODE_ENV=production`
- [ ] `PORT=4000`
- [ ] `DATABASE_URL=<postgres_connection_url>`
- [ ] `REDIS_URL=<redis_connection_url>`
- [ ] `SUPABASE_JWKS_URL=<supabase_jwks_url>`
- [ ] `SUPABASE_JWT_SECRET=<supabase_jwt_secret>`
- [ ] `JWT_SECRET=<internal_jwt_secret>`
- [ ] `API_PUBLIC_URL=https://api.<domain>`
- [ ] `API_CORS_ORIGINS=https://app.<domain>`
- [ ] `WEBHOOK_SIGNING_SECRET=<webhook_signing_secret>`
- [ ] **Conditional (Evolution API)**:
    *   `EVOLUTION_API_URL=<evolution_api_url>`
    *   `EVOLUTION_API_KEY=<evolution_api_key>`
    *   `EVOLUTION_WEBHOOK_URL=https://api.<domain>/v1/webhooks/evolution`
    *   `EVOLUTION_WEBHOOK_SECRET=<evolution_webhook_secret>`
- [ ] **Conditional (Storage/R2)**:
    *   `R2_ENDPOINT=<r2_endpoint_url>`
    *   `R2_ACCESS_KEY_ID=<r2_access_key>`
    *   `R2_SECRET_ACCESS_KEY=<r2_secret_key>`
    *   `R2_BUCKET_NAME=<r2_bucket_name>`

#### 3. Worker App (`worker`)
- [ ] `NODE_ENV=production`
- [ ] `DATABASE_URL=<postgres_connection_url>`
- [ ] `REDIS_URL=<redis_connection_url>`
- [ ] **Conditional (Evolution API)**:
    *   `EVOLUTION_API_URL=<evolution_api_url>`
    *   `EVOLUTION_API_KEY=<evolution_api_key>`

---

### 9.4 Evolution API Integration Decision

The team has decided to proceed with **Path A: Evolution/WhatsApp Included in First Beta Slice**. Integrating the live WhatsApp inbox is essential for validating the core CRM value proposition.

#### Integration Checklist & Guidelines:
- [ ] **Mandatory Setup**: Evolution API must be provisioned and configured prior to or alongside the first live beta deployment.
- [ ] **Mandatory Environment Variables**: `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_WEBHOOK_URL`, and `EVOLUTION_WEBHOOK_SECRET` are strictly required environment variables for the initial beta deployment.
- [ ] **Webhook Target**: Configure `EVOLUTION_WEBHOOK_URL` to point to:
    ```txt
    https://api.<domain>/v1/webhooks/evolution
    ```
- [ ] **Public Exposure Isolation**: Review the network isolation model of the Evolution instance carefully. Evolution should only be exposed publicly as much as required to process webhooks and must not be unnecessarily accessible to the public internet.
- [ ] **Required Smoke Test Scope**: Ensure the post-deployment smoke test validates:
  - Connection and setup status of the Evolution provider instance.
  - Inbound webhook intake from Evolution to the API backend.
  - Real-time WhatsApp message sync to the inbox (if possible).
  - Outbound message dispatch from the inbox (if possible).
  - Web and API logs to ensure no webhook routing or authentication errors occur.

---

### 9.5 Migration and Smoke Test Checklist

Use this checklist to run operational tasks during deployments. For details, refer to the respective contract sections:

- [ ] **Manual Database Backup**: Perform a database backup (Option A or Option B) prior to running migrations. Refer to the backup protocols in [Section 5.3](#53-pre-migration-backup-protocol).
- [ ] **Execute Migrations**: Run the production deployment migration command:
    ```bash
    pnpm --filter @linyo/database prisma:migrate:deploy
    ```
    Refer to [Section 5.1](#51-migration-execution-command).
- [ ] **Sequence Container Deploys**: Deploy Worker and API after migrations, then deploy Web. If the release changes job payloads or queue behavior, validate the correct API/Worker order before deploying. Refer to the release sequence in [Section 8.1](#81-operator-release-checklist).
- [ ] **Post-Deploy Smoke Test**: Validate health, auth, contacts creation, and CORS. Refer to the smoke test checks in [Section 8.2](#82-post-deployment-smoke-test-checklist).

