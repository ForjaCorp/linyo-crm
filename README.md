# Linyo: open-source, multi-tenant WhatsApp CRM for small sales teams

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-black.svg)
![NestJS](https://img.shields.io/badge/NestJS-e0234e.svg)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169e1.svg)

**Linyo is a free, open-source (AGPL-3.0), self-hostable CRM for businesses that sell through WhatsApp.**
It puts a shared WhatsApp inbox, contacts and a sales pipeline in one place, and one installation serves
several companies, each in its own workspace. English · [Português (Brasil)](README.pt-BR.md)

> **Status:** MVP under active development (`v0.x`). The product interface is in Brazilian Portuguese.

## At a glance

| | |
|---|---|
| **What it is** | A web CRM with a shared WhatsApp inbox and a sales pipeline |
| **Who it is for** | Small teams and agencies that close sales in WhatsApp conversations |
| **Cost / license** | Free to self-host, [AGPL-3.0](LICENSE) |
| **WhatsApp connection** | QR code, through [Evolution API](https://github.com/EvolutionAPI/evolution-api). Not the official WhatsApp Business API |
| **Multi-tenancy** | Workspaces with Admin, Manager and Seller roles |
| **Stack** | Next.js, NestJS, BullMQ, PostgreSQL, Prisma, Redis, Supabase Auth; pnpm + Turborepo |

## What can Linyo do?

- **Shared WhatsApp inbox** for the whole team, with conversation owners.
- **Contacts and deals**, with a history timeline for each lead.
- **Sales pipeline** on a kanban board.
- **Manual lead entry** and **incoming webhooks** to receive leads from forms, landing pages or automation tools.

**Not available yet:** spreadsheet import, tasks, notes, tags, reports dashboard, outgoing webhooks and billing.
Bulk messaging and advanced chatbots are out of scope. The backlog in [docs/backlog](docs/backlog/README.md)
(Portuguese) has the current state.

## How do I self-host Linyo?

You need Node.js 24.14+, pnpm, Docker and a [Supabase](https://supabase.com) project (used for authentication).

```bash
git clone https://github.com/ForjaCorp/linyo-crm.git
cd linyo-crm
pnpm install
cp .env.example .env
docker compose -f infra/docker/docker-compose.local.yml up -d
pnpm --filter @linyo/database prisma:migrate
pnpm build
pnpm dev
```

Before `pnpm dev`, fill in the Supabase values in `.env`. The web app runs on `http://localhost:3000` and the API on
`http://localhost:4000`. For production, [docker-compose.coolify.yml](docker-compose.coolify.yml) describes the full
stack, and the [deployment runbook](docs/engineering/07-production-deployment-runbook.md) documents the Coolify setup.

## Development

```bash
pnpm check       # lint and format (Biome)
pnpm typecheck
pnpm test        # Vitest
pnpm test:e2e    # Playwright, with local fake services
```

Start with [docs/INDEX.md](docs/INDEX.md); AI coding agents read [AGENTS.md](AGENTS.md).

## FAQ

**Is there an open-source CRM for WhatsApp?** Yes. Linyo is one, under AGPL-3.0, and you can run it on your own server.

**Does Linyo use the official WhatsApp API?** No. It connects by QR code through Evolution API. Unofficial
connections can be restricted or banned by WhatsApp, so avoid unsolicited or bulk messages.

**Can I sell hosted Linyo to my own clients?** Yes. AGPL-3.0 allows commercial use. If you modify Linyo and offer it
over a network, you must make your modified source available to its users.

**Can I use the Linyo or Forja Corp. brand?** No. See below.

## License and trademarks

The code is licensed under [AGPL-3.0](LICENSE). The license does **not** cover the "Linyo" and "Forja Corp." names
and logos, or the brand artwork in `apps/web/public/forja-assets/` (the fonts there keep their own licenses).
Replace them if you distribute or host your own version.

Linyo uses [Evolution API](https://github.com/EvolutionAPI/evolution-api), which has
[its own license terms](https://github.com/EvolutionAPI/evolution-api/blob/2.3.7/LICENSE).
Linyo is not affiliated with WhatsApp or Meta.
