# EPIC-00 — Fundação de Engenharia, Ambientes e Agentes

Produto: **Linyo**
Repositório: **linyo-crm**
Status: Concluído parcialmente (Fundação de Engenharia entregue; Integrações externas adiadas para épicos específicos)
Tipo: Fundação técnica
Prioridade: Máxima

---

## 1. Objetivo do épico

Criar a base inicial do projeto Linyo CRM antes de desenvolver funcionalidades de produto.

Este épico deve garantir que o projeto comece com:

- repositório privado;
- documentação interna mínima;
- backlog versionado;
- regras para agentes de IA;
- estrutura Antigravity;
- ambiente local isolado;
- monorepo TypeScript;
- qualidade automatizada;
- versionamento e releases;
- CI/CD inicial;
- estratégia clara de ambientes.

Este épico existe para evitar que agentes de IA, humanos ou scripts criem código sem contexto, sem padrão e sem rastreabilidade.

---

## 2. Decisões já aprovadas

### Produto

- Marca provisória: `Linyo`.
- Repo: `linyo-crm`.
- MVP focado em CRM simples com WhatsApp via QR Code.
- WhatsApp API oficial fica para pós-MVP.
- Omnichannel fica para pós-MVP.
- Campanhas/disparo em massa ficam fora do MVP.

### Stack técnica

- Monorepo: `pnpm` + `Turborepo`.
- Frontend: `Next.js`.
- Backend: `NestJS`.
- Worker: `NestJS`/Node com BullMQ.
- Docs públicas: `Nextra`.
- Banco: `Postgres`.
- ORM: `Prisma`.
- Auth: `Supabase Auth`.
- Fila: `Redis` + `BullMQ`.
- Realtime: `WebSocket` + polling fallback.
- WhatsApp QR: `Evolution API` self-hosted.
- Storage: `Cloudflare R2`.
- Deploy MVP: `VPS` + `Docker Compose`.
- Lint/format: `Biome`.
- Testes: `Vitest` + `Playwright`.
- CI/CD: `GitHub Actions`.
- Versionamento: `SemVer` + `Conventional Commits` + `Release Please`.

### Agentes e MCPs

- Antigravity será usado como IDE principal.
- Agentes terão acesso local ao repo.
- MCPs devem ser usados apenas local/dev.
- MCPs não devem acessar produção.
- Config real de MCP não deve ser commitada.

---

## 3. Resultado esperado ao final do épico

Ao final deste épico, o projeto deve permitir:

```bash
pnpm install
pnpm dev
pnpm check
pnpm test
pnpm build
```

E também deve conter:

- documentação interna mínima;
- backlog inicial;
- regras de IA;
- estrutura de monorepo;
- apps base criados;
- Docker local com Postgres, Redis e Evolution;
- Prisma inicializado;
- Supabase Auth configurado para desenvolvimento;
- R2 configurado para ambiente dev;
- CI rodando em pull requests;
- padrão de commits e releases definido.

---

## 4. Estrutura inicial desejada

```txt
linyo-crm/
  README.md
  AGENTS.md
  .gitignore
  .env.example
  package.json
  pnpm-workspace.yaml
  turbo.json
  biome.json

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
    INDEX.md
    product/
      01-commercial-summary.md
      02-business-rules.md
      03-data-model.md
      04-critical-flows.md
      05-roadmap-post-mvp.md
    engineering/
      01-architecture.md
      02-environments.md
      03-mcp-setup.md
      04-agent-guidelines.md
      05-versioning-and-releases.md
    backlog/
      README.md
      EPIC-00-foundation.md

  .agents/
    rules/
      00-project-guardrails.md
      01-architecture.md
      02-security.md
      03-quality.md
      04-documentation.md
    skills/
      crm-business-rules/
        SKILL.md
      database-prisma/
        SKILL.md
      backend-nest/
        SKILL.md
      frontend-next/
        SKILL.md
      whatsapp-evolution/
        SKILL.md
      webhooks/
        SKILL.md
      testing-quality/
        SKILL.md
      docs-writer/
        SKILL.md
    workflows/
      create-feature.md
      change-database-schema.md
      add-webhook-event.md
      write-user-doc.md
      prepare-release.md
    hooks.json

  .github/
    workflows/
      ci.yml
      release-please.yml
```

---

# 5. Tarefas

## Status de Implementação das Tarefas

Abaixo está o status atual de cada tarefa definida para a fundação técnica do projeto (EPIC-00):

| ID | Tarefa | Status | Observação / Justificativa |
|---|---|---|---|
| **0.1** | Criar repositório privado `linyo-crm` | `Concluído` | Repositório criado e configurado como privado. |
| **0.2** | Criar arquivos seed do projeto | `Concluído` | Estrutura de pastas `docs/` e arquivos base criados. |
| **0.3** | Criar `README.md` | `Concluído` | README com descrição geral e stack configurado. |
| **0.4** | Criar `AGENTS.md` | `Concluído` | Arquivo contendo regras inegociáveis para os agentes. |
| **0.5** | Criar rules do Antigravity | `Concluído` | Regras em `.agents/rules/` configuradas. |
| **0.6** | Criar skills do Antigravity | `Concluído` | Skills em `.agents/skills/` documentadas. |
| **0.7** | Criar workflows do Antigravity | `Concluído` | Workflows em `.agents/workflows/` estruturados. |
| **0.8** | Criar `hooks.json` do Antigravity | `Concluído` | Hooks de segurança e linter configurados. |
| **0.9** | Documentar MCPs locais recomendados | `Concluído` | Criada documentação em `docs/engineering/03-mcp-setup.md`. |
| **0.10** | Inicializar `pnpm` workspace | `Concluído` | Workspace do monorepo inicializado e testado. |
| **0.11** | Configurar Turborepo | `Concluído` | Pipelines e turbo.json configurados. |
| **0.12** | Criar apps base | `Concluído` | Criados apps `web`, `api`, `worker` e `docs`. |
| **0.13** | Criar pacotes internos | `Concluído` | Estrutura de `database`, `shared`, `config` e `ui` criada. |
| **0.14** | Configurar Biome | `Concluído` | Configuração global e overrides do Biome ativos. |
| **0.15** | Configurar TypeScript compartilhado | `Concluído` | tsconfig estendidos e compartilhados. |
| **0.16** | Configurar Git hooks locais | `Concluído` | Husky + lint-staged configurados e ativos. |
| **0.17** | Configurar Conventional Commits e commitlint | `Concluído` | commitlint configurado para validar mensagens de commit. |
| **0.18** | Configurar versionamento e Release Please | `Concluído` | Versão única na raiz configurada com manifest; modo manual temporário via workflow_dispatch. |
| **0.19** | Criar documentação de versionamento | `Concluído` | Documentação em `docs/engineering/05-versioning-and-releases.md`. |
| **0.20** | Configurar CI no GitHub Actions | `Concluído` | Pipeline de CI configurado em `.github/workflows/ci.yml` e validado com sucesso. |
| **0.21** | Configurar Docker Compose local | `Concluído` | Ambiente local com isolamento de databases pronto. |
| **0.22** | Configurar Postgres local | `Concluído` | Banco `linyo_crm` e banco `evolution` isolados no Compose. |
| **0.23** | Configurar Redis local | `Concluído` | Banco de cache Redis operando em container. |
| **0.24** | Inicializar Prisma | `Concluído` | Modelos mínimos (`User`, `Workspace`, `WorkspaceMember`) migrados. |
| **0.25** | Configurar Supabase Auth para dev | `Pendente (Adiado)` | Adiado para o **EPIC-01** (Auth, Workspaces e Permissões). |
| **0.26** | Configurar Cloudflare R2 dev | `Pendente (Adiado)` | Adiado para a fase de integração de mídia e arquivos. |
| **0.27** | Configurar Evolution API local | `Concluído` | Evolution rodando no Docker Compose com DB independente. |
| **0.28** | Criar camada inicial `WhatsAppProvider` | `Pendente (Adiado)` | Adiado para a implementação real de WhatsApp no CRM. |
| **0.29** | Criar setup de testes | `Concluído` | Vitest configurado com compilação SWC para NestJS. |
| **0.30** | Criar portal de documentação do usuário | `Pendente (Adiado)` | Nextra scaffold configurado; conteúdo completo pós-MVP. |
| **0.31** | Criar documentação de ambientes | `Concluído` | Criada documentação em `docs/engineering/02-environments.md`. |
| **0.32** | Criar `.env.example` | `Concluído` | .env.example preenchido com variáveis do monorepo. |
| **0.33** | Criar workflow de release | `Concluído` | Integrado via GitHub Actions + Release Please em modo manual temporário. |
| **0.34** | Criar checklist de segurança inicial | `Concluído` | Incluído nas diretrizes e regras globais de segurança. |

---


## 0.1 — Criar repositório privado `linyo-crm`

### Objetivo

Criar o repositório inicial privado no GitHub.

### Método

Manual no GitHub.

### Passos

1. Criar repo chamado `linyo-crm`.
2. Marcar como privado.
3. Não adicionar template avançado no GitHub, se for inicializar localmente.
4. Clonar localmente.

### Critério de aceite

- Repo privado existe.
- Repo foi clonado localmente.
- Branch principal definida como `main`.

### Cuidados

- Não criar repo público.
- Não commitar secrets.

---

## 0.2 — Criar arquivos seed do projeto

### Objetivo

Criar os primeiros arquivos de orientação antes de qualquer código de aplicação.

### Método

Manual ou com agente de IA, usando arquivos versionados.

### Arquivos

```txt
README.md
AGENTS.md
.gitignore
.env.example
docs/INDEX.md
docs/backlog/README.md
docs/backlog/EPIC-00-foundation.md
```

### Passos

1. Criar estrutura `docs/`.
2. Criar estrutura `docs/product/`.
3. Criar estrutura `docs/engineering/`.
4. Criar estrutura `docs/backlog/`.
5. Colocar este épico em `docs/backlog/EPIC-00-foundation.md`.

### Critério de aceite

- Arquivos seed existem.
- `docs/INDEX.md` aponta para documentos principais.
- `README.md` explica brevemente o que é o Linyo.

---

## 0.3 — Criar `README.md`

### Objetivo

Documentar a visão geral do projeto para humanos e agentes.

### Método

Arquivo Markdown versionado.

### Conteúdo mínimo

- Nome do produto: Linyo.
- Descrição curta.
- Status do projeto.
- Stack planejada.
- Como rodar localmente, mesmo que inicialmente seja placeholder.
- Links para `docs/INDEX.md` e `AGENTS.md`.

### Critério de aceite

- O README deixa claro que o projeto é um CRM simples com WhatsApp integrado.
- O README não expõe estratégia sensível demais, mas orienta o desenvolvimento.

---

## 0.4 — Criar `AGENTS.md`

### Objetivo

Criar o arquivo de entrada para agentes de IA.

### Método

Arquivo Markdown versionado.

### Conteúdo mínimo

- Indicar que configurações específicas ficam em `.agents/`.
- Orientar leitura de `docs/INDEX.md`.
- Regras inegociáveis.

### Regras inegociáveis mínimas

```txt
Nunca criar registros de CRM sem workspace_id.
Nunca acessar dados entre workspaces.
Nunca chamar Evolution diretamente fora da camada WhatsAppProvider.
Nunca alterar Prisma schema sem migration.
Nunca commitar secrets.
Nunca alterar comportamento sem atualizar docs relevantes.
Sempre rodar check/typecheck/test quando aplicável.
```

### Critério de aceite

- `AGENTS.md` existe.
- O arquivo é curto e aponta para `.agents/` e `docs/`.

---

## 0.5 — Criar rules do Antigravity

### Objetivo

Criar regras persistentes e curtas para orientar agentes.

### Método

Arquivos versionados em `.agents/rules/`.

### Arquivos

```txt
.agents/rules/00-project-guardrails.md
.agents/rules/01-architecture.md
.agents/rules/02-security.md
.agents/rules/03-quality.md
.agents/rules/04-documentation.md
```

### Critério de aceite

- Regras são curtas.
- Regras não duplicam docs longas.
- Regras apontam para docs relevantes.

### Cuidados

- Não transformar rules em documentação gigante.
- Usar rules para o que o agente nunca pode esquecer.

---

## 0.6 — Criar skills do Antigravity

### Objetivo

Criar skills especializadas para tarefas recorrentes.

### Método

Arquivos versionados em `.agents/skills/*/SKILL.md`.

### Skills iniciais

```txt
crm-business-rules
database-prisma
backend-nest
frontend-next
whatsapp-evolution
webhooks
testing-quality
docs-writer
```

### Critério de aceite

- Cada skill tem `SKILL.md`.
- Cada skill tem descrição clara de quando deve ser usada.
- Skills são específicas e não grandes demais.

### Cuidados

- Evitar contexto excessivo.
- Cada skill deve referenciar docs, não copiar tudo.

---

## 0.7 — Criar workflows do Antigravity

### Objetivo

Criar processos padronizados para tarefas multi-etapas.

### Método

Arquivos Markdown versionados em `.agents/workflows/`.

### Workflows iniciais

```txt
create-feature.md
change-database-schema.md
add-webhook-event.md
write-user-doc.md
prepare-release.md
```

### Critério de aceite

- Workflows têm passos claros.
- Workflows indicam quais docs e skills consultar.
- Workflows incluem critérios de finalização.

---

## 0.8 — Criar `hooks.json` do Antigravity

### Objetivo

Preparar hooks leves para auxiliar agentes sem substituir CI.

### Método

Arquivo versionado em `.agents/hooks.json`.

### Escopo inicial

- Hook leve para lembrar de rodar checks após alterações relevantes.
- Hook leve para alertar se `schema.prisma` mudou sem migration.
- Hook leve para alertar sobre `.env` e secrets.

### Critério de aceite

- `hooks.json` existe.
- Hooks não executam ações destrutivas.
- Hooks não dependem de produção.

### Cuidados

- Hooks não substituem Git hooks nem CI.
- Hooks não devem ser barulhentos demais.

---

## 0.9 — Documentar MCPs locais recomendados

### Objetivo

Definir MCPs úteis para desenvolvimento local no Antigravity.

### Método

Documento versionado.

### Arquivo

```txt
docs/engineering/03-mcp-setup.md
```

### MCPs recomendados

```txt
Context7
Playwright MCP
GitHub MCP com escopo limitado
Supabase MCP em dev/read-only quando possível
Docker MCP opcional
Prisma/Postgres MCP apenas local/dev, se usado
```

### Regras

```txt
MCPs não podem usar credenciais de produção.
MCPs não podem acessar VPS de produção.
MCPs não podem acessar banco de produção.
Config real de MCP não deve ser commitada.
```

### Critério de aceite

- Documento explica quais MCPs usar e por quê.
- Documento diferencia permitido, opcional e proibido.

---

## 0.10 — Inicializar `pnpm` workspace

### Objetivo

Criar monorepo com pnpm workspaces.

### Método

CLI + arquivos versionados.

### Arquivos

```txt
package.json
pnpm-workspace.yaml
```

### Passos

1. Rodar `pnpm init` na raiz.
2. Criar `pnpm-workspace.yaml`.
3. Definir workspaces:

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

### Critério de aceite

- `pnpm install` roda sem erro.
- Workspaces reconhecidos.

---

## 0.11 — Configurar Turborepo

### Objetivo

Configurar execução de tarefas no monorepo.

### Método

CLI ou arquivo manual.

### Arquivos

```txt
turbo.json
package.json
```

### Scripts esperados na raiz

```json
{
  "dev": "turbo dev",
  "build": "turbo build",
  "check": "turbo check",
  "typecheck": "turbo typecheck",
  "test": "turbo test"
}
```

### Critério de aceite

- `pnpm dev` executa tarefas de desenvolvimento quando apps existirem.
- `pnpm build` executa build dos apps/pacotes.

---

## 0.12 — Criar apps base

### Objetivo

Criar os apps principais do monorepo.

### Método

CLI + limpeza manual.

### Apps

```txt
apps/web    → Next.js
apps/api    → NestJS
apps/worker → NestJS/Node worker
apps/docs   → Nextra
```

### Critério de aceite

- Cada app tem `package.json` próprio.
- Cada app possui scripts básicos.
- Cada app compila ou inicia em modo dev.

### Cuidados

- Remover código de exemplo desnecessário.
- Padronizar nomes dos pacotes.

---

## 0.13 — Criar pacotes internos

### Objetivo

Criar pacotes compartilhados do monorepo.

### Método

Manual.

### Pacotes

```txt
packages/database
packages/shared
packages/config
packages/ui
```

### Regras

- Pacotes internos devem ser privados.
- Não terão versionamento independente no MVP.
- A versão real do produto fica no `package.json` da raiz.

### Critério de aceite

- Pacotes existem.
- Apps conseguem importar pacotes internos.

---

## 0.14 — Configurar Biome

### Objetivo

Padronizar lint, format e organização de imports.

### Método

Arquivo versionado + scripts.

### Arquivos

```txt
biome.json
package.json
```

### Scripts esperados

```json
{
  "check": "biome check .",
  "check:fix": "biome check --write ."
}
```

### Critério de aceite

- `pnpm check` roda Biome.
- `pnpm check:fix` corrige formatação/imports quando possível.
- CI usa Biome.

---

## 0.15 — Configurar TypeScript compartilhado

### Objetivo

Padronizar configurações TypeScript.

### Método

Arquivos versionados.

### Arquivos

```txt
packages/config/tsconfig/base.json
packages/config/tsconfig/next.json
packages/config/tsconfig/nest.json
```

### Critério de aceite

- Apps estendem configs compartilhadas.
- `pnpm typecheck` funciona.

---

## 0.16 — Configurar Git hooks locais

### Objetivo

Evitar commits ruins no desenvolvimento local.

### Método

Husky + lint-staged ou alternativa equivalente.

### Hooks

```txt
pre-commit: rodar Biome nos arquivos alterados
commit-msg: validar Conventional Commits
pre-push: rodar typecheck leve
```

### Critério de aceite

- Commit inválido é bloqueado.
- Arquivos alterados são formatados/checados antes do commit.

### Cuidados

- Não colocar testes muito pesados no pre-commit.

---

## 0.17 — Configurar Conventional Commits e commitlint

### Objetivo

Padronizar commits para permitir releases automáticos.

### Método

Configuração versionada.

### Exemplos válidos

```txt
feat(contacts): create contact model
fix(messages): handle disconnected whatsapp account
chore(ci): add github actions workflow
docs(backlog): add foundation epic
```

### Critério de aceite

- `commitlint` valida mensagens de commit.
- Documentação de versionamento explica tipos aceitos.

---

## 0.18 — Configurar versionamento e Release Please

### Objetivo

Automatizar versionamento, changelog e releases.

### Método

GitHub Actions + arquivos de configuração.

### Arquivos

```txt
.github/workflows/release-please.yml
release-please-config.json
.release-please-manifest.json
CHANGELOG.md
```

### Regra

- Versão única do produto no root.
- Apps e pacotes internos seguem a versão do produto.
- Packages internos não têm versionamento independente no MVP.

### Critério de aceite

- Conventional commits geram release PR.
- Release PR atualiza versão e changelog.

---

## 0.19 — Criar documentação de versionamento

### Objetivo

Documentar regras de versão, API, webhooks, banco e deploy.

### Método

Arquivo Markdown versionado.

### Arquivo

```txt
docs/engineering/05-versioning-and-releases.md
```

### Conteúdo mínimo

- SemVer.
- Produto em `v0.x.x` durante MVP.
- `v1.0.0` apenas quando comercialmente estável.
- API externa sempre versionada com `/v1`.
- Payloads de webhook versionados.
- Banco versionado por Prisma migrations.
- Docs acompanham versão do SaaS.
- Deploy deve registrar versão e git SHA.

### Critério de aceite

- Documento existe.
- Agentes referenciam este documento em workflows de release.

---

## 0.20 — Configurar CI no GitHub Actions

### Objetivo

Garantir qualidade mínima em PRs e main.

### Método

Workflow YAML versionado.

### Arquivo

```txt
.github/workflows/ci.yml
```

### Checks mínimos

```txt
pnpm install
pnpm check
pnpm typecheck
pnpm test
pnpm build
prisma validate
```

### Critério de aceite

- Pull request roda CI.
- CI falha se lint, typecheck, testes ou build falharem.

---

## 0.21 — Configurar Docker Compose local

### Objetivo

Criar ambiente local isolado.

### Método

Docker Compose.

### Serviços locais

```txt
postgres
redis
evolution-api
```

### Arquivos

```txt
infra/docker/docker-compose.local.yml
.env.example
```

### Critério de aceite

- `docker compose` sobe infra local.
- API consegue conectar no Postgres e Redis.

### Cuidados

- Não usar credenciais de produção.
- Não expor Evolution publicamente sem necessidade.

---

## 0.22 — Configurar Postgres local

### Objetivo

Ter banco local para desenvolvimento.

### Método

Docker Compose.

### Critério de aceite

- Postgres sobe localmente.
- `DATABASE_URL` local documentada em `.env.example`.
- Prisma conecta no banco.

---

## 0.23 — Configurar Redis local

### Objetivo

Ter Redis local para BullMQ.

### Método

Docker Compose.

### Critério de aceite

- Redis sobe localmente.
- Worker consegue conectar.
- Fila de teste pode ser criada.

---

## 0.24 — Inicializar Prisma

### Objetivo

Criar base do ORM e estrutura de migrations.

### Método

CLI + arquivos versionados.

### Local

```txt
packages/database
```

### Passos

1. Inicializar Prisma.
2. Configurar `schema.prisma`.
3. Criar script de geração do Prisma Client.
4. Criar primeira migration vazia ou schema mínimo.

### Critério de aceite

- `prisma validate` funciona.
- `prisma generate` funciona.
- Estrutura de migrations existe.

---

## 0.25 — Configurar Supabase Auth para dev

### Objetivo

Preparar autenticação do MVP sem construir auth própria.

### Método

Dashboard Supabase + CLI local quando aplicável.

### Regras

- Supabase Auth cuida da identidade.
- Backend cuida de workspaces, membros e roles.
- Produção e desenvolvimento devem ser separados.

### Arquivos

```txt
.env.example
docs/engineering/02-environments.md
```

### Critério de aceite

- Projeto Supabase dev criado ou Supabase local documentado.
- Frontend consegue obter token.
- Backend valida token em ambiente dev.

### Cuidados

- Não commitar chaves secretas.
- Não usar projeto de produção nos MCPs.

---

## 0.26 — Configurar Cloudflare R2 dev

### Objetivo

Preparar storage S3-compatible para mídia e importações.

### Método

Dashboard Cloudflare ou Wrangler.

### Buckets sugeridos

```txt
linyo-dev
linyo-prod
```

### Critério de aceite

- Bucket dev existe.
- Credenciais dev documentadas no `.env.example` sem valores reais.
- API consegue fazer upload/download em ambiente dev.

### Cuidados

- Não usar bucket de produção em desenvolvimento.
- Não commitar credenciais.

---

## 0.27 — Configurar Evolution API local

### Objetivo

Preparar WhatsApp QR em ambiente local.

### Método

Docker Compose.

### Critério de aceite

- Evolution sobe localmente.
- API consegue consultar status da Evolution.
- Nenhuma regra de CRM depende diretamente do payload bruto da Evolution fora do provider.

### Cuidados

- Evolution deve ser acessada pelo backend/worker via provider.
- Não acoplar domínio do CRM à Evolution.

---

## 0.28 — Criar camada inicial `WhatsAppProvider`

### Objetivo

Criar abstração para provedores de WhatsApp.

### Método

Código no backend.

### Interface inicial

```ts
interface WhatsAppProvider {
  getStatus(input: GetStatusInput): Promise<GetStatusResult>;
  getQrCode(input: GetQrCodeInput): Promise<GetQrCodeResult>;
  sendTextMessage(input: SendTextMessageInput): Promise<SendMessageResult>;
}
```

### Critério de aceite

- Existe interface genérica.
- Existe implementação `EvolutionWhatsAppProvider`.
- Código fora do módulo WhatsApp não chama Evolution diretamente.

---

## 0.29 — Criar setup de testes

### Objetivo

Preparar testes unitários, integração e E2E.

### Método

Configuração versionada.

### Ferramentas

```txt
Vitest
Playwright
```

### Critério de aceite

- `pnpm test` funciona.
- Existe ao menos um teste unitário de exemplo.
- Existe setup inicial de Playwright.

### Cuidados

- Não testar WhatsApp real no E2E inicial.
- Usar mocks/fakes para Evolution.

---

## 0.30 — Criar portal de documentação do usuário

### Objetivo

Criar base do portal público/semipúblico de documentação.

### Método

App `apps/docs` com Nextra.

### Primeiras seções

```txt
Primeiros passos
WhatsApp
Leads
Inbox
Funil
Automações
Relatórios
Limitações
```

### Critério de aceite

- App de docs roda localmente.
- Existe landing inicial da documentação.
- Estrutura de conteúdo está criada.

---

## 0.31 — Criar documentação de ambientes

### Objetivo

Documentar separação entre local, dev, staging e produção.

### Método

Arquivo Markdown versionado.

### Arquivo

```txt
docs/engineering/02-environments.md
```

### Conteúdo mínimo

- Local usa Docker.
- MCPs só podem acessar local/dev.
- Produção não deve ser acessada por MCPs.
- Supabase dev/prod separados.
- R2 dev/prod separados.
- Banco local em Docker.
- Banco de produção na VPS inicialmente.

### Critério de aceite

- Documento existe.
- Agentes conseguem entender quais recursos podem acessar.

---

## 0.32 — Criar `.env.example`

### Objetivo

Documentar variáveis necessárias sem expor secrets.

### Método

Arquivo versionado.

### Deve incluir grupos

```txt
App
Database
Redis
Supabase
Evolution
Cloudflare R2
JWT/Auth
GitHub/CI, se necessário
```

### Critério de aceite

- `.env.example` existe.
- Nenhum valor real sensível está presente.
- Variáveis têm comentários curtos.

---

## 0.33 — Criar workflow de release

### Objetivo

Padronizar processo de release.

### Método

Arquivo em `.agents/workflows/prepare-release.md` + GitHub Actions.

### Critério de aceite

- Existe workflow humano/agente para preparar release.
- Release Please está configurado.
- Docs de versionamento estão referenciadas.

---

## 0.34 — Criar checklist de segurança inicial

### Objetivo

Reduzir riscos básicos desde o começo.

### Método

Docs + rules.

### Itens mínimos

```txt
repo privado
.env no .gitignore
secret scanning recomendado
MCPs sem produção
workspace_id obrigatório em dados de tenant
Evolution protegida
R2 sem arquivos públicos permanentes por padrão
```

### Critério de aceite

- Checklist existe em `docs/engineering/` ou rule de segurança.
- Agentes sabem consultar antes de mexer em infra/auth/storage.

---

# 6. Ordem recomendada de execução

Executar nesta ordem:

```txt
1. 0.1 a 0.9 — documentos, agentes e decisões
2. 0.10 a 0.18 — monorepo, qualidade e versionamento
3. 0.19 a 0.20 — CI e releases
4. 0.21 a 0.24 — Docker local, Postgres, Redis e Prisma
5. 0.25 a 0.27 — Supabase Auth, R2 e Evolution
6. 0.28 a 0.29 — provider WhatsApp e testes
7. 0.30 a 0.34 — docs públicas, ambientes e segurança
```

Não iniciar features de CRM antes de concluir pelo menos:

```txt
0.1 a 0.24
```

---

# 7. Critério de conclusão do épico

O Épico 0 estará concluído quando:

- o repositório privado existir;
- documentação seed existir;
- `.agents` estiver configurado;
- MCPs locais estiverem documentados;
- monorepo estiver funcional;
- apps base existirem;
- Biome, TypeScript, testes e CI estiverem rodando;
- Docker local subir Postgres, Redis e Evolution;
- Prisma estiver inicializado;
- Supabase Auth dev estiver documentado/configurado;
- R2 dev estiver documentado/configurado;
- Release Please estiver configurado;
- documentação de versionamento e ambientes existir;
- `pnpm check`, `pnpm typecheck`, `pnpm test` e `pnpm build` rodarem com sucesso.

---

# 8. Não fazer neste épico

Este épico não deve implementar:

- CRUD completo de contatos;
- funil comercial;
- inbox real;
- webhooks de entrada/saída completos;
- importação por planilha funcional;
- dashboard;
- regras comerciais avançadas;
- integração oficial com WhatsApp API;
- Meta Conversions API;
- campanhas em massa.

Esses itens pertencem aos épicos seguintes.

---

# 9. Próximo épico

Após concluir este épico, seguir para:

```txt
EPIC-01 — Auth, Workspaces e Permissões
```

Objetivo do próximo épico:

- integrar Supabase Auth ao backend;
- criar `users`, `workspaces` e `workspace_members`;
- criar seleção de workspace;
- implementar roles `admin`, `manager`, `seller`;
- garantir isolamento por `workspace_id`.
