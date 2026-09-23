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
- Realtime atual: polling; `WebSocket` planejado com fallback por polling
- WhatsApp QR: `Evolution API`
- Storage: `Cloudflare R2`
- Docs públicas: `Nextra`
- Deploy beta: `VPS` + `Coolify` (três apps Dockerfile); Docker Compose fica
  disponível para desenvolvimento local e como topologia alternativa
- Qualidade: `Biome`, `Vitest`, `Playwright` e Playwright MCP para UI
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

Para provisionar ou operar a produção, siga o
[runbook de deploy no Coolify](docs/engineering/07-production-deployment-runbook.md).
Ele descreve o ambiente real, os serviços, variáveis, deploy automático e
validação de ponta a ponta.

O backlog está em:

```txt
docs/backlog/
```

---

## Agentes de IA

Este projeto é pensado para ser desenvolvido com auxílio de agentes de IA,
independentemente do LLM, CLI ou IDE. Codex e Antigravity são apenas exemplos.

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
* Produção beta roda em VPS com Coolify; o Compose local é isolado e não
  representa a topologia de produção.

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

2. **Configurar variáveis de ambiente**:
   Crie o arquivo `.env` na raiz baseado no exemplo:
   ```bash
   cp .env.example .env
   ```
   *(Ajuste chaves específicas de serviços externos como Supabase e R2 caso necessário, embora os valores padrão funcionem com a infraestrutura local em Docker).*

3. **Subir os serviços locais (Postgres, Redis e Evolution API)**:
   ```bash
   docker compose -f infra/docker/docker-compose.local.yml up -d
   ```

4. **Rodar as migrações do banco de dados (Prisma)**:
   ```bash
   pnpm --filter @linyo/database prisma:migrate
   ```

5. **Compilar os pacotes internos**:
   ```bash
   pnpm build
   ```
   Este passo garante que pacotes compartilhados (como `@linyo/whatsapp-provider` e `@linyo/database`) usados pela API, worker e web estejam compilados antes do modo desenvolvimento.

6. **Executar em desenvolvimento local**:
   ```bash
   pnpm dev
   ```

7. **Rodar checagens de formatação e lint (Biome)**:
   ```bash
   pnpm check
   ```

8. **Corrigir automaticamente formatação e lint (Biome)**:
   ```bash
   pnpm check:fix
   ```

9. **Validar tipos do TypeScript**:
   ```bash
   pnpm typecheck
   ```

10. **Executar os testes**:
   ```bash
   pnpm test
   ```

11. **Executar a suíte de integração do banco**:
    ```bash
    pnpm --filter @linyo/database test:integration
    ```
    Ela usa o Postgres local e valida regras que exigem o banco, como a
    unicidade de telefones ativos dentro do workspace.

12. **Executar os testes E2E do CRM e do portal de documentação**:
    ```bash
    pnpm exec playwright install chromium # apenas na primeira execução
    pnpm test:e2e
    ```
    A suíte usa serviços falsos locais para autenticação, API e WhatsApp; ela não acessa dados ou serviços reais.

13. **Gerar o relatório de cobertura dos testes Vitest**:
    ```bash
    pnpm test:coverage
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
* [x] Auth, workspaces e permissões
* [x] Contatos, leads, deals, timeline e funil
* [x] WhatsApp QR, inbox compartilhado e worker de mensagens
* [x] Incoming webhooks com processamento assíncrono
* [ ] Importação de planilhas, tarefas, notas, tags e dashboard
* [ ] Outgoing webhooks e WebSocket

O status detalhado e canônico fica no cabeçalho de cada arquivo em
[`docs/backlog/`](docs/backlog/README.md). Não use esta lista para decidir se
uma tarefa específica já foi entregue.

---

## Licença

Projeto privado.
