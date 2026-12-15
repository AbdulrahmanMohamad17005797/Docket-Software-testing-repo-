# Docket — Task and Project Management System (Milestone 3, final delivery)

Software Construction and Testing, Winter 2026 · Dr. Ahmed Maghawry · TA: Nadeen Serag
Team: Kirolous Bassem · Hassan Azzazy · Abdulrahman Hosny · Mahmoud Mohamed Sayed · Zeyad Mahmoud · Omar Osama

The accepted Milestone 2 backend (`backend/`, unchanged) with the React front end (`frontend/`), which is the Presentation
layer of the Layered architecture in our Milestone 1 document (`docs/`). The front end is branded **Docket**
(the name is one line in `frontend/src/brand.js`). Its design direction is explained in `frontend/DESIGN.md`.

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
npm run seed                  # demo users, one project, a few tasks (drop the database first to re-seed)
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
2. Alice → her docket starts on **Mine**. The **Inbox** tab shows an unread count (US4). Open the notification → the task opens beside the list. Press **Start**, then **Finish**: one click each (US2). Add a comment in the task panel (US3).
3. Manager → **Inbox** shows Alice's change (US4). Open a task and change **Repeat** (US5). **Report** shows tasks per stage as a ledger, the overdue list and the workload per person (US6).
4. Manager → open a task → **Edit details**: rename it, reassign it to Bob and make it **High** → **Save changes** (US7). Bob's **Inbox** gets one notification; Alice gets none.
5. Sign in as Alice or Bob: no add-task form, no **Report** tab, no **Repeat** or **Delete** (NFR1). Narrow the window to 360 px: navigation moves to the bottom (NFR6).

Keyboard: `/` search · `n` new task (managers) · `Esc` closes the task panel and returns to where you were · first `Tab` is a "Skip to content" link.

## What was built (and what was deliberately not)

Every control calls a real backend endpoint. Milestone 3 added **US7 / FR7: the manager edits a task's title, description,
due date and priority, or reassigns it** (built test-first, see `docs/TDD.md`). The UI does **not** offer moving a task
backwards or creating projects, because those are not requirements of this system.
Search, filters, grouping and the per-person workload run on the tasks already loaded for the project.

| View | Purpose |
|---|---|
| **Docket** | Tasks grouped by urgency (Overdue, Today, Next 7 days, Later, Done) or by stage or person; filters for person/scope, stage, priority and text; one-line quick add for managers |
| **Board** | The same tasks as three stage lanes (a horizontal strip on phones) |
| **Inbox** | Notifications with an unread marker; opening one marks it read and opens its task |
| **Report** (managers) | Stage counts summed to a total, overdue list, workload per person |
| **Task panel** | Stage action for the assignee; details; **Edit details** / reassign, repeat setting and delete (managers); comments |

## Tests (four levels, test-first for Milestone 3, plus a k6 load test)

| Level | Where | Command | What it checks |
|---|---|---|---|
| Backend unit + API | `backend/tests` (23 suites, 152 tests) | `cd backend && npm run test:coverage` | services, domain rules, patterns, HTTP API; fails below 70 % coverage (NFR5) |
| Front-end unit / component / integration | `frontend/src/**/*.test.*` (15 files, 140 tests) | `cd frontend && npm test` | domain logic (grouping, filters, dates), every component, and the whole workspace against a mocked API |
| End-to-end (real browser) | `frontend/e2e` (13 spec files, 35 tests) | `cd frontend && npx playwright install && npm run test:e2e` | the whole stack through the UI, per user story, plus keyboard use, errors and 360 px |
| Accessibility scan | `frontend/e2e/a11y.spec.js` | included in `npm run test:e2e` | automated WCAG 2.1 A/AA scan (axe) of login, docket, task panel, delete dialog, board, inbox, report and the phone layout |
| Performance / load (k6) | `perf/` (2 k6 scripts; saved runs in `perf/results/`) | `k6 run perf/k6-read.js` (see `perf/README.md`) | read and write latency under concurrency on the live deployment: p95 174 ms at 10 users, 0 % errors; cold start p95 3.6 s (`docs/PERFORMANCE.md`) |

End-to-end tests need a **freshly seeded** system running (backend on :5000, `npm run dev` on :5173). They run on Chrome,
Firefox and Edge (NFR6). `npx playwright install` downloads Chromium and Firefox; the Edge project needs Microsoft Edge
installed (`npx playwright install msedge`). Use `npx playwright test --project=chromium --project=firefox` to skip Edge, or `--project=chromium` for one browser. Tests that create data use unique
titles, so they can be repeated. CI (`.github/workflows/ci.yml`) runs the backend and front-end tests and the build on every push.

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
| Security | NFR1 | `security`, `createTask`, `deleteTask`, `editTask`, `api` | `Masthead`, `Workspace`, `TaskSheet` | `nfr1-security`, `task-admin` |
| Compatibility | NFR6 | — | — | `nfr6-responsive` (360 px, every browser project), `a11y` |
| Deployment (bonus) | — | `serveFrontend` | — | whole suite against the production build (`docs/tdd-log/14-…`) |
| Error handling | — | `errors` | `client`, `LoginPage`, `Docket`, forms | `error-handling` |

Techniques used: unit tests of pure functions, component tests with a mocked API, an integration test of the whole
workspace, API tests over HTTP, black-box end-to-end tests, boundary values (due today vs. yesterday), equivalence classes
(`test.each` for invalid input), negative tests for every rejection, side-effect checks (a rejected delete leaves the
task), fakes / mocks / spies, isolated tests with a controllable clock, mutation checks (deliberately breaking the code to
confirm a test fails), automated accessibility scanning, and a coverage threshold enforced in CI.

### Test-driven development (TDD)
US7 and the deployment were built in **red → green → refactor** cycles, one Git commit per step
(`git log --reverse --oneline`). `docs/TDD.md` lists each cycle with its commit, what failed first, what made it pass and
what the refactor changed; the raw test output of every step is in `docs/tdd-log/`.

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
- `domain/` — pure functions with no React: stages, dates and the overdue rule, grouping, filtering, workload, error-to-field mapping. All unit-tested.
- `hooks/` — data loading and background refresh (`useProjectTasks`, `useNotifications`), shortcuts, polling.
- `pages/` — `Workspace` (owns project, view, filters and the open task, so opening or closing a task never resets what the user was looking at) and `LoginPage`.
- `components/` — one job each: `Masthead`, `QuickAdd`, `FilterBar`, `Docket`, `TaskRow`, `BoardView`, `TaskSheet`, `InboxView`, `ReportView`.
- `components/ui/` — shared primitives: icon set, stage glyph, priority mark, dialog, messages, skeleton.
- `styles/` — design tokens (colour, type, spacing, motion) and the CSS built on them.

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

## Accessibility

Checked and automated: every control has an accessible name, visible focus ring, keyboard access and a skip link; status and
lateness are never colour-only (glyph + word); the board, filters and dialog work from the keyboard; focus returns to the
originating task when the panel closes; motion respects `prefers-reduced-motion`; text contrast is at least 5.2 : 1 (control
outlines 3.2 : 1); an axe scan reports no WCAG 2.1 A/AA violations on the screens listed above.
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
| Git history from Milestone 3 on | Evidence for TDD |

## Deployment (bonus)
**Live: <https://docket-lac.vercel.app>** (free Vercel Hobby plan + free MongoDB Atlas M0). The repository includes a
serverless entry point (`index.js`, `backend/src/vercel-app.js`) and `vercel.json`; the backend still serves the built
React app in local, Docker and Render production. `DEPLOY.md` gives the exact Vercel steps, environment variables and
the seeding command, plus the Render blueprint (`render.yaml`) and a `Dockerfile` for any other host.

## Configuration for a deployed build

| Where | Variable | Purpose |
|---|---|---|
| `backend/.env` | `MONGO_URI`, `JWT_SECRET`, `PORT`, `RECURRENCE_CRON` | database, token signing, port, recurring-task schedule |
| `backend/.env` | `FRONTEND_DIST` | optional: folder of the built front end to serve (default `../frontend/dist`, used when it exists) |
| Vercel (Production) | `MONGO_URI`, `JWT_SECRET`, `CRON_SECRET`, `VITE_DEMO_ACCOUNTS` | Atlas connection, token signing, Vercel Cron authentication, demo-account buttons |
| `frontend/.env` | `VITE_API_URL` | public address of the API, e.g. `https://api.example.com/api` (empty in development) |
| `frontend/.env` | `VITE_DEMO_ACCOUNTS` | `true` shows the demo-account buttons on the login screen |
