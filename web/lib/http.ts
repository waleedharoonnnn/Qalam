import type { z } from "zod";
import { AIOutputError } from "./ai";
import { PoolBusyError } from "./keypool";
import type { LimitResult } from "./ratelimit";
import { InstallId, type ErrorCode, type ErrorResponse } from "./schemas";

const MESSAGES: Record<ErrorCode, string> = {
  limit: "You've used today's free lookups. Come back tomorrow or add your own free Groq key in settings.",
  busy: "Qalam is busy right now. Please try again in a minute.",
  invalid: "Qalam couldn't read that request. Try selecting a single word or a shorter phrase.",
  offline: "Qalam can't reach its servers right now. Please try again shortly.",
};

const STATUS: Record<ErrorCode, number> = { limit: 429, busy: 503, invalid: 400, offline: 503 };

/** Thrown by handlers when a rate limit is hit. */
export class LimitError extends Error {
  constructor(readonly resetAt: number) {
    super("Rate limit reached");
    this.name = "LimitError";
  }
}

export function enforce(result: LimitResult): void {
  if (!result.success) throw new LimitError(result.resetAt);
}

// ─── CORS ────────────────────────────────────────────────────────────────────

/**
 * Allowed: the site's own origin and the extension origin(s). ALLOWED_EXTENSION_ORIGIN
 * may list several, comma-separated (e.g. the store build and an unpacked dev build).
 */
function allowedOrigins(req: Request): string[] {
  const own = new URL(req.url).origin;
  const ext = (process.env.ALLOWED_EXTENSION_ORIGIN ?? "")
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter((o) => /^chrome-extension:\/\/[a-p]{32}$/.test(o));
  return [own, ...ext];
}

/**
 * CORS headers for this request, or null when a browser origin is present but not allowed.
 * Requests without an Origin header (curl, server-side) are allowed.
 */
function corsHeaders(req: Request): Headers | null {
  const headers = new Headers({ vary: "Origin" });
  const origin = req.headers.get("origin");
  if (!origin) return headers;
  if (!allowedOrigins(req).includes(origin)) return null;
  headers.set("access-control-allow-origin", origin);
  return headers;
}

export function preflight(req: Request): Response {
  const headers = corsHeaders(req);
  if (!headers) return new Response(null, { status: 403 });
  headers.set("access-control-allow-methods", "POST, OPTIONS");
  headers.set("access-control-allow-headers", "content-type, x-install-id");
  headers.set("access-control-max-age", "86400");
  return new Response(null, { status: 204, headers });
}

// ─── Handler wrapper ─────────────────────────────────────────────────────────

const MAX_BODY_CHARS = 16_000;

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export type ApiContext = { installId: string; ip: string };

/** Vercel sets x-real-ip / x-forwarded-for; fall back to a shared bucket. */
export function clientIp(headers: Headers): string {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

function error(code: ErrorCode, headers: Headers): Response {
  const body: ErrorResponse = { code, message: MESSAGES[code] };
  return Response.json(body, { status: STATUS[code], headers });
}

/**
 * Wraps a POST handler: CORS, x-install-id, JSON body validation, and mapping every
 * failure to a friendly { code, message } (never a raw error).
 */
export function api<S extends z.ZodType>(
  schema: S,
  handler: (body: z.output<S>, ctx: ApiContext) => Promise<unknown>,
) {
  return async (req: Request): Promise<Response> => {
    const headers = corsHeaders(req);
    if (!headers) return error("invalid", new Headers());

    const installId = InstallId.safeParse(req.headers.get("x-install-id"));
    if (!installId.success) return error("invalid", headers);

    // Valid bodies are a few KB at most (200-char selection, 15 words of context each side).
    const text = await req.text().catch(() => "");
    if (text.length > MAX_BODY_CHARS) return error("invalid", headers);
    const body = schema.safeParse(safeJson(text));
    if (!body.success) return error("invalid", headers);

    try {
      const result = await handler(body.data, { installId: installId.data, ip: clientIp(req.headers) });
      return Response.json(result ?? { ok: true }, { headers });
    } catch (e) {
      if (e instanceof LimitError) {
        headers.set("retry-after", String(Math.max(1, Math.ceil((e.resetAt - Date.now()) / 1000))));
        return error("limit", headers);
      }
      if (e instanceof PoolBusyError || e instanceof AIOutputError) return error("busy", headers);
      // Log the error type only: messages could echo request text.
      console.error(`[api] ${new URL(req.url).pathname}: ${e instanceof Error ? e.name : typeof e}`);
      return error("offline", headers);
    }
  };
}
