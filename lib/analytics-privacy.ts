/**
 * Privacy rules for Google Analytics (GA4) hits.
 *
 * - Only the origin and pathname are ever reported: no query string, no hash.
 *   OAuth callbacks (`?code=...&state=...`) and any e-mail or token a URL might carry never leave the browser.
 * - Admin routes (`/admin` and everything below it) are not measured at all.
 * - Free-text fields (for example error messages) are redacted before they are sent.
 *
 * Keep the inline bootstrap in `index.html` aligned with `isAnalyticsExcludedPath`.
 */

export type AnalyticsLocation = {
  origin: string;
  pathname: string;
};

export type AnalyticsParams = Record<string, string | number | boolean | undefined>;

const EXCLUDED_PREFIXES = ["/admin"];
const MAX_TEXT_LENGTH = 150;

export function isAnalyticsExcludedPath(pathname: string): boolean {
  const normalized = (pathname || "/").toLowerCase();
  return EXCLUDED_PREFIXES.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`));
}

/** Path without query string or hash; `null` when the path must not be measured. */
export function sanitizeAnalyticsPath(pathname: string): string | null {
  if (isAnalyticsExcludedPath(pathname)) return null;
  const path = (pathname || "/").split(/[?#]/)[0] || "/";
  return path.startsWith("/") ? path : `/${path}`;
}

export function sanitizeAnalyticsLocation(
  location: AnalyticsLocation,
): { page_path: string; page_location: string } | null {
  const path = sanitizeAnalyticsPath(location.pathname);
  if (path === null) return null;
  return { page_path: path, page_location: `${location.origin}${path}` };
}

const EMAIL_PATTERN = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[^\s@<>()"',;:]+/g;
const SECRET_PARAM_PATTERN =
  /([?&#;\s]|^)(code|state|token|access_token|id_token|refresh_token|key|secret|password)=[^\s&#]+/gi;
const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g;

/** Redacts e-mails, OAuth parameters and tokens from free text and caps its length. */
export function redactAnalyticsText(value: unknown): string {
  const text = typeof value === "string" ? value : "";
  return text
    .replace(JWT_PATTERN, "[redacted]")
    .replace(BEARER_PATTERN, "Bearer [redacted]")
    .replace(SECRET_PARAM_PATTERN, "$1$2=[redacted]")
    .replace(EMAIL_PATTERN, "[email]")
    .slice(0, MAX_TEXT_LENGTH);
}

type GtagFunction = (command: "event", name: string, params: Record<string, unknown>) => void;

type AnalyticsWindow = {
  gtag?: GtagFunction;
  __gaMeasurementId?: string;
  location: AnalyticsLocation;
};

function currentWindow(): AnalyticsWindow | undefined {
  return typeof window === "undefined" ? undefined : (window as unknown as AnalyticsWindow);
}

/**
 * Sends a GA4 event with a sanitized page location. Does nothing when analytics is not loaded
 * or when the current page is excluded (admin).
 */
export function trackEvent(
  name: string,
  params: AnalyticsParams = {},
  target: AnalyticsWindow | undefined = currentWindow(),
): boolean {
  if (!target || typeof target.gtag !== "function" || !target.__gaMeasurementId) return false;
  const location = sanitizeAnalyticsLocation(target.location);
  if (!location) return false;
  target.gtag("event", name, { ...params, ...location, send_to: target.__gaMeasurementId });
  return true;
}

/** Turns GA4 collection off on excluded pages and on again elsewhere (documented `ga-disable-<id>` switch). */
export function syncAnalyticsCollection(target: AnalyticsWindow | undefined = currentWindow()): void {
  if (!target?.__gaMeasurementId) return;
  (target as unknown as Record<string, unknown>)[`ga-disable-${target.__gaMeasurementId}`] = isAnalyticsExcludedPath(
    target.location.pathname,
  );
}
