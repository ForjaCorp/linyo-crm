# EPIC-04 — Integração WhatsApp (Evolution API)

Status: `done`
Prioridade: `critical`
Fase: MVP
Depende de: `EPIC-01 — Auth, Workspaces e Permissões` e `EPIC-02 — Contatos, Leads e Oportunidades`
Relaciona-se com: `EPIC-03 — Kanban de Pipeline` e `EPIC-05 — Inbox Compartilhado`

---

## 1. Objetivo

Implementar a fundação backend da integração WhatsApp/Evolution API para que o CRM consiga conectar contas, receber mensagens, persistir conversas/mensagens e enviar outbound de forma assíncrona e segura.

Este épico prepara a base técnica que será consumida pelo EPIC-05, sem entregar ainda a interface visual de inbox.

---

## 2. Escopo

**Entra no EPIC-04:**
- provider abstraction `WhatsAppProvider`;
- implementação `EvolutionWhatsAppProvider`;
- pacote server-only para o provider;
- configuração de conta/instância WhatsApp por workspace;
- recebimento de webhooks inbound;
- idempotência de mensagens recebidas;
- normalização de telefone;
- associação inbound `message -> conversation -> contact -> whatsapp_account -> workspace`;
- criação ou atualização segura de contato quando necessário;
- criação de `lead_event` / `deal` / `timeline_event` apenas quando a regra de negócio permitir;
- envio outbound básico via API interna;
- fila/worker para envio outbound;
- retenção de `raw_payload`;
- testes críticos dos fluxos inbound/outbound.

**Fora do EPIC-04 (fica para EPIC-05 e além):**
- UI completa de Inbox/chat;
- balões de mensagem, scroll infinito e layout de conversa;
- regras avançadas de atribuição/transferência visual;
- leitura/unread baseada em scroll;
- mídia avançada e tratamento rico de anexos;
- realtime/socket completo;
- automações complexas;
- chatbot avançado;
- qualquer frontend novo.

---

## 3. Fronteira com EPIC-05

- EPIC-04 entrega dados, services e a fundação técnica do backend.
- EPIC-05 entrega a interface de Inbox compartilhado.
- EPIC-05 consumirá os dados estruturados aqui: `conversations`, `messages`, `whatsapp_accounts`, `assignee_id`, `unread_count`, `status` e timestamps.

---

## 4. Riscos e Cuidados Inegociáveis

- Webhook duplicado não pode gerar registros duplicados.
- `workspaceId` nunca pode vir do payload externo.
- O workspace do dado WhatsApp é resolvido pela relação `whatsapp_account -> workspace`.
- Todo fluxo inbound deve tolerar reprocessamento.
- Secrets da Evolution nunca podem vazar para o frontend.
- O núcleo do CRM não deve conhecer detalhes da Evolution.
- Mídia/R2 avançado fica fora do MVP.
- Realtime/socket completo fica para EPIC-05.
- Não criar `lead_event` / `deal` indiscriminadamente.

---

## 5. Tarefas e Backlog

| ID | Tarefa | Status | Observação / Justificativa |
|---|---|---|---|
| 4.1 | Modelar schema WhatsApp | `done` | Entidades e constraints de WhatsApp já estavam no schema base do projeto. |
| 4.2 | Criar provider abstraction | `done` | `WhatsAppProvider` isolado em pacote server-only. |
| 4.3 | Implementar Evolution provider | `done` | `EvolutionWhatsAppProvider` isolado do restante do CRM. |
| 4.4 | Configuração de instância | `done` | Conta WhatsApp vinculada ao workspace com status/QR. |
| 4.5 | Webhook inbound idempotente | `done` | Inbound valida workspace pela conta, salva dados e evita duplicidade. |
| 4.6 | Conversation/Message services | `done` | Serviços dedicados para persistência de conversa, mensagem e unread count. |
| 4.7 | Integração inbound com CRM | `done` | Contato, lead_event, deal e timeline integram o inbound quando aplicável. |
| 4.8 | Outbound básico + fila/worker | `done` | Endpoint interno, Message `PENDING`, BullMQ/Redis e worker assíncrono. |
| 4.9 | Testes críticos e docs | `done` | Testes cobrindo isolamento, idempotência, fila, worker e provider. |

---

## 6. Entregas Realizadas

### 6.1 Provider server-only

- Novo pacote `packages/whatsapp-provider`.
- `EvolutionWhatsAppProvider` fora de `apps/api/src`.
- Reutilização do mesmo contrato pelo `apps/api` e `apps/worker`.
- Leitura de `EVOLUTION_API_URL` e `EVOLUTION_API_KEY` apenas em runtime server-side.
- Quando `EVOLUTION_WEBHOOK_URL` está definido, o provider registra automaticamente o webhook da instância na Evolution.

### 6.2 Configuração de conta

- `WhatsappAccountsService` cria e consulta contas por workspace.
- A instanciação usa `evolutionInstanceId` próprio para evitar colisões entre tenants.
- O status da conta é consultado e atualizado pelo backend.

### 6.3 Webhook inbound

- `WebhooksController` exige `EVOLUTION_WEBHOOK_SECRET`; quando ausente, rejeita a chamada sem processar o evento.
- `WebhooksService` resolve workspace pela conta Evolution.
- O fluxo inbound é idempotente e não depende de `workspaceId` externo.
- Conflitos de concorrência em conversation/message não descartam mensagem válida.
- A URL do webhook deve ser alcançável pela Evolution via `EVOLUTION_WEBHOOK_URL`.

### 6.4 Conversations e messages

- `ConversationsService` faz create-or-recover com segurança em concorrência.
- `MessagesService` possui contratos separados para inbound e outbound.
- `assertConversationAccess` foi corrigido para validar apenas pertencimento ao workspace.

### 6.5 CRM effects

- `lead_event`, `deal` e `timeline_event` só disparam quando a conversa e a mensagem realmente foram criadas.
- O fluxo evita duplicação de efeitos comerciais no reprocessamento inbound.

### 6.6 Outbound assíncrono

- API cria `Message` `OUTBOUND/PENDING`.
- A API enfileira job em `whatsapp-outbound`.
- Worker reidrata por `messageId + workspaceId`.
- Worker envia via provider e marca `SENT` ou `FAILED`.
- BullMQ está ligado ao `REDIS_URL` existente.
- O provider antigo em `apps/api/src/whatsapp/providers` foi removido.

---

## 7. Riscos Aceitos no MVP

- Não existe UI de inbox neste épico.
- Não existe mídia avançada neste épico.
- Não existe delivered/read neste épico.
- Existe risco residual de duplicação outbound se o provider enviar com sucesso e o update local para `SENT` falhar antes do job finalizar; isso fica aceito no MVP.
- Realtime completo fica para o EPIC-05.

---

## 8. Comandos de Validação

### Checks de qualidade

```bash
pnpm check
pnpm typecheck
pnpm test
pnpm build
```

### Smoke operacional

```bash
pnpm --filter @linyo/api exec node
```

Smoke realizado com `Queue`, `Worker` e `QueueEvents` usando `REDIS_URL` real e fila temporária `whatsapp-outbound-smoke-*`.
