---
name: linyo-ui
description: Linyo visual identity, usability and accessibility. Use when a change alters what a user sees or touches (screen, component, style, UI copy, icon or logo, email or landing page), or when reviewing UI. Not for server-only or data-only changes.
---

# Linyo UI

## Who is on the other side

A small-business owner selling through WhatsApp: on a phone, between customers, often on a limited data plan, new to CRM, some with limited reading ability. When two designs compete, pick the one this person gets right first time, one-handed.

## Identity

"Da conversa à venda": light, plain, warm, close to a chat app.

- **Tokens**: colors, fonts and shared shapes have one owner, `apps/web/src/app/globals.css`. Screens use tokens named by role (`ink`, `surface`, `action`…). A need no token covers is a new token there. `pnpm check` rejects raw colors and text under 14px.
- **Orange is for action**: one primary action per view. Text on orange is `ink`; small text on light backgrounds is `ink` or `ink-soft`.
- **Green means money or connection** (sale won, WhatsApp connected), nothing else.
- **Type**: Host Grotesk 600 for titles and money, Roboto for the rest. Body 16px, secondary 14px.
- **Shape**: the speech-bubble corner (nearly square bottom-left) on buttons and cards, from the shared utility. In chat, sent messages are `highlight`, received are `surface`.
- **Logo**: `LinyoBrand` (mark plus lowercase wordmark) or `LinyoMark` alone. On `chrome`, text and icons use `on-chrome`. ForjaCorp assets appear unaltered.
- **Flat and light**: solid fills; every image, font weight and library must justify its download.

## Words

PT-BR, short sentences, the words said at a shop counter: "Funil", "Virar venda", "sua empresa". One thing keeps one name on every screen. Buttons are verbs. Money as `R$ 1.250`, time as "há 1 dia". An error says what happened and what to tap next.

## Usability

- **Mobile first**: design at 360px, then widen. The current task gets the screen; secondary actions go behind a menu or bottom sheet.
- Navigation icons carry a visible label.
- Show what needs the person now (who is waiting, which deal is stalled) before totals and charts.
- Every flow covers loading, empty, error, unauthorized and success. An empty state offers the next step. A failed send or lost WhatsApp connection is shown as failed.
- Ask only for fields the next step needs; keep typed input when something fails.

## Accessibility (WCAG 2.2 AA is the floor)

- Contrast 4.5:1 for text, 3:1 for large text and for control borders and focus rings.
- Touch targets 44×44px on phone; inputs at 16px so iOS does not zoom.
- Semantic elements, accessible names, visible focus, full keyboard operation.
- Every drag has a tap or keyboard alternative.
- State is carried by text or icon as well as color.
- Content reflows at 320px and survives 200% zoom.

## Done when

Each changed view has been looked at as a screenshot at 360px and 1280px, every rule above was checked against it, `pnpm check` passes, and the E2E suite passes whole.
