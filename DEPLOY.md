# Deploying Docket (bonus)

The whole system runs as **one web service**: the Express backend answers `/api/...` and also serves the built React app,
so there is one address and no CORS set-up. The database is a free MongoDB Atlas cluster. Total cost: free.

Tested before v2 delivery: the production build served by the backend passed the full end-to-end suite (**46/46** on
Chromium; the same suite also passed 46/46 on Firefox and Edge against the Vite dev server) from a single address. The
earlier Milestone 3 delivery passed 35/35 (`docs/tdd-log/14-e2e-production-mode.txt`).

## Live deployment on Vercel (free)

**https://docket-lac.vercel.app** — manager `manager@example.com` / `password123` (demo buttons are shown on the login page).
Live now: **Docket v2** with the v2 seed (Website Launch, 16 tasks, dependencies, history, comments, notifications).

Vercel cannot run a long-lived `node src/server.js`, so the deployment uses the serverless entry point instead:

| File | Job |
|---|---|
| `index.js` | Vercel's Express entry point; exports the same app the local server uses |
| `backend/src/vercel-app.js` | Reuses one MongoDB connection across warm invocations; exposes `GET /api/cron/recurrence` for Vercel Cron |
| `vercel.json` | Express framework preset, `fra1` region, daily cron at 00:05, `/` → `/index.html`, `/s/:token` rewrite for public share links |
| `scripts/prepare-public.js` | Copies `frontend/dist` to `public/` after the Vite build (Vercel serves static files from `public/`) |

Environment variables (Vercel → Project → Settings → Environment Variables, Production):

| Variable | Value |
|---|---|
| `MONGO_URI` | the Atlas connection string (`.../docket?retryWrites=true&w=majority`) |
| `JWT_SECRET` | a long random string |
| `CRON_SECRET` | a long random string; Vercel sends it as `Authorization: Bearer …` to the cron route |
| `VITE_DEMO_ACCOUNTS` | `true` (shows the demo-account buttons in the production build) |

Deploy or update:

```powershell
# PowerShell (must match VITE_DEMO_ACCOUNTS in Vercel Production so asset hashes match the remote build):
$env:VITE_DEMO_ACCOUNTS="true"; npm run build
# macOS / Linux:
# VITE_DEMO_ACCOUNTS=true npm run build

vercel link --yes --project docket
vercel deploy --prod --yes
```

`npm run build` creates `frontend/dist` and copies it to `public/` (which is uploaded by the CLI and tracked in git).
Set `VITE_DEMO_ACCOUNTS=true` for this local build: the Vercel Production build runs with that variable, and if the
uploaded `public/index.html` references a different `index-*.js` hash than the remote build produces, `vercel build`
fails with ENOENT for the old asset file name.

Seed the database once (from the project folder; the machine's IP must be allowed in Atlas Network Access). The v2 seed
creates 16 realistic tasks with history, dependencies and comments; if the database was seeded with an older version,
drop `task_management` first so the seed can start cleanly:

```bash
cd backend
# PowerShell:
$env:MONGO_URI="mongodb+srv://.../docket?retryWrites=true&w=majority"; npm run seed
# macOS / Linux:
MONGO_URI="mongodb+srv://.../docket?retryWrites=true&w=majority" npm run seed
```

Notes:
- Keep `public/` in the upload. The Vercel Express preset only serves static files that were in the uploaded source, not files created during the remote build, so run `npm run build` with `VITE_DEMO_ACCOUNTS=true` before `vercel deploy` (or commit the matching `public/`).
- Vercel Hobby runs the cron once a day; FR5's job therefore runs daily. The route rejects requests without `CRON_SECRET`.
- The free plan is enough for the course demo; functions cold-start in about a second.

## Alternative: Render (step by step)

### Step 1 — Database: MongoDB Atlas (≈ 5 min)
1. Sign up at <https://www.mongodb.com/cloud/atlas/register> and create a **free M0** cluster (any region near Europe).
2. **Database Access** → *Add New Database User* → choose a username and password (avoid `@ : / ?` in the password).
3. **Network Access** → *Add IP Address* → **Allow access from anywhere** (`0.0.0.0/0`). Render's addresses change, so this is needed.
4. **Connect** → *Drivers* → copy the connection string. Replace `<password>` and add the database name before the `?`:
   ```
   mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/task_management?retryWrites=true&w=majority
   ```

### Step 2 — Put the code on GitHub (≈ 3 min)
Render deploys from a Git repository. The project already is one (its history shows the TDD cycles).
1. Create an **empty** repository on <https://github.com/new> (no README, no .gitignore).
2. In the project folder:
   ```bash
   git remote add origin https://github.com/YOUR-NAME/docket.git
   git push -u origin main
   ```

### Step 3 — Web service: Render (≈ 10 min, mostly waiting)
1. Sign up at <https://render.com> with your GitHub account.
2. **New** → **Blueprint** → pick the repository. Render reads `render.yaml`.
3. When it asks for **MONGO_URI**, paste the Atlas string from step 1. (`JWT_SECRET` is generated for you.)
4. Click **Apply** and wait for the build to finish ("Live"). Your address looks like `https://docket-xxxx.onrender.com`.

### Step 4 — Demo data (once, from your laptop)
```bash
cd backend
npm install
# macOS / Linux:
MONGO_URI="mongodb+srv://...the Atlas string..." npm run seed
# Windows PowerShell:
$env:MONGO_URI="mongodb+srv://...the Atlas string..."; npm run seed
```
Then log in at your Render address as `manager@example.com` / `password123` (or press a demo-account button).

### Step 5 — Check it
- `https://YOUR-APP.onrender.com/api/health` shows `{"status":"ok"}`.
- Optional: run the end-to-end tests against the live site (this adds test tasks to the database):
  ```bash
  cd frontend
  E2E_BASE_URL=https://YOUR-APP.onrender.com npx playwright test --project=chromium
  ```

### Good to know for the demo
- The free plan **sleeps after 15 minutes** without visits; the first visit then takes about a minute. Open the site
  a few minutes before the discussion.
- To show FR5 live, set `RECURRENCE_CRON` to `* * * * *` in Render → *Environment* (the job then runs every minute).
- Re-seeding: delete the database in Atlas (*Browse Collections* → drop `task_management`), then run step 4 again.
- The v2 demo needs the richer seed for the workload ledger, completion columns, activity timeline and dependency badges;
  public share links use the `/s/:token` rewrite in `vercel.json`.

## Alternative: Docker (any host)
```bash
docker build -t docket .
docker run -p 5000:5000 -e MONGO_URI="mongodb+srv://..." -e JWT_SECRET="a-long-random-text" docket
```
Open <http://localhost:5000>.
