---
trigger: always_on
---

# Security Rules

## Repository

The repository is public: anything committed is published. Never commit `.env*` (except
`.env.example`, which holds variable names only), credentials, API keys, tokens,
SSH keys, database dumps, customer data or MCP configs containing secrets.

## Auth

Supabase Auth proves identity only. The backend validates token, internal user,
workspace membership, role permission and resource `workspace_id`.

Server-only secrets (service role key, database and Redis URLs, Evolution, R2 and
webhook signing secrets) never reach the frontend.

## Production boundary

AI agents and MCPs do not access production: database, Supabase, R2, Evolution,
VPS, secrets or real customer data. Production actions are human-controlled.
Local, dev, staging and production use separate resources and credentials.
MCP setup: `docs/engineering/03-mcp-setup.md`.

## Data

- Incoming webhook tokens are hashed when possible and shown once.
- Evolution is reached over the internal network. If exposed, it needs a strong
  token and restricted access.
- Logs and error responses carry no tokens, secrets, passwords or authorization
  headers.
- Tests, seeds, screenshots, docs and prompts use fake data (João Silva, Clínica
  Exemplo, +5582999999999).

## Stop conditions

Get a human decision before: production access, real credentials, destructive
database operations or migrations, changing repository visibility or GitHub
permissions, exposing Evolution publicly, using customer data, or bypassing
workspace isolation.
