# Linyo CRM

**Linyo** é um CRM simples para equipes que vendem pelo WhatsApp.

O objetivo do produto é centralizar conversas, organizar leads em um funil comercial e permitir integrações simples via webhooks, sem a complexidade e o custo de CRMs tradicionais.

> Status: MVP em planejamento e fundação técnica.

---

## Visão do produto

O Linyo nasce para negócios que vendem principalmente pelo WhatsApp e precisam de mais organização sem adotar uma ferramenta pesada.

O MVP será focado em:

- WhatsApp via QR Code;
- inbox de conversas;
- contatos e oportunidades;
- funil comercial;
- histórico do lead;
- responsáveis por atendimento;
- criação manual de leads;
- importação por planilha;
- entrada de leads via webhook;
- webhooks de saída;
- tarefas, notas e tags;
- dashboard básico.

O produto **não** será, no MVP:

- ferramenta de disparo em massa;
- chatbot avançado;
- CRM enterprise;
- plataforma omnichannel;
- integração oficial com WhatsApp API;
- ferramenta completa de campanhas.

---

## Stack planejada

- Monorepo: `pnpm` + `Turborepo`
- Frontend: `Next.js`
- Backend: `NestJS`
- Worker: `NestJS`/Node + `BullMQ`
- Banco: `Postgres`
- ORM: `Prisma`
- Auth: `Supabase Auth`
- Fila: `Redis` + `BullMQ`
- Realtime: `WebSocket` + polling fallback
- WhatsApp QR: `Evolution API`
- Storage: `Cloudflare R2`
- Docs públicas: `Nextra`
- Deploy MVP: `VPS` + `Docker Compose`
- Qualidade: `Biome`, `Vitest`, `Playwright`
- CI/CD: `GitHub Actions`
- Releases: `Conventional Commits` + `Release Please`

---

## Estrutura planejada

```txt
linyo-crm/
  apps/
    web/
    api/
    worker/
    docs/

  packages/
    database/
    shared/
    config/
    ui/

  infra/
    docker/
    nginx/
    scripts/

  docs/
    product/
    engineering/
    backlog/

  .agents/
    rules/
    skills/
    workflows/
```

---

## Documentação interna

A documentação do projeto fica em:

```txt
docs/
```

Comece por:

```txt
docs/INDEX.md
docs/backlog/EPIC-00-foundation.md
```

O backlog inicial está em:

```txt
docs/backlog/EPIC-00-foundation.md
```

---

## Agentes de IA

Este projeto é pensado para ser desenvolvido com auxílio de agentes de IA, principalmente no Antigravity.

Antes de qualquer alteração, agentes devem ler:

```txt
AGENTS.md
docs/INDEX.md
docs/backlog/EPIC-00-foundation.md
```

As regras específicas ficam em:

```txt
.agents/
```

---

## Ambientes

O projeto deve separar ambientes desde o início:

```txt
local
dev
staging
production
```

Regras importantes:

* MCPs podem acessar apenas ambiente local/dev.
* MCPs não devem acessar produção.
* Secrets reais não devem ser commitados.
* Banco local deve rodar via Docker.
* Produção inicial será em VPS com Docker Compose.

---

## Versionamento

O Linyo usa:

```txt
SemVer
Conventional Commits
Release Please
```

Durante o MVP, o produto ficará em versões `v0.x.x`.

A primeira versão comercial estável será `v1.0.0`.

---

## Como rodar localmente

Ainda não disponível.

Este projeto está no estágio de fundação técnica. O setup local será criado no Épico 0.

Futuramente, o fluxo esperado será:

```bash
pnpm install
pnpm dev
pnpm check
pnpm test
pnpm build
```

---

## Status atual

* [x] Repositório criado
* [x] Backlog inicial criado
* [ ] Documentação base criada
* [ ] Estrutura `.agents` criada
* [ ] Monorepo inicializado
* [ ] Apps base criados
* [ ] Docker local configurado
* [ ] CI configurado

---

## Licença

Projeto privado.
