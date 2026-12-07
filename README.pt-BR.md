# Linyo: CRM para WhatsApp open source e multiempresa, para pequenos times de vendas

[![Licença: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-black.svg)
![NestJS](https://img.shields.io/badge/NestJS-e0234e.svg)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169e1.svg)

**O Linyo é um CRM livre e de código aberto (AGPL-3.0), que você pode hospedar no seu servidor, para negócios
que vendem pelo WhatsApp.** Ele junta inbox compartilhado do WhatsApp, contatos e funil comercial, e uma única
instalação atende várias empresas, cada uma no seu workspace. [English](README.md) · Português (Brasil)

> **Status:** MVP em desenvolvimento ativo (`v0.x`).

## Em resumo

| | |
|---|---|
| **O que é** | CRM web com inbox compartilhado do WhatsApp e funil de vendas |
| **Para quem** | Pequenos times e agências que fecham vendas em conversas no WhatsApp |
| **Preço / licença** | Grátis para hospedar você mesmo, [AGPL-3.0](LICENSE) |
| **Conexão com o WhatsApp** | QR Code, pela [Evolution API](https://github.com/EvolutionAPI/evolution-api). Não é a API oficial do WhatsApp Business |
| **Multiempresa** | Workspaces com os papéis Admin, Gerente e Vendedor |
| **Tecnologia** | Next.js, NestJS, BullMQ, PostgreSQL, Prisma, Redis, Supabase Auth; pnpm + Turborepo |

## O que o Linyo faz?

- **Inbox compartilhado do WhatsApp** para o time todo, com responsável por conversa.
- **Contatos e oportunidades**, com o histórico de cada lead.
- **Funil de vendas** em quadro kanban.
- **Cadastro manual de leads** e **webhooks de entrada** para receber leads de formulários, landing pages e automações.

**Ainda não tem:** importação por planilha, tarefas, notas, tags, painel de relatórios, webhooks de saída e cobrança.
Disparo em massa e chatbot avançado ficam fora do escopo. O estado atual está no [backlog](docs/backlog/README.md).

## Como hospedar o Linyo?

Você precisa de Node.js 24.14+, pnpm, Docker e um projeto no [Supabase](https://supabase.com) (usado no login).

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

Antes do `pnpm dev`, preencha os valores do Supabase no `.env`. O app web roda em `http://localhost:3000` e a API em
`http://localhost:4000`. Para produção, o [docker-compose.coolify.yml](docker-compose.coolify.yml) descreve a stack
completa e o [runbook de deploy](docs/engineering/07-production-deployment-runbook.md) documenta a configuração no Coolify.

## Desenvolvimento

```bash
pnpm check       # lint e formatação (Biome)
pnpm typecheck
pnpm test        # Vitest
pnpm test:e2e    # Playwright, com serviços falsos locais
```

Comece por [docs/INDEX.md](docs/INDEX.md); agentes de IA leem o [AGENTS.md](AGENTS.md).

## Perguntas frequentes

**Existe CRM para WhatsApp open source?** Sim. O Linyo é um, sob a AGPL-3.0, e roda no seu próprio servidor.

**O Linyo usa a API oficial do WhatsApp?** Não. A conexão é por QR Code, pela Evolution API. Conexões não oficiais
podem ser restringidas ou banidas pelo WhatsApp, então evite mensagens não solicitadas ou em massa.

**Posso vender o Linyo hospedado para os meus clientes?** Pode. A AGPL-3.0 permite uso comercial. Se você modificar
o Linyo e oferecê-lo pela rede, precisa disponibilizar o código modificado aos usuários.

**Posso usar a marca Linyo ou Forja Corp.?** Não. Veja abaixo.

## Licença e marcas

O código está sob a [AGPL-3.0](LICENSE). A licença **não** cobre os nomes e logos "Linyo" e "Forja Corp.", nem os
elementos de marca em `apps/web/public/forja-assets/` (as fontes dessa pasta mantêm as próprias licenças).
Troque-os se distribuir ou hospedar a sua versão.

O Linyo usa a [Evolution API](https://github.com/EvolutionAPI/evolution-api), que tem
[termos de licença próprios](https://github.com/EvolutionAPI/evolution-api/blob/2.3.7/LICENSE).
O Linyo não tem vínculo com o WhatsApp nem com a Meta.
