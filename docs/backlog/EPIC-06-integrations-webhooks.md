# EPIC-06 — Integrações e Webhooks

Status: `done`
Prioridade: `high`  
Fase: `MVP`  
Depende de: `EPIC-01 — Auth, Workspaces e Permissões`, `EPIC-02 — Contatos, Leads e Oportunidades` e `EPIC-03 — Funil Comercial`

---

## 1. Objetivo

Implementar a infraestrutura genérica de integrações externas do Linyo CRM para receber eventos por webhook, transformar esses eventos em registros comerciais e emitir webhooks de saída para sistemas externos.

Este épico precisa ser suficientemente genérico para atender diferentes integrações sem virar uma solução improvisada para um provedor específico. O primeiro caso de uso deve ser simples, previsível e reutilizável.

---

## 2. Escopo do Épico

### Entra no EPIC-06

- criação de webhooks de entrada por workspace;
- recebimento de payloads externos com autenticação por token/secret;
- mapeamento de payloads para dados de negócio do CRM;
- processamento assíncrono e durável de eventos recebidos;
- deduplicação/idempotência de eventos;
- logs de recebimento, processamento e falha;
- criação de webhooks de saída por workspace;
- assinatura HMAC em webhooks de saída;
- retries automáticos com backoff;
- fila durável para webhooks de saída;
- consulta de logs e entregas pela UI;
- API versionada em `/v1`.

### Não entra no EPIC-06

- OAuth/SDK direto com plataformas externas;
- construtor de automações com canvas e lógica avançada (ver EPIC-13);
- transformações customizadas em JavaScript na UI;
- integração profunda e nativa com ERPs específicos;
- replay avançado para terceiros sem controle;
- backfill/reconciliação específica da Evolution;
- reset/recreate de instância WhatsApp;
- builder com canvas e ramificações livres.

---

## 3. Fronteiras do Produto

### Com EPIC-02 e EPIC-03

- incoming webhooks podem criar ou atualizar contatos, lead events, deals e timeline events;
- a regra de negócio de contato, lead, deal e funil continua pertencendo ao núcleo comercial;
- o webhook entrega o evento, mas não deve recriar a lógica do CRM fora dos serviços existentes.

### Com EPIC-04 e EPIC-05

- WhatsApp já é uma integração existente do produto, mas a confiabilidade operacional específica do canal fica no EPIC-11;
- o EPIC-06 não deve duplicar lógica de webhook/WhatsApp nem conter ajustes específicos da Evolution;
- o EPIC-06 fornece a base genérica que o EPIC-11 pode consumir no futuro.

### Com EPIC-11

- EPIC-06 entrega a infraestrutura genérica de webhooks, fila, retry, logs e observabilidade;
- EPIC-11 usa essa base para confiabilidade WhatsApp, backfill, reconciliação operacional e reset de conexão;
- não misturar o domínio WhatsApp reliability com a camada genérica deste épico.

Observação de implementação:

- o primeiro ciclo implementável deste épico será **somente Incoming Webhooks MVP**;
- outgoing webhooks foram entregues no Ciclo 2 deste épico;
- EPIC-11 permanece responsável pela confiabilidade específica do WhatsApp.

---

## 4. Definições de Produto

### 4.1 Integração de entrada

É quando um sistema externo envia um evento para o Linyo CRM e o CRM precisa:

- validar a origem;
- garantir workspace;
- persistir o evento;
- evitar duplicidade;
- processar o payload;
- transformar o evento em contato, lead, deal ou timeline.

Exemplos:

- landing page/form;
- checkout;
- ferramenta no-code;
- plataforma de anúncios;
- sistema próprio do cliente.

### 4.2 Integração de saída

É quando o Linyo CRM envia um evento interno para um sistema externo.

Exemplos:

- deal mudou de etapa;
- contato foi criado;
- mensagem foi recebida;
- mensagem foi enviada;
- conversa foi arquivada ou reaberta.

### 4.3 Webhook genérico

É a infraestrutura base que suporta:

- cadastro;
- autenticação;
- persistência;
- fila;
- retry;
- logs;
- auditoria;
- observabilidade.

O webhook genérico não é um adaptador de provedor. Ele é o motor que permite diferentes integrações.

---

## 5. Menor MVP Viável

O menor MVP útil do EPIC-06 é:

1. receber webhooks de entrada com token por URL;
2. persistir e deduplicar eventos;
3. processar payload simples para criar/atualizar contato e lead;
4. emitir webhooks de saída assinados;
5. registrar logs e status de entrega;
6. permitir configuração e consulta básica pela UI.

### Primeiro caso de uso recomendado

**JSON genérico com field mapping.**

#### Por que essa é a melhor primeira escolha?

- é o formato mais universal;
- cobre landing pages, forms, checkouts e ferramentas no-code;
- evita prender o MVP a um provedor específico;
- valida a infraestrutura completa com menos complexidade.

#### O que fica fora do MVP inicial

- Meta Lead Ads como integração dedicada completa;
- parsers específicos em excesso;
- mapeamento visual sofisticado;
- replay manual avançado;
- automação customizada em código;
- observabilidade pesada estilo BI.

---

## 6. Ciclo 1 — Incoming Webhooks MVP

Status: `done`

O Ciclo 1 está concluído. Ele entrega o menor fluxo útil de webhooks de entrada
para validação em beta. Os ciclos posteriores deste épico permanecem planejados.

O primeiro ciclo implementável deste épico cobre apenas a entrada de webhooks genéricos com persistência, dedupe e processamento mínimo para CRM.

### 6.1 Escopo exato do ciclo 1

- incoming webhook por workspace;
- token público por URL;
- persistência de evento recebido;
- dedupe/idempotência;
- parser JSON genérico com field mapping simples;
- criação ou atualização de contato;
- criação de lead event quando aplicável;
- log/status de processamento;
- endpoint admin mínimo para listar eventos e webhooks;
- detalhe de evento para auditoria.

### 6.2 Itens explicitamente fora do ciclo 1

- outgoing webhooks;
- HMAC outgoing;
- deliveries;
- retry outgoing;
- UI completa;
- builder com canvas;
- Meta Lead Ads dedicado;
- WhatsApp reliability;
- `event_outbox`.

### 6.3 Decisões técnicas fechadas

- módulo: `integrations`;
- webhook público com token por URL;
- token armazenado como hash + `last4`;
- sem secret separado neste ciclo;
- limite de payload `1mb`;
- dedupe por `incomingWebhookId + externalEventId` ou fallback para hash canônico do payload;
- duplicata responde `200 OK` com `duplicate=true`;
- mapping simples por dot notation (`fieldMappingJson` é obrigatório na criação, exigindo `contact.phone` como dot-path válido);
- exclusão de webhook por soft delete (`DELETE /v1/integrations/incoming-webhooks/:id` marcando status `INACTIVE` e populando `deletedAt`);
- listagem de eventos sem retornar `payloadJson` e `headersJson` para otimizar desempenho;
- detalhe de evento com mascaramento server-side case-insensitive para chaves contendo termos confidenciais (ex: `password`, `token`, `authorization`, `cvv`);
- webhook configurável por workspace;
- workspace nunca vem no body.

### 6.4 Schema mínimo

#### `incoming_webhooks`

Campos:

- `id`;
- `workspaceId`;
- `name`;
- `status`;
- `tokenHash`;
- `tokenLast4`;
- `parserType`;
- `fieldMappingJson`;
- `createdById`;
- `updatedById`;
- `createdAt`;
- `updatedAt`;
- `deletedAt`.

Relações:

- `workspace`;
- `createdBy`;
- `updatedBy`;
- `events`.

Índices e uniques:

- unique em `tokenHash`;
- índice em `[workspaceId, status]`;
- índice em `[workspaceId, createdAt]`.

Soft delete:

- sim, somente no webhook.

#### `incoming_webhook_events`

Campos:

- `id`;
- `workspaceId`;
- `incomingWebhookId`;
- `externalEventId?`;
- `dedupeKey`;
- `status`;
- `receivedAt`;
- `processedAt?`;
- `payloadJson`;
- `headersJson?`;
- `normalizedPayloadJson?`;
- `errorCode?`;
- `errorMessage?`;
- `attemptCount`;
- `contactId?`;
- `leadEventId?`;
- `createdAt`.

Relações:

- `workspace`;
- `incomingWebhook`;
- `contact`;
- `leadEvent`.

Índices e uniques:

- unique em `[incomingWebhookId, dedupeKey]`;
- índice em `[workspaceId, status, receivedAt]`;
- índice em `[workspaceId, externalEventId]`.

Soft delete:

- não, evento é auditoria imutável.

### 6.5 Endpoints do ciclo 1

- `POST /v1/webhooks/incoming/:token` público;
- CRUD admin mínimo para incoming webhooks;
- `GET /v1/integrations/incoming-webhooks`;
- `POST /v1/integrations/incoming-webhooks`;
- `GET /v1/integrations/incoming-webhooks/:id`;
- `PATCH /v1/integrations/incoming-webhooks/:id`;
- `GET /v1/integrations/incoming-webhooks/:id/events`;
- `GET /v1/integrations/incoming-webhooks/events/:eventId`.

Status codes:

- `202 Accepted`: payload aceito e enfileirado;
- `404 Not Found`: token inválido no receiver público;
- `200 OK`: duplicata idempotente com `duplicate=true`;
- `400 Bad Request`: JSON malformado;
- `413 Payload Too Large`: payload acima do limite;
- `422 Unprocessable Entity`: payload sem campos obrigatórios mapeados;
- `500 Internal Server Error`: falha de persistência ou enqueue antes de aceitar o evento.

### 6.6 Fluxo de processamento

- request chega;
- token identifica webhook e workspace;
- evento é persistido;
- dedupe é aplicado;
- job assíncrono é enfileirado;
- parser JSON genérico aplica field mapping;
- serviços existentes de contacts, leads e timeline são acionados quando aplicável;
- evento termina como `PROCESSED`, `FAILED` ou `IGNORED`.

### 6.7 Testes obrigatórios

- token válido;
- token inválido;
- payload grande;
- dedupe por chave;
- reenvio não duplica lead;
- workspace isolation;
- parser com payload válido;
- parser com payload sem campos obrigatórios;
- contato existente não é sobrescrito indevidamente;
- evento falho registra erro;
- evento processado registra status;
- admin não acessa evento de outro workspace.

### 6.8 Riscos

- duplicidade de leads;
- vazamento de payload sensível em logs;
- mapping flexível demais;
- processamento pesado no request;
- token exposto;
- cross-workspace.

### 6.9 Plano de PRs pequenos

| PR | Título sugerido | Objetivo | Arquivos prováveis | Testes obrigatórios | Critérios de aceite | Commit sugerido |
|---|---|---|---|---|---|---|
| 1 | `feat(api): scaffold incoming webhook schema` | Criar schema mínimo, enums e módulo base | `packages/database/prisma/schema.prisma`, `packages/database/prisma/migrations/*`, `apps/api/src/app.module.ts`, `apps/api/src/integrations/*` | `prisma validate`, typecheck, build do app | Schema migra, módulo sobe, modelos existem | `feat(api): scaffold incoming webhook schema` |
| 2 | `feat(api): add minimal incoming webhook admin CRUD` | Criar cadastro/listagem/consulta mínima do webhook | `apps/api/src/integrations/incoming-webhooks/*`, DTOs, controller, service, specs | criar/listar/consultar/atualizar webhook, permissões, token exibido uma vez | Admin consegue criar e ativar/inativar webhook por workspace | `feat(api): add incoming webhook admin CRUD` |
| 3 | `feat(api): receive and persist incoming webhook events` | Criar receiver público, persistência e dedupe | `apps/api/src/integrations/incoming-webhooks/*`, queue/job definitions, specs | token válido/inválido, payload grande, dedupe, workspace isolation | `POST` aceita, persiste e enfileira sem duplicar | `feat(api): receive and persist incoming webhook events` |
| 4 | `feat(api): process incoming webhook payloads into CRM records` | Parser JSON + criação/atualização de contato e lead event | `apps/api/src/integrations/incoming-webhooks/*`, `apps/api/src/contacts/*`, `apps/api/src/leads/*`, `apps/api/src/timeline/*`, worker processador, specs | parser válido, parser sem campos obrigatórios, contato existente preservado, evento falho/processed | Payload mapeado vira contato + lead event com logs corretos | `feat(api): process incoming webhook payloads into CRM records` |
| 5 | `feat(api): expose incoming webhook logs and harden receiver` | Listagem/detalhe de logs, masking e hardening | `apps/api/src/integrations/incoming-webhooks/*`, controllers/queries, specs | listagem/detalhe, masking, status final, erro registrado, admin isolation | Admin vê logs claros, sem vazar segredo, com status final | `feat(api): expose incoming webhook logs and harden receiver` |

### 6.10 O que não implementar neste ciclo

- outgoing webhooks;
- HMAC outgoing;
- deliveries;
- retry outgoing;
- UI completa;
- builder com canvas;
- Meta Lead Ads dedicado;
- WhatsApp reliability;
- `event_outbox`.

---

## 7. Ciclo 2 — Outgoing Webhooks MVP

O EPIC-06 continua cobrindo outgoing webhooks, assinatura HMAC, deliveries, retries, logs de entrega e UI completa, mas tudo isso entra em ciclos posteriores depois da validação do Incoming Webhooks MVP.

Status do ciclo 2: `done`.

Entregue: configuração por workspace, HMAC-SHA256, persistência de entregas,
fila com quatro tentativas e backoff, recuperação de pendências, bloqueio SSRF
com validação de DNS e redirects, e consulta do histórico na UI.

Observação:

- a confiabilidade específica do WhatsApp continua fora deste épico e permanece no EPIC-11;
- o primeiro ciclo do EPIC-06 precisa ser pequeno, seguro e útil por si só.

---

## 8. Modelo de Dados Recomendado

### 8.1 `incoming_webhooks`

Campos:

- `id`;
- `workspaceId`;
- `name`;
- `status`;
- `token`;
- `secretHash` ou `secretEncrypted`;
- `parserType`;
- `parserConfigJson`;
- `createdById`;
- `updatedById`;
- `createdAt`;
- `updatedAt`;
- `deletedAt`.

Índices e uniques:

- unique `[workspaceId, token]`;
- index `[workspaceId, status]`.

### 8.2 `incoming_webhook_events`

Campos:

- `id`;
- `workspaceId`;
- `incomingWebhookId`;
- `externalEventId`;
- `dedupeKey`;
- `payloadJson`;
- `headersJson`;
- `normalizedPayloadJson`;
- `status`;
- `httpStatus`;
- `receivedAt`;
- `processedAt`;
- `errorCode`;
- `errorMessage`;
- `attemptCount`;
- `createdAt`.

Índices e uniques:

- unique `[incomingWebhookId, dedupeKey]`;
- index `[workspaceId, status, receivedAt]`.

### 8.3 Observação sobre outgoing e outbox

Outgoing webhooks, deliveries e `event_outbox` não entram no esquema mínimo deste ciclo. Eles permanecem como evolução posterior do próprio EPIC-06, depois que o Incoming Webhooks MVP estiver validado.
