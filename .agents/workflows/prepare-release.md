---
description: Prepare a release, changelog, release PR or deployment validation
---

# Prepare Release

Read `docs/engineering/05-versioning-and-releases.md`. The MVP stays on `v0.x`.

**Merging into `main` deploys Web, API and Worker to production through Coolify,
without waiting for a release tag.** Get human approval before such a merge.

1. List the commits, migrations, API and webhook changes in the release. Stop if
   the scope is unclear.
2. Confirm CI is green, docs match, migrations work with API and Worker deployed
   independently, and external changes are backward-compatible.
3. Review the Release Please PR: changelog and version.
4. Before deploy: target secrets exist, backup and restore are understood, and
   there is a rollback or forward-fix plan.
5. After deploy, follow
   `docs/engineering/07-production-deployment-runbook.md`: check all three
   resources and smoke-test what health checks do not probe. A human performs
   production actions.
6. Report version, scope, breaking changes, migrations, checks, risks and the
   next human action.
