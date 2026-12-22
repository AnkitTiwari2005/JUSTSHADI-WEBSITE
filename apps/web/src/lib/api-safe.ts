import { NextResponse } from "next/server";

/**
 * Last line of defence for every API route.
 *
 * An unexpected exception (a database blip, a driver error, a bug) used to escape the route handler, and Next.js
 * answered with an empty 500 page. Browsers then threw "Unexpected end of JSON input" and the person saw a broken
 * screen. `safeRoute` guarantees that EVERY failure is turned into a small, well-formed JSON body
 * `{ ok:false, error, code }` with an honest status code, while the real cause is logged on the server only
 * (never sent to the client).
 */

type PgLikeError = { code?: string; errno?: string; cause?: unknown; message?: string; digest?: string };

function codeOf(err: unknown): string {
  const e = err as PgLikeError | null;
  const inner = (e?.cause ?? null) as PgLikeError | null;
  return String(e?.code ?? inner?.code ?? e?.errno ?? inner?.errno ?? "");
}

/** Next.js uses thrown errors for redirect()/notFound(); those must keep propagating. */
function isNextControlFlow(err: unknown): boolean {
  const digest = (err as PgLikeError | null)?.digest;
  return typeof digest === "string" && (digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_HTTP_ERROR_FALLBACK") || digest === "NEXT_NOT_FOUND" || digest === "DYNAMIC_SERVER_USAGE");
}

const CONNECTION_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "EPIPE",
  "ENOTFOUND",
  "CONNECT_TIMEOUT",
  "CONNECTION_CLOSED",
  "CONNECTION_ENDED",
  "CONNECTION_DESTROYED",
  "57P01", // admin_shutdown
  "57P03", // cannot_connect_now
  "53300", // too_many_connections
  "08000",
  "08003",
  "08006",
]);

export type ApiFailure = { status: number; error: string; code: string };

/** Maps a thrown value to a safe client-facing failure. Exported for unit tests. */
export function describeApiFailure(err: unknown): ApiFailure {
  if (err instanceof Error && err.name === "PasswordHashBusyError") {
    return { status: 503, error: "The server is busy right now. Please try again in a few seconds.", code: "BUSY" };
  }
  const code = codeOf(err);
  if (err instanceof SyntaxError) {
    return { status: 400, error: "The request body is not valid JSON.", code: "BAD_REQUEST" };
  }
  if (code === "23505") {
    return { status: 409, error: "That record already exists.", code: "CONFLICT" };
  }
  if (code === "23503") {
    return { status: 409, error: "That record is linked to other data and cannot be changed this way.", code: "CONFLICT" };
  }
  if (code === "22P02" || code === "22007" || code === "22008" || code === "22003" || code === "22001") {
    return { status: 400, error: "One of the submitted values is not in a valid format.", code: "BAD_REQUEST" };
  }
  if (CONNECTION_CODES.has(code) || /DATABASE_URL is not configured/i.test(String((err as Error | null)?.message ?? ""))) {
    return { status: 503, error: "The service is temporarily unavailable. Please try again in a moment.", code: "UNAVAILABLE" };
  }
  return { status: 500, error: "Something went wrong on our side. Please try again in a moment.", code: "INTERNAL_ERROR" };
}

export function safeRoute<A extends unknown[]>(
  handler: (...args: A) => Response | Promise<Response>
): (...args: A) => Promise<Response> {
  return async (...args: A) => {
    try {
      return await handler(...args);
    } catch (err) {
      if (isNextControlFlow(err)) throw err;
      const failure = describeApiFailure(err);
      let route = "unknown";
      try {
        const first = args[0] as { url?: string; method?: string } | undefined;
        if (first && typeof first.url === "string") route = `${first.method ?? "?"} ${new URL(first.url).pathname}`;
      } catch {
        /* ignore */
      }
      // Log the real cause for operators; never echo it to the client.
      if (failure.code !== "BUSY") console.error(`[api] ${route} failed (${failure.code}):`, err instanceof Error ? err.message : err);
      return NextResponse.json(
        { ok: false, error: failure.error, code: failure.code },
        { status: failure.status, headers: { "Cache-Control": "private, no-store", ...(failure.status === 503 ? { "Retry-After": "5" } : {}) } }
      );
    }
  };
}
