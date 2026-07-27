# Linyo API

NestJS API for the Linyo CRM monorepo.

Run commands from the repository root:

```bash
pnpm --filter @linyo/api dev
pnpm --filter @linyo/api test
pnpm --filter @linyo/api typecheck
pnpm --filter @linyo/api build
```

For the complete local setup, environment variables and database migration
workflow, see the root [README](../../README.md) and
[engineering documentation](../../docs/engineering/01-architecture.md).

API routes, workspace scoping and product behavior are documented in
`docs/product/` and the corresponding backlog epic.
