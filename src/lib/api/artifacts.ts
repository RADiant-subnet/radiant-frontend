/**
 * Allowlist check for presigned S3 solution download URLs returned by the API.
 */

const DEFAULT_ALLOWED_HOSTS = new Set([
  "s3.hippius.com",
  "127.0.0.1",
  "localhost",
]);

function allowedHosts(): Set<string> {
  const raw = process.env.RADIANT_ARTIFACT_ALLOWED_HOSTS?.trim();
  if (!raw) return DEFAULT_ALLOWED_HOSTS;
  return new Set(
    raw
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isSafeArtifactUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    const hosts = allowedHosts();
    return (
      hosts.has(host) ||
      [...hosts].some((allowed) => host.endsWith(`.${allowed}`))
    );
  } catch {
    return false;
  }
}

export function isSafeHuggingFaceRepo(
  repo: string | null | undefined
): boolean {
  if (!repo) return false;
  return /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(repo);
}

export function huggingFaceTreeHref(
  repo: string,
  revision?: string | null
): string | null {
  if (!isSafeHuggingFaceRepo(repo)) return null;
  if (revision && /^[0-9a-fA-F]{7,64}$/.test(revision)) {
    return `https://huggingface.co/${repo}/tree/${revision}`;
  }
  return `https://huggingface.co/${repo}`;
}
