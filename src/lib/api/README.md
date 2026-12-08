# RADiant API Client (`src/lib/api`)

Server-only read layer for the RADiant validator HTTP API (`RADIANT_API_URL`). All dashboard data is fetched in React Server Components or through Next.js API Route Handlers (`/api/*`). The browser never talks to `RADIANT_API_URL` directly.

## Rules

1. **Single outbound client (`client.ts`).** Pages and route handlers call named helpers in `endpoints.ts`; nothing else calls `fetch` against `RADIANT_API_URL`.
2. **Server-only boundary.** `client.ts` and `endpoints.ts` import `server-only`, so accidental client imports fail at build time. `types.ts`, `parse.ts`, `audit-math.ts`, and `submissions-view.ts` stay pure and unit-testable under Vitest.
3. **Strict runtime parsing (`parse.ts`).** Every upstream payload is narrowed field-by-field into domain types (`types.ts`) rather than cast directly.
4. **1-hop campaign-scoped reads:**
   - Rounds by ordinal use `GET /v1/campaigns/{campaign_id}/rounds/{round_ordinal}`.
   - Submissions by hash use `GET /v1/campaigns/{campaign_id}/submissions/{sha256}`.
   - Score progress uses `GET /v1/campaigns/{campaign_id}/score-progress`.
5. **Caching & rate limits:**
   - Slow-moving metadata (`/health`, `/v1/info`, `/v1/campaigns`, `/v1/campaigns/:id`, `/leader`, `/leader-history`, `/evidence`, `/v1/weights`) uses `revalidate: 30`.
   - Live pipeline/round views (`/rounds`, `/submissions`, `/score-progress`, `/logs`, `/solution`) use `revalidate: 0`.
6. **Mock mode:** Set `RADIANT_USE_MOCKS=1` in `.env.local` (or Vercel Preview) to render deterministic fixture data before a live validator host is online.
