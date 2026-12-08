# Linyo — Modelo de Dados do MVP

Status: `draft`  
Produto: **Linyo**  
Repositório: `linyo-crm`  
Escopo: MVP

---

## 1. Objetivo deste documento

Este documento descreve o modelo de dados conceitual do MVP completo do Linyo.

> [!NOTE]
> Como este é um modelo conceitual do MVP completo, a modelagem física real em [schema.prisma](file:///home/moralzin/dev/linyo-crm/packages/database/prisma/schema.prisma) evolui de forma incremental. O EPIC-07 adiciona ao schema os dados de importação e as estruturas mínimas de tags e notas usadas pelo fluxo; o restante dos módulos planejados, como tarefas e relações de tags com deals, continua condicionado aos seus épicos. Campos ou tabelas explicitamente assinalados como "planejados" ou "futuros" no corpo deste documento podem não existir no schema físico.

Este documento deve orientar:

- modelagem no Prisma;
- criação de migrations;
- decisões de relacionamento;
- constraints;
- índices;
- regras de multi-workspace;
- evolução futura do produto.

Este documento serve como referência de design de produto e não deve ser confundido com o espelho direto do `schema.prisma` físico atual.

---

## 2. Convenções gerais

### 2.1 Nomes

Os nomes de tabelas, campos, enums e eventos técnicos devem usar inglês.

Exemplos:

```txt
contacts
deals
lead_events
workspace_members
whatsapp_accounts
```

A documentação de produto fica em PT-BR, mas os nomes técnicos ficam em EN-US.

---

### 2.2 Identificadores

Padrão recomendado:

```txt
id: UUID
```

Todas as principais entidades devem usar UUID.

---

### 2.3 Datas

Campos padrão:

```txt
created_at
updated_at
deleted_at
```

Regras:

- `created_at`: data de criação.
- `updated_at`: data da última atualização.
- `deleted_at`: soft delete quando fizer sentido.
- Nem toda tabela precisa de `deleted_at`, mas entidades principais devem ter.

---

### 2.4 Multi-workspace

Todo dado operacional do CRM deve pertencer a um workspace.

Regra:

> Nenhum dado de tenant deve existir sem `workspace_id`.

Exemplos de tabelas que devem ter `workspace_id`:

```txt
contacts
deals
lead_events
conversations
messages
tasks
notes
tags
webhooks
imports
timeline_events
whatsapp_accounts
```

Exceções:

```txt
users
workspaces
workspace_members
```

Mesmo assim, `workspace_members` tem `workspace_id`.

---

### 2.5 Soft delete

Usar `deleted_at` em entidades que o usuário pode apagar ou arquivar.

Exemplos:

```txt
contacts
deals
pipelines
pipeline_stages
tags
notes
tasks
whatsapp_accounts
```

Dados históricos e logs geralmente não devem ser apagados fisicamente no MVP.

---

## 3. Visão geral das entidades

Entidades principais do MVP:

```txt
users
workspaces
workspace_members

contacts
lead_events
deal_touchpoints

pipelines
pipeline_stages
deals
lost_reasons

whatsapp_accounts
conversations
messages
files

tags
contact_tags
deal_tags

tasks
notes
timeline_events

custom_field_definitions
custom_field_values

message_templates

incoming_webhooks
incoming_webhook_events
outgoing_webhooks
outgoing_webhook_deliveries

import_jobs
import_job_rows

app_releases
```

---

## 4. Usuários e workspaces

## 4.1 `users`

Representa uma pessoa que acessa o Linyo.

A autenticação é feita pelo Supabase Auth, mas o Linyo mantém uma tabela interna para relacionar usuário com workspaces, permissões e dados do produto.

### Campos

```txt
id
supabase_user_id
name
email
avatar_url
status
created_at
updated_at
```

### Status

```txt
active
invited
disabled
```

### Regras

- `email` deve ser único globalmente.
- `supabase_user_id` deve ser único globalmente.
- Um usuário pode participar de múltiplos workspaces.
- Permissões não ficam diretamente no usuário, mas em `workspace_members`.

### Constraints

```txt
unique(email)
unique(supabase_user_id)
```

---

## 4.2 `workspaces`

Representa uma empresa/cliente usando o Linyo.

### Campos

```txt
id
name
slug
status
plan_name
trial_ends_at
created_at
updated_at
deleted_at
```

### Status

```txt
active
trialing
suspended
cancelled
```

### Regras

- Cada workspace isola seus próprios dados.
- Um workspace pode ter vários membros.
- Um workspace pode ter um ou mais números de WhatsApp, dependendo do plano.
- No MVP, plano pode ser simples e não precisa ter billing completo.

### Constraints

```txt
unique(slug)
```

---

## 4.3 `workspace_members`

Liga usuários a workspaces.

### Campos

```txt
id
workspace_id
user_id
role
status
created_at
updated_at
```

### Roles

```txt
admin
manager
seller
```

### Status

```txt
active
invited
disabled
```

### Regras

- Um usuário pode ter papéis diferentes em workspaces diferentes.
- Admin, manager e seller são papéis fixos no MVP.
- Permissões customizadas ficam fora do MVP.

### Constraints

```txt
unique(workspace_id, user_id)
```

## 4.4 `workspace_invites`

Convites de entrada em um workspace, vinculados ao e-mail e ao papel concedido.

### Campos

```txt
id
workspace_id
email
role
token_hash
expires_at
accepted_at
revoked_at
created_by_id
created_at
```

### Regras

- O token bruto aparece apenas na criação do link; o banco guarda somente seu hash.
- O convite expira em 7 dias e só pode ser aceito uma vez.
- O usuário autenticado precisa ter o mesmo e-mail do convite.
- Workspace e criador são registrados para restringir e auditar a concessão.
- Convites são invalidados quando um novo convite é emitido para o mesmo e-mail no workspace.

---

# 5. Contatos e origem

## 5.1 `contacts`

Representa a pessoa ou empresa atendida.

### Campos

```txt
id
workspace_id

name
phone_e164
whatsapp_lid
email
avatar_url

owner_id

original_source
last_source
first_lead_event_id
last_lead_event_id

last_interaction_channel
last_interaction_at

whatsapp_opt_in
opt_in_source
opt_in_at
opt_out
opt_out_at

created_at
updated_at
deleted_at
```

### Regras

- Telefone é o identificador principal do contato dentro de um workspace.
- `phone_e164` pode ser nulo quando o WhatsApp fornece somente um LID; nesse caso, `whatsapp_lid` permite localizar o contato dentro do workspace e não é exibido como telefone.
- Quando número e LID forem conhecidos juntos, associar ambos ao contato existente.
- O mesmo telefone pode existir em workspaces diferentes.
- O mesmo telefone não deve existir duas vezes no mesmo workspace.
- Em inbound WhatsApp do Brasil, o sistema deve considerar variações com e sem o nono dígito antes de criar um novo contato.
- E-mail pode se repetir.
- `owner_id` representa o responsável principal pelo contato, mas pode ser nulo.
- `original_source` nunca deve ser sobrescrito depois de preenchido.
- `last_source` pode mudar quando o lead retorna por nova origem.
- `last_interaction_channel` não é a mesma coisa que origem comercial.
- `opt_out = true` deve bloquear automações de mensagem.
- Duplicatas antigas podem ser consolidadas por merge assistido explícito; o contato perdedor deve ser soft-deleted e o histórico não deve ser apagado.

### Constraints

```txt
unique(workspace_id, phone_e164) where deleted_at is null
```

### Índices recomendados

```txt
index(workspace_id, phone_e164)
index(workspace_id, email)
index(workspace_id, owner_id)
index(workspace_id, last_interaction_at)
```

---

## 5.2 `lead_events`

Representa uma entrada ou reentrada de lead.

Essa tabela é essencial para preservar histórico de origem e campanha.

### Campos

```txt
id
workspace_id
contact_id
deal_id

ingestion_method
event_type

source_platform
source_channel
source_detail

utm_source
utm_medium
utm_campaign
utm_content
utm_term

campaign_id
campaign_name

adset_id
adset_name

adgroup_id
adgroup_name

ad_id
ad_name

creative_id
creative_name

keyword
placement
device
network

click_id
gclid
fbclid
li_fat_id

form_id
form_name
external_lead_id

landing_page_url
referrer_url

ctwa_clid
ctwa_payload
conversion_data
entry_point_conversion_source
entry_point_conversion_app
external_ad_reply
ad_referral_raw

raw_payload

occurred_at
created_at
```

### `ingestion_method`

Responde: como o lead entrou no Linyo?

```txt
manual
spreadsheet_import
webhook
whatsapp_message
api
system
```

### `source_platform`

Responde: de onde o lead veio comercialmente?

```txt
meta_ads
google_ads
linkedin_ads
instagram
whatsapp
referral
event
organic
direct
cold_outreach
checkout
unknown
other
```

### `source_channel`

Exemplos:

```txt
paid_social
paid_search
organic_social
organic_search
whatsapp
referral
direct
event
email
unknown
```

### `event_type`

Exemplos:

```txt
manual_created
spreadsheet_imported
webhook_received
whatsapp_first_message
whatsapp_reentry
lead_reentry
checkout_received
api_created
```

### Regras

- Todo lead válido recebido por webhook cria um `lead_event`.
- Toda linha válida de importação cria um `lead_event`.
- Lead criado manualmente cria um `lead_event`.
- Primeira mensagem de WhatsApp de contato novo cria um `lead_event`.
- Reentrada relevante de contato existente deve criar novo `lead_event`.
- Nunca sobrescrever histórico de origem. Criar novo evento.

### Índices recomendados

```txt
index(workspace_id, contact_id, occurred_at)
index(workspace_id, deal_id, occurred_at)
index(workspace_id, source_platform, occurred_at)
index(workspace_id, campaign_id)
index(workspace_id, campaign_name)
index(workspace_id, external_lead_id)
```

---

## 5.3 `deal_touchpoints`

Relaciona oportunidades com eventos de entrada/reentrada.

### Campos

```txt
id
workspace_id
deal_id
contact_id
lead_event_id
touchpoint_type
occurred_at
created_at
```

### `touchpoint_type`

```txt
created_from
first_touch
last_touch
reentry
manual_link
```

### Regras

- Quando um `lead_event` cria uma oportunidade, criar touchpoint `created_from`.
- Quando o lead volta por outra campanha e já existe oportunidade aberta, criar touchpoint `reentry`.
- Essa tabela permite preservar atribuição multi-touch no futuro.
- Não duplicar oportunidade aberta apenas porque o lead voltou por nova campanha.

### Constraints

```txt
unique(deal_id, lead_event_id)
```

### Índices recomendados

```txt
index(workspace_id, deal_id, occurred_at)
index(workspace_id, contact_id, occurred_at)
index(workspace_id, lead_event_id)
```

---

# 6. Funil e oportunidades

## 6.1 `pipelines`

Representa um funil comercial.

### Campos

```txt
id
workspace_id
name
is_default
created_at
updated_at
deleted_at
```

### Regras

- MVP pode começar com um funil principal por workspace.
- A estrutura deve permitir múltiplos funis no futuro.
- Um workspace deve ter apenas um pipeline default.

### Constraints

```txt
unique(workspace_id, is_default) where is_default = true
```

---

## 6.2 `pipeline_stages`

Representa uma etapa do funil.

### Campos

```txt
id
workspace_id
pipeline_id
key
name
position
stage_type
created_at
updated_at
deleted_at
```

### `stage_type`

```txt
open
won
lost
```

### Etapas padrão

```txt
Novo lead (key: new_lead)
Em atendimento (key: in_service)
Qualificado (key: qualified)
Oferta enviada (key: offer_sent)
Ganho (key: won)
Perdido (key: lost)
```

### Regras

- Etapas abertas usam `stage_type = open`.
- Etapa de ganho usa `stage_type = won`.
- Etapa de perda usa `stage_type = lost`.
- `position` define ordem no Kanban.

### Constraints

```txt
unique(pipeline_id, key)
```

---

## 6.3 `deals`

Representa uma oportunidade/venda.

### Campos

```txt
id
workspace_id
contact_id

pipeline_id
pipeline_stage_id

title
value
currency
status

owner_id

created_from_lead_event_id
first_touch_lead_event_id
last_touch_lead_event_id

source_platform
source_channel
source_detail

utm_source
utm_medium
utm_campaign
utm_content
utm_term

campaign_id
campaign_name

adset_id
adset_name

adgroup_id
adgroup_name

ad_id
ad_name

creative_id
creative_name

won_at
lost_at
lost_reason_id
lost_reason_note

discarded_at
discard_reason
discarded_by_id

created_at
updated_at
deleted_at
```

### `status`

```txt
open
won
lost
discarded
```

### `discard_reason`

```txt
NOT_OPPORTUNITY
SPAM
PERSONAL
SUPPLIER
DUPLICATE
TEST
OTHER
```

### Regras

- Deal pertence a um contato.
- Deal pertence a um pipeline e a uma etapa.
- No MVP, um contato pode ter apenas uma oportunidade aberta no funil principal.
- Ao mover para ganho, executar fluxo de venda ganha.
- Ao mover para perdido, executar fluxo de venda perdida.
- Oportunidade perdida deve ter `lost_reason_id`.
- Oportunidade descartada (`status = discarded`) preserva o histórico mas não entra no cálculo de conversão (não é um `lost` comercial). Deve incluir `discard_reason`.
- Campos de origem em `deals` são snapshot/resumo da atribuição principal.
- Histórico completo fica em `lead_events` e `deal_touchpoints`.

### Constraints

```txt
unique(workspace_id, contact_id, pipeline_id) where status = 'open' and deleted_at is null
```

### Índices recomendados

```txt
index(workspace_id, pipeline_stage_id, status)
index(workspace_id, owner_id, status)
index(workspace_id, contact_id)
index(workspace_id, created_at)
index(workspace_id, won_at)
index(workspace_id, lost_at)
index(workspace_id, source_platform)
index(workspace_id, campaign_id)
```

---

## 6.4 `lost_reasons`

Motivos de perda por workspace.

### Campos

```txt
id
workspace_id
name
position
is_active
created_at
updated_at
```

### Motivos padrão

```txt
Sem resposta
Preço
Sem interesse
Comprou de concorrente
Sem fit
Duplicado
Outro
```

### Regras

- Motivo de perda é obrigatório ao marcar oportunidade como perdida.
- Motivos podem ser desativados, não necessariamente apagados.

---

# 7. WhatsApp, conversas e mensagens

## 7.1 `whatsapp_accounts`

Representa um número de WhatsApp conectado ao workspace.

### Campos

```txt
id
workspace_id

display_name
phone_e164

connection_type
provider
provider_instance_id

status

last_connected_at
last_disconnected_at

created_at
updated_at
deleted_at
```

### `connection_type`

No MVP:

```txt
qr
```

Pós-MVP:

```txt
official
```

### `provider`

No MVP:

```txt
evolution
```

Pós-MVP:

```txt
meta_cloud_api
other
```

### `status`

```txt
pending_qr
connected
disconnected
reconnecting
error
blocked
```

### Regras

- Cliente vê apenas “WhatsApp via QR Code”.
- O uso da Evolution API é informado nas configurações e na documentação (exigência da licença dela).
- No MVP, pode haver limite de um número por workspace.
- Não salvar QR Code como dado permanente.
- Salvar ID externo da instância no provedor.

### Constraints

```txt
unique(workspace_id, phone_e164) where deleted_at is null
unique(provider, provider_instance_id)
```

---

## 7.2 `conversations`

Representa uma conversa de WhatsApp entre contato e número conectado.

### Campos

```txt
id
workspace_id

contact_id
whatsapp_account_id
primary_deal_id

owner_id

status

last_message_at
last_inbound_message_at
last_outbound_message_at

unread_count

created_at
updated_at
deleted_at
```

### `status`

```txt
new
open
waiting_contact
resolved
archived
```

### Regras

- Conversa = workspace + contato + número de WhatsApp.
- Mensagem recebida cria ou reabre conversa.
- Conversa sem responsável fica em fila geral.
- Se vendedor responde conversa sem responsável, ele assume automaticamente.
- Conversa pode apontar para uma oportunidade principal.
- Não criar conversa automaticamente só porque lead foi criado manualmente ou importado.
- O merge assistido de contatos não deve apagar conversas; quando seguro, a conversa do contato perdedor pode ser reatribuída ao contato vencedor.
- Se ambos os contatos já tiverem conversa na mesma `whatsapp_account_id`, o merge deve ser bloqueado por conflito explícito.

### Constraints

```txt
unique(workspace_id, contact_id, whatsapp_account_id) where deleted_at is null
```

### Índices recomendados

```txt
index(workspace_id, status, last_message_at)
index(workspace_id, owner_id, status)
index(workspace_id, contact_id)
index(workspace_id, whatsapp_account_id)
```

---

## 7.3 `messages`

Representa mensagens recebidas ou enviadas.

### Campos

```txt
id
workspace_id

conversation_id
contact_id
whatsapp_account_id

direction
sender_type
sender_user_id

message_type

content_text
media_file_id

provider_message_id
provider_raw_payload

status
error_message

sent_at
delivered_at
read_at
failed_at

created_at
updated_at
```

### `direction`

```txt
inbound
outbound
```

### `sender_type`

```txt
contact
user
automation
system
```

### `message_type`

```txt
text
image
audio
document
video
sticker
unknown
```

### `status`

```txt
pending
sent
delivered
read
failed
```

### Regras

- Toda mensagem deve ficar registrada.
- Mensagem enviada por usuário tem `sender_user_id`.
- Mensagem recebida tem `sender_type = contact`.
- Mensagem automática tem `sender_type = automation`.
- `is_automated` identifica mensagens criadas por regras automáticas; apenas
  mensagens com envio ainda não falho entram no limite de três em 24 horas.
- `provider_message_id` guarda o ID da Evolution/provedor.
- Falhas devem ser salvas, não apagadas.
- Se WhatsApp estiver desconectado, registrar falha clara.

### Índices recomendados

```txt
index(workspace_id, conversation_id, created_at)
index(workspace_id, contact_id, created_at)
index(workspace_id, whatsapp_account_id, created_at)
index(provider_message_id)
```

---

## 7.4 `files`

Representa arquivos/mídias.

### Campos

```txt
id
workspace_id

uploaded_by_user_id

storage_provider
storage_bucket
storage_key

original_filename
mime_type
size_bytes

public_url
created_at
deleted_at
```

### Regras

- Arquivo binário não deve ser salvo no banco.
- Banco salva metadata.
- API interpreta o arquivo e grava as linhas.
- Preferir URLs assinadas em vez de URL pública permanente.
- Mídias do WhatsApp devem apontar para `files`.

### Índices recomendados

```txt
index(workspace_id, created_at)
index(workspace_id, uploaded_by_user_id)
```

---

# 8. Tags, notas, tarefas e timeline

## 8.1 `tags`

Tags do workspace.

### Campos

```txt
id
workspace_id
name
color
created_at
updated_at
deleted_at
```

### Regras

- Nome da tag deve ser único por workspace.
- Tags ajudam organização e filtros.

### Constraints

```txt
unique(workspace_id, name) where deleted_at is null
```

---

## 8.2 `contact_tags`

Relaciona contatos e tags.

### Campos

```txt
id
workspace_id
contact_id
tag_id
created_at
```

### Constraints

```txt
unique(contact_id, tag_id)
```

---

## 8.3 `deal_tags`

Relaciona oportunidades e tags.

### Campos

```txt
id
workspace_id
deal_id
tag_id
created_at
```

### Constraints

```txt
unique(deal_id, tag_id)
```

### Observação

No MVP, pode começar apenas com tags em contatos. Porém, a tabela de tags em deals deve ficar prevista.

---

## 8.4 `notes`

Notas manuais.

### Campos

```txt
id
workspace_id

contact_id
deal_id
conversation_id

created_by_user_id

content

created_at
updated_at
deleted_at
```

### Regras

- Nota pode estar ligada a contato, oportunidade ou conversa.
- Nota deve gerar timeline.
- Nota deve registrar autor.

### `note_attachments`

Armazena anexos pequenos vinculados a uma nota. Todo registro pertence ao
workspace e tem nome de arquivo, MIME, tamanho e conteúdo binário. O MVP limita
cada arquivo a 5 MB e aceita PDF, JPEG, PNG, WebP e texto simples. O conteúdo é
apagado junto com a nota.

---

## 8.5 `tasks`

Tarefas comerciais.

### Campos

```txt
id
workspace_id

contact_id
deal_id
conversation_id

assigned_to_user_id
created_by_user_id

title
description
status
due_at
completed_at

created_at
updated_at
deleted_at
```

### `status`

```txt
pending
completed
cancelled
```

### Regras

- Tarefa pode estar ligada a contato, deal ou conversa.
- Tarefa vencida pode ser calculada por `due_at < now()` e `status = pending`.
- Conclusão de tarefa gera timeline.
- `status` usa `pending`, `completed` ou `cancelled`; atraso é calculado quando `due_at` já passou e o status continua `pending`.
- Responsável, contato, oportunidade e conversa devem pertencer ao mesmo workspace da tarefa.

---

## 8.6 `timeline_events`

Histórico do contato/oportunidade/conversa.

### Campos

```txt
id
workspace_id

contact_id        (opcional)
deal_id           (opcional)
conversation_id   (opcional)

actor_type
actor_user_id     (opcional)

event_type
title
description
metadata

created_at
```

### `actor_type`

```txt
user
system
automation
webhook
contact
```

### Exemplos de `event_type`

```txt
contact.created
contact.updated
lead_event.created
deal.created
deal.stage_changed
deal.won
deal.lost
message.received
message.sent
message.failed
conversation.created
conversation.assigned
conversation.status_changed
tag.added
tag.removed
note.created
task.created
task.completed
webhook.received
webhook.sent
whatsapp.connected
whatsapp.disconnected
```

### Regras

- Timeline é obrigatória no MVP.
- Toda ação importante deve gerar timeline.
- `contact_id` é opcional: eventos podem ser workspace-level sem contato associado.
- Eventos de workspace (ex: pipeline criado, workspace configurado) não precisam de contato.
- Timeline pode ser consultada por contato quando `contact_id` está presente.
- Timeline pode ser filtrada por deal ou conversa.
- `metadata` guarda detalhes estruturados em JSON.

### Índices recomendados

```txt
index(workspace_id, contact_id, created_at)
index(workspace_id, deal_id, created_at)
index(workspace_id, conversation_id, created_at)
index(workspace_id, event_type, created_at)
```

---

# 9. Campos personalizados

## 9.1 Decisão do MVP

Existem duas opções:

### Opção rápida

Usar `custom_fields` como JSONB em `contacts` e `deals`.

### Opção robusta

Usar:

```txt
custom_field_definitions
custom_field_values
```

### Decisão recomendada

Para o MVP, se velocidade for prioridade, usar JSONB inicialmente.

Porém, este documento mantém a modelagem robusta prevista para evolução.

---

## 9.2 `custom_field_definitions`

Define campos personalizados.

### Campos

```txt
id
workspace_id

entity_type

name
key
field_type
options

is_required
position

created_at
updated_at
deleted_at
```

### `entity_type`

```txt
contact
deal
```

### `field_type`

```txt
text
number
date
select
boolean
url
```

### `options`

JSON para campos de seleção.

Exemplo:

```json
["Curso A", "Curso B", "Curso C"]
```

### Constraints

```txt
unique(workspace_id, entity_type, key) where deleted_at is null
```

---

## 9.3 `custom_field_values`

Salva valores dos campos personalizados.

### Campos

```txt
id
workspace_id

field_definition_id

entity_type
entity_id

value_text
value_number
value_date
value_boolean

created_at
updated_at
```

### Regras

- `entity_id` aponta para contato ou deal conforme `entity_type`.
- Backend valida qual coluna de valor usar conforme `field_type`.
- Não usar custom fields para campos nativos de campanha, UTM, telefone, status, responsável ou etapa.

### Constraints

```txt
unique(field_definition_id, entity_type, entity_id)
```

---

# 10. Respostas rápidas

## 10.1 `message_templates`

Templates internos de resposta rápida.

### Campos

```txt
id
workspace_id

name
content
template_type

created_by_user_id
is_active

created_at
updated_at
deleted_at
```

### `template_type`

No MVP:

```txt
quick_reply
```

Pós-MVP:

```txt
official_whatsapp_template
```

### Regras

- No MVP, são apenas respostas rápidas internas.
- Não são templates oficiais da Meta.
- Podem ter variáveis simples futuramente.
- Respostas rápidas são isoladas por workspace e criadas por admin ou manager.

---

# 11. Webhooks

## 11.1 `incoming_webhooks`

Configurações de webhook de entrada por workspace.

### Campos

```txt
id
workspace_id

name
status
token_hash
token_last4
parser_type
field_mapping_json
created_by_id
updated_by_id

created_at
updated_at
deleted_at
```

### Regras

- Cada workspace pode ter um ou mais webhooks de entrada.
- Token real deve ser exibido uma vez e salvo como hash.
- `updated_by_id` é opcional.
- `deleted_at` representa soft delete apenas do webhook.

### `status`

```txt
active
inactive
```

### `parser_type`

```txt
json_mapping
```

### Índices recomendados

```txt
unique(token_hash)
index(workspace_id, status)
index(workspace_id, created_at)
```

---

## 11.2 `incoming_webhook_events`

Logs de chamadas recebidas.

### Campos

```txt
id
workspace_id

incoming_webhook_id
external_event_id
dedupe_key

status
received_at
processed_at

payload_json
headers_json
normalized_payload_json
error_code
error_message

attempt_count
contact_id
lead_event_id
created_at
```

### `status`

```txt
received
queued
processing
processed
failed
ignored
duplicate
```

### Regras

- Toda chamada deve gerar log.
- Logs ajudam suporte e debug.
- Eventos são imutáveis.
- Se houver contato, salvar `contact_id`.
- Se houver `lead_event`, salvar `lead_event_id`.

### Índices recomendados

```txt
unique(incoming_webhook_id, dedupe_key)
index(workspace_id, status, received_at)
index(workspace_id, external_event_id)
```

---

## 11.3 `outgoing_webhooks`

Configuração de webhook de saída.

### Campos

```txt
id
workspace_id

name
url
signing_secret

events
status
created_by_id

created_at
updated_at
deleted_at
```

### `events`

Pode ser JSON/array.

Exemplo:

```json
[
  "contact.created",
  "lead_event.created",
  "deal.won",
  "message.received"
]
```

### Regras

- Toda configuração pertence a um workspace.
- O segredo de cada destino é exibido uma única vez e criptografado no banco com `WEBHOOK_SIGNING_SECRET`.
- O worker valida HTTPS e bloqueia endereços privados/locais após resolver DNS.
- Admin escolhe eventos.
- Webhook de saída deve ser assíncrono.

---

## 11.4 `outgoing_webhook_deliveries`

Cada tentativa de entrega.

### Campos

```txt
id
workspace_id

outgoing_webhook_id
source_event_id

event_type
api_version
event_version

payload

status
attempt_count

last_attempt_at
next_retry_at

response_status_code
response_body
error_message
outgoing_webhook_attempts (attempt_number, attempted_at, response_status_code, response_body, error_message)

created_at
updated_at
```

### `status`

```txt
PENDING
DELIVERED
FAILED
RETRYING
```

### Regras

- Toda entrega deve ter log.
- Falha de webhook não pode travar a ação principal.
- Há até quatro tentativas automáticas, com backoff de 1, 5 e 30 minutos.
- Cada tentativa é armazenada individualmente em `outgoing_webhook_attempts`.
- `source_event_id` impede duplicação ao recuperar eventos persistidos.
- A leitura de entregas sempre usa `workspace_id`.

### Índices recomendados

```txt
index(workspace_id, status, created_at)
index(workspace_id, event_type, created_at)
index(workspace_id, next_retry_at)
```

---

# 12. Importação por planilha

## 12.1 `import_jobs`

Representa uma importação.

### Campos

```txt
id
workspace_id

uploaded_by_user_id
file_id

status

total_rows
processed_rows
success_count
error_count
duplicate_count

options

created_at
started_at
finished_at
```

### `status`

```txt
uploaded
validating
waiting_confirmation
processing
completed
failed
cancelled
```

### Regras

- Importação deve ser processada em background.
- Deve haver prévia antes de confirmar.
- Resultado deve mostrar sucesso, erro e duplicidade.
- Arquivos CSV/XLSX têm limite de 10 MiB e 50 mil linhas; o original não é armazenado.
- O worker recebe `workspace_id` no job e restringe leituras e gravações ao workspace.

---

## 12.2 `import_job_rows`

Representa cada linha da planilha.

### Campos

```txt
id
workspace_id

import_job_id
row_number

status

raw_data
normalized_data

contact_id
deal_id
lead_event_id

error_message

created_at
processed_at
```

### `status`

```txt
pending
processed
error
duplicate
ignored
```

### Regras

- Cada linha deve ser rastreável.
- Se uma linha falhar, o usuário deve conseguir entender por quê.
- Telefone é obrigatório.
- Duplicidade por telefone deve ser tratada por workspace.
- Relatórios de erros em CSV devem neutralizar células com prefixo de fórmula.

### Índices recomendados

```txt
index(workspace_id, import_job_id, row_number)
index(workspace_id, import_job_id, status)
```

---

# 13. Releases e deploy

## 13.1 `app_releases`

Registra versões deployadas.

### Campos

```txt
id

version
git_sha
environment

deployed_at
deployed_by

migration_version
status

created_at
```

### `environment`

```txt
local
dev
staging
production
```

### `status`

```txt
success
failed
rolled_back
```

### Regras

- Todo deploy relevante deve registrar versão e git SHA.
- Ajuda suporte, debug e rollback.
- Não é obrigatório para o primeiro commit, mas deve existir no planejamento.

---

# 14. Relações principais

Resumo conceitual:

```txt
users
  └── workspace_members
        └── workspaces
              ├── contacts
              │     ├── lead_events
              │     ├── deals
              │     │     └── deal_touchpoints
              │     ├── conversations
              │     │     └── messages
              │     ├── tasks
              │     ├── notes
              │     └── timeline_events
              │
              ├── whatsapp_accounts
              │     └── conversations
              │
              ├── pipelines
              │     └── pipeline_stages
              │           └── deals
              │
              ├── tags
              │     ├── contact_tags
              │     └── deal_tags
              │
              ├── incoming_webhooks
              │     └── incoming_webhook_events
              │
              ├── outgoing_webhooks
              │     └── outgoing_webhook_deliveries
              │
              ├── import_jobs
              │     └── import_job_rows
              │
              └── timeline_events
```

---

# 15. Índices críticos do MVP

## 15.1 Contatos

```txt
unique(workspace_id, phone_e164) where deleted_at is null
index(workspace_id, name)
index(workspace_id, email)
index(workspace_id, owner_id)
```

## 15.2 Oportunidades

```txt
index(workspace_id, pipeline_stage_id, status)
index(workspace_id, owner_id, status)
index(workspace_id, contact_id)
```

## 15.3 Conversas

```txt
unique(workspace_id, contact_id, whatsapp_account_id) where deleted_at is null
index(workspace_id, status, last_message_at)
index(workspace_id, owner_id, status)
```

## 15.4 Mensagens

```txt
index(workspace_id, conversation_id, created_at)
index(workspace_id, contact_id, created_at)
index(provider_message_id)
```

## 15.5 Lead events

```txt
index(workspace_id, contact_id, occurred_at)
index(workspace_id, deal_id, occurred_at)
index(workspace_id, source_platform, occurred_at)
index(workspace_id, campaign_id)
```

## 15.6 Timeline

```txt
index(workspace_id, contact_id, created_at)
index(workspace_id, deal_id, created_at)
index(workspace_id, conversation_id, created_at)
```

## 15.7 Webhooks

```txt
index(workspace_id, status, created_at)
index(workspace_id, event_type, created_at)
index(workspace_id, next_retry_at)
```

---

# 16. Decisões consolidadas

```txt
Contato é único por telefone dentro do workspace.
E-mail de contato não é único.
Usuário pode participar de múltiplos workspaces.
Workspace isola todos os dados operacionais.
Contato, conversa e oportunidade são entidades diferentes.
Lead event preserva entradas e reentradas.
Método de entrada e origem comercial são coisas diferentes.
Reentrada por campanha não duplica oportunidade aberta.
Deals guardam snapshot de atribuição; histórico fica em lead_events e deal_touchpoints.
WhatsApp QR é isolado in whatsapp_accounts.
Evolution é provider, não core do CRM.
Timeline é obrigatória.
Webhooks de saída são assíncronos.
Importação por planilha precisa de job e linhas rastreáveis.
Payload bruto deve ser preservado quando útil para suporte/debug.
Campos técnicos não devem poluir experiência do vendedor.
```

---

# 17. O que pode ser simplificado no MVP

Para acelerar desenvolvimento, é permitido simplificar:

```txt
custom fields podem começar como JSONB em contacts/deals
deal_tags podem ficar para depois se necessário
múltiplos pipelines podem ficar ocultos na interface
app_releases pode ser implementado depois do deploy inicial
reenvio manual de webhook pode ficar para pós-MVP
```

Mas não simplificar:

```txt
workspace_id obrigatório
telefone único por workspace
lead_events
deal_touchpoints
timeline
logs de webhook
jobs de importação
isolamento do WhatsAppProvider
```

Esses pontos são estruturais.

---

## 18. Automações

### `automations`

Cada regra pertence a um workspace e guarda gatilho, configuração do gatilho,
condição opcional, ações ordenadas, estado ligado/desligado e exclusão lógica.
A condição pode ser um objeto legado ou uma lista de condições AND; configuração
e ações são JSON validados pela API.

### `automation_executions`

Cada execução pertence ao workspace e à regra, registra o identificador do
evento que a iniciou, contato/oportunidade relacionados, status, erro legível,
cursor da próxima ação e horários. A unicidade `(automation_id, event_id)` torna
a execução idempotente; o cursor e os jobs atrasados permitem retomar após
reinício. Consultas sempre filtram por workspace.
