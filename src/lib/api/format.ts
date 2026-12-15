/** Shared display helpers for RADiant dashboard digests, scores, and timestamps. */

export function truncateHash(value: string, head = 10, tail = 6): string {
  const cleaned = value.replace(/^sha256:/, "");
  const prefix = value.startsWith("sha256:") ? "sha256:" : "";
  if (cleaned.length <= head + tail + 1) return value;
  return `${prefix}${cleaned.slice(0, head)}…${cleaned.slice(-tail)}`;
}

export function truncateMiddle(value: string, head = 8, tail = 6): string {
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

/** Digest without its algorithm prefix, for columns where every row is sha256. */
export function truncateDigest(value: string, head = 8, tail = 6): string {
  return truncateMiddle(value.replace(/^sha256:/, ""), head, tail);
}

export function formatUtc(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return (
    new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date) + " UTC"
  );
}

export function formatUtcShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatUtcTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatScore(value: number, decimals = 4): string {
  if (!Number.isFinite(value)) return "—";
  const formatted = value.toFixed(decimals);
  return Number(formatted) === 0 ? (0).toFixed(decimals) : formatted;
}

export function formatPercent(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(decimals)}%`;
}

export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "$0.00";
  if (value < 0.01) return `$${value.toFixed(5)}`;
  return `$${value.toFixed(4)}`;
}

export function formatSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  if (seconds < 60) return `${seconds.toFixed(seconds < 10 ? 2 : 1)}s`;
  return formatDuration(seconds * 1000);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

/** Compact elapsed span, e.g. `2.8s`, `4m 12s`, `1h 31m`, `2d 04h`. */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) {
    return `${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)}s`;
  }
  const totalSeconds = Math.round(seconds);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (days > 0) return `${days}d ${String(hours).padStart(2, "0")}h`;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, "0")}m`;
  return `${minutes}m ${String(totalSeconds % 60).padStart(2, "0")}s`;
}

export function elapsedBetween(from: string, to: string): number | null {
  const start = new Date(from).getTime();
  const end = new Date(to).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return end - start;
}

/** Display label for a campaign's allowed GPU list (`null` means CPU-only). */
export function formatAllowedGpus(
  allowedGpus: readonly string[] | null
): string {
  if (allowedGpus === null) return "CPU only";
  return allowedGpus.length > 0 ? allowedGpus.join(" · ") : "—";
}

/** Display label for a submission's declared GPU (`null` means CPU-only once parsed). */
export function formatSubmissionGpu(sub: {
  gpu: string | null;
  cpus?: number | null;
  memory_mib?: number | null;
}): string {
  if (sub.gpu) return sub.gpu;
  if (sub.cpus != null || sub.memory_mib != null) return "CPU only";
  return "—";
}

/** Display label for a round entry's GPU (`null` means CPU-only execution). */
export function formatRoundEntryGpu(entry: {
  gpu_requested: string | null;
  gpu_observed: string | null;
}): string {
  return entry.gpu_observed || entry.gpu_requested || "CPU only";
}
