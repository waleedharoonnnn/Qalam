import type { z } from "zod";
import {
  Details,
  ErrorResponse,
  ExplainResponse,
  type DetailsRequest,
  type ExplainRequest,
  type ReportRequest,
} from "@shared/schemas";
import { QalamError } from "./errors";
import { getInstallId } from "./installId";

export const API_URL = import.meta.env.VITE_API_URL;
const TIMEOUT_MS = 30_000;

// Sends only what CLAUDE.md allows: the request body and the random install ID.

export const explainApi = (body: ExplainRequest) => post("/explain", body, ExplainResponse);
export const detailsApi = (body: DetailsRequest) => post("/details", body, Details);
export const reportApi = (body: ReportRequest) => post("/report", body, null);

async function post<S extends z.ZodType>(path: string, body: unknown, schema: S | null): Promise<z.output<S>> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-install-id": await getInstallId() },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new QalamError("offline");
  }
  const json: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    const err = ErrorResponse.safeParse(json);
    if (err.success) throw new QalamError(err.data.code, err.data.message);
    throw new QalamError(res.status === 429 ? "limit" : "busy");
  }
  if (!schema) return undefined as z.output<S>;
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new QalamError("busy");
  return parsed.data as z.output<S>;
}
