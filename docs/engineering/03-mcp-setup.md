# Linyo CRM — MCP Setup for AI Agents

Status: `draft`  
Product: **Linyo**  
Repository: `linyo-crm`  
Scope: Local development only

---

## 1. Purpose

This document defines which MCPs may be useful for local development of Linyo CRM and how they should be used safely from any compatible agent platform.

MCPs are tools to help AI agents work better inside the development environment.

Main rule:

> MCPs are allowed for local/dev development only. They must never access production resources.

---

## 2. Non-negotiable rules

MCPs must not access:

```txt
production database
production Supabase project
production R2 bucket
production Evolution instance
production VPS
production secrets
real customer data
```

MCPs may access:

```txt
local codebase
local docs
local Docker services
local database
local browser session
dev-only Supabase project, if explicitly configured
dev-only GitHub repo access, with limited permissions
public documentation sources
```

---

## 3. Configuration security

Do not commit real MCP configuration with secrets.

Allowed in the repository:

```txt
docs explaining recommended MCPs
example config with placeholders
safe setup instructions
```

Forbidden in the repository:

```txt
real GitHub tokens
Supabase access tokens
database passwords
R2 keys
SSH keys
VPS credentials
production URLs with secrets
```

If an MCP requires credentials, configure it locally on the developer machine.

---

## 4. Recommended MCPs

Initial recommended MCPs:

```txt
Context7
Playwright MCP
GitHub MCP
Supabase MCP
```

Optional MCPs:

```txt
Docker MCP
Postgres/Prisma MCP
```

Avoid for now:

```txt
SSH/VPS MCP
production database MCP
unrestricted filesystem MCP outside the repo
MCPs with broad write access to external services
```

---

# 5. Context7 MCP

## 5.1 Purpose

Use Context7 to fetch up-to-date framework and library documentation.

Useful for:

```txt
Next.js
NestJS
Prisma
Supabase
BullMQ
Biome
Playwright
Nextra
Turborepo
pnpm
```

## 5.2 When to use

Use when:

```txt
implementing a new library integration
checking current API usage
avoiding outdated examples
writing docs for a framework-specific setup
debugging version-specific behavior
```

## 5.3 Rules

- Prefer official documentation sources through Context7.
- Do not use random snippets when official docs are available.
- Do not blindly paste code without adapting to Linyo architecture.
- If docs conflict with existing project rules, stop and ask for decision.

## 5.4 Access level

Allowed:

```txt
read public docs
```

Forbidden:

```txt
access private credentials
change repo files directly
access production systems
```

---

# 6. Playwright MCP

## 6.1 Purpose

Use Playwright MCP to let the agent inspect and interact with the local web app.

Useful for:

```txt
testing UI flows
debugging forms
validating navigation
checking accessibility snapshots
helping create E2E tests
testing docs pages
```

## 6.2 When to use

Use when working on:

```txt
apps/web
apps/docs
login flow
workspace selection
inbox UI
pipeline UI
contact forms
import flow
webhook settings UI
documentation portal
```

## 6.3 Rules

- Use local app URLs only.
- Do not test against production.
- Do not enter real customer data.
- Do not enter real secrets.
- Prefer fake data.
- Use Playwright MCP to inspect UI, not as a replacement for real automated tests.

## 6.4 Allowed URLs

Examples:

```txt
http://localhost:3000
http://localhost:3001
http://localhost:3002
```

Exact ports may change after app setup.

## 6.5 Forbidden URLs

```txt
https://app.linyo.com.br
https://api.linyo.com.br
https://docs.linyo.com.br
production admin panels
production Supabase dashboard
production Cloudflare dashboard
```

---

# 7. GitHub MCP

## 7.1 Purpose

Use GitHub MCP to help with repository operations.

Useful for:

```txt
reading issues
reading pull requests
checking CI status
reviewing changed files
summarizing PRs
creating issues from backlog items
tracking GitHub Actions failures
```

## 7.2 Recommended toolsets

Use limited toolsets.

Allowed:

```txt
repos
issues
pull_requests
actions
```

Avoid:

```txt
admin
secrets
broad organization management
unrestricted write operations
```

## 7.3 Rules

- Do not give the agent organization-wide permissions.
- Do not allow access to unrelated repositories.
- Do not expose secrets through comments, issues or logs.
- Prefer read-only access when possible.
- Allow write access only when the workflow explicitly needs it.

## 7.4 Good use cases

```txt
Create an issue for EPIC-01.
Summarize failing CI logs.
Check which files changed in a PR.
Draft a PR description.
List open issues related to imports.
```

## 7.5 Bad use cases

```txt
Change repository visibility.
Manage organization permissions.
Read or write secrets.
Delete branches without confirmation.
Change protected branch settings.
```

---

# 8. Supabase MCP

## 8.1 Purpose

Use Supabase MCP only for dev/local Supabase resources.

Useful for:

```txt
checking Auth configuration
checking dev project settings
reading dev logs
looking up Supabase docs
generating types when safe
debugging local/dev auth flows
```

## 8.2 Allowed environments

Allowed:

```txt
local Supabase
dev Supabase project
```

Forbidden:

```txt
production Supabase project
```

## 8.3 Rules

- Prefer read-only mode when possible.
- Do not connect to production.
- Do not expose service role keys.
- Do not use production Auth users for testing.
- Do not change production redirect URLs.
- Do not store MCP Supabase credentials in the repository.

## 8.4 Good use cases

```txt
Check why local auth token validation fails.
Inspect dev Auth logs.
Confirm dev redirect URL.
Generate dev-only types.
Look up Supabase Auth docs.
```

## 8.5 Bad use cases

```txt
Inspect production users.
Change production project settings.
Access production Auth logs.
Use production service role key.
Delete users from a real project.
```

---

# 9. Docker MCP

## 9.1 Status

```txt
optional
```

## 9.2 Purpose

Use Docker MCP to help inspect and manage local containers.

Useful for:

```txt
checking local Postgres container
checking local Redis container
checking local Evolution container
reading local container logs
debugging Docker Compose startup
```

## 9.3 Rules

- Local only.
- Do not connect Docker MCP to production VPS.
- Do not expose Docker socket broadly.
- Do not run destructive commands without explicit human confirmation.

## 9.4 Good use cases

```txt
Check if local Postgres is running.
Read local Redis logs.
Inspect local Evolution startup failure.
Restart local Docker Compose services.
```

## 9.5 Bad use cases

```txt
Access production Docker host.
Stop production containers.
Remove production volumes.
Run arbitrary scripts on VPS.
```

---

# 10. Postgres/Prisma MCP

## 10.1 Status

```txt
optional
local-only
```

## 10.2 Purpose

Use only for local or dev database inspection.

Useful for:

```txt
inspecting local schema
checking local test data
debugging migrations locally
validating seed data
```

## 10.3 Rules

- Never connect to production database.
- Prefer local Docker Postgres.
- Do not run destructive queries without confirmation.
- Prisma schema remains the source of truth.
- Database changes must happen through Prisma migrations.

## 10.4 Good use cases

```txt
Inspect local contacts table.
Check if migration applied locally.
Validate local seed data.
Debug local import job rows.
```

## 10.5 Bad use cases

```txt
Connect to production database.
Run DELETE/UPDATE manually in production.
Change schema outside migrations.
Dump customer data.
```

---

# 11. MCPs to avoid in MVP

Avoid adding MCPs that provide:

```txt
unrestricted shell access
unrestricted filesystem outside the repo
SSH access to VPS
direct production database access
direct production cloud access
broad organization admin access
```

Reason:

> More tools do not always make agents better. Too many powerful tools increase risk and context noise.

---

# 12. Context management

The project should avoid context overload.

Rules:

- `AGENTS.md` stays short.
- `.agents/rules` stay short.
- `.agents/skills` are task-specific.
- `.agents/workflows` are step-by-step.
- Full product and engineering context stays in `docs/`.
- Agents should read only the docs needed for the task.

Recommended reading flow:

```txt
1. AGENTS.md
2. docs/INDEX.md
3. relevant backlog epic
4. relevant product or engineering docs
5. relevant .agents rule/skill/workflow
```

Avoid loading every document for every task.

---

# 13. Suggested local MCP profile

Recommended initial MCP profile:

```txt
Context7
Playwright MCP
GitHub MCP with limited scopes
Supabase MCP for dev/read-only
```

Optional later:

```txt
Docker MCP
Postgres/Prisma MCP local-only
```

Do not enable all MCPs by default if the task does not need them.

---

# 14. Example MCP configuration policy

The real MCP config should live outside the repo.

Any future example configuration must use placeholders and must not contain
credentials. Keep real MCP configuration outside the repository.

Examples must use placeholders:

```json
{
  "mcpServers": {
    "context7": {
      "command": "example-command",
      "args": ["example-arg"]
    },
    "github": {
      "command": "example-command",
      "env": {
        "GITHUB_TOKEN": "DO_NOT_COMMIT_REAL_TOKEN"
      }
    }
  }
}
```

Do not commit actual local config if it contains secrets.

---

# 15. MCP usage checklist

Before enabling an MCP, ask:

```txt
Does this MCP need secrets?
Can it access production?
Can it modify external systems?
Can it delete data?
Can it read customer data?
Can this be scoped to local/dev only?
Can this be read-only?
Is it needed for the current task?
```

If the answer creates risk, do not enable it.

---

# 16. Recommended MCPs by task

## Documentation task

```txt
Context7
GitHub MCP, optional
```

## Frontend UI task

```txt
Context7
Playwright MCP
```

## Backend API task

```txt
Context7
Postgres/Prisma MCP local-only, optional
```

## Auth task

```txt
Context7
Supabase MCP dev/read-only
```

## Database task

```txt
Context7
Postgres/Prisma MCP local-only
```

## Docker/local infra task

```txt
Docker MCP, optional
```

## PR/CI task

```txt
GitHub MCP
```

---

# 17. Production boundary

This rule must not be bypassed:

> Production is for humans and controlled deploy processes, not local MCP agents.

Allowed production access methods:

```txt
controlled GitHub Actions deploy
manual human SSH when necessary
documented backup/restore procedure
human-approved emergency actions
```

Forbidden production access methods:

```txt
agent using MCP to SSH into VPS
agent using MCP to query production DB
agent using MCP to edit production Supabase
agent using MCP to delete production files
```

---

# 18. Acceptance criteria

This MCP setup is considered valid when:

- recommended MCPs are documented;
- forbidden MCP usage is explicit;
- production boundary is clear;
- local/dev-only rule is clear;
- `.env` and secrets rules are clear;
- agents know which MCPs to use by task;
- real MCP config is not committed;
- MCP usage is referenced in `AGENTS.md` and `.agents` rules.

---

# 19. Summary

```txt
Use MCPs to improve local development.
Use Context7 for docs.
Use Playwright MCP for local UI inspection.
Use GitHub MCP with limited scopes.
Use Supabase MCP only for dev/local.
Use Docker/Postgres MCPs only locally and only if useful.
Never connect MCPs to production.
Never commit MCP secrets.
Prefer fewer tools and better context.
```
