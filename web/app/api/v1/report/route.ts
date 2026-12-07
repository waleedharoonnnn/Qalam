import { api, enforce, preflight } from "@/lib/http";
import { checkReportLimit } from "@/lib/ratelimit";
import { saveReport } from "@/lib/reports";
import { ReportRequest } from "@/lib/schemas";

export const POST = api(ReportRequest, async (body, { installId }) => {
  enforce(await checkReportLimit(installId));
  await saveReport(body);
  return { ok: true };
});

export const OPTIONS = preflight;
