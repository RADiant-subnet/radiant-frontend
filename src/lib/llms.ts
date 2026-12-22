import { formatAllowedGpus } from "@/lib/api/format";
import {
  isActiveCampaignStatus,
  type Campaign,
  type InfoResponse,
} from "@/lib/api/types";
import { campaignHref } from "@/lib/routes";

export function renderLlmsTxt(args: {
  siteUrl: string;
  apiUrl: string;
  info: InfoResponse | null;
  campaigns: Campaign[] | null;
}): string {
  const { siteUrl, apiUrl, info, campaigns } = args;
  const activeCampaigns = (campaigns ?? []).filter((c) =>
    isActiveCampaignStatus(c.status)
  );
  const exampleId = activeCampaigns[0]?.campaign_id ?? "<campaign_id>";

  const lines: string[] = [
    "# RADiant Dashboard",
    "",
    "> Public dashboard for the RADiant Bittensor chest X-ray classification subnet. AI agents do not need a web browser or screenshots to inspect campaigns, rounds, entry breakdowns, logs, reveals, or Audit Explorer diagnostics — use the structured JSON/Markdown endpoints below.",
    "",
  ];

  if (info || activeCampaigns.length > 0) {
    lines.push("## Live Network & Active Campaigns", "");
    if (info) {
      lines.push(
        `- Network: \`${info.network}\` · NetUID: \`${info.netuid}\` · Fee currency: \`${info.fee_currency}\` · Supported SDK: \`${info.sdk_versions.join(", ") || "unknown"}\``
      );
    }
    for (const c of activeCampaigns) {
      lines.push(
        `- **\`${c.campaign_id}\`** (${c.status}) — ${c.title} | Labels: ${c.labels.join(", ")} | GPUs: ${formatAllowedGpus(c.allowed_gpus)} | [Dashboard](${siteUrl}${campaignHref(c.campaign_id)}) | [Manifest JSON](${apiUrl}/v1/campaigns/${encodeURIComponent(c.campaign_id)}) | [Latest Round JSON](${apiUrl}/v1/campaigns/${encodeURIComponent(c.campaign_id)}/rounds/latest)`
      );
    }
    lines.push("");
  }

  lines.push(
    "## Round Audit Explorer API (No Browser Needed)",
    "",
    "The browser Audit Explorer computes per-pathology pAUROC/AUROC, F-beta, confusion matrices (TP/FP/FN/TN, sensitivity, weighted specificity, clinic PPV), healthy vs. other-disease negative stratification, competing-pathology false positives, multi-label healthy false-referral rates, head-collapse pairwise correlations, and recomputed Q verification.",
    "",
    "Fetch the exact same computed breakdown for all entries and all pathologies in one request:",
    "",
    `- **JSON (default):** \`GET ${siteUrl}/api/campaigns/{campaign_id}/rounds/{round_ordinal}/audit\``,
    `- **Markdown (compact for LLMs):** \`GET ${siteUrl}/api/campaigns/{campaign_id}/rounds/{round_ordinal}/audit?format=markdown\` (or send \`Accept: text/markdown\`)`,
    "- **Optional query params:** `entry=<entry_id>` (single contender), `label=<pathology>` (single label), `threshold=<0..1>` (custom operating threshold), `include_roc=1` (include full ROC points; omitted by default).",
    `- **Example:** \`curl -s "${siteUrl}/api/campaigns/${encodeURIComponent(exampleId)}/rounds/1/audit?format=markdown"\``,
    "- Returns `409` if the round is still running or void (evidence is published only after `completed`).",
    "",
    `## Direct Validator API (${apiUrl})`,
    "",
    `All campaign, round, submission, log, reveal, pricing, and emission data is served directly as JSON from the public validator API (OpenAPI schema at [\`${apiUrl}/openapi.json\`](${apiUrl}/openapi.json)):`,
    "",
    `- \`GET ${apiUrl}/v1/info\` — Active Bittensor network, netuid, SDK versions, fee currency`,
    `- \`GET ${apiUrl}/v1/pricing\` — Locked Modal Sandbox GPU/CPU/RAM pricing schedules`,
    `- \`GET ${apiUrl}/v1/campaigns?include_drafts=false\` — List public campaigns`,
    `- \`GET ${apiUrl}/v1/campaigns/{campaign_id}\` — Full campaign manifest, scoring rule, hardware caps, fees, reveal policy`,
    `- \`GET ${apiUrl}/v1/campaigns/{campaign_id}/rounds\` — Paginated rounds + queued challenger progress`,
    `- \`GET ${apiUrl}/v1/campaigns/{campaign_id}/rounds/latest\` — Full scorecard for the latest round`,
    `- \`GET ${apiUrl}/v1/campaigns/{campaign_id}/rounds/{round_ordinal}\` — Full scorecard by 1-based round ordinal`,
    `- \`GET ${apiUrl}/v1/rounds/{round_id}/entries/{entry_id}/report\` — Single-entry quality breakdown, per-label metrics, timings & cost`,
    `- \`GET ${apiUrl}/v1/campaigns/{campaign_id}/rounds/{round_ordinal}/evidence\` — Raw settled per-item audit evidence (opaque IDs, ground-truth labels, 3-decimal predictions)`,
    `- \`GET ${apiUrl}/v1/campaigns/{campaign_id}/leader\` — Current crown holder`,
    `- \`GET ${apiUrl}/v1/campaigns/{campaign_id}/leader-history\` — Chronological crown timeline`,
    `- \`GET ${apiUrl}/v1/campaigns/{campaign_id}/score-progress\` — Per-round score progression series`,
    `- \`GET ${apiUrl}/v1/campaigns/{campaign_id}/submissions\` — Filterable, paginated submissions`,
    `- \`GET ${apiUrl}/v1/campaigns/{campaign_id}/submissions/{sha256}\` — Gate timeline (g0–g9), round entries & intake rejections`,
    `- \`GET ${apiUrl}/v1/submissions/{sha256}/logs\` — Modal build & gate g8 qualification stdout/stderr logs`,
    `- \`GET ${apiUrl}/v1/campaigns/{campaign_id}/submissions/{sha256}/solution\` — Reveal status, public HF weights & download URL (\`?raw=1\` streams verified code ZIP)`,
    `- \`GET ${apiUrl}/v1/weights\` — Latest owner weight vector & per-campaign emission shares`,
    "",
    "## Dashboard URL to Structured Endpoint Mapping",
    "",
    "| Dashboard URL | Direct Machine-Readable Equivalent |",
    "| :--- | :--- |",
    `| \`${siteUrl}/dashboard\` | \`GET ${apiUrl}/v1/campaigns?include_drafts=false\` + \`GET ${apiUrl}/v1/weights\` |`,
    `| \`${siteUrl}/dashboard/campaigns/{id}\` | \`GET ${apiUrl}/v1/campaigns/{id}\` + \`/rounds\` + \`/leader\` + \`/score-progress\` |`,
    `| \`${siteUrl}/dashboard/campaigns/{id}/rounds/{ordinal}\` | \`GET ${apiUrl}/v1/campaigns/{id}/rounds/{ordinal}\` |`,
    `| \`${siteUrl}/dashboard/campaigns/{id}/rounds/{ordinal}/entries/{entryId}\` | \`GET ${apiUrl}/v1/rounds/{round_id}/entries/{entryId}/report\` |`,
    `| \`${siteUrl}/dashboard/campaigns/{id}/rounds/{ordinal}/audit\` | \`GET ${siteUrl}/api/campaigns/{id}/rounds/{ordinal}/audit?format=markdown\` (or JSON default) |`,
    `| \`${siteUrl}/dashboard/campaigns/{id}/submissions/{sha256}\` | \`GET ${apiUrl}/v1/campaigns/{id}/submissions/{sha256}\` + \`/logs\` + \`/solution\` |`,
    `| \`${siteUrl}/dashboard/emissions\` | \`GET ${apiUrl}/v1/weights\` |`,
    "",
    "## Miner SDK & Documentation",
    "",
    "- [RADiant SDK Agent Quickstart (AGENTS.md)](https://github.com/RADiant-subnet/RADiant-subnet/blob/main/radiant_sdk/AGENTS.md)",
    "- [Validator Public API Reference](https://github.com/RADiant-subnet/RADiant-subnet/blob/main/docs/api-reference.md)",
    "- [Miner Modeling Resources](https://github.com/RADiant-subnet/RADiant-subnet/blob/main/radiant_sdk/docs/miner-resources.md)",
    ""
  );

  return lines.join("\n");
}
