import { randomUUID } from "node:crypto";
import { getRedis } from "./redis";
import type { ReportRequest } from "./schemas";

export const REPORTS_KEY = "v1:reports";

/** Stores word, answer and note only: no install ID, IP or timestamp. */
export async function saveReport(report: ReportRequest): Promise<void> {
  const { word, answer, note } = report;
  await getRedis().hset(REPORTS_KEY, { [randomUUID()]: JSON.stringify({ word, answer, note }) });
}
