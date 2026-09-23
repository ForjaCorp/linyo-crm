---
name: testing-quality
description: Use when designing or changing automated tests, test setup, CI, quality tooling, Git hooks, or release checks for Linyo CRM.
---

# Testing and Quality

Use this skill to choose evidence for a change. The approved tools, repository commands and CI requirements live in .agents/rules/03-quality.md; inspect the current package scripts and workflow files for their exact commands.

## Route by task

- For a feature change, load its domain or implementation skill and derive tests from the behavior it owns.
- For commits, use .agents/skills/commit-quality/SKILL.md.
- For release or versioning changes, read docs/engineering/05-versioning-and-releases.md.
- For changes to quality policy or CI, update .agents/rules/03-quality.md and the relevant engineering documentation.

## Choose tests from the boundary

- Unit: prove a deterministic rule, validation, mapping, permission decision or error mapping.
- Integration: prove behavior crossing API, database, queue, worker or transaction boundaries.
- End-to-end: prove an essential user action across the browser and API.
- For critical flows, use the combination of levels required by .agents/rules/03-quality.md and document any unavailable or skipped level.

For each changed behavior, cover the success path and every new testable failure mode at the lowest level that proves it, following .agents/rules/03-quality.md. Keep tests deterministic and isolated. Use fake data; use mocks or fakes for WhatsApp, storage, Supabase and external webhook targets. Automated tests never call production services, real customer endpoints or real WhatsApp accounts.

## Quality tooling

When a task changes tooling, inspect package manifests, CI workflows and hooks first. Follow the approved stack and commands in .agents/rules/03-quality.md instead of maintaining a second command inventory in this skill. Keep local hooks quick; CI remains the final quality gate.

## Report evidence

At handoff, list the commands actually run and their results. Mark skipped checks with a concrete reason; do not infer a pass from code inspection. If a required command is absent, report that as a setup gap and identify the affected check.

Stop for a human decision when a request would remove a quality gate, switch the approved stack or use production data/services for testing.
