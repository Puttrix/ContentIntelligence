import { readFileSync } from "node:fs";
import type { FetchLike } from "../src/matomo-client.js";

/** tests/fixtures/matomo at the repo root, shared with the .NET provider's tests (US-1182). */
const FIXTURES = new URL("../../../../tests/fixtures/matomo/", import.meta.url);

/** A Matomo response from the shared fixtures, e.g. fixture("VisitsSummary.get/small.json"). */
export function fixture(path: string): string {
  return readFileSync(new URL(path, FIXTURES), "utf8");
}

export interface RecordedRequest {
  url: string;
  body: URLSearchParams;
  /** The raw form body, to check how values were encoded. */
  rawBody: string;
}

type Reply = string | { status: number; body?: string } | Error;

/**
 * Records every request and answers from a queue of canned replies (the last one repeats), or
 * from `respond` by request body, like FakeHttpMessageHandler in the .NET tests. A reply is
 * a JSON string (HTTP 200), a status with an optional body, or an Error to throw (a network failure).
 */
export class FakeMatomo {
  readonly requests: RecordedRequest[] = [];
  #calls = 0;

  constructor(private readonly replies: Reply[] = [], private readonly respond?: (body: URLSearchParams) => Reply) {}

  readonly fetch: FetchLike = async (url, init) => {
    const body = new URLSearchParams(init.body);
    this.requests.push({ url, body, rawBody: init.body });
    const reply = this.respond ? this.respond(body) : this.replies[Math.min(this.#calls++, this.replies.length - 1)];
    if (reply instanceof Error) throw reply;
    const { status, body: text } = typeof reply === "string" ? { status: 200, body: reply } : reply;
    return { ok: status >= 200 && status < 300, status, json: async () => JSON.parse(text ?? "null") };
  };

  /** The request bodies whose method is `method`. */
  bodies(method: string): URLSearchParams[] {
    return this.requests.map((r) => r.body).filter((b) => b.get("method") === method);
  }
}

export const options = { baseUrl: "https://matomo.example.test/", siteId: 1, apiToken: "test-token" };

// 23:30 UTC on Nov 4 is already Nov 5 in Stockholm (UTC+1): the site's "today".
export const lateEvening = () => new Date("2026-11-04T23:30:00Z");
