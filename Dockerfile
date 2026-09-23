# Base stage with Node.js and system dependencies
FROM node:24-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

# Install openssl and ca-certificates (required for Prisma and database connection)
RUN apt-get update && apt-get install -y \
    openssl \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

RUN corepack enable

WORKDIR /app

# Copy monorepo configuration files
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json ./

# Copy package.json files for all workspaces to cache dependency installation layer
COPY apps/web/package.json ./apps/web/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY apps/worker/package.json ./apps/worker/package.json
COPY apps/docs/package.json ./apps/docs/package.json
COPY packages/config/package.json ./packages/config/package.json
COPY packages/database/package.json ./packages/database/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/whatsapp-provider/package.json ./packages/whatsapp-provider/package.json

# Install all dependencies
RUN pnpm config set store-dir /pnpm/store
RUN --mount=type=cache,id=linyo-pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts

# Shared source stage. App targets run only the build tasks they need below.
FROM base AS build-base
COPY . .

# Stage: web (Next.js client)
FROM build-base AS web
# Next.js embeds NEXT_PUBLIC_* values during its production build. Coolify
# supplies these as Docker build arguments for the web target.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
RUN --mount=type=cache,id=linyo-turbo-cache,target=/app/.turbo \
    pnpm exec turbo run build --filter=@linyo/web...
ENV NODE_ENV=production
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then((response) => process.exit(response.status === 200 ? 0 : 1)).catch(() => process.exit(1))"
CMD ["pnpm", "--filter", "@linyo/web", "start"]

# Stage: api (NestJS API server)
FROM build-base AS api
RUN pnpm --filter @linyo/database prisma:generate
RUN --mount=type=cache,id=linyo-turbo-cache,target=/app/.turbo \
    pnpm exec turbo run build --filter=@linyo/api...
ENV NODE_ENV=production
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=180s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/healthz').then((response) => process.exit(response.status === 200 ? 0 : 1)).catch(() => process.exit(1))"
CMD ["sh", "-c", "pnpm --filter @linyo/database prisma:migrate:deploy && exec pnpm --filter @linyo/api start:prod"]

# Stage: worker (BullMQ worker)
FROM build-base AS worker
RUN pnpm --filter @linyo/database prisma:generate
RUN --mount=type=cache,id=linyo-turbo-cache,target=/app/.turbo \
    pnpm exec turbo run build --filter=@linyo/worker...
ENV NODE_ENV=production
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4100/healthz').then((response) => process.exit(response.status === 200 ? 0 : 1)).catch(() => process.exit(1))"
CMD ["pnpm", "--filter", "@linyo/worker", "start:prod"]
