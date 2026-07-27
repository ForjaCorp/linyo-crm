---
description:
---

# Workflow — Write User Documentation

Use this workflow when writing or changing user-facing documentation for Linyo CRM.

User documentation lives in:

```txt
apps/docs
```

When `apps/docs` exists, add or update user documentation there when an
implemented user-facing behavior changes.

---

## 1. Read context

Before writing user docs, read:

```txt
AGENTS.md
docs/INDEX.md
docs/product/01-commercial-summary.md
docs/product/02-business-rules.md
docs/product/04-critical-flows.md
docs/product/05-roadmap-post-mvp.md
.agents/skills/docs-writer/SKILL.md
```

If the doc involves technical setup, also read:

```txt
docs/engineering/01-architecture.md
docs/engineering/02-environments.md
```

---

## 2. Identify the audience

Choose the primary audience:

```txt
vendedor
gerente
admin
usuário técnico
```

Write for that audience.

Do not overload sellers with technical setup details.

Do not hide technical details from users who need them, such as webhook setup users.

---

## 3. Language

User docs must be in:

```txt
PT-BR
```

Use simple, direct language.

Technical names may remain in EN-US when needed.

Example:

```txt
O evento `deal.won` é enviado quando uma oportunidade é marcada como ganha.
```

---

## 4. Page structure

Prefer this structure:

```txt
Title
What this page explains
When to use this
Before you start
Step-by-step
Common errors
Limitations
Related pages
```

Not every page needs every section, but most support docs should.

---

## 5. Be honest about limitations

User docs should not overpromise.

Be transparent about:

```txt
WhatsApp QR disconnections
need to reconnect QR
messages may fail when disconnected
no guarantee of recovering messages received while disconnected
MVP is not mass messaging
WhatsApp official API is not included in MVP
Meta CAPI is not included in MVP
```

Phrase limitations calmly and practically.

---

## 6. Avoid internal architecture details

User docs should not expose unnecessary internals.

Avoid mentioning:

```txt
Evolution
Baileys
provider_instance_id
database schema
internal queues
raw_payload
MCPs
internal architecture
```

Unless writing technical/admin docs where the detail is needed.

---

## 7. Include practical examples

Good examples:

```txt
Como conectar o WhatsApp
Como importar uma planilha
Como configurar um webhook no Make
Como identificar uma mensagem com falha
Como marcar uma venda como perdida
```

Use fake data only.

Allowed fake examples:

```txt
João Silva
Maria Souza
Curso X
Clínica Exemplo
+5582999999999
```

---

## 8. Link related docs

Add links to related pages when useful.

Examples:

```txt
Conectar WhatsApp
Reconectar WhatsApp
Limitações do WhatsApp via QR
Importar leads por planilha
Configurar webhook de entrada
Configurar webhook de saída
```

---

## 9. Update navigation

When `apps/docs` exists, update the docs navigation/sidebar if adding a new page.

Do not create orphan docs pages.

---

## 10. Check product scope

Do not document post-MVP features as if they exist.

Also do not document incomplete work as available. Check the owning backlog epic
and task before documenting a capability.

Post-MVP examples:

```txt
WhatsApp API oficial
omnichannel
campanhas em massa
Meta Conversions API
automação visual
chatbot avançado
app mobile
BI avançado
```

If mentioning them, clearly mark as not available in MVP or future roadmap.

---

## 11. Review checklist

Before finishing, check:

```txt
Is it PT-BR?
Is the audience clear?
Does it avoid overpromising?
Does it avoid unnecessary internal details?
Does it include limitations when relevant?
Does it use fake data?
Does it link related pages?
Does it match product rules?
```

---

## 12. Final response

Respond with:

```txt
Done:
- ...

Docs changed:
- ...

Audience:
- ...

Notes / risks:
- ...
```
