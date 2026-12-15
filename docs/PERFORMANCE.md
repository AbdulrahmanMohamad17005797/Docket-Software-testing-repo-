# Performance / load test results

Run on **2026-12-15** against the live deployment.

| Item | Value |
|---|---|
| Target | https://docket-lac.vercel.app |
| Hosting | Vercel Hobby, Express function in `fra1` (Frankfurt) |
| Database | MongoDB Atlas M0 (free, shared) |
| Tool | k6 v2.4.0 (Windows, single machine, client in Egypt) |
| Scripts | [`perf/k6-read.js`](../perf/k6-read.js), [`perf/k6-write.js`](../perf/k6-write.js) |
| Raw summaries | [`perf/results/`](../perf/results/) |

The read script logs in once in `setup()`, then every virtual user repeats the reads a real person makes: the docket
(`GET /api/projects`), a project's tasks, one task's comments, the inbox, and the manager report. It never writes.
The write script creates a task and deletes it again.

## Results

### Smoke — 1 user, 30 s (warm)

| Metric | Value |
|---|---|
| Requests | 68 |
| Error rate | **0.00 %** |
| Average | 152.83 ms |
| Median | 143.12 ms |
| p90 | 196.33 ms |
| **p95** | **224.85 ms** |
| p99 | 289.31 ms |
| Max | 295.61 ms |

All thresholds passed. Saved as [`perf/results/2026-12-15-smoke-warm.txt`](../perf/results/2026-12-15-smoke-warm.txt).

### Load — 10 users, 1 m 45 s

| Metric | Value |
|---|---|
| Requests | 1 903 (17.76 req/s) |
| Iterations | 380 |
| Error rate | **0.00 %** |
| Average | 135.49 ms |
| Median | 130.94 ms |
| p90 | 159.72 ms |
| **p95** | **174.45 ms** |
| p99 | 225.81 ms |
| Max | 348.34 ms |

All thresholds passed, and latency did **not** grow compared with the 1-user smoke run. Saved as
[`perf/results/2026-12-15-load.txt`](../perf/results/2026-12-15-load.txt).

### Write path — 1 user, 20 s

| Metric | Create (`POST /api/tasks`) | Delete (`DELETE /api/tasks/:id`) |
|---|---|---|
| Requests | 15 | 15 |
| Average | 169.07 ms | 179.32 ms |
| p95 | 210.36 ms | 267.57 ms |
| Max | 260.19 ms | 287.75 ms |

0 % errors; every created task was deleted in the same iteration. Saved as
[`perf/results/2026-12-15-write.txt`](../perf/results/2026-12-15-write.txt).

### Cold start — first run after the function went idle

| Metric | Value |
|---|---|
| Requests | 23 |
| Error rate | 0.00 % |
| Average | 1.72 s |
| p95 | **3.60 s** |
| p99 | 4.03 s |
| Max | 4.14 s |

The same 30-second smoke test, run before the function and the Atlas connection were warm, **crossed the 2 s
threshold**: the first requests pay for a Vercel cold start plus opening the MongoDB connection. Saved as
[`perf/results/2026-12-15-smoke-cold.txt`](../perf/results/2026-12-15-smoke-cold.txt).

This is the trade-off of serverless hosting: warm requests are ~150 ms, the first request after an idle period is
seconds. The app connects to MongoDB eagerly at module load (`backend/src/vercel-app.js`) to shorten this window, but
a cold container still cannot answer before the connection is open.

### One run with changing data

An earlier load run reported 11.47 % errors. All of them were `404` on `GET /api/tasks/:id/comments`, while the other
four endpoints were 100 % successful: the task list captured in `setup()` no longer matched the database when the
virtual users ran (tasks were removed while the test was running). The response times in that run were normal
(p95 174.14 ms). Re-running against a stable data set gave 0 % errors. Saved for completeness as
[`perf/results/2026-12-15-load-dirty-data.txt`](../perf/results/2026-12-15-load-dirty-data.txt).

## What this says about the non-functional requirements

| Requirement | Evidence |
|---|---|
| **NFR3** — a task with 100 comments loads in under 2 s | The k6 read flow measured the comments endpoint at ~150 ms warm. The 100-comment case itself is asserted by the Jest test `backend/tests/comments.test.js:41` (in-process, in-memory repository). The k6 run does not create 100 comments on the live database. |
| **NFR2** — one request per status change | Functional, covered by `changeStatus.test.js` and `us2-status`; not a latency requirement. |
| **NFR4** — notification stored within 1 minute | Functional, covered by `notifications.test.js`; not exercised by k6. |
| **NFR5** — 70 % coverage | Enforced by `jest --coverage` (`backend/package.json`), unrelated to load. |

## Limitations

- One load generator on a home connection, not a distributed test; the client's own bandwidth and latency are part of
  every number.
- Free-tier infrastructure (Vercel Hobby, Atlas M0) is shared; results vary with the platform's current load.
- The test covers the JSON API, not the React app. Front-end rendering and bundle size were not measured.
- `workers: 1` in Playwright and 10 virtual users here are far below any real capacity limit; this is a smoke/load
  check, not a stress or soak test. The `stress` scenario (25 → 50 users) exists but was not run for this report.

## Reproduce

```powershell
winget install k6.k6

k6 run perf/k6-read.js                                    # smoke, live
k6 run -e SCENARIO=load perf/k6-read.js                   # 10 users
k6 run -e VUS=1 -e DURATION=20s perf/k6-write.js          # create + delete

# local backend instead of production
k6 run -e BASE_URL=http://localhost:5000 perf/k6-read.js
```

k6 exits with code 99 when a threshold is crossed, so the same command can be used in CI once a staging URL exists.
