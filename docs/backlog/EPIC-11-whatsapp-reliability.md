# EPIC-11 — Confiabilidade WhatsApp

Status: `done`
Prioridade: `high`
Fase: Pós-MVP
Depende de: `EPIC-04 — Integração WhatsApp (Evolution API)` e `EPIC-06 — Integrações e Webhooks`
Relaciona-se com: `EPIC-05 — Inbox Compartilhado`

---

## 1. Objetivo

Aumentar a resiliência operacional do canal WhatsApp depois do MVP validado, cobrindo downtime, reconciliação de status e troca de instância sem reabrir o EPIC-05.

---

## 2. Linhas de trabalho

### 2.1 Backfill de mensagens durante downtime da API

- Problema: se a API estiver fora, webhooks podem ser perdidos.
- Escopo:
  - investigar endpoints da Evolution para listar mensagens recentes;
  - importar uma janela curta;
  - deduplicar por `providerMessageId`;
  - respeitar as regras validadas de `fromMe`, `unread`, `lead_event`, `deal` e `timeline`.
- Critério inicial:
  - recuperar mensagens recentes sem duplicar e sem alterar `unread_count` indevidamente.
- Prioridade: `P1/P2` antes de uso produtivo intenso.

### 2.2 Reset/recreate explícito de instância WhatsApp

- Problema: `logout` desconecta a sessão, mas não garante um reset limpo para troca de número.
- Escopo:
  - criar endpoint separado para resetar conexão;
  - avaliar delete/recreate da instância;
  - manter o `disconnect` atual como logout.
- Critério inicial:
  - permitir trocar número sem depender de estado stale da Evolution.
- Prioridade: `P1` se houver troca frequente de número.

### 2.3 Reconciliação e monitoramento de status Evolution

- Problema: a Evolution pode divergir entre webhook, `fetchInstances` e `connectionState`.
- Escopo:
  - logs e métricas;
  - rotina de reconciliação conservadora;
  - visibilidade para estados transitórios e inconsistências operacionais.
- Critério inicial:
  - identificar e corrigir divergências sem rebaixar status funcionalmente válido.
- Prioridade: `P2`.

---

## 3. Fora do escopo

- UI/preview de merge assistido não entra aqui.
- Se esse tema virar prioridade, abrir depois um épico separado de `Contacts/Data Quality`.

---

## 4. Tabela de Tarefas e Backlog

| ID | Tarefa | Status | Observação / Justificativa |
|---|---|---|---|
| **11.1** | Backfill de mensagens durante downtime | `done` | Ação autenticada e escopada ao workspace; consulta até 100 mensagens das últimas 24h e reutiliza o fluxo idempotente de webhook. |
| **11.2** | Reset/recreate explícito de instância | `done` | Endpoint e ação na interface apagam e recriam a sessão, mantendo o registro da conta; logout segue separado. |
| **11.3** | Reconciliação/monitoramento de status Evolution | `done` | Worker consulta todas as contas, com leitura e atualização escopadas por workspace, registra contagens e preserva estados válidos diante de relatos transitórios. |

---

## 5. Notas para detalhamento futuro

Antes de iniciar este épico, detalhar tarefas como:

- estratégia de janela curta para backfill;
- endpoint de reset/recreate e comportamento idempotente;
- métricas e logs de reconciliação do status Evolution;
- testes de deduplicação, status e recuperação operacional.
