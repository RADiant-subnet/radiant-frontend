# Vercel Deployment & Neon DB Backend Integration Walkthrough

This guide walks through deploying `RADiant-subnet/radiant-frontend` on **Vercel** and integrating it cleanly and securely with the **Neon Postgres** backend that stores RADiant's campaigns, submissions, rounds, settled audit evidence, and emission weights.

---

## 1. Architecture Overview (Why API-First BFF)

RADiant separates public dashboard rendering from database and object-storage credentials across three clear tiers:

```text
┌────────────────────────────┐
│  Browser (Miners/Auditors) │
└─────────────┬──────────────┘
              │ HTTPS (same-origin)
              ▼
┌──────────────────────────────────────────────────────────┐
│  Vercel — radiant-frontend (Next.js 16 App Router BFF)   │
│  • Server Components & Route Handlers read RADIANT_API_URL│
│  • Next.js ISR / short revalidation shields rate limits  │
│  • Holds ZERO Neon DB, S3, Modal, HF, or wallet secrets  │
└─────────────────────────────┬────────────────────────────┘
                              │ HTTPS (server-to-server)
                              ▼
┌──────────────────────────────────────────────────────────┐
│  Validator Host — Caddy TLS → FastAPI (api/server.py)    │
│  • Connects to Neon via pooled URL (-pooler.) as         │
│    least-privilege SQL role `radiant_api`                │
│  • Masks pre-reveal HF pins & unsettled predictions      │
│  • Signs short-lived Hippius S3 download URLs (/solution)│
└─────────────────────────────┬────────────────────────────┘
                              │ PostgreSQL over TLS (PgBouncer)
                              ▼
┌──────────────────────────────────────────────────────────┐
│  Neon Postgres (`neondb`)                                │
│  • Public-readable subnet tables & `round_evidence_items`│
│  • Confidential DataHive tables (blocked from radiant_api)│
└──────────────────────────────────────────────────────────┘
```

### Why the Frontend Talks to `RADIANT_API_URL` Instead of Directly to Neon

1. **Medical-data isolation:** Neon Postgres holds **both** public campaign/round tables and confidential evaluation tables (`round_data_draws`, `round_data_items`, `seen_eval_images`, `datahive_fetch_log`, `datahive_breach_alerts`) containing DataHive filenames, image/pixel hashes, clinical findings, and **unsettled round ground-truth labels**.
2. **Pre-reveal & settled-only enforcement:** `api/server.py` enforces two security invariants on top of SQL RBAC:
   - `submissions.pin_repo`, `pin_revision`, and `public_object_key` are withheld (`null`) until `revealed_at IS NOT NULL`.
   - `round_entries.predictions_json` is only served from `/v1/rounds/{id}/evidence` once `rounds.status = 'completed'`, sanitized against the settled-only `round_evidence_items` SQL view.
3. **Presigned S3 downloads:** `GET /v1/campaigns/{id}/submissions/{sha256}/solution` generates short-lived presigned Hippius S3 GET URLs and verifies `.env`-stripped ZIP bytes against `code_sha256`. Keeping this behind the validator API keeps Hippius S3 credentials out of Vercel entirely.
4. **Zero CORS changes required:** Because Next.js Server Components and `/api/*` Route Handlers call `RADIANT_API_URL` server-side, browsers never make cross-origin requests to the validator API and Next.js's 30-second revalidation protects the validator's `180 req/min` per-IP read budget.

---

## 2. Neon Postgres Tables & Least-Privilege Role Map

In `RADiant-subnet`, `db/migrations/0001_initial.sql` through `0003_round_evidence_view.sql` create the following schema in Neon (`neondb`):

### Public-API Tables (Accessible to `radiant_api`)

| Table / View                    | Used By Frontend Routes                                                   | Grants to `radiant_api` |
| :------------------------------ | :------------------------------------------------------------------------ | :---------------------- |
| `schema_migrations`             | Header health dot (`GET /health`)                                         | `SELECT`                |
| `campaigns`                     | `/dashboard`, `/dashboard/campaigns/[id]` (Manifest, fees, reveal policy) | `SELECT`                |
| `submissions`                   | Submissions table, Submission Inspector, Leader pin lookup                | `SELECT`                |
| `submission_events`             | Gate-by-gate Pipeline Timeline (`g0–g9` + round transitions)              | `SELECT`                |
| `submission_logs`               | Build & Qualification Log viewer (`build`, `qualification` only)          | `SELECT`                |
| `intake_rejections`             | Chain Intake Rejections panel on Submission Inspector                     | `SELECT`                |
| `registered_hotkeys`            | Upload presign authorization check (`POST /v1/uploads/solution`)          | `SELECT`                |
| `upload_authorizations`         | Per-hotkey hourly upload cap (`10/hr`)                                    | `SELECT, INSERT`        |
| `campaign_disqualifications`    | Upload/intake disqualification checks                                     | `SELECT`                |
| `rounds`                        | Rounds table, Round Scorecard, Score Progress chart                       | `SELECT`                |
| `round_entries`                 | Ranked contenders, Entry Report, Audit predictions                        | `SELECT`                |
| `round_evidence_items` _(VIEW)_ | Settled-only Audit Explorer (`WHERE r.status = 'completed'`)              | `SELECT`                |
| `leader_history`                | Leaders tab crown timeline & active crown holder                          | `SELECT`                |
| `weight_sets`                   | `/dashboard/emissions` & campaign emission shares                         | `SELECT`                |

### Confidential Evaluation Tables (**NO Access** for `radiant_api` or Frontend)

| Table                    | Contains                                                               | Permitted Role(s)           |
| :----------------------- | :--------------------------------------------------------------------- | :-------------------------- |
| `round_data_draws`       | Live DataHive draw seeds, listings, Modal volume names                 | `radiant_round_worker` only |
| `round_data_items`       | DataHive filenames, image/pixel hashes, clinical findings, live labels | `radiant_round_worker` only |
| `seen_eval_images`       | Seen evaluation image deduplication backstop                           | `radiant_round_worker` only |
| `datahive_fetch_log`     | DataHive API audit trail                                               | `radiant_round_worker` only |
| `datahive_breach_alerts` | Daily `/usage` discrepancy alerts                                      | `radiant_round_worker` only |

---

## 3. Step-by-Step: Provisioning Neon Postgres for RADiant

Follow these steps on the validator backend (`RADiant-subnet`) before connecting Vercel:

### Step 3.1 — Create the Neon Project & Branch

1. Open the [Neon Console](https://console.neon.tech) and create a project (e.g. `radiant-subnet`, Postgres 17).
2. Create or select your target branch (`production` for mainnet, or `testnet` / `r45-testnet` for SN292 testnet) and database `neondb`.
3. Copy **both** connection hostnames from Neon Console → **Connection Details**:
   - **Direct (unpooled):** `ep-<id>.<region>.aws.neon.tech` — required **only** for `python -m db.migrate` (uses session-level `pg_advisory_lock`).
   - **Pooled (`-pooler.`):** `ep-<id>-pooler.<region>.aws.neon.tech` — required for all runtime services (`radiant-api`, `watcher`, `worker`, `round-worker`, `weights`).

### Step 3.2 — Run Migrations & Create Least-Privilege SQL Roles

> **CRITICAL:** Do **NOT** create `radiant_api` or other service roles in the Neon Console or Neon REST API. Neon automatically grants `neon_superuser` to Console/API-created roles, which bypasses table-level `GRANT`/`REVOKE`. `db.migrate` actively rejects any role holding `neon_superuser`.

On your validator host (or admin machine with `admin.env` holding the **direct** `neondb_owner` URL and generated 24-byte hex passwords):

```bash
# Generate strong passwords for each SQL role
for role in READONLY API WATCHER WORKER ROUND_WORKER WEIGHTS; do
  echo "RADIANT_DB_${role}_PASSWORD=$(openssl rand -hex 24)"
done
```

Put those passwords and the **direct** `neondb_owner` URL into `/etc/radiant/admin.env`, then run:

```bash
set -a; source /etc/radiant/admin.env; set +a
python -m db.migrate
python -m db.migrate --status
```

Verify that all 3 migrations (`0001_initial`, `0002_draw_policy`, `0003_round_evidence_view`) are applied and that `radiant_api` was created with `NOSUPERUSER NOCREATEDB NOCREATEROLE`.

### Step 3.3 — Wire `radiant-api` to Neon's Pooled Endpoint & Seed a Campaign

In `/etc/radiant/api.env` on the validator host (single-quote URLs containing `&`):

```bash
RADIANT_DATABASE_URL='postgresql://radiant_api:<API_PASSWORD>@ep-<id>-pooler.<region>.aws.neon.tech/neondb?sslmode=require'
```

Seed and open your campaign (using `admin.env`), then start `radiant-api` and `caddy`:

```bash
# Seed & open campaign
set -a; source /etc/radiant/admin.env; set +a
python -m campaign.seed --manifest campaign/fixtures/testnet-cxr-01.json
python -m campaign.set_status testnet-cxr-01 open

# Start public API + TLS reverse proxy
sudo systemctl enable --now radiant-api caddy

# Verify public HTTPS endpoints
curl -fsS https://<RADIANT_API_SITE>/health
curl -fsS https://<RADIANT_API_SITE>/v1/info
curl -fsS https://<RADIANT_API_SITE>/v1/campaigns
```

Confirm `/health` returns `{"ok": true, "migrations": 3}`.

---

## 4. Step-by-Step: Deploying `radiant-frontend` on Vercel

### Step 4.1 — Import the Repository in Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and connect the **RADiant-subnet** GitHub organization.
2. Select **`RADiant-subnet/radiant-frontend`**.
3. Framework Preset will auto-detect **Next.js**. Keep defaults:
   - **Build Command:** `npm run build`
   - **Install Command:** `npm install` (`.npmrc` includes `legacy-peer-deps=true` for clean resolution)
   - **Output Directory:** `.next`
   - **Node.js Version:** `20.x` or `22.x`

### Step 4.2 — Configure Environment Variables in Vercel

Under **Project Settings → Environment Variables**, configure:

| Variable                         | Production Value                                                | Preview Value                                                       |
| :------------------------------- | :-------------------------------------------------------------- | :------------------------------------------------------------------ |
| `RADIANT_API_URL`                | `https://<RADIANT_API_SITE>` _(e.g. `https://api.phaosai.org`)_ | Testnet API URL _(or leave placeholder with `RADIANT_USE_MOCKS=1`)_ |
| `RADIANT_PUBLIC_API_URL`         | `https://<RADIANT_API_SITE>`                                    | Testnet API URL                                                     |
| `RADIANT_ARTIFACT_ALLOWED_HOSTS` | `s3.hippius.com`                                                | `s3.hippius.com`                                                    |
| `NEXT_PUBLIC_SITE_URL`           | `https://<your-frontend-domain>`                                | _(leave unset or Vercel preview URL)_                               |
| `RADIANT_USE_MOCKS`              | **Do not set** _(unset / disabled)_                             | Optional: `1` if previewing UI before validator API is online       |

> **Security check:** Never prefix `RADIANT_API_URL` with `NEXT_PUBLIC_`. All API reads run inside Vercel Server Functions / Server Components (`import "server-only"` enforced at build time).

### Step 4.3 — Deploy & Attach Your Domain

1. Click **Deploy** and confirm the build passes cleanly.
2. In **Project Settings → Domains**, attach your frontend domain (e.g. `app.phaosai.org` or `dashboard.radiant.example`) and add the DNS `CNAME` / `A` record requested by Vercel.
3. Verify the live deployment:
   - Open `https://<your-domain>/dashboard` — confirm the header displays the network badge (`Testnet · SN292` or `Mainnet · SN<uid>`) with an active blue status dot (`health.ok === true`).
   - Open a campaign, check all 4 tabs (`Rounds`, `Submissions`, `Manifest`, `Leaders`), and verify `/dashboard/emissions`.
   - Open a completed round and click **Audit Explorer** to confirm live in-browser score verification against `/v1/rounds/{id}/evidence`.

---

## 5. Important Warning About Vercel's Native Neon Marketplace Integration

You may see a **"Neon"** integration option in Vercel's Storage / Marketplace tab. **Understand the security boundary before clicking Connect:**

### Do NOT Connect the Main Validator Database Using Vercel's Default Neon Integration

- Clicking **Add Neon** in Vercel automatically creates/injects `DATABASE_URL` and `POSTGRES_URL` authenticated as **`neondb_owner`** (or a `neon_superuser` role).
- That credential has full `SELECT/INSERT/UPDATE/DELETE/DDL` privileges on **`round_data_items`**, **`round_data_draws`**, **`campaigns`**, **`submissions`**, and every other table in `neondb`.
- Giving the frontend web tier superuser credentials to the validator database violates RADiant's least-privilege boundary and risks exposing unsettled clinical ground-truth labels or pre-reveal private Hugging Face pins.
- Likewise, do **not** put `radiant_readonly` into Vercel: `radiant_readonly` has `GRANT SELECT ON ALL TABLES IN SCHEMA public`, which also includes `round_data_items` and `round_data_draws`.

### Safe Pattern If You Later Add Direct Neon Usage in Vercel

If you later add frontend-only features (such as user accounts, saved watchlists, or webhook/notification preferences) or want direct read-only Neon queries from Vercel:

1. **For frontend-owned tables (recommended):** Provision a **separate Neon database** (e.g. `radiant_web`) or separate Neon project for the Vercel integration so frontend migrations and credentials are 100% isolated from the validator's `neondb`.
2. **If you ever need direct SQL reads against validator tables in `neondb`:**
   - Add a dedicated SQL role (`radiant_frontend_ro`) inside `RADiant-subnet/db/migrate.py` with `NOSUPERUSER NOCREATEDB NOCREATEROLE` and `default_transaction_read_only = on`.
   - Grant `SELECT` **only** on explicitly public-safe SQL views (masking `pin_repo`/`pin_revision`/`object_key` when `revealed_at IS NULL`, masking `predictions_json` unless `rounds.status = 'completed'`, and **never** granting access to `round_data_items`, `round_data_draws`, `seen_eval_images`, `datahive_fetch_log`, or `datahive_breach_alerts`).
   - Connect from Vercel using the **pooled (`-pooler.`)** Neon hostname with `@neondatabase/serverless` (HTTP/WebSocket driver) so Vercel serverless functions never exhaust Postgres connections.

---

## 6. Rate Limiting, Caching & Troubleshooting

### Validator Rate Limits vs. Vercel Traffic

- `api/server.py` enforces **`180` read requests/min per client IP** (`RADIANT_API_RATE_LIMIT_READ_PER_MIN`) using Caddy's `X-Real-IP`.
- Because Vercel Serverless Functions share regional egress IPs, `src/lib/api/endpoints.ts` caches slower-changing endpoints (`/health`, `/v1/info`, `/v1/campaigns`, `/v1/campaigns/:id`, `/v1/campaigns/:id/leader`, `/v1/campaigns/:id/leader-history`, `/v1/rounds/:id/evidence`, `/v1/weights`) with **`revalidate: 30`** (30 s Next.js Data Cache), while keeping live submission/round detail uncached (`revalidate: 0`) and polling every 10–15 s only while a browser tab is visible.
- If high concurrent traffic from Vercel egress IPs ever hits HTTP `429`, either raise `RADIANT_API_RATE_LIMIT_READ_PER_MIN` in `/etc/radiant/api.env` or place a CDN/cache layer in front of read-only `/v1/*` routes.

### Common Issues

| Symptom                                               | Likely Cause                                                                                                      | Fix                                                                                                                  |
| :---------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| Dashboard shows **"Unavailable"**                     | `RADIANT_API_URL` unreachable from Vercel (e.g. still set to `127.0.0.1:8080` or validator Caddy port 443 closed) | Set `RADIANT_API_URL` in Vercel to the public `https://` Caddy domain and verify `curl -fsS https://<domain>/health` |
| Header health dot is rust/red                         | Validator API `/health` returning `503` (Neon DB connection error)                                                | Check `/etc/radiant/api.env` uses the `-pooler.` Neon URL with `?sslmode=require` and valid `radiant_api` password   |
| Score progress chart fails on an older validator      | Validator running a commit prior to `GET /v1/campaigns/{id}/score-progress`                                       | Pull latest `RADiant-subnet` on the validator host and `sudo systemctl restart radiant-api`                          |
| Audit Explorer shows **"Evidence not published yet"** | Round status is `running` or `void` (`409 Conflict` is expected)                                                  | Wait until the round reaches `completed` status                                                                      |
| ZIP download returns `403`                            | Submission reveal delay has not elapsed yet                                                                       | Wait for `eligible_at` and the validator worker's reveal sweep                                                       |
