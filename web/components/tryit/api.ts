import type { z } from "zod";
import {
  Details,
  ErrorResponse,
  ExplainResponse,
  type DetailsRequest,
  type ExplainRequest,
  type ReportRequest,
} from "@/lib/schemas";

// Browser client for the try-it box. Same API and limits as the extension; the
// install ID is a random UUID kept in localStorage.

const INSTALL_KEY = "qalam-install-id";
const OFFLINE = "Qalam can't reach its servers right now. Please try again shortly.";
const BUSY = "Qalam is busy right now. Please try again in a minute.";

/** Failure with a message that is safe to show as-is. */
export class FriendlyError extends Error {}

function installId(): string {
  const stored = localStorage.getItem(INSTALL_KEY);
  if (stored) return stored;
  const id = crypto.randomUUID();
  localStorage.setItem(INSTALL_KEY, id);
  return id;
}

export const explainApi = (body: ExplainRequest) => post("/explain", body, ExplainResponse);
export const detailsApi = (body: DetailsRequest) => post("/details", body, Details);
export const reportApi = (body: ReportRequest) => post("/report", body, null);

async function post<S extends z.ZodType>(path: string, body: unknown, schema: S | null): Promise<z.output<S>> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-install-id": installId() },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new FriendlyError(OFFLINE);
  }
  const json: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    const err = ErrorResponse.safeParse(json);
    throw new FriendlyError(err.success ? err.data.message : BUSY);
  }
  if (!schema) return undefined as z.output<S>;
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new FriendlyError(BUSY);
  return parsed.data as z.output<S>;
}

/** Message for any caught value: friendly ones pass through, anything else becomes "busy". */
export const messageOf = (e: unknown) => (e instanceof FriendlyError ? e.message : BUSY);
