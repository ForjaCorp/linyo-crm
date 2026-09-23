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
RUN pnpm install --frozen-lockfile --ignore-scripts

# Builder stage to build the code and generate the database client
FROM base AS builder
COPY . .

# Next.js embeds NEXT_PUBLIC_* values during its production build. Coolify
# supplies these as Docker build arguments for the web target.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY

# Generate Prisma Client
RUN pnpm --filter @linyo/database prisma:generate

# Build all monorepo applications using Turborepo
RUN pnpm build

# Stage: web (Next.js client)
FROM builder AS web
ENV NODE_ENV=production
EXPOSE 3000
CMD ["pnpm", "--filter", "@linyo/web", "start"]

# Stage: api (NestJS API server)
FROM builder AS api
ENV NODE_ENV=production
EXPOSE 4000
CMD ["sh", "-c", "pnpm --filter @linyo/database prisma:migrate:deploy && exec pnpm --filter @linyo/api start:prod"]

# Stage: worker (BullMQ worker)
FROM builder AS worker
ENV NODE_ENV=production
CMD ["pnpm", "--filter", "@linyo/worker", "start:prod"]
