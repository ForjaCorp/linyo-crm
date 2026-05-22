# EPIC-02 — Contatos, Leads e Oportunidades

Status: `planned`  
Prioridade: `critical`  
Fase: MVP  
Depende de: `EPIC-01 — Auth, Workspaces e Permissões`

---

## 1. Objetivo

Implementar a base comercial do CRM: contatos, eventos de entrada de lead, oportunidades e touchpoints.

Este épico deve transformar entradas de leads em dados organizados, preservando histórico de origem e evitando duplicidades.

---

## 2. Escopo entra

Entra neste épico:

- CRUD básico de contatos;
- normalização de telefone;
- deduplicação por `workspace_id + phone_e164`;
- criação de lead manual;
- criação de `lead_events`;
- criação de `deals`;
- criação de `deal_touchpoints`;
- regra de uma oportunidade aberta por contato no funil principal;
- atualização segura de contato;
- origem real do lead separada do método de entrada;
- tags básicas em contato, se simples;
- notas iniciais associadas ao contato/deal, se simples;
- timeline básica para criação manual.

---

## 3. Escopo não entra

Não entra neste épico:

- inbox de WhatsApp;
- integração com Evolution;
- webhooks completos;
- importação por planilha;
- dashboard avançado;
- automações;
- campos personalizados robustos;
- múltiplos funis avançados;
- atribuição multi-touch avançada;
- BI de campanhas.

---

## 4. Entidades principais

Entidades envolvidas:

- `contacts`;
- `lead_events`;
- `deals`;
- `deal_touchpoints`;
- `tags`;
- `contact_tags`;
- `timeline_events`.

---

## 5. Regras principais

- Contato é único por telefone dentro de um workspace.
- E-mail não é único.
- Método de entrada não é a origem comercial.
- Todo lead manual válido deve criar `lead_event`.
- Histórico de origem não deve ser sobrescrito.
- Reentrada cria novo `lead_event`.
- Se já existe oportunidade aberta, não criar outra.
- Se não existe oportunidade aberta, criar oportunidade.
- Oportunidade é negociação comercial, não contato nem conversa.
- Timeline deve registrar ações importantes.

---

## 6. Criação manual de lead

O fluxo deve:

- validar workspace e permissão;
- normalizar telefone;
- buscar contato existente;
- criar ou atualizar contato com segurança;
- criar `lead_event` com `ingestion_method = manual`;
- criar oportunidade se não existir aberta;
- criar touchpoint se já existir oportunidade aberta;
- aplicar tags;
- criar nota se houver observação;
- gerar timeline.

---

## 7. Dependências

Depende de:

- auth/workspaces/permissões;
- Prisma e Postgres;
- pipeline default ou estrutura mínima de pipeline;
- timeline mínima;
- regras de data model.

---

## 8. Critérios macro de conclusão

Este épico estará concluído quando:

- contato pode ser criado manualmente;
- telefone é normalizado;
- duplicidade por telefone dentro do workspace é bloqueada;
- e-mail repetido é permitido;
- lead manual cria `lead_event`;
- origem real pode ser Meta Ads, Google Ads etc., mesmo com entrada manual;
- oportunidade é criada quando não existe aberta;
- reentrada não duplica oportunidade aberta;
- touchpoint é criado em reentrada;
- timeline registra ações principais;
- testes cobrem deduplicação e reentrada.

---

## 9. Riscos e cuidados

- Não criar unicidade global de telefone.
- Não criar unicidade de e-mail.
- Não sobrescrever origem original.
- Não misturar origem comercial com método de entrada.
- Não duplicar deal aberto.
- Não expor campos técnicos demais para usuário comum.

---

## 10. Notas para detalhamento futuro

Antes de iniciar este épico, detalhar tarefas como:

- criar models Prisma;
- criar services de contato;
- criar use case de lead manual;
- criar endpoints;
- criar telas/formulários;
- criar testes de deduplicação;
- criar timeline inicial.
