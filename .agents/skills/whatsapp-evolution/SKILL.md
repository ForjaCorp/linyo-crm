---
name: whatsapp-evolution
description: Use when implementing or changing WhatsApp QR connection, Evolution API integration, WhatsAppProvider, inbound/outbound messages, QR status, reconnection, media or provider payload mapping.
---

# WhatsApp Evolution Skill

This skill guides WhatsApp QR and Evolution provider work for Linyo CRM.

Before using this skill, read:

```txt
AGENTS.md
docs/INDEX.md
docs/engineering/01-architecture.md
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
```

When changing persistence, also read:

```txt
docs/product/03-data-model.md
.agents/skills/database-prisma/SKILL.md
```

---

## 1. Product boundary

The MVP uses WhatsApp via QR Code.

Customer-facing language:

```txt
Conectar WhatsApp por QR Code
```

Do not expose Evolution as a customer-facing product concept.

Evolution is an internal provider.

---

## 2. Provider abstraction

All WhatsApp operations must go through:

```txt
WhatsAppProvider
  -> EvolutionWhatsAppProvider
```

Never call Evolution directly from random modules.

Incorrect:

```txt
MessagesModule -> direct HTTP call to Evolution
```

Correct:

```txt
MessagesModule -> WhatsappModule -> WhatsAppProvider
```

---

## 3. Future provider compatibility

Design with future official API support in mind.

Future provider:

```txt
MetaOfficialWhatsAppProvider
```

Therefore:

* keep provider-specific payloads isolated;
* normalize provider responses;
* keep CRM domain models provider-agnostic;
* avoid naming domain fields after Evolution unless truly generic.

---

## 4. WhatsApp account model

Relevant table:

```txt
whatsapp_accounts
```

Important fields:

```txt
workspace_id
phone_e164
connection_type
provider
provider_instance_id
status
last_connected_at
last_disconnected_at
```

MVP values:

```txt
connection_type = qr
provider = evolution
```

Statuses:

```txt
pending_qr
connected
disconnected
reconnecting
error
blocked
```

---

## 5. Connection flow

Expected flow:

```txt
admin opens WhatsApp settings
system creates or loads whatsapp_account
system creates provider instance if needed
system requests QR Code from provider
UI shows QR Code
user scans QR Code
provider confirms connection
backend updates status = connected
timeline event is created
frontend receives realtime update
```

Do not store QR Code permanently unless necessary for short-lived display/cache.

---

## 6. Disconnection flow

When provider reports disconnection:

```txt
identify whatsapp_account by provider_instance_id
update status = disconnected or reconnecting
set last_disconnected_at
create timeline_event whatsapp.disconnected
notify frontend via WebSocket
block or fail new outbound sends clearly
```

User-facing message:

```txt
WhatsApp desconectado. Escaneie o QR Code novamente para voltar a enviar e receber mensagens.
```

---

## 7. Outbound message flow

When a user sends a message:

```txt
API validates auth/workspace/permission
API validates conversation access
API validates contact opt_out
API validates whatsapp_account.status = connected
API creates message with status = pending
API enqueues message-send job
worker loads message
worker sends through WhatsAppProvider
provider calls Evolution
worker updates status to sent or failed
timeline is created
realtime update is emitted
outgoing webhook may be scheduled
```

Do not pretend success if Evolution fails.

Do not leave disconnected sends invisible.

---

## 8. Message failure rule

If WhatsApp is disconnected:

```txt
message.status = failed
error_message = clear reason
failed_at = now
```

Suggested user-facing message:

```txt
Não foi possível enviar. O WhatsApp está desconectado.
```

---

## 9. Inbound message flow

When Evolution sends inbound message event:

```txt
receive provider webhook
identify whatsapp_account
normalize provider payload
normalize sender phone
find or create contact
find or create conversation
persist inbound message
update conversation timestamps/unread count
create lead_event when applicable
create deal when applicable
create timeline events
emit realtime update
schedule outgoing webhook message.received if configured
```

---

## 10. Contact creation from WhatsApp

If contact does not exist:

```txt
create contact
name = push_name or phone
phone_e164 = normalized phone
original_source = whatsapp
last_source = whatsapp
last_interaction_channel = whatsapp
last_interaction_at = now
```

Create lead event:

```txt
ingestion_method = whatsapp_message
source_platform = whatsapp
source_channel = whatsapp
event_type = whatsapp_first_message
```

---

## 11. Existing contact from WhatsApp

If contact exists:

```txt
do not overwrite a good name with a weak push_name
update last_interaction_channel = whatsapp
update last_interaction_at = now
```

Important:

> WhatsApp interaction does not automatically overwrite commercial source.

Example:

* lead came from Meta Ads;
* then replied on WhatsApp.

Commercial source may remain Meta Ads. Last interaction is WhatsApp.

---

## 12. Conversation rules

Conversation identity:

```txt
workspace_id + contact_id + whatsapp_account_id
```

If conversation does not exist:

```txt
create conversation
status = new or open
owner_id = contact.owner_id or null
```

If exists:

```txt
update last_message_at
update last_inbound_message_at or last_outbound_message_at
update unread_count
```

Inbound message should reopen conversation if status is:

```txt
resolved
archived
waiting_contact
```

---

## 13. Deal rules

Inbound WhatsApp message should not duplicate open deals.

If contact has no open deal:

```txt
create deal in default pipeline/stage
```

If contact has open deal:

```txt
link conversation to existing deal if needed
do not create another open deal
```

---

## 14. Media

Media files should not be stored in Postgres.

Flow:

```txt
receive provider media metadata
download media if needed
upload file to R2
create files record
link message.media_file_id
store provider_raw_payload where useful
```

Use queues for media processing if download/upload is slow.

---

## 15. CTWA / Click-to-WhatsApp metadata

If available, preserve metadata:

```txt
ctwa_clid
ctwa_payload
conversion_data
entry_point_conversion_source
entry_point_conversion_app
external_ad_reply
ad_referral_raw
```

MVP allows:

```txt
save metadata
detect probable Click-to-WhatsApp origin
show simple insight
```

MVP does not allow:

```txt
promise WhatsApp pixel
send events to Meta
claim Meta CAPI integration
```

---

## 16. Provider raw payloads

Store raw payloads when useful for:

```txt
debugging
support
mapping provider changes
auditing message failures
```

But avoid logging secrets or sensitive tokens.

---

## 17. Testing

Use fakes/mocks for Evolution.

Test:

```txt
provider payload mapping
inbound message normalization
disconnected send failure
status update mapping
media mapping
contact creation from inbound message
conversation reopening
```

Do not test real WhatsApp in automated E2E during MVP foundation.

---

## 18. Documentation updates

If WhatsApp behavior changes, update:

```txt
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
docs/engineering/01-architecture.md
```

If environment/provider setup changes, update:

```txt
docs/engineering/02-environments.md
```

---

## 19. Stop conditions

Stop and ask for decision if a task requires:

```txt
exposing Evolution publicly
calling Evolution outside provider
using production WhatsApp number locally
promising message recovery during disconnection
adding mass messaging
adding official WhatsApp API
changing provider abstraction
storing media in database
```
