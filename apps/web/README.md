# Linyo Web

Next.js frontend for the Linyo CRM monorepo.

Run commands from the repository root:

```bash
pnpm --filter @linyo/web dev
pnpm --filter @linyo/web typecheck
pnpm --filter @linyo/web build
```

For the complete local setup and environment configuration, see the root
[README](../../README.md). Product flows and API expectations live in
`docs/product/` and the corresponding backlog epic.

The beta deployment target is Coolify as documented in
[`docs/engineering/epic-10-runtime-contract.md`](../../docs/engineering/epic-10-runtime-contract.md).
