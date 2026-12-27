import { Cpu, GitBranch, ShieldCheck, Target } from "lucide-react";
import type { ReactNode } from "react";
import { CopyableMono } from "@/components/dashboard/copyable-mono";
import { Panel } from "@/components/dashboard/panel";
import {
  formatAllowedGpus,
  formatDuration,
  formatPercent,
  truncateHash,
  truncateMiddle,
} from "@/lib/api/format";
import {
  formatAnchorMargin,
  formatCompactPercent,
  formatQualityFloor,
  formatWeightPercent,
  isQualityGatedScoringRule,
  minCrownQualityFor,
} from "@/lib/api/scoring";
import { cn } from "@/lib/cn";
import type { Campaign } from "@/lib/api/types";

function Row({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("min-w-0 px-5 py-3.5", className)}>
      <p className="text-label font-semibold tracking-label text-muted uppercase">
        {label}
      </p>
      <div className="mt-1.5 min-w-0 font-mono text-body-sm wrap-break-word text-foreground">
        {children}
      </div>
    </div>
  );
}

function GridTile(props: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-surface-subtle/65 px-4 py-3.5">
      <p className="text-label font-semibold tracking-label text-muted uppercase">
        {props.label}
      </p>
      <div className="mt-1.5 min-w-0 font-mono text-body-sm wrap-break-word text-foreground">
        {props.children}
      </div>
    </div>
  );
}

export function CampaignMetadata({
  campaign,
  feeCurrency,
}: {
  campaign: Campaign;
  feeCurrency: string;
}) {
  const { manifest } = campaign;
  const {
    scoring_rule: rule,
    limits,
    hardware,
    rounds,
    gates,
    emission_rule,
  } = manifest;

  const qPct = rule.weights.quality * 100;
  const sPct = rule.weights.speed * 100;
  const cPct = rule.weights.cost * 100;
  const qLabel = formatWeightPercent(rule.weights.quality);
  const sLabel = formatWeightPercent(rule.weights.speed);
  const cLabel = formatWeightPercent(rule.weights.cost);
  const minCrownQ = minCrownQualityFor(rule);
  const qualityGated = isQualityGatedScoringRule(rule);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Panel icon={Target} tone="accent" title="Scoring Rule & Objective">
          <Row label="Composite weights">
            <div className="space-y-2">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="bg-accent"
                  style={{ width: `${qPct}%` }}
                  title={`Quality ${qLabel}`}
                />
                <div
                  className="bg-emerald"
                  style={{ width: `${sPct}%` }}
                  title={`Speed ${sLabel}`}
                />
                <div
                  className="bg-gold"
                  style={{ width: `${cPct}%` }}
                  title={`Cost ${cLabel}`}
                />
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 font-sans text-caption text-secondary tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-accent" />
                  Quality {qLabel}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-emerald" />
                  Speed {sLabel}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-gold" />
                  Cost {cLabel}
                </span>
              </div>
            </div>
          </Row>
          <Row label="Quality metric">
            {(() => {
              const ruleMaxFpr =
                rule.metric === "auroc"
                  ? (rule.max_fpr ?? 1.0)
                  : (rule.auroc?.max_fpr ?? 1.0);
              const aucMetricLabel = ruleMaxFpr < 1 ? "pAUROC" : "AUROC";
              return (
                <span className="text-secondary">
                  {rule.metric} (overtake ε = {rule.overtake_epsilon}
                  {rule.min_overtake_pauroc_gain !== undefined &&
                  rule.min_overtake_pauroc_gain > 0
                    ? ` · Δ${aucMetricLabel} ${
                        rule.min_overtake_error_reduction !== undefined &&
                        rule.min_overtake_error_reduction > 0
                          ? `> 0, ≥ min(+${rule.min_overtake_pauroc_gain}, ${formatCompactPercent(rule.min_overtake_error_reduction)} error reduction)`
                          : `≥ +${rule.min_overtake_pauroc_gain}`
                      }${
                        qualityGated && rule.clinical_overtake_quality_only
                          ? " & Q > leader.Q (quality-only)"
                          : rule.require_non_regressing_quality
                            ? " & non-regressing Q"
                            : ""
                      }`
                    : rule.require_non_regressing_quality
                      ? " · non-regressing Q"
                      : ""}
                  {rule.efficiency_overtake
                    ? ` or ≥${rule.efficiency_overtake.min_speedup_ratio}× speed / ≥${rule.efficiency_overtake.min_cost_reduction_ratio}× cost (ΔQ ≥ -${rule.efficiency_overtake.max_quality_drop}, Δ${aucMetricLabel} ≥ -${rule.efficiency_overtake.max_pauroc_drop}${
                        rule.efficiency_overtake.max_label_pauroc_drop !==
                        undefined
                          ? `, per-label Δ${aucMetricLabel} ≥ -${rule.efficiency_overtake.max_label_pauroc_drop}`
                          : ""
                      }${
                        rule.efficiency_overtake.max_label_q_drop !== undefined
                          ? `, per-label Δq ≥ -${rule.efficiency_overtake.max_label_q_drop}`
                          : ""
                      })`
                    : ""}
                  {minCrownQ !== null
                    ? ` · min crown Q ≥ ${formatQualityFloor(minCrownQ)}`
                    : ""}
                  {rule.anchor_quality_margin !== undefined
                    ? ` · anchor margin ${formatAnchorMargin(rule.anchor_quality_margin)}`
                    : ""}
                  )
                </span>
              );
            })()}
          </Row>
          {qualityGated || rule.efficiency_scaling === "log_ratio" ? (
            <Row label="Scoring rule">
              <span className="text-secondary">
                {rule.name ?? "weighted_quality_speed_cost_v1"} (
                {qualityGated
                  ? "speed & cost quality-gated by Q"
                  : "linear additive Q + S + C"}
                {qualityGated &&
                rule.metric_aggregation === "geometric" &&
                rule.label_aggregation === "geometric"
                  ? " · geometric metric & label mean"
                  : qualityGated && rule.metric_aggregation === "geometric"
                    ? " · geometric metric mean"
                    : qualityGated && rule.label_aggregation === "geometric"
                      ? " · geometric label mean"
                      : ""}
                {qualityGated && rule.healthy_negative_weight !== undefined
                  ? ` · ${Math.round(rule.healthy_negative_weight * 100)}/${Math.round((1 - rule.healthy_negative_weight) * 100)} neg weighting`
                  : ""}
                {rule.efficiency_scaling === "log_ratio"
                  ? " · log-ratio S/C scaling"
                  : ""}
                )
              </span>
            </Row>
          ) : null}
          {rule.auroc ? (
            <Row
              label={
                rule.auroc.max_fpr !== undefined && rule.auroc.max_fpr < 1
                  ? `pAUROC (FPR ≤ ${rule.auroc.max_fpr})`
                  : "AUROC component"
              }
            >
              {(() => {
                const c = rule.auroc.curve ?? rule.curve;
                return (
                  <span className="tabular-nums text-secondary">
                    weight {formatPercent(rule.auroc.weight, 0)}
                    {c ? (
                      <>
                        {" "}
                        · chance {c.chance} · knee {c.knee} → {c.knee_value} (
                        {c.lower_curvature && c.lower_curvature > 1
                          ? `α=${c.lower_curvature}, `
                          : ""}
                        p={c.curvature})
                      </>
                    ) : null}
                  </span>
                );
              })()}
            </Row>
          ) : null}
          {rule.fbeta ? (
            <Row label="Chance-adjusted F-beta">
              {(() => {
                const c = rule.fbeta.curve ?? rule.curve;
                return (
                  <span className="tabular-nums text-secondary">
                    weight {formatPercent(rule.fbeta.weight, 0)} · β=
                    {rule.fbeta.beta} · threshold {rule.fbeta.threshold}
                    {rule.fbeta.target_prevalence !== undefined
                      ? ` · π*=${formatPercent(rule.fbeta.target_prevalence, 0)}`
                      : ""}
                    {c ? ` · knee ${c.knee} → ${c.knee_value}` : ""}
                  </span>
                );
              })()}
            </Row>
          ) : null}
          <Row label="Clinical labels">
            <div className="flex flex-wrap gap-1.5 font-sans">
              {campaign.labels.map((label) => (
                <span
                  key={label}
                  className="inline-flex rounded-full border border-accent/25 bg-accent-dim/75 px-2.5 py-0.5 text-caption font-medium text-accent capitalize"
                >
                  {label}
                </span>
              ))}
            </div>
          </Row>
        </Panel>

        <Panel icon={Cpu} tone="emerald" title="Hardware, Sandbox & Rounds">
          <Row label="Allowed GPUs">
            <span className="text-secondary">
              {formatAllowedGpus(hardware.allowed_gpus)}
            </span>
          </Row>
          <Row label="CPU / RAM limits">
            <span className="tabular-nums text-secondary">
              {hardware.max_cpus} vCPU ·{" "}
              {(hardware.max_memory_mib / 1024).toFixed(0)} GiB RAM
            </span>
          </Row>
          <Row label="Archive & image caps">
            <span className="tabular-nums text-secondary">
              ZIP {limits.max_solution_zip_mb} MB · Unzipped{" "}
              {limits.max_solution_unzipped_mb} MB · Weights{" "}
              {limits.max_weights_mb} MB · Image {limits.image_cap_gb} GB
            </span>
          </Row>
          <Row label="Timeouts">
            <span className="tabular-nums text-secondary">
              Build {formatDuration(limits.modal_build_timeout_s * 1000)} · Load{" "}
              {limits.model_load_timeout_s}s · Eval min{" "}
              {limits.eval_timeout_min_s}s (
              {limits.eval_timeout_per_megapixel_s}s/MP)
            </span>
          </Row>
          <Row label="Round sampling">
            <span className="tabular-nums text-secondary">
              {rounds.round_sample_size} studies/round · ≥
              {rounds.min_positives_per_label} pos / ≥
              {rounds.min_negatives_per_label} neg per label
              {rounds.sampling?.min_normal_studies
                ? ` · ≥${rounds.sampling.min_normal_studies} all-zero`
                : ""}
              {rounds.sampling?.fill_mode === "normal_first"
                ? " (normal-first)"
                : ""}{" "}
              · cohort {rounds.round_size}–{rounds.round_max_size}
            </span>
          </Row>
        </Panel>
      </div>

      <Panel
        icon={GitBranch}
        tone="neutral"
        title="Pinned Manifest & Provenance"
        bodyClassName="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0"
      >
        <GridTile label="Manifest hash">
          <CopyableMono
            value={campaign.manifest_hash}
            display={truncateHash(campaign.manifest_hash)}
          />
        </GridTile>
        <GridTile label="Solution base class">
          <CopyableMono
            value={manifest.solution.base_class}
            display={manifest.solution.base_class}
          />
        </GridTile>
        <GridTile label="Required SDK">
          <span className="text-secondary">
            radiant-sdk {manifest.solution.sdk_version}
          </span>
        </GridTile>
        <GridTile label="Harness contract">
          <span className="text-secondary">
            {manifest.harness.input_dtype ?? "uint16"} ·{" "}
            {manifest.harness.max_batch_size != null
              ? `max batch ${manifest.harness.max_batch_size}`
              : "single-image /inference (3 shuffled passes)"}{" "}
            · {manifest.harness.prediction_decimals} decimals
          </span>
        </GridTile>
        <GridTile label="Gate rules">
          <span className="text-secondary">
            {gates.weights_formats.join(", ") || "safetensors"} ·{" "}
            {gates.obfuscation_rules ?? "radiant-v1"}
          </span>
        </GridTile>
        <GridTile label="Emission rule">
          <span className="tabular-nums text-secondary">
            {emission_rule.name}: {formatPercent(emission_rule.start_weight, 1)}{" "}
            → {formatPercent(emission_rule.floor_weight, 1)} /{" "}
            {emission_rule.decay_blocks.toLocaleString("en-US")} blocks
          </span>
        </GridTile>
        <GridTile label="Data pool">
          <span className="text-secondary">
            {manifest.data_pool.source} · {manifest.data_pool.api_version}
            {manifest.data_pool.positive_certainty.length > 0
              ? ` · positive: ${manifest.data_pool.positive_certainty.join(", ")}`
              : ""}
          </span>
        </GridTile>
        <GridTile label="Manifest format">
          <span className="text-secondary">
            v{manifest.manifest_version} · format {manifest.solution.format}
          </span>
        </GridTile>
        <GridTile label="Opened at block">
          {campaign.opened_at_block !== null ? (
            <CopyableMono
              value={String(campaign.opened_at_block)}
              display={campaign.opened_at_block.toLocaleString("en-US")}
            />
          ) : (
            <span className="text-muted">—</span>
          )}
        </GridTile>
      </Panel>

      <Panel
        icon={ShieldCheck}
        tone="gold"
        title="Submission Fee History"
        meta={`${campaign.submission_fee_history.length} entr${campaign.submission_fee_history.length === 1 ? "y" : "ies"}`}
      >
        {campaign.submission_fee_history.map((entry) => (
          <div
            key={entry.effective_from_block}
            className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 font-mono text-body-sm"
          >
            <div className="flex items-center gap-3">
              <span className="rounded-md bg-gold-dim px-2 py-0.5 font-semibold text-gold tabular-nums">
                {entry.amount_tao} {feeCurrency}
              </span>
              <span className="text-muted">
                from block {entry.effective_from_block.toLocaleString("en-US")}
              </span>
            </div>
            <CopyableMono
              value={entry.recipient}
              display={truncateMiddle(entry.recipient, 10, 8)}
            />
          </div>
        ))}
      </Panel>
    </div>
  );
}
