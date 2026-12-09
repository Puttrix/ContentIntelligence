/** A row of Matomo's Actions.getPageUrl(s): only the fields the provider reads. */
export interface MatomoPageRow extends Record<string, unknown> {
  label?: string;
  url?: string;
  bounce_rate?: string;
  exit_rate?: string;
}

/** The URL's path: absolute http(s) URLs lose scheme and host; query and fragment are dropped. */
export function toPath(url: string): string {
  let path: string;
  try {
    const absolute = new URL(url);
    path = absolute.protocol === "http:" || absolute.protocol === "https:" ? absolute.pathname : url.split(/[?#]/)[0];
  } catch {
    path = url.split(/[?#]/)[0];
  }
  return path.startsWith("/") ? path : "/" + path;
}

/**
 * The forms to try, in order: the path as given, its "/index" form, then the other trailing-slash
 * form (the root has no other form). Matomo matches Actions.getPageUrl on the path, but "/about"
 * and "/about/" are different pages to it, and it files "/about/" under "/about/index" (US-1156).
 */
export function pathCandidates(path: string): string[] {
  const candidates = [path, path.endsWith("/") ? path + "index" : path + "/index"];
  if (path !== "/") candidates.push(path.endsWith("/") ? path.replace(/\/+$/, "") : path + "/");
  return candidates;
}

/**
 * A real page, not a "<path> - Others" summary row (US-1155): Matomo's archives fold
 * low-traffic pages into those, and they carry no url.
 */
export function isPage(row: MatomoPageRow): boolean {
  return typeof row.url === "string";
}

/** Matomo's "35%" or "41.5%"; 0 when missing or unreadable. */
export function parsePercent(percent: unknown): number {
  if (typeof percent !== "string" || percent === "") return 0;
  const value = Number(percent.replace(/%+$/, ""));
  return Number.isFinite(value) ? value : 0;
}
