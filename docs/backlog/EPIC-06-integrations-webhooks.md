# EPIC-06 — Integrações e Webhooks

Status: `planned`  
Prioridade: `high`  
Fase: MVP  
Depende de: `EPIC-02 — Contatos, Leads e Oportunidades` e `EPIC-03 — Funil Comercial`

---

## 1. Objetivo

Implementar a infraestrutura de integrações externas do Linyo CRM. Isso cobre o recebimento de leads via webhooks de entrada (de plataformas de anúncios e gateways de pagamento) e a notificação de sistemas externos via webhooks de saída.

---

## 2. Escopo entra

Entra neste épico:

- criação de webhooks de entrada (Incoming Webhooks);
- suporte a payloads estruturados de parceiros (Meta Ads, Hotmart, Kiwify, etc.);
- mapeamento dinâmico de campos ou parsers pré-definidos para entrada de leads;
- receiver durável para eventos de webhook com fila de processamento/retry;
- retentiva e reprocessamento de eventos recebidos com idempotência;
- observabilidade de eventos processados, duplicados, ignorados e falhos;
- criação de webhooks de saída (Outgoing Webhooks);
- assinatura de segurança nos webhooks de saída (`X-Linyo-Signature`);
- retentativas automáticas com backoff exponencial para falhas de webhooks de saída;
- logs detalhados de envios e recebimentos;
- interface para configurar webhooks e visualizar logs;
- versão 1 da API de integrações (`/v1`).

---

## 3. Escopo não entra

Não entra neste épico:

- integração direta via SDK/OAuth (ex: login direto com a conta de anúncio);
- automação avançada de payloads;
- suporte a webhooks bidirecionais complexos sem validação;
- integração nativa profunda com ERPs específicos fora de webhook;
- transformações de payload customizadas via JavaScript/Node na UI (como n8n).

---

## 4. Entidades principais

Entidades envolvidas:

- `incoming_webhooks`;
- `incoming_webhook_logs`;
- `outgoing_webhooks`;
- `outgoing_webhook_deliveries`;
- `contacts`;
- `lead_events`;
- `deals`.

---

## 5. Regras de Segurança e Assinatura

- Webhooks de entrada usam tokens únicos (`/v1/incoming-webhooks/{token}`).
- Webhooks de saída incluem assinatura hash HMAC-SHA256 gerada com a chave secreta do webhook.
- O segredo de assinatura de webhooks de saída é exibido apenas uma vez para o usuário.

---

## 6. Regras de Retentativa

- Webhooks de saída que falham (status HTTP fora de 2xx) entram em fila de retentativa.
- Limite de 5 tentativas com backoff exponencial.
- Status do webhook de saída vira `failed` após esgotar tentativas.

---

## 7. Dependências

Depende de:

- auth/workspaces;
- contatos/deals;
- fila Redis/BullMQ para retentativas de webhooks de saída;
- banco Postgres para persistência de logs e configurações.

---

## 8. Critérios macro de conclusão

Este épico estará concluído quando:

- usuário cria incoming webhook e recebe URL única;
- envio de payload de teste do Meta Ads cria contato e deal com origem mapeada;
- usuário configura outgoing webhook para o evento `deal.stage_changed`;
- movimentação do deal no Kanban envia payload JSON correto ao destino;
- payloads de saída possuem cabeçalho `X-Linyo-Signature` válido;
- falha de entrega de saída dispara retentativas automáticas;
- interface exibe logs de recebimento e envio de webhooks com status HTTP;
- testes cobrem assinatura, parser e fila de retentativas.

---

## 9. Riscos e cuidados

- Sobrecarga de requisições de webhook de entrada (necessário rate limiting básico).
- Exposição de chaves e dados sensíveis nos logs de webhooks.
- Latência alta ao processar webhooks de entrada de forma síncrona (usar queues se necessário).

---

## 10. Notas para detalhamento futuro

Antes de iniciar este épico, detalhar tarefas como:

- models Prisma para Incoming/Outgoing Webhooks e logs;
- controller de recebimento de webhook com parsers específicos;
- service de assinatura HMAC e entrega de webhooks de saída;
- worker de retentativas de webhooks;
- receiver/fila durável para webhooks genéricos, com observabilidade e retries;
- tela de configurações de integrações e visualização de logs.

Observação:

- o primeiro caso de uso pode ser WhatsApp, mas a infraestrutura deve ser generalizável para outras integrações externas.
