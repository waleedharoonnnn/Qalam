import { explain } from "@/lib/explain";
import { api, enforce, preflight } from "@/lib/http";
import { checkLimits } from "@/lib/ratelimit";
import { ExplainRequest } from "@/lib/schemas";
import { recordRequest } from "@/lib/stats";
import { withUsage } from "@/lib/usage";

export const POST = api(ExplainRequest, async (body, { installId, ip }) => {
  enforce(await checkLimits(installId, ip));
  const { value, usage } = await withUsage(() => explain(body));
  await recordRequest("explain", body.lang, usage.calls === 0);
  return value;
});

export const OPTIONS = preflight;
