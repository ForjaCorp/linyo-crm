---
description: Implement a new feature or meaningful product behaviour
---

# Create Feature

1. Name the owning epic and task, the user who benefits, and whether it is MVP.
2. Load the skills the feature touches and find the product rules it affects.
   Missing behaviour is a question, not an assumption.
3. List the layers that change: database, API, worker, realtime, webhooks, web,
   docs. Choose the test level for each behaviour.
4. Implement test-first in small steps.
5. Update docs and the backlog.
6. Run the checks. Report using the completion report in `.agents/rules/03-quality.md`.
