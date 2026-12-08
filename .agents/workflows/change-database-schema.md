---
description: Change the Prisma schema, migrations, constraints, indexes or seeds
---

# Change Database Schema

Load `.agents/skills/database-prisma/SKILL.md`; it owns the invariants.

1. State entity, fields, relations, indexes and effect on existing data. Stop if
   unclear.
2. Check for data loss: drop, rename, type change, non-null without default,
   backfill, large table, rollback. Destructive needs human approval.
3. Edit `packages/database/prisma/schema.prisma`, create a migration with the
   package scripts and review its SQL.
4. Update `docs/product/03-data-model.md`, tests and seeds.
5. Validate and generate Prisma, run the checks. Report using the completion report in `.agents/rules/03-quality.md`, plus the migration.
