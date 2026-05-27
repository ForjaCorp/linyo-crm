# EPIC-04 — Integração WhatsApp (Evolution API)

Status: `planned`
Prioridade: `critical`
Fase: MVP
Depende de: `EPIC-01 — Auth, Workspaces e Permissões` e `EPIC-02 — Contatos, Leads e Oportunidades`
Relaciona-se com: `EPIC-03 — Kanban de Pipeline` e `EPIC-05 — Inbox Compartilhado`

---

## 1. Objetivo

Implementar a fundação backend da integração WhatsApp/Evolution API. Este épico prepara os dados, o provider, os webhooks, as mensagens e as conversas para serem consumidos posteriormente pelo futuro EPIC-05 (Inbox Compartilhado).

---

## 2. Escopo

**Entra no EPIC-04:**
- provider abstraction `WhatsAppProvider`;
- implementação `EvolutionWhatsAppProvider`;
- configuração de conta/instância WhatsApp por workspace;
- recebimento de webhooks inbound;
- idempotência de mensagens recebidas;
- normalização de telefone;
- associação inbound message -> whatsapp account -> workspace -> contact -> conversation -> message;
- criação ou atualização segura de contato quando necessário;
- criação de lead_event/deal/touchpoint apenas quando a regra de negócio permitir, sem duplicar;
- envio outbound básico via API interna;
- fila/worker para envio outbound se a infraestrutura atual suportar;
- timeline/logs técnicos;
- retenção de raw payload.

**Fora do EPIC-04 (Fica para EPIC-05 e além):**
- UI completa de Inbox/chat;
- balões de mensagem, scroll infinito e layout de conversa;
- regras avançadas de atribuição/transferência visual;
- leitura/unread baseada em scroll;
- automações complexas;
- mídia/R2 avançado, salvo se houver necessidade mínima;
- realtime/socket completo, salvo evento interno preparatório.

---

## 3. Fronteira com EPIC-05

- EPIC-04 entrega dados, services e a fundação técnica do backend;
- EPIC-05 entrega UI de inbox/chat visualmente interativa;
- EPIC-05 consumirá os dados estruturados aqui: `conversations`, `messages`, `whatsapp_accounts`, `assignee_id`, `unread_count`, `status` e timestamps gerados no EPIC-04.

---

## 4. Riscos e Cuidados Inegociáveis

- **Webhook duplicado:** A mesma mensagem não pode gerar registros duplicados.
- **Workspace não pode vir do payload externo:** Nunca confie em IDs de workspace injetados livremente.
- **Mapear workspace pela conta/instância:** Apenas a relação `whatsapp_account -> workspace` define de quem é o dado.
- **Idempotência:** Todo o fluxo inbound deve tolerar repetições.
- **Secrets:** Nunca expor chaves da Evolution no frontend.
- **Provider lock-in:** O núcleo do CRM não deve conhecer detalhes da Evolution, usando sempre interfaces.
- **Mídia/R2:** Fora do MVP inicial (a menos que seja textualmente essencial para a prova de conceito).
- **Socket/realtime completo:** Realtime/socket completo fica para EPIC-05; no EPIC-04, no máximo preparar eventos internos sem entrega visual.
- **Não criar lead/deal indiscriminadamente:** Respeitar regras de negócio para não poluir o CRM.

---

## 5. Tarefas e Backlog

| ID | Tarefa | Status | Observação / Justificativa |
|---|---|---|---|
| 4.1 | Modelar schema WhatsApp | Pendente | Criação de tabelas, enums e constraints no Prisma |
| 4.2 | Criar provider abstraction | Pendente | Isolar CRM da API do provider via interface genérica |
| 4.3 | Implementar Evolution provider | Pendente | Integração real com a Evolution API usando variáveis de ambiente |
| 4.4 | Configuração de instância | Pendente | Mapear accounts para workspace |
| 4.5 | Webhook inbound idempotente | Pendente | Receber mensagens e lidar com eventuais reenvios seguros |
| 4.6 | Conversation/Message services | Pendente | Persistência lógica do chat e unread counts |
| 4.7 | Integração inbound com CRM | Pendente | Normalização de contato, criação seletiva de leads/deals e timeline |
| 4.8 | Outbound básico + fila/worker | Pendente | Envio via API interna usando fila para garantir retry |
| 4.9 | Testes críticos e docs | Pendente | Garantir isolamento, idempotência e mocks corretos |

---

## 6. Detalhamento das Tarefas

### 4.1 — Modelar schema WhatsApp
- **Objetivo:** Adicionar entidades de comunicação ao Prisma de forma segura e escalável.
- **Método de implementação:** Alterar o `schema.prisma`.
  - models prováveis: `WhatsAppAccount`, `Conversation`, `Message`
  - enums prováveis: account status, conversation status, message direction, message type, message status
  - campos mínimos por model
  - constraints esperadas
  - idempotência por `whatsapp_account_id + provider_message_id` (não apenas `workspace`)
  - `raw_payload` armazenado como JSONB
  - `workspace_id` obrigatório em todo model tenant
  - soft delete quando fizer sentido
  - nenhuma secret no banco em plaintext se houver token sensível
- **Arquivos prováveis impactados:** `packages/database/prisma/schema.prisma`
- **Critérios de aceite:** `prisma validate` passa, as migrations são executadas com sucesso.

### 4.2 — Criar provider abstraction
- **Objetivo:** Garantir que o sistema não dependa diretamente da Evolution.
- **Método de implementação:** Criar interface `WhatsAppProvider` genérica.
  - métodos prováveis: `getConnectionStatus`, `createOrConnectInstance`, `getQRCode`, `sendTextMessage`
  - sem chamar Evolution diretamente fora do provider.
- **Arquivos prováveis impactados:** `apps/api/src/whatsapp/providers/whatsapp.provider.ts`
- **Critérios de aceite:** Interface declarada, limpa e independente de bibliotecas específicas do Evolution.

### 4.3 — Implementar Evolution provider
- **Objetivo:** Conectar o provider com a API real da Evolution.
- **Método de implementação:** Classe `EvolutionWhatsAppProvider` que implementa a interface.
  - usar envs do backend/worker (`EVOLUTION_API_URL`, `EVOLUTION_API_KEY`)
  - não expor Evolution API ao frontend
  - testes com provider mockado, sem bater em Evolution real no CI
- **Arquivos prováveis impactados:** `apps/api/src/whatsapp/providers/evolution.provider.ts`, `apps/api/src/whatsapp/whatsapp.module.ts`
- **Critérios de aceite:** Provider realiza requisições corretamente em ambiente local, sem quebrar CI.

### 4.4 — Configuração de instância
- **Objetivo:** Controlar e linkar uma instância de WhatsApp a um workspace específico.
- **Método de implementação:** 
  - workspace-scoped (toda instância pertence a um `workspace_id`)
  - mapear `evolution_instance_id` -> `whatsapp_account` -> `workspace`
  - endpoint/admin interno para expor status/QR se necessário no frontend
- **Arquivos prováveis impactados:** Controllers e services no `WhatsappModule`.
- **Critérios de aceite:** Frontend recebe o status da conexão sem a chave da API.

### 4.5 — Webhook inbound idempotente
- **Objetivo:** Receber payloads do Evolution de forma robusta e segura.
- **Método de implementação:** Controller e service dedicados a tratar eventos da Evolution.
  - não aceitar `workspaceId` externo
  - descobrir workspace pela instância/conta
  - validar webhook/token/header
  - salvar payload bruto
  - ignorar duplicatas com segurança (idempotência no banco e na lógica)
- **Arquivos prováveis impactados:** Webhook controllers no `WhatsappModule`.
- **Critérios de aceite:** Enviar o mesmo webhook duas vezes gera apenas uma mensagem. Webhooks com tokens incorretos são rejeitados.

### 4.6 — Conversation/Message services
- **Objetivo:** Abstrair o domínio de mensagens e conversas.
- **Método de implementação:** Criar `ConversationsModule` e `MessagesModule`.
  - `findOrCreate` conversation
  - salvar inbound/outbound message
  - atualizar `lastMessageAt`/`unreadCount` quando fizer sentido
  - preparar dados estruturados para o futuro consumo no EPIC-05
- **Arquivos prováveis impactados:** `apps/api/src/conversations/*`, `apps/api/src/messages/*`
- **Critérios de aceite:** Serviços persistem e recuperam histórico corretamente.

### 4.7 — Integração inbound com CRM
- **Objetivo:** Atrelar mensagens a leads e oportunidades de venda (regras de negócio do CRM).
- **Método de implementação:** Disparar fluxo nos serviços centrais ao receber mensagens de fora.
  - normalizar telefone (E.164)
  - chamar `ContactsService.createOrUpdateContact`
  - criar `lead_event`/`deal`/`touchpoint` apenas quando regra de negócio permitir
  - não duplicar deal aberto (reutilizar deal)
  - gerar log na timeline (evento técnico e de negócio)
- **Arquivos prováveis impactados:** `MessagesService` (ou um orquestrador específico), `LeadsService`.
- **Critérios de aceite:** Primeiro "oi" de um número desconhecido gera contato, evento de lead, pipeline e registro na timeline.

### 4.8 — Outbound básico + fila/worker
- **Objetivo:** Garantir que o disparo de mensagens para fora seja resiliente e assíncrono.
- **Método de implementação:** 
  - API interna cria `message` no banco como `PENDING`
  - fila/worker envia via Provider
  - retries/backoff se já houver infraestrutura
  - status `SENT`/`FAILED` de acordo com resultado
  - provider mockado em testes
- **Arquivos prováveis impactados:** Filas, Producers e Workers no sistema (ex: `apps/worker`).
- **Critérios de aceite:** Mensagens na fila sofrem retentativa se a API falhar.

### 4.9 — Testes críticos e docs
- **Objetivo:** Garantir a confiabilidade da fundação técnica antes de iniciar UI.
- **Método de implementação:** Escrever specs para fluxos-chave.
  - idempotência de webhook
  - workspace isolation
  - provider mockado
  - contato/conversa/mensagem integrados
  - falha de envio
  - validação de webhook
- **Arquivos prováveis impactados:** `*.spec.ts` em todo o core de WhatsApp e Mensageria.
- **Critérios de aceite:** Bateria de testes aprova sem hits externos.

---

## 7. Comandos de Validação Esperados

Ao final da implementação ou durante as etapas:
```bash
pnpm check
pnpm typecheck
pnpm test
pnpm build
```
