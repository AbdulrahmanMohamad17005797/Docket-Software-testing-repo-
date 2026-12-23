# Docket — Task and Project Management System (Milestone 3, final delivery)

Software Construction and Testing, Winter 2026 · Dr. Ahmed Maghawry · TA: Nadeen Serag
Team: Kirolous Bassem · Hassan Azzazy · Abdulrahman Hosny · Mahmoud Mohamed Sayed · Zeyad Mahmoud · Omar Osama

The accepted Milestone 2 backend (`backend/`) with the React front end (`frontend/`), which is the Presentation
layer of the Layered architecture in our Milestone 1 document (`docs/`). The front end is branded **Docket**
(the name is one line in `frontend/src/brand.js`). Its design direction is explained in `frontend/DESIGN.md`.
Before the final delivery the system was evolved into **Docket v2** — an additive backend and UI pass adding seven
features (activity timeline, command palette, undo, dependencies, workload, share links, focus mode) plus a
design-system refinement and a richer demo seed. The build log and contracts are in `docs/V2.md`.

```
React (Presentation)  ->  Express routes + role check (API)  ->  Services (Business logic)  ->  Repositories  ->  MongoDB
```

## Run it

Requires Node 20+ and a MongoDB server (local, or an Atlas connection string).

```bash
# 1) backend  (terminal 1)
cd backend
npm install
cp .env.example .env          # set MONGO_URI; keep RECURRENCE_CRON=* * * * * to see FR5 during a demo
npm run seed                  # demo users, one project, 16 realistic tasks with history, dependencies and comments (drop the database first to re-seed)
npm start                     # API on http://localhost:5000

# 2) frontend  (terminal 2)
cd frontend
npm install
npm run dev                   # UI on http://localhost:5173  (it proxies /api to the backend)
```

| Role | Email | Password |
|---|---|---|
| Manager | `manager@example.com` | `password123` |
| Member | `alice@example.com` | `password123` |
| Member | `bob@example.com` | `password123` |

On the login screen, buttons fill in these demo accounts (shown in development, or when `VITE_DEMO_ACCOUNTS=true`).

### Demo (≈ 3 minutes)
1. Manager → **Docket**. Late work is at the top. Add a task in the one-line form (title, member, due date, priority) and press **Enter** (US1). Submit it empty or with a past date: the message appears next to the field that caused it.
2. Alice → her docket starts on **Mine**. The **Inbox** tab shows an unread count (US4). Open the notification → the task opens beside the list. Press **Start**, then **Finish**: one click each (US2). Add a comment in the task panel (US3). Press **Undo** in the toast to reopen the task (v2).
3. Manager → **Inbox** shows Alice's change (US4). Open a task and change **Repeat** (US5). **Report** shows the stage ring and counts, finished-this-week columns, the overdue list and workload per person (US6); **Workload** (managers) is the v2 per-member ledger (v2).
4. Manager → open a task → **Edit details**: rename it, reassign it to Bob and make it **High** → **Save changes** (US7). Bob's **Inbox** gets one notification; Alice gets none.
5. Sign in as Alice or Bob: no add-task form, no **Report**/**Workload** tabs, no **Share**, **Repeat** or **Delete** (NFR1). Narrow the window to 360 px: navigation moves to the bottom (NFR6).
6. v2 tour: press **Ctrl/⌘+K** for the command palette over views, actions and tasks. Open a task to see its **activity timeline**; as manager add a **blocker** under Dependencies and watch the blocked badge, history entry and Undo toast. **Share** creates a 7-day read-only link and opens a public `/s/:token` page; revoking it turns that page away. Press **`f`** for focus mode, **Esc** to leave.

Keyboard: `/` search · `n` new task (managers) · **Ctrl/⌘+K** command palette · `f` focus mode · `Esc` closes the task panel/dialog or exits focus mode · first `Tab` is a "Skip to content" link.

## What was built (and what was deliberately not)

Every control calls a real backend endpoint. Milestone 3 added **US7 / FR7: the manager edits a task's title, description,
due date and priority, or reassigns it** (built test-first, see `docs/TDD.md`). Docket v2 then added seven features,
also backend-first and test-first (see `docs/V2.md`):

- **Activity timeline** — the task panel lists every change to a task (assigned, stage moves, reopen, dependency changes,
  comments) oldest first, from `GET /api/tasks/:id/activity`.
- **Command palette** — Ctrl/⌘+K (or the masthead button) opens a keyboard-first search over views, manager actions and
  the project's tasks; Arrow/Home/End/Enter and Escape work without a mouse.
- **Undo** — one toast at a time with an optional Undo: finishing a task reopens it (`POST /api/tasks/:id/reopen`),
  dependency edits restore the previous `blockedBy` list, repeat changes restore the previous recurrence. Errors are
  announced as alerts.
- **Dependencies** — managers choose blockers in the task panel (`PUT /api/tasks/:id/dependencies`); the server rejects
  cycles, cross-project ids and self references, shows a blocked badge, refuses to start a blocked task, and cleans up
  dependents on delete.
- **Workload** — a manager-only tab backed by `GET /api/projects/:id/workload`: open, late, done and due-soon counts per
  member with proportional stage bars. The report gains a stage ring and 7-day completion columns.
- **Share links** — managers create a 7-day read-only link shown once, copy it and revoke it; tokens are stored hashed and
  the public `/s/:token` page has no login or controls.
- **Focus mode** — `f`, the masthead button or the palette hides the page chrome and quick-add/filter bar and shows a quiet
  strip with the project name; `Esc` leaves.
- **Design system — Night Dispatch** — the whole interface is a flat soot/bone register with one highlighter-lime signal,
  hairline rules, mono indices, Bricolage Grotesque / Instrument Sans / JetBrains Mono, a left index rail on desktop
  and bottom index on phones, and **Project Pulse**, a deterministic one-beat-per-task pressure strip in the project
  header; see `frontend/DESIGN.md`.

The normal stage action stays one-way (`To Do → In Progress → Done`); going back from Done is the explicit **Reopen task**
action for the assignee or project manager (also offered as **Undo** after finishing). Creating projects is still not
offered because the API does not support it. Search, filters and grouping run on the tasks already loaded for the project.

| View | Purpose |
|---|---|
| **Docket** | Tasks grouped by urgency (Overdue, Today, Next 7 days, Later, Done) or by stage or person; filters for person/scope, stage, priority and text; blocked badges; one-line quick add for managers |
| **Board** | The same tasks as three stage lanes (a horizontal strip on phones) |
| **Inbox** | Notifications with an unread marker; opening one marks it read and opens its task |
| **Report** (managers) | Stage ring and counts summed to a total, finished-this-week columns, overdue list, workload per person (FR6) |
| **Workload** (managers) | v2 per-member ledger of open, late, done and due-soon work with proportional stage bars |
| **Task panel** | Stage action and reopen; details; **Edit details** / reassign, repeat setting, blockers and delete (managers); comments; activity timeline |
| **Masthead** | View tabs, **Ctrl/⌘+K** palette, **Focus** mode, **Share** (managers) and log out |

## Tests (four levels plus accessibility and a k6 load test, test-first for Milestone 3 and v2)

| Level | Where | Command | What it checks |
|---|---|---|---|
| Backend unit + API | `backend/tests` (34 suites, 243 tests) | `cd backend && npm run test:coverage` | services, domain rules, patterns, HTTP API, v2 activity/dependencies/workload/share/reopen/seed; fails below 70 % coverage (NFR5) |
| Front-end unit / component / integration | `frontend/src/**/*.test.*` (26 files, 215 tests) | `cd frontend && npm test` | domain logic (grouping, filters, dates, palette, share, Project Pulse), every component, and the whole workspace against a mocked API |
| End-to-end (real browser) | `frontend/e2e` (17 spec files, 46 tests) | `cd frontend && npx playwright install && npm run test:e2e` | the whole stack through the UI per user story, v2 palette/undo/focus/dependencies/activity/workload/share, keyboard use, errors and 360 px |
| Accessibility scan | `frontend/e2e/a11y.spec.js` | included in `npm run test:e2e` | automated WCAG 2.1 A/AA scan (axe) of login, docket, task panel, delete dialog, board, inbox, report, workload, command palette, share dialog, focus mode, public share page and the phone layout |
| Performance / load (k6) | `perf/` (2 k6 scripts; saved runs in `perf/results/`) | `k6 run perf/k6-read.js` (see `perf/README.md`) | read and write latency under concurrency on the live deployment: p95 174 ms at 10 users, 0 % errors; cold start p95 3.6 s (`docs/PERFORMANCE.md`) |

End-to-end tests need a **freshly seeded** system running (backend on :5000, `npm run dev` on :5173). They run on Chrome,
Firefox and Edge (NFR6). `npx playwright install` downloads Chromium and Firefox; the Edge project needs Microsoft Edge
installed (`npx playwright install msedge`). Use `npx playwright test --project=chromium --project=firefox` to skip Edge, or `--project=chromium` for one browser. Tests that create data use unique
titles, so they can be repeated. CI (`.github/workflows/ci.yml`) runs the backend and front-end tests and the build on every push.
The v2 suite passed **46/46** on Chromium, Firefox and Edge against a freshly seeded local stack, and **46/46** on Chromium
against the production build served by the backend at `http://localhost:5000` (`E2E_BASE_URL=http://localhost:5000`).

Performance tests use [k6](https://k6.io) and run against a deployed (or local) API: `k6 run perf/k6-read.js` (smoke, 1 user),
`k6 run -e SCENARIO=load perf/k6-read.js` (10 users) and `k6 run perf/k6-write.js` (create + delete a task). k6 is a single
binary, not an npm dependency — install it with `winget install k6.k6`. Results are in `perf/results/` and written up in
`docs/PERFORMANCE.md`.

### Traceability: user story → requirement → tests

| User story | Requirement | Backend tests | Front-end unit tests | End-to-end test |
|---|---|---|---|---|
| US1 manager assigns tasks | FR1 | `createTask`, `domain/taskValidation`, `taskQueries` | `QuickAdd`, `errors` | `us1-create-task` |
| US2 member updates status | FR2, NFR2 | `changeStatus`, `domain/statusRules` | `TaskRow`, `Docket`, `Workspace` | `us2-status` (one click per step), `keyboard` |
| US3 members comment | FR3, NFR3 | `comments` (incl. 100 comments < 2 s) | `TaskSheet` | `us3-comments` |
| US4 member is notified | FR4, NFR4 | `notifications`, `eventBus`, `domain/notificationFactory` | `InboxView`, `Masthead`, `Workspace` | `us4-notifications` |
| US5 recurring tasks | FR5, NFR5 | `recurrence`, `domain/recurrence` | `TaskSheet`, `QuickAdd` | `us5-recurrence` |
| US6 progress report | FR6 | `report`, `domain/report` | `ReportView`, `dates`, `taskView` | `us6-report` |
| US7 manager edits / reassigns | FR7, NFR1 | `editTask`, `domain/taskEdit` | `TaskEditForm`, `TaskSheet`, `client` | `us7-edit-task` |
| v2 dependencies + hard block | — | `dependencies`, `domain/dependencies` | `DependencyEditor`, `TaskSheet`, `TaskRow` | `v2-task-sheet` |
| v2 activity timeline + reopen | — | `activity`, `reopen`, `domain/activityFactory` | `ActivityTimeline`, `TaskSheet` | `v2-task-sheet`, `v2-palette-undo-focus` |
| v2 workload + report charts | — | `workload`, `domain/workload` | `WorkloadView`, `ReportView`, `StackedBar`, `CompletionBars` | `v2-workload-report` |
| v2 share links | — | `shareToken`, `shareLinks`, `domain/shareLinks` | `ShareDialog`, `SharedProjectPage`, `domain/share` | `v2-share` |
| v2 palette, undo, focus mode | — | `reopen`, `dependencies` (undo) | `CommandPalette`, `domain/commands`, `Toast`, `Workspace`, `Masthead` | `v2-palette-undo-focus` |
| Security | NFR1 | `security`, `createTask`, `deleteTask`, `editTask`, `api` | `Masthead`, `Workspace`, `TaskSheet` | `nfr1-security`, `task-admin` |
| Compatibility | NFR6 | — | — | `nfr6-responsive` (360 px, every browser project), `a11y` |
| Deployment (bonus) | — | `serveFrontend` | — | whole suite against the production build (`docs/tdd-log/14-…` and v2 run at :5000) |
| Error handling | — | `errors` | `client`, `LoginPage`, `Docket`, forms | `error-handling` |

Techniques used: unit tests of pure functions, component tests with a mocked API, an integration test of the whole
workspace, API tests over HTTP, black-box end-to-end tests, boundary values (due today vs. yesterday), equivalence classes
(`test.each` for invalid input), negative tests for every rejection, side-effect checks (a rejected delete leaves the
task), fakes / mocks / spies, isolated tests with a controllable clock, mutation checks (deliberately breaking the code to
confirm a test fails), automated accessibility scanning, and a coverage threshold enforced in CI.

### Test-driven development (TDD)
US7, the deployment and every v2 slice were built in **red → green → refactor** cycles, one Git commit per step
(`git log --reverse --oneline`). `docs/TDD.md` lists the Milestone 3 cycles with their commits; `docs/V2.md` does the
same for the backend-first v2 slices (contracts, tests written first, results). The raw test output of every Milestone 3
step is in `docs/tdd-log/`.

## Design patterns (at least two required)

| Pattern | Where | Why it fits |
|---|---|---|
| **Observer** | `backend/src/services/TaskEventBus.js`; `NotificationService` subscribes | Creating or moving a task must trigger notifications without `TaskService` knowing who listens; a new reaction is a new subscriber (open/closed). |
| **Singleton** | `backend/src/repositories/mongo/Database.js` | One shared MongoDB connection for the whole process. |
| **Factory** | `backend/src/domain/notificationFactory.js` | One place decides the shape and wording of each notification type. |
| **Strategy** | `backend/src/domain/recurrence.js` | Daily and weekly recurrence are interchangeable strategies; adding "monthly" means adding a class. |
| **Facade** | `frontend/src/api/client.js` | Components call `api.createTask(...)` and never deal with fetch, headers, tokens or error formats. |

The Repository pattern and dependency injection from one composition root (`backend/src/container.js`) support SOLID
throughout the backend.

## Front-end structure (separation of concerns)

- `api/` — the Facade: URLs, token header, JSON, error translation (`ApiError`).
- `domain/` — pure functions with no React: stages, dates and the overdue rule, grouping, filtering, workload, error-to-field mapping, palette matching (`commands.js`), share URLs (`share.js`). All unit-tested.
- `hooks/` — data loading and background refresh (`useProjectTasks`, `useNotifications`), shortcuts, polling.
- `pages/` — `Workspace` (owns project, view, filters, open task, palette, toast and focus mode, so opening or closing a task never resets what the user was looking at), `LoginPage` and the public `SharedProjectPage` (`/s/:token`).
- `components/` — one job each: `Masthead`, `QuickAdd`, `FilterBar`, `Docket`, `TaskRow`, `BoardView`, `TaskSheet`, `InboxView`, `ReportView`, `WorkloadView`, `CommandPalette`, `DependencyEditor`, `ActivityTimeline`, `ShareDialog`.
- `components/ui/` — shared primitives: icon set, stage glyph, priority mark, dialog, toast, messages, skeleton, `StackedBar`, `CompletionBars`.
- `styles/` — design tokens (colour, type, spacing, motion) and the CSS built on them (`layout.css`, `components.css`, `features.css`).

The back end owns every validation rule (single source of truth); the forms show its message next to the field it is about.
Manager-only controls are not shown to members, and the API enforces the rule again with 403 (NFR1).

## Error handling and states

| Situation | What happens |
|---|---|
| Validation or rule violation (400/403/404) | The server's message appears next to the field it concerns, the field is marked invalid and focused |
| Wrong password | Message on the login screen, both fields marked |
| Expired or invalid session (401) | Back to the login screen with "Your session expired" |
| Server unreachable | "Cannot reach the server…" with **Try again** |
| Unexpected rendering error | `ErrorBoundary` shows a "Something went wrong" page with a reload button |
| Loading | Skeleton rows; buttons ignore repeat clicks while a request runs |
| Empty | Each empty list says what is empty and offers the next action (for example "Add the first task") |
| Destructive action | Deleting asks first in a modal dialog whose safe choice is focused |
| v2 undo / share errors | A failed undo becomes an error toast; a failed copy keeps the share URL visible so it can be copied by hand; expired, revoked or unknown share links show one friendly public message |

## Accessibility

Checked and automated: every control has an accessible name, visible focus ring, keyboard access and a skip link; status and
lateness are never colour-only (glyph + word); the board, filters, command palette, share dialog, task sheet and focus mode
work from the keyboard; the palette is a modal `<dialog>` with combobox/listbox semantics; focus returns to the originating
task when the panel closes; motion respects `prefers-reduced-motion`; text contrast is at least 5.2 : 1 (control outlines
3.2 : 1); an axe scan reports no WCAG 2.1 A/AA violations on the screens listed above, including the v2 workload, palette,
share dialog, focus mode and public share page.
Not automated: screen-reader wording was reviewed by reading the accessibility tree and component tests, not by listening with
a screen reader, and the contrast figures were computed from the palette, not measured on a calibrated display.

## Changes since Milestone 2
| Change | Why |
|---|---|
| React front end (`frontend/`) integrated with the Milestone 2 API | Presentation layer of the Milestone 1 architecture |
| **US7 / FR7 edit and reassign** (backend, API, UI, tests at every level) | Feature added for the final delivery, built with TDD |
| CI runs `npm run test:coverage` instead of `npm test` | `npm test` never checked the 70 % threshold, so NFR5 was not really enforced |
| Leftover team notes (`// ← … un-comments (Phase 1)`) removed; duplicate PDF and an unused nested workflow deleted | Clean code |
| One-service production build, `Dockerfile`, `render.yaml`, `DEPLOY.md` | Bonus: deployment |
| **Docket v2** — activity timeline, command palette, undo, dependencies, workload, share links, focus mode, design-system v2 and richer seed | Seven additive features with backend-first TDD, end-to-end coverage on three browsers and a design pass (`docs/V2.md`) |
| Git history from Milestone 3 on | Evidence for TDD |

## Deployment (bonus)
**Live: <https://docket-lac.vercel.app>** (free Vercel Hobby plan + free MongoDB Atlas M0). The repository includes a
serverless entry point (`index.js`, `backend/src/vercel-app.js`) and `vercel.json` (including the `/s/:token` rewrite for
public share links); the backend still serves the built React app in local, Docker and Render production. `DEPLOY.md`
gives the exact Vercel steps, environment variables and the seeding command, plus the Render blueprint (`render.yaml`)
and a `Dockerfile` for any other host. For the v2 demo, re-seed the database so the workload, completion charts, activity
timeline and dependency badges have data.

## Configuration for a deployed build

| Where | Variable | Purpose |
|---|---|---|
| `backend/.env` | `MONGO_URI`, `JWT_SECRET`, `PORT`, `RECURRENCE_CRON` | database, token signing, port, recurring-task schedule |
| `backend/.env` | `FRONTEND_DIST` | optional: folder of the built front end to serve (default `../frontend/dist`, used when it exists) |
| Vercel (Production) | `MONGO_URI`, `JWT_SECRET`, `CRON_SECRET`, `VITE_DEMO_ACCOUNTS` | Atlas connection, token signing, Vercel Cron authentication, demo-account buttons |
| `frontend/.env` | `VITE_API_URL` | public address of the API, e.g. `https://api.example.com/api` (empty in development) |
| `frontend/.env` | `VITE_DEMO_ACCOUNTS` | `true` shows the demo-account buttons on the login screen |
