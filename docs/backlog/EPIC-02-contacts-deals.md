# EPIC-02 — Contatos, Leads e Oportunidades

Status: `done`  
Prioridade: `critical`  
Fase: MVP  
Depende de: `EPIC-01 — Auth, Workspaces e Permissões`

---

## 1. Objetivo

Implementar a estrutura comercial central do Linyo CRM. Este épico é responsável por gerenciar a entrada e persistência de contatos, eventos de captação de leads (entrada e reentrada), oportunidades comerciais (negociações/deals) e touchpoints de marketing. 

O objetivo principal é garantir que contatos e oportunidades criados manualmente ou por vias automatizadas futuras (como webhooks e mensagens de WhatsApp) sejam processados com rigor técnico:
- Evitando duplicidades de contatos no mesmo workspace.
- Preservando o histórico de origem de forma imutável (sem sobrescrever a primeira origem).
- Evitando a criação desordenada de oportunidades abertas para o mesmo contato no funil principal.
- Garantindo transacionalidade total em fluxos críticos de criação e reentrada de leads.

---

## 2. Escopo do Épico

### Entra no Épico:
*   **Modelagem de Dados**: Models no Prisma para `Contact`, `LeadEvent`, `Deal`, `DealTouchpoint`, `Pipeline`, `PipelineStage`, `LostReason` e `TimelineEvent`. (*Nota: O model de Notes fica expressamente fora deste épico. Observações textuais serão salvas em lead_event.metadata ou timeline_event*).
*   **Normalização de Telefone**: Algoritmo de normalização para o formato internacional `E.164`, com fallback automático para DDI `+55` caso o número pareça brasileiro.
*   **Deduplicação**: Regras de unicidade por `workspace_id + phone_e164` para contatos.
*   **Atualização Segura**: Regra de atualização que preenche campos vazios e preserva campos já preenchidos.
*   **Atribuição e Origens**: Separação conceitual e técnica entre `ingestion_method` (Enum) e `source_platform`/`source_channel` (Enums extensíveis contendo `other` e `unknown`).
*   **Eventos de Lead (`lead_events`)**: Registro de cada entrada e reentrada relevante.
*   **Gestão de Oportunidades (`deals`)**: Regra de no máximo uma oportunidade aberta por contato no pipeline principal.
*   **Touchpoints de Reentrada (`deal_touchpoints`)**: Registro de novas campanhas tocadas pelo contato enquanto ele tem uma negociação em andamento.
*   **Serviço de Inicialização Comercial do Workspace**: Serviço idempotente que cria automaticamente a estrutura de pipeline padrão e lost reasons no momento da criação de um novo workspace real.
*   **Caso de Uso Transacional de Criação Manual de Lead**: Execução em transação única contendo Contato, LeadEvent, Deal/Touchpoint e Timeline, com Rollback total em caso de falhas.
*   **Endpoints de Consulta Protegidos**: APIs REST `/v1/contacts` e `/v1/deals` protegidas por `Auth` e `WorkspaceGuard`.
*   **Interface de Criação Manual e Lista**: Formulário web simplificado e listagem de contatos no frontend Next.js.
*   **Linha do Tempo Técnica (`timeline_events`)**: Registro automático de eventos comerciais chaves.

### Não entra no Épico (Fora do Escopo):
*   *Model e Tabela robusta de Notes* (Fica para o **EPIC-08**).
*   *Inbox de WhatsApp* e integração física com o WhatsApp/Evolution API (Fica para o **EPIC-04** e **EPIC-05**).
*   *Funil Comercial Kanban visual* interativo completo (Fica para o **EPIC-03**).
*   *Webhooks de Entrada* externos e *Webhooks de Saída* configuráveis (Fica para o **EPIC-06**).
*   *Importação de Planilhas* em lote (Fica para o **EPIC-07**).
*   *Dashboard e BI Comercial* com gráficos (Fica para o **EPIC-09**).

---

## 3. Fases de Execução e Backlog de Tarefas

A execução do EPIC-02 será dividida em 5 fases lógicas:

```mermaid
graph TD
    F1[Fase 1: Persistência e Banco] --> F2[Fase 2: Serviços de Domínio e Validação]
    F2 --> F3[Fase 3: APIs REST e Orquestração]
    F3 --> F4[Fase 4: Frontend Next.js]
    F4 --> F5[Fase 5: Qualidade e Testes]
```

### Tabela de Status do Backlog

| ID | Tarefa | Status | Observação / Justificativa |
|---|---|---|---|
| **2.1** | Atualizar Schema Prisma com Models Comerciais e Constraints | `Concluída` | Modelar Contact, LeadEvent, Deal, Touchpoint, Enums com other/unknown e constraints. |
| **2.2** | Criar Serviço de Inicialização Comercial do Workspace | `Concluída` | Serviço idempotente usado no cadastro de workspaces para criar pipelines/stages padrão. |
| **2.3** | Implementar Helper de Normalização de Telefone E.164 | `Concluída` | Algoritmo flexível com fallback +55 e comprimento mínimo (libphonenumber-js opcional). |
| **2.4** | Criar ContactsModule e Service com Lógica de Deduplicação | `Concluída` | CRUD básico e lógica de atualização segura. |
| **2.5** | Criar Endpoints de Consulta GET /v1/contacts e /v1/contacts/:id | `Concluída` | Endpoints workspace-scoped protegidos por Auth + WorkspaceGuard com controle de seller. |
| **2.6** | Criar LeadEventsModule e Service de Atribuição Comercial | `Concluída` | Registro de captação, UTMs, payloads e observações no metadata do evento. |
| **2.7** | Criar DealsModule e Service com Regra de Único Aberto | `Concluída` | Regras de oportunidades, won/lost e deal_touchpoints de reentrada. |
| **2.8** | Criar Endpoints de Consulta GET /v1/deals e /v1/deals/:id | `Concluída` | Endpoints workspace-scoped protegidos por Auth + WorkspaceGuard com controle de seller. |
| **2.9** | Criar TimelineModule e Registro de Eventos Comerciais | `Concluída` | Emissão automática de timeline_events por ação. |
| **2.10** | Criar Endpoint POST /v1/leads/manual (Caso de Uso Transacional) | `Concluída` | Endpoint transacional com Rollback, aceitando admin/manager/seller e gravando observações. |
| **2.11** | Desenvolver Tela/Formulário de Criação Manual no Web App | `Concluída` | UI do formulário Next.js com campos avançados recolhíveis. |
| **2.12** | Criar Lista Simplificada de Contatos no Frontend Next.js | `Concluída` | Exibição de contatos do workspace com busca por nome/telefone. |
| **2.13** | Escrever Testes de Integração para Regras Críticas e Rollbacks | `Concluída` | Testar isolamento, deduplicação, única oportunidade aberta, transacionalidade e GETs. |

---

## 4. Detalhamento das Tarefas

### Fase 1: Banco de Dados e Camada de Persistência

#### Tarefa 2.1 — Atualizar Schema Prisma com Models Comerciais e Constraints
*   **Objetivo**: Adicionar ao `schema.prisma` a modelagem robusta de `Contact`, `LeadEvent`, `Deal`, `DealTouchpoint`, `Pipeline`, `PipelineStage`, `LostReason` e `TimelineEvent` sem incluir o model de `Note`.
*   **Método de Implementação**: 
    1. Editar `packages/database/prisma/schema.prisma`.
    2. Adicionar Enum `IngestionMethod`.
    3. Adicionar Enums `SourcePlatform` e `SourceChannel` garantindo que possuam `other` e `unknown` para permitir futuras extensões sem quebras.
    4. Adicionar a constraint de unicidade de contato (`unique(workspace_id, phone_e164)`) ativa apenas quando o contato não estiver deletado (`deleted_at is null`).
    5. Adicionar a constraint de no máximo uma oportunidade aberta por contato e pipeline (`unique(workspace_id, contact_id, pipeline_id)`) quando `status = 'open'` e `deleted_at is null`.
    6. *Nota de Implementação*: Caso o Prisma não ofereça suporte direto à sintaxe de índices parciais condicionais (`where deleted_at is null`), documentar a necessidade e criar a constraint via script SQL bruto (`CREATE UNIQUE INDEX...`) no arquivo de migration manual no início da implementação.
*   **Arquivos prováveis impactados**:
    - `packages/database/prisma/schema.prisma`
    - `packages/database/prisma/migrations/`
*   **Critérios de Aceite**:
    - O schema compila sem erros de sintaxe ou de relação.
    - O comando `pnpm --filter @linyo/database prisma:validate` roda com sucesso.
    - A migration é gerada e aplicada com sucesso localmente.

#### Tarefa 2.2 — Criar Serviço de Inicialização Comercial do Workspace
*   **Objetivo**: Garantir que, no momento de criação de um novo workspace real, durante a execução de seeds de desenvolvimento, ou para inicializar workspaces já existentes que ainda não possuem pipeline (criados antes do EPIC-02), a estrutura comercial básica de pipelines, stages e lost reasons seja provisionada de forma totalmente idempotente.
*   **Método de Implementação**:
    1. Desenvolver no backend o serviço `CommercialWorkspaceInitializationService` (dentro de `WorkspacesModule` ou como um serviço de domínio reutilizável).
    2. Implementar a lógica de criação idempotente: verificar se o workspace já possui pipeline ativo. Se não possuir, criar o pipeline padrão ("Funil Principal").
    3. Criar as etapas padrão do MVP (`Novo lead`, `Em atendimento`, `Qualificado`, `Oferta enviada`, `Ganho`, `Perdido`) com suas respectivas posições e `stage_type` (`open`, `won`, `lost`).
    4. Criar a tabela de motivos de perda padrão (`LostReason`).
    5. Acoplar este serviço ao fluxo de criação de workspaces do sistema, e disponibilizar um script de migração/inicialização para workspaces antigos sem pipeline.
*   **Arquivos prováveis impactados**:
    - `apps/api/src/workspaces/`
    - `packages/database/prisma/seed.ts`
*   **Critérios de Aceite**:
    - Chamar o serviço para um novo workspace cria toda a estrutura correta.
    - Workspaces existentes sem pipeline recebem pipeline/stages/lost reasons sem duplicar dados em execuções repetidas (idempotência).

---

### Fase 2: Serviços de Domínio e Validação

#### Tarefa 2.3 — Implementar Helper de Normalização de Telefone E.164
*   **Objetivo**: Garantir a sanitização e normalização flexível de strings de telefones manuais, aplicando fallbacks inteligentes sem travar o MVP com validações excessivamente rígidas do nono dígito brasileiro.
*   **Método de Implementação**:
    1. Criar utilitário de normalização de telefone em `apps/api` ou `packages/shared`.
    2. Remover todos os caracteres não numéricos (espaços, traços, parênteses).
    3. Aplicar fallback de DDI: se o número começar sem o caractere `+` ou o prefixo do país, e possuir comprimento compatível com o formato brasileiro (10 ou 11 dígitos), assumir `+55` como prefixo padrão do DDI.
    4. Validar o comprimento mínimo aceitável do telefone (ex: mínimo de 8 dígitos após sanitização) para evitar números inválidos órfãos.
    5. *Nota*: Considerar a utilização da biblioteca `libphonenumber-js` como uma opção técnica para facilitar a sanitização de formatos diversos, sem predeterminar ou engessar o uso da mesma de forma definitiva.
*   **Arquivos prováveis impactados**:
    - `apps/api/src/common/utils/phone-normalizer.ts` (ou similar)
*   **Critérios de Aceite**:
    - Entradas como `(82) 99999-9999`, `82999999999` e `5582999999999` devem resultar estritamente em `+5582999999999`.
    - Lançar erro de validação (HTTP 400 no controller) se o número não possuir comprimento mínimo ou for inválido.

#### Tarefa 2.4 — Criar ContactsModule e Service com Lógica de Deduplicação
*   **Objetivo**: Criar a camada NestJS para controle de contatos, aplicando a lógica de deduplicação e atualização segura de dados de tenant.
*   **Método de Implementação**:
    1. Gerar `ContactsModule` e `ContactsService` no `apps/api`.
    2. No método de salvamento: buscar contato por `workspace_id + phone_e164`.
    3. Se o contato já existe: aplicar a regra de atualização segura — iterar sobre os campos recebidos e preencher apenas os campos que estão atualmente vazios no banco de dados. Os campos que já possuem valores gravados são preservados.
    4. Impedir a unicidade global de telefones; garantir isolamento absoluto por `workspace_id`.
*   **Arquivos prováveis impactados**:
    - `apps/api/src/contacts/`
*   **Critérios de Aceite**:
    - Service executa criação/atualização de contato de forma segura e encapsulada.

#### Tarefa 2.5 — Criar Endpoints de Consulta GET /v1/contacts e /v1/contacts/:id
*   **Objetivo**: Disponibilizar APIs REST de consulta aos contatos do workspace ativo, devidamente protegidas por autenticação e escopo.
*   **Método de Implementação**:
    1. Implementar rotas `GET /v1/contacts` e `GET /v1/contacts/:id` no `ContactsController`.
    2. Proteger os endpoints com o `AuthGuard` e o `WorkspaceGuard`.
    3. Garantir filtragem obrigatória por `workspace_id`.
    4. Aplicar a regra de permissão esperada:
        - Usuários com papéis `admin` e `manager` possuem visão global de todos os contatos do workspace.
        - Usuários com papel `seller` visualizam apenas contatos de sua própria autoria ou sob sua responsabilidade (`owner_id = user_id`), preparando o terreno para regras de owner granulares.
*   **Arquivos prováveis impactados**:
    - `apps/api/src/contacts/contacts.controller.ts`
    - `apps/api/src/contacts/contacts.service.ts`
*   **Critérios de Aceite**:
    - Tentativas de ler contatos de outros workspaces através do ID retornam erro de acesso (HTTP 403 ou 404).
    - Permissões de Sellers e Managers/Admins são devidamente respeitadas.

#### Tarefa 2.6 — Criar LeadEventsModule e Service de Atribuição Comercial
*   **Objetivo**: Implementar o serviço NestJS responsável por registrar logs de entrada e reentrada de leads, capturando UTMs, metadados de atribuição comercial e o payload bruto original, armazenando observações sem depender de uma tabela de Notas.
*   **Método de Implementação**:
    1. Criar o módulo `LeadEventsModule` e `LeadEventsService`.
    2. Desenvolver método `createEvent` populando Enums de marketing e capturando o JSON de payload brutos.
    3. Se o lead manual contiver observações textuais ou dados adicionais do usuário, salvá-los estruturalmente no campo JSONB `raw_payload` ou no metadado do evento (`lead_event.conversion_data` ou similar).
*   **Arquivos prováveis impactados**:
    - `apps/api/src/lead-events/`
*   **Critérios de Aceite**:
    - Eventos de leads gravam metadados, observações e atribuições com sucesso.

#### Tarefa 2.7 — Criar DealsModule e Service com Regra de Único Aberto
*   **Objetivo**: Implementar as regras de negócios de negociações comerciais (Deals) no NestJS, controlando o status das oportunidades e touchpoints de reentrada.
*   **Método de Implementação**:
    1. Criar `DealsModule` e `DealsService` no backend.
    2. Ao criar oportunidade: verificar se já existe algum deal com status `open` para o `contact_id` no pipeline selecionado.
    3. Se já existir: barrar a criação de um novo deal. Em vez disso, criar um registro em `DealTouchpoint` com `touchpoint_type = reentry` apontando para o `lead_event_id` correspondente, atualizando os ponteiros de `last_touch` no deal e no contato.
    4. Se não existir deal aberto (ou se o anterior estiver `won` ou `lost`): criar o deal normalmente e criar o `DealTouchpoint` com `touchpoint_type = created_from`.
*   **Arquivos prováveis impactados**:
    - `apps/api/src/deals/`
*   **Critérios de Aceite**:
    - Lógica de oportunidade aberta única validada pelo Service com mapeamento correto de touchpoints comerciais.

#### Tarefa 2.8 — Criar Endpoints de Consulta GET /v1/deals e /v1/deals/:id
*   **Objetivo**: Disponibilizar APIs REST de consulta às oportunidades de negócio do workspace ativo, protegidas por autenticação e escopo.
*   **Método de Implementação**:
    1. Implementar rotas `GET /v1/deals` e `GET /v1/deals/:id` no `DealsController`.
    2. Proteger os endpoints com o `AuthGuard` e o `WorkspaceGuard`.
    3. Garantir filtragem obrigatória por `workspace_id`.
    4. Aplicar a regra de permissão esperada:
        - Usuários com papéis `admin` e `manager` possuem visão de todos os deals do workspace.
        - Usuários com papel `seller` visualizam apenas deals sob sua responsabilidade (`owner_id = user_id`).
*   **Arquivos prováveis impactados**:
    - `apps/api/src/deals/deals.controller.ts`
    - `apps/api/src/deals/deals.service.ts`
*   **Critérios de Aceite**:
    - As APIs de consulta filtram e segmentam corretamente as negociações do workspace por permissão e responsabilidade.

#### Tarefa 2.9 — Criar TimelineModule e Registro de Eventos Comerciais
*   **Objetivo**: Disponibilizar o serviço técnico que registra ações chaves na linha do tempo para auditoria comercial pelo vendedor.
*   **Método de Implementação**:
    1. Criar `TimelineModule` e `TimelineService`.
    2. Ao criar contato, deal ou registrar reentrada, emitir o log estruturado com dados de metadados no campo JSONB da tabela `timeline_events`.
    3. Se houver observações textuais de lead inseridas no fluxo manual, gravar essa descrição amigável na coluna `description` ou nos metadados do `timeline_event` correspondente para exibição em tela.
*   **Arquivos prováveis impactados**:
    - `apps/api/src/timeline/`
*   **Critérios de Aceite**:
    - Grava eventos com sucesso associando contatos e oportunidades na timeline.

---

### Fase 3: APIs REST e Orquestração

#### Tarefa 2.10 — Criar Endpoint POST /v1/leads/manual (Caso de Uso Transacional)
*   **Objetivo**: Disponibilizar o endpoint transacional `/v1/leads/manual` que executa de forma atômica e segura todos os passos de criação manual do lead, com garantia de Rollback.
*   **Método de Implementação**:
    1. Criar o endpoint `POST /v1/leads/manual` orquestrado.
    2. Envolver todo o fluxo em uma **transação única de banco de dados** do Prisma (ex: `prisma.$transaction`).
    3. Passos da transação:
        - Validar permissão do usuário (papéis `admin`, `manager` e `seller` estão autorizados).
        - Normalizar o telefone.
        - Buscar ou Criar contato aplicando a regra de atualização segura.
        - Gravar `lead_event` com `ingestion_method = manual` e metadados de atribuição comercial. Salvar a observação textual no campo de metadados (`lead_event.conversion_data` ou similar) — *lembrando que o model Notes está excluído deste épico*.
        - Executar a regra do deal: criar deal ou registrar touchpoint de reentrada.
        - Registrar os respectivos eventos de auditoria na timeline (`contact.created`, `lead_event.created`, `deal.created`/`deal.reentry`) contendo a observação/descrição do lead.
    4. Garantir que, se qualquer uma das etapas críticas do fluxo falhar ou gerar erro, a transação inteira sofra **Rollback** automático, limpando contatos ou eventos órfãos gerados parcialmente.
*   **Arquivos prováveis impactados**:
    - `apps/api/src/leads/` (ou módulo de orquestração correspondente)
*   **Critérios de Aceite**:
    - Chamadas bem-sucedidas gravam todas as 4 tabelas de forma atômica.
    - Se houver simulação de falha ao salvar a timeline, o contato e o deal criados anteriormente na mesma chamada são desfeitos pelo Rollback da transação.

---

### Fase 4: Frontend Next.js

#### Tarefa 2.11 — Desenvolver Tela/Formulário de Criação Manual no Web App
*   **Objetivo**: Criar no frontend Next.js um formulário comercial limpo e intuitivo para que vendedores insiram leads manualmente.
*   **Método de Implementação**:
    1. Criar página ou modal `/dashboard/leads/new` no app `apps/web`.
    2. Desenvolver formulário com campos principais: Nome, Telefone, E-mail, Origem do Lead, Etapa Inicial do Funil (Novo Lead por padrão), Responsável, Tags e Observação Textual.
    3. Criar uma seção expansível "Campos Avançados de Marketing" contendo os campos técnicos de atribuição (UTM Source, UTM Medium, UTM Campaign, Creative Name, etc.) para casos em que o vendedor queira inputar dados de anúncios manualmente.
    4. Integrar com o endpoint do backend POST `/v1/leads/manual` usando o token de sessão ativa.
*   **Arquivos prováveis impactados**:
    - `apps/web/src/app/(dashboard)/leads/new/`
*   **Critérios de Aceite**:
    - O formulário envia com sucesso os dados para o backend, salvando observações na estrutura correta sem Notes model.
    - O formulário oculta campos técnicos por padrão sob uma interface limpa.

#### Tarefa 2.12 — Criar Lista Simplificada de Contatos no Frontend Next.js
*   **Objetivo**: Criar tela de consulta simplificada de contatos cadastrados no workspace ativo para que vendedores busquem registros existentes.
*   **Método de Implementação**:
    1. Criar página `/dashboard/contacts` no Next.js.
    2. Exibir tabela ou lista consumindo o endpoint `GET /v1/contacts`.
    3. Adicionar filtro/busca por nome ou telefone (chamando o backend de forma paginada).
*   **Arquivos prováveis impactados**:
    - `apps/web/src/app/(dashboard)/contacts/`
*   **Critérios de Aceite**:
    - Exibe corretamente os dados paginados e limita a exibição conforme o workspace ativo e permissão do vendedor.

---

### Fase 5: Testes e Validação Técnica

#### Tarefa 2.13 — Escrever Testes de Integração para Regras Críticas e Rollbacks
*   **Objetivo**: Escrever testes automatizados robustos que servem de salvaguarda para as regras críticas comerciais, isolamento de banco e transações.
*   **Método de Implementação**:
    1. Desenvolver testes de integração utilizando o Vitest no backend.
    2. Cenário 1 (Workspace Isolation): Garantir que um usuário do Workspace A não consiga consultar contatos ou deals do Workspace B através de `GET /v1/contacts` e `GET /v1/deals`.
    3. Cenário 2 (Deduplicação de Contatos): Tentar cadastrar o mesmo telefone em workspaces diferentes (deve passar) e repetir o telefone dentro do mesmo workspace (deve unificar/atualizar sem duplicar registro) validando a regra `deleted_at is null`.
    4. Cenário 3 (Regra do Deal Único): Tentar abrir dois deals para o mesmo contato no mesmo pipeline. Validar que o segundo input resulta apenas em touchpoint de reentrada e não duplica o card de oportunidade.
    5. Cenário 4 (Transação & Rollback): Simular falha no final da chamada de criação de lead manual e validar que nenhum dado parcial foi persistido de forma órfã no banco de dados.
*   **Arquivos prováveis impactados**:
    - `apps/api/src/contacts/contacts.service.spec.ts`
    - `apps/api/src/deals/deals.service.spec.ts`
*   **Critérios de Aceite**:
    - `pnpm test` executa e passa 100% de sucesso em todos os cenários implementados.

---

## 5. Riscos e Cuidados Inegociáveis

*   **Vazamento de Dados Inter-Workspace**: A consulta de contato ou de deal sem o filtro explícito de `workspace_id` é considerada falha crítica de segurança. Garantir que o interceptador de queries ou o service injete a variável de forma segura.
*   **Sobrescrita de Origem Original**: A primeira origem de captação comercial (`original_source` / `first_lead_event_id`) deve permanecer **imutável** durante as atualizações seguras de contato. O histórico subsequente deve viver exclusivamente em `lead_events` e `deal_touchpoints`.
*   **DDI Faltante na Normalização**: Ao tratar telefones manuais sem DDI, certificar-se de assumir o DDI do país padrão configurado no workspace (ex: `+55` para Brasil) para evitar números inválidos que impeçam disparos futuros no WhatsApp.
*   **Erros Silenciosos na Criação**: Se o fluxo de criação manual de lead falhar (por exemplo, na criação de lead_event, deal, touchpoint ou timeline), toda a transação de banco de dados deve sofrer rollback se possível, para evitar contatos ou negociações órfãs geradas parcialmente na base relacional.

---

## 6. Comandos de Validação Esperados

Ao finalizar o desenvolvimento de qualquer tarefa deste épico, execute localmente:

```bash
# 1. Validar lint, format e qualidade do código
pnpm check

# 2. Validar integridade e compilação do TypeScript
pnpm typecheck

# 3. Executar a suite de testes automatizados
pnpm test

# 4. Validar o build de produção do monorepo
pnpm build
```

---

## 7. Interfaces e Dependências Futuras (EPIC-03)

O **EPIC-02** cria toda a inteligência e a base relacional de banco de dados no backend, além do formulário de entrada de dados.

### Como ele se conecta com o EPIC-03 (Funil Comercial/Kanban):
1.  **Consumo de Dados**: O EPIC-03 focará estritamente na interface gráfica avançada (Visual Kanban, arrastar e soltar cards, mudança dinâmica de colunas). Ele utilizará a estrutura de `deals`, `pipelines` e `pipeline_stages` criada neste épico.
2.  **Ações de Mudança de Etapa**: O fluxo crítico "Lead muda de etapa no funil" detalhado no item 8 de critical-flows será consumido pelo frontend do Kanban no EPIC-03.
3.  **Visualização do Touchpoint**: O Kanban do EPIC-03 poderá renderizar pequenos insights visuais de marketing no card da oportunidade (ex: "Entrou por Google Ads; Teve reentrada por Facebook"), cujos dados foram estruturados e consolidados pelas tabelas `lead_events` e `deal_touchpoints` deste EPIC-02.
