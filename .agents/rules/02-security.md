---
trigger: always_on
---

# Security Rules

These rules guide security decisions for Linyo CRM.

Before changing auth, permissions, environments, secrets, MCPs or data access, read:

```txt
AGENTS.md
docs/engineering/02-environments.md
docs/engineering/03-mcp-setup.md
docs/engineering/04-agent-guidelines.md
docs/product/03-data-model.md
```

---

## 1. Repository security

The main repository must stay private.

Do not commit:

```txt
.env
.env.local
.env.production
database dumps
customer data
real MCP configs with secrets
SSH keys
API tokens
service role keys
R2 credentials
Evolution API keys
GitHub tokens
```

Use `.env.example` for variable names only.

---

## 2. Workspace isolation

Workspace isolation is mandatory.

Every tenant-owned record must include and respect:

```txt
workspace_id
```

Tenant-owned examples:

```txt
contacts
deals
lead_events
conversations
messages
tasks
notes
tags
webhooks
imports
timeline_events
whatsapp_accounts
```

Rules:

- Never query tenant-owned data without workspace scope.
- Never update tenant-owned data without workspace scope.
- Never delete tenant-owned data without workspace scope.
- Never expose data from one workspace to another.

---

## 3. Auth boundary

Supabase Auth handles identity.

Linyo backend handles:

```txt
users
workspaces
workspace_members
roles
permissions
resource access
```

Never assume a valid Supabase user can access a workspace.

Backend must validate:

```txt
Supabase token
internal user
workspace membership
role permission
resource workspace_id
```

---

## 4. Frontend security

Frontend must not receive or store server-only secrets.

Never expose to frontend:

```txt
SUPABASE_SERVICE_ROLE_KEY
DATABASE_URL
REDIS_URL
EVOLUTION_API_KEY
R2_SECRET_ACCESS_KEY
WEBHOOK_SIGNING_SECRET
```

Frontend may use public/anon keys only when intended.

---

## 5. Production boundary

AI agents and MCPs must not access production.

Forbidden for MCPs:

```txt
production database
production Supabase
production R2
production Evolution
production VPS
production secrets
real customer data
```

Allowed for MCPs:

```txt
local codebase
local Docker services
local database
local browser testing
dev-only services when explicitly configured
public documentation
```

Production actions require human-controlled processes.

---

## 6. Environment separation

Use separate resources for:

```txt
local
dev
staging
production
```

At minimum, separate:

```txt
local/dev database from production database
dev R2 bucket from production R2 bucket
dev Supabase project from production Supabase project
dev Evolution from production Evolution
```

Do not reuse production credentials in local development.

---

## 7. Webhook security

Incoming webhook tokens must be protected.

Rules:

- Store webhook tokens hashed when possible.
- Show raw token only once when created.
- Log webhook calls, but avoid logging secrets.
- Return clear errors without exposing internals.

Outgoing webhook signing should use a secret.

Suggested header:

```txt
X-Linyo-Signature
```

Do not expose webhook signing secrets.

---

## 8. Evolution security

Evolution should not be publicly exposed unless required.

Preferred:

```txt
API/worker access Evolution through Docker internal network
```

If Evolution must be exposed:

```txt
use strong API token
restrict network access when possible
do not expose admin endpoints unnecessarily
monitor errors and disconnections
```

Do not expose Evolution credentials to frontend.

---

## 9. File security

Files should be stored in R2.

Rules:

- Do not store binary files in Postgres.
- Do not make sensitive files public by default.
- Prefer signed URLs.
- Separate dev and production buckets.
- Do not expose R2 secret keys to frontend.

Potential sensitive files:

```txt
WhatsApp media
spreadsheet imports
documents
exports
attachments
```

---

## 10. Database safety

Do not run destructive database commands without explicit approval.

Be careful with:

```txt
DROP
TRUNCATE
DELETE without workspace_id
UPDATE without workspace_id
ALTER TABLE on production
destructive migrations
non-null fields without defaults
large table migrations
```

Production migrations must be controlled and reviewed.

---

## 11. Logging safety

Logs are necessary for support, but must not leak secrets.

Avoid logging:

```txt
access tokens
refresh tokens
service role keys
webhook secrets
R2 secret keys
Evolution API keys
raw authorization headers
passwords
```

Raw payloads may be stored for debug, but should avoid sensitive secrets where possible.

---

## 12. Test data

Use fake data in local/dev/tests.

Do not use real customer data in:

```txt
tests
seed files
screenshots
docs
examples
agent prompts
MCP experiments
```

Safe fake examples:

```txt
João Silva
Maria Souza
Curso X
Clínica Exemplo
+5582999999999
```

---

## 13. Dependency security

Before adding a dependency, check:

```txt
Is it necessary?
Is it maintained?
Does it have known security issues?
Does it add risky postinstall scripts?
Does it duplicate existing functionality?
Does it fit the stack?
```

Do not add dependencies casually.

---

## 14. Security documentation

If a task changes security behavior, update relevant docs:

```txt
docs/engineering/02-environments.md
docs/engineering/03-mcp-setup.md
docs/engineering/04-agent-guidelines.md
docs/engineering/01-architecture.md
```

If a security-sensitive rule changes, update this file too.

---

## 15. Stop conditions

Stop and ask for human decision if a task requires:

```txt
production access
real credentials
destructive database operation
changing repo visibility
changing GitHub organization permissions
exposing Evolution publicly
using production customer data
bypassing workspace isolation
```
