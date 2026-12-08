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

# Each app installs only its own dependencies. The final stages carry production
# dependencies and build output, which keeps image export fast.
RUN pnpm config set store-dir /pnpm/store

# Stage: web (Next.js client)
FROM base AS web-build
RUN --mount=type=cache,id=linyo-pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --filter linyo-crm --filter @linyo/web...
COPY . .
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

FROM base AS web
ENV NODE_ENV=production
RUN --mount=type=cache,id=linyo-pnpm-store,target=/pnpm/store \
    pnpm install --prod --frozen-lockfile --ignore-scripts --filter @linyo/web...
COPY --from=web-build /app/apps/web/.next ./apps/web/.next
COPY --from=web-build /app/apps/web/next.config.ts ./apps/web/next.config.ts
EXPOSE 3000
COPY --from=web-build /app/apps/web/public ./apps/web/public
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then((response) => process.exit(response.status === 200 ? 0 : 1)).catch(() => process.exit(1))"
CMD ["pnpm", "--filter", "@linyo/web", "start"]

# Stage: api (NestJS API server)
FROM base AS api-build
RUN --mount=type=cache,id=linyo-pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --filter linyo-crm --filter @linyo/api...
COPY . .
RUN pnpm --filter @linyo/database prisma:generate
RUN --mount=type=cache,id=linyo-turbo-cache,target=/app/.turbo \
    pnpm exec turbo run build --filter=@linyo/api...

FROM base AS api
ENV NODE_ENV=production
RUN --mount=type=cache,id=linyo-pnpm-store,target=/pnpm/store \
    pnpm install --prod --frozen-lockfile --ignore-scripts --filter @linyo/api...
COPY --from=api-build /app/packages/database/prisma ./packages/database/prisma
COPY --from=api-build /app/packages/database/dist ./packages/database/dist
COPY --from=api-build /app/packages/shared/src ./packages/shared/src
COPY --from=api-build /app/packages/shared/dist ./packages/shared/dist
COPY --from=api-build /app/packages/whatsapp-provider/dist ./packages/whatsapp-provider/dist
COPY --from=api-build /app/apps/api/dist ./apps/api/dist
RUN pnpm --filter @linyo/database prisma:generate
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/healthz').then((response) => process.exit(response.status === 200 ? 0 : 1)).catch(() => process.exit(1))"
CMD ["sh", "-c", "pnpm --filter @linyo/database prisma:migrate:deploy && exec pnpm --filter @linyo/api start:prod"]

# Stage: worker (BullMQ worker)
FROM base AS worker-build
RUN --mount=type=cache,id=linyo-pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --filter linyo-crm --filter @linyo/worker...
COPY . .
RUN pnpm --filter @linyo/database prisma:generate
RUN --mount=type=cache,id=linyo-turbo-cache,target=/app/.turbo \
    pnpm exec turbo run build --filter=@linyo/worker...

FROM base AS worker
ENV NODE_ENV=production
RUN --mount=type=cache,id=linyo-pnpm-store,target=/pnpm/store \
    pnpm install --prod --frozen-lockfile --ignore-scripts --filter @linyo/worker...
COPY --from=worker-build /app/packages/database/prisma ./packages/database/prisma
COPY --from=worker-build /app/packages/database/dist ./packages/database/dist
COPY --from=worker-build /app/packages/shared/src ./packages/shared/src
COPY --from=worker-build /app/packages/shared/dist ./packages/shared/dist
COPY --from=worker-build /app/packages/whatsapp-provider/dist ./packages/whatsapp-provider/dist
COPY --from=worker-build /app/apps/worker/dist ./apps/worker/dist
RUN pnpm --filter @linyo/database prisma:generate
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4100/healthz').then((response) => process.exit(response.status === 200 ? 0 : 1)).catch(() => process.exit(1))"
# The worker may be deployed before the api, so it applies pending migrations too.
CMD ["sh", "-c", "pnpm --filter @linyo/database prisma:migrate:deploy && exec pnpm --filter @linyo/worker start:prod"]
