import { explain } from "@/lib/explain";
import { api, enforce, preflight } from "@/lib/http";
import { checkLimits } from "@/lib/ratelimit";
import { ExplainRequest } from "@/lib/schemas";

export const POST = api(ExplainRequest, async (body, { installId, ip }) => {
  enforce(await checkLimits(installId, ip));
  return explain(body);
});

export const OPTIONS = preflight;
