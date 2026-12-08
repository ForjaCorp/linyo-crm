# Issue 17 — No-code automations criteria

This checklist compares the request in GitHub issue #17 with the implementation
in this worktree. “Implemented” means the behavior is present in the API, web or
worker. “Partial” means a user-facing limitation remains. “Missing” is an open
item and must not be represented as delivered.

| Issue criterion | Status | Evidence / remaining work |
| --- | --- | --- |
| Trigger: new lead/contact | Implemented | Contact creation emits `CONTACT_CREATED`; imports and incoming lead webhooks enqueue new contacts. |
| Trigger: deal stage changed | Implemented | `DealsService` emits `DEAL_STAGE_CHANGED` after the stage transaction. |
| Trigger: incoming message | Implemented | Inbound webhook enqueues `MESSAGE_RECEIVED`; `fromMe` is excluded. |
| Trigger: deal inactive for X days | Missing | No inactivity scheduler or threshold configuration exists. |
| Conditions: funnel and stage | Partial | API evaluates workspace-scoped deal and stage IDs; builder exposes the choices but supports one condition at a time. |
| Conditions: origin, tag and owner | Partial | API evaluates `lastSource`, contact tag membership and owner in the event workspace; builder exposes the choices but supports one condition at a time. |
| Actions: WhatsApp, task, stage, owner and tag | Implemented | Worker executes actions in order; WhatsApp sends use the existing outbound queue. |
| Action: call webhook | Implemented | Worker creates an idempotent `automation.webhook_called` timeline event; subscribed outgoing webhooks use the existing secure delivery worker. |
| Optional waits between actions | Missing | Actions cannot schedule delayed continuation. |
| Ready-made recipes | Implemented | Builder includes welcome, quote follow-up and price-message task recipes. |
| Worker execution and visible history | Implemented | Execution rows include status and failure/skip reason; history shows up to 50 recent runs. |
| Workspace isolation | Implemented | API and worker queries carry the active/event workspace; tenant-owned references are checked in that workspace. |
| Admin-only configuration | Implemented | Controller requires `ADMIN`; the screen is role guarded. |
| No duplicate execution for one automation/event | Implemented | Database uniqueness is `(automation_id, event_id)`; generated message/task/webhook side effects use stable IDs or upserts. |
| No automation loops | Implemented | Automation actions write directly and do not emit trigger events; generated inbound `fromMe` messages are ignored. |
| WhatsApp send limit | Implemented | A contact-scoped advisory lock protects the maximum of three automated messages in 24 hours. |
| Stop a follow-up when the customer replies | Missing | There is no delayed follow-up to cancel or suppress yet. |
| MIT notice if wacrm code was reused | Not applicable from repository evidence | No `wacrm` code or dependency was found in this worktree. |

The remaining work is the inactivity trigger, delayed action continuation, and
reply-aware cancellation for delayed follow-ups. These also require focused
worker tests and a database migration if execution cursor state is persisted.
