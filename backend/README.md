# Task and Project Management System — Backend (Milestone 2, extended additively in v2)

Software Construction and Testing, Winter 2026 · Dr. Ahmed Maghawry · TA: Nadeen Serag
Team: Kirolous Bassem · Hassan Azzazy · Abdulrahman Hosny · Mahmoud Mohamed Sayed · Zeyad Mahmoud · Omar Osama

A layered Express + MongoDB REST API. Managers create projects' tasks and assign them; members move tasks
through To Do → In Progress → Done, comment, and get notified; tasks can repeat daily or weekly; managers see
a progress report. The React frontend is in `../frontend`. Docket v2 extends the accepted Milestone 2 API with
additive endpoints for reopen, dependencies, activity, workload and share links (see the API table below and
`../docs/V2.md`); every earlier contract is unchanged.

## Run it

Needs Node.js 20+ and MongoDB (local, or a MongoDB Atlas connection string).

```bash
npm install
cp .env.example .env          # Windows: copy .env.example .env
npm run seed                  # demo users, one project, 16 realistic tasks with history (run once)
npm start                     # API on http://localhost:5000/api
npm test                      # all automated tests
npm run test:coverage         # tests + coverage report (fails below 70%, NFR5)
```

Demo accounts (password `password123`): `manager@example.com` (Mona, manager), `alice@example.com` and
`bob@example.com` (members). Import `postman/Task-Management-M2.postman_collection.json` into Postman and run
the folders in order (0 → 7).

## Architecture (Milestone 1, Figure 1 — layered)

| Layer | Folder | Rule |
|---|---|---|
| API | `src/api` (routes, `authenticate`, `requireRole`, `errorHandler`) | Only translates HTTP ↔ service calls |
| Business logic | `src/services` + `src/domain` | All rules; no Express, no Mongoose |
| Data access | `src/repositories/mongo` (Repository pattern, one `Database` connection) | Only place that talks to MongoDB |
| Database | MongoDB (Mongoose models in `models.js`) | |

`src/container.js` creates every object and passes the repositories into the services (dependency inversion).
The tests use the same wiring with in-memory repositories (`tests/support`).

## API

| Method | Path | Who | Feature |
|---|---|---|---|
| GET | `/api/health` | anyone | server check |
| POST | `/api/auth/login` | anyone | login → token |
| GET | `/api/projects` | logged in | my projects |
| GET | `/api/projects/:id/tasks` | project members | task list |
| POST | `/api/tasks` | manager | FR1 create and assign |
| DELETE | `/api/tasks/:id` | manager | delete a task |
| PATCH | `/api/tasks/:id` | manager | FR7 edit details / reassign (Milestone 3) |
| PATCH | `/api/tasks/:id/status` | assignee | FR2 next status (one way; sets `completedAt`) |
| POST | `/api/tasks/:id/reopen` | assignee or project manager | v2 reopen a Done task (back to In Progress, clears `completedAt`) |
| PUT | `/api/tasks/:id/dependencies` | manager | v2 set `blockedBy` (same project, no cycles; blocked tasks cannot start) |
| GET | `/api/projects/:id/workload` | manager | v2 per-member workload ledger (open, late, done, due soon) |
| GET | `/api/tasks/:id/activity` | project members | v2 activity timeline for one task (oldest first) |
| POST / GET | `/api/projects/:id/shares` | manager | v2 create (returns raw token once) / list share links |
| DELETE | `/api/shares/:id` | manager | v2 revoke a share link |
| GET | `/api/share/:token` | anyone (public) | v2 read-only project snapshot for an active share link |
| GET / POST | `/api/tasks/:id/comments` | project members | FR3 comments |
| GET | `/api/notifications` | logged in | FR4 my notifications |
| PATCH | `/api/notifications/:id/read` | owner | FR4 mark as read |
| PATCH | `/api/tasks/:id/recurrence` | manager | FR5 repeat daily/weekly |
| GET | `/api/projects/:id/report` | manager | FR6 progress report |

Errors always come back as `{ "error": "message" }` with 400, 401, 403 or 404.

## Requirements → code → tests

| Owner | Requirement | Code | Tests |
|---|---|---|---|
| Abdulrahman Hosny | FR1, NFR1 | `TaskService.create`, `domain/taskValidation.js`, `requireRole.js` | `createTask.test.js`, `domain/taskValidation.test.js`, `security.test.js` |
| Hassan Azzazy | FR2, NFR2 | `TaskService.changeStatus`, `domain/statusRules.js` | `changeStatus.test.js`, `domain/statusRules.test.js`, `api.test.js` |
| Mahmoud Mohamed Sayed | FR3, NFR3 | `CommentService`, `repositories/mongo/*`, `Database.js` | `comments.test.js`, `database.test.js` |
| Kirolous Bassem | FR4, NFR4 | `NotificationService`, `TaskEventBus`, `domain/notificationFactory.js`, `container.js` | `notifications.test.js`, `eventBus.test.js`, `domain/notificationFactory.test.js` |
| Zeyad Mahmoud | FR5, NFR5 | `RecurrenceService`, `domain/recurrence.js`, `RecurrenceScheduler`, CI | `recurrence.test.js`, `domain/recurrence.test.js` |
| Omar Osama | FR6, NFR6 | `ReportService`, `domain/report.js`, `domain/projectAccess.js` | `report.test.js`, `domain/report.test.js`, `taskQueries.test.js` |
| Milestone 3 (TDD, see `../docs/TDD.md`) | FR7, NFR1 | `TaskService.update`, `domain/taskValidation.js` (`validateTaskChanges`) | `editTask.test.js`, `domain/taskEdit.test.js` |

NFR6 (browsers and 360 px screens) belongs to the frontend; see `../frontend/e2e/nfr6-responsive.spec.js`.

## Course concepts in the code

- **Imperative:** `RecurrenceService.createDueCopies` (ordered loop), `TaskEventBus.publish`.
- **Declarative:** rule table in `domain/statusRules.js`, `domain/report.js` (`reduce`/`filter`), Mongoose queries.
- **Pure functions + immutability:** `domain/report.js`, `domain/dates.js`, `Object.freeze` in `domain/constants.js`.
- **Higher-order functions:** `asyncHandler`, `requireRole`, `pipe`.
- **Composition:** `pipe(trimText, applyDefaults, parseDueDate)` in `domain/taskValidation.js`.
- **Recursion:** `nextDueDateOnOrAfter` in `domain/recurrence.js`.
- **Currying / partial application:** `isOverdueAt(now)(task)`, `requireRole(role)`, `requireManager`.
- **Pattern matching:** `MESSAGE_BUILDERS` in `domain/notificationFactory.js`.
- **Clean code:** guard clauses / fail fast, one object instead of many arguments, DRY helpers, named constants,
  and a **requires / effects / modifies** specification above every public function.
- **Design patterns:** Observer (`TaskEventBus`), Strategy (`domain/recurrence.js`), Factory
  (`domain/notificationFactory.js`), Singleton (`Database.js`), Repository (`repositories/mongo`).
