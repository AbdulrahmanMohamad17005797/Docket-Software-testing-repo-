# Test-Driven Development — evidence

Milestone 3 added one new feature, **US7 / FR7 (edit or reassign a task)**, and the **single-service deployment**.
Both were built test-first in **red → green → refactor** cycles. Every step is its own Git commit, so the order can be
checked with `git log --reverse --oneline`. The test output of every step is saved in `docs/tdd-log/`.

> The features from Milestone 2 (FR1–FR6) were written before the team used Git, so this file only claims TDD for the
> work below, where the history proves the order. FR1–FR6 still follow the same rule the cycles below show:
> every acceptance criterion in Milestone 1 has a test named after its user story.

## The user story

**US7 / FR7** — *As a manager, I want to edit a task's details or reassign it, so that the plan stays correct when things change.*

| AC | Acceptance criterion | Tests |
|---|---|---|
| AC1 | The changed fields are saved; the others stay the same | `backend/tests/editTask.test.js`, `TaskEditForm.test.jsx` |
| AC2 | Empty title, past due date or bad priority → 400, and nothing changes | `domain/taskEdit.test.js`, `editTask.test.js`, `e2e/us7-edit-task` |
| AC3 | Reassigning notifies only the new assignee (exactly one notification); a plain edit notifies no one | `editTask.test.js`, `e2e/us7-edit-task` |
| AC4 | An assignee outside the project → 400 | `editTask.test.js` |
| AC5 | A member gets 403 (NFR1); a manager of another project gets 403; an unknown task gives 404 | `editTask.test.js`, `TaskSheet.test.jsx`, `e2e/us7-edit-task` |
| AC6 | A finished (Done) task cannot be edited | `editTask.test.js`, `TaskSheet.test.jsx` |

## The cycles

| # | Step | Commit | What happened | Output |
|---|---|---|---|---|
| 1 | 🔴 Red | `5ef462a` | 13 tests for `validateTaskChanges` written first. All 13 fail: the function does not exist. | `tdd-log/01-red-validation.txt` |
| 1 | 🟢 Green | `2c8a72f` | The simplest code that passes: one `if` block per field. | `02-green-validation.txt` |
| 1 | 🔵 Refactor | `e67e847` | The title / due date / priority checks were copies of FR1's. Moved into shared rule functions (DRY), and the five `if` blocks became a table of editable fields (declarative). All 137 tests still pass. | `03-refactor-validation.txt` |
| 2 | 🔴 Red | `bffa4c1` | 10 tests for `TaskService.update` and `PATCH /api/tasks/:id`, one or more per AC. All 10 fail. | `04-red-service-api.txt` |
| 2 | 🟢 Green | `a9622f0` | `TaskService.update` + the route behind `requireManager`. Reassigning publishes the existing `ASSIGNED` event, so the **Observer** sends the notification with no new notification code. 147 tests pass. | `05-green-service-api.txt` |
| 2 | 🔵 Refactor | `9f8d7d3` | `create` and `update` both had "find this member or reject". Extracted `#requireAssignee`. Still green, coverage 100 % lines. | `06-refactor-service.txt` |
| 3 | 🔴 Red | `17a7883` | Front end: client test, `TaskEditForm` component tests, task-panel tests and a real-browser E2E test. The unit tests fail (the module is missing); the E2E test fails because there is no **Edit details** button. Its NFR1 test already passes, because the backend 403 exists. | `07-red-frontend.txt`, `08-red-e2e.txt` |
| 3 | 🟢 Green | `b3463ef` | `api.updateTask`, `TaskEditForm` (sends only the changed fields, so an overdue task can be renamed without re-checking its old date) and the panel wiring. 140 unit tests and 3/3 E2E tests pass. | `09-green-frontend.txt`, `10-green-e2e.txt` |
| 3 | 🔵 Refactor | `3094b68` | `QuickAdd` and the new form had the same priority picker. Extracted `ui/PriorityInput`. Still green. | `11-refactor-frontend.txt` |
| 4 | 🔴 Red | `7153346` | 5 tests: in production one server must answer the API **and** the built React app. 4 fail. | `12-red-deploy.txt` |
| 4 | 🟡 | `d6ffa36` | First implementation: 4 of 5 pass. The failing test was wrong: it expected 404 for an unknown `/api` route, but every `/api` route is behind the login check, so 401 is correct. | — |
| 4 | 🟢 Green | `03a3b36` | Test corrected to check what matters (the API answers JSON, never the web page). 152 tests pass. | `13-green-deploy.txt` |
| — | ✅ Check | `384b40c` | The production build served by the backend passes the **whole** E2E suite from one address. | `14-e2e-production-mode.txt` |

## What TDD changed in the design
- **Cycle 1** showed that FR1 and FR7 share rules, which became one set of rule functions instead of two copies.
- **Cycle 2's** AC3 test ("only the new assignee is notified") led to reusing the Observer: `update` publishes the same
  event as `create`, and `NotificationService` did not change at all (open/closed principle).
- **Cycle 3's** "rename an overdue task" test led to sending only the changed fields; sending the whole form would have
  re-checked the old, past due date and wrongly rejected the edit.
- **Cycle 4's** wrong expectation was caught by running the test, not by reading the code: a test is a specification
  that can itself be wrong, and the red-green rhythm surfaces it.
