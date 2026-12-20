# RADiant Validator API Specification & Frontend Integration Guide

This document catalogs every HTTP route exposed by the main RADiant validator service (`RADiant-subnet/api/server.py`, specified in `RADiant-subnet/docs/api-reference.md`) and explains how `radiant-frontend` consumes, parses, caches, proxies, and renders each endpoint.

> For Vercel deployment and Neon Postgres role isolation, see [`docs/vercel-neon-setup.md`](./vercel-neon-setup.md).

---

## 1. Integration Architecture

`radiant-frontend` operates as a **server-only Backend-for-Frontend (BFF)** over the RADiant validator HTTP API (`RADIANT_API_URL`):

```text
Browser (Miners, Validators, Auditors)
   │
   ├─► Page navigations & router.refresh() polls
   │     └─► Next.js App Router Server Components (src/app/dashboard/**)
   │
   └─► Same-origin client fetches (live logs, reveal refresh, verified ZIP download)
         └─► Next.js BFF Route Handlers (src/app/api/**)
               │
               ▼
   src/lib/api/endpoints.ts  ("server-only")
     ├── src/lib/api/client.ts   (single outbound fetch: apiFetch / apiFetchRaw)
     ├── src/lib/api/parse.ts    (strict runtime narrowing into domain types)
     ├── src/lib/api/errors.ts   (ApiError classification: 404 / 409 / 429 / 5xx)
     └── src/lib/api/mocks.ts    (deterministic fixtures when RADIANT_USE_MOCKS=1)
               │
               ▼  HTTPS server-to-server (RADIANT_API_URL)
   RADiant Validator API (RADiant-subnet/api/server.py)
```

### Core Integration Invariants

1. **Zero direct browser-to-validator calls:** `RADIANT_API_URL` is never exposed with a `NEXT_PUBLIC_` prefix. All reads happen in React Server Components or Next.js `/api/*` Route Handlers, avoiding cross-origin CORS issues and hiding internal upstream topology.
2. **Strict `server-only` boundary:** [`src/lib/api/client.ts`](../src/lib/api/client.ts) and [`src/lib/api/endpoints.ts`](../src/lib/api/endpoints.ts) import `"server-only"`, failing the build if accidentally imported by a `"use client"` component. Pure modules (`types.ts`, `parse.ts`, `audit-math.ts`, `submissions-view.ts`, `format.ts`, `routes.ts`) remain client-safe and Vitest-testable.
3. **Runtime schema narrowing:** Every JSON payload from the validator is validated and normalized field-by-field in [`src/lib/api/parse.ts`](../src/lib/api/parse.ts) instead of blindly cast, protecting UI pages against partial or legacy-key manifests.
4. **Conventions enforced by the upstream API:**
   - **Content type:** `application/json` on every route except `GET .../solution?raw=1` (`application/zip`).
   - **Timestamps:** ISO-8601 UTC strings (e.g. `"2026-12-08T12:00:00+00:00"`).
   - **Solution hashes:** Lowercase `sha256:<64 hex chars>`, validated by `isSubmissionHash()` in [`src/lib/routes.ts`](../src/lib/routes.ts).
   - **Hotkeys:** Bittensor SS58 addresses (`^5[1-9A-HJ-NP-Za-km-z]{46,47}$`).
   - **Error envelope:** `{ "detail": "..." }` (or FastAPI `422` `{ "detail": [...] }`).

---

## 2. Complete Endpoint-to-Frontend Integration Matrix

All **20 routes** defined in `RADiant-subnet/api/server.py` (`docs/api-reference.md`) and their integration status in `radiant-frontend`:

| Group           | Method & Validator Path                                           | Frontend Helper (`endpoints.ts`)                                    | Parser (`parse.ts`)                | Next.js Cache (`revalidate`)                 | Status                             | Consuming Routes / Components                                                                                        |
| :-------------- | :---------------------------------------------------------------- | :------------------------------------------------------------------ | :--------------------------------- | :------------------------------------------- | :--------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| **System**      | `GET /health`                                                     | `getHealth()`                                                       | `parseHealth`                      | `30s` (`["health"]`)                         | **Integrated (SSR)**               | `dashboard/layout.tsx` → `SiteHeader` status dot                                                                     |
| **System**      | `GET /v1/info`                                                    | `getInfo()`                                                         | `parseInfo`                        | `30s` (`["info"]`)                           | **Integrated (SSR)**               | `dashboard/layout.tsx`, `CampaignList`, campaign/round/entry/submission/emissions pages                              |
| **Campaigns**   | `GET /v1/campaigns`                                               | `getCampaigns()`                                                    | `parseCampaigns`                   | `30s` (`["campaigns"]`)                      | **Integrated (SSR)**               | `/dashboard` (`CampaignList`), `/dashboard/emissions` (`EmissionsView`)                                              |
| **Campaigns**   | `GET /v1/campaigns/{campaign_id}`                                 | `getCampaign(id)`                                                   | `parseCampaign`                    | `30s` (`["campaigns", "campaign:<id>"]`)     | **Integrated (SSR)**               | `/dashboard/campaigns/[id]`, round & submission pages                                                                |
| **Campaigns**   | `GET /v1/campaigns/{campaign_id}/leader`                          | `getCampaignLeader(id)`                                             | `parseCampaignLeader`              | `30s` (`["leader", "campaign-leader:<id>"]`) | **Integrated (SSR)**               | `/dashboard/campaigns/[id]?tab=leaders` → `CampaignLeaders`                                                          |
| **Campaigns**   | `GET /v1/campaigns/{campaign_id}/leader-history`                  | `getLeaderHistory(id)`                                              | `parseLeaderHistory`               | `30s` (`["leader-history", ...]`)            | **Integrated (SSR)**               | `/dashboard/campaigns/[id]?tab=leaders` → `CampaignLeaders`                                                          |
| **Campaigns**   | `GET /v1/campaigns/{campaign_id}/score-progress`                  | `getScoreProgress(id)`                                              | `parseScoreProgress`               | `0s` (live)                                  | **Integrated (SSR)**               | `/dashboard/campaigns/[id]?tab=leaders` → `ScoreProgressChart`                                                       |
| **Submissions** | `GET /v1/campaigns/{campaign_id}/submissions`                     | `getCampaignSubmissions(id)` / `getAllCampaignSubmissions(id)`      | `parseSubmissionsPage`             | `0s` (live)                                  | **Integrated (SSR)**               | `/dashboard/campaigns/[id]` (counts, live-poll check, `?tab=submissions` → `SubmissionsTable`)                       |
| **Submissions** | `GET /v1/campaigns/{campaign_id}/submissions/{sha256}`            | `getCampaignSubmission(id, sha256)`                                 | `parseCampaignSubmissionDetail`    | `0s` (live)                                  | **Integrated (SSR)**               | `/dashboard/campaigns/[id]/submissions/[sha256]`                                                                     |
| **Submissions** | `GET /v1/submissions/{sha256}`                                    | `getSubmissionLookup(sha256)`                                       | `parseSubmissionLookup`            | `0s` (live)                                  | **Client Helper Ready**            | Cross-campaign lookup helper (dashboard pages use 1-hop campaign-scoped route above)                                 |
| **Submissions** | `GET /v1/submissions/{sha256}/logs`                               | `getSubmissionLogs(sha256)`                                         | `parseSubmissionLogs`              | `0s` (live)                                  | **Integrated (BFF Proxy)**         | `GET /api/submissions/[sha256]/logs` → `SubmissionLogs` (15s live poll)                                              |
| **Reveal**      | `GET /v1/campaigns/{campaign_id}/submissions/{sha256}/solution`   | `getSolutionReveal(id, sha256)` / `fetchRawSolutionZip(id, sha256)` | `parseSolutionReveal` / raw stream | `0s` (live)                                  | **Integrated (SSR + BFF Proxy)**   | Initial SSR + `GET /api/campaigns/[id]/submissions/[sha256]/solution` (`?raw=1` ZIP stream) → `SolutionArtifact`     |
| **Rounds**      | `GET /v1/campaigns/{campaign_id}/rounds`                          | `getRounds(id)`                                                     | `parseRoundsPage`                  | `0s` (live)                                  | **Integrated (SSR)**               | `/dashboard/campaigns/[id]` (`CampaignStats` queue bar, `?tab=rounds` → `RoundsTable`)                               |
| **Rounds**      | `GET /v1/campaigns/{campaign_id}/rounds/latest`                   | —                                                                   | —                                  | —                                            | **Not Called Directly**            | Dashboard reads `/rounds` list and `/rounds/{round_ordinal}` directly (available for future "Latest Round" shortcut) |
| **Rounds**      | `GET /v1/campaigns/{campaign_id}/rounds/{round_ordinal}`          | `getRoundByOrdinal(id, ordinal)`                                    | `parseRoundDetail`                 | `0s` (live)                                  | **Integrated (SSR)**               | `/rounds/[ordinal]` scorecard; also resolves `round_id` for `entries/[entryId]`                                      |
| **Rounds**      | `GET /v1/rounds/{round_id}`                                       | `getRound(roundId)`                                                 | `parseRoundDetail`                 | `0s` (live)                                  | **Client Helper Ready**            | ID-based lookup helper (dashboard routes address rounds by 1-based ordinal)                                          |
| **Rounds**      | `GET /v1/rounds/{round_id}/entries/{entry_id}/report`             | `getRoundEntryReport(roundId, entryId)`                             | `parseRoundEntryReport`            | `0s` (live)                                  | **Integrated (SSR)**               | `/dashboard/campaigns/[id]/rounds/[ordinal]/entries/[entryId]` (`entry-report.tsx`)                                  |
| **Audit**       | `GET /v1/campaigns/{campaign_id}/rounds/{round_ordinal}/evidence` | `getRoundEvidenceByOrdinal(id, ordinal)`                            | `parseRoundEvidence`               | `30s` (`["evidence", ...]`)                  | **Integrated (SSR + Client Math)** | `/dashboard/campaigns/[id]/rounds/[ordinal]/audit` → `AuditExplorer` + `audit-math.ts` (1-hop, shared with auditors) |
| **Audit**       | `GET /v1/rounds/{round_id}/evidence`                              | `getRoundEvidence(roundId)`                                         | `parseRoundEvidence`               | `30s` (`["evidence", ...]`)                  | **Client Helper Ready**            | Global `round_id` alias returning the exact same `RoundEvidence` payload                                             |
| **Emissions**   | `GET /v1/weights`                                                 | `getWeights()`                                                      | `parseWeightSet`                   | `30s` (`["weights"]`)                        | **Integrated (SSR)**               | `/dashboard` (`CampaignList` emission shares), `/dashboard/emissions` (`EmissionsView`)                              |
| **Uploads**     | `POST /v1/uploads/solution`                                       | —                                                                   | —                                  | —                                            | **Not Integrated (CLI Only)**      | Hotkey-signed write route used by `radiant-sdk submit` (see §3.7 for future browser wallet guidance)                 |

---

## 3. Detailed Route Reference & Integration Notes

### 3.1 System & Network Metadata

#### `GET /health`

- **Upstream contract:** Database reachability probe; exempt from rate limiting. Returns `{ ok: boolean, migrations: number }` (`200`) or `503 Service Unavailable`.
- **Frontend integration:** Called in [`src/app/dashboard/layout.tsx`](../src/app/dashboard/layout.tsx) via `getHealth().catch(() => null)` (`revalidate: 30`) and passed to [`SiteHeader`](../src/components/dashboard/site-header.tsx) to render the live health indicator dot beside the network badge.

#### `GET /v1/info`

- **Upstream contract:** Returns `{ network: "local" | "test" | "finney", netuid: number, sdk_versions: string[], fee_currency: "testTAO" | "TAO" }`.
- **Frontend integration:**
  - `SiteHeader`: renders the `Mainnet · SN<id>` / `Testnet · SN<id>` / `Local · SN<id>` badge and primary `sdk_versions[0]`.
  - Campaign & Emissions views: supplies `fee_currency` (`testTAO` vs `TAO`) and `(network, netuid)` for external TaoStats explorer links (`blockExplorerHref()` and `minerExplorerHref()` in [`src/lib/routes.ts`](../src/lib/routes.ts)).

---

### 3.2 Campaigns, Leaders & Score Progress

#### `GET /v1/campaigns`

- **Query params:** `include_drafts` (`boolean`, default `false`).
- **Upstream contract:** Returns `Campaign[]` ordered by creation (non-draft by default).
- **Frontend integration:**
  - Called in [`CampaignList`](../src/components/dashboard/campaign-list.tsx) alongside `getInfo()` and `getWeights()` to group campaigns into `open`, `draft`, `closed`, and `archived` sections and join live `emission_share` per campaign.
  - Also called in [`src/app/dashboard/emissions/page.tsx`](../src/app/dashboard/emissions/page.tsx) so `EmissionsView` can map each campaign's `manifest.emission_rule.decay_blocks` into the decay progress bars.

#### `GET /v1/campaigns/{campaign_id}`

- **Path params:** `campaign_id` (slug, e.g. `testnet-cxr-01`).
- **Errors:** `404` when campaign does not exist (mapped to Next.js `notFound()`).
- **Frontend integration:**
  - Powers [`src/app/dashboard/campaigns/[id]/page.tsx`](../src/app/dashboard/campaigns/[id]/page.tsx), [`CampaignStats`](../src/components/dashboard/campaign-stats.tsx), and the **Manifest** tab ([`CampaignMetadata`](../src/components/dashboard/campaign-spec.tsx)) displaying composite weights (`quality` / `speed` / `cost`), AUROC + chance-adjusted F-beta curves, hardware/sandbox caps, round sampling quotas, pinned `manifest_hash`, and `submission_fee_history`.
  - Also fetched (best-effort) on Round and Submission detail pages to show the human-readable `campaign.title` breadcrumb.
  - `parseCampaign()` in `src/lib/api/parse.ts` safely handles both canonical and legacy manifest key names.

#### `GET /v1/campaigns/{campaign_id}/leader`

- **Upstream contract:** Returns `{ campaign_id, leader: CampaignLeader | null }`. Note that `pin_repo`, `pin_revision`, and `pin_public` are withheld (`null` / `false`) by the validator until `revealed === true`.
- **Frontend integration:** Fetched on `?tab=leaders` via `getCampaignLeader(id)`. [`CampaignLeaders`](../src/components/dashboard/campaign-leaders.tsx) displays a dedicated **"Seed Baseline (Emissions Burned)"** notice whenever `leader.is_seed_leader === true`, and only renders the Hugging Face pin link when `leader.revealed && leader.pin_repo` passes `huggingFaceTreeHref()`.

#### `GET /v1/campaigns/{campaign_id}/leader-history`

- **Query params:** `limit` (`1..200`, default `50`), `before_id` (cursor pagination), `max_id` (snapshot cutoff matching `/v1/weights` `leader_history_id`).
- **Upstream contract:** Chronological crown events newest first (`seeded | overtaken | defended | vacated`). On `defended`, `won_at_block` remains the block where the leader originally took the crown (defending does not reset emission decay).
- **Frontend integration:** Fetched via `getLeaderHistory(id)` on `?tab=leaders` and rendered in the **Crown History** table linking to each round and submission.

#### `GET /v1/campaigns/{campaign_id}/score-progress`

- **Query params:** `limit` (`1..500`, default `200`).
- **Upstream contract:** Oldest-round-first array of `ScoreProgressPoint` items with winning `leader_score`, `leader_quality`, `overtaken`, and per-round contender entries.
- **Frontend integration:** Fetched live (`revalidate: 0`) on `?tab=leaders` and rendered by the interactive SVG [`ScoreProgressChart`](../src/components/dashboard/score-progress-chart.tsx) (pointer hover/drag and keyboard arrow-key inspection of each round, with void-round markers and overtake highlights).

---

### 3.3 Submissions, Logs & Solution Reveal

#### `GET /v1/campaigns/{campaign_id}/submissions`

- **Query params:** `hotkey` (exact SS58), `state` (exact pipeline state), `limit` (`1..200`, default `50`), `offset` (`>= 0`).
- **Upstream contract:** Paginated `{ campaign_id, total, limit, offset, submissions: SubmissionRow[] }` newest first.
- **Frontend integration:**
  - `getAllCampaignSubmissions(id)` in `src/lib/api/endpoints.ts` fetches pages of `200` up to a safety ceiling of `1,000` rows.
  - [`buildSubmissionsView()`](../src/lib/api/submissions-view.ts) applies client-side/URL-param search (`?q=` matching hotkey, sha256, GPU, or reason code), state/outcome filtering (`?outcome=`), sorting (`newest`, `score_desc`, `quality_desc`, `commit_desc`), and page slicing (`?size=10|25|50`).
  - Also feeds the total count badge on the **Submissions** tab and `isLiveCampaignPage()` auto-polling detection.

#### `GET /v1/campaigns/{campaign_id}/submissions/{sha256}`

- **Path params:** `campaign_id`, `sha256` (`sha256:<64 hex>`).
- **Errors:** `400` malformed hash; `404` unknown campaign or hash with neither submission nor rejection.
- **Frontend integration:** Primary 1-hop endpoint for [`src/app/dashboard/campaigns/[id]/submissions/[sha256]/page.tsx`](../src/app/dashboard/campaigns/[id]/submissions/[sha256]/page.tsx). Populates:
  - [`SubmissionTitle`](../src/components/dashboard/submission-detail.tsx) & `SubmissionStats` (pipeline progress bar, live elapsed timer via `LiveElapsed`, latest round score, reveal state).
  - [`PipelineTimeline`](../src/components/dashboard/pipeline-timeline.tsx) (maps `events[]` onto `SUBMISSION_PHASES` `g0–g9` + rounds, computes stage-to-stage deltas, and surfaces `reason_code`/`reason_detail` with distinct styling for retryable infra failures via `isInfraReasonCode()`).
  - `SubmissionRoundsPanel` (every round entry for this submission with links to round scorecards and entry breakdowns).
  - `IntakeRejectionsPanel` (renders on-chain intake rejections even when `submission` is `null`).
  - `SubmissionMetadata` (hotkey, commit block, payment proof, `code_sha256`, declared GPU, archive size).

#### `GET /v1/submissions/{sha256}`

- **Upstream contract:** Global cross-campaign lookup returning `{ sha256, submissions: SubmissionRecord[], rejections: IntakeRejection[] }`.
- **Frontend integration:** Implemented as `getSubmissionLookup(sha256)` + `parseSubmissionLookup()` + mock fixture for future global hash search; campaign-scoped pages prefer `GET /v1/campaigns/{campaign_id}/submissions/{sha256}` for single-hop precision.

#### `GET /v1/submissions/{sha256}/logs`

- **Upstream contract:** Returns `{ sha256, logs: [{ submission_id, kind: "build" | "qualification", body }] }`, or `404` before gates g7/g8 have run. Round evaluation sandbox output is **never** stored or exposed here.
- **Frontend integration:**
  - Proxied through `GET /api/submissions/[sha256]/logs?submission_id=<id>` ([`src/app/api/submissions/[sha256]/logs/route.ts`](../src/app/api/submissions/[sha256]/logs/route.ts)), which validates the hash, filters `logs` to the matching `submission_id` when provided, and normalizes `404` to `{ available: false, logs: [] }`.
  - Consumed by the client component [`SubmissionLogs`](../src/components/dashboard/submission-logs.tsx), which renders tabbed `build` / `qualification` log panels and polls every **15 seconds** (pausing when `document.hidden`) while the submission is non-terminal (`!isTerminalState(record.state)`).

#### `GET /v1/campaigns/{campaign_id}/submissions/{sha256}/solution` (`raw=false` & `raw=1`)

- **Query params:** `raw` (`boolean`, default `false`).
- **Upstream contract:**
  - `raw=false`: Returns `SolutionReveal` metadata (`revealed`, `revealed_at`, `eligible_at`, `delay_s`, `fast_reveal`, `download_url`, `pin_repo`, `pin_revision`, `pin_public`). Pre-reveal values are `null` / `false`.
  - `raw=1`: Streams verified `.env`-stripped `application/zip` bytes with `Content-Disposition` and `X-Radiant-Code-Sha256` headers; returns `403` before reveal.
- **Frontend integration:**
  - Initial SSR call `getSolutionReveal(campaignId, sha256)` in the submission page seeds [`SolutionArtifact`](../src/components/dashboard/solution-artifact.tsx).
  - When `!revealed && eligible_at`, `SolutionArtifact` schedules a timer (capped at 1h chunks + `visibilitychange` check) to refresh status via `GET /api/campaigns/[id]/submissions/[sha256]/solution` right when the reveal deadline elapses.
  - Once revealed:
    - **Download Code ZIP** hits same-origin `GET /api/campaigns/[id]/submissions/[sha256]/solution?raw=1`, which streams the validator's verified ZIP response verbatim (returns `501` if `RADIANT_USE_MOCKS=1`).
    - **Direct S3** link is only rendered if `download_url` passes `isSafeArtifactUrl()` against `RADIANT_ARTIFACT_ALLOWED_HOSTS` ([`src/lib/api/artifacts.ts`](../src/lib/api/artifacts.ts)).
    - **Public HF Weights** link is constructed via `huggingFaceTreeHref(pin_repo, pin_revision)` after strict repo/revision regex validation.
    - **Fork with SDK** displays a copyable `radiant-sdk prepare --from <sha256> --campaign <id> --api-url <RADIANT_PUBLIC_API_URL> --out my-fork` command.

---

### 3.4 Rounds, Scorecards & Entry Reports

#### `GET /v1/campaigns/{campaign_id}/rounds`

- **Query params:** `limit` (`1..100`, default `20`), `offset` (`>= 0`).
- **Upstream contract:** Returns paginated `RoundsPage` newest first, plus live queue counters (`round_size`, `round_max_size`, `round_max_wait_s`, `queued_challengers`).
- **Frontend integration:** Called in `/dashboard/campaigns/[id]` (`ROUNDS_PAGE_SIZE = 20`) to power both the **Next Round Queue** progress bar (`queued_challengers / round_size`) in [`CampaignStats`](../src/components/dashboard/campaign-stats.tsx) and the paginated **Evaluation Rounds** table ([`RoundsTable`](../src/components/dashboard/rounds-table.tsx)). Out-of-range `?page=` parameters are automatically clamped via `clampedCampaignListHref()`.

#### `GET /v1/campaigns/{campaign_id}/rounds/{round_ordinal}`

- **Path params:** `campaign_id`, 1-based positive integer `round_ordinal` (validated via `parseRoundOrdinal()`).
- **Upstream contract:** Full `RoundDetail` scorecard with `entries[]` sorted by `final_score DESC NULLS LAST, role ASC, id ASC` (never includes `predictions_json`).
- **Frontend integration:**
  - Directly drives [`src/app/dashboard/campaigns/[id]/rounds/[ordinal]/page.tsx`](../src/app/dashboard/campaigns/[id]/rounds/[ordinal]/page.tsx) (`RoundTitle`, `RoundVoidNotice` for `status === "void"`, `RoundStats` with live duration timer while `running`, `RoundEntries` ranked table, and `RoundMetadata`).
  - Also used by the **Entry Breakdown** (`entries/[entryId]/page.tsx`) and **Audit Explorer** (`audit/page.tsx`) routes to resolve the canonical `round.round_id` from the URL's `round_ordinal`.

#### `GET /v1/campaigns/{campaign_id}/rounds/latest` & `GET /v1/rounds/{round_id}`

- **Upstream contract:** Same `RoundDetail` payload addressed by latest round or numeric `round_id`.
- **Frontend integration:** `getRound(roundId)` is implemented in `src/lib/api/endpoints.ts` with parser and mock coverage. Dashboard routes address rounds by human-friendly 1-based ordinal (`/rounds/[ordinal]`), so `/rounds/latest` is currently unused and can be wired cleanly if a "Jump to Latest Round" link is added.

#### `GET /v1/rounds/{round_id}/entries/{entry_id}/report`

- **Upstream contract:** Full `RoundEntryReport` combining round context (`campaign_id`, `round_ordinal`, `round_status`, `eligible_labels`, `skipped_labels`, `settled_at`), `quality_breakdown` (`auroc` + `fbeta`), `per_label_metrics`, and sandbox timings/cost.
- **Frontend integration:** Called via `getRoundEntryReport(round.round_id, entryId)` in [`src/app/dashboard/campaigns/[id]/rounds/[ordinal]/entries/[entryId]/page.tsx`](../src/app/dashboard/campaigns/[id]/rounds/[ordinal]/entries/[entryId]/page.tsx), rendering `EntryReportStats`, `EntryQualityBreakdown` (80% AUROC + 20% chance-adjusted F2-beta), `EntryPerLabelTable`, and `EntryExecutionPanel` (`gpu_requested`/`gpu_observed`, `host_load_s`, `host_eval_s`, `sandbox_wall_s`).

---

### 3.5 Settled Audit Evidence (R7.5)

#### `GET /v1/campaigns/{campaign_id}/rounds/{round_ordinal}/evidence` (and `GET /v1/rounds/{round_id}/evidence`)

- **Upstream contract:**
  - Only served when `rounds.status === "completed"` (`Cache-Control: public, max-age=30`).
  - Returns **`409 Conflict`** (`Cache-Control: no-store`) for `running` or `void` rounds (and **`404 Not Found`** for unknown campaign/round or `round_ordinal < 1`).
  - Contains `items[]` (`opaque_item_id`, binary `labels`) and `entries[]` (with 3-decimal rounded `predictions` per opaque item; `null` item predictions are penalized as maximally wrong `0.0` for positive / `1.0` for negative; non-`scored` entries have `predictions: {}`).
- **Frontend integration:**
  - Loaded on [`src/app/dashboard/campaigns/[id]/rounds/[ordinal]/audit/page.tsx`](../src/app/dashboard/campaigns/[id]/rounds/[ordinal]/audit/page.tsx) via the 1-hop `getRoundEvidenceByOrdinal(campaignId, ordinal)` (`revalidate: 30`), matching the route used by auditor validators.
  - `409 Conflict` (`isConflict(error)`) renders a clear informational `EmptyState` ("Evidence not published yet") rather than an error banner.
  - Passed to [`AuditExplorer`](../src/components/dashboard/audit-explorer.tsx), which runs deterministic client-side verification using [`src/lib/api/audit-math.ts`](../src/lib/api/audit-math.ts):
    - `binaryAuroc()` — exact midpoint tie-handling AUROC matching RADiant's validator scorer.
    - `qualityCurve()` — piecewise diminishing-returns quality curve (`chance`, `knee`, `knee_value`, `curvature`).
    - `confusionAtThreshold()` & `chanceAdjustedFbeta()` — interactive confusion matrix (TP, FP, FN, TN, sensitivity, specificity, precision) and chance-adjusted F-beta at any user-selected threshold (`0.05`–`0.95`).
    - `auditRoundEntry()` — recomputes the full two-factor quality score `Q` at the campaign's rule threshold and displays **Verified** when `|recomputedQuality - reportedQuality| <= 1e-3`.

---

### 3.6 Emissions & Owner Weights

#### `GET /v1/weights`

- **Upstream contract:** Returns the latest `WeightSet` (`weight_set_id`, `block_number`, `burn_uid`, `weights` map of `uid -> share`, `breakdown[]` per open campaign, `set_on_chain`, `tx_hash`, `created_at`), or `404` if no weight set exists yet.
- **Frontend integration:**
  - [`CampaignList`](../src/components/dashboard/campaign-list.tsx): joins `breakdown[].emission_share` onto each campaign card and computes active vs. burn network share (gracefully ignores `404`).
  - [`src/app/dashboard/emissions/page.tsx`](../src/app/dashboard/emissions/page.tsx) → [`EmissionsView`](../src/components/dashboard/emissions-view.tsx): displays active miner emissions vs. burn residual, UID weight allocation bars, per-campaign linear decay progress (`blocks_held / decay_blocks`), `EmissionStatusChip` (`active`, `vacant`, `burned_seed_leader`, `burned_disqualified`, `burned_deregistered`), and block/miner explorer links. Handles `404` with a clean "No weight set yet" `EmptyState`.

---

### 3.7 Solution Upload Presign (CLI / Future Wallet Integration)

#### `POST /v1/uploads/solution`

- **Status in `radiant-frontend`:** **Intentionally not integrated.** The public dashboard is strictly read-only; miners submit solutions via `radiant-sdk submit`.
- **Upstream contract & signing scheme** (for future browser-wallet submission support):
  - Construct canonical JSON (`sort_keys=True`, compact `","` and `":"`, ASCII) over the 9 unsigned fields (`campaign_id`, `code_sha256`, `expires_at`, `hotkey`, `netuid`, `network`, `sha256`, `size_bytes`, `upload_id`), prepend `radiant.solution-upload.v1\n`, and sign with the miner's `sr25519` hotkey (128 lowercase hex chars).
  - Rate limited to `30 req/min` per IP plus `10` upload authorizations/hour per hotkey.
  - Returns `{ upload_url, object_key, expires_in, required_headers, already_uploaded }`.
  - Possible error codes: `400` (campaign not open), `403` (bad signature / TTL / network / unregistered / disqualified), `404` (unknown campaign), `409` (`upload_id` checksum collision), `413` (exceeds `max_solution_zip_mb`), `429` (rate/hourly cap), `503` (metagraph or S3 unavailable).
  - If ever integrated into the website, sign in the browser wallet extension (never send private keys to Next.js), forward the signed JSON via a dedicated Next.js `POST /api/uploads/solution` BFF route, and upload the ZIP directly from browser to `upload_url` with `required_headers` (requiring S3 bucket CORS).

---

## 4. Next.js BFF Proxy & Agent Routes Reference

Client components never call `RADIANT_API_URL`. Instead, same-origin App Router Route Handlers proxy live browser requests and expose agent-friendly structured endpoints:

| Local Route                                             | Upstream Endpoint                                      | Query Params                                                                       | Response / Error Behavior                                                                                                                                                                                                                                                            |
| :------------------------------------------------------ | :----------------------------------------------------- | :--------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /llms.txt`                                         | `GET /v1/info`, `GET /v1/campaigns` (best-effort)      | —                                                                                  | `text/markdown; charset=utf-8` (`Cache-Control: public, max-age=60`). Concise LLM/agent directory mapping dashboard URLs to direct Validator API endpoints and the computed Audit API. Never fails if upstream is down.                                                              |
| `GET /api/campaigns/[id]/rounds/[ordinal]/audit`        | `GET /v1/campaigns/{id}/rounds/{ordinal}/evidence`     | `entry`, `label`, `threshold`, `format=json\|markdown`, `include_roc=1` (optional) | `Cache-Control: public, max-age=30`, `Vary: Accept`. Runs `auditRoundEntry()` server-side across all entries and labels (JSON default or compact Markdown). `400` invalid params, `404` unknown round/entry, `409` unsettled round, `502`/`503` upstream error.                      |
| `GET /api/submissions/[sha256]/logs`                    | `GET /v1/submissions/{sha256}/logs`                    | `submission_id` (optional int filter)                                              | `Cache-Control: no-store`. `400` on invalid hash; maps upstream `404` to `200 { available: false, logs: [] }`; `502` on upstream failure.                                                                                                                                            |
| `GET /api/campaigns/[id]/submissions/[sha256]/solution` | `GET /v1/campaigns/{id}/submissions/{sha256}/solution` | `raw=1` or `raw=true` (optional binary stream)                                     | `Cache-Control: no-store`. `raw=false`: returns camelCase `SolutionAvailability` JSON (`404` / `503` on error). `raw=1`: streams `application/zip` with `Content-Disposition` & `X-Radiant-Code-Sha256` (`403` pre-reveal, `404` missing, `501` in mock mode, `503` upstream error). |

---

## 5. Caching, Rate Limits, Live Polling & Error Handling

### Upstream Rate Limits vs. Next.js Data Cache

The validator enforces a rolling 60-second per-IP sliding window (`180 req/min` for `GET`/`HEAD`/`OPTIONS`, `30 req/min` for `POST`; `/health` exempt; `429` with `Retry-After` on overflow).

To protect shared NAT/Vercel egress IPs while keeping live pipelines responsive, [`src/lib/api/endpoints.ts`](../src/lib/api/endpoints.ts) splits reads into two tiers:

| Tier                                  | `revalidate` | Endpoints                                                                                                                                            |
| :------------------------------------ | :----------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Short-cached (`SHORT_REVALIDATE`)** | `30s`        | `/health`, `/v1/info`, `/v1/campaigns`, `/v1/campaigns/:id`, `/leader`, `/leader-history`, `/rounds/:id/evidence`, `/v1/weights`                     |
| **Live uncached (`LIVE_REVALIDATE`)** | `0s`         | `/rounds`, `/rounds/:ordinal`, `/rounds/:id`, `/entries/:id/report`, `/submissions`, `/submissions/:sha256`, `/score-progress`, `/logs`, `/solution` |

All dashboard routes export `export const dynamic = "force-dynamic"` at `src/app/dashboard/layout.tsx` so server-rendered views stay fresh across navigations.

### Live Client Polling

- **Page-level RSC refresh ([`LivePollHost`](../src/components/dashboard/live-poll.tsx)):** Calls `router.refresh()` when live activity is detected (`isLiveCampaignPage()`, `isLiveRound()`, or `!isTerminalState()`), pausing automatically when `document.hidden` and refreshing immediately on tab focus:
  - Campaign & Round pages: **10 seconds** (`ROUND_POLL_INTERVAL_MS = 10_000`)
  - Submission pages: **15 seconds** (`SUBMISSION_POLL_INTERVAL_MS = 15_000`)
- **Log streaming ([`SubmissionLogs`](../src/components/dashboard/submission-logs.tsx)):** Polls `/api/submissions/[sha256]/logs` every **15 seconds** while non-terminal.
- **Reveal deadline ([`SolutionArtifact`](../src/components/dashboard/solution-artifact.tsx)):** Schedules a single wake timer for `eligible_at` (chunked at 1 hour max) instead of continuously polling before reveal.

### Error Classification & Degraded UI States

[`src/lib/api/client.ts`](../src/lib/api/client.ts) wraps all non-2xx responses, timeouts (`DEFAULT_TIMEOUT_MS = 10_000`, `408`), and network failures (`502`) into `ApiError` ([`src/lib/api/errors.ts`](../src/lib/api/errors.ts)):

| Helper               | HTTP Statuses                     | Frontend Handling                                                                                                                                                                                                                                 |
| :------------------- | :-------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `isNotFound(err)`    | `404`                             | Triggers Next.js `notFound()` on campaign/round/submission detail pages; renders friendly `EmptyState` on `/dashboard/emissions` (no weights yet) and empty logs in `/api/.../logs`.                                                              |
| `isConflict(err)`    | `409`                             | Handled on `/rounds/[ordinal]/audit` to explain that evidence is only published after a round reaches `completed`.                                                                                                                                |
| `isUnavailable(err)` | `408`, `429`, `502`, `503`, `504` | Renders [`SectionUnavailable`](../src/components/dashboard/section-unavailable.tsx) without crashing sibling sections (e.g. Campaign header still renders if Rounds or Leaders fail independently), and keeps `LivePoll` enabled to auto-recover. |

---

## 6. Submission Pipeline States & Reason Codes

[`src/lib/api/types.ts`](../src/lib/api/types.ts) mirrors `RADiant-subnet`'s gate worker (`worker/pipeline.py`), round runner (`round/runner.py`), and `radiant_sdk/reasons.py`:

- **Phases (`SUBMISSION_PHASES`):**
  1. **Intake & Static Gates (`g0–g4`):** `pending` → `identity_ok` → `fetched` → `static_ok`
  2. **Weights & Dedup (`g5–g6`):** `weights_ok` → `stripped` → `unique`
  3. **Build, Qualify & Pin (`g7–g9`):** `built` → `qualified` → `pinned`
  4. **Round Evaluation:** `queued` → `in_round` → `scored`
- **Terminal states (`isTerminalState()`):** `scored`, `rejected`, `rejected_duplicate`, `infra_failed`.
- **Off-path / audit events:** `seeded_leader`, `round_infra_requeued`, `round_void_requeued`, `revealed`.
- **Retryable infrastructure reason codes (`INFRA_REASON_CODES`):** `GPU_UNAVAILABLE`, `SANDBOX_START_FAILED`, `HF_INFRA_ERROR`, `BUILD_INFRA_ERROR`, `STORAGE_UNAVAILABLE`, `WORKER_ERROR` — surfaced with warning styling (`Infrastructure Failure (Retryable)`) rather than blaming the miner.

---

## 7. Security, Privacy & Mock-Mode Parity

- **No medical imagery or DataHive metadata:** Only opaque study IDs, binary ground-truth labels, and 3-decimal predictions appear in settled audit evidence; no image URLs, pixels, or clinical findings ever enter the API or frontend.
- **No database or storage secrets in the frontend:** All S3 signing, DB queries, and pre-reveal masking remain inside `RADiant-subnet/api/server.py`.
- **Allowlisted download links:** Presigned S3 URLs are checked against `RADIANT_ARTIFACT_ALLOWED_HOSTS` (default `s3.hippius.com,127.0.0.1,localhost`) before rendering direct download links; Hugging Face links require valid `owner/repo` and hex revision strings.
- **Deterministic mock parity (`RADIANT_USE_MOCKS=1`):** [`src/lib/api/mocks.ts`](../src/lib/api/mocks.ts) synthesizes 100-item rounds whose reported `quality_score`, `quality_breakdown`, and `per_label_metrics` are computed directly via `auditRoundEntry()`, ensuring every route and audit check works offline and is regression-tested by `npm run test` ([`src/lib/api/__tests__/radiant.test.ts`](../src/lib/api/__tests__/radiant.test.ts)).
