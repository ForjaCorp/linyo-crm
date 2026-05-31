# Linyo CRM

**Linyo** é um CRM simples para equipes que vendem pelo WhatsApp.

O objetivo do produto é centralizar conversas, organizar leads em um funil comercial e permitir integrações simples via webhooks, sem a complexidade e o custo de CRMs tradicionais.

> Status: MVP em desenvolvimento ativo de funcionalidades.

---

## Visão do produto

O Linyo nasce para negócios que vendem principalmente pelo WhatsApp e precisam de mais organização sem adotar uma ferramenta pesada.

O MVP é focado em:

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

O produto **não** é, no MVP:

- ferramenta de disparo em massa;
- chatbot avançado;
- CRM enterprise;
- plataforma omnichannel;
- integração oficial com WhatsApp API;
- ferramenta completa de campanhas.

---

## Stack utilizada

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

## Estrutura do projeto

```txt
linyo-crm/
  apps/
    api/
    web/
    worker/
    docs/

  packages/
    config/
    database/
    shared/
    ui/
    whatsapp-provider/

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

O backlog está em:

```txt
docs/backlog/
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

O projeto separa ambientes desde o início:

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

Certifique-se de ter o Node.js v24+, o `pnpm` e o Docker instalados.

1. **Instalar dependências**:
   ```bash
   pnpm install
   ```

2. **Executar em desenvolvimento local**:
   ```bash
   pnpm dev
   ```

3. **Rodar checagens de formatação e lint (Biome)**:
   ```bash
   pnpm check
   ```

4. **Corrigir automaticamente formatação e lint (Biome)**:
   ```bash
   pnpm check:fix
   ```

5. **Validar tipos do TypeScript**:
   ```bash
   pnpm typecheck
   ```

6. **Executar os testes**:
   ```bash
   pnpm test
   ```

7. **Compilar build de produção**:
   ```bash
   pnpm build
   ```

---

## Status atual do MVP

* [x] Repositório criado e estruturado
* [x] Backlog inicial e planejamento de epics estruturado
* [x] Documentação conceitual base criada
* [x] Estrutura de configuração de agentes `.agents` criada
* [x] Monorepo inicializado (`pnpm` + `Turborepo`)
* [x] Aplicações base e pacotes criados (`api`, `web`, `worker`, `docs`)
* [x] Ambiente de desenvolvimento e serviços Docker locais configurados
* [x] Pipeline de CI configurado via GitHub Actions
* [x] Módulos fundamentais implementados (Auth, Workspaces, Contatos, Deals, Pipeline, Inbox)

---

## Licença

Projeto privado.
