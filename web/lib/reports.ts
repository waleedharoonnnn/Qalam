import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getRedis } from "./redis";
import { ReportRequest } from "./schemas";

export const REPORTS_KEY = "v1:reports";

/** Stores word, answer and note only: no install ID, IP or timestamp. */
export async function saveReport(report: ReportRequest): Promise<void> {
  const { word, answer, note } = report;
  await getRedis().hset(REPORTS_KEY, { [randomUUID()]: JSON.stringify({ word, answer, note }) });
}

export type StoredReport = ReportRequest & { id: string };

const ReportId = z.uuid();

/** Open reports. Entries that fail validation are skipped, never shown raw. */
export async function listReports(): Promise<StoredReport[]> {
  const all = (await getRedis().hgetall<Record<string, unknown>>(REPORTS_KEY)) ?? {};
  return Object.entries(all).flatMap(([id, raw]) => {
    // @upstash/redis already parses JSON values; a plain string is parsed here.
    const parsed = ReportRequest.safeParse(typeof raw === "string" ? safeJson(raw) : raw);
    return parsed.success ? [{ id, ...parsed.data }] : [];
  });
}

/** "Mark fixed": the report is deleted, so nothing about it is kept. */
export async function deleteReport(id: string): Promise<void> {
  const valid = ReportId.safeParse(id);
  if (valid.success) await getRedis().hdel(REPORTS_KEY, valid.data);
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
}
