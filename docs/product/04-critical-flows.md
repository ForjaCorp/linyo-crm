# Linyo — Fluxos Críticos do MVP

Status: `draft`  
Produto: **Linyo**  
Repositório: `linyo-crm`  
Escopo: MVP

---

## 1. Objetivo deste documento

Este documento descreve os principais fluxos operacionais do MVP do Linyo.

Ele deve orientar:

- implementação backend;
- implementação frontend;
- criação de testes;
- modelagem de eventos;
- definição de filas/jobs;
- criação de timeline;
- webhooks;
- documentação de usuário.

Antes de implementar qualquer fluxo abaixo, consultar também:

```txt
docs/product/02-business-rules.md
docs/product/03-data-model.md
docs/engineering/01-architecture.md
```

---

## 2. Fluxos cobertos

Fluxos críticos do MVP alvo:

```txt
1. Criação manual de lead
2. Importação de leads por planilha
3. Lead entra via webhook
4. Lead manda mensagem no WhatsApp
5. Vendedor responde pelo inbox
6. Lead muda de etapa no funil
7. Lead entra novamente por outra campanha
8. Venda é ganha ou perdida
9. Webhook de saída dispara
10. Número de WhatsApp desconecta
```

Disponibilidade atual:

- implementados: criação manual de lead, importação por planilha, lead via
  webhook, WhatsApp/inbox, mudança de etapa, reentrada, venda ganha/perdida,
  webhooks de saída e desconexão WhatsApp;
- atualização em tempo real usa polling no MVP atual. WebSocket é evolução
  planejada, não uma dependência dos fluxos entregues.

---

# 3. Fluxo 1 — Criação manual de lead

## 3.1 Objetivo

Permitir que um usuário crie um lead manualmente.

Casos comuns:

```txt
indicação
evento
ligação
conversa presencial
base antiga
lead baixado manualmente de plataforma de anúncios
lead recebido por canal ainda não integrado
```

Importante:

> Lead criado manualmente não significa que a origem comercial dele é manual.

Exemplo:

```txt
Método de entrada: manual
Origem real: Meta Ads
Campanha: Curso X - Maio
```

---

## 3.2 Campos da interface

Campos mínimos:

```txt
nome
telefone
email opcional
origem do lead
campanha opcional
responsável
etapa do funil
tags
observação
```

Campos avançados opcionais:

```txt
source_platform
source_channel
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
form_id
form_name
gclid
fbclid
li_fat_id
external_lead_id
```

Esses campos avançados devem ficar ocultos ou em área expandida.

---

## 3.3 Processo interno

```txt
1. Validar permissão do usuário.
2. Validar workspace.
3. Normalizar telefone.
4. Buscar contato por workspace_id + phone_e164.
5. Se contato não existir, criar contato.
6. Se contato existir, atualizar apenas campos seguros.
7. Criar lead_event com ingestion_method = manual.
8. Verificar se contato tem oportunidade aberta no funil principal.
9. Se não houver oportunidade aberta, criar oportunidade.
10. Se houver oportunidade aberta, não duplicar; criar deal_touchpoint.
11. Aplicar tags.
12. Criar nota se houver observação.
13. Criar timeline_events.
14. Quando webhooks de saída forem entregues, agendar os eventos relevantes.
15. Retornar contato, oportunidade e lead_event.
```

---

## 3.4 Regras de contato

### Telefone novo

Criar contato.

Preencher:

```txt
workspace_id
name
phone_e164
email
owner_id
original_source
last_source
first_lead_event_id
last_lead_event_id
last_interaction_channel
last_interaction_at
```

### Telefone existente

Não criar duplicado.

Regra padrão:

```txt
preencher campos vazios
não sobrescrever campos preenchidos
```

Exemplo:

- contato existente tem nome “João Silva”;
- usuário digitou “João”;
- manter “João Silva”.

---

## 3.5 Regras de oportunidade

### Sem oportunidade aberta

Criar oportunidade:

```txt
status = open
pipeline_stage_id = etapa selecionada ou etapa padrão
created_from_lead_event_id = lead_event criado
first_touch_lead_event_id = lead_event criado
last_touch_lead_event_id = lead_event criado
```

Criar `deal_touchpoint`:

```txt
touchpoint_type = created_from
```

### Com oportunidade aberta

Não criar nova oportunidade.

Criar `deal_touchpoint`:

```txt
touchpoint_type = reentry
```

Atualizar:

```txt
deals.last_touch_lead_event_id = novo lead_event
contacts.last_lead_event_id = novo lead_event
contacts.last_source = nova origem
```

---

## 3.6 Timeline

Eventos possíveis:

```txt
contact.created
contact.updated
lead_event.created
deal.created
deal.reentry
tag.added
note.created
```

Exemplo:

```txt
Lead criado manualmente por Maria.
Origem: Meta Ads.
Campanha: Curso X - Maio.
```

---

## 3.7 Webhooks de saída

Eventos possíveis:

```txt
contact.created
contact.updated
lead_event.created
deal.created
```

---

## 3.8 Critérios de aceite

- Não cria contato duplicado com mesmo telefone no workspace.
- Cria `lead_event` sempre que o lead manual é salvo.
- Cria oportunidade apenas se não houver uma aberta.
- Preserva origem real separada do método de entrada.
- Gera timeline.
- Não cria conversa automaticamente.

---

# 4. Fluxo 2 — Importação de leads por planilha

## 4.1 Objetivo

Permitir que usuários importem leads por planilha para alimentar o CRM.

Casos comuns:

```txt
base antiga
leads baixados do Meta Ads
leads baixados do Google/LinkedIn
lista de evento
lista de indicação
planilha de operação anterior
```

A importação por planilha serve para gestão comercial.

> Não deve virar ferramenta de disparo em massa no MVP.

---

## 4.2 Formatos aceitos

No MVP:

```txt
.csv
.xlsx
```

---

## 4.3 Modelo base da planilha

Colunas recomendadas:

```txt
nome
telefone
email
origem
canal
campanha
anuncio
responsavel_email
etapa
tags
observacao
produto_interesse
```

Colunas técnicas opcionais:

```txt
source_platform
source_channel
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
form_id
form_name
gclid
fbclid
li_fat_id
external_lead_id
```

Campo obrigatório:

```txt
telefone
```

---

## 4.4 Processo interno

```txt
1. Usuário faz upload da planilha.
2. Sistema cria import_job com status = uploaded.
3. Arquivo é salvo em storage.
4. Sistema lê a planilha.
5. Sistema valida cabeçalhos e linhas.
6. Sistema cria import_job_rows.
7. Sistema mostra prévia da importação.
8. Usuário confirma.
9. Sistema altera import_job para processing.
10. Worker processa linhas em background.
11. Para cada linha válida, normaliza telefone.
12. Busca ou cria contato.
13. Cria lead_event com ingestion_method = spreadsheet_import.
14. Cria oportunidade ou touchpoint.
15. Aplica tags.
16. Cria nota, se houver observação.
17. Atualiza contadores do import_job.
18. Ao finalizar, status = completed ou failed.
19. Interface mostra resultado.
```

Na confirmação, o administrador também pode selecionar tags existentes do
workspace para aplicar a todos os contatos válidos, além das tags mapeadas de
uma coluna.

O upload aceita arquivos CSV/XLSX de até 10 MiB e 50 mil linhas. A interface de importação é exclusiva para administradores. O arquivo original não é armazenado: só as linhas interpretadas ficam no Postgres. O relatório baixável de linhas com erro ou duplicadas neutraliza valores iniciados por caracteres de fórmula.

---

## 4.5 Prévia antes de importar

Antes de confirmar, mostrar:

```txt
total de linhas
novos contatos
contatos já existentes
linhas duplicadas
linhas com erro
linhas válidas
```

Exemplo:

```txt
Total de linhas: 500
Novos contatos: 320
Contatos existentes: 140
Linhas duplicadas: 10
Linhas com erro: 30
```

---

## 4.6 Validações

Validar:

```txt
telefone existe?
telefone pode ser normalizado?
telefone já existe no CRM?
telefone se repete na própria planilha?
responsavel_email existe no workspace?
etapa existe no pipeline?
tags estão em formato válido?
source_platform é reconhecida?
```

---

## 4.7 Duplicidade

### Telefone novo

```txt
criar contato
criar lead_event
criar oportunidade
aplicar tags
criar nota, se houver
```

### Telefone existente no CRM

```txt
não criar contato duplicado
criar novo lead_event
atualizar last_source
atualizar last_lead_event_id
anexar à oportunidade aberta, se existir
criar nova oportunidade apenas se não houver aberta
```

### Telefone duplicado na própria planilha

No MVP:

```txt
processar primeira ocorrência
marcar ocorrências seguintes como duplicate ou ignored
```

---

## 4.8 Atualização segura

Por padrão:

```txt
preencher campos vazios
não sobrescrever campos preenchidos
```

Configuração futura:

```txt
permitir sobrescrever dados existentes
```

Fora do MVP, salvo se for simples.

---

## 4.9 Mensagens após importação

Não permitir:

```txt
importar planilha → enviar mensagem automática para todos
```

Permitido:

```txt
importar planilha → criar contatos
importar planilha → criar oportunidades
importar planilha → aplicar tags
importar planilha → atribuir responsáveis
importar planilha → criar tarefas
```

---

## 4.10 Timeline

Eventos possíveis:

```txt
contact.created
contact.updated
lead_event.created
deal.created
deal.reentry
tag.added
note.created
import.completed
```

---

## 4.11 Critérios de aceite

- Importação não trava request principal.
- Importação gera job e linhas rastreáveis.
- Usuário vê prévia antes de confirmar.
- Linhas com erro são identificadas.
- Telefone é obrigatório.
- Não cria contatos duplicados.
- Cria lead_events para linhas válidas.
- Não dispara mensagens em massa.

---

# 5. Fluxo 3 — Lead entra via webhook

## 5.1 Objetivo

Permitir que ferramentas externas enviem leads para o Linyo.

Exemplos:

```txt
Make
n8n
landing page
formulário próprio
checkout
Typeform
RD Station
Google Sheets
Meta Lead Ads via automação
sistema próprio
```

---

## 5.2 Payload recomendado

Payload simples:

```json
{
  "name": "João Silva",
  "phone": "+5582999999999",
  "email": "joao@email.com",
  "source_platform": "meta_ads",
  "source_channel": "paid_social",
  "campaign_name": "Curso X - Maio",
  "tags": ["curso-x", "lead-quente"],
  "custom_fields": {
    "produto_interesse": "Curso X",
    "temperatura": "quente"
  }
}
```

Payload completo opcional:

```json
{
  "name": "João Silva",
  "phone": "+5582999999999",
  "email": "joao@email.com",

  "source_platform": "meta_ads",
  "source_channel": "paid_social",

  "utm_source": "meta",
  "utm_medium": "paid_social",
  "utm_campaign": "curso_x_maio",
  "utm_content": "criativo_03",
  "utm_term": "curso online",

  "campaign_id": "123",
  "campaign_name": "Curso X - Maio",
  "adset_id": "456",
  "adset_name": "Lookalike",
  "ad_id": "789",
  "ad_name": "Criativo 03",

  "external_lead_id": "META_LEAD_123",
  "form_id": "FORM_456",
  "form_name": "Formulário Curso X",

  "owner_email": "vendedor@empresa.com",
  "stage": "Novo lead",
  "tags": ["meta", "curso-x"],

  "custom_fields": {
    "produto_interesse": "Curso X",
    "cidade": "Maceió"
  }
}
```

---

## 5.3 Processo interno (Assíncrono)

```txt
Fase 1: API (Receiver Público)
1. Autenticar chamada pelo hash do token do webhook.
2. Gerar dedupeKey e verificar duplicidades no banco de dados.
3. Se o evento já existir com status QUEUED, PROCESSING, PROCESSED, IGNORED ou DUPLICATE, retornar DUPLICATE sem reenfileirar.
4. Se o evento for novo:
   a. Criar IncomingWebhookEvent com status = RECEIVED.
   b. Enfileirar no BullMQ com jobId determinístico (eventId) e attempts = 1.
   c. Em caso de sucesso no enfileiramento, atualizar status do evento para QUEUED e retornar 202 Accepted.
   d. Em caso de falha no enfileiramento, atualizar status do evento para FAILED (errorCode = "ENQUEUE_FAILED") e relançar erro (retorna 500).
5. Se o evento existir e possuir status FAILED (errorCode = "ENQUEUE_FAILED"), tentar enfileirar novamente (reconciliar para QUEUED em caso de sucesso).

Fase 2: Worker (Processamento)
1. Consumir mensagem da fila "incoming-webhook-events".
2. Tentar claim atômico do evento alterando o status de RECEIVED/QUEUED para PROCESSING (incrementando attemptCount). Se a quantidade de linhas afetadas for 0, interromper (outro worker já processou).
3. Verificar se o webhook está ativo e não deletado. Caso contrário, atualizar para IGNORED (errorCode = "WEBHOOK_INACTIVE").
4. Aplicar o JSON_MAPPING configurado no webhook.
5. Validar telefone do contato mapeado. Caso não exista ou seja inválido, atualizar o evento para IGNORED (errorCode = "INSUFFICIENT_CONTACT_DATA").
6. Executar transação do banco (prisma.$transaction):
   a. Buscar ou criar o Contact (deduplicando por E.164 ou variantes brasileiras).
   b. Criar o LeadEvent correspondente com ingestionMethod = WEBHOOK.
   c. Atualizar o Contact vinculando a first/lastLeadEvent.
   d. Atualizar o status do evento para PROCESSED, salvando o processedAt, contactId e leadEventId.
7. Em caso de erro técnico durante o processamento, capturar a exceção e atualizar o evento para FAILED (errorCode = "PROCESSING_FAILED" com o erro simplificado).

Fase 3: Monitoramento e Auditoria (Admin API)
1. Listar Webhooks:
   a. Consulta de webhooks pertencentes ao workspace onde deletedAt é nulo.
2. Criar/Atualizar Webhook:
   a. Validar obrigatoriedade de `fieldMappingJson` na criação.
   b. Executar validação do mapping: `contact.phone` é obrigatório como dot-path, e outros campos de contato devem ser dot-paths válidos. Campos de `leadEvent` devem ser strings literais simples. Mapeamentos inválidos retornam 400 Bad Request.
3. Soft Delete:
   a. Marcar `deletedAt` com data atual e alterar status para `INACTIVE`.
4. Listar Eventos:
   a. Retornar histórico de eventos paginado, ocultando `payloadJson` e `headersJson` das respostas de listagem.
5. Detalhes de Evento:
   a. Retornar payloads e cabeçalhos com mascaramento server-side case-insensitive para chaves contendo termos sensíveis (ex: passwords, tokens, cookies, cvv).
```

---

## 5.4 Regras importantes

Webhook é método de entrada, não origem real.

Exemplo:

```txt
ingestion_method = webhook
source_platform = meta_ads
source_channel = paid_social
campaign_name = Curso X - Maio
```

Regra:

> Todo webhook válido deve criar `lead_event`.

---

## 5.5 Responsável

Se payload vier com `owner_email`:

```txt
buscar usuário no workspace
se ativo, atribuir
se não existir, ignorar ou mandar para fila geral
```

Se não vier responsável:

```txt
usar regra de distribuição do workspace
```

No MVP, opções simples:

```txt
sem distribuição automática
usuário fixo
rodízio entre vendedores ativos
```

Distribuição avançada fica para pós-MVP.

---

## 5.6 Respostas da API

Contato novo:

```json
{
  "success": true,
  "result": "created",
  "contact_id": "uuid",
  "deal_id": "uuid",
  "lead_event_id": "uuid"
}
```

Contato existente:

```json
{
  "success": true,
  "result": "updated_existing_contact",
  "contact_id": "uuid",
  "deal_id": "uuid",
  "lead_event_id": "uuid"
}
```

Erro:

```json
{
  "success": false,
  "error": "invalid_phone",
  "message": "Telefone ausente ou inválido."
}
```

---

## 5.7 Timeline

Eventos possíveis:

```txt
webhook.received
contact.created
contact.updated
lead_event.created
deal.created
deal.reentry
tag.added
note.created
```

---

## 5.8 Critérios de aceite

- Token autentica workspace.
- Payload inválido retorna erro claro.
- Telefone é normalizado.
- Contato não é duplicado.
- Lead_event é sempre criado para webhook válido.
- Oportunidade aberta não é duplicada.
- Webhook recebido gera log.
- Falha não fica invisível.

---

# 6. Fluxo 4 — Lead manda mensagem no WhatsApp

## 6.1 Objetivo

Quando alguém manda mensagem para o número conectado, o Linyo deve criar ou atualizar:

```txt
contato
conversa
mensagem
lead_event, quando aplicável
oportunidade, quando aplicável
timeline
```

---

## 6.2 Evento recebido da Evolution

Se a Evolution enviar somente um JID `@lid`, o CRM cria o contato sem telefone,
usa “Número oculto” na interface e mantém o LID como destino da conversa. Se
uma mensagem posterior trouxer o número e o LID, atualiza o mesmo contato.

Exemplo conceitual:

```json
{
  "instance_id": "evolution_instance_123",
  "from": "+5582999999999",
  "push_name": "João Silva",
  "message_id": "ABC123",
  "message_type": "text",
  "text": "Oi, quero saber mais sobre o curso",
  "timestamp": "2026-05-21T15:20:00Z"
}
```

---

## 6.3 Processo interno

```txt
1. Receber webhook/evento da Evolution.
2. Identificar whatsapp_account pelo provider_instance_id.
3. Validar workspace.
4. Normalizar telefone do remetente.
5. Buscar contato por workspace_id + phone_e164, considerando variações brasileiras com e sem o nono dígito quando o número vier em +55.
6. Se houver exatamente um candidato, reutilizar o contato.
7. Se não houver candidato, criar contato.
8. Se houver múltiplos candidatos, não mesclar automaticamente.
9. Essa busca evita novas duplicatas, mas não resolve duplicatas já existentes; se houver duplicidade antiga, usar o merge assistido explícito de contatos.
10. Criar lead_event se for contato novo ou reentrada relevante.
11. Buscar ou criar conversa.
12. Salvar mensagem inbound.
13. Atualizar last_message_at da conversa.
14. Atualizar last_inbound_message_at.
15. Incrementar unread_count.
16. Reabrir conversa se estava resolved/archived/waiting_contact.
17. Criar oportunidade se não houver aberta.
18. Vincular conversa ao deal aberto, se aplicável.
19. Criar timeline_events.
20. Quando webhooks de saída forem entregues, agendar `message.received`.
21. A interface atualiza por polling; WebSocket poderá substituir essa etapa em ciclo futuro.
```

Regra de leitura:

```txt
inbound novo incrementa unread_count
read/seen remoto do WhatsApp não zera unread_count do CRM
mensagem outbound não zera unread_count do CRM
```

---

## 6.4 Criação de contato

Se contato não existir:

```txt
criar contato
name = push_name ou telefone
phone_e164 = telefone normalizado
original_source = whatsapp
last_source = whatsapp
last_interaction_channel = whatsapp
last_interaction_at = now
```

Criar lead_event:

```txt
Não criar. O lead event só será criado quando a conversa for qualificada manualmente no Inbox ou se houver uma origem comercial confiável configurada (futuro).
```

---

## 6.5 Contato existente

Se contato já existir:

```txt
não sobrescrever nome bom com push_name genérico
atualizar last_interaction_channel = whatsapp
atualizar last_interaction_at = now
```

Importante:

> Mensagem recebida no WhatsApp não deve necessariamente trocar a origem comercial do lead.

Exemplo:

- lead veio de Meta Ads;
- depois respondeu no WhatsApp.

Origem comercial continua Meta Ads. Última interação é WhatsApp.

---

## 6.6 Lead_event em mensagens WhatsApp

Criar lead_event quando:

```txt
contato é novo
contato existente não tem oportunidade aberta
contato reabre relacionamento depois de período relevante
oportunidade anterior estava ganha ou perdida
```

Para MVP, regra simples da abordagem Inbox-first:

```txt
registra message, conversation e contact
não cria lead_event
não cria deal
timeline só deve ser criada se houver regra explícita para evento de mensagem (para evitar ruído)
oportunidades a partir de inbox requerem qualificação explícita do vendedor
```

Regra de nome para mensagens vindas do próprio WhatsApp conectado (`fromMe`):

```txt
se `fromMe=true` e o contato ainda não existir, usar o telefone como fallback de nome
nunca usar `pushName` do perfil conectado como nome do contato remoto
```

---

## 6.7 Conversa

Buscar conversa por:

```txt
workspace_id
contact_id
whatsapp_account_id
```

Se não existir:

```txt
criar conversa
status = new ou open
owner_id = contact.owner_id ou null
```

Se existir:

```txt
atualizar last_message_at
atualizar last_inbound_message_at
incrementar unread_count
```

Se status era:

```txt
resolved
archived
waiting_contact
```

Alterar para:

```txt
open
```

---

## 6.8 Oportunidade

Se contato não tem oportunidade aberta:

```txt
não criar deal automaticamente
conversa fica no Inbox para triagem
```

Se contato já tem oportunidade aberta:

```txt
não criar outra
vincular conversa ao deal aberto, se ainda não estiver vinculada
```

Regra:

> Mensagem nova não deve duplicar card no funil.

---

## 6.9 Metadados Click-to-WhatsApp

Se a Evolution entregar metadados de anúncio, salvar quando possível:

```txt
ctwa_clid
ctwa_payload
conversion_data
entry_point_conversion_source
entry_point_conversion_app
external_ad_reply
ad_referral_raw
```

No MVP:

```txt
salvar dados
mostrar insight simples
não enviar evento para Meta
não prometer pixel de WhatsApp
```

---

## 6.10 Timeline

Eventos possíveis:

```txt
contact.created
lead_event.created
conversation.created
message.received
deal.created
conversation.status_changed
```

---

## 6.11 Critérios de aceite

- Mensagem recebida cria contato se necessário.
- Mensagem recebida cria/reabre conversa.
- Mensagem recebida não duplica oportunidade aberta.
- Última interação é atualizada.
- Origem comercial não é sobrescrita indevidamente.
- Mensagem aparece em tempo real no inbox.
- Payload bruto relevante é preservado.

---

# 7. Fluxo 5 — Vendedor responde pelo inbox

## 7.1 Objetivo

Permitir que vendedor responda pelo Linyo, mantendo histórico, status, permissões e atualização em tempo real.

---

## 7.2 Processo interno

```txt
1. Frontend envia mensagem para backend.
2. Backend valida token/auth.
3. Backend valida workspace.
4. Backend valida permissão do usuário.
5. Backend valida acesso à conversa.
6. Backend valida status do WhatsApp.
7. Backend valida opt_out do contato.
8. Criar mensagem outbound com status = pending.
9. Enfileirar envio em message-send-queue.
10. Worker busca mensagem.
11. Worker chama WhatsAppProvider.
12. Provider envia via Evolution.
13. Atualizar mensagem para sent ou failed.
14. Salvar provider_message_id, se houver.
15. Atualizar conversa.
16. Criar timeline.
17. Quando webhooks de saída forem entregues, agendar `message.sent`.
18. A interface atualiza por polling; WebSocket poderá substituir essa etapa em ciclo futuro.
```

---

## 7.3 Permissões

Vendedor pode responder se:

```txt
é membro ativo do workspace
tem role seller, manager ou admin
tem acesso à conversa
```

Regra de acesso:

```txt
admin vê tudo
manager vê tudo
seller vê próprias conversas ou conversas sem responsável
```

Se conversa está sem responsável e vendedor responde:

```txt
atribuir conversa ao vendedor automaticamente
```

## 7.5 Respostas rápidas e tags no Inbox

Respostas rápidas são listadas no workspace ativo e podem ser inseridas no campo de mensagem. Admins e managers podem criá-las ou removê-las pela API. Tags exibidas na ficha do contato são lidas e atualizadas apenas quando contato e tags pertencem ao workspace ativo. Admins podem criar uma tag no Inbox; a tag nova fica disponível para aplicação ao contato selecionado. A API rejeita nomes vazios, maiores que 50 caracteres e duplicados no workspace. Quando um vendedor envia a primeira resposta em uma conversa sem responsável, o Inbox atribui a conversa a esse vendedor.

---

## 7.4 Validações antes de enviar

Validar:

```txt
whatsapp_account.status = connected
contact.opt_out != true
conteúdo não está vazio
conversation pertence ao workspace
usuário pode acessar conversation
```

Se WhatsApp estiver desconectado:

```txt
criar mensagem como failed ou bloquear com erro claro
```

Se a Evolution devolver `fromMe: true` em um webhook de `messages.upsert`, a mensagem deve ser persistida como `OUTBOUND` com status `SENT`, sem alterar `unread_count`.

Esse evento não passa pelo worker de outbound porque a mensagem já foi enviada pelo app WhatsApp/celular conectado.

O `read/seen` remoto do WhatsApp continua sem efeito sobre o `unread_count` do CRM.

Mensagem de erro:

```txt
Não foi possível enviar. O WhatsApp está desconectado.
```

---

## 7.5 Status da mensagem

Fluxo de status:

```txt
pending
sent
delivered
read
failed
```

Campos atualizados:

```txt
sent_at
delivered_at
read_at
failed_at
error_message
provider_message_id
```

### Tratamento de Falha Definitiva por Número Inexistente (exists:false)

Se a API da Evolution retornar que o número de destino não está registrado no WhatsApp:
1. O worker de envio (`whatsapp-outbound`) detecta a resposta de erro `exists:false`.
2. A mensagem tem seu status atualizado para `FAILED` imediatamente.
3. O campo `error_message` é preenchido com a justificativa amigável: `"Número não encontrado no WhatsApp."`.
4. O processamento é encerrado de forma definitiva na primeira tentativa, e o job do BullMQ é marcado como falho sem novas execuções automáticas (sem retries inúteis).


---

## 7.6 Conversa após envio

Após envio bem-sucedido:

```txt
last_message_at = now
last_outbound_message_at = now
status = waiting_contact
```

Se envio falhar:

```txt
status pode permanecer open
message.status = failed
error_message preenchido
```

Regra de leitura:

```txt
envio outbound não zera unread_count
conversa só vira lida por ação humana no CRM
```

---

## 7.7 Timeline

Eventos possíveis:

```txt
message.sent
message.failed
conversation.assigned
conversation.status_changed
```

---

## 7.8 Critérios de aceite

- Usuário sem permissão não responde conversa.
- Seller não acessa conversa de outro seller se regra não permitir.
- Conversa sem responsável é assumida ao responder.
- Mensagem passa por fila.
- Falha de envio é visível.
- WhatsApp desconectado não gera falso sucesso.
- Número não cadastrado no WhatsApp falha imediatamente sem retries.
- Frontend é atualizado em tempo real.

---

## 7.9 Fluxo — Iniciar conversa a partir de Contatos ou Oportunidades

### 7.9.1 Objetivo
Permitir que o vendedor inicie uma conversa outbound com um contato diretamente a partir da tela de detalhes de Contato ou do card de Deal na pipeline, de forma limpa e sem gerar conversas vazias ("fantasma") no banco de dados.

### 7.9.2 Processo interno (Passo a passo)

```mermaid
sequenceDiagram
    autonumber
    actor Vendedor
    participant UI as Frontend (Contato/Deal)
    participant API as Backend (Conversations)
    participant DB as Banco de Dados (Prisma)

    Vendedor->>UI: Clica em "Conversar"
    UI->>API: GET /v1/conversations?contactId=XYZ
    API->>DB: Busca Conversation ativa
    DB-->>API: Retorna conversa ou null
    
    alt Conversa já existe no banco
        API-->>UI: Retorna { conversationId }
        UI->>UI: Redireciona para /dashboard/inbox?conversationId=ID
        UI->>Vendedor: Exibe histórico da conversa
    else Conversa não existe (primeiro contato)
        API-->>UI: Retorna { conversationId: null }
        UI->>UI: Redireciona para /dashboard/inbox?contactId=XYZ&mode=start
        UI->>Vendedor: Abre Inbox em modo de composição (Composer vazio)
    end

    Note over Vendedor, UI: O vendedor digita e envia a primeira mensagem

    Vendedor->>UI: Digita mensagem e clica em "Enviar"
    UI->>API: POST /v1/conversations/start { contactId, message }
    API->>DB: Cria Conversation + Message (PENDING)
    DB-->>API: Salvo com sucesso
    API-->>UI: Retorna nova Conversation com a Message
    UI->>UI: Carrega na lista e abre a thread (/dashboard/inbox?conversationId=ID)
    API->>UI: Dispara envio para a fila (BullMQ outbound)
```

### 7.9.3 Regras de validação e restrições
1. **Sem conversas vazias**: O redirecionamento em `mode=start` é puramente em estado de UI (frontend). Nenhuma linha é inserida na tabela `conversations` ou `messages` no banco de dados até que a primeira mensagem seja realmente enviada.
2. **Telefone obrigatório**: Se o contato não possuir número de telefone cadastrado, o botão "Conversar" deve estar desabilitado ou a UI deve exibir um alerta impeditivo claro.
3. **Instância conectada**: O sistema deve validar se há um WhatsApp conectado para o workspace antes de carregar o modo de composição. Se não houver, exibe erro claro ao usuário.
4. **Isolamento de qualificação comercial**: A ação de iniciar uma conversa de forma manual e outbound não cria um `LeadEvent` ou um `Deal` automaticamente, assegurando que contatos apenas ganhem status comercial quando houver intenção ou qualificação manual explícita.

---

# 8. Fluxo 6 — Lead muda de etapa no funil


## 8.1 Objetivo

Permitir mover oportunidade entre etapas do pipeline com histórico, permissões e eventos.

---

## 8.2 Processo interno

```txt
1. Usuário arrasta o card entre colunas com mouse, toque ou teclado, ou altera a etapa pelo seletor do card.
2. Backend valida auth.
3. Backend valida workspace.
4. Backend valida permissão.
5. Buscar deal.
6. Validar se nova etapa pertence ao mesmo pipeline/workspace.
7. Salvar etapa anterior.
8. Se nova etapa stage_type = open, atualizar etapa e manter status = open.
9. Se stage_type = won, chamar fluxo de venda ganha.
10. Se stage_type = lost, chamar fluxo de venda perdida.
11. Criar timeline_event.
12. Quando webhooks de saída forem entregues, agendar `deal.stage_changed`.
13. Atualizar o frontend por polling. WebSocket é uma evolução planejada.
```

Durante a movimentação pelo Kanban, a interface antecipa a mudança de coluna. Se a API recusar a alteração, o card volta à etapa anterior e a interface exibe o erro. A movimentação por teclado anuncia as etapas em português. Ao escolher uma etapa de perda por qualquer um dos controles, o sistema exige o motivo antes de enviar a alteração.

---

## 8.3 Regras

Se nova etapa for normal:

```txt
status continua open
won_at continua null
lost_at continua null
```

Se nova etapa for ganho:

```txt
executar fluxo deal.won
```

Se nova etapa for perdido:

```txt
executar fluxo deal.lost
```

---

## 8.4 Timeline

Exemplo:

```txt
Maria moveu a oportunidade de "Novo lead" para "Qualificado".
```

Metadata:

```json
{
  "from_stage_id": "uuid",
  "from_stage_name": "Novo lead",
  "to_stage_id": "uuid",
  "to_stage_name": "Qualificado"
}
```

---

## 8.5 Critérios de aceite

- Apenas usuários com permissão movem oportunidades.
- O card pode ser movido entre colunas com mouse, toque ou teclado; o seletor de etapa permanece disponível.
- Etapa precisa pertencer ao mesmo workspace/pipeline.
- Movimento gera timeline.
- Movimento dispara evento/webhook quando configurado.
- Ganho/perda executam seus fluxos próprios.

---

# 9. Fluxo 7 — Lead entra novamente por outra campanha

## 9.1 Objetivo

Tratar reentrada de lead sem perder origem, sem sobrescrever histórico e sem duplicar oportunidade aberta.

---

## 9.2 Exemplo

Primeira entrada:

```txt
João entrou por Meta Ads
Campanha: Curso X - Maio
```

Reentrada:

```txt
João voltou por Google Ads
Campanha: Pesquisa Curso X
```

---

## 9.3 Processo interno

```txt
1. Lead entra por webhook, planilha ou criação manual.
2. Sistema normaliza telefone.
3. Sistema encontra contato existente.
4. Criar novo lead_event com nova origem.
5. Atualizar contacts.last_lead_event_id.
6. Atualizar contacts.last_source.
7. Verificar se existe oportunidade aberta.
8. Se existe, criar deal_touchpoint com touchpoint_type = reentry.
9. Atualizar deals.last_touch_lead_event_id.
10. Se não existe oportunidade aberta, criar nova oportunidade.
11. Gerar timeline_event.
12. Disparar webhooks relevantes.
```

---

## 9.4 Regras

Nunca fazer:

```txt
sobrescrever first_lead_event_id
sobrescrever original_source
apagar lead_event antigo
duplicar oportunidade aberta automaticamente
```

Sempre fazer:

```txt
criar novo lead_event
preservar histórico
atualizar last_source
atualizar last_lead_event_id
registrar touchpoint na oportunidade aberta
```

---

## 9.5 Se existe oportunidade aberta

Não criar nova.

Fazer:

```txt
lead_event novo
deal_touchpoint novo
last_touch atualizado
timeline
```

---

## 9.6 Se não existe oportunidade aberta

Criar nova oportunidade.

Isso acontece se:

```txt
oportunidade anterior foi ganha
oportunidade anterior foi perdida
não havia oportunidade criada antes
```

---

## 9.7 Timeline

Exemplo:

```txt
João retornou por Google Ads — Campanha Pesquisa Curso X.
```

---

## 9.8 Critérios de aceite

- Histórico de origem não é perdido.
- `original_source` não muda.
- `last_source` muda.
- Oportunidade aberta não é duplicada.
- Reentrada aparece na timeline.
- Deal touchpoint é criado.

---

# 10. Fluxo 8 — Venda é ganha ou perdida

## 10.1 Venda ganha

### Objetivo

Fechar oportunidade como venda realizada.

### Processo interno

```txt
1. Usuário move para etapa de ganho ou clica em Marcar como ganho.
2. Backend valida permissão.
3. Validar valor se workspace exigir.
4. Atualizar deal.status = won.
5. Definir won_at = now.
6. Atualizar pipeline_stage_id para etapa de ganho.
7. Salvar valor final.
8. Criar timeline_event deal.won.
9. Disparar webhook deal.won.
10. Atualizar dashboard.
11. Emitir evento realtime.
```

### Campos alterados

```txt
status = won
won_at = now
value = valor informado ou existente
pipeline_stage_id = etapa de ganho
```

### Valor

No MVP:

```txt
permitir valor vazio ou zero
incentivar preenchimento
```

Configuração futura:

```txt
exigir valor ao ganhar
```

### Timeline

```txt
Maria marcou a oportunidade como ganha.
Valor: R$ 1.200,00.
```

### Critérios de aceite

- Deal muda para won.
- `won_at` é preenchido.
- Timeline é criada.
- Webhook é disparado se configurado.
- Oportunidade sai da visão ativa principal.

---

## 10.2 Venda perdida

### Objetivo

Fechar oportunidade como perdida com motivo.

### Processo interno

```txt
1. Usuário move para etapa de perda ou clica em Marcar como perdido.
2. Backend valida permissão.
3. Exigir motivo de perda.
4. Atualizar deal.status = lost.
5. Definir lost_at = now.
6. Atualizar lost_reason_id.
7. Salvar observação opcional.
8. Atualizar pipeline_stage_id para etapa de perda.
9. Criar timeline_event deal.lost.
10. Disparar webhook deal.lost.
11. Atualizar dashboard.
12. Emitir evento realtime.
```

### Campos alterados

```txt
status = lost
lost_at = now
lost_reason_id = motivo escolhido
lost_reason_note = observação opcional
pipeline_stage_id = etapa de perda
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

### Timeline

```txt
Maria marcou a oportunidade como perdida.
Motivo: Preço.
Observação: Cliente achou caro para o momento.
```

### Critérios de aceite

- Deal muda para lost.
- `lost_at` é preenchido.
- Motivo é obrigatório.
- Timeline é criada.
- Webhook é disparado se configurado.
- Oportunidade sai da visão ativa principal.

---

# 11. Fluxo 9 — Webhook de saída dispara

O worker consulta eventos persistidos na timeline e cria entregas idempotentes
por destino e evento de origem.

## 11.1 Objetivo

Permitir que eventos do Linyo acionem ferramentas externas.

Exemplos:

```txt
Make
n8n
Zapier
Google Sheets
sistema próprio
checkout
plataforma de e-mail
área de membros
```

---

## 11.2 Eventos MVP

```txt
contact.created
contact.updated
lead_event.created
deal.created
deal.stage_changed
deal.won
deal.lost
conversation.created
message.received
message.sent
task.created
task.completed
```

---

## 11.3 Processo interno

```txt
1. Evento de domínio acontece.
2. Sistema verifica outgoing_webhooks ativos para o evento.
3. Para cada webhook, cria outgoing_webhook_delivery.
4. Persiste a entrega e enfileira em `outgoing-webhook-deliveries`.
5. Worker valida HTTPS e todos os endereços DNS; conecta usando IP público validado.
6. Em redirects, repete a validação antes de cada nova conexão.
7. Envia POST com HMAC-SHA256 em `X-Linyo-Signature`.
8. Salva status HTTP, resposta e tentativas.
9. Repete até quatro vezes após 1, 5 e 30 minutos.
10. Exibe o histórico por workspace na área de integrações.
```

---

## 11.4 Regra crítica

> Webhook de saída não pode travar a ação principal.

Exemplo:

Se usuário move lead de etapa, o funil deve atualizar mesmo que webhook externo falhe.

---

## 11.5 Retry MVP

Sugestão:

```txt
tentativa 1: imediata
tentativa 2: depois de 1 minuto
tentativa 3: depois de 5 minutos
tentativa 4: depois de 30 minutos
```

Depois disso:

```txt
status = failed
```

---

## 11.6 Payload mínimo

Exemplo `deal.stage_changed`:

```json
{
  "event": "deal.stage_changed",
  "api_version": "v1",
  "occurred_at": "2026-05-21T15:30:00Z",
  "workspace_id": "uuid",
  "contact": {
    "id": "uuid",
    "name": "João Silva",
    "phone": "+5582999999999",
    "email": "joao@email.com"
  },
  "deal": {
    "id": "uuid",
    "title": "Compra Curso X",
    "status": "open",
    "stage": {
      "id": "uuid",
      "name": "Qualificado"
    },
    "previous_stage": {
      "id": "uuid",
      "name": "Em atendimento"
    }
  }
}
```

Exemplo `lead_event.created`:

```json
{
  "event": "lead_event.created",
  "api_version": "v1",
  "occurred_at": "2026-05-21T15:30:00Z",
  "workspace_id": "uuid",
  "contact": {
    "id": "uuid",
    "name": "João Silva",
    "phone": "+5582999999999"
  },
  "lead_event": {
    "id": "uuid",
    "ingestion_method": "webhook",
    "source_platform": "meta_ads",
    "source_channel": "paid_social",
    "campaign_name": "Curso X - Maio",
    "ad_name": "Criativo 03"
  }
}
```

---

## 11.7 Segurança

Usar secret para assinatura do payload quando configurado.

Somente HTTPS na porta padrão é aceito. O worker bloqueia endereços privados,
locais, reservados e DNS com qualquer resposta não pública; valida novamente
cada destino de redirect e fixa o IP validado na conexão TLS.

Header sugerido:

```txt
X-Linyo-Signature: sha256=<hex HMAC-SHA256 do corpo JSON enviado>
```

---

## 11.8 Critérios de aceite

- Webhook is assíncrono.
- Falha não bloqueia ação principal.
- Tentativas são logadas.
- Retry básico funciona.
- Payload tem versão.
- Admin consegue ver falhas.

---

# 12. Fluxo 10 — Número de WhatsApp desconecta

## 12.1 Objetivo

Lidar com queda da sessão de WhatsApp via QR sem esconder problema do usuário.

---

## 12.2 Estados possíveis

```txt
pending_qr
connected
disconnected
reconnecting
error
blocked
```

---

## 12.3 Processo de desconexão

```txt
1. Evolution envia evento de desconexão ou backend detecta falha.
2. Backend identifica whatsapp_account.
3. Atualiza status = disconnected ou reconnecting.
4. Salva last_disconnected_at.
5. Cria timeline_event whatsapp.disconnected.
6. A interface consulta o novo status por polling; WebSocket é uma evolução planejada.
7. Mostra alerta no inbox/configurações.
8. Bloqueia ou falha novos envios.
```

---

## 12.4 Como aparece no produto

No inbox:

```txt
WhatsApp desconectado. Escaneie o QR Code novamente para voltar a enviar e receber mensagens.
```

Na tela de configuração:

```txt
Status: desconectado
Última conexão: hoje às 14:10
Última queda: hoje às 16:42
Botão: reconectar
```

---

## 12.5 Se vendedor tentar enviar mensagem

Regra:

```txt
não enviar
registrar tentativa como failed
mostrar erro claro
```

Mensagem:

```txt
Não foi possível enviar. O WhatsApp está desconectado.
```

---

## 12.6 Mensagens recebidas durante desconexão

Regra de produto:

> O sistema não deve prometer recuperar mensagens recebidas enquanto o WhatsApp estava desconectado.

Pode ser que algumas mensagens sejam recuperadas pelo provedor, mas isso não deve ser promessa comercial.

---

## 12.7 Reconexão

Processo:

```txt
1. Admin clica em reconectar.
2. Sistema solicita novo QR ao provider.
3. Interface mostra QR Code.
4. Cliente escaneia com WhatsApp.
5. Provider confirma conexão.
6. Sistema atualiza status = connected.
7. Salva last_connected_at.
8. Cria timeline_event whatsapp.connected.
9. Notifica frontend.
```

Na validação manual do MVP, esse fluxo foi confirmado com QR renovado após desconexão, sem QR preso/stale após refresh e com status final coerente depois da reconexão.

---

## 12.8 Fila de mensagens

No MVP:

```txt
se WhatsApp estiver desconectado, não deixar mensagem pendente indefinidamente
marcar como failed imediatamente
```

Motivo:

> Em atendimento comercial, mensagem pendente invisível gera confusão.

No futuro, pode existir fila com retry automático.

---

## 12.9 Critérios de aceite

- Desconexão fica visível.
- Status do número é atualizado.
- Tentativa de envio falha claramente.
- Usuário sabe que precisa reconectar.
- Timeline registra conexão/desconexão.
- Produto não promete recuperar mensagens perdidas.

---

## Gestão de membros do workspace

1. Um administrador informa e-mail e papel na tela de configurações.
2. A API valida a permissão e cria um token aleatório, armazenando somente o hash e a validade de 7 dias.
3. A interface mostra o link uma única vez para o administrador copiar e enviar por conta própria.
4. A pessoa abre o link e entra no Linyo; o aceite exige que o e-mail autenticado corresponda ao convite.
5. A API consome o token uma única vez e ativa a associação no workspace indicado pelo convite.
6. Administradores podem listar membros, alterar papéis e remover membros. A API bloqueia operações sobre membros de outro workspace e protege o último administrador ativo.

## Configuração inicial do workspace

1. Ao abrir um workspace sem contatos, oportunidades, conversas e WhatsApp conectado, o administrador recebe o assistente sem bloqueio de navegação.
2. O assistente apresenta boas-vindas e oferece a conexão de WhatsApp existente, que pode ser pulada.
3. O funil padrão do workspace já está pronto; o administrador pode abri-lo na tela atual ou seguir adiante.
4. O administrador pode criar convites na tela existente de membros ou pular essa etapa.
5. Ao concluir ou adiar, o administrador volta ao painel e pode abrir o assistente pelo menu.
6. Vendedores e gerentes não têm acesso ao assistente. O progresso reflete as contas, o funil e os membros existentes no workspace ativo.

# 13. Eventos de domínio envolvidos

Eventos principais que atravessam os fluxos:

```txt
contact.created
contact.updated
lead_event.created
deal.created
deal.stage_changed
deal.won
deal.lost
deal.reentry
conversation.created
conversation.assigned
conversation.status_changed
message.received
message.sent
message.failed
tag.added
tag.removed
note.created
task.created
task.completed
webhook.received
webhook.sent
webhook.failed
import.started
import.completed
import.failed
whatsapp.connected
whatsapp.disconnected
```

Esses eventos podem alimentar:

```txt
timeline
webhooks de saída
notificações realtime
dashboard
logs
automações futuras
```

---

# 14. Requisitos técnicos derivados

Estes fluxos exigem:

```txt
banco relacional com workspace_id
fila de jobs
workers
logs de webhook
logs de importação
WebSocket
polling fallback
storage para arquivos
provider isolado para WhatsApp
timeline obrigatória
eventos de domínio
```

Esses requisitos são detalhados em:

```txt
docs/engineering/01-architecture.md
```

---

# 15. Decisões consolidadas

```txt
Criação manual pode ter origem real de campanhas.
Importação por planilha não é disparo em massa.
Webhook é método de entrada, não origem real.
Mensagem WhatsApp não sobrescreve origem comercial automaticamente.
Reentrada cria lead_event.
Reentrada não duplica oportunidade aberta.
Vendedor assume conversa sem responsável ao responder.
Mudança de etapa gera evento e timeline.
Ganho/perda são fluxos próprios.
Perda exige motivo.
Webhooks de saída são assíncronos.
Falha de webhook não trava ação principal.
WhatsApp desconectado deve falhar envios claramente.
Produto não promete recuperar mensagens durante desconexão.
Falha ao iniciar uma conexão WhatsApp deve mostrar uma mensagem útil em PT-BR, sem expor erros internos do servidor ou do provedor.
```

---

# 16. Notas, tarefas e histórico do contato

1. O vendedor abre o contato e consulta a timeline, que carrega os eventos mais recentes primeiro e permite filtrar por notas, tarefas, WhatsApp ou sistema.
2. Para registrar uma nota, informa o texto; o backend valida o vínculo no workspace ativo, grava a nota e o evento `note.created` juntos.
3. Para criar um acompanhamento, informa título e, opcionalmente, vencimento e responsável membro ativo do workspace; sem responsável escolhido, a tarefa fica com quem a criou.
4. A lista de tarefas mostra as pendentes do vendedor responsável. Administradores e gerentes podem consultar todas as tarefas do workspace.
5. Ao concluir ou alterar uma tarefa, o backend grava a mudança e um evento de timeline na mesma transação.
6. Atraso é indicado visualmente quando o vencimento passou e a tarefa ainda está pendente; não há notificação externa.

Toda leitura e alteração valida `workspace_id`. Um contato, oportunidade, conversa ou responsável de outro workspace é rejeitado. O autor da nota ou um administrador pode enviar arquivos PDF, JPEG, PNG, WebP ou texto simples de até 5 MB cada. Os bytes ficam no Postgres até a implantação do storage de arquivos; downloads são autenticados e enviados como anexo, e a exclusão segue a autoria da nota ou permissão de administrador.

## Recuperação e troca de sessão WhatsApp

1. Um administrador ou gerente pode solicitar a recuperação manual de mensagens recentes. O sistema consulta até 100 registros, descarta os anteriores a 24 horas e os processa pelo mesmo fluxo idempotente dos webhooks.
2. Mensagens duplicadas não alteram conversa, histórico ou contador de não lidas. Mensagens `fromMe` são registradas como enviadas e não criam efeitos comerciais nem incrementam não lidas.
3. Para trocar o número, o usuário usa a ação de recriar conexão. O provedor apaga e recria a sessão; o registro da conta e seu workspace permanecem.
4. A rotina do worker compara o estado persistido ao estado do provedor e só corrige divergências estáveis. Falhas de consulta e estados transitórios não rebaixam uma conexão já funcional.
## 13. Automação simples

1. Administrador escolhe um modelo ou cria uma regra por formulário.
2. Define gatilho, várias condições obrigatórias e ações em ordem, com espera opcional entre ações.
3. A regra começa desligada; ao ligar, eventos novos entram na fila do workspace.
4. O worker valida o workspace dos registros, executa ações e grava o resultado.
5. Uma resposta do cliente cancela continuações pendentes; a tela mostra execuções recentes e erros em linguagem simples.

O gatilho de oportunidade parada verifica periodicamente oportunidades abertas
sem atualização nem mensagem recente na conversa pelo número de dias escolhido
pelo administrador. A mesma oportunidade não dispara de novo até sua atividade
mudar e iniciar outro período de inatividade.

O gatilho **Novo contato** também é emitido quando um contato novo chega pelo
WhatsApp, depois que sua conversa existe. Ações de mensagem não têm conversa
disponível para contatos criados por importação ou cadastro manual e falham com
essa explicação no histórico.

Eventos criados por uma ação automática não acionam novamente o motor. Mensagens
`fromMe` são ignoradas; o limite é três mensagens automáticas por contato em 24
horas.
