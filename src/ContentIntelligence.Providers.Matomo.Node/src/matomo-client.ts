/** Where and as whom to call Matomo. `apiToken` must be a read-only token; it is never logged or put in a URL. */
export interface MatomoOptions {
  baseUrl: string;
  siteId: number;
  apiToken: string;
}

/** Matomo answered with its {"result":"error"} object, e.g. for an invalid token. */
export class MatomoApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MatomoApiError";
  }
}

/** Shown to editors when Matomo runs out of time building a report (US-1382), as in the .NET provider. */
export const TIME_LIMIT_MESSAGE =
  "Matomo took too long to build this report. Try a shorter period, or ask your Matomo administrator to process reports by cron.";

/** Matomo passed PHP's time limit ("Maximum execution time ... exceeded"); retrying doesn't help (US-1382). */
export class MatomoTimeLimitError extends MatomoApiError {
  readonly code = "matomoTimeLimit";
  constructor() {
    super(TIME_LIMIT_MESSAGE);
    this.name = "MatomoTimeLimitError";
  }
}

/** Whether a Matomo answer is PHP's time-limit error: an HTML page, or text where JSON should be. */
export const isTimeLimit = (body: string) => /maximum execution time/i.test(body);

export type FetchLike = (url: string, init: { method: "POST"; headers: Record<string, string>; body: string }) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;

/** As the .NET provider's Polly policy: network errors, 408 and 5xx are retried 3 times, after 2, 4 and 8 s. */
const ATTEMPTS = 4;
const isTransient = (status: number) => status === 408 || status >= 500;

/**
 * Calls the Matomo Reporting API. The token goes in the POST body, never the query string,
 * so it can't end up in web server access logs (Matomo's own recommendation).
 */
export class MatomoClient {
  readonly #options: MatomoOptions;
  readonly #fetch: FetchLike;
  readonly #retryBaseMs: number;

  /** `retryBaseMs` is 1000 in production (2, 4, 8 s); tests pass 0. */
  constructor(options: MatomoOptions, fetchImpl: FetchLike = fetch as unknown as FetchLike, retryBaseMs = 1000) {
    this.#options = options;
    this.#fetch = fetchImpl;
    this.#retryBaseMs = retryBaseMs;
  }

  /** POSTs one API method and returns Matomo's JSON; throws MatomoApiError on Matomo's error object. */
  async report<T = unknown>(method: string, parameters: Record<string, string> = {}): Promise<T> {
    const body = new URLSearchParams({
      ...parameters,
      module: "API",
      method,
      idSite: String(this.#options.siteId),
      format: "JSON",
      token_auth: this.#options.apiToken,
    }).toString();
    const url = this.#options.baseUrl.replace(/\/+$/, "") + "/index.php";

    for (let attempt = 1; ; attempt++) {
      let response;
      try {
        response = await this.#fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body,
        });
      } catch (error) {
        if (attempt < ATTEMPTS) {
          await this.#wait(attempt);
          continue;
        }
        throw error;
      }
      const text = await response.text();
      if (isTimeLimit(text) && (!response.ok || !looksLikeJson(text))) throw this.#timeLimit(method, parameters);
      if (!response.ok) {
        if (isTransient(response.status) && attempt < ATTEMPTS) {
          await this.#wait(attempt);
          continue;
        }
        throw new Error(`Matomo ${method} failed: HTTP ${response.status}`);
      }

      const json: unknown = JSON.parse(text);
      if (isErrorObject(json)) throw new MatomoApiError(`Matomo API error: ${json.message ?? ""}`);
      return json as T;
    }
  }

  #timeLimit(method: string, parameters: Record<string, string>) {
    console.warn(
      `Content Intelligence: Matomo ran out of time building ${method} for site ${this.#options.siteId}, ` +
        `period ${parameters.period ?? "-"}/${parameters.date ?? "-"}; processing reports by cron avoids this.`,
    );
    return new MatomoTimeLimitError();
  }

  #wait(attempt: number) {
    return new Promise((resolve) => setTimeout(resolve, this.#retryBaseMs * 2 ** attempt));
  }
}

function looksLikeJson(text: string) {
  const first = text.trimStart()[0];
  return first === "{" || first === "[" || first === '"';
}

function isErrorObject(json: unknown): json is { result: "error"; message?: string } {
  return typeof json === "object" && json !== null && !Array.isArray(json) && (json as { result?: unknown }).result === "error";
}

/** Matomo has sent counters both as numbers and as numeric strings; a missing counter is 0. */
export function readInt(row: Record<string, unknown>, name: string): number {
  const value = row[name];
  if (value === undefined || value === null) return 0;
  return typeof value === "string" ? parseInt(value, 10) : Number(value);
}
