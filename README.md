# RADiant Frontend

Public dashboard for the **RADiant** Bittensor chest X-ray classification subnet (`RADiant-subnet`). Built with Next.js 16 (App Router), React 19, and Tailwind CSS v4, wired to the RADiant validator HTTP API (`docs/api-reference.md`).

## Routes

| Route                                                          | Validator API Endpoints                                                                                                               | Purpose                                                                                                                                                                                                   |
| :------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                            | —                                                                                                                                     | Redirects to `/dashboard`                                                                                                                                                                                 |
| `/dashboard`                                                   | `GET /v1/campaigns`, `GET /v1/weights`, `GET /v1/info`, `GET /health`                                                                 | Open/upcoming/closed/archived campaigns with target labels, allowed GPUs, fees, and active emission share                                                                                                 |
| `/dashboard/campaigns/[id]`                                    | `GET /v1/campaigns/:id`, `/rounds`, `/submissions`, `/leader`, `/leader-history`, `/score-progress`                                   | Campaign overview with queue progress bar, tabbed Rounds / Submissions / Manifest / Leaders views, and score progress chart                                                                               |
| `/dashboard/campaigns/[id]/rounds/[ordinal]`                   | `GET /v1/campaigns/:id/rounds/:ordinal`                                                                                               | Full round scorecard with ranked contenders, quality/speed/cost scores, GPU observed, wall time, and USD cost                                                                                             |
| `/dashboard/campaigns/[id]/rounds/[ordinal]/entries/[entryId]` | `GET /v1/campaigns/:id/rounds/:ordinal`, `GET /v1/rounds/:roundId/entries/:entryId/report`                                            | Two-factor quality breakdown (80% AUROC + 20% chance-adjusted F2-beta), per-label metric grid, and sandbox timings                                                                                        |
| `/dashboard/campaigns/[id]/rounds/[ordinal]/audit`             | `GET /v1/campaigns/:id/rounds/:ordinal/evidence`                                                                                      | Client-side Audit Explorer with interactive ROC curves, F2-beta threshold slider, confusion matrix, and live in-browser score verification                                                                |
| `/dashboard/campaigns/[id]/submissions/[sha256]`               | `GET /v1/campaigns/:id/submissions/:sha256`, `GET /v1/submissions/:sha256/logs`, `GET /v1/campaigns/:id/submissions/:sha256/solution` | Gate-by-gate pipeline timeline (g0–g9 + rounds), live Build/Qualification log tabs, intake rejections, reveal countdown, verified ZIP download, HF weights link, and `radiant-sdk prepare --from` command |
| `/dashboard/emissions`                                         | `GET /v1/weights`, `GET /v1/campaigns`                                                                                                | Latest owner weight vector, burn UID share vs active campaign leader UIDs, linear decay progress, and on-chain `tx_hash`                                                                                  |

### Server-Only BFF Proxy & Agent Routes

The browser never talks directly to `RADIANT_API_URL` (avoiding CORS exposure and keeping upstream credentials/topology server-side):

- `GET /llms.txt` — Machine-readable agent index listing active campaigns, direct validator API endpoints, and dashboard-to-API mappings.
- `GET /api/campaigns/[id]/rounds/[ordinal]/audit` — Server-computed Audit Explorer breakdown (JSON default or `?format=markdown` / `Accept: text/markdown`) with optional `entry`, `label`, `threshold`, and `include_roc=1` query params so AI agents can inspect full per-label pAUROC/F-beta, confusion matrices, negative stratification, and head-collapse diagnostics without a browser.
- `GET /api/submissions/[sha256]/logs` — proxies `GET /v1/submissions/{sha256}/logs` for live Build & Qualification log polling.
- `GET /api/campaigns/[id]/submissions/[sha256]/solution` — proxies reveal status JSON, or streams the `.env`-stripped verified code archive when `?raw=1` is passed.

## Quickstart (Local Development)

### Option A: With built-in fixture data (no live validator required)

```bash
npm install
cp .env.example .env.local
# In .env.local, uncomment: RADIANT_USE_MOCKS=1
npm run dev
```

Open [http://localhost:3000/dashboard](http://localhost:3000/dashboard).

### Option B: Against a local `RADiant-subnet` validator stack

```bash
# In ../RADiant-subnet:
docker compose up -d --build

# In radiant-frontend:
npm install
cp .env.example .env.local
# Keep RADIANT_API_URL=http://127.0.0.1:8080 (Caddy) or http://127.0.0.1:8000 (uvicorn)
npm run dev
```

## Environment Variables

| Variable                         | Scope           | Default                              | Purpose                                                                                                                    |
| :------------------------------- | :-------------- | :----------------------------------- | :------------------------------------------------------------------------------------------------------------------------- |
| `RADIANT_API_URL`                | **Server-only** | `http://127.0.0.1:8080`              | Base URL of the RADiant validator HTTP API (`https://<RADIANT_API_SITE>` in production). Never prefix with `NEXT_PUBLIC_`. |
| `RADIANT_PUBLIC_API_URL`         | Server-only     | Falls back to `RADIANT_API_URL`      | Public URL printed inside copyable `radiant-sdk prepare --from` CLI commands.                                              |
| `RADIANT_ARTIFACT_ALLOWED_HOSTS` | Server-only     | `s3.hippius.com,127.0.0.1,localhost` | Allowlist for presigned S3 solution download links.                                                                        |
| `RADIANT_USE_MOCKS`              | Server-only     | unset                                | Set to `1` for local UI dev or Vercel previews before a live validator is reachable. Never enable in production.           |
| `NEXT_PUBLIC_SITE_URL`           | Public          | `http://localhost:3000`              | Canonical site URL for metadata.                                                                                           |

## Scripts

```bash
npm run dev          # Next.js development server
npm run build        # Production build
npm run start        # Start production server
npm run typecheck    # TypeScript check (tsc --noEmit)
npm run lint         # ESLint
npm run test         # Vitest unit tests (parsers, routes, audit scoring math)
npm run format:check # Prettier check
```

## Documentation

- **[API Specification & Integration Guide](docs/api-integration.md)** — Complete catalog of all 20 routes in `RADiant-subnet/docs/api-reference.md` (`api/server.py`), how each integrates with `src/lib/api/*` and Next.js BFF proxies, caching/rate-limit tiers, live polling, error mapping, and pipeline states.
- **[Vercel Deployment & Neon DB Setup](docs/vercel-neon-setup.md)** — Step-by-step walkthrough covering Vercel provisioning, environment configuration, Neon Postgres tables for the subnet API and campaigns, and least-privilege SQL roles (including why not to wire Vercel's default `neondb_owner` integration directly to the frontend).

## License

MIT — see [LICENSE](LICENSE).
