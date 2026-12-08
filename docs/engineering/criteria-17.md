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
| Trigger: deal inactive for X days | Implemented | Admin configures 1–365 days; a repeatable worker scan checks open deals and recent conversation activity. Event IDs include deal, latest activity and threshold, preventing duplicate runs per inactivity period. |
| Conditions: funnel and stage | Implemented | API and builder accept multiple conditions; every condition must match. Legacy single-condition JSON remains supported. |
| Conditions: origin, tag and owner | Implemented | API and builder accept multiple conditions; every condition must match. Legacy single-condition JSON remains supported. |
| Actions: WhatsApp, task, stage, owner and tag | Implemented | Worker executes actions in order; WhatsApp sends use the existing outbound queue. |
| Action: call webhook | Implemented | Worker creates an idempotent `automation.webhook_called` timeline event; subscribed outgoing webhooks use the existing secure delivery worker. |
| Optional waits between actions | Implemented | Per-action wait is stored with rule actions; execution cursor is persisted and continuation uses a delayed BullMQ job. |
| Ready-made recipes | Implemented | Builder includes welcome, quote follow-up and price-message task recipes. |
| Worker execution and visible history | Implemented | Execution rows include status and failure/skip reason; history shows up to 50 recent runs. |
| Workspace isolation | Implemented | API and worker queries carry the active/event workspace; tenant-owned references are checked in that workspace. |
| Admin-only configuration | Implemented | Controller requires `ADMIN`; the screen is role guarded. |
| No duplicate execution for one automation/event | Implemented | Database uniqueness is `(automation_id, event_id)`; generated message/task/webhook side effects use stable IDs or upserts. |
| No automation loops | Implemented | Automation actions write directly and do not emit trigger events; generated inbound `fromMe` messages are ignored. |
| WhatsApp send limit | Implemented | A contact-scoped advisory lock protects the maximum of three automated messages in 24 hours. |
| Stop a follow-up when the customer replies | Implemented | An inbound message marks all pending executions for that contact/workspace cancelled; delayed jobs recheck execution state before continuing. |
| MIT notice if wacrm code was reused | Not applicable from repository evidence | No `wacrm` code or dependency was found in this worktree. |

All implementation rows are complete. Worker tests cover condition conjunction
and pending follow-up cancellation. The migration adds trigger configuration,
the persisted action cursor and the stale-deal query index.
