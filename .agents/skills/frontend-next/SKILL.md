---
name: frontend-next
description: Use when implementing or changing the Next.js frontend, UI flows, forms, dashboard, inbox, pipeline, workspace selection, auth UI, docs UI integration or frontend data fetching.
---

# Frontend Next.js Skill

This skill guides frontend work for Linyo CRM.

Before using this skill, read:

```txt
AGENTS.md
docs/INDEX.md
docs/engineering/01-architecture.md
docs/engineering/04-agent-guidelines.md
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
```

---

## 1. Frontend role

The frontend provides UX.

It is not the source of truth for:

```txt
permissions
workspace isolation
business rules
data ownership
message sending success
webhook processing
deal state transitions
```

The backend must validate all critical behavior.

Frontend checks are for UX, not security.

---

## 2. App boundary

Frontend app:

```txt
apps/web
```

User docs app:

```txt
apps/docs
```

Shared UI package:

```txt
packages/ui
```

Shared types/utilities:

```txt
packages/shared
```

Rules:

* `apps/web` is the CRM app.
* `apps/docs` is the user documentation portal.
* Shared UI primitives may live in `packages/ui`.
* Do not put backend business rules in UI components.

---

## 3. Main product areas

Frontend MVP screens:

```txt
login
workspace selection
dashboard
inbox
conversation detail
contacts
contact detail
pipeline/kanban
deal detail
manual lead creation
spreadsheet import
tasks
tags
webhook settings
WhatsApp connection settings
user/member settings
```

---

## 4. UX principle

Use this product principle:

```txt
Complexity in the backend, simplicity for the user.
```

Do not expose technical fields to sellers by default.

Sellers should see summaries like:

```txt
Origem: Meta Ads
Campanha: Curso X - Maio
Última entrada: Hoje
Responsável: Maria
Etapa: Em atendimento
```

Not raw technical fields like:

```txt
gclid
fbclid
ctwa_payload
external_lead_id
provider_instance_id
raw_payload
```

Advanced technical details should be hidden in admin/debug areas.

---

## 5. Language

User-facing UI must be PT-BR.

Examples:

```txt
Contatos
Conversas
Funil
Oportunidades
Tarefas
Configurações
WhatsApp desconectado
Marcar como ganho
Marcar como perdido
```

Code, APIs, file names and event names remain EN-US.

---

## 6. Auth UX

Supabase Auth handles authentication.

Frontend should:

```txt
show login/signup UI
store session through Supabase client
send access token to backend
handle expired session
redirect unauthenticated users
```

Frontend should not:

```txt
use service role key
decide workspace permissions alone
grant access without backend validation
```

---

## 7. Workspace selection

A user may belong to multiple workspaces.

Frontend should support:

```txt
workspace selection
workspace switching
display current workspace
prevent actions without selected workspace
```

Backend remains source of truth for access.

---

## 8. Inbox UX

Inbox is a core MVP screen.

It should show:

```txt
conversation list
unread state
assigned owner
conversation status
contact name/phone
last message preview
last message time
filters by owner/status
unassigned conversations
WhatsApp connection warning
```

Conversation detail should show:

```txt
message history
contact summary
deal summary
pipeline stage
tags
notes/tasks shortcuts
reply composer
quick replies
message status
```

---

## 9. WhatsApp status UX

If WhatsApp is disconnected, show clear warning.

Example:

```txt
WhatsApp desconectado. Escaneie o QR Code novamente para voltar a enviar e receber mensagens.
```

If message fails:

```txt
Não foi possível enviar. O WhatsApp está desconectado.
```

Do not show false success for failed messages.

---

## 10. Pipeline UX

Pipeline should support:

```txt
view deals by stage
move deal between stages
show deal owner
show contact summary
show source summary
mark as won
mark as lost
show lost reason modal
```

Moving to lost must require lost reason.

Moving to won may ask for value but should not block in MVP unless configured later.

---

## 11. Manual lead creation UX

Manual lead form should include:

```txt
name
phone
email optional
lead source
campaign optional
owner
stage
tags
note
```

It should allow campaign-origin leads created manually.

Example:

```txt
Criado manualmente
Origem real: Meta Ads
Campanha: Curso X - Maio
```

Do not force manually created leads to have source = manual.

---

## 12. Import UX

Spreadsheet import should include:

```txt
download model template
upload file
validation preview
error list
confirm import
progress/status
final result
```

Do not include mass-send after import in MVP.

Show:

```txt
total rows
valid rows
new contacts
existing contacts
duplicates
errors
```

---

## 13. Webhook settings UX

Admin should be able to:

```txt
create incoming webhook key
see token once
copy endpoint URL
view logs
configure outgoing webhook URL
select events
test webhook
see delivery attempts
```

Do not expose webhook secrets after initial creation.

---

## 14. Realtime UX

Use WebSocket for:

```txt
new messages
message status updates
conversation updates
deal stage changes
WhatsApp status
import finished
```

Use polling fallback when WebSocket is unavailable.

UI should degrade gracefully.

---

## 15. Forms and validation

Frontend should validate for UX, but backend must validate again.

Frontend validation examples:

```txt
required fields
phone shape
email shape
file extension
empty message
lost reason required
```

Do not rely on frontend validation for security.

---

## 16. Loading and error states

Every core screen should handle:

```txt
loading
empty state
error state
unauthorized state
disconnected WhatsApp state
failed message state
```

Avoid silent failures.

---

## 17. User documentation links

Where useful, UI should link to docs.

Examples:

```txt
Como conectar WhatsApp?
Como importar planilha?
Como configurar webhook?
Por que meu WhatsApp desconectou?
```

Docs live in:

```txt
apps/docs
```

---

## 18. Testing frontend

Use Playwright for critical flows:

```txt
login
workspace selection
create contact
create manual lead
move deal stage
mark deal lost
open inbox
send message with mocked backend
import preview
webhook settings
```

Use component/unit tests when useful.

Do not test real WhatsApp in E2E.

---

## 19. Accessibility and usability

Use accessible UI patterns.

Minimum rules:

```txt
buttons should be buttons
forms should have labels
errors should be visible
modals should be keyboard usable
important status should not rely only on color
loading states should be clear
```

---

## 20. Documentation updates

If frontend behavior changes user experience, update user docs when available:

```txt
apps/docs
```

If product behavior changes, update:

```txt
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
```

---

## 21. MCP Recommendations

- Recommend **Playwright/Chrome DevTools** to validate real UI, console, Network, auth flows and visual regressions.
- Recommend **Context7** for Next.js/Tailwind when API or version behavior is uncertain.

---

## 22. Stop conditions

Stop and ask for a decision if frontend work requires:

```txt
changing product scope
exposing technical fields to sellers by default
adding mass messaging UX
bypassing backend authorization
using production credentials
adding a major UI dependency
changing language convention
```
