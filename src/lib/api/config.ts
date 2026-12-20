/**
 * Server-side RADiant validator API configuration.
 *
 * `RADIANT_API_URL` is read only on the server (via `apiFetch`).
 * Never expose it with a `NEXT_PUBLIC_` prefix.
 */

export const DEFAULT_API_URL = "http://127.0.0.1:8080";

/** Default request timeout for outbound API calls. */
export const DEFAULT_TIMEOUT_MS = 10_000;

export function getApiBaseUrl(): string {
  const raw = process.env.RADIANT_API_URL?.trim();
  if (!raw) return DEFAULT_API_URL;
  return raw.replace(/\/+$/, "");
}

export const DEFAULT_SITE_URL = "https://www.joinradiant.app";

/**
 * Public API URL displayed in copyable `radiant-sdk prepare --from` snippets
 * and `/llms.txt`.
 */
export function getPublicApiDisplayUrl(): string {
  const raw = process.env.RADIANT_PUBLIC_API_URL?.trim();
  if (raw) return raw.replace(/\/+$/, "");
  return getApiBaseUrl();
}

/**
 * Canonical public site URL for metadata, `robots.txt`, and `/llms.txt`.
 */
export function getSiteBaseUrl(fallbackOrigin?: string): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) return raw.replace(/\/+$/, "");
  if (fallbackOrigin) return fallbackOrigin.replace(/\/+$/, "");
  return DEFAULT_SITE_URL;
}
