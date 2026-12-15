# Performance tests (k6)

Load tests for the Docket API, written for [k6](https://k6.io). They are separate from the Jest/Vitest/Playwright
suites because they need a running server and they measure latency and error rate under concurrency, not behaviour.

Results of the run on 2026-12-15 are in [`results/`](results/) and written up in [`../docs/PERFORMANCE.md`](../docs/PERFORMANCE.md).

## Install k6

k6 is a single binary; it is **not** an npm dependency.

```powershell
winget install k6.k6            # Windows
# or: choco install k6
# or download the zip: https://github.com/grafana/k6/releases
```

Check it: `k6 version`.

## Scripts

| Script | What it does | Writes to the database? |
|---|---|---|
| `k6-read.js` | logs in once, then each virtual user opens the docket, a project, a task's comments, the inbox and the report | no |
| `k6-write.js` | creates a task and deletes it again (manager only) | yes, but every iteration removes what it created |

## Run

```powershell
# smoke: 1 user for 30 s against the live deployment
k6 run perf/k6-read.js

# load: ramp to 10 users, hold for 1 minute
k6 run -e SCENARIO=load perf/k6-read.js

# stress: 25 users, then 50
k6 run -e SCENARIO=stress perf/k6-read.js

# write path: 3 users for 20 s (creates and deletes tasks)
k6 run perf/k6-write.js

# against a local backend instead of production
k6 run -e BASE_URL=http://localhost:5000 perf/k6-read.js
```

Useful flags: `--summary-export` is not used; redirect the output to keep a log
(`k6 run perf/k6-read.js *> perf/results/run.txt`), `--quiet` hides the progress bar.

## Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `BASE_URL` | `https://docket-lac.vercel.app` | API under test |
| `SCENARIO` | `smoke` | `smoke`, `load` or `stress` (read script only) |
| `EMAIL` / `PASSWORD` | `manager@example.com` / `password123` | demo manager account |
| `VUS` | `3` | virtual users (write script only) |
| `DURATION` | `20s` | test length (write script only) |

## Thresholds

The run fails (exit code 99) when a threshold is crossed:

- `http_req_failed < 1 %` — error rate
- `http_req_duration p(95) < 2000 ms`, `p(99) < 4000 ms` — includes Vercel cold starts
- `read_failures < 1 %` — the same error check, per read flow
- write script: `create_task_duration p(95) < 2500 ms`, `delete_task_duration p(95) < 2500 ms`

## Notes

- The read script is safe to point at production: it only calls `GET`.
- The write script writes to whatever `BASE_URL` points at. Each iteration deletes its own task, but creating a task
  also creates an "assigned" notification for the assignee, and those are not deleted.
- Free-tier hosting (Vercel Hobby + Atlas M0) is shared and has cold starts. These numbers describe a demo deployment,
  not a capacity plan.
