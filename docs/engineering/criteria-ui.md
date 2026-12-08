# UI acceptance criteria verification

This document records browser verification for GitHub issues #11, #12, #15 and
#16. The browser suite runs against the local web app and the deterministic API
fixtures in `tests/e2e/fixtures/crm.ts`; it does not use production services.

## Issue #11 — Global search and mobile navigation

| Criterion | Evidence | Result |
| --- | --- | --- |
| Search returns contacts, deals and conversations, limited to five per category and scoped to workspace and role. | `apps/api/src/search/search.service.spec.ts`: category queries use `take: 5`, workspace filters, and seller ownership/assignment filters. | Pass in API tests. |
| Ctrl/Cmd+K opens search; arrows and Enter open a contact; Escape closes the dialog. | `tests/e2e/global-search-and-mobile-navigation.spec.ts`: keyboard contact flow and deal flow from `/dashboard/contacts`. | Pass in Chromium. |
| Contact results open contact details; deal results open the opportunity in the pipeline. | Same E2E spec: contact detail route and `?dealId=` pipeline route. | Pass in Chromium. |
| Mobile navigation exposes areas allowed for the active role. | Same E2E spec checks admin and seller menus at 390 px. | Pass in Chromium. |

## Issue #12 — First access onboarding

The issue body describes the first-run path rather than listing separate
acceptance bullets. The verification follows that path: create a workspace,
show the WhatsApp QR step, invite a teammate, finish onboarding and create the
first lead.

| Criterion | Evidence | Result |
| --- | --- | --- |
| Create a workspace and enter the first-run onboarding. | `tests/e2e/auth-and-workspace.spec.ts`: `new admin creates a workspace, invites the team, and adds the first lead`. | Pass in Chromium with mocked API. |
| Show WhatsApp setup and obtain a QR image from the API. | Same test supplies a fake account and QR response and checks the QR image. | Pass for the mocked UI flow. Pairing a real phone is not verified. |
| Invite a teammate with a selected role. | Same test checks the invite request and confirmation state. | Pass with mocked API; no email or external invite delivery is attempted. |
| Continue to the dashboard and create the first lead. | Same test completes onboarding and submits a lead through the mocked API. | Pass in Chromium. |
| Restrict workspace onboarding to admins. | `tests/e2e/auth-and-workspace.spec.ts`: `non-admin cannot access workspace onboarding`. | Pass in Chromium. |

## Issue #15 — Inbox layout

| Criterion | Evidence | Result |
| --- | --- | --- |
| Inbox uses the available route area without the dashboard max-width or outer padding. | `tests/e2e/inbox-responsive.spec.ts` measures the active chat at each viewport; screenshots cover all requested widths. | Pass at 360, 768, 1024, 1280 and 1920 px. |
| Contact details become a drawer when the three-column layout does not fit. | Same spec opens and closes the contact sheet at 360 px and checks focus return. | Pass in Chromium. |
| Sidebar collapses at medium widths. | Same spec checks a 64 px sidebar at 768 and 1024 px. | Pass in Chromium. |
| Small screens show one inbox column at a time. | Same spec checks the conversation list is hidden while a thread is open at 360 px. | Pass in Chromium. |
| Height follows the viewport and there is no horizontal scrolling. | Same spec checks chat height against the 800 px viewport and document width against all five widths. | Pass in Chromium. |
| Active chat is at least 360 px wide. | Same spec measures the chat region at 360, 768, 1024, 1280 and 1920 px. | Pass at all five widths. |

## Issue #16 — Kanban drag and drop

| Criterion | Evidence | Result |
| --- | --- | --- |
| Drag a card between stages with mouse, touch and keyboard. | `tests/e2e/pipeline-drag-and-drop.spec.ts` covers mouse and keyboard; a touch-enabled Chromium context drags to the loss stage. | Pass in Chromium. |
| Update optimistically and restore the original column when the API rejects a move. | Same spec checks the target column while the request is pending and the restored source column after a mocked 403. | Pass in Chromium. |
| Preserve the required loss reason. | Touch drag to `LOST` opens the reason dialog; the test selects a reason and checks the submitted stage request. The select-based flow is also covered in `tests/e2e/crm-flows.spec.ts`. | Pass in Chromium. |
| Keep the stage selector as an accessible alternative. | `tests/e2e/crm-flows.spec.ts` covers stage changes through the card selector, including loss. | Pass in Chromium. |

## Browser and screenshot record

The full E2E suite and its five inbox screenshots were run with Playwright
Chromium against local web/API mocks. Screenshots are written to the ignored
`test-results/inbox/` directory. Visual inspection found cramped dashboard
navigation at medium widths; the sidebar now collapses to icon width below the
desktop breakpoint, with E2E assertions for the sidebar and top-bar controls.

The QR image and invite responses above are fixtures. Real WhatsApp pairing
requires the workspace owner's phone and QR scan; that step remains unverified.
