import { Cpu, GitBranch, ShieldCheck, Target } from "lucide-react";
import type { ReactNode } from "react";
import { CopyableMono } from "@/components/dashboard/copyable-mono";
import { Panel } from "@/components/dashboard/panel";
import {
  formatDuration,
  formatPercent,
  truncateHash,
  truncateMiddle,
} from "@/lib/api/format";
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
    <div className={cn("min-w-0 px-4 py-3", className)}>
      <p className="font-mono text-caption uppercase tracking-caps text-muted">
        {label}
      </p>
      <div className="mt-1.5 min-w-0 font-mono text-body wrap-break-word text-foreground">
        {children}
      </div>
    </div>
  );
}

function GridRow(props: { label: string; children: ReactNode }) {
  return <Row {...props} className="bg-background" />;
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

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Panel icon={Target} title="Scoring Rule & Objective">
          <Row label="Composite weights">
            <span className="tabular-nums text-secondary">
              Quality {formatPercent(rule.weights.quality, 0)} · Speed{" "}
              {formatPercent(rule.weights.speed, 0)} · Cost{" "}
              {formatPercent(rule.weights.cost, 0)}
            </span>
          </Row>
          <Row label="Quality metric">
            <span className="text-secondary">
              {rule.metric} (overtake ε = {rule.overtake_epsilon})
            </span>
          </Row>
          {rule.auroc ? (
            <Row label="AUROC component">
              <span className="tabular-nums text-secondary">
                weight {formatPercent(rule.auroc.weight, 0)} · chance{" "}
                {rule.auroc.curve.chance} · knee {rule.auroc.curve.knee} →{" "}
                {rule.auroc.curve.knee_value} (p={rule.auroc.curve.curvature})
              </span>
            </Row>
          ) : null}
          {rule.fbeta ? (
            <Row label="Chance-adjusted F-beta">
              <span className="tabular-nums text-secondary">
                weight {formatPercent(rule.fbeta.weight, 0)} · β=
                {rule.fbeta.beta} · threshold {rule.fbeta.threshold} · knee{" "}
                {rule.fbeta.curve.knee} → {rule.fbeta.curve.knee_value}
              </span>
            </Row>
          ) : null}
          <Row label="Clinical labels">
            <div className="flex flex-wrap gap-1.5">
              {campaign.labels.map((label) => (
                <span
                  key={label}
                  className="inline-flex border border-accent/40 bg-accent-dim px-2 py-0.5 text-caption text-accent"
                >
                  {label}
                </span>
              ))}
            </div>
          </Row>
        </Panel>

        <Panel icon={Cpu} title="Hardware, Sandbox & Rounds">
          <Row label="Allowed GPUs">
            <span className="text-secondary">
              {hardware.allowed_gpus.join(" · ") || "—"}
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
              {rounds.min_negatives_per_label} neg per label · cohort{" "}
              {rounds.round_size}–{rounds.round_max_size}
            </span>
          </Row>
        </Panel>
      </div>

      <Panel
        icon={GitBranch}
        title="Pinned Manifest & Provenance"
        bodyClassName="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0"
      >
        <GridRow label="Manifest hash">
          <CopyableMono
            value={campaign.manifest_hash}
            display={truncateHash(campaign.manifest_hash)}
          />
        </GridRow>
        <GridRow label="Solution base class">
          <CopyableMono
            value={manifest.solution.base_class}
            display={manifest.solution.base_class}
          />
        </GridRow>
        <GridRow label="Required SDK">
          <span className="text-secondary">
            radiant-sdk {manifest.solution.sdk_version}
          </span>
        </GridRow>
        <GridRow label="Harness contract">
          <span className="text-secondary">
            {manifest.harness.input_dtype ?? "uint16"} · max batch{" "}
            {manifest.harness.max_batch_size} ·{" "}
            {manifest.harness.prediction_decimals} decimals
          </span>
        </GridRow>
        <GridRow label="Gate rules">
          <span className="text-secondary">
            {gates.weights_formats.join(", ") || "safetensors"} ·{" "}
            {gates.obfuscation_rules ?? "radiant-v1"}
          </span>
        </GridRow>
        <GridRow label="Emission rule">
          <span className="tabular-nums text-secondary">
            {emission_rule.name}: {formatPercent(emission_rule.start_weight, 1)}{" "}
            → {formatPercent(emission_rule.floor_weight, 1)} /{" "}
            {emission_rule.decay_blocks.toLocaleString("en-US")} blocks
          </span>
        </GridRow>
        <GridRow label="Data pool">
          <span className="text-secondary">
            {manifest.data_pool.source} · {manifest.data_pool.api_version}
          </span>
        </GridRow>
        <GridRow label="Manifest format">
          <span className="text-secondary">
            v{manifest.manifest_version} · format {manifest.solution.format}
          </span>
        </GridRow>
        <GridRow label="Opened at block">
          {campaign.opened_at_block !== null ? (
            <CopyableMono
              value={String(campaign.opened_at_block)}
              display={campaign.opened_at_block.toLocaleString("en-US")}
            />
          ) : (
            <span className="text-muted">—</span>
          )}
        </GridRow>
      </Panel>

      <Panel
        icon={ShieldCheck}
        title="Submission Fee History"
        meta={`${campaign.submission_fee_history.length} entr${campaign.submission_fee_history.length === 1 ? "y" : "ies"}`}
      >
        {campaign.submission_fee_history.map((entry) => (
          <div
            key={entry.effective_from_block}
            className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 font-mono text-body"
          >
            <div className="flex items-center gap-3">
              <span className="text-foreground tabular-nums">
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
