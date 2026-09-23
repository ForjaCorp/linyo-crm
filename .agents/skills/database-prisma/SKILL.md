---
name: database-prisma
description: Use when changing Prisma schema, migrations, database constraints or indexes, or when a persistence change requires database-level design.
---

# Database and Prisma

This skill guides database implementation. The conceptual model and product invariants remain in the canonical docs.

## Source of truth

Read docs/product/03-data-model.md for entity shape and constraints. Read docs/engineering/01-architecture.md for package ownership. Read docs/product/02-business-rules.md or docs/product/04-critical-flows.md only when the persistence change implements a product rule or flow.

If a proposed schema conflicts with the canonical model, surface the conflict and resolve the decision before encoding it.

## Migration workflow

1. Inspect the current Prisma schema, migration history and affected queries, jobs and API consumers.
2. Map the change to existing entities and identify tenant ownership, uniqueness, nullability, backfill and index impact.
3. Create a new migration for the change. Preserve applied migration history and convert existing data explicitly when the model changes.
4. Inspect the database package scripts and follow the repository's documented validation path. Regenerate Prisma artifacts only through the owning package's scripts.
5. Use testing-quality to choose validation for changed constraints and persistence behavior; report checks actually run.

## Persistence invariants

- Every tenant-owned write and read remains scoped by workspace_id; follow .agents/rules/02-security.md for the complete safety policy.
- Implement uniqueness, soft-delete behavior, attribution history and entity relationships from docs/product/03-data-model.md. Do not restate field catalogs here.
- Keep core CRM fields relational and queryable. Use JSONB for variable external payloads or metadata, not as a substitute for modeling core entities.
- Store file metadata and object keys in Postgres; store binary content in the configured object storage.
- Add indexes for observed workspace-scoped access patterns and query requirements from the canonical model.

## Stop conditions

Get a human decision before destructive or production operations, editing a migration already applied to a shared environment, or changing a canonical uniqueness or workspace-ownership rule. If behavior or migration history is unclear, report the evidence and the unresolved choice.
